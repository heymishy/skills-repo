'use strict';
process.env.PLATFORM_TENANT_ID = 'test-tenant'; // oiso-s1: journeys here have no owner or tenant, so the user is the operator
// check-gac-s10c2-web-modes.js
// gac-s10c2: an organisation's stricter stage modes apply on the web. The effective mode (the stricter of the platform's and the
// organisation's, worked out in gac-s10a1) reaches runAndRecord through `rules.settings.modes[stage]`; the 422 body, the recorded rows
// and the board all use that one value. Drives the real handlers, resolver, loader and validator, with doubles only at the reader
// seams and a fake database. Plain Node, no framework. Run: node tests/check-gac-s10c2-web-modes.js

process.env.NODE_ENV = process.env.NODE_ENV || 'test';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');
const { journeyFixture, journeyFixtureRes } = require('./helpers/journey-fixture');

const root = path.resolve(__dirname, '..');
const JOURNEY_PATH = path.join(root, 'src/web-ui/routes/journey.js');
const JOURNEY_STORE_PATH = path.join(root, 'src/web-ui/modules/journey-store.js');
const PRODUCTS_PATH = path.join(root, 'src/web-ui/routes/products.js');
const KANBAN_PATH = path.join(root, 'src/web-ui/views/kanban-view.js');
const MODES_FILE = path.join(root, 'governance', 'check-modes.json');
const realValidate = require(path.join(root, 'src/enforcement/cli-outer-loop.js')).validate;
const platformFloors = require(path.join(root, 'src/enforcement/platform-floors.js'));
const { interpretTenantRules } = require(path.join(root, 'src/enforcement/tenant-rules.js'));
const { gateAdvance } = require(path.join(root, 'src/enforcement/cli-gate-advance.js'));
const { createFakeTestDb } = require(path.join(root, 'src/web-ui/adapters/fake-test-db.js'));
const results = require(path.join(root, 'src/web-ui/modules/gate-check-results.js'));
const tenantRules = require(path.join(root, 'src/web-ui/modules/tenant-rules.js'));
const cache = require(path.join(root, 'src/web-ui/modules/tenant-rules-cache.js'));
const reader = require(path.join(root, 'src/web-ui/adapters/tenant-rules-reader.js'));
const exportData = require(path.join(root, 'src/web-ui/adapters/export-data-source.js'));
const commitWriter = require(path.join(root, 'src/web-ui/adapters/artefact-commit-writer.js'));

// Spies on the module exports, installed BEFORE journey.js is required.
const runCalls = [];
const resolveCalls = [];
const realRun = results.runAndRecord;
let runStub = null;
results.runAndRecord = async function (args) {
  const rec = { args };
  runCalls.push(rec);
  rec.outcome = runStub ? await runStub.apply(this, arguments) : await realRun.apply(this, arguments);
  return rec.outcome;
};
const realResolve = tenantRules.resolveTenantRules;
tenantRules.resolveTenantRules = async function (args) {
  const out = await realResolve.apply(this, arguments);
  resolveCalls.push({ args, out });
  return out;
};

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ── Fixtures ─────────────────────────────────────────────────────────────────
const SENTENCE = 'The stage is already recorded as complete; this refusal stops the move on to the next stage.';
const SHIPPED = JSON.parse(fs.readFileSync(MODES_FILE, 'utf8')).stages;
const STAGES = ['discovery', 'benefit-metric', 'definition', 'test-plan', 'definition-of-ready'];
const READ_NONE = { outcome: 'no-file' };
const ruleFile = (modes) => ({ outcome: 'text', text: '{"schemaVersion":1,"modes":' + JSON.stringify(modes) + '}' });
const DISCOVERY_BLOCK = ruleFile({ discovery: 'block' });
const DOR_WARN = ruleFile({ 'definition-of-ready': 'warn' });
const DISCOVERY_WARN = ruleFile({ discovery: 'warn' });

const DISCOVERY_PASS = ['# Discovery', '## Problem Statement', 'People cannot see what ran.', '## Who It Affects', 'Leads.', '## Why Now', 'The audit.',
  '## MVP Scope', 'A view.', '## Out of Scope', 'Switching checks to blocking.', '## Approved By', 'Hamish King, Platform Owner', ''].join('\n');
const DISCOVERY_FAIL = DISCOVERY_PASS.replace('The audit.', '');
const BENEFIT_PASS = ['# Benefit metrics', '## Tier 1: Product Metrics', '### Metric 1', '| **What we measure** | Matches | ', '| **Baseline** | none |',
  '| **Target** | all |', '| **Measurement method** | audit |', ''].join('\n');
const BENEFIT_FAIL = '# Benefit metrics\n## Tier 2: Meta\nnothing\n';
const PLAN_PASS = '# Test plan\n**Story reference:** artefacts/f/stories/s1.md\n## AC Coverage\nAC1 AC2 AC3\n';
const PLAN_FAIL = '# Test plan\n**Story reference:** artefacts/f/stories/s1.md\nAC1 AC2\n';
const DOR_HEADER = ['# DoR', '**schemaDepends:** []', '**Story reference:** artefacts/f/stories/s1.md', '**Test plan reference:** artefacts/f/test-plans/s1-test-plan.md',
  '**Review artefact:** artefacts/f/review/s1-review-1.md', ''].join('\n');
