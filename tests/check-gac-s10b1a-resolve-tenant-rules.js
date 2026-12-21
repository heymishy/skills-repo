'use strict';

// gac-s10b1a: resolve a product's repository for its own tenant and read its rule file through the repository connection.
// Plain Node with built-in assert, http, fs. Run alone: node tests/check-gac-s10b1a-resolve-tenant-rules.js
// The fake GitHub server starts and GITHUB_API_BASE_URL is set BEFORE any repository module is required, because
// artefact-fetcher.js reads that variable once when it loads.

const assert = require('assert');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const READER_PATH = path.join(ROOT, 'src/web-ui/adapters/tenant-rules-reader.js');
const RESOLVER_PATH = path.join(ROOT, 'src/web-ui/modules/tenant-rules.js');
const CACHE_PATH = path.join(ROOT, 'src/web-ui/modules/tenant-rules-cache.js'); // gac-s10b1b: a fresh module state also means an empty cache

const FILE_PATH = 'governance/tenant-rules.json';
const VALID_TEXT = '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":4}}';
const TOKEN = 'tok-A-12345';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── fake GitHub server ───────────────────────────────────────────────────────
let routes = {};
let requests = [];
const server = http.createServer((req, res) => {
  const rec = { url: req.url, auth: req.headers.authorization, at: Date.now(), aborted: false };
  requests.push(rec);
  res.on('close', () => { if (!res.writableFinished) rec.aborted = true; });
  const route = routes[req.url.split('?')[0]] || { status: 404, body: { message: 'Not Found' } };
  setTimeout(() => {
    if (res.destroyed || rec.aborted) return;
    const raw = typeof route.body === 'string' ? route.body : JSON.stringify(route.body === undefined ? {} : route.body);
    res.writeHead(route.status || 200, { 'Content-Type': 'application/json' });
    res.end(raw);
  }, route.delay || 0);
});

const b64lines = (text) => Buffer.from(text, 'utf8').toString('base64').replace(/(.{60})/g, '$1\n');
const fileBody = (text, extra) => Object.assign({ type: 'file', encoding: 'base64', content: b64lines(text), size: Buffer.byteLength(text) }, extra || {});
const R = (owner, repo, p) => '/repos/' + owner + '/' + repo + '/contents/' + p;
const ROOTLIST = [{ name: 'README.md', path: 'README.md', type: 'file', size: 10 }];

// ── doubles and helpers ──────────────────────────────────────────────────────
function makePool(products, opts) {
  const calls = [];
  return {
    calls,
    query: async (sql, params) => {
      calls.push({ sql, params });
      if (opts && opts.throws) throw new Error('database down');
      const rows = products
        .filter((p) => p.product_id === params[0] && p.tenant_id === params[1])
        .map((p) => ({ repo_provider: p.repo_provider, repo_owner: p.repo_owner, repo_name: p.repo_name }));
      return { rows };
    },
  };
}
const prod = (id, tenant, owner, name, provider) => ({ product_id: id, tenant_id: tenant, repo_owner: owner, repo_name: name, repo_provider: provider === undefined ? 'github' : provider });
function recReader(outcome) {
  const calls = [];
  const fn = async (args) => { calls.push(args); return typeof outcome === 'function' ? outcome(args) : outcome; };
  fn.calls = calls;
  return fn;
}
const textOutcome = (t) => ({ outcome: 'text', text: t === undefined ? VALID_TEXT : t });

function withEnv(env, fn) {
  const saved = {};
  Object.keys(env).forEach((k) => { saved[k] = process.env[k]; if (env[k] === undefined) delete process.env[k]; else process.env[k] = env[k]; });
  const restore = () => Object.keys(saved).forEach((k) => { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; });
  let out;
  try { out = fn(); } catch (e) { restore(); throw e; }
  if (out && typeof out.then === 'function') return out.then((v) => { restore(); return v; }, (e) => { restore(); throw e; });
  restore();
  return out;
}
const PROD = { NODE_ENV: 'production', DATABASE_URL: undefined };

let ad; // artefact-fetcher, loaded once after the server is up
let pf; // platform-floors
let enf; // enforcement tenant-rules
let pr; // product-repo
let eds; // export-data-source
function fresh() {
  delete require.cache[READER_PATH];
  delete require.cache[RESOLVER_PATH];
  delete require.cache[CACHE_PATH];
  const tr = require(RESOLVER_PATH);
  const rd = require(READER_PATH);
  return { tr, rd };
}
function wireReal(rd) {
  ad.setFetchRepoPath(ad.realFetchRepoPath);
  rd.setReadTenantRulesFile(rd.realReadTenantRulesFile);
  rd.setCheckRepositoryReadable(rd.realCheckRepositoryReadable);
}
function setup(routeTable) { routes = routeTable || {}; requests = []; }
const acmePool = () => makePool([prod('p1', 't-a', 'acme', 'rules-repo')]);
const resolveAcme = (tr, extra) => tr.resolveTenantRules(Object.assign({ pool: acmePool(), journeyTenantId: 't-a', sessionTenantId: 't-a', productId: 'p1', token: TOKEN, login: 'ann' }, extra || {}));
const FIELDS = ['addedChecks', 'appliedToVerdict', 'ciChecks', 'class', 'floors', 'hash', 'note', 'notices', 'notRecognised', 'reason', 'readAt', 'rejections', 'schemaVersion', 'settings', 'state', 'text'];
const isHex64 = (h) => typeof h === 'string' && /^[0-9a-f]{64}$/.test(h);
const unset = (v) => v === null || v === undefined;

