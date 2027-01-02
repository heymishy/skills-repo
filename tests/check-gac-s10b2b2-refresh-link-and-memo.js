'use strict';
process.env.PLATFORM_TENANT_ID = 'test-tenant'; // oiso-s1: journeys here have no owner or tenant, so the user is the operator
// check-gac-s10b2b2-refresh-link-and-memo.js
// gac-s10b2b2: a refused move on (the confirm, the stories route and the board relay) points at the refresh control on the gates
// view for eight classes of unreadable or malformed rule file, and the gates view is bounded: a 1700 millisecond race on the
// resolver and a 10 second memory of an unreadable result, cleared by a refresh. Drives the real handlers with doubles only at the
// reader, resolver, timer and clock seams and fake database pools. Plain Node, no framework.
// Run: node tests/check-gac-s10b2b2-refresh-link-and-memo.js
// Speed: one copy of each big module is loaded once; no per-test git repository; the nested runs of other check files (T56 to T58) are
// off unless GAC_S10B2B2_NESTED=1 (the suite runs those files itself).

process.env.NODE_ENV = process.env.NODE_ENV || 'test';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');
const { journeyFixture, journeyFixtureRes } = require('./helpers/journey-fixture');

const root = path.resolve(__dirname, '..');
const P = (rel) => path.join(root, rel);
const norm = (s) => String(s).replace(/\r\n/g, '\n');
const read = (rel) => norm(fs.readFileSync(P(rel), 'utf8'));
const MEMO_PATH = P('src/web-ui/modules/tenant-rules-view-memo.js');
const GATES_PATH = P('src/web-ui/routes/gates.js');
const JOURNEY_PATH = P('src/web-ui/routes/journey.js');

const posthog = require(P('src/web-ui/modules/posthog-server.js'));
posthog.capture = () => {};
const validate = require(P('src/enforcement/cli-outer-loop.js')).validate;
const { createFakeTestDb } = require(P('src/web-ui/adapters/fake-test-db.js'));
const results = require(P('src/web-ui/modules/gate-check-results.js'));
const tenantRules = require(P('src/web-ui/modules/tenant-rules.js'));
const cache = require(P('src/web-ui/modules/tenant-rules-cache.js'));
const reader = require(P('src/web-ui/adapters/tenant-rules-reader.js'));
const exportData = require(P('src/web-ui/adapters/export-data-source.js'));
const commitWriter = require(P('src/web-ui/adapters/artefact-commit-writer.js'));
const wording = require(P('src/web-ui/modules/rule-file-wording.js'));
const escapeText = require(P('src/web-ui/utils/html-shell.js')).escHtml;
const realResolve = tenantRules.resolveTenantRules;
const realRefresh = tenantRules.refreshTenantRules;
// The real modules, loaded once (the merged tests reload them per test, which this file avoids for speed).
const journey = require(JOURNEY_PATH);
const store = require(P('src/web-ui/modules/journey-store.js'));
const products = require(P('src/web-ui/routes/products.js'));
let gatesMod = require(GATES_PATH);
const memoExists = fs.existsSync(MEMO_PATH);
const memo = memoExists ? require(MEMO_PATH) : null;

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const everyOutput = [];

// ── Constants ────────────────────────────────────────────────────────────────
const TOKEN = 'tok-TOKEN-CANARY';
const FILE_CANARY = 'FILE-TEXT-CANARY';
const PRODUCT_ID = '11111111-1111-4111-8111-111111111111';
const PRODUCT_ID_2 = '22222222-2222-4222-8222-222222222222';
const HEX_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const HEX_ID_UPPER = HEX_ID.toUpperCase();
const AARDVARK = '33333333-3333-4333-8333-333333333333';
const OTHER_TENANT_PRODUCT = '44444444-4444-4444-8444-444444444444';
const REFRESH = ' Or press refresh on the gates view for this product.';
const LINK_TEXT = 'Open the gates view for this product';
const TAIL = ' The stage is already recorded as complete and its artefact committed; this refusal stops the move on to the next stage.';
const HEAD = 'Rule file governance/tenant-rules.json';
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
const STATUS = { 'repository-not-visible': 502, 'fetch-failed': 502, timeout: 504, 'not-a-file': 422, 'reader-not-wired': 503, 'provider-unsupported': 503, 'lookup-failed': 503, malformed: 422, 'tenant-mismatch': 404, 'product-not-found': 503 };
const EIGHT = ['repository-not-visible', 'fetch-failed', 'timeout', 'not-a-file', 'reader-not-wired', 'provider-unsupported', 'lookup-failed', 'malformed'];
const TWO = ['tenant-mismatch', 'product-not-found'];
const VALID_TEXT = '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":4,"givenWhenThenMinimum":4}}';
const MALFORMED_TEXT = '{"schemaVersion": 1, "' + FILE_CANARY + '"';
const expectedMessage = (row, withRefresh) => {
  const base = row === 'malformed' ? HEAD + ' is malformed: not valid JSON. ' + SENTENCES.malformed + TAIL : HEAD + ': ' + SENTENCES[row] + TAIL;
  return withRefresh === false ? base : (EIGHT.indexOf(row) !== -1 ? base + REFRESH : base);
};
const oldMessage = (row) => expectedMessage(row, false);
const decode = (s) => String(s).replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// ── Fixture artefacts (one passing file per checked stage) ──────────────────
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s10b2b2-'));
const writeFile = (rel, content) => { const abs = path.join(tmpRoot, rel); fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, content, 'utf8'); return rel; };
const PASS = {
  discovery: ['# Discovery', '## Problem Statement', 'People cannot see what ran.', '## Who It Affects', 'Leads.', '## Why Now', 'The audit.',
    '## MVP Scope', 'A view.', '## Out of Scope', 'Switching checks to blocking.', '## Approved By', 'Hamish King, Platform Owner', ''].join('\n'),
  definition: ['# Story', '## Benefit Linkage', 'Metric 1 moves.', '## Architecture Constraints', 'ADR-013 applies.', '## Dependencies', '**Upstream:** gac-s1',
    '## Acceptance Criteria', '**AC1:** Given a, When b, Then c.', '**AC2:** Given a, When b, Then c.', '**AC3:** Given a, When b, Then c.',
    '## Out of Scope', 'Switching checks to blocking.', '## Complexity Rating', '**Rating:** 2', '**Scope stability:** Stable', ''].join('\n'),
};
const artefactPaths = { discovery: writeFile('artefacts/f/discovery.md', PASS.discovery), definition: writeFile('artefacts/f/definition.md', PASS.definition) };

