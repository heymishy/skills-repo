'use strict';

// gac-s10b1b: the organisation rule file cache. It sits inside resolveTenantRules, after the tenant-scoped product lookup,
// because its key needs the owner and repository that lookup finds. It holds file text for the organisation and never
// proves that the current person can read the repository, so every person gets their own reachability record (valid for
// 60 seconds) or one root listing with their own token. Entries live 5 minutes on an injectable clock. Only a completed
// read is cached; an unreadable result is never cached and never replaces an entry. Concurrent misses for one key share one
// read of the file text, but nobody inherits another person's reachability or failure. No token is ever part of a key or a
// value, and nothing is logged here.

const ENTRY_TTL_MS = 5 * 60 * 1000;
const RECORD_TTL_MS = 60 * 1000;
const REFRESH_WINDOW_MS = 30 * 1000;
const CHECK_DEADLINE_MS = 1500;
const PRUNE_ABOVE = 500;

let _clock = () => Date.now();
function setClock(fn) { _clock = typeof fn === 'function' ? fn : () => Date.now(); }

let entries = new Map();      // entry key -> { result, readAt, storedAt, gen }
let records = new Map();      // reachability key -> time written (clock)
let inflight = new Map();     // entry key -> promise of the shared read of the file text
let refreshedAt = new Map();  // product window key -> time of the last successful refresh (clock)
let refreshing = new Set();   // product window keys with a refresh read under way
let gen = 0;

function resetRulesCache() {
  entries = new Map();
  records = new Map();
  inflight = new Map();
  refreshedAt = new Map();
  refreshing = new Set();
  gen = 0;
}

// A context holds { reader, tenantId, productId, owner, repo, path, token, login, deadlineMs }.
const entryKey = (c) => JSON.stringify([c.tenantId, c.productId, c.owner, c.repo, c.path]);
const recordKey = (c, login) => JSON.stringify([c.tenantId, c.productId, c.owner, c.repo, login]);
const windowKey = (c) => JSON.stringify([c.tenantId, c.productId]);
const cleanLogin = (c) => (typeof c.login === 'string' && c.login.length > 0 ? c.login : null);

const completed = (r) => !!r && typeof r === 'object' &&
  (r.outcome === 'no-file' || r.outcome === 'too-large' || (r.outcome === 'text' && typeof r.text === 'string'));

const done = (entry) => ({ completed: true, result: entry.result, readAt: entry.readAt });
const failed = (cls) => ({ completed: false, result: { outcome: 'unreadable', class: cls } });

function prune() {
  const now = _clock();
  if (records.size > PRUNE_ABOVE) records.forEach((t, k) => { if (!(now - t < RECORD_TTL_MS)) records.delete(k); });
  if (entries.size > PRUNE_ABOVE) entries.forEach((e, k) => { if (!(now - e.storedAt < ENTRY_TTL_MS)) entries.delete(k); });
}

function freshEntry(key) {
  const e = entries.get(key);
  if (!e) return null;
  return _clock() - e.storedAt < ENTRY_TTL_MS ? e : null;
}

// Replaces an entry unless a newer read has already stored one (a slow read must not overwrite a refresh).
function store(key, read, myGen) {
  const existing = entries.get(key);
  if (existing && existing.gen > myGen) return existing;
  const entry = { result: read.result, readAt: read.readAt, storedAt: _clock(), gen: myGen };
  entries.set(key, entry);
  prune();
  return entry;
}

function hasRecord(ctx) {
  const login = cleanLogin(ctx);
  if (!login) return false;
  const key = recordKey(ctx, login);
  const t = records.get(key);
  if (t === undefined) return false;
  if (_clock() - t < RECORD_TTL_MS) return true;
  records.delete(key);
  return false;
}

function writeRecord(ctx) {
  const login = cleanLogin(ctx);
  if (!login) return;
  records.set(recordKey(ctx, login), _clock());
  prune();
}

