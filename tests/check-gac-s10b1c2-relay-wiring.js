'use strict';
process.env.PLATFORM_TENANT_ID = 'test-tenant'; // oiso-s1: journeys here have no owner or tenant, so the user is the operator
// check-gac-s10b1c2-relay-wiring.js
// gac-s10b1c2: the refusal built in gac-s10b1c1 reaches the board and the journey page, the relay needs no database pool of
// its own, and the real rule file reader is wired for each organisation's own repository. Plain Node, no framework.
// Run: node tests/check-gac-s10b1c2-relay-wiring.js
//
// The same file has three other modes:
//   --child-wiring <port>                  the child process of the wiring tests (AC6): wires the real adapter and confirms stages
//   --write-samples <folder>               writes the real refusal pages and board sample pages for a person to open
//   --serve-fake-github <port> <variant>   the loopback fake GitHub server on its own (variant: valid | malformed | invisible)

const MODE = process.argv[2] || '';
if (MODE === '--child-wiring') process.env.NODE_ENV = 'test';
else process.env.NODE_ENV = process.env.NODE_ENV || 'test';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const vm = require('vm');
const { spawnSync, spawn } = require('child_process');
const { journeyFixture } = require('./helpers/journey-fixture');

const root = path.resolve(__dirname, '..');
const SELF = __filename;
const JOURNEY_PATH = path.join(root, 'src/web-ui/routes/journey.js');
const PRODUCTS_PATH = path.join(root, 'src/web-ui/routes/products.js');
const JOURNEY_STORE_PATH = path.join(root, 'src/web-ui/modules/journey-store.js');
const SERVER_PATH = path.join(root, 'src/web-ui/server.js');
const WIRING_PATH = path.join(root, 'src/web-ui/modules/tenant-rules-wiring.js');
const READER_PATH = path.join(root, 'src/web-ui/adapters/tenant-rules-reader.js');
const KANBAN_PATH = path.join(root, 'src/web-ui/views/kanban-view.js');
const CHECK_LIST_PATH = path.join(root, 'governance/check-list.json');

// ── Shared fixtures (parent tests, the child process and the sample writer all use them) ────────────────────
const TOKEN = 'tok-TOKEN-CANARY';
const PRODUCT_ID = '11111111-1111-4111-8111-111111111111';
const TAIL = ' The stage is already recorded as complete and its artefact committed; this refusal stops the move on to the next stage.';
const REFRESH = ' Or press refresh on the gates view for this product.';
const HEAD = 'Rule file governance/tenant-rules.json';
const SENTENCES = {
  'repository-not-visible': 'Your sign-in cannot see this repository, or it is empty. Ask a repository owner to give you access, then confirm again.',
  timeout: 'GitHub did not answer in time. Confirm again in a minute.',
  'not-a-file': 'governance/tenant-rules.json is a folder, a link or a submodule. Replace it with a plain file, then confirm again.',
  'lookup-failed': 'The platform could not look up this product (a database fault). Tell your platform team.',
  malformed: 'Fix the file at governance/tenant-rules.json and commit it; it is read again automatically within 5 minutes (another server can take that long too), then confirm again.',
};
const ROWS = {
  malformed: { status: 422, error: 'rule-file-malformed' },
  'repository-not-visible': { status: 502, error: 'rule-file-unreadable' },
  timeout: { status: 504, error: 'rule-file-unreadable' },
  'not-a-file': { status: 422, error: 'rule-file-unreadable' },
  'lookup-failed': { status: 503, error: 'rule-file-unreadable' },
};
const MALFORMED_TEXT = '{"schemaVersion": 1, "FILE-TEXT-CANARY"';
const VALID_TEXT = '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":4,"givenWhenThenMinimum":4}}';
// gac-s10b2b2: all five rows of this harness are among the eight classes whose refusal ends with the refresh sentence.
const expectedMessage = (row) => (row === 'malformed' ? HEAD + ' is malformed: not valid JSON. ' + SENTENCES.malformed + TAIL + REFRESH : HEAD + ': ' + SENTENCES[row] + TAIL + REFRESH);
const DISCOVERY_PASS = ['# Discovery', '## Problem Statement', 'People cannot see what ran.', '## Who It Affects', 'Leads.', '## Why Now', 'The audit.',
  '## MVP Scope', 'A view.', '## Out of Scope', 'Switching checks to blocking.', '## Approved By', 'Hamish King, Platform Owner', ''].join('\n');

function makeTmpRoot(tag) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), tag));
  fs.mkdirSync(path.join(tmp, 'artefacts/f'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'artefacts/f/discovery.md'), DISCOVERY_PASS, 'utf8');
  return tmp;
}

// The fake GitHub server: exact URLs only, the token checked per organisation, every request logged.
function startFakeGithub(port, config) {
  const log = [];
  const server = http.createServer((req, res) => {
    const token = String(req.headers.authorization || '').replace(/^Bearer /, '');
    log.push({ method: req.method, path: req.url, token });
    const json = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
    const m = /^\/repos\/([^/]+)\/([^/]+)\/contents\/(.*)$/.exec(req.url);
    if (!m) return json(404, { message: 'Not Found' });
    const repoKey = m[1] + '/' + m[2];
    const repo = config.repos[repoKey];
    if (!repo) return json(404, { message: 'Not Found' });
    if (repo.tokens.indexOf(token) === -1) return json(401, { message: 'Bad credentials' });
    if (m[3] === 'governance/tenant-rules.json') {
      if (repo.file === null) return json(404, { message: 'Not Found' });
      return json(200, { type: 'file', content: Buffer.from(repo.file, 'utf8').toString('base64') });
    }
    if (m[3] === '') return json(200, [{ name: 'governance', path: 'governance', type: 'dir', size: 0 }]);
    return json(404, { message: 'Not Found' });
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve({ server, log, port: server.address().port })));
}
const FILE_A = '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":4,"givenWhenThenMinimum":4},"note":"NOTE-A"}';
const FILE_B = '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":6,"givenWhenThenMinimum":5},"note":"NOTE-B"}';
const TWO_TENANT_CONFIG = {
  repos: {
    'org-a/rules-a': { tokens: ['token-A', 'token-A2'], file: FILE_A },
    'org-b/rules-b': { tokens: ['token-B'], file: FILE_B },
  },
};