// ── The journey harness (the confirm, the stories route and the relay) ───────
function rowSetup(row) {
  switch (row) {
    case 'malformed': return { read: { outcome: 'text', text: MALFORMED_TEXT } };
    case 'repository-not-visible': case 'fetch-failed': case 'timeout': case 'not-a-file': return { read: { outcome: 'unreadable', class: row } };
    case 'reader-not-wired': return { read: null, env: 'production' };
    case 'product-not-found': return { products: [] };
    case 'provider-unsupported': return { provider: 'gitlab' };
    case 'lookup-failed': return { poolThrows: true };
    case 'tenant-mismatch': return { sessionTenant: 'tenant-b' };
    default: throw new Error('unknown row ' + row);
  }
}
function makeJourneyPool(o) {
  const pool = {
    productQueries: [],
    query: async (sql, params) => {
      const text = String(sql);
      if (/^\s*SELECT repo_provider/i.test(text)) {
        pool.productQueries.push(params);
        if (o.throws) throw new Error('database down');
        if (o.products) return { rows: o.products };
        if (String(params[0]).toLowerCase() !== PRODUCT_ID) return { rows: [] };
        return { rows: [{ repo_provider: o.provider === undefined ? 'github' : o.provider, repo_owner: 'acme', repo_name: 'repo' }] };
      }
      if (/FROM journeys/i.test(text)) return { rows: [{ product_id: PRODUCT_ID, tenant_id: 'tenant-a' }] };
      if (/FROM products/i.test(text)) return { rows: [{ repo_owner: 'acme', repo_name: 'repo' }] };
      return { rows: [] };
    },
  };
  return pool;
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
async function quietly(fn) {
  const saved = {};
  ['log', 'info', 'warn', 'error', 'debug'].forEach((k) => { saved[k] = console[k]; console[k] = function () {}; });
  try { return await fn(); } finally { Object.keys(saved).forEach((k) => { console[k] = saved[k]; }); }
}
// opts: row, stage, accept, productId (undefined = PRODUCT_ID, null = no product), resolver (double for resolveTenantRules), read
function harness(opts) {
  const o = opts || {};
  cache.resetRulesCache();
  results.wireGateCheckResults(createFakeTestDb());
  const stage = o.stage || 'discovery';
  const setup = o.row ? rowSetup(o.row) : {};
  const pool = makeJourneyPool({ throws: setup.poolThrows, products: setup.products, provider: setup.provider });
  exportData.setDbPool(pool);
  commitWriter.setArtefactCommitAdapter(commitWriter.testCommitArtefact);
  const readDouble = o.read !== undefined ? o.read : (setup.read !== undefined ? setup.read : { outcome: 'text', text: VALID_TEXT });
  const readerCalls = [];
  reader.setReadTenantRulesFile(readDouble === null ? null : async (a) => { readerCalls.push(a); return readDouble; });
  reader.setCheckRepositoryReadable(async () => ({ outcome: 'readable' }));
  store._clear();
  const j = store.createJourney('feat');
  store.setStoryList(j.journeyId, ['s1']);
  const productId = o.productId === undefined ? PRODUCT_ID : o.productId;
  const fields = { tenantId: 'tenant-a' };
  if (productId !== null) fields.productId = productId;
  store.setJourneyFields(j.journeyId, fields);
  const sid = 'sid-' + Math.random();
  store.setActiveSession(j.journeyId, sid, stage);
  const rel = artefactPaths[stage];
  const registered = [];
  if (stage === 'definition') store.completeStage(j.journeyId, 'definition', rel, null, sid);
  const session = { skillName: stage, done: true, _stageDone: true, artefactPath: rel, artefactContent: PASS[stage], journeyId: j.journeyId, turns: [], systemPrompt: 't' };
  journey.setJourneyStoreModule(store);
  journey.setRegisterHtmlSession(function () { registered.push(1); });
  journey.setLinkSessionToJourney(() => {});
  journey.setRepoRoot(tmpRoot);
  journey.setGetHtmlSession((s) => (s === sid ? session : null));
  journey.setValidate(validate);
  journey.setPipelineStateWriter(() => {});
  journey.setWriteTrace(() => {});
  products.setGetHtmlSessionsBulk((ids) => { const m = {}; (ids || []).forEach((x) => { if (x === sid) m[x] = session; }); return m; });
  const sessionTenant = setup.sessionTenant || 'tenant-a';
  const accept = o.accept || 'application/json';
  const mkReq = () => journeyFixture({ session: { accessToken: TOKEN, login: 'alice', tenantId: sessionTenant, csrfToken: 'c' }, headers: { accept }, params: { journeyId: j.journeyId }, body: { _csrf: 'c', stories: 's1\ns2' }, query: o.query || {} });
  const env = o.env || setup.env;
  const withResolver = async (fn) => {
    if (o.resolver) tenantRules.resolveTenantRules = o.resolver;
    const was = process.env.NODE_ENV;
    if (env) process.env.NODE_ENV = env;
    try { return await quietly(fn); } finally {
      tenantRules.resolveTenantRules = realResolve;
      if (was === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = was;
    }
  };
  const run = async (which) => {
    const res = makeRes();
    const req = mkReq();
    await withResolver(() => (which === 'stories' ? journey.handlePostStories(req, res) : journey.handlePostGateConfirm(req, res, pool)));
    let parsed = null; try { parsed = JSON.parse(res._text); } catch (_) { /* a page or a redirect */ }
    everyOutput.push(res._text);
    return { status: res._status, headers: res._headers, body: parsed, text: res._text };
  };
  const relay = async () => {
    const res = makeRes();
    const relayPool = { query: async (sql) => ({ rows: /FROM journeys WHERE journey_id/i.test(sql) ? [{ tenant_id: 'tenant-a' }] : [] }) };
    await withResolver(() => products.handlePostBoardAdvance(mkReq(), res, null, relayPool, { capture() {} }));
    let parsed = null; try { parsed = JSON.parse(res._text); } catch (_) { /* none */ }
    everyOutput.push(res._text);
    return { status: res._status, body: parsed, text: res._text };
  };
  return { run, relay, pool, readerCalls, registered, journeyId: j.journeyId };
}
const confirm = (o) => harness(o).run('confirm');
const unreadableDouble = (cls) => async () => (cls === 'malformed' ? { state: 'malformed', reason: 'not valid JSON' } : { state: 'unreadable', class: cls });

// The board's own message function, read from the real board script.
function boardMessageFn() {
  const html = require(P('src/web-ui/views/kanban-view.js'))._renderKanbanColumns({ columns: [{ stage: 'review', cards: [] }] });
  const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
  const start = script.indexOf('function _kbAdvanceErrorMessage');
  const end = script.indexOf('var _kbColumnOrder');
  assert.ok(start !== -1 && end > start, 'the board script holds _kbAdvanceErrorMessage');
  const ctx = {}; vm.createContext(ctx); vm.runInContext(script.slice(start, end), ctx);
  return ctx._kbAdvanceErrorMessage;
}
// The refusal page: the paragraphs after the heading.
function pageParts(text) {
  const m = /<h1>[^<]*<\/h1>((?:<p>[\s\S]*?<\/p>)+)/.exec(text);
  assert.ok(m, 'the refusal page has a heading and paragraphs: ' + text.slice(0, 300));
  return m[1].match(/<p>[\s\S]*?<\/p>/g);
}

// ── The memo module (fresh copy per test; the copy in use by gates.js is kept) ──
function freshMemo() {
  const saved = require.cache[MEMO_PATH];
  delete require.cache[MEMO_PATH];
  let m;
  try { m = require(MEMO_PATH); } finally { if (saved) require.cache[MEMO_PATH] = saved; else delete require.cache[MEMO_PATH]; }
  return m;
}
const clockAt = (start) => { const c = { now: start || 0, fn: () => c.now }; return c; };
const memoTest = (name, fn) => test(name, async () => {
  assert.ok(memoExists, 'src/web-ui/modules/tenant-rules-view-memo.js exists');
  const m = freshMemo(); const c = clockAt(1000); m.setClock(c.fn); m.reset();
  await fn(m, c);
});

// ═════════════════════════════ Unit tests: the memo ═════════════════════════════
memoTest('T1 the six functions are exported and a miss is null', (m) => {
  ['get', 'set', 'clear', 'setClock', 'reset', 'size'].forEach((k) => assert.strictEqual(typeof m[k], 'function', k));
  assert.strictEqual(m.size(), 0);
  assert.strictEqual(m.get('t', 'p', 'l'), null);
});
memoTest('T2 an entry is valid while its age is less than 10000 milliseconds', (m, c) => {
  m.set('t', 'p', 'alice', 'timeout');
  assert.strictEqual(m.get('t', 'p', 'alice'), 'timeout');
  c.now = 10999; assert.strictEqual(m.get('t', 'p', 'alice'), 'timeout', 'age 9999');
  c.now = 11000; assert.strictEqual(m.get('t', 'p', 'alice'), null, 'age 10000');
});
memoTest('T3 two people, two products, two tenants are separate', (m) => {
  m.set('tenant-a', 'p1', 'alice', 'timeout');
  assert.strictEqual(m.get('tenant-a', 'p1', 'bob'), null);
  assert.strictEqual(m.get('tenant-a', 'p2', 'alice'), null);
  assert.strictEqual(m.get('tenant-b', 'p1', 'alice'), null);
  assert.strictEqual(m.get('tenant-a', 'p1', 'alice'), 'timeout');
  assert.strictEqual(m.size(), 1);
});
memoTest('T4 no two different triples collide, and the product id is lower-cased', (m) => {
  m.set('a|b', 'c', 'x', 'timeout'); m.set('a', 'b|c', 'x', 'fetch-failed');
  assert.strictEqual(m.get('a|b', 'c', 'x'), 'timeout'); assert.strictEqual(m.get('a', 'b|c', 'x'), 'fetch-failed');
  const odd = [':', '/', '\n', '\u0000', '\\', ',', '"'];
  let n = 2;
  odd.forEach((ch) => {
    m.set('t' + ch, 'p', 'l', 'timeout'); m.set('t', 'p' + ch, 'l', 'fetch-failed'); m.set('t', 'p', 'l' + ch, 'not-a-file'); n += 3;
    assert.strictEqual(m.get('t' + ch, 'p', 'l'), 'timeout', JSON.stringify(ch));
    assert.strictEqual(m.get('t', 'p' + ch, 'l'), 'fetch-failed');
    assert.strictEqual(m.get('t', 'p', 'l' + ch), 'not-a-file');
  });
  assert.strictEqual(m.size(), n);
  m.set('t', 'ABCDEF', 'l', 'timeout');
  assert.strictEqual(m.get('t', 'abcdef', 'l'), 'timeout'); assert.strictEqual(m.get('t', 'ABCDEF', 'l'), 'timeout');
  m.clear('t', 'AbCdEf', 'l'); assert.strictEqual(m.get('t', 'abcdef', 'l'), null);
});
memoTest('T5 an empty login is never stored or read', (m) => {
  m.set('t', 'p', '', 'timeout'); m.set('t', 'p', undefined, 'timeout'); m.set('t', 'p', null, 'timeout');
  assert.strictEqual(m.size(), 0);
  m.set('t', 'p', 'alice', 'timeout');
  assert.strictEqual(m.get('t', 'p', ''), null); assert.strictEqual(m.get('t', 'p', undefined), null);
});
memoTest('T6 clear removes one triple, reset all, size counts', (m) => {
  m.set('t', 'p1', 'a', 'timeout'); m.set('t', 'p2', 'a', 'timeout'); m.set('t', 'p3', 'a', 'timeout');
  assert.strictEqual(m.size(), 3);
  m.clear('t', 'p1', 'a'); assert.strictEqual(m.size(), 2);
  m.clear('t', 'nope', 'a'); assert.strictEqual(m.size(), 2);
  assert.strictEqual(m.get('t', 'p2', 'a'), 'timeout'); assert.strictEqual(m.get('t', 'p3', 'a'), 'timeout');
  assert.strictEqual(m.get('t', 'p2', TOKEN), null);
  m.reset(); assert.strictEqual(m.size(), 0); assert.strictEqual(m.get('t', 'p2', 'a'), null);
});
memoTest('T7 at most 500 entries, the oldest by write time dropped first', (m, c) => {
  for (let i = 0; i <= 500; i++) { c.now = 1000 + i; m.set('t', 'p', 'u' + i, 'timeout'); }
  assert.strictEqual(m.size(), 500);
  assert.strictEqual(m.get('t', 'p', 'u0'), null); assert.strictEqual(m.get('t', 'p', 'u1'), 'timeout'); assert.strictEqual(m.get('t', 'p', 'u500'), 'timeout');
  c.now = 2000; m.set('t', 'p', 'u501', 'timeout');
  assert.strictEqual(m.get('t', 'p', 'u1'), null); assert.strictEqual(m.size(), 500);
  m.set('t', 'p', 'u501', 'fetch-failed'); assert.strictEqual(m.size(), 500, 're-writing does not grow');
});
test('T8 stored keys and values hold only a class and a time, never the token or file text', () => {
  assert.ok(memoExists, 'the memo module exists');
  const seen = [];
  const realSet = Map.prototype.set;
  Map.prototype.set = function (k, v) { try { seen.push(JSON.stringify(k) + '=>' + JSON.stringify(v)); } catch (_) { seen.push(String(k) + '=>' + String(v)); } return realSet.call(this, k, v); };
  let m;
  try {
    m = freshMemo(); m.reset();
    m.set('t', 'p', 'alice', 'timeout', TOKEN, FILE_CANARY);
    m.set('t', 'p', 'bob', FILE_CANARY, TOKEN);
  } finally { Map.prototype.set = realSet; }
  const mine = seen.filter((s) => /alice|bob/.test(s));
  assert.ok(mine.length >= 1, 'the memory holds its entries in a Map; saw ' + seen.length);
  mine.forEach((s) => { assert.ok(s.indexOf(TOKEN) === -1 && s.indexOf(FILE_CANARY) === -1, s); });
  const first = mine.find((s) => /alice/.test(s));
  assert.ok(/timeout/.test(first), first);
  assert.deepStrictEqual(Object.keys(JSON.parse(first.slice(first.indexOf('=>') + 2))).sort(), ['at', 'cls'], 'an entry holds only the class and the time');
  assert.ok(!/bob/.test(first));
  assert.ok(first.split('=>')[1].length < 80, 'the value is small: ' + first);
});
test('T9 the default clock is the real clock', () => {
  assert.ok(memoExists, 'the memo module exists');
  const m = freshMemo(); m.reset();
  m.set('t', 'p', 'alice', 'timeout');
  assert.strictEqual(m.get('t', 'p', 'alice'), 'timeout');
  m.setClock(() => Date.now() + 10001); assert.strictEqual(m.get('t', 'p', 'alice'), null);
  m.setClock('nonsense'); m.set('t', 'p', 'bob', 'timeout');
  assert.strictEqual(m.get('t', 'p', 'bob'), 'timeout');
});

// ═════════════════════════════ Integration: the refusal (T10 to T26) ═════════════════════════════
EIGHT.forEach((row, i) => {
  test('T' + (10 + i) + ' AC1 ' + row + ': the message ends with the refresh sentence and the body carries refreshUrl', async () => {
    const r = await confirm({ row });
    assert.strictEqual(r.status, STATUS[row], r.text);
    assert.ok(r.body && r.body.message, r.text);
    assert.strictEqual(r.body.message, expectedMessage(row));
    assert.ok(r.body.message.endsWith(REFRESH));
    assert.strictEqual(r.body.refreshUrl, '/gates?product=' + PRODUCT_ID);
    assert.strictEqual(r.body.error, row === 'malformed' ? 'rule-file-malformed' : 'rule-file-unreadable');
    assert.strictEqual(r.body.detail, row === 'malformed' ? 'not valid JSON' : row);
  });
});
test('T18 AC1 the body key set for the eight', async () => {
  for (const row of EIGHT) {
    const r = await confirm({ row });
    assert.deepStrictEqual(Object.keys(r.body).sort(), ['detail', 'error', 'message', 'refreshUrl'], row);
    assert.strictEqual(typeof r.body.refreshUrl, 'string');
  }
});
test('T19 AC1a a product id that is not a UUID gets no sentence and no refreshUrl', async () => {
  for (const row of EIGHT) {
    for (const id of ['not-a-uuid', 'p1', '', '11111111-1111-4111-8111-11111111111']) {
      const r = await confirm({ productId: id, resolver: unreadableDouble(row) });
      assert.strictEqual(r.body.message, oldMessage(row), row + ' ' + id);
      assert.ok(!/refresh/i.test(r.text), row + ' ' + id);
      assert.deepStrictEqual(Object.keys(r.body).sort(), ['detail', 'error', 'message'], row + ' ' + id);
    }
  }
});
test('T20 AC1 an upper-case UUID is used lower-cased', async () => {
  const r = await confirm({ productId: HEX_ID_UPPER, resolver: unreadableDouble('timeout') });
  assert.strictEqual(r.body.refreshUrl, '/gates?product=' + HEX_ID);
  const p = await confirm({ productId: HEX_ID_UPPER, resolver: unreadableDouble('timeout'), accept: 'text/html' });
  assert.ok(p.text.indexOf('href="/gates?product=' + HEX_ID + '"') !== -1);
  assert.ok(p.text.indexOf(HEX_ID_UPPER) === -1, 'no upper-case id on the page');
});
test('T21 AC2 the browser page for the eight: whole message first, then one link', async () => {
  for (const row of EIGHT) {
    const r = await confirm({ row, accept: 'text/html' });
    assert.strictEqual(r.status, STATUS[row]);
    assert.ok(/^text\/html/.test(String(r.headers['Content-Type'])));
    const ps = pageParts(r.text);
    assert.strictEqual(ps.length, 3, row + ': message, link, back link');
    assert.strictEqual(decode(ps[0].replace(/^<p>|<\/p>$/g, '')), expectedMessage(row), row);
    assert.strictEqual((ps[1].match(/<a /g) || []).length, 1);
    assert.ok(ps[1] === '<p><a href="/gates?product=' + PRODUCT_ID + '">' + LINK_TEXT + '</a></p>', ps[1]);
    assert.ok(/<a href="\/journey">[^<]*Back[^<]*<\/a>/.test(ps[2]));
  }
});
test('T22 AC2 AC3 the two classes have no link and no refresh on the page', async () => {
  for (const row of TWO) {
    const r = await confirm({ row, accept: 'text/html' });
    const ps = pageParts(r.text);
    assert.strictEqual(ps.length, 2, row);
    assert.strictEqual(decode(ps[0].replace(/^<p>|<\/p>$/g, '')), oldMessage(row));
    const region = ps.join('');
    assert.ok(region.indexOf('/gates') === -1 && region.indexOf(LINK_TEXT) === -1 && !/refresh/i.test(region), row);
  }
});
test('T23 MC-SEC-01 the link is written from the validated address only, and escaped', async () => {
  for (const id of ['11111111-1111-4111-8111-11111111111"><script>x</script>', 'not-a-uuid']) {
    const r = await confirm({ productId: id, resolver: unreadableDouble('timeout'), accept: 'text/html' });
    const region = pageParts(r.text).join('');
    assert.ok(region.indexOf('/gates') === -1 && region.indexOf('<script>x') === -1 && region.indexOf('"><') === -1, id);
  }
  const ok = await confirm({ productId: PRODUCT_ID, resolver: unreadableDouble('timeout'), accept: 'text/html', query: { product: PRODUCT_ID_2 } });
  const ps = pageParts(ok.text);
  assert.ok(ps[1].indexOf('href="/gates?product=' + PRODUCT_ID + '"') !== -1 && ps.join('').indexOf(PRODUCT_ID_2) === -1);
  assert.strictEqual(ok.text.indexOf(TOKEN), -1);
});
test('T24 AC3 the two classes, JSON', async () => {
  for (const row of TWO) {
    const r = await confirm({ row });
    assert.strictEqual(r.status, STATUS[row]);
    assert.strictEqual(r.body.message, oldMessage(row));
    assert.ok(!/refresh/i.test(r.body.message));
    assert.deepStrictEqual(Object.keys(r.body).sort(), ['detail', 'error', 'message']);
  }
});
test('T25 AC1 the stories route gives the same refusal', async () => {
  for (const row of ['malformed', 'repository-not-visible', 'tenant-mismatch']) {
    const h = harness({ row, stage: 'definition' });
    const r = await h.run('stories');
    assert.strictEqual(r.status, STATUS[row], r.text);
    assert.strictEqual(r.body.message, expectedMessage(row));
    if (row === 'tenant-mismatch') assert.ok(!('refreshUrl' in r.body)); else assert.strictEqual(r.body.refreshUrl, '/gates?product=' + PRODUCT_ID);
    assert.strictEqual(h.registered.length, 0, 'review is not started');
  }
});
test('T26 a journey with no product has no refusal and no link', async () => {
  const h = harness({ productId: null, read: { outcome: 'unreadable', class: 'fetch-failed' } });
  const r = await h.run('confirm');
  assert.ok(!/rule-file-/.test(r.text) && r.text.indexOf('refreshUrl') === -1 && r.text.indexOf('product=null') === -1, r.text);
  assert.strictEqual(h.readerCalls.length, 0);
});

// ═════════════════════════════ Integration: the board relay (T27 to T30) ═════════════════════════════
test('T27 AC5 the board relay carries refreshUrl for the eight', async () => {
  for (const row of EIGHT) {
    const r = await harness({ row }).relay();
    assert.strictEqual(r.status, STATUS[row], row + ' ' + r.text);
    assert.strictEqual(r.body.refreshUrl, '/gates?product=' + PRODUCT_ID, row);
    assert.strictEqual(r.body.reason, expectedMessage(row)); assert.strictEqual(r.body.message, expectedMessage(row));
    assert.strictEqual(r.body.error, row === 'malformed' ? 'rule-file-malformed' : 'rule-file-unreadable');
  }
});
test('T28 AC5 the board relay carries no refreshUrl for the two', async () => {
  // product-not-found goes through the real chain; the relay answers tenant-mismatch itself (not found) before the confirm runs, so that class is also driven through a stubbed confirm that refuses as the confirm does.
  const pnf = await harness({ row: 'product-not-found' }).relay();
  assert.strictEqual(pnf.status, 503, pnf.text);
  assert.ok(!('refreshUrl' in pnf.body));
  assert.strictEqual(pnf.body.reason, oldMessage('product-not-found'));
  assert.ok(!/refresh/i.test(pnf.body.reason));
  const real = journey.handlePostGateConfirm;
  try {
    journey.handlePostGateConfirm = async (req, res) => { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'rule-file-unreadable', message: oldMessage('tenant-mismatch'), detail: 'tenant-mismatch' })); };
    const tm = await harness({}).relay();
    assert.strictEqual(tm.status, 404, tm.text);
    assert.ok(!('refreshUrl' in tm.body));
    assert.strictEqual(tm.body.reason, oldMessage('tenant-mismatch'));
  } finally { journey.handlePostGateConfirm = real; }
  const direct = await harness({ row: 'tenant-mismatch' }).relay();
  assert.ok(!/refresh/i.test(direct.text));
});
test('T29 AC5 only an address that starts /gates?product= is carried', async () => {
  const real = journey.handlePostGateConfirm; const mark = everyOutput.length;
  const cases = [['/gates?product=abc', true], ['/gates', false], ['/gates?other=1', false], ['/gatesX?product=a', false], ['https://elsewhere.example/gates?product=abc', false], ['//elsewhere.example', false], ['javascript:void(0)', false], [7, false], [{ a: 1 }, false], [undefined, false]];
  try {
    for (const [value, carried] of cases) {
      const h = harness({});
      journey.handlePostGateConfirm = async (req, res) => {
        const b = { error: 'rule-file-unreadable', message: 'a message', detail: 'timeout' };
        if (value !== undefined) b.refreshUrl = value;
        res.writeHead(502, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(b));
      };
      const r = await h.relay();
      assert.strictEqual(r.status, 502, r.text);
      if (carried) assert.strictEqual(r.body.refreshUrl, value); else assert.ok(!('refreshUrl' in r.body), JSON.stringify(value) + ' ' + r.text);
      assert.strictEqual(r.body.message, 'a message');
    }
  } finally { journey.handlePostGateConfirm = real; everyOutput.length = mark; }
});
test('T30 AC5 the board shows the sentence as text and no link', async () => {
  const fn = boardMessageFn();
  for (const row of EIGHT) {
    const r = await harness({ row }).relay();
    const shown = fn(r.body);
    assert.strictEqual(shown, expectedMessage(row), row);
    assert.ok(!/<a|href|refreshUrl/.test(shown));
  }
  assert.ok(!/refreshUrl/.test(read('src/web-ui/views/kanban-view.js')), 'the board view builds nothing from refreshUrl');
});

