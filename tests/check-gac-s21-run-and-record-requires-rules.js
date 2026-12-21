'use strict';
// check-gac-s21-run-and-record-requires-rules.js
// gac-s21: runAndRecord refuses to run (its promise rejects) when a checked stage is given no rules object, so a saved row can never
// carry empty rule file columns that look like rows from before rule files existed. Unit tests call runAndRecord directly; integration
// tests drive the real confirm handler, resolver and validator with doubles only at the reader and product-lookup seams and a fake
// database. Plain Node, no framework. Run: node tests/check-gac-s21-run-and-record-requires-rules.js
// (nested runs of the older test files are not made here: the hygiene tests run only the gate list, the fixture rule and the gac-s4 file.)

process.env.NODE_ENV = 'test';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { journeyFixture } = require('./helpers/journey-fixture');

const root = path.resolve(__dirname, '..');
const JOURNEY_PATH = path.join(root, 'src/web-ui/routes/journey.js');
const JOURNEY_STORE_PATH = path.join(root, 'src/web-ui/modules/journey-store.js');
const PRODUCTS_PATH = path.join(root, 'src/web-ui/routes/products.js');
const RESULTS_PATH = path.join(root, 'src/web-ui/modules/gate-check-results.js');
const realValidate = require(path.join(root, 'src/enforcement/cli-outer-loop.js')).validate;
const { loadPlatformFloors } = require(path.join(root, 'src/enforcement/platform-floors.js'));
const { createFakeTestDb } = require(path.join(root, 'src/web-ui/adapters/fake-test-db.js'));
const results = require(RESULTS_PATH);
const tenantRules = require(path.join(root, 'src/web-ui/modules/tenant-rules.js'));
const cache = require(path.join(root, 'src/web-ui/modules/tenant-rules-cache.js'));
const reader = require(path.join(root, 'src/web-ui/adapters/tenant-rules-reader.js'));
const exportData = require(path.join(root, 'src/web-ui/adapters/export-data-source.js'));
const commitWriter = require(path.join(root, 'src/web-ui/adapters/artefact-commit-writer.js'));
const wording = require(path.join(root, 'src/web-ui/modules/rule-file-wording.js'));

// Spies on the module exports, installed BEFORE journey.js is required. Unit tests call `realRun` (the unwrapped function).
const runCalls = [];
const realRun = results.runAndRecord;
results.runAndRecord = async function (args) {
  const rec = { args };
  runCalls.push(rec);
  rec.outcome = await realRun.apply(this, arguments);
  return rec.outcome;
};
const realResolve = tenantRules.resolveTenantRules;

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ── Fixtures ─────────────────────────────────────────────────────────────────
const MESSAGE = 'runAndRecord needs rules for a checked stage: pass the resolved rules object from resolveTenantRules.';
const STAGES = ['discovery', 'benefit-metric', 'definition', 'test-plan', 'definition-of-ready'];
const TOKEN = 'tok-TOKEN-CANARY';
const T1 = { tenantId: 't1', productId: '11111111-1111-4111-8111-111111111111', owner: 'acme', repo: 'rules1' };

const DISCOVERY_PASS = ['# Discovery', '## Problem Statement', 'People cannot see what ran.', '## Who It Affects', 'Leads.', '## Why Now', 'The audit.',
  '## MVP Scope', 'A view.', '## Out of Scope', 'Switching checks to blocking.', '## Approved By', 'Hamish King, Platform Owner', ''].join('\n');
const BENEFIT_PASS = ['# Benefit metrics', '## Tier 1: Product Metrics', '### Metric 1', '| **What we measure** | Matches | ', '| **Baseline** | none |',
  '| **Target** | all |', '| **Measurement method** | audit |', ''].join('\n');
