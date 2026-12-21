'use strict';

// gac-s10b1a: resolves an organisation's rules for one journey. Finds the product's repository for the journey's own
// tenant (never by feature slug), reads the rule file through the repository connection with the signed-in person's own
// token, hands the text to interpretTenantRules (the only place rules are interpreted, ADR-013) and returns the one
// resolvedRules object every later story uses. Every way the read can fail is named; nothing fails open for a repository
// that is configured but unreadable, or a file that is malformed. Nothing sensitive (token, path, file text) is logged.

const { interpretTenantRules, normaliseRuleText, MAX_RULE_TEXT_BYTES } = require('../../enforcement/tenant-rules');
const { loadPlatformFloors } = require('../../enforcement/platform-floors');
const { getProductRepoForTenant } = require('./product-repo');
const { getDbPool } = require('../adapters/export-data-source');
const reader = require('../adapters/tenant-rules-reader');
const cache = require('./tenant-rules-cache');

const DEADLINE_MS = 1500;
const READ_CLASSES = new Set(['repository-not-visible', 'fetch-failed', 'timeout', 'not-a-file', 'reader-not-wired']);
const TOO_LARGE_REASON = 'the file is over 1 MB and cannot be read';

function defaultLog(event) {
  try { console.log(JSON.stringify(event)); } catch (_) { /* a log failure never changes a resolution */ }
}

// The sixteen fields, always. `kind` fills the state-specific ones; the rest are the stated empty values.
function build(platform, state, fields) {
  const f = fields || {};
  return {
    state,
    class: f.class === undefined ? null : f.class,
    reason: f.reason === undefined ? null : f.reason,
    hash: f.hash === undefined ? 'none' : f.hash,
    schemaVersion: f.schemaVersion === undefined ? null : f.schemaVersion,
    settings: f.settings === undefined ? null : f.settings,
    floors: platform.floors,
    rejections: f.rejections || [],
    notRecognised: f.notRecognised || [],
    notices: (platform.notices || []).concat(f.notices || []),
    note: f.note === undefined ? null : f.note,
    readAt: f.readAt === undefined ? null : f.readAt,
    appliedToVerdict: false,
    // gac-s19: the file's text as the hash was taken of it; a string only for `file` and for `malformed` within the size limit.
    text: f.text === undefined ? null : f.text,
    // gac-s18c: the interpreted added and declared checks: arrays in state `file`, empty arrays in every other state.
    addedChecks: Array.isArray(f.addedChecks) ? f.addedChecks : [],
    ciChecks: Array.isArray(f.ciChecks) ? f.ciChecks : []
  };
}