// ═════════════════════════════ Integration: the gates view (T31 to T42) ═════════════════════════════
const ALPHA = HEX_ID; const BRAVO = PRODUCT_ID_2;
const PRODUCT_LISTS = {
  t1: [
    { product_id: AARDVARK, name: 'Aardvark', repo_owner: null, repo_name: null },
    { product_id: ALPHA, name: 'Alpha', repo_owner: 'acme', repo_name: 'rules' },
    { product_id: BRAVO, name: 'Bravo', repo_owner: 'acme', repo_name: 'rules2' },
  ],
  t2: [{ product_id: OTHER_TENANT_PRODUCT, name: 'Secret Other', repo_owner: 'x', repo_name: 'y' }],
};
// One pool double for the view, the resolver and the refresh handler (ids compared without regard to case).
function viewPool() {
  return {
    query: async (sql, params) => {
      const text = String(sql);
      if (/product_id, name, repo_owner, repo_name/i.test(text)) return { rows: (PRODUCT_LISTS[params[0]] || []).slice() };
      if (/^\s*SELECT repo_provider/i.test(text)) {
        const hit = (PRODUCT_LISTS[params[1]] || []).find((p) => p.product_id === String(params[0]).toLowerCase());
        return { rows: hit ? [{ repo_provider: hit.repo_owner ? 'github' : null, repo_owner: hit.repo_owner, repo_name: hit.repo_name }] : [] };
      }
      return { rows: [] };
    },
  };
}
const FIRST = { fn: null };
function timerSpies() {
  const t = { started: [], cleared: [] };
  t.setTimer = (fn, ms) => { const h = setTimeout(fn, ms); t.started.push({ h, ms }); return h; };
  t.clearTimer = (h) => { t.cleared.push(h); clearTimeout(h); };
  return t;
}
// Opens the view. opts: query, session, resolver (value or function), deps, pool.
async function open(opts) {
  const o = opts || {};
  const calls = [];
  const rv = o.resolver !== undefined ? o.resolver : { state: 'file', settings: {} };
  const deps = Object.assign({ mayConfirm: async () => true }, o.real ? {} : { resolveTenantRules: async (a) => { calls.push(a); return typeof rv === 'function' ? rv(a) : rv; } }, o.deps || {});
  const session = Object.assign({ userId: 'u1', login: 'alice', tenantId: 't1', accessToken: TOKEN, role: 'user', csrfToken: 'c' }, o.session || {});
  const req = journeyFixture({ session, query: o.query || { product: ALPHA }, url: '/gates' });
  const res = { status: 0, body: '', writeHead(s) { this.status = s; }, end(b) { this.body = b || ''; } };
  await quietly(() => gatesMod.handleGetGates(req, res, o.pool || viewPool(), deps));
  everyOutput.push(res.body);
  return { status: res.status, body: res.body, calls };
}
const couldNotRead = (body, cls) => body.indexOf('Could not read:') !== -1 && body.indexOf(escapeText(wording.UNREADABLE[cls].sentence)) !== -1;
const vtest = (name, fn) => test(name, async () => {
  assert.ok(memoExists, 'the memo module exists');
  const c = clockAt(5000);
  memo.reset(); memo.setClock(c.fn);
  try { await fn(c); } finally { memo.reset(); memo.setClock(); }
});
const never = () => new Promise(() => {});
const UNREADABLE_FETCH = { state: 'unreadable', class: 'fetch-failed', reason: null };