// The cache hit path: this person's own record, else one root listing with this person's own token.
async function vouch(ctx, entry) {
  if (hasRecord(ctx)) return done(entry);
  let check;
  try {
    check = await ctx.reader.checkRepositoryReadable({ owner: ctx.owner, repo: ctx.repo, token: ctx.token, deadline: Date.now() + CHECK_DEADLINE_MS });
  } catch (err) {
    return failed(ctx.reader.classifyReadError(err));
  }
  if (check && check.outcome === 'readable') { writeRecord(ctx); return done(entry); }
  if (check && check.outcome === 'unreadable' && typeof check.class === 'string') return failed(check.class);
  return failed('fetch-failed');
}

// One read of the file for this caller, with this caller's own token and one deadline from its start.
async function readOnce(ctx) {
  const readAt = Date.now();
  let result;
  try {
    result = await ctx.reader.readTenantRulesFile({ owner: ctx.owner, repo: ctx.repo, token: ctx.token, deadline: readAt + ctx.deadlineMs });
  } catch (err) {
    result = { outcome: 'unreadable', class: ctx.reader.classifyReadError(err) };
  }
  return { result, readAt };
}

// A waiter whose shared read ended unreadable for the first caller retries once, with its own token.
async function retry(ctx, key) {
  const hit = freshEntry(key);
  if (hit) return vouch(ctx, hit);
  const myGen = ++gen;
  const read = await readOnce(ctx);
  if (!completed(read.result)) return { completed: false, result: read.result };
  store(key, read, myGen);
  writeRecord(ctx);
  return { completed: true, result: read.result, readAt: read.readAt };
}

/**
 * The cached read for one caller. Resolves { completed: true, result, readAt } (a completed read of the file for this
 * person: result is the reader's { outcome: 'text' | 'no-file' | 'too-large' } object) or { completed: false, result }
 * where result is the reader's own unreadable answer or the reachability failure. Never throws.
 */
async function getRules(ctx) {
  const key = entryKey(ctx);
  const hit = freshEntry(key);
  if (hit) return vouch(ctx, hit);

  const flying = inflight.get(key);
  if (flying) {
    const shared = await flying; // the shared read of the file text only; it never throws
    if (shared.completed) return vouch(ctx, { result: shared.result, readAt: shared.readAt });
    return retry(ctx, key);
  }

  const myGen = ++gen;
  const flight = (async () => {
    try {
      const read = await readOnce(ctx);
      if (completed(read.result)) { store(key, read, myGen); return { completed: true, result: read.result, readAt: read.readAt }; }
      return { completed: false, result: read.result };
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, flight);
  const mine = await flight;
  if (mine.completed) writeRecord(ctx); // this person's own token read the repository
  return mine;
}

/**
 * A refresh: re-reads at once with this person's own token and replaces the entry. One refresh per product per 30
 * seconds; a failed refresh keeps the entry and does not start the window. Resolves { outcome: 'ok', completed, result,
 * readAt } | { outcome: 'too-soon' } | { outcome: 'failed', result }.
 */
async function refreshRules(ctx) {
  const wkey = windowKey(ctx);
  const last = refreshedAt.get(wkey);
  if ((last !== undefined && _clock() - last < REFRESH_WINDOW_MS) || refreshing.has(wkey)) return { outcome: 'too-soon' };
  refreshing.add(wkey);
  let read;
  const myGen = ++gen;
  try {
    read = await readOnce(ctx);
  } finally {
    refreshing.delete(wkey);
  }
  if (!completed(read.result)) return { outcome: 'failed', result: read.result };
  store(entryKey(ctx), read, myGen);
  writeRecord(ctx);
  refreshedAt.set(wkey, _clock());
  return { outcome: 'ok', completed: true, result: read.result, readAt: read.readAt };
}

module.exports = { getRules, refreshRules, setClock, resetRulesCache, ENTRY_TTL_MS, RECORD_TTL_MS, REFRESH_WINDOW_MS };