// A fake database pool: answers the tenant-scoped product query from a table and counts the calls.
function makeProductPool(products) {
  const pool = {
    productQueries: [],
    query: async (sql, params) => {
      const text = String(sql);
      if (/^\s*SELECT repo_provider/i.test(text)) {
        pool.productQueries.push(params);
        const hit = (products || []).find((p) => p.id === params[0] && p.tenantId === params[1]);
        return { rows: hit ? [{ repo_provider: 'github', repo_owner: hit.owner, repo_name: hit.repo }] : [] };
      }
      return { rows: [] };
    },
  };
  return pool;
}

// ═════════════════════════════ child process (AC6) ═════════════════════════════
async function childMain(port) {
  // Before any require: the base URL is read when artefact-fetcher.js first loads, and the real network must be unreachable.
  process.env.GITHUB_API_BASE_URL = 'http://127.0.0.1:' + port;
  const realFetch = globalThis.fetch;
  let blocked = 0;
  globalThis.fetch = function (url, opts) {
    if (new URL(String(url)).hostname !== '127.0.0.1') { blocked++; throw new Error('blocked: a host other than loopback'); }
    return realFetch(url, opts);
  };
  const say = (o) => process.stdout.write('RESULT ' + JSON.stringify(o) + '\n');
  const { createFakeTestDb } = require(path.join(root, 'src/web-ui/adapters/fake-test-db.js'));
  const results = require(path.join(root, 'src/web-ui/modules/gate-check-results.js'));
  const reader = require(READER_PATH);
  const fetcher = require(path.join(root, 'src/web-ui/adapters/artefact-fetcher.js'));
  const exportData = require(path.join(root, 'src/web-ui/adapters/export-data-source.js'));
  const commitWriter = require(path.join(root, 'src/web-ui/adapters/artefact-commit-writer.js'));
  const validate = require(path.join(root, 'src/enforcement/cli-outer-loop.js')).validate;
  const wiring = require(WIRING_PATH);
  const captured = [];
  const realRun = results.runAndRecord;
  results.runAndRecord = async function (args) { captured.push(args); return realRun.apply(this, arguments); };

  // Before wiring, the reader throws; wiring is behaviour, proved by the confirms below.
  try { await reader.readTenantRulesFile({ owner: 'o', repo: 'r', token: 't', deadline: Date.now() + 1500 }); say({ step: 'unwired', threw: false }); }
  catch (e) { say({ step: 'unwired', threw: true, message: e.message }); }
  fetcher.setFetchRepoPath(fetcher.realFetchRepoPath);
  wiring.wireTenantRulesReader();
  say({ step: 'wired', isReaderWired: reader.isReaderWired() });

  const tmpRoot = makeTmpRoot('gac-s10b1c2-child-');
  results.wireGateCheckResults(createFakeTestDb());
  commitWriter.setArtefactCommitAdapter(commitWriter.testCommitArtefact);
  const pool = makeProductPool([
    { id: 'prod-a', tenantId: 'tenant-a', owner: 'org-a', repo: 'rules-a' },
    { id: 'prod-b', tenantId: 'tenant-b', owner: 'org-b', repo: 'rules-b' },
    { id: 'prod-c', tenantId: 'tenant-c', owner: 'org-c', repo: 'rules-c' },
  ]);
  exportData.setDbPool(pool);
  const journeyMod = require(JOURNEY_PATH);
  const store = require(JOURNEY_STORE_PATH);
  journeyMod.setJourneyStoreModule(store);
  journeyMod.setRegisterHtmlSession(() => {}); journeyMod.setLinkSessionToJourney(() => {}); journeyMod.setRepoRoot(tmpRoot);
  journeyMod.setValidate(validate); journeyMod.setPipelineStateWriter(() => {}); journeyMod.setWriteTrace(() => {});
  const sessions = {};
  journeyMod.setGetHtmlSession((s) => sessions[s] || null);

  async function confirm(who, tenantId, productId, token) {
    const j = store.createJourney('feat-' + who);
    store.setStoryList(j.journeyId, ['s1']);
    store.setJourneyFields(j.journeyId, { tenantId, productId });
    const sid = 'sid-' + who;
    store.setActiveSession(j.journeyId, sid, 'discovery');
    sessions[sid] = { skillName: 'discovery', done: true, _stageDone: true, artefactPath: 'artefacts/f/discovery.md', artefactContent: DISCOVERY_PASS, journeyId: j.journeyId, turns: [], systemPrompt: 't' };
    const req = journeyFixture({ session: { accessToken: token, login: who, tenantId, csrfToken: 'c' }, headers: { accept: 'application/json' }, params: { journeyId: j.journeyId }, body: { _csrf: 'c' } });
    const res = { _status: null, _text: '', writeHead(c) { this._status = c; return this; }, setHeader() {}, end(b) { this._text += b || ''; } };
    const before = captured.length;
    const realLog = console.log; console.log = () => {};
    try { await journeyMod.handlePostGateConfirm(req, res, pool); } finally { console.log = realLog; }
    let body = null; try { body = JSON.parse(res._text); } catch (_) { /* a redirect has no body */ }
    const rules = captured.length > before ? captured[captured.length - 1].rules : null;
    say({
      step: 'confirm', who, status: res._status, error: body && body.error, detail: body && body.detail,
      state: rules && rules.state, criteria: rules && rules.settings && rules.settings.acceptanceCriteriaMinimum,
      gwt: rules && rules.settings && rules.settings.givenWhenThenMinimum, note: rules && rules.note, hash: rules && rules.hash,
    });
  }
  await confirm('a1', 'tenant-a', 'prod-a', 'token-A');
  await confirm('b1', 'tenant-b', 'prod-b', 'token-B');
  await confirm('a2', 'tenant-a', 'prod-a', 'token-A2');
  await confirm('c1', 'tenant-c', 'prod-c', 'token-C');
  say({ step: 'done', blocked });
}