vtest('T31 AC6 a reader that never answers does not hold the page', async () => {
  const t = timerSpies();
  const r = await open({ resolver: never, deps: { resolveTimeoutMs: 50, setTimer: t.setTimer, clearTimer: t.clearTimer } });
  assert.strictEqual(r.status, 200);
  assert.ok(r.body.trim().endsWith('</html>'), 'the page is complete');
  assert.ok(couldNotRead(r.body, 'timeout'));
  assert.ok(t.started.length >= 1 && t.started.length === t.cleared.length, t.started.length + ' started, ' + t.cleared.length + ' cleared');
  t.started.forEach((s) => assert.ok(t.cleared.indexOf(s.h) !== -1, 'every started handle is cleared'));
});
vtest('T32 AC6 the default delay is 1700 and a prompt answer clears the timer', async () => {
  const started = []; const cleared = [];
  const handle = { id: 'h1' };
  const deps = { setTimer: (fn, ms) => { started.push(ms); return handle; }, clearTimer: (h) => { cleared.push(h); } };
  const r = await open({ resolver: { state: 'no-file' }, deps });
  assert.deepStrictEqual(started, [1700]);
  assert.deepStrictEqual(cleared, [handle]);
  assert.ok(r.body.indexOf('No rule file:') !== -1);
  started.length = 0; cleared.length = 0; memo.reset();
  await open({ resolver: { state: 'no-file' }, deps: Object.assign({ resolveTimeoutMs: 123 }, deps) });
  assert.deepStrictEqual(started, [123]);
});
vtest('T33 AC6 a result that arrives after the race is lost is ignored and never throws', async () => {
  const rejections = [];
  const onRej = (e) => rejections.push(e); process.on('unhandledRejection', onRej);
  try {
    const late = [
      () => new Promise((res) => setTimeout(() => res({ state: 'file', settings: {} }), 60)),
      () => new Promise((res) => setTimeout(() => res({ state: 'unreadable', class: 'fetch-failed' }), 60)),
      () => new Promise((res, rej) => setTimeout(() => rej(new Error('late failure')), 60)),
    ];
    for (const resolver of late) {
      memo.reset();
      const r = await open({ resolver, deps: { resolveTimeoutMs: 20 } });
      assert.ok(couldNotRead(r.body, 'timeout'));
      await new Promise((res) => setTimeout(res, 100));
      assert.strictEqual(rejections.length, 0, 'no unhandled rejection');
      assert.strictEqual(memo.get('t1', ALPHA, 'alice'), 'timeout');
    }
  } finally { process.removeListener('unhandledRejection', onRej); }
});
vtest('T34 AC6 AC7 a lost race is shown and stored as timeout, and a reload does not read again', async () => {
  let n = 0;
  const resolver = () => { n++; return never(); };
  const first = await open({ resolver, deps: { resolveTimeoutMs: 30 } });
  const second = await open({ resolver, deps: { resolveTimeoutMs: 30 } });
  assert.strictEqual(n, 1);
  assert.ok(couldNotRead(first.body, 'timeout') && couldNotRead(second.body, 'timeout'));
  assert.strictEqual(memo.get('t1', ALPHA, 'alice'), 'timeout');
});
vtest('T35 AC6 a resolver that throws is shown as lookup-failed and stored', async () => {
  for (const resolver of [() => { throw new Error('sync'); }, () => Promise.reject(new Error('async'))]) {
    memo.reset();
    let n = 0; const t = timerSpies();
    const wrapped = () => { n++; return resolver(); };
    const deps = { setTimer: t.setTimer, clearTimer: t.clearTimer };
    const a = await open({ resolver: wrapped, deps });
    assert.strictEqual(a.status, 200);
    assert.ok(couldNotRead(a.body, 'lookup-failed'));
    await open({ resolver: wrapped, deps });
    assert.strictEqual(n, 1);
    assert.strictEqual(t.started.length, t.cleared.length);
  }
});
test('T36 TIMING AC6 the real default completes within 2000 milliseconds', async () => {
  assert.ok(memoExists, 'the memo module exists');
  memo.reset(); memo.setClock();
  const t0 = Date.now();
  const r = await open({ resolver: never });
  const took = Date.now() - t0;
  memo.reset();
  assert.ok(took >= 1650 && took < 2000, 'took ' + took);
  assert.ok(couldNotRead(r.body, 'timeout'));
});
vtest('T37 AC7 the second open within 10 seconds makes no new request', async (c) => {
  const a = await open({ resolver: UNREADABLE_FETCH });
  c.now += 4999;
  const b = await open({ resolver: UNREADABLE_FETCH });
  assert.strictEqual(a.calls.length + b.calls.length, 1);
  assert.ok(couldNotRead(a.body, 'fetch-failed') && couldNotRead(b.body, 'fetch-failed'));
  assert.ok(b.body.trim().endsWith('</html>'));
});
vtest('T38 AC7a after 10 seconds the view reads again', async (c) => {
  let n = 0;
  const resolver = () => { n++; return n === 2 ? { state: 'file', settings: {} } : UNREADABLE_FETCH; };
  await open({ resolver });
  c.now += 9999; await open({ resolver }); assert.strictEqual(n, 1, 'age 9999 is still valid');
  c.now += 1; const third = await open({ resolver }); assert.strictEqual(n, 2, 'age 10000 reads again');
  assert.ok(third.body.indexOf('Could not read:') === -1);
  assert.strictEqual(memo.size(), 0);
  c.now += 20000; await open({ resolver }); assert.strictEqual(n, 3);
});
vtest('T39 AC7 the memory is read after the product is validated and before the resolver', async () => {
  memo.set('t1', ALPHA, 'alice', 'timeout');
  const realGet = memo.get; const gets = [];
  memo.get = function () { gets.push(Array.prototype.slice.call(arguments)); return realGet.apply(this, arguments); };
  try {
    const hit = await open({ resolver: UNREADABLE_FETCH });
    assert.strictEqual(gets.length, 1); assert.strictEqual(hit.calls.length, 0);
    assert.ok(couldNotRead(hit.body, 'timeout'));
    gets.length = 0;
    for (const q of [{ product: AARDVARK }, { product: OTHER_TENANT_PRODUCT }, { product: '55555555-5555-4555-8555-555555555555' }]) {
      const r = await open({ resolver: UNREADABLE_FETCH, query: q });
      assert.strictEqual(r.calls.length, 0, JSON.stringify(q));
    }
    assert.strictEqual(gets.length, 0, 'the memory is not consulted before validation');
    assert.strictEqual(memo.size(), 1);
  } finally { memo.get = realGet; }
});
vtest('T40 AC9 two people, two products and two tenants through the view', async () => {
  let n = 0; const resolver = () => { n++; return UNREADABLE_FETCH; };
  await open({ resolver });
  await open({ resolver, session: { login: 'bob' } });
  await open({ resolver, query: { product: BRAVO } });
  await open({ resolver, session: { tenantId: 't2' }, query: { product: OTHER_TENANT_PRODUCT } });
  assert.strictEqual(n, 4);
  await open({ resolver }); assert.strictEqual(n, 4);
});
vtest('T41 an empty login is never remembered by the view', async () => {
  for (const login of ['', undefined]) {
    memo.reset();
    let n = 0; const resolver = () => { n++; return UNREADABLE_FETCH; };
    const session = login === undefined ? { login: undefined } : { login };
    await open({ resolver, session }); await open({ resolver, session });
    assert.strictEqual(n, 2); assert.strictEqual(memo.size(), 0);
  }
});
vtest('T42 AC10 nothing but unreadable is memoised', async () => {
  const rows = { file: { state: 'file', settings: {} }, 'no-file': { state: 'no-file' }, 'no-repository': { state: 'no-repository' }, malformed: { state: 'malformed', reason: 'not valid JSON' }, 'not-read-test-mode': { state: 'not-read-test-mode' }, 'no-product': { state: 'no-product' } };
  for (const name of Object.keys(rows)) {
    memo.reset();
    let n = 0; const resolver = () => { n++; return rows[name]; };
    await open({ resolver }); assert.strictEqual(memo.size(), 0, name);
    await open({ resolver }); assert.strictEqual(memo.size(), 0, name);
    assert.strictEqual(n, 2, name);
  }
});