function tmpPlatformDir(floorsText, modesText) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s10b1a-'));
  fs.mkdirSync(path.join(dir, 'governance'));
  if (floorsText !== null) fs.writeFileSync(path.join(dir, 'governance', 'platform-floors.json'), floorsText);
  if (modesText !== null) fs.writeFileSync(path.join(dir, 'governance', 'check-modes.json'), modesText);
  return dir;
}

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }

// ═══ Unit tests ═════════════════════════════════════════════════════════════
test('T1 a connected repository with a file gives state file; adapter called once with owner, repo, token, deadline', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  const reader = recReader(textOutcome());
  rd.setReadTenantRulesFile(reader);
  const before = Date.now();
  const res = await resolveAcme(tr);
  const after = Date.now();
  assert.strictEqual(reader.calls.length, 1);
  const a = reader.calls[0];
  assert.strictEqual(a.owner, 'acme');
  assert.strictEqual(a.repo, 'rules-repo');
  assert.strictEqual(a.token, TOKEN);
  assert.ok(typeof a.deadline === 'number' && a.deadline >= before + 1500 - 5 && a.deadline <= after + 1500 + 5);
  assert.strictEqual(res.state, 'file');
  assert.strictEqual(res.settings.acceptanceCriteriaMinimum, 4);
  assert.ok(isHex64(res.hash));
  assert.strictEqual(res.schemaVersion, 1);
  assert.strictEqual(res.appliedToVerdict, false);
}));

test('T2 settings come from interpretTenantRules with the loader floors and modes', () => withEnv(PROD, async () => {
  const dir = tmpPlatformDir('{"acceptanceCriteriaMinimum":4,"givenWhenThenMinimum":4}', '{"version":1,"stages":{"discovery":"warn","benefit-metric":"warn","definition":"block","test-plan":"warn","definition-of-ready":"block"}}');
  pf.setPlatformDir(dir);
  try {
    const { tr, rd } = fresh();
    const text = '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":5},"extra":1}';
    rd.setReadTenantRulesFile(recReader(textOutcome(text)));
    const res = await resolveAcme(tr);
    const lf = pf.loadPlatformFloors();
    const direct = enf.interpretTenantRules(text, lf.floors, lf.platformModes);
    assert.deepStrictEqual(res.settings, direct.settings);
    assert.deepStrictEqual(res.rejections, direct.rejections);
    assert.deepStrictEqual(res.notRecognised, direct.notRecognised);
    assert.strictEqual(res.hash, direct.hash);
    assert.deepStrictEqual(res.floors, { acceptanceCriteriaMinimum: 4, givenWhenThenMinimum: 4 });
    assert.strictEqual(res.settings.modes.definition, 'block');
  } finally { pf.setPlatformDir(null); }
}));

test('T3 two tenants resolve only their own products', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  const reader = recReader(textOutcome());
  rd.setReadTenantRulesFile(reader);
  const pool = makePool([prod('p-a', 't-a', 'owner-a', 'repo-a'), prod('p-b', 't-b', 'owner-b', 'repo-b')]);
  await tr.resolveTenantRules({ pool, journeyTenantId: 't-a', sessionTenantId: 't-a', productId: 'p-a', token: 'x' });
  await tr.resolveTenantRules({ pool, journeyTenantId: 't-b', sessionTenantId: 't-b', productId: 'p-b', token: 'x' });
  assert.strictEqual(reader.calls.length, 2);
  assert.deepStrictEqual([reader.calls[0].owner, reader.calls[0].repo], ['owner-a', 'repo-a']);
  assert.deepStrictEqual([reader.calls[1].owner, reader.calls[1].repo], ['owner-b', 'repo-b']);
}));

test('T4 one tenant cannot resolve another tenant product', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  const reader = recReader(textOutcome());
  rd.setReadTenantRulesFile(reader);
  const pool = makePool([prod('p-a', 't-a', 'owner-a', 'repo-a'), prod('p-b', 't-b', 'owner-b', 'repo-b')]);
  const r1 = await tr.resolveTenantRules({ pool, journeyTenantId: 't-a', sessionTenantId: 't-a', productId: 'p-b', token: 'x' });
  const r2 = await tr.resolveTenantRules({ pool, journeyTenantId: 't-b', sessionTenantId: 't-b', productId: 'p-a', token: 'x' });
  [r1, r2].forEach((r) => { assert.strictEqual(r.state, 'unreadable'); assert.strictEqual(r.class, 'product-not-found'); });
  assert.strictEqual(reader.calls.length, 0);
}));

test('T5 the lookup is keyed by tenant and product, never by slug', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  rd.setReadTenantRulesFile(recReader(textOutcome()));
  const pool = acmePool();
  await resolveAcme(tr, { pool });
  assert.strictEqual(pool.calls.length, 1);
  const sql = pool.calls[0].sql.replace(/\s+/g, ' ').trim().toLowerCase();
  assert.strictEqual(sql, 'select repo_provider, repo_owner, repo_name from products where product_id = $1 and tenant_id = $2');
  assert.deepStrictEqual(pool.calls[0].params, ['p1', 't-a']);
  pool.calls.forEach((c) => assert.ok(!/journeys|feature_slug/i.test(c.sql)));
}));