// ═════════════════════════════ parent harness ═════════════════════════════
function freshModules() {
  [JOURNEY_PATH, PRODUCTS_PATH, JOURNEY_STORE_PATH].forEach((p) => { delete require.cache[require.resolve(p)]; });
  const journey = require(JOURNEY_PATH);
  const products = require(PRODUCTS_PATH);
  const store = require(JOURNEY_STORE_PATH);
  return { journey, products, store };
}

function loadParentModules() {
  const m = {
    results: require(path.join(root, 'src/web-ui/modules/gate-check-results.js')),
    tenantRules: require(path.join(root, 'src/web-ui/modules/tenant-rules.js')),
    cache: require(path.join(root, 'src/web-ui/modules/tenant-rules-cache.js')),
    reader: require(READER_PATH),
    exportData: require(path.join(root, 'src/web-ui/adapters/export-data-source.js')),
    commitWriter: require(path.join(root, 'src/web-ui/adapters/artefact-commit-writer.js')),
    validate: require(path.join(root, 'src/enforcement/cli-outer-loop.js')).validate,
    createFakeTestDb: require(path.join(root, 'src/web-ui/adapters/fake-test-db.js')).createFakeTestDb,
  };
  // Spies on the module exports BEFORE journey.js is required, so both binding styles see them.
  m.runCalls = [];
  const realRun = m.results.runAndRecord;
  m.results.runAndRecord = async function (args) { m.runCalls.push(args); return realRun.apply(this, arguments); };
  m.realResolve = m.tenantRules.resolveTenantRules;
  return m;
}

// Builds one journey at a checked stage and returns what a test needs. `opts`: row, read, accept, pool ('product' | null),
// databaseUrl (boolean), relayStatusPatch.
async function harness(M, tmpRoot, opts) {
  const o = opts || {};
  M.cache.resetRulesCache();
  M.runCalls.length = 0;
  M.results.wireGateCheckResults(M.createFakeTestDb());
  M.commitWriter.setArtefactCommitAdapter(M.commitWriter.testCommitArtefact);
  const productPool = makeProductPool([{ id: PRODUCT_ID, tenantId: 'tenant-a', owner: 'acme', repo: 'rules' }]);
  const poolWired = o.poolWired === undefined ? true : o.poolWired;
  M.exportData.setDbPool(poolWired ? productPool : null);
  if (o.databaseUrl) process.env.DATABASE_URL = 'postgres://made-up/none'; else delete process.env.DATABASE_URL;
  const readerCalls = []; const listingCalls = [];
  let read = o.read;
  if (read === undefined) read = { outcome: 'text', text: VALID_TEXT };
  if (o.row === 'malformed') read = { outcome: 'text', text: MALFORMED_TEXT };
  if (['repository-not-visible', 'timeout', 'not-a-file'].indexOf(o.row) !== -1) read = { outcome: 'unreadable', class: o.row };
  M.reader.setReadTenantRulesFile(async (a) => { readerCalls.push(a); return typeof read === 'function' ? read(a) : read; });
  M.reader.setCheckRepositoryReadable(async (a) => { listingCalls.push(a); return { outcome: 'readable' }; });

  const { journey, products, store } = freshModules();
  store._clear();
  const j = store.createJourney('feat');
  store.setStoryList(j.journeyId, ['s1']);
  store.setJourneyFields(j.journeyId, { tenantId: 'tenant-a', productId: PRODUCT_ID });
  const sid = 'sid-' + Math.random();
  store.setActiveSession(j.journeyId, sid, 'discovery');
  const session = { skillName: 'discovery', done: true, _stageDone: true, artefactPath: 'artefacts/f/discovery.md', artefactContent: DISCOVERY_PASS, journeyId: j.journeyId, turns: [], systemPrompt: 't' };
  journey.setJourneyStoreModule(store); journey.setRegisterHtmlSession(() => {}); journey.setLinkSessionToJourney(() => {}); journey.setRepoRoot(tmpRoot);
  journey.setGetHtmlSession((s) => (s === sid ? session : null));
  journey.setValidate(M.validate); journey.setPipelineStateWriter(() => {}); journey.setWriteTrace(() => {});
  products.setGetHtmlSessionsBulk((ids) => { const m = {}; (ids || []).forEach((x) => { if (x === sid) m[x] = session; }); return m; });
  const relayPool = { query: async (sql) => ({ rows: /FROM journeys WHERE journey_id/i.test(sql) ? [{ tenant_id: 'tenant-a' }] : [] }) };
  const headers = o.accept === undefined ? { accept: 'application/json' } : (o.accept ? { accept: o.accept } : {});
  const body = { _csrf: 'c' };
  const mkReq = () => journeyFixture({ session: { accessToken: TOKEN, login: 'alice', tenantId: 'tenant-a', csrfToken: 'c' }, headers, params: { journeyId: j.journeyId }, body });
  const mkRes = () => ({ _status: null, _headers: {}, _text: '', writeHead(c, h) { this._status = c; Object.assign(this._headers, h || {}); return this; }, setHeader() {}, end(b) { this._text += b || ''; }, json() {} });

  const logs = [];
  async function quietly(fn) {
    const saved = {}; ['log', 'info', 'warn', 'error', 'debug'].forEach((k) => { saved[k] = console[k]; console[k] = function () { logs.push(Array.prototype.slice.call(arguments).map(String).join(' ')); }; });
    try { return await fn(); } finally { Object.keys(saved).forEach((k) => { console[k] = saved[k]; }); }
  }
  const relay = async () => {
    const req = mkReq(); const res = mkRes();
    await quietly(() => products.handlePostBoardAdvance(req, res, null, relayPool, { capture() {} }));
    let parsed = null; try { parsed = JSON.parse(res._text); } catch (_) { /* none */ }
    return { status: res._status, body: parsed, text: res._text };
  };
  const page = async (withPool) => {
    const req = mkReq(); const res = mkRes();
    await quietly(() => journey.handlePostGateConfirm(req, res, withPool === false ? undefined : productPool));
    let parsed = null; try { parsed = JSON.parse(res._text); } catch (_) { /* a page is not JSON */ }
    return { status: res._status, headers: res._headers, body: parsed, text: res._text };
  };
  return { relay, page, journey, products, store, productPool, readerCalls, listingCalls, logs, journeyId: j.journeyId };
}

