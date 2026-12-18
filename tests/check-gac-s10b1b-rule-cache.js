'use strict';

// gac-s10b1b: the organisation rule file cache (5 minutes per organisation, product and repository), the per-person
// reachability record (60 seconds), single flight for the file read, and the refresh route (one per product per 30 seconds).
// Plain Node with built-in assert; no network, no database. Run alone: node tests/check-gac-s10b1b-rule-cache.js
// Each test starts from a fresh module state: fresh() drops the cache, resolver, reader and gates modules from the require cache.

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const P = (rel) => path.join(ROOT, rel);
const CACHE_PATH = P('src/web-ui/modules/tenant-rules-cache.js');
const RESOLVER_PATH = P('src/web-ui/modules/tenant-rules.js');
const READER_PATH = P('src/web-ui/adapters/tenant-rules-reader.js');
const GATES_PATH = P('src/web-ui/routes/gates.js');
const FETCHER_PATH = P('src/web-ui/adapters/artefact-fetcher.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => s.replace(/\r\n/g, '\n');

const T0 = 1700000000000;
const text = (o) => JSON.stringify(Object.assign({ schemaVersion: 1 }, o));
const GOOD_A = text({ thresholds: { acceptanceCriteriaMinimum: 4, givenWhenThenMinimum: 4 }, note: 'NOTE-CANARY-A' });
const GOOD_B = text({ thresholds: { acceptanceCriteriaMinimum: 6, givenWhenThenMinimum: 5 }, note: 'NOTE-CANARY-B' });
const MALFORMED = '{"schemaVersion": 1,';
const txt = (t) => ({ outcome: 'text', text: t });
const unr = (cls) => ({ outcome: 'unreadable', class: cls });

const PA = '11111111-1111-4111-8111-111111111111';
const PA2 = '22222222-2222-4222-8222-222222222222';
const PB = '33333333-3333-4333-8333-333333333333';
const PNONE = '44444444-4444-4444-8444-444444444444';
const person = (login, extra) => Object.assign({ login, token: 'tok-' + login }, extra || {});
const alice = person('alice');
const bob = person('bob');

// ---- a fresh world: modules, a recording pool, programmable reader and listing doubles, a fake clock ----
function world(products) {
  [CACHE_PATH, RESOLVER_PATH, READER_PATH, GATES_PATH].forEach((p) => { delete require.cache[p]; });
  const gates = require(GATES_PATH);
  const tr = require(RESOLVER_PATH);
  const cache = require(CACHE_PATH);
  const rd = require(READER_PATH);
  cache.resetRulesCache();
  const w = { gates, tr, cache, rd, now: T0, readCalls: [], checkCalls: [], statements: [] };
  cache.setClock(() => w.now);
  w.products = products || [
    { product_id: PA, tenant_id: 'tenant-a', repo_provider: 'github', repo_owner: 'acme', repo_name: 'rules' },
    { product_id: PA2, tenant_id: 'tenant-a', repo_provider: 'github', repo_owner: 'acme', repo_name: 'rules-2' },
    { product_id: PB, tenant_id: 'tenant-b', repo_provider: 'github', repo_owner: 'acme', repo_name: 'rules' },
  ];
  w.pool = {
    query: async (sql, params) => {
      w.statements.push({ sql, params });
      const rows = w.products.filter((p) => p.product_id === params[0] && p.tenant_id === params[1])
        .map((p) => ({ repo_provider: p.repo_provider, repo_owner: p.repo_owner, repo_name: p.repo_name }));
      return { rows };
    },
  };
  w.read = () => txt(GOOD_A);
  w.check = () => ({ outcome: 'readable' });
  rd.setReadTenantRulesFile(async (a) => { w.readCalls.push(a); return w.read(a); });
  rd.setCheckRepositoryReadable(async (a) => { w.checkCalls.push(a); return w.check(a); });
  w.resolve = (who, extra) => tr.resolveTenantRules(Object.assign({
    pool: w.pool, journeyTenantId: 'tenant-a', sessionTenantId: 'tenant-a', productId: PA, token: who.token, login: who.login, log: () => {},
  }, extra || {}));
  return w;
}
const prod = () => ({ NODE_ENV: 'production', DATABASE_URL: undefined });
function withEnv(env, fn) {
  const saved = {};
  Object.keys(env).forEach((k) => { saved[k] = process.env[k]; if (env[k] === undefined) delete process.env[k]; else process.env[k] = env[k]; });
  const restore = () => Object.keys(saved).forEach((k) => { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; });
  return Promise.resolve().then(fn).then((v) => { restore(); return v; }, (e) => { restore(); throw e; });
}
const hasNoText = (res, ...canaries) => {
  assert.strictEqual(res.settings, null);
  assert.ok(!res.note);
  assert.strictEqual(res.hash, 'none');
  const s = JSON.stringify(res);
  canaries.forEach((c) => assert.ok(!s.includes(c), 'result must not contain ' + c));
};
function deferred() { let resolve; const promise = new Promise((r) => { resolve = r; }); return { promise, resolve }; }

// ---- the refresh handler's mock request and response ----
function mockReq(over) {
  const o = over || {};
  return {
    method: 'POST', url: '/gates/rules/refresh', headers: {},
    session: Object.assign({ accessToken: 'tok-alice', login: 'alice', userId: 'u1', tenantId: 'tenant-a', role: 'engineer', csrfToken: 'c' }, o.session || {}),
    body: o.body === undefined ? { _csrf: 'c', product: PA } : o.body,
  };
}
function mockRes() {
  const r = { status: null, headers: {}, body: '' };
  r.writeHead = (s, h) => { r.status = s; Object.assign(r.headers, h || {}); };
  r.setHeader = (k, v) => { r.headers[k] = v; };
  r.end = (b) => { r.body = b === undefined ? '' : String(b); };
  return r;
}
async function refresh(w, over) {
  const req = mockReq(over);
  const res = mockRes();
  await w.gates.handlePostRulesRefresh(req, res, w.pool);
  return res;
}
const loc = (res) => res.headers.Location;

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
const run = (fn) => () => withEnv(prod(), fn);
const savedInfo = console.info;

// ===================== Unit tests: the cache =====================
test('U1 AC1 the same person is served from the cache inside 5 minutes and the reader is not called', run(async () => {
  const w = world();
  const first = await w.resolve(alice);
  w.now += 59999;
  const second = await w.resolve(alice);
  assert.strictEqual(w.readCalls.length, 1);
  assert.strictEqual(second.state, 'file');
  assert.strictEqual(second.hash, first.hash);
  assert.strictEqual(second.readAt, first.readAt);
  assert.strictEqual(w.checkCalls.length, 0, 'her own read is her reachability record for 60 seconds');
  w.now = T0 + 299999;
  const third = await w.resolve(alice);
  assert.strictEqual(w.readCalls.length, 1, 'still the cached file at one millisecond inside 5 minutes');
  assert.strictEqual(w.checkCalls.length, 1, 'her record has expired, so one listing with her own token');
  assert.strictEqual(third.readAt, first.readAt);
}));

test('U2 AC1 the tenant-scoped product lookup runs on every resolve', run(async () => {
  const w = world();
  for (let i = 0; i < 3; i++) await w.resolve(alice);
  assert.strictEqual(w.readCalls.length, 1);
  assert.strictEqual(w.statements.length, 3);
  w.statements.forEach((s) => assert.deepStrictEqual(s.params, [PA, 'tenant-a']));
}));

test('U3 AC2 the entry expires after 5 minutes', run(async () => {
  const w = world();
  let n = 0;
  w.read = () => txt(n++ === 0 ? GOOD_A : GOOD_B);
  const a = await w.resolve(alice);
  w.now = T0 + 299999;
  await w.resolve(alice);
  assert.strictEqual(w.readCalls.length, 1);
  w.now = T0 + 300001;
  const c = await w.resolve(alice);
  assert.strictEqual(w.readCalls.length, 2);
  assert.strictEqual(c.note, 'NOTE-CANARY-B');
  assert.notStrictEqual(c.hash, a.hash);
}));

for (const cls of ['repository-not-visible', 'fetch-failed', 'timeout', 'not-a-file']) {
  test('U4 AC3 an unreadable result (' + cls + ') is never cached', run(async () => {
    const w = world();
    let n = 0;
    w.read = () => (n++ === 0 ? unr(cls) : txt(GOOD_A));
    const first = await w.resolve(alice);
    assert.strictEqual(first.state, 'unreadable');
    assert.strictEqual(first.class, cls);
    const second = await w.resolve(alice);
    assert.strictEqual(w.readCalls.length, 2);
    assert.strictEqual(second.state, 'file');
  }));
}

test('U5 AC3 an unreadable read after expiry does not replace a good entry and serves no old copy', run(async () => {
  const w = world();
  await w.resolve(alice);
  w.now += 300001;
  w.read = () => unr('fetch-failed');
  const second = await w.resolve(alice);
  assert.strictEqual(second.state, 'unreadable');
  assert.strictEqual(second.class, 'fetch-failed');
  w.read = () => txt(GOOD_A);
  const third = await w.resolve(alice);
  assert.strictEqual(third.state, 'file');
  assert.strictEqual(w.readCalls.length, 3);
}));

test('U5b AC3 a refresh that fails never replaces a cached entry with the failure', run(async () => {
  const w = world();
  await w.resolve(alice);
  w.read = () => unr('timeout');
  const out = await w.tr.refreshTenantRules({ pool: w.pool, sessionTenantId: 'tenant-a', productId: PA, token: alice.token, login: 'alice' });
  assert.deepStrictEqual(out, { outcome: 'failed', class: 'timeout' });
  const after = await w.resolve(alice);
  assert.strictEqual(after.state, 'file');
  assert.strictEqual(w.readCalls.length, 2);
}));

test('U6 AC4 a malformed result is cached and served without a new fetch', run(async () => {
  const w = world();
  w.read = () => txt(MALFORMED);
  const a = await w.resolve(alice);
  w.now += 299999;
  const b = await w.resolve(alice);
  assert.strictEqual(w.readCalls.length, 1);
  [a, b].forEach((r) => { assert.strictEqual(r.state, 'malformed'); assert.strictEqual(r.reason, 'not valid JSON'); assert.strictEqual(r.settings, null); });
  assert.strictEqual(a.hash, b.hash);
}));

test('U7 AC4 an over-1-MB result is a completed read and is cached', run(async () => {
  const w = world();
  w.read = () => ({ outcome: 'too-large' });
  const a = await w.resolve(alice);
  const b = await w.resolve(alice);
  assert.strictEqual(w.readCalls.length, 1);
  [a, b].forEach((r) => { assert.strictEqual(r.state, 'malformed'); assert.strictEqual(r.reason, 'the file is over 1 MB and cannot be read'); assert.strictEqual(r.hash, 'none'); });
}));

test('U7b a cached no-file entry is served inside 5 minutes and the settings are recomputed from the entry', run(async () => {
  const w = world();
  w.read = () => ({ outcome: 'no-file' });
  const a = await w.resolve(alice);
  const b = await w.resolve(alice);
  assert.strictEqual(w.readCalls.length, 1);
  assert.strictEqual(a.state, 'no-file');
  assert.deepStrictEqual(a.settings, b.settings);
  assert.notStrictEqual(a.settings, b.settings, 'each use recomputes its own settings object');
}));

test('U8 AC5 ten concurrent cold resolutions read the file once', run(async () => {
  const w = world();
  const gate = deferred();
  const seen = [];
  w.rd.setReadTenantRulesFile(async (a) => { w.readCalls.push(a); seen.push(a.token); await gate.promise; return txt(GOOD_A); });
  const people = Array.from({ length: 10 }, (_, i) => person('person' + i));
  const all = people.map((p) => w.resolve(p));
  while (w.readCalls.length === 0) await sleep(1);
  await sleep(10);
  gate.resolve();
  const results = await Promise.all(all);
  assert.strictEqual(w.readCalls.length, 1);
  results.forEach((r) => assert.strictEqual(r.state, 'file'));
  assert.strictEqual(new Set(results.map((r) => r.hash)).size, 1);
  assert.strictEqual(w.checkCalls.length, 9);
  const first = seen[0];
  w.checkCalls.forEach((c) => assert.notStrictEqual(c.token, first));
  assert.strictEqual(new Set(w.checkCalls.map((c) => c.token)).size, 9);
}));

test('U9 AC6 two tenants on one repository each have their own entry', run(async () => {
  const w = world();
  w.read = () => txt(w.readCalls.length === 1 ? GOOD_A : GOOD_B);
  const bobB = person('bobb');
  const ids = { a: { journeyTenantId: 'tenant-a', sessionTenantId: 'tenant-a', productId: PA }, b: { journeyTenantId: 'tenant-b', sessionTenantId: 'tenant-b', productId: PB } };
  const r1 = await w.resolve(alice, ids.a);
  const r2 = await w.resolve(bobB, ids.b);
  const r3 = await w.resolve(alice, ids.a);
  const r4 = await w.resolve(bobB, ids.b);
  assert.strictEqual(w.readCalls.length, 2);
  assert.strictEqual(r1.note, 'NOTE-CANARY-A');
  assert.strictEqual(r3.note, 'NOTE-CANARY-A');
  assert.strictEqual(r2.note, 'NOTE-CANARY-B');
  assert.strictEqual(r4.note, 'NOTE-CANARY-B');
}));

test('U10 AC6 names that would concatenate alike get separate entries', run(async () => {
  const pairs = [
    [{ tenant: 'ab', product: 'c-1', owner: 'o', repo: 'r' }, { tenant: 'a', product: 'bc-1', owner: 'o', repo: 'r' }],
    [{ tenant: 't', product: PA, owner: 'acme-rules', repo: 'x' }, { tenant: 't', product: PA2, owner: 'acme', repo: 'rules-x' }],
  ];
  for (const [x, y] of pairs) {
    const w = world([
      { product_id: x.product, tenant_id: x.tenant, repo_provider: 'github', repo_owner: x.owner, repo_name: x.repo },
      { product_id: y.product, tenant_id: y.tenant, repo_provider: 'github', repo_owner: y.owner, repo_name: y.repo },
    ]);
    w.read = () => txt(w.readCalls.length === 1 ? GOOD_A : GOOD_B); // the first read is x's, the second y's
    const via = (s) => ({ journeyTenantId: s.tenant, sessionTenantId: s.tenant, productId: s.product });
    const a1 = await w.resolve(alice, via(x));
    const b1 = await w.resolve(alice, via(y));
    const a2 = await w.resolve(alice, via(x));
    const b2 = await w.resolve(alice, via(y));
    assert.strictEqual(w.readCalls.length, 2);
    assert.strictEqual(a1.note, 'NOTE-CANARY-A');
    assert.strictEqual(a2.note, 'NOTE-CANARY-A');
    assert.strictEqual(b1.note, 'NOTE-CANARY-B');
    assert.strictEqual(b2.note, 'NOTE-CANARY-B');
  }
}));

test('U11 AC6 a product whose repository changes gets a new entry', run(async () => {
  const w = world();
  w.read = (a) => txt(a.repo === 'rules' ? GOOD_A : GOOD_B);
  await w.resolve(alice);
  w.products[0].repo_name = 'rules-v2';
  const second = await w.resolve(alice);
  assert.strictEqual(w.readCalls.length, 2);
  assert.strictEqual(second.note, 'NOTE-CANARY-B');
}));

// ---- AC7: a colleague warmed the cache, this person's token cannot read ----
for (const cls of ['repository-not-visible', 'fetch-failed', 'timeout']) {
  test('U12 AC7 a person whose listing fails with ' + cls + ' is unreadable with that class and sees nothing cached', run(async () => {
    const w = world();
    const a = await w.resolve(alice);
    assert.strictEqual(a.state, 'file');
    w.check = () => unr(cls);
    const b = await w.resolve(bob);
    assert.strictEqual(b.state, 'unreadable');
    assert.strictEqual(b.class, cls);
    assert.strictEqual(w.checkCalls.length, 1);
    assert.strictEqual(w.checkCalls[0].token, bob.token);
    hasNoText(b, 'NOTE-CANARY-A', a.hash);
    assert.strictEqual(w.readCalls.length, 1);
    const again = await w.resolve(alice);
    assert.strictEqual(again.state, 'file');
    assert.strictEqual(w.readCalls.length, 1);
    await w.resolve(bob);
    assert.strictEqual(w.checkCalls.length, 2, 'a failure writes no record');
  }));
}

test('U12b AC7 a root listing that throws is classified, not thrown', run(async () => {
  const w = world();
  await w.resolve(alice);
  w.rd.setCheckRepositoryReadable(async () => { throw new Error('boom'); });
  const b = await w.resolve(bob);
  assert.strictEqual(b.state, 'unreadable');
  assert.strictEqual(b.class, 'fetch-failed');
  hasNoText(b, 'NOTE-CANARY-A');
}));

test('U15 AC7 a failed check is not remembered and a later success is', run(async () => {
  const w = world();
  await w.resolve(alice);
  w.check = () => unr('fetch-failed');
  assert.strictEqual((await w.resolve(bob)).state, 'unreadable');
  w.check = () => ({ outcome: 'readable' });
  const second = await w.resolve(bob);
  assert.strictEqual(second.state, 'file');
  assert.strictEqual(second.note, 'NOTE-CANARY-A');
  assert.strictEqual(w.checkCalls.length, 2);
  await w.resolve(bob);
  assert.strictEqual(w.checkCalls.length, 2);
}));

test('U16 AC8 a reachability record under 60 seconds old means no root listing', run(async () => {
  const w = world();
  await w.resolve(alice);
  await w.resolve(bob);
  assert.strictEqual(w.checkCalls.length, 1);
  w.now = T0 + 59999;
  await w.resolve(bob);
  assert.strictEqual(w.checkCalls.length, 1);
  w.now = T0 + 60001;
  await w.resolve(bob);
  assert.strictEqual(w.checkCalls.length, 2);
  assert.strictEqual(w.readCalls.length, 1);
}));

test('U17 AC9 a person who passed the check receives the note and the file settings', run(async () => {
  const w = world();
  const a = await w.resolve(alice);
  const b = await w.resolve(bob);
  assert.strictEqual(b.state, 'file');
  assert.strictEqual(b.note, 'NOTE-CANARY-A');
  assert.strictEqual(b.settings.acceptanceCriteriaMinimum, 4);
  assert.strictEqual(b.settings.givenWhenThenMinimum, 4);
  assert.strictEqual(b.hash, a.hash);
}));

test('U18 AC16 ten concurrent callers of a warm cache: the first caller cannot read, the nine can', run(async () => {
  const w = world();
  await w.resolve(person('carol'));
  w.rd.setCheckRepositoryReadable(async (a) => { w.checkCalls.push(a); await sleep(5); return a.token === 'tok-person0' ? unr('repository-not-visible') : { outcome: 'readable' }; });
  const people = Array.from({ length: 10 }, (_, i) => person('person' + i));
  const results = await Promise.all(people.map((p) => w.resolve(p)));
  assert.strictEqual(results[0].state, 'unreadable');
  assert.strictEqual(results[0].class, 'repository-not-visible');
  hasNoText(results[0], 'NOTE-CANARY-A');
  results.slice(1).forEach((r) => { assert.strictEqual(r.state, 'file'); assert.strictEqual(r.note, 'NOTE-CANARY-A'); });
  assert.strictEqual(w.checkCalls.length, 10);
  assert.strictEqual(new Set(w.checkCalls.map((c) => c.token)).size, 10);
  assert.strictEqual(w.readCalls.length, 1);
}));

// a per-token held reader: calls wait until released; outcomes by token
function heldReader(w, byToken) {
  const gate = deferred();
  w.rd.setReadTenantRulesFile(async (a) => { w.readCalls.push(a); await gate.promise; return byToken[a.token](); });
  return gate;
}

test('U19 AC17 a shared read that ended unreadable is not handed to waiters: each retries once with its own token', run(async () => {
  const w = world();
  const gate = heldReader(w, { 'tok-f': () => unr('fetch-failed'), 'tok-w1': () => unr('timeout'), 'tok-w2': () => unr('repository-not-visible') });
  const people = { f: person('f'), w1: person('w1'), w2: person('w2') };
  const all = Object.values(people).map((p) => w.resolve(p));
  while (w.readCalls.length === 0) await sleep(1);
  await sleep(10);
  gate.resolve();
  const [rf, r1, r2] = await Promise.all(all);
  assert.strictEqual(w.readCalls.length, 3);
  assert.strictEqual(new Set(w.readCalls.map((c) => c.token)).size, 3);
  assert.deepStrictEqual([rf.class, r1.class, r2.class], ['fetch-failed', 'timeout', 'repository-not-visible']);
  [rf, r1, r2].forEach((r) => assert.strictEqual(r.state, 'unreadable'));
}));

test('U20 AC17 a waiter whose own retry succeeds is not refused because the first caller failed', run(async () => {
  const w = world();
  const gate = heldReader(w, { 'tok-f': () => unr('fetch-failed'), 'tok-w': () => txt(GOOD_A) });
  const all = [person('f'), person('w')].map((p) => w.resolve(p));
  while (w.readCalls.length === 0) await sleep(1);
  await sleep(10);
  gate.resolve();
  const [rf, rw] = await Promise.all(all);
  assert.strictEqual(rf.state, 'unreadable');
  assert.strictEqual(rf.class, 'fetch-failed');
  assert.strictEqual(rw.state, 'file');
  assert.strictEqual(rw.note, 'NOTE-CANARY-A');
  assert.strictEqual(w.readCalls.length, 2);
  assert.deepStrictEqual(w.readCalls.map((c) => c.token).sort(), ['tok-f', 'tok-w']);
}));

test('U20b AC17 a waiter that succeeds on retry stores its entry and a later caller is served from it', run(async () => {
  const w = world();
  const gate = heldReader(w, { 'tok-f': () => unr('fetch-failed'), 'tok-w': () => txt(GOOD_A) });
  const all = [person('f'), person('w')].map((p) => w.resolve(p));
  while (w.readCalls.length === 0) await sleep(1);
  await sleep(10);
  gate.resolve();
  await Promise.all(all);
  const later = await w.resolve(person('later'));
  assert.strictEqual(later.state, 'file');
  assert.strictEqual(w.readCalls.length, 2, 'served from the entry the waiter stored');
  assert.strictEqual(w.checkCalls.length, 1, 'after its own reachability check');
  assert.strictEqual(w.checkCalls[0].token, 'tok-later');
}));

for (const [label, login] of [['empty string', ''], ['null', null], ['undefined', undefined]]) {
  test('U21 AC18 a session with login ' + label + ' lists every time and writes no record', run(async () => {
    const w = world();
    await w.resolve(alice);
    const s = { token: 'tok-s1', login };
    const one = await w.resolve(s);
    const two = await w.resolve(s);
    assert.strictEqual(one.state, 'file');
    assert.strictEqual(two.state, 'file');
    assert.strictEqual(w.checkCalls.length, 2);
  }));
}

test('U24 AC18 a session with no login cannot vouch for anyone else', run(async () => {
  const w = world();
  await w.resolve(alice);
  const ok = await w.resolve({ token: 'tok-s1', login: '' });
  assert.strictEqual(ok.state, 'file');
  w.check = (a) => (a.token === 'tok-bad' ? unr('repository-not-visible') : { outcome: 'readable' });
  const bad = await w.resolve({ token: 'tok-bad', login: '' });
  assert.strictEqual(bad.state, 'unreadable');
  hasNoText(bad, 'NOTE-CANARY-A');
  assert.strictEqual(w.checkCalls.length, 2);
}));

test('U25 the first reader of a cold cache is vouched for by its own read: no listing for it', run(async () => {
  const w = world();
  await w.resolve(alice);
  await w.resolve(alice);
  assert.strictEqual(w.checkCalls.length, 0);
}));

// ===================== Integration tests: the refresh route =====================
test('I1 AC10 a valid refresh re-reads at once and replaces the entry', run(async () => {
  const w = world();
  await w.resolve(alice);
  w.read = () => txt(GOOD_B);
  const res = await refresh(w);
  assert.strictEqual(w.readCalls.length, 2);
  assert.strictEqual(res.status, 303);
  assert.strictEqual(loc(res), '/gates?product=' + PA + '&refresh=ok');
  const after = await w.resolve(alice);
  assert.strictEqual(after.note, 'NOTE-CANARY-B');
  assert.strictEqual(w.readCalls.length, 2);
}));

test('I2 AC10 the refresh read uses the refreshing person\'s own token', run(async () => {
  const w = world();
  await w.resolve(alice);
  w.read = () => txt(GOOD_B);
  await refresh(w, { session: { accessToken: 'tok-bob', login: 'bob' } });
  assert.strictEqual(w.readCalls[1].token, 'tok-bob');
}));

test('I3 AC11 a second refresh inside 30 seconds reads nothing and says too soon', run(async () => {
  const w = world();
  await w.resolve(alice);
  w.read = () => txt(GOOD_B);
  await refresh(w);
  w.now += 29900;
  const res = await refresh(w);
  assert.strictEqual(res.status, 303);
  assert.strictEqual(loc(res), '/gates?product=' + PA + '&refresh=too-soon');
  assert.strictEqual(w.readCalls.length, 2);
}));

test('I4 AC11 the 30-second window is per product and ends', run(async () => {
  const w = world();
  await w.resolve(alice);
  await w.resolve(alice, { productId: PA2 });
  const base = w.readCalls.length;
  assert.strictEqual(loc(await refresh(w)), '/gates?product=' + PA + '&refresh=ok');
  w.now += 1000;
  assert.strictEqual(loc(await refresh(w, { body: { _csrf: 'c', product: PA2 } })), '/gates?product=' + PA2 + '&refresh=ok');
  w.now = T0 + 30100;
  assert.strictEqual(loc(await refresh(w)), '/gates?product=' + PA + '&refresh=ok');
  assert.strictEqual(w.readCalls.length, base + 3);
}));

test('I4b AC11 a refresh while another refresh of the same product is reading is too soon', run(async () => {
  const w = world();
  await w.resolve(alice);
  const gate = deferred();
  w.rd.setReadTenantRulesFile(async (a) => { w.readCalls.push(a); await gate.promise; return txt(GOOD_B); });
  const first = refresh(w);
  while (w.readCalls.length < 2) await sleep(1);
  const second = await refresh(w);
  assert.strictEqual(loc(second), '/gates?product=' + PA + '&refresh=too-soon');
  gate.resolve();
  assert.strictEqual(loc(await first), '/gates?product=' + PA + '&refresh=ok');
  assert.strictEqual(w.readCalls.length, 2);
}));

test('I5 AC12 a failed refresh keeps the cached entry unchanged', run(async () => {
  const w = world();
  const before = await w.resolve(alice);
  w.read = () => unr('fetch-failed');
  const res = await refresh(w);
  assert.strictEqual(loc(res), '/gates?product=' + PA + '&refresh=failed&class=fetch-failed');
  const after = await w.resolve(alice);
  assert.strictEqual(after.state, 'file');
  assert.strictEqual(after.hash, before.hash);
  assert.strictEqual(after.note, before.note);
  assert.strictEqual(after.readAt, before.readAt);
  assert.strictEqual(w.readCalls.length, 2);
}));

for (const [id, body, session] of [
  ['I6', { product: PA }, null],
  ['I7', { _csrf: 'wrong', product: PA }, null],
  ['I8', { _csrf: 'c', product: PA }, { csrfToken: undefined }],
]) {
  test(id + ' AC13 a refresh with no valid CSRF token is rejected and nothing is read', run(async () => {
    const w = world();
    const reads = w.readCalls.length;
    const res = await refresh(w, { body, session: session || {} });
    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body, 'Forbidden');
    assert.ok(!loc(res));
    assert.strictEqual(w.readCalls.length, reads);
    assert.strictEqual(w.checkCalls.length, 0);
    assert.strictEqual(w.statements.length, 0);
  }));
}