const STORY_PASS = ['# Story', '## Benefit Linkage', 'Metric 1 moves.', '## Architecture Constraints', 'ADR-013 applies.', '## Dependencies', '**Upstream:** gac-s1',
  '## Acceptance Criteria', '**AC1:** Given a, When b, Then c.', '**AC2:** Given a, When b, Then c.', '**AC3:** Given a, When b, Then c.',
  '## Out of Scope', 'Switching checks to blocking.', '## Complexity Rating', '**Rating:** 2', '**Scope stability:** Stable', ''].join('\n');
const PLAN_PASS = '# Test plan\n**Story reference:** artefacts/f/stories/s1.md\n## AC Coverage\nAC1 AC2 AC3\n';
const DOR_PASS = ['# DoR', '**schemaDepends:** []', '**Story reference:** artefacts/f/stories/s1.md', '**Test plan reference:** artefacts/f/test-plans/s1-test-plan.md',
  '**Review artefact:** artefacts/f/review/s1-review-1.md', ''].join('\n');
const PASSING = { discovery: DISCOVERY_PASS, 'benefit-metric': BENEFIT_PASS, definition: STORY_PASS, 'test-plan': PLAN_PASS, 'definition-of-ready': DOR_PASS };
const ruleFile = (modes) => ({ outcome: 'text', text: '{"schemaVersion":1,"modes":' + JSON.stringify(modes) + '}' });
const VALID_FILE = ruleFile({ discovery: 'warn' });

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s21-'));
process.on('exit', () => { try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch (_) { /* ignore */ } });
const writeFile = (rel, content) => {
  const abs = path.join(tmpRoot, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
  return rel;
};
// Files the stages refer to, written once.
writeFile('artefacts/f/stories/s1.md', STORY_PASS);
writeFile('artefacts/f/test-plans/s1-test-plan.md', PLAN_PASS);
writeFile('artefacts/f/review/s1-review-1.md', 'No findings.\n');

const floors = loadPlatformFloors().floors;
function rulesOf(state) {
  return { state, class: null, reason: null, hash: state === 'file' ? 'abc123def456' : 'none', schemaVersion: null, settings: null, floors, rejections: [], notRecognised: [], notices: [], note: null, readAt: null, appliedToVerdict: false };
}
function makeValidate() {
  const fn = function () { fn.calls++; return { exitCode: 0, checks: [{ name: 'a', result: 'pass' }, { name: 'b', result: 'pass' }, { name: 'c', result: 'pass' }, { name: 'd', result: 'pass' }] }; };
  fn.calls = 0;
  return fn;
}
function argsFor(stage, extra) {
  return Object.assign({ stage, absPath: path.join(tmpRoot, 'artefacts/f/x.md'), repoRoot: tmpRoot, validate: makeValidate(), tenantId: 't1', featureSlug: 'feat', actor: 'alice', storyId: 's1' }, extra || {});
}
async function wireFresh() {
  const db = createFakeTestDb();
  await results.wireGateCheckResults(db);
  return db;
}
const rowsOf = () => results.readResults({ tenantId: 't1', featureSlug: 'feat' });
async function assertRefused(promise) {
  await assert.rejects(promise, (err) => {
    assert.strictEqual(err.constructor, Error, 'a plain Error');
    assert.strictEqual(err.message, MESSAGE);
    return true;
  });
}
// A freshly loaded copy of the module (no store wired); the cached copy is put back afterwards.
async function withFreshModule(fn) {
  const saved = require.cache[RESULTS_PATH];
  delete require.cache[RESULTS_PATH];
  try { return await fn(require(RESULTS_PATH)); } finally { require.cache[RESULTS_PATH] = saved; }
}
async function withEnv(value, fn) {
  const was = process.env.NODE_ENV;
  process.env.NODE_ENV = value;
  try { return await fn(); } finally { process.env.NODE_ENV = was; }
}

// ── Unit tests: runAndRecord called directly ─────────────────────────────────
STAGES.forEach((stage, i) => {
  test('T' + (1 + i) + ' AC1 ' + stage + ' with no rules property rejects with the plain error', async () => {
    await wireFresh();
    await assertRefused(realRun(argsFor(stage)));
  });
});

[['undefined', undefined], ['null', null], ['the string file', 'file'], ['the number 42', 42], ['true', true], ['an empty array', []], ['a non-empty array', ['x']]].forEach(([label, value], i) => {
  test('T' + (6 + i) + ' AC2 rules set to ' + label + ' rejects with the same error', async () => {
    await wireFresh();
    await assertRefused(realRun(argsFor('discovery', { rules: value })));
  });
});

test('T49 AC2 (review finding) rules set to a function is not an object and rejects with the same error', async () => {
  await wireFresh();
  await assertRefused(realRun(argsFor('discovery', { rules: () => ({}) })));
});

test('T13 AC3 the validator is never called when rules are missing (all five stages)', async () => {
  await wireFresh();
  const v = makeValidate();
  for (const stage of STAGES) await assert.rejects(realRun(argsFor(stage, { validate: v })));
  assert.strictEqual(v.calls, 0);
});

test('T14 AC4 nothing is saved: the store insert is never called and no row exists', async () => {
  const db = await wireFresh();
  let inserts = 0;
  results.setStore({ insert: async () => { inserts++; }, select: async () => [], latestRuleFileHash: async () => null });
  try {
    for (const stage of STAGES) await assert.rejects(realRun(argsFor(stage)));
    assert.strictEqual(inserts, 0);
  } finally { await results.wireGateCheckResults(db); }
  assert.deepStrictEqual(await rowsOf(), []);
});

test('T15 AC5 fresh module, no store, test mode: rejects and does not resolve ran false (control: with rules it does)', () => withFreshModule(async (fresh) => {
  assert.strictEqual(fresh.isWired(), false);
  assert.strictEqual(process.env.NODE_ENV, 'test');
  await assertRefused(fresh.runAndRecord(argsFor('discovery')));
  const control = await fresh.runAndRecord(argsFor('discovery', { rules: rulesOf('no-product') }));
  assert.deepStrictEqual(control, { ran: false });
}));

test('T16 AC6 fresh module, no store, production: the fixed error and no save-failure log line', () => withFreshModule(async (fresh) => withEnv('production', async () => {
  const logged = [];
  const realError = console.error;
  console.error = (...a) => { logged.push(a.join(' ')); };
  try {
    await assertRefused(fresh.runAndRecord(argsFor('discovery')));
  } finally { console.error = realError; }
  assert.ok(!logged.some((l) => l.indexOf('[gac-s4] saving check results failed') === 0), logged.join('|'));
  assert.ok(!logged.some((l) => /Adapter not wired/.test(l)), logged.join('|'));
})));

test('T17 AC7 the message is fixed text: no marker, no enumerable property', async () => {
  await wireFresh();
  const marks = { absPath: '/MARK-ABS-9f3/x.md', tenantId: 'MARK-TEN-9f3', featureSlug: 'MARK-FEAT-9f3', actor: 'ghp_MARK9f3', storyId: 'MARK-STORY-9f3' };
  let caught = null;
  try { await realRun(argsFor('discovery', marks)); } catch (e) { caught = e; }
  assert.ok(caught, 'it rejected');
  assert.strictEqual(caught.message, MESSAGE);
  Object.keys(marks).forEach((k) => assert.ok(caught.message.indexOf('MARK') === -1 && String(caught.stack).indexOf(marks[k]) === -1, k));
  assert.deepStrictEqual(Object.keys(caught), []);
  assert.strictEqual(JSON.stringify(caught), '{}');
});

['ideate', 'design', 'review', 'not-a-stage'].forEach((stage, i) => {
  test('T' + (18 + i) + ' AC8 unchecked stage ' + stage + ' with no rules resolves ran false, runs nothing, saves nothing', async () => {
    await wireFresh();
    const v = makeValidate();
    assert.deepStrictEqual(await realRun(argsFor(stage, { validate: v })), { ran: false });
    assert.strictEqual(v.calls, 0);
    assert.deepStrictEqual(await rowsOf(), []);
  });
});

['file', 'no-file', 'no-repository', 'no-product', 'not-read-test-mode'].forEach((state, i) => {
  test('T' + (22 + i) + ' AC9 a rules object of state ' + state + ' is recorded', async () => {
    await wireFresh();
    const out = await realRun(argsFor('discovery', { rules: rulesOf(state) }));
    assert.strictEqual(out.ran, true);
    assert.strictEqual(out.recorded, true, out.saveError);
    const rows = await rowsOf();
    assert.strictEqual(rows.length, 4);
    assert.ok(rows.every((r) => r.rule_file_state === state), JSON.stringify(rows.map((r) => r.rule_file_state)));
    assert.ok(rows.every((r) => r.rule_file_hash === (state === 'file' ? 'abc123def456' : 'none')));
  });
});

// ── Integration tests: the real confirm handler ──────────────────────────────
function makePool(tenant, variant) {
  return {
    query: async (sql, params) => {
      const text = String(sql);
      if (/^\s*SELECT repo_provider/i.test(text)) {
        if (params[0] !== tenant.productId || params[1] !== tenant.tenantId) return { rows: [] };
        if (variant === 'norepo') return { rows: [{ repo_provider: 'github', repo_owner: null, repo_name: null }] };
        return { rows: [{ repo_provider: 'github', repo_owner: tenant.owner, repo_name: tenant.repo }] };
      }
      if (/FROM journeys/i.test(text)) return { rows: [{ product_id: tenant.productId, tenant_id: tenant.tenantId }] };
      if (/FROM products/i.test(text)) return { rows: [{ repo_owner: tenant.owner, repo_name: tenant.repo }] };
      return { rows: [] };
    },
  };
}
function freshJourney() {
  delete require.cache[require.resolve(JOURNEY_PATH)];
  delete require.cache[require.resolve(JOURNEY_STORE_PATH)];
  return { journey: require(JOURNEY_PATH), store: require(JOURNEY_STORE_PATH) };
}
function makeRes() {
  const res = { _status: null, _headers: {}, _text: '', writeCalls: 0 };
  res.writeHead = function (status, headers) { res.writeCalls++; res._status = status; Object.assign(res._headers, headers || {}); return res; };
  res.setHeader = (k, v) => { res._headers[k] = v; };
  res.end = function (b) { res._text += b || ''; };
  res.json = function () {};
  return res;
}
async function quietly(fn) {
  const saved = {};
  ['log', 'info', 'warn', 'error', 'debug'].forEach((m) => { saved[m] = console[m]; console[m] = function () {}; });
  try { return await fn(); } finally { Object.keys(saved).forEach((m) => { console[m] = saved[m]; }); }
}

let seq = 0;
// opts: stage, productId (default T1's; null for none), poolVariant, read (value or function), noReader, journeyTenant, handlerOnly (do not read rows).
// Sets everything up for one journey at one stage and returns what a confirm needs.
function setup(opts) {
  const o = opts || {};
  const stage = o.stage || 'discovery';
  cache.resetRulesCache();
  runCalls.length = 0;
  const readerCalls = [];
  const productId = o.productId === undefined ? T1.productId : o.productId;
  exportData.setDbPool(makePool(T1, o.poolVariant));
  commitWriter.setArtefactCommitAdapter(commitWriter.testCommitArtefact);
  if (o.noReader) {
    reader.setReadTenantRulesFile(null);
    reader.setCheckRepositoryReadable(null);
  } else {
    const readDouble = o.read !== undefined ? o.read : { outcome: 'no-file' };
    reader.setReadTenantRulesFile(async (a) => { readerCalls.push(a); return typeof readDouble === 'function' ? readDouble(a) : readDouble; });
    reader.setCheckRepositoryReadable(async () => ({ outcome: 'readable' }));
  }
  const { journey, store } = freshJourney();
  store._clear();
  const j = store.createJourney('feat');
  store.setStoryList(j.journeyId, ['s1']);
  store.setJourneyFields(j.journeyId, { tenantId: o.journeyTenant || T1.tenantId, productId });
  const sid = 'sid-' + (++seq);
  store.setActiveSession(j.journeyId, sid, stage);
  const content = PASSING[stage] || '# Review\nNo findings.\n';
  const rel = writeFile('artefacts/f/' + stage + '-' + seq + '.md', content);
  const session = { skillName: stage, done: true, artefactPath: rel, artefactContent: content, journeyId: j.journeyId, turns: [], systemPrompt: 't', _stageDone: true };
  journey.setJourneyStoreModule(store);
  journey.setRegisterHtmlSession(() => {});
  journey.setLinkSessionToJourney(() => {});
  journey.setRepoRoot(tmpRoot);
  journey.setGetHtmlSession((s) => (s === sid ? session : null));
  journey.setValidate(realValidate);
  journey.setPipelineStateWriter(() => {});
  journey.setWriteTrace(() => {});
  const req = journeyFixture({
    session: { accessToken: TOKEN, login: 'alice', tenantId: T1.tenantId, csrfToken: 'c' },
    headers: o.accept ? { accept: o.accept } : {}, params: { journeyId: j.journeyId }, body: { _csrf: 'c' },
  });
  return { journey, store, journeyId: j.journeyId, req, session, readerCalls, stage, sid };
}
async function confirmWeb(opts) {
  await wireFresh();
  const s = setup(opts);
  const res = makeRes();
  await quietly(() => s.journey.handlePostGateConfirm(s.req, res));
  let body = null; try { body = JSON.parse(res._text); } catch (_) { /* a redirect */ }
  const rows = (await rowsOf()).filter((x) => x.stage === s.stage);
  return Object.assign(s, { res, status: res._status, headers: res._headers, body, rows, calls: runCalls.slice() });
}
function assertRedirectOk(r) {
  assert.strictEqual(r.status, 303, r.res._text);
  assert.ok(typeof r.headers.Location === 'string' && r.headers.Location.length > 0, 'a Location header');
  assert.ok(!/\/gate-notice$/.test(r.headers.Location), 'not the notice page: ' + r.headers.Location);
  assert.ok(!('X-Gate-Check-Notice' in r.headers), 'no notice header');
}

STAGES.forEach((stage, i) => {
  test('T' + (27 + i) + ' AC10 ' + stage + ' in test mode, no reader, no product: object rules, 303, rows not-read-test-mode', async () => {
    const r = await confirmWeb({ stage, noReader: true, productId: null });
    assert.strictEqual(r.calls.length, 1);
    assert.ok(r.calls[0].args.rules && typeof r.calls[0].args.rules === 'object' && !Array.isArray(r.calls[0].args.rules));
    assertRedirectOk(r);
    assert.ok(r.rows.length > 0 && r.rows.every((x) => x.rule_file_state === 'not-read-test-mode'));
  });
});

[
  ['T32', 'no product', { productId: null }, 'no-product'],
  ['T33', 'a product with no repository', { poolVariant: 'norepo' }, 'no-repository'],
  ['T34', 'a readable file', { read: VALID_FILE }, 'file'],
  ['T35', 'a reader answering no file', { read: { outcome: 'no-file' } }, 'no-file'],
].forEach(([id, label, opts, state]) => {
  test(id + ' AC11 ' + label + ': 303 and rows with ' + state, async () => {
    const r = await confirmWeb(opts);
    assertRedirectOk(r);
    assert.ok(r.rows.length > 0 && r.rows.every((x) => x.rule_file_state === state), JSON.stringify(r.rows.map((x) => x.rule_file_state)));
    if (state === 'file') assert.ok(r.rows.every((x) => typeof x.rule_file_hash === 'string' && x.rule_file_hash !== 'none'));
  });
});

function assertRefusedBeforeRun(r, status, error, detail) {
  assert.strictEqual(r.status, status, r.res._text);
  assert.strictEqual(r.body.error, error);
  if (detail) assert.strictEqual(r.body.detail, detail);
  assert.strictEqual(r.calls.length, 0, 'runAndRecord was not called');
  assert.strictEqual(r.rows.length, 0, 'no row saved');
}
test('T36 AC12 an unreadable file (repository-not-visible): 502, rule-file-unreadable, not called, no row', async () => {
  assertRefusedBeforeRun(await confirmWeb({ read: { outcome: 'unreadable', class: 'repository-not-visible' } }), 502, 'rule-file-unreadable', 'repository-not-visible');
});
test('T37 AC12 a malformed file: 422, rule-file-malformed, not called, no row', async () => {
  assertRefusedBeforeRun(await confirmWeb({ read: { outcome: 'text', text: '{not json' } }), 422, 'rule-file-malformed');
});
test('T38 AC12 a product of another organisation: 404, rule-file-unreadable with the tenant-mismatch wording, not called, no row', async () => {
  const r = await confirmWeb({ journeyTenant: 't2' });
  assertRefusedBeforeRun(r, 404, 'rule-file-unreadable', 'tenant-mismatch');
  assert.ok(r.body.message.indexOf(wording.UNREADABLE['tenant-mismatch'].sentence) !== -1, r.body.message);
});

test('T39 AC13 the board Advance relay at discovery in test mode: advanced, the stage, rows saved', async () => {
  await wireFresh();
  const s = setup({ stage: 'discovery', noReader: true, productId: null, accept: 'application/json' });
  delete require.cache[require.resolve(PRODUCTS_PATH)];
  const products = require(PRODUCTS_PATH);
  products.setGetHtmlSessionsBulk((ids) => { const m = {}; (ids || []).forEach((x) => { if (x === s.sid) m[x] = s.session; }); return m; });
  const relayPool = { query: async (sql) => ({ rows: /FROM journeys WHERE journey_id/i.test(sql) ? [{ tenant_id: T1.tenantId }] : [] }) };
  const res = makeRes();
  await quietly(() => products.handlePostBoardAdvance(s.req, res, null, relayPool, { capture() {} }));
  const body = JSON.parse(res._text);
  assert.strictEqual(body.advanced, true, res._text);
  assert.ok(typeof body.stage === 'string' && body.stage.length > 0 && body.stage !== 'discovery', res._text);
  const rows = (await rowsOf()).filter((x) => x.stage === 'discovery');
  assert.ok(rows.length > 0);
  assert.strictEqual(runCalls.length, 1);
});

test('T40 AC14 an unchecked stage (review): 303 to the next stage, no row, no throw, ran false', async () => {
  const r = await confirmWeb({ stage: 'review', noReader: true, productId: null });
  assertRedirectOk(r);
  assert.strictEqual(r.calls.length, 1);
  assert.strictEqual(r.calls[0].args.rules, undefined);
  assert.deepStrictEqual(r.calls[0].outcome, { ran: false });
  assert.strictEqual((await rowsOf()).length, 0);
});

async function confirmWithResolver(stub) {
  tenantRules.resolveTenantRules = stub;
  try {
    await wireFresh();
    const s = setup({ noReader: true, productId: null });
    const res = makeRes();
    let thrown = null;
    try { await quietly(() => s.journey.handlePostGateConfirm(s.req, res)); } catch (e) { thrown = e; }
    return { thrown, res, rows: await rowsOf() };
  } finally { tenantRules.resolveTenantRules = realResolve; }
}
test('T41 AC15 a resolver answering undefined: the handler rejects with the error, no row, nothing written to the response', async () => {
  const r = await confirmWithResolver(async () => undefined);
  assert.ok(r.thrown, 'the handler rejected');
  assert.strictEqual(r.thrown.message, MESSAGE);
  assert.strictEqual(r.rows.length, 0);
  assert.strictEqual(r.res.writeCalls, 0);
  assert.strictEqual(r.res._text, '');
});
test('T42 AC15 control: with the real resolver the same set-up completes with 303', async () => {
  const r = await confirmWithResolver(realResolve);
  assert.strictEqual(r.thrown, null);
  assert.strictEqual(r.res._status, 303);
  assert.ok(r.rows.length > 0);
});

// ── buildRows stays lenient (AC16) ───────────────────────────────────────────
test('T43 AC16 buildRows without rules keeps the product id and nulls the other three columns', () => {
  const rows = results.buildRows({ checks: [{ name: 'a', result: 'pass' }], mode: 'warn', tenantId: 't1', featureSlug: 'f', stage: 'discovery', actor: 'a', productId: 'p1' });
  assert.strictEqual(rows.length, 1);
  assert.strictEqual(rows[0].product_id, 'p1');
  assert.strictEqual(rows[0].rule_file_hash, null);
  assert.strictEqual(rows[0].rule_file_state, null);
  assert.strictEqual(rows[0].applied_settings, null);
});

// ── Hygiene (child processes) ────────────────────────────────────────────────
function child(args) {
  return spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', env: process.env, timeout: 100000 });
}
test('T44 AC18 node scripts/check-gate-list.js exits 0', () => {
  const r = child(['scripts/check-gate-list.js']);
  assert.strictEqual(r.status, 0, String(r.stdout).slice(-400) + String(r.stderr).slice(-400));
});
test('T45 the fixture hygiene rule holds for this file', () => {
  const r = child(['scripts/check-journey-fixture-usage.js', 'tests/check-gac-s21-run-and-record-requires-rules.js']);
  assert.strictEqual(r.status, 0, String(r.stdout).slice(-400) + String(r.stderr).slice(-400));
});
test('T46 AC17 the gac-s4 file passes and its H1 direct call carries rules', () => {
  const text = fs.readFileSync(path.join(root, 'tests/check-gac-s4-web-check-results.js'), 'utf8').replace(/\r\n/g, '\n');
  const at = text.indexOf('const direct = await results().runAndRecord(');
  assert.ok(at !== -1, 'the H1 direct call is still there');
  const call = text.slice(at, text.indexOf('\n', at));
  assert.ok(/\brules:/.test(call), call);
  const r = child(['tests/check-gac-s4-web-check-results.js']);
  assert.strictEqual(r.status, 0, String(r.stdout).slice(-600) + String(r.stderr).slice(-400));
});

// ── The audit property and the lenient empty object ──────────────────────────
test('T47 AC19 with and without rules for every checked stage: no stored row has a null state or null settings', async () => {
  await wireFresh();
  let withRules = 0;
  const v = makeValidate();
  for (const stage of STAGES) {
    const ok = await realRun(argsFor(stage, { validate: v, rules: rulesOf('no-file') }));
    assert.strictEqual(ok.recorded, true, ok.saveError);
    withRules++;
    await assert.rejects(realRun(argsFor(stage, { validate: v })));
  }
  const rows = await rowsOf();
  assert.strictEqual(rows.length, withRules * 4);
  assert.ok(rows.every((r) => r.rule_file_state !== null && r.applied_settings !== null));
});
test('T48 AC20 an empty rules object is accepted: state null, hash none, settings non-null', async () => {
  await wireFresh();
  const out = await realRun(argsFor('discovery', { rules: {} }));
  assert.strictEqual(out.recorded, true, out.saveError);
  const rows = await rowsOf();
  assert.strictEqual(rows.length, 4);
  assert.ok(rows.every((r) => r.rule_file_state === null && r.rule_file_hash === 'none' && typeof r.applied_settings === 'string'));
});

(async () => {
  process.exitCode = 1;
  let passed = 0; let failed = 0;
  for (const t of tests) {
    try { await t.fn(); passed++; console.log('  PASS: ' + t.name); } catch (err) { failed++; console.log('  FAIL: ' + t.name + '\n       ' + String(err && err.message || err).split('\n').slice(0, 4).join('\n       ')); }
  }
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