// ═════════════════════════════ Integration: the refresh handler (T43 to T53) ═════════════════════════════
let readerCallCount = 0;
function wireReader(current) {
  readerCallCount = 0;
  cache.resetRulesCache();
  reader.setReadTenantRulesFile(async () => { readerCallCount++; return typeof current.value === 'function' ? current.value() : current.value; });
  reader.setCheckRepositoryReadable(async () => ({ outcome: 'readable' }));
}
async function refresh(productValue, opts) {
  const o = opts || {};
  const session = o.noSession ? { tenantId: 'test-tenant', accessToken: undefined } : { userId: 'u1', login: 'alice', tenantId: 't1', accessToken: TOKEN, role: 'user', csrfToken: 'c' };
  const body = { _csrf: o.badCsrf ? 'wrong' : 'c' };
  if (productValue !== undefined) body.product = productValue;
  const req = journeyFixture({ session, body, url: '/gates/rules/refresh' });
  let atWrite = null;
  const res = { status: 0, headers: {}, body: '', writeHead(s, h) { this.status = s; this.headers = h || {}; if (o.onWrite) atWrite = o.onWrite(); }, end(b) { this.body = b || ''; }, setHeader() {} };
  await quietly(() => (o.handler || gatesMod.handlePostRulesRefresh)(req, res, viewPool()));
  return { status: res.status, location: res.headers.Location, body: res.body, atWrite };
}
const unreadableText = { outcome: 'unreadable', class: 'fetch-failed' };
const fileRead = { outcome: 'text', text: VALID_TEXT };