test('T6 getProductRepoForTenant returns the row or nothing', async () => {
  const row = await pr.getProductRepoForTenant({ query: async () => ({ rows: [{ repo_provider: null, repo_owner: 'o', repo_name: 'r' }] }) }, 't-a', 'p-a');
  assert.deepStrictEqual(row, { repo_provider: null, repo_owner: 'o', repo_name: 'r' });
  const none = await pr.getProductRepoForTenant({ query: async () => ({ rows: [] }) }, 't-a', 'p-a');
  assert.strictEqual(none, null);
});

test('T8 product not found for the tenant: unreadable, no platform values', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  const reader = recReader(textOutcome());
  rd.setReadTenantRulesFile(reader);
  const res = await resolveAcme(tr, { productId: 'missing' });
  assert.strictEqual(res.state, 'unreadable');
  assert.strictEqual(res.class, 'product-not-found');
  assert.strictEqual(res.settings, null);
  assert.strictEqual(reader.calls.length, 0);
}));

function spyFetch() {
  const orig = global.fetch;
  const spy = { count: 0, restore: () => { global.fetch = orig; } };
  global.fetch = function () { spy.count += 1; return Promise.reject(new Error('no network expected')); };
  return spy;
}
const PLATFORM_DEFAULTS = () => { const lf = pf.loadPlatformFloors(); return enf.interpretTenantRules(null, lf.floors, lf.platformModes).settings; };

test('T9 no repository (owner or name missing) gives no-repository and platform values', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  const reader = recReader(textOutcome());
  rd.setReadTenantRulesFile(reader);
  const spy = spyFetch();
  try {
    for (const p of [prod('p1', 't-a', 'o', null), prod('p1', 't-a', null, null), prod('p1', 't-a', '', 'r')]) {
      const res = await resolveAcme(tr, { pool: makePool([p]) });
      assert.strictEqual(res.state, 'no-repository');
      assert.deepStrictEqual(res.settings, PLATFORM_DEFAULTS());
    }
    assert.strictEqual(reader.calls.length, 0);
    assert.strictEqual(spy.count, 0);
  } finally { spy.restore(); }
}));

test('T10 local mode (no pool, no DATABASE_URL) gives no-repository and throws nothing', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  const reader = recReader(textOutcome());
  rd.setReadTenantRulesFile(reader);
  eds.setDbPool(null);
  const spy = spyFetch();
  try {
    const res = await tr.resolveTenantRules({ journeyTenantId: 't-a', sessionTenantId: 't-a', productId: 'p1', token: TOKEN });
    assert.strictEqual(res.state, 'no-repository');
    assert.deepStrictEqual(res.settings, PLATFORM_DEFAULTS());
    assert.strictEqual(reader.calls.length, 0);
    assert.strictEqual(spy.count, 0);
  } finally { spy.restore(); }
}));

test('T11 a null provider is treated as GitHub', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  const reader = recReader(textOutcome());
  rd.setReadTenantRulesFile(reader);
  for (const provider of [null, 'github']) {
    const res = await resolveAcme(tr, { pool: makePool([prod('p1', 't-a', 'o1', 'r1', provider)]) });
    assert.strictEqual(res.state, 'file');
    require(CACHE_PATH).resetRulesCache(); // gac-s10b1b: the second resolve must read again
  }
  assert.strictEqual(reader.calls.length, 2);
  assert.deepStrictEqual([reader.calls[0].owner, reader.calls[0].repo], ['o1', 'r1']);
}));

test('T12 a provider that is not GitHub is refused with no network call', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  const reader = recReader(textOutcome());
  rd.setReadTenantRulesFile(reader);
  const spy = spyFetch();
  try {
    for (const provider of ['gitlab', 'bitbucket']) {
      const res = await resolveAcme(tr, { pool: makePool([prod('p1', 't-a', 'o', 'r', provider)]) });
      assert.strictEqual(res.state, 'unreadable');
      assert.strictEqual(res.class, 'provider-unsupported');
      assert.strictEqual(res.settings, null);
    }
    assert.strictEqual(reader.calls.length, 0);
    assert.strictEqual(spy.count, 0);
  } finally { spy.restore(); }
}));

test('T24 the second request gets only the remaining budget', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  const seen = [];
  ad.setFetchRepoPath(async function () {
    seen.push({ args: Array.prototype.slice.call(arguments), at: Date.now() });
    if (seen.length === 1) { await sleep(400); throw new ad.ArtefactNotFoundError('acme/rules-repo', FILE_PATH); }
    return [];
  });
  rd.setReadTenantRulesFile(rd.realReadTenantRulesFile);
  rd.setCheckRepositoryReadable(rd.realCheckRepositoryReadable);
  const res = await resolveAcme(tr);
  assert.strictEqual(seen.length, 2);
  assert.strictEqual(seen[0].args.length, 5);
  assert.strictEqual(seen[1].args.length, 5);
  assert.ok(seen[0].args[4] <= 1500);
  assert.ok(seen[1].args[4] <= 1500 - 400 + 100, 'second timeout ' + seen[1].args[4]);
  assert.ok(seen[1].args[4] < seen[0].args[4]);
  assert.strictEqual(res.state, 'no-file');
}));

test('T25 no request starts when no budget is left', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  let calls = 0;
  ad.setFetchRepoPath(async () => { calls += 1; await sleep(1600); throw new ad.ArtefactNotFoundError('acme/rules-repo', FILE_PATH); });
  rd.setReadTenantRulesFile(rd.realReadTenantRulesFile);
  rd.setCheckRepositoryReadable(rd.realCheckRepositoryReadable);
  const res = await resolveAcme(tr);
  assert.strictEqual(calls, 1);
  assert.strictEqual(res.state, 'unreadable');
  assert.strictEqual(res.class, 'timeout');
}));