// ═════════════════════════════ the board script under vm ═════════════════════════════
function boardScript() {
  const html = require(KANBAN_PATH)._renderKanbanColumns({ columns: [{ stage: 'review', cards: [] }] });
  return html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
}
function boardMessageFn() {
  const script = boardScript();
  const start = script.indexOf('function _kbAdvanceErrorMessage');
  const end = script.indexOf('var _kbColumnOrder');
  assert.ok(start !== -1 && end > start, 'the board script still holds _kbAdvanceErrorMessage');
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(script.slice(start, end), ctx);
  return ctx._kbAdvanceErrorMessage;
}

// ═════════════════════════════ the server.js scan (AC7) ═════════════════════════════
// Returns { calls, ok, header } for the one call: the nearest enclosing `if` header found by brace counting.
function scanWiringCall(text) {
  const lines = text.split(/\r?\n/).filter((l) => !/^\s*\/\//.test(l));
  const src = lines.join('\n');
  const calls = []; const re = /wireTenantRulesReader\(\)/g; let m;
  while ((m = re.exec(src))) calls.push(m.index);
  if (calls.length !== 1) return { calls: calls.length, ok: false, header: null };
  let depth = 0; let i = calls[0];
  for (; i >= 0; i--) {
    const ch = src[i];
    if (ch === '}') depth++;
    else if (ch === '{') { if (depth === 0) break; depth--; }
  }
  if (i < 0) return { calls: 1, ok: false, header: null };
  const before = src.slice(0, i);
  const header = before.slice(before.lastIndexOf('\n') + 1).trim();
  return { calls: 1, ok: /^if \(process\.env\.NODE_ENV !== 'test'\s*(\|\|[^)]*)?\)\s*$/.test(header), header };
}