function makeStory(blankScope) {
  const lines = ['# Story', '## Benefit Linkage', 'Metric 1 moves.', '## Architecture Constraints', 'ADR-013 applies.', '## Dependencies', '**Upstream:** gac-s1', '## Acceptance Criteria'];
  for (let i = 1; i <= 3; i++) lines.push('**AC' + i + ':** Given a, When b, Then c.');
  lines.push('## Out of Scope', blankScope ? '' : 'Switching checks to blocking.', '## Complexity Rating', '**Rating:** 2', '**Scope stability:** Stable', '');
  return lines.join('\n');
}
const STORY_PASS = makeStory(false);
const STORY_BAD_SCOPE = makeStory(true);
const FAILING = {
  discovery: { artefact: DISCOVERY_FAIL }, 'benefit-metric': { artefact: BENEFIT_FAIL }, definition: { artefact: STORY_BAD_SCOPE },
  'test-plan': { artefact: PLAN_FAIL, story: STORY_PASS }, 'definition-of-ready': { artefact: DOR_HEADER, story: STORY_BAD_SCOPE },
};
const PASSING = { discovery: { artefact: DISCOVERY_PASS } };

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s10c2-'));
const tmpDirs = [tmpRoot];
process.on('exit', () => { tmpDirs.forEach((d) => { try { fs.rmSync(d, { recursive: true, force: true }); } catch (_) { /* ignore */ } }); });
const writeFile = (rel, content) => {
  const abs = path.join(tmpRoot, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
  return rel;
};
const mkTmp = (prefix) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s10c2-' + prefix + '-')); tmpDirs.push(d); return d; };
let modesSeq = 0;
function writeModesFile(stages) {
  const f = path.join(mkTmp('modes'), 'check-modes-' + (++modesSeq) + '.json');
  fs.writeFileSync(f, JSON.stringify({ version: 1, stages }), 'utf8');
  return f;
}
const MISSING_MODES = path.join(os.tmpdir(), 'gac-s10c2-no-such-modes-file.json');
const INVALID_ON = (stage) => Object.assign({}, SHIPPED, { [stage]: 'maybe' });

const TOKEN = 'tok-TOKEN-CANARY';
const T1 = { tenantId: 't1', productId: '11111111-1111-4111-8111-111111111111', owner: 'acme', repo: 'rules1' };
const T2 = { tenantId: 't2', productId: '22222222-2222-4222-8222-222222222222', owner: 'globex', repo: 'rules2' };

function makePool(tenant) {
  const pool = {
    productQueries: [],
    query: async (sql, params) => {
      const text = String(sql);
      if (/^\s*SELECT repo_provider/i.test(text)) {
        pool.productQueries.push(params);
        if (params[0] !== tenant.productId || params[1] !== tenant.tenantId) return { rows: [] };
        return { rows: [{ repo_provider: 'github', repo_owner: tenant.owner, repo_name: tenant.repo }] };
      }
      if (/FROM journeys/i.test(text)) return { rows: [{ product_id: tenant.productId, tenant_id: tenant.tenantId }] };
      if (/FROM products/i.test(text)) return { rows: [{ repo_owner: tenant.owner, repo_name: tenant.repo }] };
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
async function quietly(fn) {
  const saved = {};
  ['log', 'info', 'warn', 'error', 'debug'].forEach((m) => { saved[m] = console[m]; console[m] = function () {}; });
  try { return await fn(); } finally { Object.keys(saved).forEach((m) => { console[m] = saved[m]; }); }
}

let seq = 0;
// opts: stage, pass, read (value or function(args)), modes (stage object | 'missing') or modesFile (a path), tenant, accept, stageDone,
// keepCache, readerLog (shared array), count (an object: counts reads of the modes file during the confirm), validate.
async function confirmWeb(opts) {
  const o = opts || {};
  const stage = o.stage || 'discovery';
  const tenant = o.tenant || T1;
  if (!o.keepCache) cache.resetRulesCache();
  runCalls.length = 0; resolveCalls.length = 0;
  results.wireGateCheckResults(createFakeTestDb());
  const pool = makePool(tenant);
  exportData.setDbPool(pool);
  commitWriter.setArtefactCommitAdapter(commitWriter.testCommitArtefact);
  const readDouble = o.read !== undefined ? o.read : READ_NONE;
  const readerCalls = o.readerLog || [];
  reader.setReadTenantRulesFile(async (a) => { readerCalls.push(a); return typeof readDouble === 'function' ? readDouble(a) : readDouble; });
  reader.setCheckRepositoryReadable(async () => ({ outcome: 'readable' }));
  const modesPath = o.modesFile || (o.modes === 'missing' ? MISSING_MODES : (o.modes ? writeModesFile(o.modes) : null));
  if (modesPath) platformFloors.setModesPath(modesPath);
  try {
    const { journey, store } = freshJourney();
    store._clear();
    const j = store.createJourney('feat');
    store.setStoryList(j.journeyId, ['s1']);
    store.setJourneyFields(j.journeyId, { tenantId: tenant.tenantId, productId: tenant.productId });
    const sid = 'sid-' + (++seq);
    store.setActiveSession(j.journeyId, sid, stage);
    const spec = Object.assign({}, (o.pass ? PASSING : FAILING)[stage] || FAILING[stage]);
    const story = spec.story !== undefined ? spec.story : STORY_PASS;
    writeFile('artefacts/f/stories/s1.md', story);
    writeFile('artefacts/f/test-plans/s1-test-plan.md', '# Test plan\n**Story reference:** artefacts/f/stories/s1.md\n## AC Coverage\nAC1 AC2 AC3\n');
    writeFile('artefacts/f/review/s1-review-1.md', 'No findings.\n');
    const rel = writeFile('artefacts/f/' + stage + '-' + seq + '.md', spec.artefact);
    const writer = { calls: 0 };
    const session = { skillName: stage, done: true, artefactPath: rel, artefactContent: spec.artefact, journeyId: j.journeyId, turns: [], systemPrompt: 't', _stageDone: o.stageDone !== false };
    journey.setJourneyStoreModule(store);
    journey.setRegisterHtmlSession(() => {});
    journey.setLinkSessionToJourney(() => {});
    journey.setRepoRoot(tmpRoot);
    journey.setGetHtmlSession((s) => (s === sid ? session : null));
    journey.setValidate(o.validate || realValidate);
    journey.setPipelineStateWriter(() => { writer.calls++; });
    journey.setWriteTrace(() => {});
    const req = journeyFixture({
      session: { accessToken: TOKEN, login: 'alice', tenantId: tenant.tenantId, csrfToken: 'c' },
      headers: o.accept ? { accept: o.accept } : {}, params: { journeyId: j.journeyId }, body: { _csrf: 'c' },
    });
    const res = makeRes();
    let realRead = null;
    if (o.count) {
      realRead = fs.readFileSync;
      o.count.reads = 0;
      fs.readFileSync = function (p) { if (typeof p === 'string' && path.resolve(p) === path.resolve(MODES_FILE)) o.count.reads++; return realRead.apply(this, arguments); };
    }
    try { await quietly(() => journey.handlePostGateConfirm(req, res)); } finally { if (realRead) fs.readFileSync = realRead; }
    let body = null; try { body = JSON.parse(res._text); } catch (_) { /* a redirect or a page */ }
    let page = null;
    if (res._status === 303 && /\/gate-notice$/.test(res._headers.Location || '')) {
      page = makeRes();
      await quietly(() => journey.handleGetGateNotice(req, page));
    }
    const rows = await results.readResults({ tenantId: tenant.tenantId, featureSlug: 'feat' });
    const stageRows = rows.filter((x) => x.stage === stage);
    return {
      status: res._status, headers: res._headers, text: res._text, body, page: page ? page._text : null, rows: stageRows,
      failRows: stageRows.filter((x) => x.result === 'fail'), journey, store, journeyId: j.journeyId, session, req, writer, pool, readerCalls,
      resolved: resolveCalls.length ? resolveCalls[resolveCalls.length - 1].out : null, runOutcome: runCalls.length ? runCalls[runCalls.length - 1].outcome : null,
    };
  } finally {
    if (modesPath) platformFloors.setModesPath(null);
  }
}
const modesOf = (r) => Array.from(new Set(r.rows.map((x) => x.mode)));
const decode = (s) => String(s).replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// ── AC1, AC2, AC13: an organisation's block ──────────────────────────────────
test('T1 AC1 organisation block, failing discovery: 422 validation-failed with mode block', async () => {
  const r = await confirmWeb({ read: DISCOVERY_BLOCK });
  assert.strictEqual(r.resolved.state, 'file');
  assert.strictEqual(r.resolved.settings.modes.discovery, 'block');
  assert.strictEqual(r.status, 422, r.text);
  assert.strictEqual(r.body.error, 'validation-failed');
  assert.strictEqual(r.body.mode, 'block');
});

test('T2 AC2 the stage is recorded complete and the rows exist', async () => {
  const r = await confirmWeb({ read: DISCOVERY_BLOCK, stageDone: false });
  assert.strictEqual(r.status, 422, r.text);
  const j = r.store.getJourney(r.journeyId);
  assert.ok((j.completedStages || []).some((s) => (s.skillName || s.stage || s) === 'discovery' || JSON.stringify(s).indexOf('discovery') !== -1), JSON.stringify(j.completedStages));
  assert.ok(r.failRows.length >= 1, 'the failing why-now row exists');
  assert.strictEqual(r.writer.calls, 0, 'the pipeline state writer was never called');
});

async function twoTenants(firstTenant) {
  cache.resetRulesCache();
  const readerLog = [];
  const read = (a) => (a.owner === 'acme' ? DISCOVERY_BLOCK : READ_NONE);
  const out = {};
  const order = firstTenant === 't2' ? [T2, T1] : [T1, T2];
  for (const t of order) out[t.tenantId] = await confirmWeb({ read, tenant: t, readerLog, keepCache: true, accept: 'text/html' });
  out.readerLog = readerLog;
  return out;
}
function assertTwoTenants(o) {
  assert.strictEqual(o.t1.status, 422, o.t1.text);
  assert.ok(o.t1.failRows.length && o.t1.failRows.every((x) => x.mode === 'block'));
  assert.strictEqual(o.t2.status, 303, o.t2.text);
  assert.ok(o.t2.failRows.length && o.t2.failRows.every((x) => x.mode === 'warn'));
  assert.ok(decode(o.t2.page || '').indexOf('This stage only warns, so you can continue') !== -1, o.t2.page);
  const owners = o.readerLog.map((a) => a.owner + '/' + a.repo).sort();
  assert.deepStrictEqual(owners, ['acme/rules1', 'globex/rules2']);
}
test('T3 AC3 two organisations: t1 blocks first, t2 still warns', async () => { assertTwoTenants(await twoTenants('t1')); });
test('T4 AC3 the same in the other order', async () => { assertTwoTenants(await twoTenants('t2')); });

test('T5 AC13 the 422 detail carries the recovery sentence and no problem sentence', async () => {
  const r = await confirmWeb({ read: DISCOVERY_BLOCK });
  assert.strictEqual(r.status, 422);
  assert.ok(r.body.detail.indexOf(SENTENCE) !== -1, r.body.detail);
  assert.ok(r.body.detail.indexOf("the platform's own modes file") === -1, 'no modes problem sentence when the modes file was readable');
});

// ── AC4: definition of ready cannot be weakened ──────────────────────────────
test('T6 AC4 an organisation warn cannot weaken definition of ready: 422 from the second call', async () => {
  const r = await confirmWeb({ stage: 'definition-of-ready', read: DOR_WARN });
  assert.strictEqual(r.resolved.settings.modes['definition-of-ready'], 'block');
  assert.ok(r.resolved.rejections.some((x) => /modes\.definition-of-ready/.test(JSON.stringify(x)) && JSON.stringify(x).indexOf('warn') !== -1), JSON.stringify(r.resolved.rejections));
  assert.strictEqual(r.status, 422, r.text);
  assert.strictEqual(r.body.error, 'validation-failed');
  assert.ok('exitCode' in r.body && r.body.detail && r.body.gateName === 'Definition of ready, rule gate', JSON.stringify(r.body));
  assert.ok(r.rows.length && modesOf(r).every((m) => m === 'block'));
});

test('T7 AC4 the second call refuses regardless of the outcome mode', async () => {
  runStub = async (args) => ({ ran: true, mode: 'warn', failed: [], recorded: true, validation: realValidate(args.absPath, 'definition-of-ready', args.repoRoot) });
  try {
    const r = await confirmWeb({ stage: 'definition-of-ready', read: DOR_WARN });
    assert.strictEqual(r.status, 422, r.text);
    assert.strictEqual(r.body.gateName, 'Definition of ready, rule gate');
  } finally { runStub = null; }
});

// ── AC5: the effective mode ──────────────────────────────────────────────────
const platformModes = (discovery) => Object.assign({}, SHIPPED, { discovery });
const floors = () => platformFloors.loadPlatformFloors().floors;
const fileText = (m) => '{"schemaVersion":1,"modes":{"discovery":"' + m + '"}}';
test('T11 AC5 pure function: platform block, organisation warn gives block and one rejection', () => {
  const out = interpretTenantRules(fileText('warn'), floors(), platformModes('block'));
  assert.strictEqual(out.settings.modes.discovery, 'block');
  assert.strictEqual(out.rejections.length, 1);
  assert.ok(JSON.stringify(out.rejections[0]).indexOf('modes.discovery') !== -1);
  STAGES.filter((s) => s !== 'discovery').forEach((s) => assert.strictEqual(out.settings.modes[s], SHIPPED[s]));
});
test('T12 AC5 pure function: platform warn, organisation warn gives warn', () => {
  assert.strictEqual(interpretTenantRules(fileText('warn'), floors(), platformModes('warn')).settings.modes.discovery, 'warn');
});
test('T13 AC5 pure function: platform warn, organisation block gives block', () => {
  assert.strictEqual(interpretTenantRules(fileText('block'), floors(), platformModes('block' === 'x' ? 'warn' : 'warn')).settings.modes.discovery, 'block');
});
test('T8 AC5 surface: platform block with organisation warn is refused and recorded block', async () => {
  const r = await confirmWeb({ modes: Object.assign({}, SHIPPED, { discovery: 'block' }), read: DISCOVERY_WARN });
  assert.strictEqual(r.status, 422, r.text);
  assert.ok(r.failRows.length && modesOf(r).every((m) => m === 'block'));
});
test('T9 AC5 surface: platform warn with organisation warn continues and is recorded warn', async () => {
  const r = await confirmWeb({ read: DISCOVERY_WARN });
  assert.strictEqual(r.status, 303, r.text);
  assert.ok(r.failRows.length && modesOf(r).every((m) => m === 'warn'));
});
test('T10 AC5 surface: platform warn with organisation block is refused and recorded block', async () => {
  const r = await confirmWeb({ read: DISCOVERY_BLOCK });
  assert.strictEqual(r.status, 422, r.text);
  assert.ok(r.failRows.length && modesOf(r).every((m) => m === 'block'));
});

// ── AC6: a bad modes file blocks every stage ─────────────────────────────────
const AC6_ROWS = [
  ['T14', 'discovery', 'missing', 'missing'], ['T15', 'discovery', 'invalid', 'test-plan'],
  ['T16', 'benefit-metric', 'missing', 'missing'], ['T17', 'benefit-metric', 'invalid', 'test-plan'],
  ['T18', 'definition', 'missing', 'missing'], ['T19', 'definition', 'invalid', 'test-plan'],
  ['T20', 'test-plan', 'missing', 'missing'], ['T21', 'test-plan', 'invalid', 'discovery'],
  ['T22', 'definition-of-ready', 'missing', 'missing'], ['T23', 'definition-of-ready', 'invalid', 'discovery'],
];
AC6_ROWS.forEach(([id, stage, cond, bad]) => {
  test(id + ' AC6 ' + stage + ', modes file ' + cond + (cond === 'invalid' ? ' (bad value on ' + bad + ')' : '') + ': 422, recorded block, body mode block', async () => {
    const r = await confirmWeb({ stage, modes: cond === 'missing' ? 'missing' : INVALID_ON(bad) });
    assert.strictEqual(r.status, 422, r.text);
    assert.strictEqual(r.body.mode, 'block');
    assert.ok(r.failRows.length && modesOf(r).every((m) => m === 'block'), JSON.stringify(modesOf(r)));
    if (stage === 'definition-of-ready') {
      assert.strictEqual(r.body.gateName, 'Definition of ready, rule gate');
      return;
    }
    const notice = (r.resolved.notices || []).find((n) => n.kind === 'modes-unreadable');
    assert.ok(notice, 'the resolver reports modes-unreadable');
    assert.ok(notice.text.indexOf("platform's own modes file could not be read; every stage is block") !== -1, notice.text);
    assert.strictEqual(r.body.detail.indexOf(notice.text + '. ' + SENTENCE), 0, r.body.detail);
  });
});

// ── AC7: readCheckModes keeps its shape ──────────────────────────────────────
test('T24 AC7 readCheckModes keeps its shape for a valid file', () => {
  const r = results.readCheckModes(MODES_FILE);
  assert.deepStrictEqual(Object.keys(r).sort(), ['failedClosed', 'modes', 'problem']);
  assert.strictEqual(r.failedClosed, false);
  assert.strictEqual(r.problem, null);
  assert.deepStrictEqual(r.modes, { discovery: 'warn', 'benefit-metric': 'warn', definition: 'warn', 'test-plan': 'warn', 'definition-of-ready': 'block' });
});
test('T25 AC7 and for four bad files', () => {
  const dir = mkTmp('bad');
  const mk = (n, c) => { const f = path.join(dir, n); fs.writeFileSync(f, c, 'utf8'); return f; };
  const files = [path.join(dir, 'absent.json'), mk('notjson.json', '{ not json'), mk('nostages.json', '{"stages":{"discovery":"warn"}}'),
    mk('invalid.json', JSON.stringify({ stages: Object.assign({}, SHIPPED, { discovery: 'maybe' }) }))];
  files.forEach((f) => {
    const r = results.readCheckModes(f);
    assert.deepStrictEqual(Object.keys(r).sort(), ['failedClosed', 'modes', 'problem']);
    assert.strictEqual(r.failedClosed, true);
    assert.ok(typeof r.problem === 'string' && r.problem.indexOf('governance/check-modes.json') !== -1, r.problem);
    STAGES.forEach((s) => assert.strictEqual(r.modes[s], 'block'));
  });
});
test('T26 AC7 the file argument still overrides setModesPath', () => {
  results.setModesPath(MISSING_MODES);
  try {
    const r = results.readCheckModes(MODES_FILE);
    assert.strictEqual(r.failedClosed, false);
    assert.deepStrictEqual(r.modes, SHIPPED);
  } finally { results.setModesPath(null); }
});
function child(args) { return spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', timeout: 240000 }); }
test('T27 AC7 the existing tests for it pass', () => {
  const r = child(['tests/check-gac-s4-web-check-results.js']);
  assert.strictEqual(r.status, 0, (r.stdout || '').split('\n').filter((l) => /FAIL/.test(l)).join('\n') + (r.stderr || ''));
});

// ── AC8, AC14: the recorded mode is the mode acted on ────────────────────────
test('T28 AC8 organisation block: every saved row has the outcome mode', async () => {
  const r = await confirmWeb({ read: DISCOVERY_BLOCK });
  assert.strictEqual(r.runOutcome.mode, 'block');
  assert.ok(r.rows.length && r.rows.every((x) => x.mode === r.runOutcome.mode));
});
test('T29 AC8 no organisation file: every saved row has the outcome mode (warn)', async () => {
  const r = await confirmWeb({ read: READ_NONE });
  assert.strictEqual(r.runOutcome.mode, 'warn');
  assert.ok(r.rows.length && r.rows.every((x) => x.mode === r.runOutcome.mode));
});
test('T30 AC8 organisation block, passing discovery: rows pass with mode block and the confirm continues', async () => {
  const r = await confirmWeb({ read: DISCOVERY_BLOCK, pass: true });
  assert.strictEqual(r.status, 303, r.text);
  assert.ok(r.rows.length && r.rows.every((x) => x.result === 'pass' && x.mode === r.runOutcome.mode && x.mode === 'block'));
});
test('T44 AC14 the body mode equals the recorded mode (organisation block)', async () => {
  const r = await confirmWeb({ read: DISCOVERY_BLOCK });
  assert.ok(r.failRows.length);
  r.failRows.forEach((x) => assert.strictEqual(x.mode, r.body.mode));
  assert.strictEqual(r.body.mode, 'block');
});
test('T45 AC14 the same where the platform makes the stage block', async () => {
  const r = await confirmWeb({ modes: Object.assign({}, SHIPPED, { discovery: 'block' }), read: READ_NONE });
  assert.strictEqual(r.status, 422, r.text);
  assert.ok(r.failRows.length);
  r.failRows.forEach((x) => assert.strictEqual(x.mode, r.body.mode));
  assert.strictEqual(r.body.mode, 'block');
});

// ── AC9: the board ───────────────────────────────────────────────────────────
function boardMessageFn() {
  const html = require(KANBAN_PATH)._renderKanbanColumns({ columns: [{ stage: 'review', cards: [] }] });
  const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
  const start = script.indexOf('function _kbAdvanceErrorMessage');
  const end = script.indexOf('var _kbColumnOrder');
  assert.ok(start !== -1 && end > start, 'the board script still holds _kbAdvanceErrorMessage');
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(script.slice(start, end), ctx);
  return ctx._kbAdvanceErrorMessage;
}
// Presses Advance on the board for a failing discovery (the relay calls the confirm handler itself).
async function boardAdvance(o) {
  const tenant = T1;
  cache.resetRulesCache();
  results.wireGateCheckResults(createFakeTestDb());
  exportData.setDbPool(makePool(tenant));
  commitWriter.setArtefactCommitAdapter(commitWriter.testCommitArtefact);
  reader.setReadTenantRulesFile(async () => (o.read !== undefined ? o.read : READ_NONE));
  reader.setCheckRepositoryReadable(async () => ({ outcome: 'readable' }));
  const modesPath = o.modes === 'missing' ? MISSING_MODES : null;
  if (modesPath) platformFloors.setModesPath(modesPath);
  try {
    const { journey, store } = freshJourney();
    delete require.cache[require.resolve(PRODUCTS_PATH)];
    const products = require(PRODUCTS_PATH);
    store._clear();
    const j = store.createJourney('feat');
    store.setStoryList(j.journeyId, ['s1']);
    store.setJourneyFields(j.journeyId, { tenantId: tenant.tenantId, productId: tenant.productId });
    const sid = 'sid-board-' + (++seq);
    store.setActiveSession(j.journeyId, sid, 'discovery');
    const rel = writeFile('artefacts/f/discovery-board-' + seq + '.md', DISCOVERY_FAIL);
    const session = { skillName: 'discovery', done: true, _stageDone: true, artefactPath: rel, artefactContent: DISCOVERY_FAIL, journeyId: j.journeyId, turns: [], systemPrompt: 't' };
    journey.setJourneyStoreModule(store); journey.setRegisterHtmlSession(() => {}); journey.setLinkSessionToJourney(() => {}); journey.setRepoRoot(tmpRoot);
    journey.setGetHtmlSession((s) => (s === sid ? session : null));
    journey.setValidate(realValidate); journey.setPipelineStateWriter(() => {}); journey.setWriteTrace(() => {});
    products.setGetHtmlSessionsBulk((ids) => { const m = {}; (ids || []).forEach((x) => { if (x === sid) m[x] = session; }); return m; });
    const relayPool = { query: async (sql) => ({ rows: /FROM journeys WHERE journey_id/i.test(sql) ? [{ tenant_id: tenant.tenantId }] : [] }) };
    const req = journeyFixture({ session: { accessToken: TOKEN, login: 'alice', tenantId: tenant.tenantId, csrfToken: 'c' }, headers: { accept: 'application/json' }, params: { journeyId: j.journeyId }, body: { _csrf: 'c' } });
    const res = { _status: null, _text: '', writeHead(c) { this._status = c; return this; }, setHeader() {}, end(b) { this._text += b || ''; }, json() {} };
    await quietly(() => products.handlePostBoardAdvance(req, res, null, relayPool, { capture() {} }));
    let body = null; try { body = JSON.parse(res._text); } catch (_) { /* none */ }
    return { status: res._status, body };
  } finally { if (modesPath) platformFloors.setModesPath(null); }
}
test('T31 AC9 the board shows the organisation block refusal in the Advance failed shape', async () => {
  const r = await boardAdvance({ read: DISCOVERY_BLOCK });
  assert.strictEqual(r.status, 422, JSON.stringify(r.body));
  assert.strictEqual(r.body.error, 'validation-failed');
  assert.strictEqual(r.body.mode, 'block');
  const msg = boardMessageFn()(r.body);
  assert.ok(msg.indexOf('Advance failed: ') === 0, msg);
  assert.ok(msg.indexOf(SENTENCE) !== -1, msg);
});
test('T32 AC9 the new refusal has the same shape as the existing modes-file refusal', async () => {
  const a = await boardAdvance({ read: DISCOVERY_BLOCK });
  const b = await boardAdvance({ read: READ_NONE, modes: 'missing' });
  const fn = boardMessageFn();
  [a, b].forEach((r) => {
    assert.strictEqual(r.status, 422, JSON.stringify(r.body));
    const m = fn(r.body);
    assert.ok(m.indexOf('Advance failed: ') === 0 && m !== 'Advance failed.', m);
    assert.ok(m.indexOf(SENTENCE) !== -1, m);
  });
});

// ── AC10: the command line is unchanged by an organisation's mode ────────────
function cliRoot(ruleText) {
  const rootDir = mkTmp('cli');
  const put = (rel, c) => { const abs = path.join(rootDir, ...rel.split('/')); fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, c); };
  put('.github/pipeline-state.json', JSON.stringify({ schemaVersion: '1', features: [{ slug: 'f1', stories: [{ id: 'story-b', reviewStatus: 'passed', testPlan: { status: 'written' } }] }] }, null, 2));
  put('artefacts/f1/stories/story-b.md', STORY_BAD_SCOPE);
  put('artefacts/f1/dor/story-b-dor.md', ['# DoR', '**schemaDepends:** []', '**Story reference:** artefacts/f1/stories/story-b.md', '**Test plan reference:** artefacts/f1/test-plans/story-b-test-plan.md',
    '**Review artefact:** artefacts/f1/review/story-b-review-1.md', ''].join('\n'));
  put('artefacts/f1/test-plans/story-b-test-plan.md', '# Test plan\n**Story reference:** artefacts/f1/stories/story-b.md\n## AC Coverage\nAC1 AC2 AC3\n');
  put('artefacts/f1/review/story-b-review-1.md', 'No findings.\n');
  if (ruleText) put('governance/tenant-rules.json', ruleText);
  return rootDir;
}
const INFO_LINE = /^(Organisation rules judged:|Advisory:|No rule file in this working copy)/;
async function cliRun(gate, rulePath, fields, ruleText) {
  const rootDir = cliRoot(ruleText);
  const stateFile = path.join(rootDir, '.github', 'pipeline-state.json');
  const before = fs.readFileSync(stateFile);
  const result = await gateAdvance('f1', 'story-b', gate, rulePath, fields, rootDir);
  return { exitCode: result.exitCode, same: Buffer.compare(before, fs.readFileSync(stateFile)) === 0,
    stderr: String(result.stderr || '').split('\n').filter((l) => !INFO_LINE.test(l)).join('\n') };
}
async function cliGuard(gate, rulePath, fields, stage) {
  const block = await cliRun(gate, rulePath, fields, '{"schemaVersion":1,"modes":{"' + stage + '":"block"}}');
  const warn = await cliRun(gate, rulePath, fields, '{"schemaVersion":1,"modes":{"' + stage + '":"warn"}}');
  const none = await cliRun(gate, rulePath, fields, null);
  assert.notStrictEqual(none.exitCode, 0, 'the story fails at this gate');
  [block, warn].forEach((r) => {
    assert.strictEqual(r.exitCode, none.exitCode);
    assert.ok(r.same && none.same, 'the state file is unchanged');
    assert.strictEqual(r.stderr, none.stderr);
  });
}
test('T33 AC10 the command line ignores an organisation mode at dor-signed-off', async () => {
  await cliGuard('dor-signed-off', 'artefacts/f1/dor/story-b-dor.md', ['dorStatus=signed-off'], 'definition-of-ready');
});
test('T34 AC10 the same for definition-complete', async () => {
  await cliGuard('definition-complete', 'artefacts/f1/stories/story-b.md', ['stage=definition-complete'], 'definition');
});

// ── AC11: no organisation file, the modes come from the file set through setModesPath ──
test('T35 AC11 no organisation file: shipped modes, read from governance/check-modes.json itself', async () => {
  const shipped = JSON.parse(fs.readFileSync(MODES_FILE, 'utf8')).stages;
  for (const stage of STAGES) {
    const r = await confirmWeb({ stage, read: READ_NONE });
    assert.ok(r.failRows.length, stage);
    assert.ok(r.failRows.every((x) => x.mode === shipped[stage]), stage + ' ' + JSON.stringify(modesOf(r)));
  }
});
const DISTINCT = { discovery: 'block', 'benefit-metric': 'warn', definition: 'block', 'test-plan': 'warn', 'definition-of-ready': 'block' };
test('T36 AC11 a modes file unlike the shipped one is the one acted on', async () => {
  const file = writeModesFile(DISTINCT);
  const onDisk = JSON.parse(fs.readFileSync(file, 'utf8')).stages;
  for (const stage of STAGES) {
    const r = await confirmWeb({ stage, read: READ_NONE, modesFile: file });
    assert.ok(r.failRows.length && r.failRows.every((x) => x.mode === onDisk[stage]), stage);
  }
});
test('T37 AC11 the result follows the file after it changes', async () => {
  const file = writeModesFile(DISTINCT);
  const first = await confirmWeb({ read: READ_NONE, modesFile: file });
  assert.ok(first.failRows.every((x) => x.mode === 'block'));
  fs.writeFileSync(file, JSON.stringify({ version: 1, stages: Object.assign({}, DISTINCT, { discovery: 'warn' }) }), 'utf8');
  const second = await confirmWeb({ read: READ_NONE, modesFile: file });
  assert.ok(second.failRows.length && second.failRows.every((x) => x.mode === 'warn'), JSON.stringify(modesOf(second)));
});
test('T38 AC6 AC11 the result does not depend on order', async () => {
  const a = writeModesFile(DISTINCT);
  const seqSteps = [{ modesFile: a, want: 'block' }, { modes: 'missing', want: 'block' }, { want: SHIPPED.discovery }, { modesFile: a, want: 'block' },
    { modesFile: writeModesFile(Object.assign({}, DISTINCT, { discovery: 'warn' })), want: 'warn' }];
  for (const s of seqSteps) {
    const r = await confirmWeb({ read: READ_NONE, modesFile: s.modesFile, modes: s.modes });
    assert.ok(r.failRows.length && r.failRows.every((x) => x.mode === s.want), JSON.stringify(s) + ' ' + JSON.stringify(modesOf(r)));
  }
});

// ── AC12: the check list stays true to the code ──────────────────────────────
test('T39 AC12 scripts/check-gate-list.js passes', () => {
  const r = child(['scripts/check-gate-list.js']);
  assert.strictEqual(r.status, 0, (r.stdout || '') + (r.stderr || ''));
});
const norm = (s) => String(s).replace(/\r\n/g, '\n');
function listFailures(overrideText) {
  const list = JSON.parse(fs.readFileSync(path.join(root, 'governance', 'check-list.json'), 'utf8'));
  const bad = []; let journeyEntries = 0;
  const texts = {};
  const lines = (file) => {
    if (!texts[file]) texts[file] = norm(file === 'src/web-ui/routes/journey.js' && overrideText != null ? overrideText : fs.readFileSync(path.join(root, file), 'utf8')).split('\n');
    return texts[file];
  };
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== 'object') return;
    if (typeof node.file === 'string' && /^src\/web-ui\/(routes\/journey|modules\/gate-check-results)\.js$/.test(node.file) && Number.isInteger(node.line)) {
      if (node.file === 'src/web-ui/routes/journey.js') journeyEntries++;
      const text = String(node.text || node.code || node.cited || '').trim();
      const actual = lines(node.file)[node.line - 1];
      if (text && (actual === undefined || actual.indexOf(text) === -1)) bad.push(node.file + ':' + node.line);
    }
    Object.keys(node).forEach((k) => walk(node[k]));
  };
  walk(list);
  return { bad, journeyEntries };
}
test('T40 AC12 every cited line of journey.js and gate-check-results.js is still true, and at least 14 journey.js entries remain', () => {
  const f = listFailures();
  assert.deepStrictEqual(f.bad, []);
  assert.ok(f.journeyEntries >= 14, String(f.journeyEntries));
});
test('T41 AC12 negative control: a blank line at the top of journey.js makes an entry fail', () => {
  const text = fs.readFileSync(JOURNEY_PATH, 'utf8');
  assert.ok(listFailures('\n' + text).bad.length >= 1);
});
test('T42 AC12 the check list suites still pass', () => {
  const a = child(['tests/check-gac-s4-web-check-results.js']);
  const b = child(['tests/check-gac-s1-check-list.js']);
  assert.strictEqual(a.status, 0, a.stdout);
  assert.strictEqual(b.status, 0, b.stdout);
});
test('T43 AC12 the notes of the four warn stages mention the organisation rule file as a way to set block', () => {
  const list = JSON.parse(fs.readFileSync(path.join(root, 'governance', 'check-list.json'), 'utf8'));
  ['discovery', 'benefit-metric', 'definition', 'test-plan'].forEach((id) => {
    const g = list.entries.find((x) => x && x.id === 'gate:' + id);
    assert.ok(g, 'the gate entry ' + id + ' exists');
    assert.ok(/organisation/i.test(String(g.note)) && /rule file/i.test(String(g.note)) && /block/i.test(String(g.note)), id + ': ' + g.note);
  });
});

// ── Rules stated in the architecture text ────────────────────────────────────
test('T46 with no settings the mode falls back to the modes file; with settings it does not read it again', async () => {
  results.wireGateCheckResults(createFakeTestDb());
  const rel = writeFile('artefacts/f/discovery-direct.md', DISCOVERY_FAIL);
  const args = (rules) => ({ stage: 'discovery', absPath: path.join(tmpRoot, rel), repoRoot: tmpRoot, validate: realValidate, rules, tenantId: 't1', featureSlug: 'feat', actor: 'alice' });
  const counter = { reads: 0 };
  const real = fs.readFileSync;
  fs.readFileSync = function (p) { if (typeof p === 'string' && path.resolve(p) === path.resolve(MODES_FILE)) counter.reads++; return real.apply(this, arguments); };
  try {
    const a = await realRun(args({ settings: null }));
    assert.strictEqual(a.mode, SHIPPED.discovery);
    assert.strictEqual(counter.reads, 1, 'the fallback reads the modes file once');
    const b = await realRun(args({ settings: { modes: { discovery: 'block' } } }));
    assert.strictEqual(b.mode, 'block');
    assert.strictEqual(counter.reads, 1, 'with settings the modes file is not read again');
  } finally { fs.readFileSync = real; }
});
test('T47 one modes source: setModesPath is one function and reaches the loader', () => {
  assert.strictEqual(results.setModesPath, platformFloors.setModesPath);
  results.setModesPath(MISSING_MODES);
  try {
    const l = platformFloors.loadPlatformFloors();
    STAGES.forEach((s) => assert.strictEqual(l.platformModes[s], 'block'));
    assert.ok(l.notices.some((n) => n.kind === 'modes-unreadable'));
  } finally { results.setModesPath(null); }
  assert.deepStrictEqual(platformFloors.loadPlatformFloors().platformModes, SHIPPED);
});
test('T48 the loader and readCheckModes agree for four files', () => {
  const dir = mkTmp('agree');
  const mk = (n, c) => { const f = path.join(dir, n); fs.writeFileSync(f, c, 'utf8'); return f; };
  const files = [MODES_FILE, path.join(dir, 'absent.json'), mk('notjson.json', '{ not json'), mk('invalid.json', JSON.stringify({ stages: INVALID_ON('discovery') }))];
  files.forEach((f) => {
    platformFloors.setModesPath(f);
    try {
      const l = platformFloors.loadPlatformFloors();
      const m = results.readCheckModes();
      assert.deepStrictEqual(l.platformModes, m.modes);
      assert.strictEqual(l.notices.some((n) => n.kind === 'modes-unreadable'), m.failedClosed);
    } finally { platformFloors.setModesPath(null); }
  });
});
test('T49 the warn-only page is never shown for an organisation block', async () => {
  const r = await confirmWeb({ read: DISCOVERY_BLOCK, accept: 'text/html' });
  assert.strictEqual(r.status, 422, r.text);
  assert.strictEqual(r.headers.Location, undefined);
  assert.strictEqual(r.req.session.gateNotice, undefined);
  const page = makeRes();
  await quietly(() => r.journey.handleGetGateNotice(r.req, page));
  assert.ok(String(page._text).indexOf('This stage only warns') === -1);
});
test('T50 the test file does not hand-roll a request', () => {
  const r = child(['scripts/check-journey-fixture-usage.js', 'tests/check-gac-s10c2-web-modes.js']);
  assert.strictEqual(r.status, 0, (r.stdout || '') + (r.stderr || ''));
});

// ── Non-functional ───────────────────────────────────────────────────────────
test('N1 performance: the confirm reads no modes file and calls no fallback once the loader is warm', async () => {
  await confirmWeb({ read: DISCOVERY_BLOCK });
  platformFloors.loadPlatformFloors();
  const count = {};
  const r = await confirmWeb({ read: DISCOVERY_BLOCK, count });
  assert.strictEqual(r.status, 422);
  assert.strictEqual(count.reads, 0, 'zero reads of the modes file during the confirm');
});
test('N2 security: isolation holds and a file never lowers a mode', async () => {
  const o = await twoTenants('t1');
  assert.ok(o.readerLog.every((a) => (a.owner === 'acme' && a.repo === 'rules1') || (a.owner === 'globex' && a.repo === 'rules2')));
  assert.ok(o.t2.rows.every((x) => x.mode === 'warn') && o.t2.body === null);
  const weaker = interpretTenantRules(fileText('warn'), floors(), platformModes('block'));
  assert.strictEqual(weaker.settings.modes.discovery, 'block');
  const dor = interpretTenantRules('{"schemaVersion":1,"modes":{"definition-of-ready":"warn"}}', floors(), SHIPPED);
  assert.strictEqual(dor.settings.modes['definition-of-ready'], 'block');
  assert.strictEqual(dor.rejections.length, 1);
});
test('N3 audit: for all five stages the recorded mode, the body mode and the status agree', async () => {
  const all = ruleFile({ discovery: 'block', 'benefit-metric': 'block', definition: 'block', 'test-plan': 'block', 'definition-of-ready': 'block' });
  for (const stage of STAGES) {
    const r = await confirmWeb({ stage, read: all });
    assert.strictEqual(r.status, 422, stage + ' ' + r.text);
    assert.strictEqual(r.body.mode, 'block', stage);
    assert.ok(r.failRows.length && r.failRows.every((x) => x.mode === 'block'), stage);
  }
});

(async () => {
  let passed = 0; let failed = 0;
  for (const t of tests) {
    try { await t.fn(); passed++; console.log('  PASS: ' + t.name); } catch (err) { failed++; console.log('  FAIL: ' + t.name + '\n       ' + String(err && err.message || err).split('\n').slice(0, 4).join('\n       ')); }
  }
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