test('T29 unwired reader outside test mode: reader-not-wired', () => withEnv(PROD, async () => {
  const { tr } = fresh();
  const res = await resolveAcme(tr);
  assert.strictEqual(res.state, 'unreadable');
  assert.strictEqual(res.class, 'reader-not-wired');
  assert.strictEqual(res.settings, null);
}));

test('T30 the real read with checkRepositoryReadable unwired: reader-not-wired', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  ad.setFetchRepoPath(async () => { throw new ad.ArtefactNotFoundError('acme/rules-repo', FILE_PATH); });
  rd.setReadTenantRulesFile(rd.realReadTenantRulesFile);
  const res = await resolveAcme(tr);
  assert.strictEqual(res.state, 'unreadable');
  assert.strictEqual(res.class, 'reader-not-wired');
}));

test('T31 the unwired stubs throw their stated messages', () => {
  const { rd } = fresh();
  assert.throws(() => rd.readTenantRulesFile({}), (e) => e.message === 'Adapter not wired: readTenantRulesFile. Call setReadTenantRulesFile() with a real implementation before use.');
  assert.throws(() => rd.checkRepositoryReadable({}), (e) => e.message === 'Adapter not wired: checkRepositoryReadable. Call setCheckRepositoryReadable() with a real implementation before use.');
});

function countingPool() {
  const pool = { count: 0, query: async () => { pool.count += 1; return { rows: [] }; } };
  return pool;
}
test('T32 test mode with no reader: no query, not-read-test-mode, platform values', () => withEnv({ NODE_ENV: 'test', DATABASE_URL: undefined }, async () => {
  const { tr } = fresh();
  const pool = countingPool();
  const res = await tr.resolveTenantRules({ pool, journeyTenantId: 't-a', sessionTenantId: 't-a', productId: 'nope', token: TOKEN });
  assert.strictEqual(res.state, 'not-read-test-mode');
  assert.strictEqual(pool.count, 0);
  assert.deepStrictEqual(res.settings, PLATFORM_DEFAULTS());
}));
test('T33 a journey with no productId in test mode is not-read-test-mode, not no-product', () => withEnv({ NODE_ENV: 'test', DATABASE_URL: undefined }, async () => {
  const { tr } = fresh();
  const pool = countingPool();
  const res = await tr.resolveTenantRules({ pool, journeyTenantId: 't-a', sessionTenantId: 't-a', token: TOKEN });
  assert.strictEqual(res.state, 'not-read-test-mode');
  assert.strictEqual(pool.count, 0);
}));
test('T34 a tenant mismatch in test mode is still not-read-test-mode', () => withEnv({ NODE_ENV: 'test', DATABASE_URL: undefined }, async () => {
  const { tr } = fresh();
  const pool = countingPool();
  const res = await tr.resolveTenantRules({ pool, journeyTenantId: 't-a', sessionTenantId: 't-b', productId: 'p1', token: TOKEN });
  assert.strictEqual(res.state, 'not-read-test-mode');
  assert.strictEqual(pool.count, 0);
}));
test('T35 in test mode a wired reader is used', () => withEnv({ NODE_ENV: 'test', DATABASE_URL: undefined }, async () => {
  const { tr, rd } = fresh();
  const reader = recReader(textOutcome());
  rd.setReadTenantRulesFile(reader);
  const res = await resolveAcme(tr);
  assert.strictEqual(reader.calls.length, 1);
  assert.strictEqual(res.state, 'file');
}));

