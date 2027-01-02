'use strict';
process.env.PLATFORM_TENANT_ID = 'test-tenant'; // oiso-s1: journeys here have no owner or tenant, so the user is the operator
// check-gac-s10b1c1-confirm-refusal.js
// gac-s10b1c1: the gate confirm and the stories route refuse the move on when an organisation's rule file cannot be read or is
// malformed. Drives the real handlers and the real resolver chain, with doubles only at the reader seams and a fake database
// pool. Plain Node, no framework. Run: node tests/check-gac-s10b1c1-confirm-refusal.js

process.env.NODE_ENV = process.env.NODE_ENV || 'test';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { journeyFixture, journeyFixtureRes } = require('./helpers/journey-fixture');

const root = path.resolve(__dirname, '..');
const JOURNEY_PATH = path.join(root, 'src/web-ui/routes/journey.js');
const JOURNEY_STORE_PATH = path.join(root, 'src/web-ui/modules/journey-store.js');
const validate = require(path.join(root, 'src/enforcement/cli-outer-loop.js')).validate;
const { createFakeTestDb } = require(path.join(root, 'src/web-ui/adapters/fake-test-db.js'));
const results = require(path.join(root, 'src/web-ui/modules/gate-check-results.js'));
const tenantRules = require(path.join(root, 'src/web-ui/modules/tenant-rules.js'));
const cache = require(path.join(root, 'src/web-ui/modules/tenant-rules-cache.js'));
const reader = require(path.join(root, 'src/web-ui/adapters/tenant-rules-reader.js'));
const exportData = require(path.join(root, 'src/web-ui/adapters/export-data-source.js'));
const commitWriter = require(path.join(root, 'src/web-ui/adapters/artefact-commit-writer.js'));