// meta is set only by a refresh: it receives { outcome: 'ok' | 'too-soon' | 'failed', class } (gac-s10b1b).
async function run(input, meta) {
  const args = input || {};
  const log = typeof args.log === 'function' ? args.log : defaultLog;
  const platform = loadPlatformFloors();
  const platformSettings = () => interpretTenantRules(null, platform.floors, platform.platformModes).settings;
  const refuse = (cls) => build(platform, 'unreadable', { class: cls });
  const emit = (reason) => { try { log({ event: 'tenant-rules-refused', reason }); } catch (_) { /* never changes a resolution */ } };

  // (1) Test mode with no reader wired: before any query and before the no-product check.
  if (process.env.NODE_ENV === 'test' && !reader.isReaderWired()) {
    return build(platform, 'not-read-test-mode', { settings: platformSettings() });
  }

  // (2) The tenant check: the journey's tenant, else the session's; both present and different is a refusal.
  const journeyTenant = args.journeyTenantId || null;
  const sessionTenant = args.sessionTenantId || null;
  if (journeyTenant && sessionTenant && journeyTenant !== sessionTenant) {
    emit('tenant-mismatch');
    return refuse('tenant-mismatch');
  }
  const tenantId = journeyTenant || sessionTenant;

  // (3) A journey with no product: the platform values apply, nothing is queried or fetched.
  if (!args.productId) return build(platform, 'no-product', { settings: platformSettings() });
  if (!tenantId) return refuse('product-not-found');

  // (4) The product lookup, by product id and tenant id.
  let pool;
  try { pool = args.pool || getDbPool(); } catch (_) { emit('lookup-failed'); return refuse('lookup-failed'); }
  if (!pool) {
    if (process.env.DATABASE_URL) { emit('lookup-failed'); return refuse('lookup-failed'); }
    return build(platform, 'no-repository', { settings: platformSettings() });
  }
  let row;
  try {
    row = await getProductRepoForTenant(pool, tenantId, args.productId);
  } catch (_) {
    emit('lookup-failed');
    return refuse('lookup-failed');
  }
  if (!row) return refuse('product-not-found');
  if (!row.repo_owner || !row.repo_name) return build(platform, 'no-repository', { settings: platformSettings() });
  if (row.repo_provider !== null && String(row.repo_provider).toLowerCase() !== 'github') return refuse('provider-unsupported');

  // (5) The read, with one deadline from its start, through the cache (gac-s10b1b): the product lookup above is never cached.
  if (!reader.isReaderWired()) return refuse('reader-not-wired');
  const ctx = {
    reader, tenantId, productId: args.productId, owner: row.repo_owner, repo: row.repo_name, path: reader.RULES_FILE_PATH,
    token: args.token, login: args.login, deadlineMs: DEADLINE_MS
  };
  let got;
  if (meta) {
    const out = await cache.refreshRules(ctx);
    if (out.outcome === 'too-soon') { meta.outcome = 'too-soon'; return refuse('fetch-failed'); }
    got = out.outcome === 'ok' ? out : { completed: false, result: out.result };
    meta.outcome = out.outcome;
  } else {
    got = await cache.getRules(ctx);
  }
  const readAt = got.completed ? got.readAt : Date.now();
  const result = got.result;
  if (!result || typeof result !== 'object') return refuse('fetch-failed');

  if (result.outcome === 'unreadable') return refuse(READ_CLASSES.has(result.class) ? result.class : 'fetch-failed');
  if (result.outcome === 'too-large') return build(platform, 'malformed', { reason: TOO_LARGE_REASON, readAt });
  if (result.outcome === 'no-file') {
    const none = interpretTenantRules(null, platform.floors, platform.platformModes);
    return build(platform, 'no-file', { settings: none.settings, notices: none.notices, readAt });
  }
  if (result.outcome === 'text' && typeof result.text === 'string') {
    let out;
    try {
      out = interpretTenantRules(result.text, platform.floors, platform.platformModes);
    } catch (_) {
      return refuse('fetch-failed');
    }
    const shown = normaliseRuleText(result.text);
    const text = shown.bytes <= MAX_RULE_TEXT_BYTES ? shown.text : null;
    if (out.state === 'malformed') {
      return build(platform, 'malformed', { reason: out.notices[0] && out.notices[0].text, hash: out.hash, readAt, text });
    }
    return build(platform, 'file', {
      settings: out.settings, rejections: out.rejections, notRecognised: out.notRecognised, notices: out.notices,
      hash: out.hash, schemaVersion: out.schemaVersion, note: out.note, readAt, text,
      addedChecks: out.addedChecks, ciChecks: out.ciChecks
    });
  }
  return refuse('fetch-failed');
}

const resolveTenantRules = (input) => run(input, null);

// The refresh route's entry: re-reads at once (limited per product) and says what happened. 'not-found' covers a product
// that is not this tenant's, so the route can answer the same 404 for both.
async function refreshTenantRules(input) {
  const meta = {};
  const resolved = await run(input, meta);
  if (meta.outcome === 'too-soon') return { outcome: 'too-soon' };
  if (meta.outcome === 'ok' && resolved.state !== 'unreadable') return { outcome: 'ok' };
  if (resolved.state === 'no-repository') return { outcome: 'no-repository' };
  if (resolved.state === 'no-product') return { outcome: 'not-found' };
  if (resolved.state === 'not-read-test-mode') return { outcome: 'failed', class: 'reader-not-wired' };
  if (resolved.state === 'unreadable') {
    if (resolved.class === 'product-not-found') return { outcome: 'not-found' };
    return { outcome: 'failed', class: resolved.class };
  }
  return { outcome: 'failed', class: 'fetch-failed' };
}

module.exports = { resolveTenantRules, refreshTenantRules };