// AC15: the seven states
async function checkShape(res, expect) {
  assert.deepStrictEqual(Object.keys(res).sort(), FIELDS.slice().sort());
  assert.strictEqual(res.state, expect.state);
  assert.deepStrictEqual(res.floors, pf.loadPlatformFloors().floors);
  assert.strictEqual(res.appliedToVerdict, false);
  if (expect.state === 'unreadable') assert.ok(typeof res.class === 'string' && res.class.length > 0); else assert.ok(unset(res.class));
  if (expect.state === 'malformed') assert.ok(typeof res.reason === 'string' && res.reason.length > 0); else assert.ok(unset(res.reason));
  if (expect.state === 'malformed' || expect.state === 'unreadable') assert.strictEqual(res.settings, null); else assert.ok(res.settings && typeof res.settings === 'object');
  assert.ok(Array.isArray(res.rejections) && Array.isArray(res.notRecognised) && Array.isArray(res.notices));
  if (expect.read) assert.ok(typeof res.readAt === 'number'); else assert.strictEqual(res.readAt, null);
  if (expect.noFile) { assert.strictEqual(res.hash, 'none'); assert.strictEqual(res.schemaVersion, null); }
  if (expect.state !== 'file') { assert.deepStrictEqual(res.rejections, []); assert.deepStrictEqual(res.notRecognised, []); assert.strictEqual(res.note, null); }
}
test('T36 shape: no-product', () => withEnv(PROD, async () => {
  const { tr } = fresh();
  const res = await tr.resolveTenantRules({ pool: countingPool(), journeyTenantId: 't-a', sessionTenantId: 't-a', token: TOKEN });
  await checkShape(res, { state: 'no-product', noFile: true });
  assert.deepStrictEqual(res.settings, PLATFORM_DEFAULTS());
}));
test('T37 shape: no-repository', () => withEnv(PROD, async () => {
  const { tr } = fresh();
  const res = await resolveAcme(tr, { pool: makePool([prod('p1', 't-a', null, null)]) });
  await checkShape(res, { state: 'no-repository', noFile: true });
}));
test('T38 shape: no-file', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  rd.setReadTenantRulesFile(recReader({ outcome: 'no-file' }));
  const res = await resolveAcme(tr);
  await checkShape(res, { state: 'no-file', read: true, noFile: true });
  assert.deepStrictEqual(res.settings, PLATFORM_DEFAULTS());
}));
test('T39 shape: file', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  rd.setReadTenantRulesFile(recReader(textOutcome()));
  const res = await resolveAcme(tr);
  await checkShape(res, { state: 'file', read: true });
  assert.ok(isHex64(res.hash));
  assert.strictEqual(res.schemaVersion, 1);
}));
test('T40 shape: malformed (not json, and too large)', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  rd.setReadTenantRulesFile(recReader(textOutcome('not json')));
  const res = await resolveAcme(tr);
  await checkShape(res, { state: 'malformed', read: true });
  assert.strictEqual(res.reason, 'not valid JSON');
  assert.ok(isHex64(res.hash));
  require(CACHE_PATH).resetRulesCache(); // gac-s10b1b
  rd.setReadTenantRulesFile(recReader({ outcome: 'too-large' }));
  const big = await resolveAcme(tr);
  await checkShape(big, { state: 'malformed', read: true, noFile: true });
  assert.strictEqual(big.reason, 'the file is over 1 MB and cannot be read');
}));
test('T41 shape: unreadable', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  rd.setReadTenantRulesFile(recReader({ outcome: 'unreadable', class: 'fetch-failed' }));
  const res = await resolveAcme(tr);
  await checkShape(res, { state: 'unreadable', noFile: true });
  assert.strictEqual(res.class, 'fetch-failed');
}));
test('T42 shape: not-read-test-mode', () => withEnv({ NODE_ENV: 'test', DATABASE_URL: undefined }, async () => {
  const { tr } = fresh();
  const res = await resolveAcme(tr);
  await checkShape(res, { state: 'not-read-test-mode', noFile: true });
  assert.deepStrictEqual(res.settings, PLATFORM_DEFAULTS());
}));

test('T43 a journey with no productId: no-product, no query, no network', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  const reader = recReader(textOutcome());
  rd.setReadTenantRulesFile(reader);
  const pool = countingPool();
  const spy = spyFetch();
  try {
    const res = await tr.resolveTenantRules({ pool, journeyTenantId: 't-a', sessionTenantId: 't-a', productId: undefined, token: TOKEN });
    assert.strictEqual(res.state, 'no-product');
    assert.deepStrictEqual(res.settings, PLATFORM_DEFAULTS());
    assert.strictEqual(pool.count, 0);
    assert.strictEqual(reader.calls.length, 0);
    assert.strictEqual(spy.count, 0);
  } finally { spy.restore(); }
}));

test('T44 a throwing query gives lookup-failed and no exception', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  rd.setReadTenantRulesFile(recReader(textOutcome()));
  const res = await resolveAcme(tr, { pool: makePool([], { throws: true }) });
  assert.strictEqual(res.state, 'unreadable');
  assert.strictEqual(res.class, 'lookup-failed');
  assert.strictEqual(res.settings, null);
}));
test('T45 no pool while DATABASE_URL is set gives lookup-failed, not no-repository', () => withEnv({ NODE_ENV: 'production', DATABASE_URL: 'postgres://made-up/none' }, async () => {
  const { tr, rd } = fresh();
  rd.setReadTenantRulesFile(recReader(textOutcome()));
  eds.setDbPool(null);
  const res = await tr.resolveTenantRules({ journeyTenantId: 't-a', sessionTenantId: 't-a', productId: 'p1', token: TOKEN });
  assert.strictEqual(res.state, 'unreadable');
  assert.strictEqual(res.class, 'lookup-failed');
}));

test('T46 a null journey tenant uses the session tenant', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  const reader = recReader(textOutcome());
  rd.setReadTenantRulesFile(reader);
  const res = await resolveAcme(tr, { journeyTenantId: null, sessionTenantId: 't-a' });
  assert.strictEqual(reader.calls[0].owner, 'acme');
  assert.strictEqual(res.state, 'file');
}));
test('T47 both tenants present and different: tenant-mismatch, no read, one logged event', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  const reader = recReader(textOutcome());
  rd.setReadTenantRulesFile(reader);
  const pool = acmePool();
  const events = [];
  const res = await resolveAcme(tr, { pool, journeyTenantId: 't-a', sessionTenantId: 't-b', log: (e) => events.push(e) });
  assert.strictEqual(res.state, 'unreadable');
  assert.strictEqual(res.class, 'tenant-mismatch');
  assert.strictEqual(pool.calls.length, 0);
  assert.strictEqual(reader.calls.length, 0);
  assert.strictEqual(events.length, 1);
  assert.strictEqual(events[0].reason, 'tenant-mismatch');
}));
test('T48 neither tenant present: product-not-found', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  const reader = recReader(textOutcome());
  rd.setReadTenantRulesFile(reader);
  const res = await resolveAcme(tr, { journeyTenantId: null, sessionTenantId: null });
  assert.strictEqual(res.state, 'unreadable');
  assert.strictEqual(res.class, 'product-not-found');
  assert.strictEqual(reader.calls.length, 0);
}));