for (const [id, bad] of [['I9', 'abc'], ['I10', ''], ['I11', '11111111-1111-4111-8111-11111111111'], ['I12', '../etc/passwd'], ['I13', PA + "' OR 1=1"], ['I13b', undefined]]) {
  test(id + ' AC14 a product id that is not a UUID answers 404 with no query and no read (' + String(bad) + ')', run(async () => {
    const w = world();
    const res = await refresh(w, { body: { _csrf: 'c', product: bad } });
    assert.strictEqual(res.status, 404);
    assert.ok(!loc(res));
    assert.strictEqual(w.statements.length, 0);
    assert.strictEqual(w.readCalls.length, 0);
    assert.strictEqual(w.checkCalls.length, 0);
  }));
}

test('I14 AC15 a viewer is refused exactly as gate-confirm refuses a viewer', run(async () => {
  const w = world();
  const { requireNonViewer } = require(P('src/web-ui/middleware/require-non-viewer'));
  const viewerReq = () => mockReq({ session: { role: 'viewer' } });
  const guarded = async (handler) => {
    const req = viewerReq(); const res = mockRes();
    let ok = false;
    await requireNonViewer(req, res, () => { ok = true; });
    if (ok) await handler(req, res);
    return res;
  };
  const gateConfirm = await guarded(async (req, res) => { res.writeHead(200); res.end('confirmed'); });
  let called = false;
  const refreshed = await guarded(async (req, res) => { called = true; await w.gates.handlePostRulesRefresh(req, res, w.pool); });
  assert.strictEqual(gateConfirm.status, 403);
  assert.strictEqual(refreshed.status, gateConfirm.status);
  assert.strictEqual(refreshed.body, gateConfirm.body);
  assert.strictEqual(called, false);
  assert.strictEqual(w.readCalls.length, 0);
  assert.strictEqual(w.checkCalls.length, 0);
}));