vtest('T43 AC8 a refresh that reads the file clears the memory, through the wired reader', async () => {
  const cur = { value: unreadableText }; wireReader(cur);
  const a = await open({ real: true });
  assert.ok(couldNotRead(a.body, 'fetch-failed'));
  assert.strictEqual(memo.size(), 1); assert.strictEqual(memo.get('t1', ALPHA, 'alice'), 'fetch-failed');
  cur.value = fileRead; const before = readerCallCount;
  const r = await refresh(ALPHA);
  assert.strictEqual(r.status, 303); assert.strictEqual(r.location, '/gates?product=' + ALPHA + '&refresh=ok');
  assert.ok(readerCallCount > before, 'the file really was read by the refresh');
  assert.strictEqual(memo.get('t1', ALPHA, 'alice'), null);
  const b = await open({ real: true });
  assert.ok(b.body.indexOf('Could not read:') === -1);
});
vtest('T44 AC8 an upper-case form value clears the entry written for the lower-case id', async () => {
  const cur = { value: fileRead }; wireReader(cur);
  memo.set('t1', ALPHA, 'alice', 'timeout');
  const r = await refresh(HEX_ID_UPPER);
  assert.strictEqual(r.status, 303);
  assert.strictEqual(memo.get('t1', ALPHA, 'alice'), null); assert.strictEqual(memo.size(), 0);
});
vtest('T45 AC8a too-soon clears the memory', async () => {
  wireReader({ value: fileRead });
  assert.ok(/refresh=ok/.test((await refresh(ALPHA)).location));
  memo.set('t1', ALPHA, 'alice', 'timeout');
  const r = await refresh(ALPHA);
  assert.ok(/refresh=too-soon/.test(r.location), r.location);
  assert.strictEqual(memo.get('t1', ALPHA, 'alice'), null);
});
vtest('T46 AC8a failed clears the memory and the view reads again', async () => {
  wireReader({ value: { outcome: 'unreadable', class: 'timeout' } });
  memo.set('t1', ALPHA, 'alice', 'fetch-failed');
  const r = await refresh(ALPHA);
  assert.ok(/refresh=failed&class=timeout$/.test(r.location), r.location);
  assert.strictEqual(memo.get('t1', ALPHA, 'alice'), null);
  const v = await open({ real: true });
  assert.ok(couldNotRead(v.body, 'timeout'));
});
vtest('T47 AC8a a thrown error clears the memory', async () => {
  const savedGates = require.cache[GATES_PATH];
  delete require.cache[GATES_PATH];
  tenantRules.refreshTenantRules = async () => { throw new Error('boom'); };
  let fresh;
  try { fresh = require(GATES_PATH); } finally { tenantRules.refreshTenantRules = realRefresh; }
  try {
    memo.set('t1', ALPHA, 'alice', 'timeout');
    const r = await refresh(ALPHA, { handler: fresh.handlePostRulesRefresh });
    assert.ok(/refresh=failed&class=fetch-failed$/.test(r.location), r.location);
    assert.strictEqual(memo.get('t1', ALPHA, 'alice'), null);
  } finally { require.cache[GATES_PATH] = savedGates; delete require.cache[GATES_PATH]; gatesMod = require(GATES_PATH); }
});
vtest('T48 AC8a no-repository clears the memory', async () => {
  wireReader({ value: fileRead });
  memo.set('t1', AARDVARK, 'alice', 'timeout');
  const r = await refresh(AARDVARK);
  assert.ok(/refresh=no-repository$/.test(r.location), r.location);
  assert.strictEqual(memo.get('t1', AARDVARK, 'alice'), null);
});
vtest('T49 AC8a no session clears nothing', async () => {
  wireReader({ value: fileRead });
  memo.set('t1', ALPHA, 'alice', 'timeout');
  const r = await refresh(ALPHA, { noSession: true });
  assert.strictEqual(r.status, 302); assert.strictEqual(r.location, '/auth/github');
  assert.strictEqual(memo.get('t1', ALPHA, 'alice'), 'timeout'); assert.strictEqual(readerCallCount, 0);
});
vtest('T50 AC8a a refused CSRF token clears nothing', async () => {
  wireReader({ value: fileRead });
  memo.set('t1', ALPHA, 'alice', 'timeout');
  const r = await refresh(ALPHA, { badCsrf: true });
  assert.ok(r.status >= 400, 'status ' + r.status);
  assert.strictEqual(memo.get('t1', ALPHA, 'alice'), 'timeout'); assert.strictEqual(readerCallCount, 0);
});
vtest('T51 AC8a a product id that is not a UUID clears nothing', async () => {
  wireReader({ value: fileRead });
  memo.set('t1', ALPHA, 'alice', 'timeout');
  for (const v of ['not-a-uuid', '', undefined]) {
    const r = await refresh(v);
    assert.strictEqual(r.status, 404); assert.strictEqual(r.body, 'Not found');
    assert.strictEqual(memo.get('t1', ALPHA, 'alice'), 'timeout');
  }
  assert.strictEqual(readerCallCount, 0);
});
vtest('T52 AC8a a product of another organisation clears nothing', async () => {
  wireReader({ value: fileRead });
  memo.set('t1', ALPHA, 'alice', 'timeout');
  memo.set('t1', OTHER_TENANT_PRODUCT, 'alice', 'timeout');
  const r = await refresh(OTHER_TENANT_PRODUCT);
  assert.strictEqual(r.status, 404); assert.strictEqual(r.body, 'Not found');
  assert.strictEqual(memo.get('t1', ALPHA, 'alice'), 'timeout'); assert.strictEqual(memo.get('t1', OTHER_TENANT_PRODUCT, 'alice'), 'timeout'); assert.strictEqual(memo.size(), 2);
});
vtest('T53 AC8 AC9 the clear comes before the redirect, and only for this person and product', async () => {
  wireReader({ value: fileRead });
  memo.set('t1', ALPHA, 'alice', 'timeout'); memo.set('t1', ALPHA, 'bob', 'timeout'); memo.set('t1', BRAVO, 'alice', 'timeout');
  const r = await refresh(ALPHA, { onWrite: () => ({ size: memo.size(), a: memo.get('t1', ALPHA, 'alice'), b: memo.get('t1', ALPHA, 'bob'), c: memo.get('t1', BRAVO, 'alice') }) });
  assert.deepStrictEqual(r.atWrite, { size: 2, a: null, b: 'timeout', c: 'timeout' });
  assert.strictEqual(memo.size(), 2);
});