test('T49 loader notices reach a file result; none with valid platform files', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  rd.setReadTenantRulesFile(recReader(textOutcome()));
  const dir = tmpPlatformDir('{ not json', 'also not json');
  pf.setPlatformDir(dir);
  try {
    const res = await resolveAcme(tr);
    assert.strictEqual(res.state, 'file');
    const kinds = res.notices.map((n) => n.kind);
    assert.strictEqual(kinds.filter((k) => k === 'floors-unreadable').length, 1);
    assert.strictEqual(kinds.filter((k) => k === 'modes-unreadable').length, 1);
    assert.ok(res.settings.acceptanceCriteriaMinimum >= 3 && res.settings.givenWhenThenMinimum >= 3);
    Object.keys(res.settings.modes).forEach((s) => assert.strictEqual(res.settings.modes[s], 'block'));
  } finally { pf.setPlatformDir(null); }
  const ok = await resolveAcme(tr);
  const kinds = ok.notices.map((n) => n.kind);
  assert.ok(!kinds.includes('floors-unreadable') && !kinds.includes('modes-unreadable'));
}));
test('T50 loader notices reach a no-file result', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  rd.setReadTenantRulesFile(recReader({ outcome: 'no-file' }));
  pf.setPlatformDir(tmpPlatformDir('{ not json', 'also not json'));
  try {
    const res = await resolveAcme(tr);
    assert.strictEqual(res.state, 'no-file');
    const kinds = res.notices.map((n) => n.kind);
    assert.ok(kinds.includes('floors-unreadable') && kinds.includes('modes-unreadable'));
  } finally { pf.setPlatformDir(null); }
}));

// ═══ Integration tests (real reader, real fetcher, fake GitHub server, token on the wire) ═══
const FILE_ROUTE = R('acme', 'rules-repo', FILE_PATH);
const ROOT_ROUTE = R('acme', 'rules-repo', '');
async function integ(routeTable) {
  setup(routeTable);
  const { tr, rd } = fresh();
  wireReal(rd);
  return resolveAcme(tr);
}

test('IT1 the real reader reads a file with the person token', () => withEnv(PROD, async () => {
  const res = await integ({ [FILE_ROUTE]: { body: fileBody(VALID_TEXT) } });
  assert.strictEqual(requests.length, 1);
  assert.strictEqual(requests[0].url, FILE_ROUTE);
  assert.strictEqual(requests[0].auth, 'Bearer ' + TOKEN);
  assert.strictEqual(res.state, 'file');
  assert.strictEqual(res.settings.acceptanceCriteriaMinimum, 4);
}));

test('IT2 the fake database understands the new query', async () => {
  const db = require(path.join(ROOT, 'src/web-ui/adapters/fake-test-db.js')).createFakeTestDb();
  const a = (await db.query('INSERT INTO products (tenant_id, name, description, mission, tech_stack, constraints, roadmap, architecture_guardrails, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING product_id', ['t-a', 'A', '', '', '', '', '', '', 'u'])).rows[0].product_id;
  const b = (await db.query('INSERT INTO products (tenant_id, name, description, mission, tech_stack, constraints, roadmap, architecture_guardrails, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING product_id', ['t-b', 'B', '', '', '', '', '', '', 'u'])).rows[0].product_id;
  await db.query('UPDATE products SET repo_provider = $1, repo_owner = $2, repo_name = $3 WHERE product_id = $4', ['github', 'own-a', 'rep-a', a]);
  await db.query('UPDATE products SET repo_provider = $1, repo_owner = $2, repo_name = $3 WHERE product_id = $4', [null, 'own-b', 'rep-b', b]);
  assert.deepStrictEqual(await pr.getProductRepoForTenant(db, 't-a', a), { repo_provider: 'github', repo_owner: 'own-a', repo_name: 'rep-a' });
  const rowB = await pr.getProductRepoForTenant(db, 't-b', b);
  assert.strictEqual(rowB.repo_owner, 'own-b');
  assert.ok(unset(rowB.repo_provider));
  assert.strictEqual(await pr.getProductRepoForTenant(db, 't-b', a), null);
  assert.strictEqual(await pr.getProductRepoForTenant(db, 't-a', b), null);
});

test('IT3 two tenants through the real stack', () => withEnv(PROD, async () => {
  setup({
    [R('acme', 'repo-a', FILE_PATH)]: { body: fileBody('{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":4}}') },
    [R('acme', 'repo-b', FILE_PATH)]: { body: fileBody('{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":6}}') },
  });
  const { tr, rd } = fresh();
  wireReal(rd);
  const pool = makePool([prod('p-a', 't-a', 'acme', 'repo-a'), prod('p-b', 't-b', 'acme', 'repo-b')]);
  const a = await tr.resolveTenantRules({ pool, journeyTenantId: 't-a', sessionTenantId: 't-a', productId: 'p-a', token: 'ta' });
  const b = await tr.resolveTenantRules({ pool, journeyTenantId: 't-b', sessionTenantId: 't-b', productId: 'p-b', token: 'tb' });
  assert.strictEqual(a.settings.acceptanceCriteriaMinimum, 4);
  assert.strictEqual(b.settings.acceptanceCriteriaMinimum, 6);
  assert.deepStrictEqual(requests.map((r) => r.url), [R('acme', 'repo-a', FILE_PATH), R('acme', 'repo-b', FILE_PATH)]);
}));

test('IT4 a readable repository with no file', () => withEnv(PROD, async () => {
  const res = await integ({ [ROOT_ROUTE]: { body: ROOTLIST } });
  assert.deepStrictEqual(requests.map((r) => r.url), [FILE_ROUTE, ROOT_ROUTE]);
  assert.strictEqual(res.state, 'no-file');
  assert.deepStrictEqual(res.settings, PLATFORM_DEFAULTS());
}));