// ═════════════════════════════ the tests ═════════════════════════════
function runTests() {
  const tests = [];
  const test = (name, fn) => tests.push({ name, fn });
  const tmpRoot = makeTmpRoot('gac-s10b1c2-');
  const M = loadParentModules();
  const stripCr = (s) => s.replace(/\r\n/g, '\n');

  // ── AC4: the board script ───────────────────────────────────────────────
  test('U1 AC4 the board script shows the reason text for all five messages, never "Advance failed."', () => {
    const fn = boardMessageFn();
    Object.keys(ROWS).forEach((row) => {
      const msg = expectedMessage(row);
      assert.strictEqual(fn({ error: ROWS[row].error, reason: msg }), msg, row);
    });
  });
  test('U2 AC4 negative control: a body with no reason shows "Advance failed."', () => {
    assert.strictEqual(boardMessageFn()({ error: 'advance-failed', detail: '{"error":"rule-file-malformed"}' }), 'Advance failed.');
  });

  // ── AC7: the server.js scan ─────────────────────────────────────────────
  test('U3 AC7 server.js calls wireTenantRulesReader() once, under the non-test branch, and requires the module', () => {
    const text = fs.readFileSync(SERVER_PATH, 'utf8');
    const s = scanWiringCall(text);
    assert.strictEqual(s.calls, 1, 'exactly one call');
    assert.ok(s.ok, 'the nearest enclosing if is the non-test branch, found: ' + s.header);
    assert.ok(/require\(['"]\.\/modules\/tenant-rules-wiring['"]\)/.test(text), 'server.js requires the wiring module');
  });
  test('U4 AC7 negative control: the scan fails for a call outside any branch and for a call inside the test branch', () => {
    assert.strictEqual(scanWiringCall("if (process.env.NODE_ENV !== 'test') {\n  wireTenantRulesReader();\n}\n").ok, true);
    assert.strictEqual(scanWiringCall('wireTenantRulesReader();\n').ok, false);
    assert.strictEqual(scanWiringCall("if (process.env.NODE_ENV === 'test') {\n  wireTenantRulesReader();\n}\n").ok, false);
    assert.strictEqual(scanWiringCall("if (process.env.NODE_ENV !== 'test') {\n  wireTenantRulesReader();\n  wireTenantRulesReader();\n}\n").ok, false);
  });

  // ── AC8: the unwired stubs ──────────────────────────────────────────────
  async function unwiredMessage(name) {
    delete require.cache[require.resolve(READER_PATH)];
    const fresh = require(READER_PATH);
    try { await fresh[name]({ owner: 'o', repo: 'r', token: 't', deadline: Date.now() + 1500 }); return null; } catch (e) { return e.message; }
  }
  test('U5 AC8 the unwired file reader throws its stated message', async () => {
    assert.strictEqual(await unwiredMessage('readTenantRulesFile'), 'Adapter not wired: readTenantRulesFile. Call setReadTenantRulesFile() with a real implementation before use.');
  });
  test('U6 AC8 the unwired root listing throws its stated message', async () => {
    assert.strictEqual(await unwiredMessage('checkRepositoryReadable'), 'Adapter not wired: checkRepositoryReadable. Call setCheckRepositoryReadable() with a real implementation before use.');
  });

  // ── AC1, AC2: the relay needs no pool of its own ────────────────────────
  async function relaySuccess(databaseUrl) {
    const h = await harness(M, tmpRoot, { databaseUrl });
    const r = await h.relay();
    assert.strictEqual(r.status, 200, r.text);
    assert.deepStrictEqual(r.body, { advanced: true, stage: 'benefit-metric' });
    assert.strictEqual(h.readerCalls.length, 1, 'the file was really read');
    assert.strictEqual(h.readerCalls[0].owner, 'acme'); assert.strictEqual(h.readerCalls[0].repo, 'rules'); assert.strictEqual(h.readerCalls[0].token, TOKEN);
    assert.strictEqual(M.runCalls.length, 1);
    assert.strictEqual(M.runCalls[0].rules.state, 'file');
    assert.strictEqual(h.productPool.productQueries.length, 1);
    assert.deepStrictEqual(h.productPool.productQueries[0], [PRODUCT_ID, 'tenant-a']);
  }
  test('I1 AC1 the relay with no pool argument reads the file through getDbPool() and the advance succeeds', () => relaySuccess(false));
  test('I2 AC1 the same with DATABASE_URL set', () => relaySuccess(true));
  test('I3 AC2 local mode (no pool, no DATABASE_URL): no-repository, the advance proceeds, nothing throws', async () => {
    const h = await harness(M, tmpRoot, { poolWired: false, databaseUrl: false, read: { outcome: 'unreadable', class: 'fetch-failed' } });
    const r = await h.relay();
    assert.strictEqual(r.status, 200, r.text);
    assert.strictEqual(r.body.advanced, true);
    assert.strictEqual(h.readerCalls.length, 0); assert.strictEqual(h.listingCalls.length, 0);
    assert.strictEqual(M.runCalls[0].rules.state, 'no-repository');
  });

  // ── AC3: the relay hands the board the full message in reason ───────────
  Object.keys(ROWS).forEach((row, i) => {
    test('I' + (i + 4) + ' AC3 ' + row + ': the relay keeps ' + ROWS[row].status + ' and sets reason to the full message', async () => {
      const h = await harness(M, tmpRoot, row === 'lookup-failed' ? { row, poolWired: false, databaseUrl: true } : { row });
      const r = await h.relay();
      assert.strictEqual(r.status, ROWS[row].status, r.text);
      assert.strictEqual(r.body.error, ROWS[row].error);
      assert.strictEqual(r.body.reason, expectedMessage(row));
      assert.strictEqual(r.body.message, expectedMessage(row));
      assert.strictEqual(r.body.refreshUrl, '/gates?product=' + PRODUCT_ID, 'the relay carries refreshUrl');
      assert.strictEqual(M.runCalls.length, 0, 'nothing was run or recorded');
      assert.strictEqual(boardMessageFn()(r.body), expectedMessage(row), 'the board would show the whole sentence');
    });
  });
  test('I9 AC3 a refusal that carries no message is not passed through (no over-broad pass-through)', async () => {
    const h = await harness(M, tmpRoot, {});
    const real = h.journey.handlePostGateConfirm;
    h.journey.handlePostGateConfirm = async (req, res) => { res.writeHead(502, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'rule-file-unreadable' })); };
    try {
      const r = await h.relay();
      assert.strictEqual(r.body.error, 'advance-failed');
      assert.strictEqual(r.body.reason, undefined);
      // Another error value that carries a string message is not passed through either (review finding LOW-1).
      h.journey.handlePostGateConfirm = async (req, res) => { res.writeHead(502, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'artefact-commit-failed', message: 'x' })); };
      const r2 = await h.relay();
      assert.strictEqual(r2.status, 502);
      assert.strictEqual(r2.body.error, 'advance-failed');
      assert.strictEqual(r2.body.reason, undefined);
      assert.strictEqual(r2.body.detail, JSON.stringify({ error: 'artefact-commit-failed', message: 'x' }));
    } finally { h.journey.handlePostGateConfirm = real; }
  });
  test('I10 AC3 the relay branches for other failures are unchanged', async () => {
    const h = await harness(M, tmpRoot, {});
    const real = h.journey.handlePostGateConfirm;
    const answer = (status, body) => { h.journey.handlePostGateConfirm = async (req, res) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); }; };
    try {
      answer(502, { error: 'artefact-commit-failed', detail: 'x' });
      let r = await h.relay();
      assert.strictEqual(r.status, 502);
      assert.strictEqual(r.body.error, 'advance-failed');
      assert.strictEqual(r.body.detail, JSON.stringify({ error: 'artefact-commit-failed', detail: 'x' }));
      assert.strictEqual(r.body.reason, undefined);
      answer(422, { error: 'validation-failed', gateUrl: '/gates?gate=g', gateName: 'Definition of ready, rule gate' });
      r = await h.relay();
      assert.strictEqual(r.status, 422);
      assert.deepStrictEqual(r.body, { error: 'validation-failed', gateUrl: '/gates?gate=g', gateName: 'Definition of ready, rule gate' });
      answer(404, { error: 'whatever' });
      r = await h.relay();
      assert.deepStrictEqual(r.body, { error: 'not found' });
    } finally { h.journey.handlePostGateConfirm = real; }
    const missing = await (async () => {
      const res = { _status: null, _text: '', writeHead(c) { this._status = c; }, end(b) { this._text += b || ''; } };
      const req = { session: { tenantId: 'tenant-a' }, params: { journeyId: 'no-such-journey' }, body: {} };
      await h.products.handlePostBoardAdvance(req, res, null, { query: async () => ({ rows: [{ tenant_id: 'tenant-a' }] }) }, { capture() {} });
      return { status: res._status, body: JSON.parse(res._text) };
    })();
    assert.strictEqual(missing.status, 404);
    assert.deepStrictEqual(missing.body, { error: 'not found' });
  });

  // ── AC5: the journey page ───────────────────────────────────────────────
  const HTML_ACCEPT = 'text/html,application/xhtml+xml';
  function assertTitledPage(r, status, row) {
    assert.strictEqual(r.status, status, r.text.slice(0, 200));
    assert.ok(/^text\/html/.test(String(r.headers['Content-Type'] || r.headers['content-type'])), 'html content type');
    assert.strictEqual(r.body, null, 'not JSON');
    assert.ok(/<title>[^<]+<\/title>/.test(r.text), 'a non-empty title');
    assert.ok(/<h1[^>]*>[^<]+<\/h1>/.test(r.text), 'a heading');
    const escaped = expectedMessage(row).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    const decoded = r.text.replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    assert.ok(decoded.indexOf(expectedMessage(row)) !== -1, 'the full message is on the page');
    assert.ok(escaped.length > 0);
    assert.ok(/<a href="\/[^"]*"[^>]*>[^<]*Back[^<]*<\/a>/.test(r.text), 'a back link');
  }
  test('I11 AC5 the journey form gets a titled page for a malformed file (422)', async () => {
    const h = await harness(M, tmpRoot, { row: 'malformed', accept: HTML_ACCEPT });
    assertTitledPage(await h.page(), 422, 'malformed');
  });
  test('I12 AC5 the same for an unreadable repository (502)', async () => {
    const h = await harness(M, tmpRoot, { row: 'repository-not-visible', accept: HTML_ACCEPT });
    assertTitledPage(await h.page(), 502, 'repository-not-visible');
  });
  test('I13 AC5 the message is escaped on the page (defence in depth)', async () => {
    const h = await harness(M, tmpRoot, { accept: HTML_ACCEPT });
    const tr = M.tenantRules;
    const saved = tr.resolveTenantRules;
    tr.resolveTenantRules = async () => ({ state: 'malformed', reason: '<img src=x onerror=alert(1)>', class: null, hash: 'none', settings: null });
    try {
      const r = await h.page();
      assert.strictEqual(r.status, 422);
      assert.ok(r.text.indexOf('&lt;img') !== -1, 'escaped');
      assert.ok(r.text.indexOf('<img src=x') === -1, 'no raw markup from the message');
    } finally { tr.resolveTenantRules = saved; }
  });
  test('I14 AC5 a scripted caller still gets JSON, and a page request with no pool argument works', async () => {
    let h = await harness(M, tmpRoot, { row: 'malformed', accept: '' });
    let r = await h.page();
    assert.strictEqual(r.status, 422);
    assert.ok(r.body && r.body.error === 'rule-file-malformed' && r.body.message && r.body.detail, 'no Accept header: JSON');
    h = await harness(M, tmpRoot, { row: 'malformed', accept: 'application/json' });
    r = await h.page();
    assert.ok(r.body && r.body.error === 'rule-file-malformed', 'application/json: JSON');
    h = await harness(M, tmpRoot, { row: 'malformed', accept: HTML_ACCEPT });
    r = await h.page(false);
    assertTitledPage(r, 422, 'malformed');
  });

  // ── AC6: the child process ──────────────────────────────────────────────
  let childRun = null;
  async function runChild() {
    if (childRun) return childRun;
    childRun = (async () => {
      const fake = await startFakeGithub(0, TWO_TENANT_CONFIG);
      try {
        const child = spawn(process.execPath, [SELF, '--child-wiring', String(fake.port)], { cwd: root, env: Object.assign({}, process.env, { NODE_ENV: 'test' }) });
        let out = ''; let err = '';
        child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { err += d; });
        const code = await new Promise((resolve) => {
          const timer = setTimeout(() => { try { child.kill(); } catch (_) { /* gone */ } resolve('timeout'); }, 15000);
          child.on('close', (c) => { clearTimeout(timer); resolve(c); });
        });
        const lines = out.split(/\r?\n/).filter((l) => l.indexOf('RESULT ') === 0).map((l) => JSON.parse(l.slice(7)));
        return { code, lines, err, log: fake.log };
      } finally { fake.server.close(); }
    })();
    return childRun;
  }
  const stepOf = (c, who) => c.lines.find((l) => l.step === 'confirm' && l.who === who);
  test('I15 AC6 two tenants each get their own, different effective settings through the real adapter', async () => {
    const c = await runChild();
    assert.strictEqual(c.code, 0, 'child exit ' + c.code + ' ' + c.err.slice(0, 400));
    assert.strictEqual(c.lines.find((l) => l.step === 'unwired').threw, true);
    assert.ok(/^Adapter not wired: readTenantRulesFile/.test(c.lines.find((l) => l.step === 'unwired').message));
    assert.strictEqual(c.lines.find((l) => l.step === 'wired').isReaderWired, true);
    const a = stepOf(c, 'a1'); const b = stepOf(c, 'b1');
    assert.strictEqual(a.state, 'file'); assert.strictEqual(b.state, 'file');
    assert.strictEqual(a.criteria, 4); assert.strictEqual(a.gwt, 4); assert.strictEqual(a.note, 'NOTE-A');
    assert.strictEqual(b.criteria, 6); assert.strictEqual(b.gwt, 5); assert.strictEqual(b.note, 'NOTE-B');
    assert.notStrictEqual(a.hash, b.hash);
  });
  test('I16 AC6 each tenant\'s own token and URL: the file request carries only its own organisation\'s token', async () => {
    const c = await runChild();
    const fileReqs = c.log.filter((r) => /\/contents\/governance\/tenant-rules\.json$/.test(r.path));
    const forRepo = (repo) => fileReqs.filter((r) => r.path.indexOf('/repos/' + repo + '/') === 0);
    assert.deepStrictEqual(forRepo('org-a/rules-a').map((r) => r.token), ['token-A']);
    assert.deepStrictEqual(forRepo('org-b/rules-b').map((r) => r.token), ['token-B']);
    assert.deepStrictEqual(forRepo('org-c/rules-c').map((r) => r.token), ['token-C']);
  });
  test('I17 AC6 a second person of the same tenant is checked through the real root listing, once, with their own token', async () => {
    const c = await runChild();
    const listing = c.log.filter((r) => r.path === '/repos/org-a/rules-a/contents/');
    assert.strictEqual(listing.length, 1, JSON.stringify(c.log));
    assert.strictEqual(listing[0].token, 'token-A2');
    const a2 = stepOf(c, 'a2');
    assert.strictEqual(a2.state, 'file'); assert.strictEqual(a2.criteria, 4);
  });
  test('I18 AC6 an invisible repository is refused through the real adapter (502, repository-not-visible)', async () => {
    const c = await runChild();
    const r = stepOf(c, 'c1');
    assert.strictEqual(r.status, 502); assert.strictEqual(r.error, 'rule-file-unreadable'); assert.strictEqual(r.detail, 'repository-not-visible');
  });
  test('I19 AC6 the real network is never reached and the fake server saw only the expected paths', async () => {
    const c = await runChild();
    assert.strictEqual(c.lines.find((l) => l.step === 'done').blocked, 0);
    const allowed = [/^\/repos\/org-[abc]\/rules-[abc]\/contents\/governance\/tenant-rules\.json$/, /^\/repos\/org-[abc]\/rules-[abc]\/contents\/$/];
    c.log.forEach((r) => assert.ok(allowed.some((re) => re.test(r.path)), 'unexpected path ' + r.path));
  });

  // ── AC9: the check list ─────────────────────────────────────────────────
  function listedEntries(file) {
    const found = [];
    (function walk(node) {
      if (Array.isArray(node)) node.forEach(walk);
      else if (node && typeof node === 'object') {
        if (node.file === file && typeof node.line === 'number' && typeof node.text === 'string') found.push(node);
        Object.keys(node).forEach((k) => walk(node[k]));
      }
    })(JSON.parse(fs.readFileSync(CHECK_LIST_PATH, 'utf8')));
    return found;
  }
  const FILES = ['src/web-ui/routes/products.js', 'src/web-ui/routes/journey.js'];
  const mismatches = (file, transform) => {
    const lines = stripCr(transform(fs.readFileSync(path.join(root, file), 'utf8'))).split('\n');
    return listedEntries(file).filter((e) => (lines[e.line - 1] || '').indexOf(e.text) === -1);
  };
  test('I20 AC9 node scripts/check-gate-list.js exits 0', () => {
    const r = spawnSync(process.execPath, ['scripts/check-gate-list.js'], { cwd: root, encoding: 'utf8' });
    assert.strictEqual(r.status, 0, (r.stdout || '') + (r.stderr || ''));
  });
  test('I21 AC9 every check list entry citing products.js or journey.js quotes its line', () => {
    FILES.forEach((f) => assert.deepStrictEqual(mismatches(f, (t) => t).map((e) => e.line), [], f));
    assert.ok(listedEntries('src/web-ui/routes/journey.js').length > 0, 'journey.js entries exist');
  });
  test('I22 AC9 negative control: one blank line at the top of journey.js makes at least one entry fail', () => {
    assert.ok(mismatches('src/web-ui/routes/journey.js', (t) => '\n' + t).length > 0);
    // products.js has no entries today; when it has some, the same control applies to it.
    if (listedEntries('src/web-ui/routes/products.js').length > 0) assert.ok(mismatches('src/web-ui/routes/products.js', (t) => '\n' + t).length > 0);
  });
  ['tests/check-gac-s4-web-check-results.js', 'tests/check-gac-s1-check-list.js'].forEach((file, i) => {
    test('I' + (23 + i) + ' AC9 node ' + file + ' exits 0', () => {
      const r = spawnSync(process.execPath, [file], { cwd: root, encoding: 'utf8', timeout: 120000 });
      assert.strictEqual(r.status, 0, (r.stdout || '').slice(-1500) + (r.stderr || '').slice(-500));
    });
  });
  test('I25 hygiene: this file does not hand-roll a request', () => {
    const r = spawnSync(process.execPath, ['scripts/check-journey-fixture-usage.js', 'tests/check-gac-s10b1c2-relay-wiring.js'], { cwd: root, encoding: 'utf8' });
    assert.strictEqual(r.status, 0, (r.stdout || '') + (r.stderr || ''));
  });

  // ── NFR ─────────────────────────────────────────────────────────────────
  test('N1 the relay and the page never expose a token and escape what they show', async () => {
    for (const row of Object.keys(ROWS)) {
      const h = await harness(M, tmpRoot, row === 'lookup-failed' ? { row, poolWired: false, databaseUrl: true } : { row });
      const r = await h.relay();
      assert.ok(r.text.indexOf('TOKEN-CANARY') === -1 && r.text.indexOf('FILE-TEXT-CANARY') === -1, 'relay ' + row);
      h.logs.forEach((l) => assert.ok(l.indexOf('TOKEN-CANARY') === -1, 'log ' + l));
    }
    for (const row of ['malformed', 'repository-not-visible']) {
      const h = await harness(M, tmpRoot, { row, accept: HTML_ACCEPT });
      const r = await h.page();
      assert.ok(r.text.indexOf('TOKEN-CANARY') === -1 && r.text.indexOf('FILE-TEXT-CANARY') === -1, 'page ' + row);
    }
  });
  test('N2 the refusal page is a titled page with a back link, in reading order', async () => {
    const h = await harness(M, tmpRoot, { row: 'malformed', accept: HTML_ACCEPT });
    const r = await h.page();
    const t = r.text;
    const pos = [t.indexOf('<title>'), t.indexOf('<h1'), t.indexOf('Rule file governance/tenant-rules.json is malformed'), t.lastIndexOf('Back')];
    pos.forEach((p) => assert.ok(p !== -1));
    for (let i = 1; i < pos.length; i++) assert.ok(pos[i] > pos[i - 1], 'reading order ' + pos.join(','));
  });

  return (async () => {
    let failed = 0;
    for (const t of tests) {
      try { await t.fn(); console.log('PASS: ' + t.name); }
      catch (e) { failed++; console.log('FAIL: ' + t.name + '\n  ' + String((e && e.stack) || e).split('\n').slice(0, 6).join('\n  ')); }
    }
    console.log('\n' + (tests.length - failed) + ' passed, ' + failed + ' failed, ' + tests.length + ' total');
    process.exit(failed ? 1 : 0);
  })();
}