// ═════════════════════════════ Hygiene and regression (T54 to T64) ═════════════════════════════
test('T54 the confirm refusal test file carries the listed changes', () => {
  const t = read('tests/check-gac-s10b1c1-confirm-refusal.js');
  assert.ok(t.indexOf('Or press refresh on the gates view for this product.') !== -1, 'the helper holds the sentence');
  assert.ok(t.indexOf("['detail', 'error', 'message', 'refreshUrl']") !== -1 && t.indexOf("['detail', 'error', 'message']") !== -1);
  const i = t.indexOf("test('T46"); assert.ok(i !== -1, 'a test named T46');
  const body = t.slice(i, t.indexOf('\n});', i));
  assert.ok(/eight/.test(body.split('\n')[0]) && /two/.test(body.split('\n')[0]), 'the name says eight and two: ' + body.split('\n')[0]);
  assert.ok(/EIGHT/.test(body), 'the old assertion is guarded by a membership test');
});
test('T55 the relay test file carries the listed changes', () => {
  const t = read('tests/check-gac-s10b1c2-relay-wiring.js');
  assert.ok(/const expectedMessage = [^\n]*REFRESH/.test(t), 'the helper appends the sentence');
  assert.ok(t.indexOf('Or press refresh on the gates view for this product.') !== -1);
  const i = t.indexOf("' AC3 ' + row + ': the relay keeps");
  assert.ok(i !== -1 && t.slice(i, i + 1500).indexOf('refreshUrl') !== -1, 'I4 to I8 assert refreshUrl');
  assert.ok(/assert\.ok\(decoded\.indexOf\(expectedMessage\(row\)\) !== -1/.test(t), 'assertTitledPage still uses the helper');
});
const nested = (name, file) => test(name, () => {
  if (process.env.GAC_S10B2B2_NESTED !== '1') { console.log('       (not nested: the suite runs ' + file + ' itself; set GAC_S10B2B2_NESTED=1 to run it here)'); return; }
  const r = spawnSync(process.execPath, [file], { cwd: root, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, (r.stdout + r.stderr).slice(-1200));
});
nested('T56 regression: the confirm refusal test passes', 'tests/check-gac-s10b1c1-confirm-refusal.js');
nested('T57 regression: the relay wiring test passes', 'tests/check-gac-s10b1c2-relay-wiring.js');
test('T58 regression: the web modes test is not edited', () => {
  const t = read('tests/check-gac-s10c2-web-modes.js');
  assert.ok(t.indexOf('Or press refresh') === -1 && t.indexOf('refreshUrl') === -1);
  if (process.env.GAC_S10B2B2_NESTED === '1') { const r = spawnSync(process.execPath, ['tests/check-gac-s10c2-web-modes.js'], { cwd: root, encoding: 'utf8' }); assert.strictEqual(r.status, 0, (r.stdout + r.stderr).slice(-800)); }
});
test('T59 AC4b scripts/check-gate-list.js passes', () => {
  const r = spawnSync(process.execPath, ['scripts/check-gate-list.js'], { cwd: root, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.ok(/\bOK\b/.test(r.stdout.split("\n").filter(Boolean).pop()), r.stdout.slice(-200));
});
const journeyCites = (text) => {
  const lines = text.split('\n'); const cites = [];
  const walk = (v) => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') { if (v.file === 'src/web-ui/routes/journey.js' && typeof v.line === 'number') cites.push(v); Object.keys(v).forEach((k) => walk(v[k])); } };
  walk(JSON.parse(read('governance/check-list.json')));
  return { cites, bad: cites.filter((c) => (lines[c.line - 1] || '').indexOf(c.text) === -1) };
};
test('T60 every journey.js citation quotes its line, and at least 14 remain', () => {
  const out = journeyCites(read('src/web-ui/routes/journey.js'));
  assert.ok(out.cites.length >= 14, 'citations ' + out.cites.length);
  assert.deepStrictEqual(out.bad.map((c) => c.line), []);
});
test('T61 control: moving a line makes the citation check fail', () => {
  assert.ok(journeyCites('\n' + read('src/web-ui/routes/journey.js')).bad.length > 0);
});
test('T62 hygiene: this file uses the shared journey fixture', () => {
  const r = spawnSync(process.execPath, ['scripts/check-journey-fixture-usage.js', 'tests/check-gac-s10b2b2-refresh-link-and-memo.js'], { cwd: root, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
});
test('T63 hygiene: the memo module passes the design token check', () => {
  assert.ok(memoExists, 'the memo module exists');
  const r = spawnSync(process.execPath, ['scripts/check-design-tokens.js', 'src/web-ui/modules/tenant-rules-view-memo.js'], { cwd: root, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
});
test('T64 hygiene: one copy of the sentence, the memo only in gates.js, no req.session.token', () => {
  const files = { journey: read('src/web-ui/routes/journey.js'), gates: read('src/web-ui/routes/gates.js'), wording: read('src/web-ui/modules/rule-file-wording.js') };
  const has = (t) => t.indexOf('Or press refresh on the gates view for this product.') !== -1;
  assert.ok(has(files.wording) && !has(files.journey) && !has(files.gates), 'the sentence is in the wording module only');
  assert.ok(/require\([^)]*rule-file-wording/.test(files.journey));
  assert.ok(/require\([^)]*tenant-rules-view-memo/.test(files.gates) && !/tenant-rules-view-memo/.test(files.journey));
  ['src/web-ui/routes/journey.js', 'src/web-ui/routes/gates.js', 'src/web-ui/routes/products.js', 'src/web-ui/modules/tenant-rules-view-memo.js', 'src/web-ui/modules/rule-file-wording.js'].forEach((f) => {
    const code = read(f).split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
    assert.ok(!/req\.session\.token[^A]/.test(code), f);
  });
});

// ═════════════════════════════ Non-functional ═════════════════════════════
vtest('N1 the cost of an unreadable product is bounded', async (c) => {
  wireReader({ value: unreadableText });
  for (let i = 0; i < 5; i++) { await open({ real: true }); c.now += 1000; }
  assert.ok(readerCallCount <= 2, 'reader calls over five opens ' + readerCallCount);
  const after = readerCallCount;
  c.now += 10000; await open({ real: true });
  assert.ok(readerCallCount - after <= 2, 'reader calls after 10 seconds ' + (readerCallCount - after));
});
test('N2 no token and no file text in any output, and the link target is a lower-case UUID address', async () => {
  for (const row of EIGHT) { await confirm({ row, accept: 'text/html' }); await harness({ row }).relay(); }
  assert.ok(everyOutput.length > 30, 'outputs scanned ' + everyOutput.length);
  everyOutput.forEach((t) => { assert.ok(t.indexOf(TOKEN) === -1 && t.indexOf(FILE_CANARY) === -1, t.slice(0, 120)); });
  everyOutput.join('\n').replace(/\/gates\?product=[^"'\s<&]*/g, (m) => { assert.ok(/^\/gates\?product=[0-9a-f-]{36}$/.test(m), m); return m; });
});
test('N3 the refusal page link is a plain anchor with visible text, between the message and the back link', async () => {
  for (const row of EIGHT) {
    const r = await confirm({ row, accept: 'text/html' });
    const a = /<a href="\/gates\?product=[0-9a-f-]{36}">Open the gates view for this product<\/a>/.exec(r.text);
    assert.ok(a, row);
    assert.ok(!/tabindex|aria-hidden|onclick|display:\s*none/.test(a[0]));
    const msgAt = r.text.indexOf(escapeText(SENTENCES[row === 'malformed' ? 'malformed' : row]).slice(0, 30));
    assert.ok(msgAt !== -1 && msgAt < a.index && a.index < r.text.indexOf('Back to journeys'), row);
  }
});

(async () => {
  process.exitCode = 1; // a test that never settles must not leave a silent exit code 0
  let passed = 0; let failed = 0;
  const started = Date.now();
  for (const t of tests) {
    try { await t.fn(); passed++; console.log('  PASS: ' + t.name); } catch (err) { failed++; console.log('  FAIL: ' + t.name + '\n       ' + String((err && err.message) || err).split('\n').slice(0, 4).join('\n       ')); }
  }
  try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch (_) { /* a temporary folder */ }
  console.log('\n' + passed + ' passed, ' + failed + ' failed (' + ((Date.now() - started) / 1000).toFixed(1) + ' s)');
  process.exit(failed ? 1 : 0);
})();