test('IT5 a repository the token cannot see', () => withEnv(PROD, async () => {
  const res = await integ({});
  assert.strictEqual(res.state, 'unreadable');
  assert.strictEqual(res.class, 'repository-not-visible');
}));

[
  ['IT6', 401, { message: 'Bad credentials' }, 'fetch-failed'],
  ['IT7', 403, { message: 'Forbidden' }, 'fetch-failed'],
  ['IT8', 500, {}, 'fetch-failed'],
  ['IT9', 429, { message: 'rate limit' }, 'fetch-failed'],
].forEach((row) => {
  test(row[0] + ' the file fetch answers ' + row[1] + ': ' + row[3], () => withEnv(PROD, async () => {
    const res = await integ({ [FILE_ROUTE]: { status: row[1], body: row[2] } });
    assert.strictEqual(res.state, 'unreadable');
    assert.strictEqual(res.class, row[3]);
    assert.strictEqual(requests.length, 1);
  }));
});
test('IT10 a 200 answer with a body that is not JSON: fetch-failed', () => withEnv(PROD, async () => {
  const res = await integ({ [FILE_ROUTE]: { status: 200, body: '<html>nope</html>' } });
  assert.strictEqual(res.state, 'unreadable');
  assert.strictEqual(res.class, 'fetch-failed');
  assert.strictEqual(requests.length, 1);
}));
test('IT11 no answer within the budget: timeout', () => withEnv(PROD, async () => {
  const res = await integ({ [FILE_ROUTE]: { body: fileBody(VALID_TEXT), delay: 2500 } });
  assert.strictEqual(res.state, 'unreadable');
  assert.strictEqual(res.class, 'timeout');
}));

test('IT12 a folder at the file path: not-a-file', () => withEnv(PROD, async () => {
  const res = await integ({ [FILE_ROUTE]: { body: [{ name: 'x', path: 'x', type: 'file', size: 1 }] } });
  assert.strictEqual(res.state, 'unreadable');
  assert.strictEqual(res.class, 'not-a-file');
  assert.strictEqual(requests.length, 1);
}));
test('IT13 a symbolic link at the file path: not-a-file', () => withEnv(PROD, async () => {
  const res = await integ({ [FILE_ROUTE]: { body: { type: 'symlink', target: '../x' } } });
  assert.strictEqual(res.state, 'unreadable');
  assert.strictEqual(res.class, 'not-a-file');
  assert.strictEqual(requests.length, 1);
}));

async function budgetRun(firstDelay, secondDelay) {
  const t0 = Date.now();
  const res = await integ({ [FILE_ROUTE]: { status: 404, body: { message: 'Not Found' }, delay: firstDelay }, [ROOT_ROUTE]: { body: ROOTLIST, delay: secondDelay } });
  return { res, elapsed: Date.now() - t0 };
}
test('IT14 one total budget across two slow requests', () => withEnv(PROD, async () => {
  let last;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    last = await budgetRun(900, 900);
    if (last.elapsed < 2000 && last.res.class === 'timeout') break;
  }
  assert.ok(last.elapsed < 2000, 'elapsed ' + last.elapsed);
  assert.strictEqual(last.res.state, 'unreadable');
  assert.strictEqual(last.res.class, 'timeout');
  assert.strictEqual(requests.length, 2);
  await sleep(500);
  assert.strictEqual(requests[1].aborted, true);
}));

const BIG_FILE = { status: 200, body: { type: 'file', encoding: 'none', content: '', size: 1200000 } };
const listing = (size) => [{ name: 'tenant-rules.json', path: FILE_PATH, type: 'file', size }];
test('IT15 a file of 1,200,000 bytes is malformed with the over-1-MB reason', () => withEnv(PROD, async () => {
  const res = await integ({ [FILE_ROUTE]: BIG_FILE, [R('acme', 'rules-repo', 'governance')]: { body: listing(1200000) } });
  assert.strictEqual(res.state, 'malformed');
  assert.strictEqual(res.reason, 'the file is over 1 MB and cannot be read');
  assert.strictEqual(res.settings, null);
  assert.strictEqual(res.hash, 'none');
}));
test('IT16 one byte over 1 MB is the same result', () => withEnv(PROD, async () => {
  const res = await integ({ [FILE_ROUTE]: BIG_FILE, [R('acme', 'rules-repo', 'governance')]: { body: listing(1048577) } });
  assert.strictEqual(res.state, 'malformed');
  assert.strictEqual(res.reason, 'the file is over 1 MB and cannot be read');
}));
test('IT17 exactly 1 MB with empty content is the empty file, not too large', () => withEnv(PROD, async () => {
  const res = await integ({ [FILE_ROUTE]: BIG_FILE, [R('acme', 'rules-repo', 'governance')]: { body: listing(1048576) } });
  assert.strictEqual(res.state, 'malformed');
  assert.strictEqual(res.reason, 'the file is empty');
  assert.ok(isHex64(res.hash));
}));
test('IT18 the directory listing keeps its old fields and gains size', async () => {
  setup({
    [R('o', 'r', 'governance')]: { body: [{ name: 'a', path: 'governance/a', type: 'file', size: 7, sha: 'abc', url: 'u' }] },
    [R('o', 'r', 'f.txt')]: { body: fileBody('hello') },
  });
  const list = await ad.realFetchRepoPath('o', 'r', 'governance', 'tok');
  assert.deepStrictEqual(list, [{ name: 'a', path: 'governance/a', type: 'file', size: 7 }]);
  assert.strictEqual(await ad.realFetchRepoPath('o', 'r', 'f.txt', 'tok'), 'hello');
});