// The spies are installed on the module exports BEFORE journey.js is required, so both binding styles see them.
const runCalls = [];
const resolveCalls = [];
const realRun = results.runAndRecord;
results.runAndRecord = async function (args) { runCalls.push(args); return realRun.apply(this, arguments); };
const realResolve = tenantRules.resolveTenantRules;
tenantRules.resolveTenantRules = async function (args) {
  const out = await realResolve.apply(this, arguments);
  resolveCalls.push({ args, out });
  return out;
};

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ── Fixture artefacts (one passing file per checked stage), as in tests/check-gac-s4-web-check-results.js ──
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s10b1c1-'));
const writeFile = (rel, content) => {
  const abs = path.join(tmpRoot, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
  return rel;
};
const PASS = {
  discovery: ['# Discovery', '## Problem Statement', 'People cannot see what ran.', '## Who It Affects', 'Leads.', '## Why Now', 'The audit.',
    '## MVP Scope', 'A view.', '## Out of Scope', 'Switching checks to blocking.', '## Approved By', 'Hamish King, Platform Owner', ''].join('\n'),
  'benefit-metric': ['# Benefit metrics', '## Tier 1: Product Metrics', '### Metric 1', '| **What we measure** | Matches | ', '| **Baseline** | none |',
    '| **Target** | all |', '| **Measurement method** | audit |', ''].join('\n'),
  definition: ['# Story', '## Benefit Linkage', 'Metric 1 moves.', '## Architecture Constraints', 'ADR-013 applies.', '## Dependencies', '**Upstream:** gac-s1',
    '## Acceptance Criteria', '**AC1:** Given a, When b, Then c.', '**AC2:** Given a, When b, Then c.', '**AC3:** Given a, When b, Then c.',
    '## Out of Scope', 'Switching checks to blocking.', '## Complexity Rating', '**Rating:** 2', '**Scope stability:** Stable', ''].join('\n'),
  'test-plan': '# Test plan\n**Story reference:** artefacts/f/stories/s1.md\n## AC Coverage\nAC1 AC2 AC3\n',
  'definition-of-ready': ['# DoR', '**schemaDepends:** []', '**Story reference:** artefacts/f/stories/s1.md',
    '**Test plan reference:** artefacts/f/test-plans/s1-test-plan.md', '**Review artefact:** artefacts/f/review/s1-review-1.md', ''].join('\n'),
  review: '# Review\nNo findings.\n',
  design: '# Design\nA design.\n',
  ideate: '# Ideate\nAn idea.\n',
};
function artefactFor(stage) {
  writeFile('artefacts/f/stories/s1.md', PASS.definition);
  writeFile('artefacts/f/test-plans/s1-test-plan.md', PASS['test-plan']);
  writeFile('artefacts/f/review/s1-review-1.md', 'No findings.\n');
  return writeFile('artefacts/f/' + stage + '.md', PASS[stage]);
}

// ── The seven refusal rows, the status, and the ten recovery sentences (copied from the story, the only source) ──
const VALID_TEXT = '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":4,"givenWhenThenMinimum":4}}';
const TOKEN = 'tok-TOKEN-CANARY';
const PRODUCT_ID = '11111111-1111-4111-8111-111111111111';
const TAIL = ' The stage is already recorded as complete and its artefact committed; this refusal stops the move on to the next stage.';
const HEAD = 'Rule file governance/tenant-rules.json';
// gac-s10b2b2: for these eight classes the refusal ends with a pointer to the refresh control and carries refreshUrl; the other two do not.
const REFRESH = ' Or press refresh on the gates view for this product.';
const EIGHT = new Set(['malformed', 'repository-not-visible', 'fetch-failed', 'timeout', 'not-a-file', 'reader-not-wired', 'provider-unsupported', 'lookup-failed']);
const SENTENCES = {
  'repository-not-visible': 'Your sign-in cannot see this repository, or it is empty. Ask a repository owner to give you access, then confirm again.',
  'fetch-failed': 'GitHub refused or failed the request (for example an expired sign-in, a rate limit, or an organisation approval or single sign-on restriction that answers 403). Sign in again, or ask an organisation owner to approve the application, then confirm again.',
  timeout: 'GitHub did not answer in time. Confirm again in a minute.',
  'not-a-file': 'governance/tenant-rules.json is a folder, a link or a submodule. Replace it with a plain file, then confirm again.',
  'reader-not-wired': 'The platform could not read rule files (a configuration fault). Tell your platform team.',
  'product-not-found': 'This journey\'s product could not be found for your organisation. Tell your platform team.',
  'provider-unsupported': 'This product\'s repository is not on GitHub, and rule files can only be read from GitHub. Tell your platform team.',
  'lookup-failed': 'The platform could not look up this product (a database fault). Tell your platform team.',
  'tenant-mismatch': 'This journey does not belong to your organisation. Check that you are signed in to the right organisation.',
  malformed: 'Fix the file at governance/tenant-rules.json and commit it; it is read again automatically within 5 minutes (another server can take that long too), then confirm again.',
};
const STATUS = {
  malformed: 422, 'repository-not-visible': 502, 'fetch-failed': 502, timeout: 504, 'not-a-file': 422, 'tenant-mismatch': 404,
  'reader-not-wired': 503, 'product-not-found': 503, 'provider-unsupported': 503, 'lookup-failed': 503,
};
const ROWS = Object.keys(STATUS);
const MALFORMED_TEXT = '{"schemaVersion": 1, "FILE-TEXT-CANARY"';

// What each row needs: a reader outcome, a pool shape, an environment, or a tenant difference.
function rowSetup(row) {
  switch (row) {
    case 'malformed': return { read: { outcome: 'text', text: MALFORMED_TEXT } };
    case 'repository-not-visible': case 'fetch-failed': case 'timeout': case 'not-a-file':
      return { read: { outcome: 'unreadable', class: row } };
    case 'reader-not-wired': return { read: null, env: 'production' };
    case 'product-not-found': return { products: [] };
    case 'provider-unsupported': return { provider: 'gitlab' };
    case 'lookup-failed': return { poolThrows: true };
    case 'tenant-mismatch': return { sessionTenant: 'tenant-b' };
    default: throw new Error('unknown row ' + row);
  }
}

// ── The harness ──────────────────────────────────────────────────────────────
function makePool(opts) {
  const o = opts || {};
  const pool = {
    productQueries: [], allQueries: [],
    query: async (sql, params) => {
      const text = String(sql);
      pool.allQueries.push({ sql: text, params });
      if (/^\s*SELECT repo_provider/i.test(text)) {
        pool.productQueries.push(params);
        if (o.throws) throw new Error('database down');
        if (o.products) return { rows: o.products };
        if (params[0] !== PRODUCT_ID) return { rows: [] };
        return { rows: [{ repo_provider: o.provider === undefined ? 'github' : o.provider, repo_owner: o.owner === undefined ? 'acme' : o.owner, repo_name: o.repoName === undefined ? 'repo' : o.repoName }] };
      }
      if (/FROM journeys/i.test(text)) return { rows: [{ product_id: PRODUCT_ID, tenant_id: 'tenant-a' }] };
      if (/FROM products/i.test(text)) return { rows: [{ repo_owner: 'acme', repo_name: 'repo' }] };
      return { rows: [] };
    },
  };
  return pool;
}

function freshJourney() {
  delete require.cache[require.resolve(JOURNEY_PATH)];
  delete require.cache[require.resolve(JOURNEY_STORE_PATH)];
  return { journey: require(JOURNEY_PATH), store: require(JOURNEY_STORE_PATH) };
}

function makeRes() {
  const res = journeyFixtureRes();
  res._headers = {}; res._status = null; res._text = '';
  const wh = res.writeHead; const en = res.end;
  res.writeHead = function (status, headers) { res._status = status; Object.assign(res._headers, headers || {}); return wh.call(res, status); };
  res.setHeader = (k, v) => { res._headers[k] = v; };
  res.end = function (b) { res._text += b || ''; return en.call(res, b); };
  return res;
}

function withLogs(fn) {
  const lines = [];
  const saved = {};
  ['log', 'info', 'warn', 'error', 'debug'].forEach((m) => { saved[m] = console[m]; console[m] = function () { lines.push(Array.prototype.slice.call(arguments).map(String).join(' ')); }; });
  const restore = () => Object.keys(saved).forEach((m) => { console[m] = saved[m]; });
  return Promise.resolve().then(fn).then((v) => { restore(); return { value: v, lines }; }, (e) => { restore(); throw e; });
}

const events = (lines) => lines.map((l) => { try { return JSON.parse(l); } catch (_) { return null; } }).filter((e) => e && /^rule_file_/.test(e.event || ''));

// Common setup for a handler test. Returns what a test needs; `go` runs the confirm or the stories route.
async function harness(opts) {
  const o = opts || {};
  cache.resetRulesCache();
  runCalls.length = 0; resolveCalls.length = 0;
  results.wireGateCheckResults(createFakeTestDb());
  const stage = o.stage || 'discovery';
  const setup = o.row ? rowSetup(o.row) : {};
  const pool = makePool({ throws: setup.poolThrows, products: setup.products, provider: setup.provider, owner: o.noRepoOwner ? null : undefined });
  exportData.setDbPool(pool);
  commitWriter.setArtefactCommitAdapter(commitWriter.testCommitArtefact);
  const readDouble = o.read !== undefined ? o.read : (setup.read !== undefined ? setup.read : { outcome: 'text', text: VALID_TEXT });
  const readerCalls = [];
  reader.setReadTenantRulesFile(readDouble === null ? null : async (a) => { readerCalls.push(a); return typeof readDouble === 'function' ? readDouble(a) : readDouble; });
  reader.setCheckRepositoryReadable(async () => ({ outcome: 'readable' }));

  const { journey, store } = freshJourney();
  store._clear();
  const j = store.createJourney('feat');
  store.setStoryList(j.journeyId, ['s1']);
  if (!o.noProduct) store.setJourneyFields(j.journeyId, { tenantId: 'tenant-a', productId: PRODUCT_ID });
  else store.setJourneyFields(j.journeyId, { tenantId: 'tenant-a' });
  const sid = 'sid-' + Math.random();
  store.setActiveSession(j.journeyId, sid, stage);
  const rel = artefactFor(stage);
  const registered = [];
  const session = { skillName: stage, done: true, artefactPath: rel, artefactContent: PASS[stage], journeyId: j.journeyId, turns: [], systemPrompt: 't' };
  if (o.stageDone !== false) session._stageDone = true;
  if (o.completed) store.completeStage(j.journeyId, o.completed, rel, null, sid);
  journey.setJourneyStoreModule(store);
  journey.setRegisterHtmlSession(function () { registered.push(Array.prototype.slice.call(arguments)); });
  journey.setLinkSessionToJourney(() => {});
  journey.setRepoRoot(tmpRoot);
  journey.setGetHtmlSession((s) => (s === sid ? session : null));
  journey.setValidate(validate);
  journey.setPipelineStateWriter(() => {});
  journey.setWriteTrace(() => {});
  const sessionTenant = setup.sessionTenant || 'tenant-a';
  const body = Object.assign({ _csrf: 'c' }, o.body || {});
  const req = journeyFixture({ session: { accessToken: TOKEN, login: 'alice', tenantId: sessionTenant, csrfToken: 'c' }, headers: { accept: 'application/json' }, params: { journeyId: j.journeyId }, body });
  const env = o.env || setup.env;
  const run = async (which) => {
    const res = makeRes();
    const was = process.env.NODE_ENV;
    if (env) process.env.NODE_ENV = env;
    let logged;
    try {
      logged = await withLogs(() => (which === 'stories' ? journey.handlePostStories(req, res) : journey.handlePostGateConfirm(req, res, pool)));
    } finally { if (was === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = was; }
    let parsed = null; try { parsed = JSON.parse(res._text); } catch (_) { /* a redirect has no body */ }
    return { res, status: res._status, body: parsed, text: res._text, lines: logged.lines, events: events(logged.lines) };
  };
  return { run, pool, readerCalls, journey, store, journeyId: j.journeyId, req, registered, session, rel };
}

const confirm = async (opts) => { const h = await harness(opts); const out = await h.run('confirm'); return Object.assign(h, out); };
const refuseBody = (r) => { assert.ok(r.body && r.body.error && r.body.message && r.body.detail, 'refusal has error, message and detail: ' + r.text); return r.body; };
const readResultsFor = (h) => results.readResults({ tenantId: 'tenant-a', featureSlug: 'feat' });

function expectedMessage(row, reason) {
  if (row === 'malformed') return HEAD + ' is malformed: ' + (reason || 'not valid JSON') + '. ' + SENTENCES.malformed + TAIL + REFRESH;
  return HEAD + ': ' + SENTENCES[row] + TAIL + (EIGHT.has(row) ? REFRESH : '');
}

// ── AC1: one resolve, one rules object, five checked stages ──────────────────
['discovery', 'benefit-metric', 'definition', 'test-plan', 'definition-of-ready'].forEach((stage, i) => {
  test('T' + (i + 1) + ' AC1 ' + stage + ': resolveTenantRules is called once and runAndRecord gets the one resolvedRules object as rules', async () => {
    const r = await confirm({ stage });
    assert.strictEqual(resolveCalls.length, 1, 'one resolve');
    assert.strictEqual(r.pool.productQueries.length, 1, 'one tenant-scoped product query');
    assert.strictEqual(runCalls.length, 1, 'one runAndRecord');
    assert.strictEqual(runCalls[0].rules, resolveCalls[0].out, 'the identical object');
    assert.strictEqual(runCalls[0].rules.state, 'file');
  });
});

// ── AC2: stages without rule checks ─────────────────────────────────────────
['review', 'design', 'ideate'].forEach((stage, i) => {
  test('T' + (i + 6) + ' AC2 ' + stage + ': never read and never refused', async () => {
    const r = await confirm({ stage, read: { outcome: 'unreadable', class: 'fetch-failed' } });
    assert.ok(![422, 502, 503, 504].includes(r.status), 'status ' + r.status + ' ' + r.text);
    assert.ok(!/rule-file-/.test(r.text));
    assert.strictEqual(resolveCalls.length, 0);
    assert.strictEqual(r.readerCalls.length, 0);
    assert.strictEqual(r.pool.productQueries.length, 0);
  });
});

// ── AC3: status and error per class ──────────────────────────────────────────
ROWS.forEach((row, i) => {
  test('T' + (i + 9) + ' AC3 ' + row + ': ' + STATUS[row], async () => {
    const r = await confirm({ row });
    assert.strictEqual(r.status, STATUS[row], r.text);
    const b = refuseBody(r);
    assert.strictEqual(b.error, row === 'malformed' ? 'rule-file-malformed' : 'rule-file-unreadable');
    if (EIGHT.has(row)) { assert.deepStrictEqual(Object.keys(b).sort(), ['detail', 'error', 'message', 'refreshUrl']); assert.strictEqual(b.refreshUrl, '/gates?product=' + PRODUCT_ID); }
    else { assert.deepStrictEqual(Object.keys(b).sort(), ['detail', 'error', 'message']); assert.ok(!('refreshUrl' in b)); }
    if (row === 'malformed') assert.strictEqual(b.detail, 'not valid JSON'); else assert.strictEqual(b.detail, row);
    assert.notStrictEqual(r.status, 403);
  });
});

// ── AC4: nothing is run or recorded ──────────────────────────────────────────
[['T19', 'malformed'], ['T20', 'repository-not-visible']].forEach(([id, row]) => {
  test(id + ' AC4 ' + row + ': runAndRecord is not called and no results are recorded', async () => {
    const r = await confirm({ row });
    assert.ok(r.status >= 400);
    assert.strictEqual(runCalls.length, 0);
    assert.strictEqual((await readResultsFor(r)).length, 0);
  });
});

// ── AC5: the event ───────────────────────────────────────────────────────────
function assertCleanLog(r) {
  r.lines.forEach((l) => {
    assert.ok(l.indexOf('TOKEN-CANARY') === -1, 'no token in: ' + l);
    assert.ok(l.indexOf('FILE-TEXT-CANARY') === -1, 'no file text in: ' + l);
    assert.ok(l.indexOf(tmpRoot) === -1, 'no folder path in: ' + l);
    assert.ok(l.indexOf('artefacts/f/') === -1, 'no artefact path in: ' + l);
  });
}
test('T21 AC5 malformed: one rule_file_malformed event line carrying the reason', async () => {
  const r = await confirm({ row: 'malformed' });
  assert.strictEqual(r.events.length, 1);
  assert.strictEqual(r.events[0].event, 'rule_file_malformed');
  assert.strictEqual(r.events[0].reason, 'not valid JSON');
  assert.deepStrictEqual(Object.keys(r.events[0]).sort(), ['event', 'reason', 'stage'], 'the event carries only its name, reason and stage');
  assertCleanLog(r);
});
test('T64 AC3 a resolver that throws is refused (fail closed, 503), never passed', async () => {
  const saved = tenantRules.resolveTenantRules;
  tenantRules.resolveTenantRules = async () => { throw new Error('boom'); };
  try {
    const r = await confirm({});
    assert.strictEqual(r.status, 503, r.text);
    assert.strictEqual(refuseBody(r).detail, 'lookup-failed');
    assert.strictEqual(runCalls.length, 0);
  } finally { tenantRules.resolveTenantRules = saved; }
});
test('T22 AC5 fetch-failed: one rule_file_unreadable event line carrying the class', async () => {
  const r = await confirm({ row: 'fetch-failed' });
  assert.strictEqual(r.events.length, 1);
  assert.strictEqual(r.events[0].event, 'rule_file_unreadable');
  assert.strictEqual(r.events[0].class, 'fetch-failed');
  assertCleanLog(r);
});
test('T23 AC5 tenant-mismatch: rule_file_unreadable with reason tenant-mismatch', async () => {
  const r = await confirm({ row: 'tenant-mismatch' });
  assert.strictEqual(r.events.length, 1);
  assert.strictEqual(r.events[0].event, 'rule_file_unreadable');
  assert.strictEqual(r.events[0].reason, 'tenant-mismatch');
  assertCleanLog(r);
});

// ── AC6: the message says what is true ───────────────────────────────────────
['malformed', 'repository-not-visible'].forEach((row, i) => {
  test('T' + (24 + i) + ' AC6 ' + row + ': the message says the stage is already recorded and the artefact committed', async () => {
    const r = await confirm({ row });
    assert.ok(refuseBody(r).message.indexOf(TAIL.trim()) !== -1);
  });
});
test('T26 AC6 with _stageDone unset the stage really is recorded complete before the refusal, and nothing moved on', async () => {
  const r = await confirm({ row: 'fetch-failed', stageDone: false });
  assert.strictEqual(r.status, 502, r.text);
  const j = r.store.getJourney(r.journeyId);
  assert.ok(j.completedStages.some((s) => s.skillName === 'discovery'), 'the stage is recorded complete');
  assert.ok(!r.res._headers.Location, 'no redirect to the next stage');
});

// ── AC7: begins with the file name, malformed gives the reason ───────────────
[
  ['T27', '{"schemaVersion": 1, "x"', 'not valid JSON'],
  ['T28', '', 'the file is empty'],
  ['T29', '[]', 'the file is not a JSON object'],
  ['T30', '{"a":1}', 'schemaVersion is missing or not 1 or 2'],
  ['T31', '{"schemaVersion":1,"__proto__":{"a":1}}', 'the file holds a forbidden key'],
  ['T32', '{"schemaVersion":1,"schemaVersion":1}', 'the file holds a duplicate key'],
  ['T33', '{"schemaVersion":1,"pad":"' + 'a'.repeat(11000) + '"}', 'the file is over 10240 bytes'],
].forEach(([id, text, reason]) => {
  test(id + ' AC7 malformed: "' + reason + '"', async () => {
    const r = await confirm({ read: { outcome: 'text', text } });
    assert.strictEqual(r.status, 422, r.text);
    const b = refuseBody(r);
    assert.ok(b.message.startsWith(HEAD + ' is malformed: ' + reason + '.'), b.message);
    assert.strictEqual(b.detail, reason);
    assert.ok(b.message.indexOf('schemaVersion') === -1 || reason.indexOf('schemaVersion') !== -1, 'no file content echoed');
  });
});
test('T34 AC7 malformed: the reader reports too-large', async () => {
  const r = await confirm({ read: { outcome: 'too-large' } });
  assert.strictEqual(r.status, 422);
  assert.ok(refuseBody(r).message.startsWith(HEAD + ' is malformed: the file is over 1 MB and cannot be read.'));
});
test('T35 AC7 unreadable: begins with the file name and a colon', async () => {
  const r = await confirm({ row: 'timeout' });
  assert.ok(refuseBody(r).message.startsWith(HEAD + ': '));
});

// ── AC8: the exact message for each of ten rows ──────────────────────────────
ROWS.forEach((row, i) => {
  test('T' + (36 + i) + ' AC8 ' + row + ': the exact message', async () => {
    const r = await confirm({ row });
    assert.strictEqual(refuseBody(r).message, expectedMessage(row));
  });
});

test('T46 AC9 the eight classes point at refresh, the two (tenant-mismatch, product-not-found) do not', async () => {
  for (const row of ROWS) {
    const r = await confirm({ row });
    if (EIGHT.has(row)) {
      assert.ok(refuseBody(r).message.endsWith(REFRESH), row);
      assert.strictEqual(r.body.refreshUrl, '/gates?product=' + PRODUCT_ID, row);
    } else {
      assert.ok(!/refresh/i.test(r.text), row);
    }
  }
});

// ── AC10, AC11: both values of _stageDone refuse ─────────────────────────────
test('T47 AC10 _stageDone already true (the production sequence) is refused with no redirect', async () => {
  const r = await confirm({ row: 'repository-not-visible', stageDone: true });
  assert.strictEqual(r.status, 502);
  assert.strictEqual(refuseBody(r).error, 'rule-file-unreadable');
  assert.ok(!r.res._headers.Location);
  assert.strictEqual(runCalls.length, 0);
});
test('T48 AC11 _stageDone unset is refused with no redirect', async () => {
  const r = await confirm({ row: 'fetch-failed', stageDone: false });
  assert.strictEqual(r.status, 502);
  assert.ok(!r.res._headers.Location);
  assert.strictEqual(runCalls.length, 0);
});

// ── AC12: the stories route guard ────────────────────────────────────────────
async function stories(opts) {
  const h = await harness(Object.assign({ stage: 'definition', completed: 'definition', body: { stories: 's1\ns2' } }, opts));
  const out = await h.run('stories');
  return Object.assign(h, out);
}
const notStarted = (r) => {
  assert.strictEqual(r.registered.length, 0, 'no review session was registered');
  assert.ok(!r.res._headers.Location, 'no redirect to review');
  assert.strictEqual(r.store.getJourney(r.journeyId).activeSkill === 'review', false);
};
[['T49', 'malformed'], ['T50', 'repository-not-visible'], ['T51', 'tenant-mismatch']].forEach(([id, row]) => {
  test(id + ' AC12 ' + row + ': the same refusal and review is not started', async () => {
    const r = await stories({ row });
    assert.strictEqual(r.status, STATUS[row], r.text);
    assert.strictEqual(refuseBody(r).message, expectedMessage(row));
    notStarted(r);
  });
});
const proceeds = (r) => {
  assert.strictEqual(r.status, 303, r.text);
  assert.ok(/^\/skills\/review\/sessions\/[^/]+\/chat$/.test(r.res._headers.Location), r.res._headers.Location);
  assert.strictEqual(r.registered.length, 1);
};
test('T52 AC12 a valid file proceeds to review', async () => { proceeds(await stories({})); });
test('T53 AC12 a readable repository with no file proceeds', async () => { proceeds(await stories({ read: { outcome: 'no-file' } })); });
test('T54 AC12 a product with no repository proceeds', async () => { proceeds(await stories({ noRepoOwner: true })); });
test('T55 AC12 a journey that has not completed definition is not read and behaves as before', async () => {
  const r = await stories({ completed: null, read: { outcome: 'unreadable', class: 'fetch-failed' } });
  assert.strictEqual(r.readerCalls.length, 0);
  assert.strictEqual(resolveCalls.length, 0);
  assert.strictEqual(r.status, 303);
});

// ── AC13: a journey with no product ──────────────────────────────────────────
test('T56 AC13 no productId: state no-product, platform values, not refused, nothing read', async () => {
  const r = await confirm({ noProduct: true, read: { outcome: 'unreadable', class: 'fetch-failed' } });
  assert.ok(!/rule-file-/.test(r.text), r.text);
  assert.strictEqual(runCalls.length, 1);
  assert.strictEqual(runCalls[0].rules.state, 'no-product');
  assert.strictEqual(runCalls[0].rules.settings.acceptanceCriteriaMinimum, 3);
  assert.strictEqual(runCalls[0].rules.settings.givenWhenThenMinimum, 3);
  assert.strictEqual(r.readerCalls.length, 0);
  assert.strictEqual(r.pool.productQueries.length, 0);
});
test('T57 AC13 the stories route proceeds for a product-less journey', async () => {
  const r = await stories({ noProduct: true, read: { outcome: 'unreadable', class: 'fetch-failed' } });
  proceeds(r);
  assert.strictEqual(r.readerCalls.length, 0);
});

// ── AC14: the check list stays true to the code ──────────────────────────────
const list = () => JSON.parse(fs.readFileSync(path.join(root, 'governance/check-list.json'), 'utf8'));
const journeyCites = (text) => {
  const lines = text.split(/\r?\n/);
  const cites = [];
  const walk = (v) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') {
      if (v.file === 'src/web-ui/routes/journey.js' && typeof v.line === 'number') cites.push(v);
      Object.keys(v).forEach((k) => walk(v[k]));
    }
  };
  walk(list());
  return { cites, bad: cites.filter((c) => (lines[c.line - 1] || '').indexOf(c.text) === -1) };
};
test('T58 AC14 scripts/check-gate-list.js passes', () => {
  const r = spawnSync(process.execPath, ['scripts/check-gate-list.js'], { cwd: root, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
});
test('T59 AC14 every journey.js citation quotes its line, and at least 14 remain', () => {
  const out = journeyCites(fs.readFileSync(JOURNEY_PATH, 'utf8'));
  assert.ok(out.cites.length >= 14, 'citations: ' + out.cites.length);
  assert.deepStrictEqual(out.bad.map((c) => c.line), []);
});
test('T60 AC14 negative control: moving a line makes the citation check fail', () => {
  const moved = '\n' + fs.readFileSync(JOURNEY_PATH, 'utf8');
  assert.ok(journeyCites(moved).bad.length > 0);
});
test('T61 AC14 the gac-s4 test passes', () => {
  const r = spawnSync(process.execPath, ['tests/check-gac-s4-web-check-results.js'], { cwd: root, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, (r.stdout + r.stderr).slice(-800));
});
test('T62 AC14 the gac-s1 check list test passes', () => {
  const r = spawnSync(process.execPath, ['tests/check-gac-s1-check-list.js'], { cwd: root, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, (r.stdout + r.stderr).slice(-800));
});
test('T63 hygiene: this file uses the shared journey fixture', () => {
  const r = spawnSync(process.execPath, ['scripts/check-journey-fixture-usage.js', 'tests/check-gac-s10b1c1-confirm-refusal.js'], { cwd: root, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
});

// ── NFR ──────────────────────────────────────────────────────────────────────
test('N1 a cached read adds under 50 ms', async () => {
  const h = await harness({});
  const call = () => tenantRules.resolveTenantRules({ journeyTenantId: 'tenant-a', sessionTenantId: 'tenant-a', productId: PRODUCT_ID, token: TOKEN, login: 'alice', pool: h.pool });
  await call();
  const times = [];
  for (let i = 0; i < 21; i++) { const t = process.hrtime.bigint(); await call(); times.push(Number(process.hrtime.bigint() - t) / 1e6); }
  times.sort((a, b) => a - b);
  assert.ok(times[10] < 50, 'median ' + times[10]);
});
test('N2 refusal logs carry no token, path or file text, for all ten refusals', async () => {
  for (const row of ROWS) assertCleanLog(await confirm({ row }));
});
test('N3 tenant isolation: a cross-tenant attempt is a 404 with no read and no query', async () => {
  const r = await confirm({ row: 'tenant-mismatch' });
  assert.strictEqual(r.status, 404);
  assert.strictEqual(r.readerCalls.length, 0);
  assert.strictEqual(r.pool.productQueries.length, 0);
});
test('N4 the message is plain text in order', async () => {
  for (const row of ROWS) {
    const m = refuseBody(await confirm({ row })).message;
    assert.ok(!/[<>&\n\r]/.test(m), row);
    assert.ok(m.indexOf('Rule file') === 0 && m.indexOf(SENTENCES[row]) < m.indexOf('already recorded as complete'), row);
  }
});
test('N5 each refusal is logged once', async () => {
  for (const row of ROWS) assert.strictEqual((await confirm({ row })).events.length, 1, row);
});

(async () => {
  let passed = 0; let failed = 0;
  for (const t of tests) {
    try { await t.fn(); passed++; console.log('  PASS: ' + t.name); } catch (err) { failed++; console.log('  FAIL: ' + t.name + '\n       ' + (err && err.message || err)); }
  }
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