const strip = (src) => norm(src).replace(/^\s*\/\/.*$/gm, '');

test('I15 AC13 AC15 server.js registers the refresh route behind the role gate, and the handler calls the CSRF guard first', () => {
  const server = strip(fs.readFileSync(P('src/web-ui/server.js'), 'utf8'));
  const at = server.indexOf("pathname === '/gates/rules/refresh' && req.method === 'POST'");
  assert.ok(at !== -1, 'the route is registered');
  const branch = server.slice(at, server.indexOf('} else if', at + 10));
  const gate = branch.indexOf('requireNonViewer(');
  const handler = branch.indexOf('handlePostRulesRefresh(');
  assert.ok(gate !== -1 && handler !== -1 && gate < handler, 'the role gate runs before the handler');
  assert.ok(/authGuard\(/.test(branch), 'behind the sign-in guard');
  assert.ok(/handlePostRulesRefresh/.test(server.split('\n').filter((l) => /require\('\.\/routes\/gates'\)/.test(l)).join('')), 'the handler is imported from routes/gates');
  const gatesSrc = strip(fs.readFileSync(GATES_PATH_SRC(), 'utf8'));
  const h = gatesSrc.slice(gatesSrc.indexOf('async function handlePostRulesRefresh'));
  const session = h.indexOf('accessToken');
  const csrf = h.indexOf('_csrf.csrfGuard(req, res)');
  const firstUse = h.search(/req\.body|refreshTenantRules\(/);
  assert.ok(session !== -1 && csrf > session && csrf < firstUse, 'session check, then the CSRF guard, then anything else');
});
function GATES_PATH_SRC() { return GATES_PATH; }

test('I16 AC19 a failed refresh does not start the 30-second window', run(async () => {
  const w = world();
  await w.resolve(alice);
  let n = 0;
  w.read = () => (n++ === 0 ? unr('fetch-failed') : txt(GOOD_B));
  const first = await refresh(w);
  assert.strictEqual(loc(first), '/gates?product=' + PA + '&refresh=failed&class=fetch-failed');
  const second = await refresh(w);
  assert.strictEqual(loc(second), '/gates?product=' + PA + '&refresh=ok');
  assert.strictEqual(w.readCalls.length, 3);
  assert.strictEqual((await w.resolve(alice)).note, 'NOTE-CANARY-B');
}));

test('I17 AC20 a refresh for another tenant\'s product answers 404 after exactly one tenant-scoped query', run(async () => {
  const w = world();
  const res = await refresh(w, { body: { _csrf: 'c', product: PB } });
  assert.strictEqual(res.status, 404);
  assert.ok(!loc(res));
  assert.strictEqual(w.statements.length, 1);
  assert.deepStrictEqual(w.statements[0].params, [PB, 'tenant-a']);
  assert.ok(/product_id = \$1 AND tenant_id = \$2/.test(w.statements[0].sql));
  assert.strictEqual(w.readCalls.length, 0);
  assert.strictEqual(w.checkCalls.length, 0);
  const nowhere = await refresh(w, { body: { _csrf: 'c', product: PNONE } });
  assert.strictEqual(nowhere.status, res.status);
  assert.strictEqual(nowhere.body, res.body);
}));

// AC21: every outcome is a 303 redirect with the stated query string
const outcomes = [
  ['I18', 'success', () => {}, 'refresh=ok'],
  ['I20', 'repository-not-visible', (w) => { w.read = () => unr('repository-not-visible'); }, 'refresh=failed&class=repository-not-visible'],
  ['I21', 'fetch-failed', (w) => { w.read = () => unr('fetch-failed'); }, 'refresh=failed&class=fetch-failed'],
  ['I22', 'timeout', (w) => { w.read = () => unr('timeout'); }, 'refresh=failed&class=timeout'],
  ['I23', 'not-a-file', (w) => { w.read = () => unr('not-a-file'); }, 'refresh=failed&class=not-a-file'],
  ['I24', 'reader not wired', (w) => { w.rd.setReadTenantRulesFile(async () => { throw new Error('Adapter not wired: readTenantRulesFile. Call setReadTenantRulesFile() with a real implementation before use.'); }); }, 'refresh=failed&class=reader-not-wired'],
  ['I26', 'no repository', (w) => { w.products[0].repo_owner = null; }, 'refresh=no-repository'],
];
for (const [id, label, setup, suffix] of outcomes) {
  test(id + ' AC21 refresh outcome ' + label + ' is a 303 to ' + suffix, run(async () => {
    const w = world();
    await w.resolve(alice);
    const reads = w.readCalls.length;
    setup(w);
    const res = await refresh(w);
    assert.strictEqual(res.status, 303);
    assert.strictEqual(loc(res), '/gates?product=' + PA + '&' + suffix);
    if (id === 'I26') assert.strictEqual(w.readCalls.length, reads, 'nothing is read for a product with no repository');
  }));
}
test('I19 AC21 a second refresh inside 30 seconds is a 303 to refresh=too-soon', run(async () => {
  const w = world();
  await refresh(w);
  const res = await refresh(w);
  assert.strictEqual(res.status, 303);
  assert.strictEqual(loc(res), '/gates?product=' + PA + '&refresh=too-soon');
}));
test('I25 AC21 a class that is not one of the fixed names is never echoed', run(async () => {
  const w = world();
  w.read = () => ({ outcome: 'unreadable', class: 'evil&x=1<script>' });
  const res = await refresh(w);
  const l = loc(res);
  assert.ok(!/evil|<|x=1/.test(l), l);
  assert.ok(new RegExp('^/gates\\?product=' + PA + '&refresh=failed(&class=[a-z-]+)?$').test(l), l);
  const named = /class=([a-z-]+)/.exec(l);
  assert.ok(!named || ['repository-not-visible', 'fetch-failed', 'timeout', 'not-a-file', 'reader-not-wired', 'tenant-mismatch', 'product-not-found', 'lookup-failed', 'provider-unsupported'].includes(named[1]));
}));
test('I25b AC21 a lookup that throws is a failed refresh redirect, never a 500', run(async () => {
  const w = world();
  w.pool.query = async () => { throw new Error('database down'); };
  const res = await refresh(w);
  assert.strictEqual(res.status, 303);
  assert.strictEqual(loc(res), '/gates?product=' + PA + '&refresh=failed&class=lookup-failed');
}));
test('I25c a session with no access token is sent to sign in and nothing is read', run(async () => {
  const w = world();
  const res = await refresh(w, { session: { accessToken: undefined } });
  assert.strictEqual(res.status, 302);
  assert.strictEqual(w.statements.length, 0);
}));

// AC7 with the real reachability implementation over a fetch double
for (const [id, label, make, cls] of [
  ['I27', 'not found', (ad) => new ad.ArtefactNotFoundError('acme/rules', ''), 'repository-not-visible'],
  ['I28', 'a server error', (ad) => new ad.ArtefactFetchError('boom', undefined), 'fetch-failed'],
  ['I29', 'a timeout', (ad) => new ad.ArtefactFetchError('slow', 'timeout'), 'timeout'],
]) {
  test(id + ' AC7 the real root listing: ' + label + ' gives ' + cls, run(async () => {
    const w = world();
    const ad = require(FETCHER_PATH);
    const seen = [];
    ad.setFetchRepoPath(async (owner, repo, p, token) => {
      seen.push({ p, token });
      if (token === 'tok-bob') throw make(ad);
      return [];
    });
    w.rd.setCheckRepositoryReadable(w.rd.realCheckRepositoryReadable);
    try {
      const a = await w.resolve(alice);
      assert.strictEqual(a.state, 'file');
      const b = await w.resolve(bob);
      assert.strictEqual(b.state, 'unreadable');
      assert.strictEqual(b.class, cls);
      hasNoText(b, 'NOTE-CANARY-A');
      assert.deepStrictEqual(seen, [{ p: '', token: 'tok-bob' }]);
    } finally {
      ad.setFetchRepoPath(null);
    }
  }));
}

// ===================== NFR tests =====================
test('N1 a cached read with a valid reachability record adds under 50 ms (median of 21)', run(async () => {
  const w = world();
  await w.resolve(alice);
  const times = [];
  for (let i = 0; i < 21; i++) {
    const t = process.hrtime.bigint();
    await w.resolve(alice);
    times.push(Number(process.hrtime.bigint() - t) / 1e6);
  }
  times.sort((a, b) => a - b);
  assert.ok(times[10] < 50, 'median ' + times[10] + ' ms');
}));

test('N2 tenant isolation: a record of one tenant never vouches for the same login in another', run(async () => {
  const w = world();
  const a = await w.resolve(alice, { journeyTenantId: 'tenant-a', sessionTenantId: 'tenant-a', productId: PA });
  assert.strictEqual(a.state, 'file');
  await w.resolve(alice, { journeyTenantId: 'tenant-b', sessionTenantId: 'tenant-b', productId: PB, token: 'tok-b-alice' });
  w.check = (x) => (x.token === 'tok-b-alice2' ? unr('repository-not-visible') : { outcome: 'readable' });
  w.checkCalls.length = 0;
  const b2 = await w.resolve(alice, { journeyTenantId: 'tenant-b', sessionTenantId: 'tenant-b', productId: PB, token: 'tok-b-alice2' });
  assert.strictEqual(b2.state, 'file', 'tenant-b alice has her own valid record from her own read');
  // a different tenant-b person with the same login as tenant-a's alice but never seen in tenant-b
  const w2 = world();
  await w2.resolve(alice);
  w2.products.push({ product_id: PNONE, tenant_id: 'tenant-b', repo_provider: 'github', repo_owner: 'acme', repo_name: 'rules' });
  w2.read = () => txt(GOOD_B);
  await w2.resolve(person('zed'), { journeyTenantId: 'tenant-b', sessionTenantId: 'tenant-b', productId: PNONE });
  w2.check = () => unr('repository-not-visible');
  const out = await w2.resolve({ login: 'alice', token: 'tok-other' }, { journeyTenantId: 'tenant-b', sessionTenantId: 'tenant-b', productId: PNONE });
  assert.strictEqual(out.state, 'unreadable');
  assert.strictEqual(w2.checkCalls.filter((c) => c.token === 'tok-other').length, 1);
  hasNoText(out, 'NOTE-CANARY-B');
}));

test('N3 no token appears in a cache key, a value, a result or a log line', run(async () => {
  const lines = [];
  const orig = { log: console.log, info: console.info, warn: console.warn, error: console.error };
  ['log', 'info', 'warn', 'error'].forEach((k) => { console[k] = (...a) => lines.push(a.join(' ')); });
  const results = [];
  try {
    const w = world();
    const t1 = person('alice', { token: 'TOKEN-CANARY-1' });
    const t2 = person('bob', { token: 'TOKEN-CANARY-2' });
    results.push(await w.resolve(t1), await w.resolve(t2));
    w.check = () => unr('fetch-failed');
    results.push(await w.resolve(person('carol', { token: 'TOKEN-CANARY-3' })));
    await refresh(w, { session: { accessToken: 'TOKEN-CANARY-4' } });
  } finally {
    Object.assign(console, orig);
  }
  assert.ok(!JSON.stringify(results).includes('TOKEN-CANARY'));
  assert.ok(!lines.join('\n').includes('TOKEN-CANARY'));
  const src = norm(fs.readFileSync(CACHE_PATH, 'utf8'));
  const keys = src.match(/JSON\.stringify\(\[[^\]]*\]\)/g) || [];
  assert.ok(keys.length >= 3);
  keys.forEach((k) => assert.ok(!/token/i.test(k), k));
  assert.ok(!/console\./.test(src), 'the cache module logs nothing');
}));

// ---- review follow-ups: no record is ever written on a failure path; keys; deadlines; races; the id gate ----
test('R1 AC7 no reachability record follows a failed shared read or a failed retry', run(async () => {
  const w = world();
  const gate = heldReader(w, { 'tok-f': () => unr('fetch-failed'), 'tok-w': () => unr('timeout') });
  const all = [person('f'), person('w')].map((p) => w.resolve(p));
  while (w.readCalls.length === 0) await sleep(1);
  await sleep(10);
  gate.resolve();
  await Promise.all(all);
  w.rd.setReadTenantRulesFile(async (a) => { w.readCalls.push(a); return txt(GOOD_A); });
  await w.resolve(alice);
  w.check = () => unr('repository-not-visible');
  assert.strictEqual((await w.resolve(person('f'))).state, 'unreadable');
  assert.strictEqual((await w.resolve(person('w'))).state, 'unreadable');
}));

test('R2 AC7 a failed refresh writes no record for the person who pressed it', run(async () => {
  const w = world();
  await w.resolve(alice);
  w.read = () => unr('fetch-failed');
  await refresh(w, { session: { accessToken: 'tok-bob', login: 'bob' } });
  w.check = () => unr('repository-not-visible');
  assert.strictEqual((await w.resolve(bob)).state, 'unreadable');
}));

test('R3 AC7 a listing that throws writes no record', run(async () => {
  const w = world();
  await w.resolve(alice);
  w.rd.setCheckRepositoryReadable(async () => { throw new Error('boom'); });
  await w.resolve(bob);
  w.rd.setCheckRepositoryReadable(async (a) => { w.checkCalls.push(a); return unr('repository-not-visible'); });
  assert.strictEqual((await w.resolve(bob)).state, 'unreadable');
}));

test('R4 AC6 the same product id in two tenants has separate entries and separate records', run(async () => {
  const w = world([
    { product_id: PA, tenant_id: 'tenant-a', repo_provider: 'github', repo_owner: 'acme', repo_name: 'rules' },
    { product_id: PA, tenant_id: 'tenant-b', repo_provider: 'github', repo_owner: 'acme', repo_name: 'rules' },
  ]);
  w.read = () => txt(w.readCalls.length === 1 ? GOOD_A : GOOD_B);
  const inB = { journeyTenantId: 'tenant-b', sessionTenantId: 'tenant-b' };
  assert.strictEqual((await w.resolve(alice)).note, 'NOTE-CANARY-A');
  assert.strictEqual((await w.resolve(bob, inB)).note, 'NOTE-CANARY-B');
  assert.strictEqual(w.readCalls.length, 2);
  w.check = () => unr('repository-not-visible');
  const out = await w.resolve(alice, inB);
  assert.strictEqual(out.state, 'unreadable', 'alice of tenant-a never vouches for alice of tenant-b');
  hasNoText(out, 'NOTE-CANARY-B');
}));

test('R5 AC6 a record for one repository is not a record for another', run(async () => {
  const w = world();
  await w.resolve(alice);
  await w.resolve(alice, { productId: PA2 });
  await w.resolve(bob);
  w.check = () => unr('repository-not-visible');
  const out = await w.resolve(bob, { productId: PA2 });
  assert.strictEqual(out.state, 'unreadable', 'bob has a record for the first repository only');
  assert.strictEqual(w.checkCalls.length, 2);
}));

test('R6 the budgets are 1500 ms from the start of each read and each listing', run(async () => {
  const w = world();
  const before = Date.now();
  await w.resolve(alice);
  await w.resolve(bob);
  const after = Date.now();
  [w.readCalls[0], w.checkCalls[0]].forEach((c) => assert.ok(c.deadline >= before + 1495 && c.deadline <= after + 1505, 'deadline ' + (c.deadline - before)));
}));

test('R7 a slow earlier read never overwrites the entry a refresh stored', run(async () => {
  const w = world();
  const gate = deferred();
  w.rd.setReadTenantRulesFile(async (a) => { w.readCalls.push(a); if (w.readCalls.length === 1) { await gate.promise; return txt(GOOD_A); } return txt(GOOD_B); });
  const slow = w.resolve(alice);
  while (w.readCalls.length < 1) await sleep(1);
  const out = await refresh(w, { session: { accessToken: 'tok-bob', login: 'bob' } });
  assert.strictEqual(loc(out), '/gates?product=' + PA + '&refresh=ok');
  gate.resolve();
  await slow;
  const after = await w.resolve(bob);
  assert.strictEqual(after.note, 'NOTE-CANARY-B');
  assert.strictEqual(w.readCalls.length, 2);
}));

test('R8 a caller that arrives after a waiter stored its entry is not reading again', run(async () => {
  const w = world();
  const gate = heldReader(w, { 'tok-f': () => unr('fetch-failed'), 'tok-w1': () => txt(GOOD_A), 'tok-w2': () => txt(GOOD_A) });
  const all = [person('f'), person('w1')].map((p) => w.resolve(p));
  while (w.readCalls.length === 0) await sleep(1);
  await sleep(10);
  gate.resolve();
  await Promise.all(all);
  const n = w.readCalls.length;
  await w.resolve(person('w2'));
  assert.strictEqual(w.readCalls.length, n);
}));

test('R9 AC14 only a whole UUID passes the id gate', run(async () => {
  for (const bad of ['x' + PA, PA + 'x', PA.replace(/-/g, ''), '11111111-zzzz-4111-8111-111111111111', '11111111-1111-4111-8111-1111111111111', ' ' + PA, PA + '\n', PA + '&refresh=ok', 'a\r\nSet-Cookie: x=1']) {
    const w = world();
    const res = await refresh(w, { body: { _csrf: 'c', product: bad } });
    assert.strictEqual(res.status, 404, JSON.stringify(bad));
    assert.strictEqual(w.statements.length, 0);
  }
  const w = world();
  const res = await refresh(w, { body: { _csrf: 'c', product: PA.toUpperCase() } });
  assert.notStrictEqual(res.status, 404, 'an upper case UUID is a UUID');
}));

test('R10 AC15 the route returns after the role gate refuses (source scan of the registration)', () => {
  const server = strip(fs.readFileSync(P('src/web-ui/server.js'), 'utf8'));
  const at = server.indexOf("pathname === '/gates/rules/refresh' && req.method === 'POST'");
  const branch = server.slice(at, server.indexOf('} else if', at + 10));
  assert.ok(branch.indexOf('if (!_rnvOk) return;') !== -1);
  assert.ok(branch.indexOf('if (!_rnvOk) return;') < branch.indexOf('handlePostRulesRefresh('));
});

test('R11 AC20 the tenant and the token come from the session, never from the form', run(async () => {
  const w = world();
  const res = await refresh(w, { body: { _csrf: 'c', product: PB, tenant: 'tenant-b', tenantId: 'tenant-b' } });
  assert.strictEqual(res.status, 404);
  assert.deepStrictEqual(w.statements[0].params, [PB, 'tenant-a']);
  const ok = await refresh(w, { body: { _csrf: 'c', product: PA, token: 'tok-evil', login: 'evil' } });
  assert.strictEqual(loc(ok), '/gates?product=' + PA + '&refresh=ok');
  assert.strictEqual(w.readCalls[0].token, 'tok-alice');
}));

test('R12 the 404 carries the nosniff header', run(async () => {
  const w = world();
  const res = await refresh(w, { body: { _csrf: 'c', product: 'abc' } });
  assert.strictEqual(res.headers['X-Content-Type-Options'], 'nosniff');
}));

// ---- runner ----
(async () => {
  console.info = () => {}; // the CSRF guard logs one line per check
  let passed = 0; let failed = 0;
  for (const t of tests) {
    try { await t.fn(); passed++; savedInfo(' ok  ' + t.name); } catch (e) { failed++; savedInfo(' FAIL ' + t.name + '\n    ' + (e && e.stack || e)); }
  }
  savedInfo('[gac-s10b1b] ' + passed + ' passed, ' + failed + ' failed (' + tests.length + ' tests)');
  process.exit(failed ? 1 : 0);
})();