// ═════════════════════════════ manual aids (not tests) ═════════════════════════════
async function writeSamples(folder) {
  const out = path.resolve(process.cwd(), folder);
  fs.mkdirSync(out, { recursive: true });
  const tmpRoot = makeTmpRoot('gac-s10b1c2-samples-');
  const M = loadParentModules();
  const realLog = console.log; console.log = () => {};
  const script = boardScript();
  const kinds = { malformed: 'malformed', unreadable: 'repository-not-visible', timeout: 'timeout', folder: 'not-a-file', lookup: 'lookup-failed' };
  const written = [];
  try {
    for (const kind of Object.keys(kinds)) {
      const row = kinds[kind];
      const relayH = await harness(M, tmpRoot, row === 'lookup-failed' ? { row, poolWired: false, databaseUrl: true } : { row });
      const relayOut = await relayH.relay();
      const stub = 'var _sample = ' + JSON.stringify({ status: relayOut.status, body: relayOut.body }) + ';\n' +
        'fetch = function () { return Promise.resolve({ ok: false, status: _sample.status, json: function () { return Promise.resolve(_sample.body); } }); };\n';
      const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Board sample: ' + kind + '</title></head><body>' +
        '<h1>Board sample: ' + kind + '</h1><p>The real board script, with the network replaced by what the real relay answered. Click Advance.</p>' +
        '<div class="kb-board"><button class="kb-advance-btn" data-journey-id="sample" onclick="kbAdvanceCard(this, event)">Advance</button></div>' +
        '<script>var document_ready = true;</script><script>' + stub + script + '</script></body></html>';
      fs.writeFileSync(path.join(out, 'board-refusal-' + kind + '.html'), html, 'utf8');
      written.push('board-refusal-' + kind + '.html');
    }
    for (const kind of ['malformed', 'unreadable']) {
      const h = await harness(M, tmpRoot, { row: kinds[kind], accept: 'text/html' });
      const r = await h.page(false);
      fs.writeFileSync(path.join(out, 'journey-refusal-' + kind + '.html'), r.text, 'utf8');
      written.push('journey-refusal-' + kind + '.html');
    }
    fs.copyFileSync(path.join(out, 'board-refusal-malformed.html'), path.join(out, 'board-refusal.html'));
    written.push('board-refusal.html');
  } finally { console.log = realLog; }
  console.log('Wrote ' + written.length + ' files to ' + out + ':\n  ' + written.join('\n  '));
}

async function serveFake(port, variant) {
  const text = variant === 'malformed' ? MALFORMED_TEXT : VALID_TEXT;
  const config = { repos: new Proxy({}, { get: (_t, key) => (variant === 'invisible' || typeof key !== 'string' ? undefined : { tokens: { has: () => true, indexOf: () => 0 }, file: text }) }) };
  const fake = await startFakeGithub(Number(port) || 0, config);
  console.log('Fake GitHub (' + (variant || 'valid') + ') listening on http://127.0.0.1:' + fake.port + ' (any token accepted; Ctrl+C to stop)');
}

if (MODE === '--child-wiring') {
  childMain(process.argv[3]).then(() => process.exit(0), (e) => { process.stderr.write(String((e && e.stack) || e) + '\n'); process.exit(1); });
} else if (MODE === '--write-samples') {
  writeSamples(process.argv[3] || 'samples').then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
} else if (MODE === '--serve-fake-github') {
  serveFake(process.argv[3], process.argv[4]);
} else {
  runTests();
}