// ═══ NFR tests ═══════════════════════════════════════════════════════════════
test('N1 an uncached read never exceeds one deadline plus tolerance', () => withEnv(PROD, async () => {
  let last;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    last = await budgetRun(1400, 1400);
    if (last.elapsed < 2000 && last.res.class === 'timeout') break;
  }
  assert.ok(last.elapsed < 2000, 'elapsed ' + last.elapsed);
  assert.strictEqual(last.res.class, 'timeout');
}));

test('N2 no token, raw path or file text in logs or messages', () => withEnv(PROD, async () => {
  const captured = [];
  const names = ['log', 'info', 'warn', 'error'];
  const savedConsole = {};
  names.forEach((n) => { savedConsole[n] = console[n]; console[n] = function () { captured.push(Array.prototype.join.call(arguments, ' ')); }; });
  const so = process.stdout.write;
  const se = process.stderr.write;
  process.stdout.write = function (c) { captured.push(String(c)); return true; };
  process.stderr.write = function (c) { captured.push(String(c)); return true; };
  const results = [];
  try {
    const { tr, rd } = fresh();
    rd.setReadTenantRulesFile(recReader(textOutcome(VALID_TEXT)));
    results.push(await resolveAcme(tr));
    rd.setReadTenantRulesFile(recReader(textOutcome('zzSentinelFileText not json')));
    results.push(await resolveAcme(tr));
    results.push(await resolveAcme(tr, { journeyTenantId: 't-a', sessionTenantId: 't-b' }));
    results.push(await resolveAcme(tr, { productId: 'missing' }));
    results.push(await resolveAcme(tr, { pool: makePool([], { throws: true }) }));
    for (const spec of [[401, {}], [403, {}], [500, {}], [200, '<html>']]) {
      setup({ [FILE_ROUTE]: { status: spec[0], body: spec[1] } });
      wireReal(rd);
      results.push(await resolveAcme(tr));
    }
    setup({});
    results.push(await resolveAcme(tr));
  } finally {
    names.forEach((n) => { console[n] = savedConsole[n]; });
    process.stdout.write = so;
    process.stderr.write = se;
  }
  const forbidden = [TOKEN, FILE_PATH, 'zzSentinelFileText'];
  const out = captured.join('\n');
  forbidden.forEach((f) => assert.ok(!out.includes(f), 'logged output holds ' + f));
  results.forEach((r) => {
    const copy = Object.assign({}, r, { note: null });
    const text = JSON.stringify(copy);
    forbidden.forEach((f) => assert.ok(!text.includes(f), 'a result holds ' + f));
  });
}));

test('N3 the lookup is tenant-scoped on every code path', () => withEnv(PROD, async () => {
  const { tr, rd } = fresh();
  rd.setReadTenantRulesFile(recReader(textOutcome()));
  const pools = [makePool([prod('p-a', 't-a', 'owner-a', 'repo-a'), prod('p-b', 't-b', 'owner-b', 'repo-b')]), makePool([], { throws: true })];
  await tr.resolveTenantRules({ pool: pools[0], journeyTenantId: 't-a', sessionTenantId: 't-a', productId: 'p-a', token: 'x' });
  await tr.resolveTenantRules({ pool: pools[0], journeyTenantId: 't-b', sessionTenantId: 't-b', productId: 'p-b', token: 'x' });
  await tr.resolveTenantRules({ pool: pools[1], journeyTenantId: 't-a', sessionTenantId: 't-a', productId: 'p-a', token: 'x' });
  const all = pools[0].calls.concat(pools[1].calls);
  assert.ok(all.length >= 3);
  all.forEach((c) => {
    if (/products/i.test(c.sql)) {
      assert.ok(/tenant_id/i.test(c.sql));
      assert.ok(c.params.includes('t-a') || c.params.includes('t-b'));
      ['t-a', 't-b', 'p-a', 'p-b'].forEach((v) => assert.ok(!c.sql.includes(v)));
    }
  });
}));

// ── runner ───────────────────────────────────────────────────────────────────
(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  process.env.GITHUB_API_BASE_URL = 'http://127.0.0.1:' + server.address().port;
  let pre = null;
  try {
    ad = require(path.join(ROOT, 'src/web-ui/adapters/artefact-fetcher.js'));
    pf = require(path.join(ROOT, 'src/enforcement/platform-floors.js'));
    enf = require(path.join(ROOT, 'src/enforcement/tenant-rules.js'));
    pr = require(path.join(ROOT, 'src/web-ui/modules/product-repo.js'));
    eds = require(path.join(ROOT, 'src/web-ui/adapters/export-data-source.js'));
  } catch (e) { pre = e; }
  let passed = 0;
  let failed = 0;
  console.log('gac-s10b1a: resolve tenant rules');
  for (const t of tests) {
    try {
      if (pre) throw pre;
      await t.fn();
      passed += 1;
      console.log('  PASS ' + t.name);
    } catch (e) {
      failed += 1;
      console.log('  FAIL ' + t.name + '\n       ' + String(e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n       ') : e));
    }
  }
  console.log('\n' + passed + ' passed, ' + failed + ' failed (' + tests.length + ' tests)');
  server.close();
  process.exit(failed ? 1 : 0);
})();
