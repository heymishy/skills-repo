'use strict';
// check-gac-s18c-web-added-checks.js
// gac-s18c: the web confirm step runs an organisation's added checks after the platform validator, saves every result in the same single
// insert as the platform's, shows them in the gate notice, and refuses the move on when a block-mode added check fails (at all five
// stages). Real resolver, real cache and real runAndRecord; only the repository reader and the results store are doubled.
// Plain Node, no framework. Run: node tests/check-gac-s18c-web-added-checks.js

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
const RESULTS_PATH = path.join(root, 'src/web-ui/modules/gate-check-results.js');
const MODES_FILE = path.join(root, 'governance', 'check-modes.json');
const realValidate = require(path.join(root, 'src/enforcement/cli-outer-loop.js')).validate;
const platformFloors = require(path.join(root, 'src/enforcement/platform-floors.js'));
const { interpretTenantRules } = require(path.join(root, 'src/enforcement/tenant-rules.js'));
const { createFakeTestDb } = require(path.join(root, 'src/web-ui/adapters/fake-test-db.js'));
const results = require(RESULTS_PATH);
const tenantRules = require(path.join(root, 'src/web-ui/modules/tenant-rules.js'));
const cache = require(path.join(root, 'src/web-ui/modules/tenant-rules-cache.js'));
const reader = require(path.join(root, 'src/web-ui/adapters/tenant-rules-reader.js'));
const exportData = require(path.join(root, 'src/web-ui/adapters/export-data-source.js'));
const commitWriter = require(path.join(root, 'src/web-ui/adapters/artefact-commit-writer.js'));

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// -- Fixtures -----------------------------------------------------------------
const SHIPPED = JSON.parse(fs.readFileSync(MODES_FILE, 'utf8')).stages;
const floors = () => platformFloors.loadPlatformFloors().floors;
const SENTENCE = 'The stage is already recorded as complete; this refusal stops the move on to the next stage.';
const STAGES = ['discovery', 'benefit-metric', 'definition', 'test-plan', 'definition-of-ready'];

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
};
const DISCOVERY_FAIL = PASS.discovery.replace('The audit.', '');

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s18c-'));
process.on('exit', () => { try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch (_) { /* ignore */ } });
const writeFile = (rel, content) => {
  const abs = path.join(tmpRoot, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
  return rel;
};

const TOKEN = 'tok-CANARY';
const T1 = { tenantId: 't1', productId: '11111111-1111-4111-8111-111111111111', owner: 'acme', repo: 'rules1' };
const T2 = { tenantId: 't2', productId: '22222222-2222-4222-8222-222222222222', owner: 'beta', repo: 'rules2' };

const entry = (name, stage, type, text, mode, message) => {
  const e = { name, stage, type, text };
  if (mode) e.mode = mode;
  if (message !== undefined) e.message = message;
  return e;
};
const v2 = (addedChecks, extra) => JSON.stringify(Object.assign({ schemaVersion: 2, addedChecks }, extra || {}));
const fileOut = (text) => ({ outcome: 'text', text });
const PASSING = (stage, name, mode) => entry(name || 'has-heading', stage, 'text-present', '#', mode || 'warn');
const FAILING = (stage, name, mode, message) => entry(name || 'security-section', stage, 'text-present', 'ZZ-NOT-IN-ANY-ARTEFACT', mode || 'warn', message);

function makePool(tenant) {
  return {
    query: async (sql, params) => {
      const text = String(sql);
      if (/^\s*SELECT repo_provider/i.test(text)) {
        if (params[0] !== tenant.productId || params[1] !== tenant.tenantId) return { rows: [] };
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
  const res = journeyFixtureRes();
  res._headers = {}; res._status = null; res._text = '';
  const wh = res.writeHead; const en = res.end;
  res.writeHead = function (status, headers) { res._status = status; Object.assign(res._headers, headers || {}); return wh.call(res, status); };
  res.setHeader = (k, v) => { res._headers[k] = v; };
  res.end = function (b) { res._text += b || ''; return en.call(res, b); };
  return res;
}
const logged = [];
async function quietly(fn) {
  const saved = {};
  ['log', 'info', 'warn', 'error', 'debug'].forEach((m) => { saved[m] = console[m]; console[m] = function () { logged.push(Array.prototype.slice.call(arguments).map(String).join(' ')); }; });
  try { return await fn(); } finally { Object.keys(saved).forEach((m) => { console[m] = saved[m]; }); }
}

// A store double that keeps every insert (the rows of each insert as one list).
function recordingStore(opts) {
  const o = opts || {};
  const inserts = [];
  const store = {
    inserts,
    insert: async (rows) => { if (o.fail) throw new Error('db down'); inserts.push(rows.slice()); },
    select: async () => [].concat.apply([], inserts),
    latestRuleFileHash: async () => null,
  };
  return store;
}

let seq = 0;
// opts: stage, read (reader outcome), tenant, artefact (text override), accept, store, noRepo, noProduct, writeBad (overwrite file after), platformFail.
async function confirmWeb(opts) {
  const o = opts || {};
  const stage = o.stage || 'discovery';
  const tenant = o.tenant || T1;
  cache.resetRulesCache();
  const store = o.store || recordingStore();
  results.setStore(store);
  const pool = makePool(tenant);
  exportData.setDbPool(pool);
  commitWriter.setArtefactCommitAdapter(commitWriter.testCommitArtefact);
  const readDouble = o.read !== undefined ? o.read : { outcome: 'no-file' };
  reader.setReadTenantRulesFile(async () => readDouble);
  reader.setCheckRepositoryReadable(async () => ({ outcome: 'readable' }));
  const { journey, store: jstore } = freshJourney();
  jstore._clear();
  const j = jstore.createJourney('feat');
  jstore.setStoryList(j.journeyId, ['s1']);
  jstore.setJourneyFields(j.journeyId, { tenantId: tenant.tenantId, productId: o.noProduct ? null : tenant.productId });
  const sid = 'sid-' + (++seq);
  jstore.setActiveSession(j.journeyId, sid, stage);
  writeFile('artefacts/f/stories/s1.md', PASS.definition);
  writeFile('artefacts/f/test-plans/s1-test-plan.md', PASS['test-plan']);
  writeFile('artefacts/f/review/s1-review-1.md', 'No findings.\n');
  const text = o.artefact !== undefined ? o.artefact : (o.platformFail ? DISCOVERY_FAIL : PASS[stage]);
  const rel = writeFile('artefacts/f/' + stage + '-' + seq + '.md', text);
  const session = { skillName: stage, done: true, artefactPath: rel, artefactContent: text, journeyId: j.journeyId, turns: [], systemPrompt: 't', _stageDone: true };
  journey.setJourneyStoreModule(jstore);
  journey.setRegisterHtmlSession(() => {});
  journey.setLinkSessionToJourney(() => {});
  journey.setRepoRoot(tmpRoot);
  journey.setGetHtmlSession((s) => (s === sid ? session : null));
  journey.setValidate(o.validate || realValidate);
  journey.setPipelineStateWriter(() => {});
  journey.setWriteTrace(() => {});
  const req = journeyFixture({
    session: { accessToken: TOKEN, login: 'alice', tenantId: tenant.tenantId, csrfToken: 'c' },
    headers: o.accept ? { accept: o.accept } : {}, params: { journeyId: j.journeyId }, body: { _csrf: 'c' },
  });
  const res = makeRes();
  if (o.beforeRun) o.beforeRun(path.join(tmpRoot, rel));
  await quietly(() => journey.handlePostGateConfirm(req, res));
  let body = null; try { body = JSON.parse(res._text); } catch (_) { /* a redirect or a page */ }
  let page = null;
  if (res._status === 303 && /\/gate-notice$/.test(res._headers.Location || '')) {
    page = makeRes();
    await quietly(() => journey.handleGetGateNotice(req, page));
  }
  const rows = [].concat.apply([], store.inserts || []);
  return { status: res._status, headers: res._headers, text: res._text, body, page: page ? page._text : null, rows, store, abs: path.join(tmpRoot, rel) };
}
const applied = (row) => JSON.parse(row.applied_settings);
const orgRows = (rows) => rows.filter((r) => /^org-check:/.test(r.check_id));
const platRows = (rows) => rows.filter((r) => !/^org-check:/.test(r.check_id));

// Unit helper: a resolved rules object built from file text through the real interpreter.
function rulesFromText(text) {
  const out = interpretTenantRules(text, floors(), SHIPPED);
  return {
    state: 'file', class: null, reason: null, hash: out.hash, schemaVersion: out.schemaVersion, settings: out.settings, floors: floors(),
    rejections: out.rejections, notRecognised: out.notRecognised, notices: out.notices, note: out.note, readAt: null, appliedToVerdict: false,
    text: null, addedChecks: out.addedChecks, ciChecks: out.ciChecks,
  };
}
function rulesNoChecks(state) {
  const out = interpretTenantRules(null, floors(), SHIPPED);
  return {
    state: state || 'no-file', class: null, reason: null, hash: 'none', schemaVersion: null, settings: out.settings, floors: floors(), rejections: [],
    notRecognised: [], notices: [], note: null, readAt: null, appliedToVerdict: false, text: null, addedChecks: [], ciChecks: [],
  };
}
const stubValidate = (checks) => () => ({ exitCode: 0, checks: checks || [{ name: 'p1', result: 'pass', detail: '' }, { name: 'p2', result: 'pass', detail: '' }] });
// Direct runAndRecord against a recording store. Returns outcome and the inserts.
async function direct(over) {
  const store = recordingStore();
  results.setStore(store);
  const abs = over && over.absPath ? over.absPath : path.join(tmpRoot, writeFile('direct-' + (++seq) + '.md', (over && over.artefact) || PASS.discovery));
  const args = Object.assign({
    stage: 'discovery', absPath: abs, repoRoot: tmpRoot, validate: stubValidate(), tenantId: 't1', featureSlug: 'f', storyId: 's1', actor: 'alice',
  }, over || {});
  delete args.artefact;
  const outcome = await results.runAndRecord(args);
  return { outcome, store, inserts: store.inserts, rows: [].concat.apply([], store.inserts) };
}

// -- AC1: the resolver carries both lists ------------------------------------
const resolve = (tenant, extra) => tenantRules.resolveTenantRules(Object.assign({
  productId: tenant.productId, journeyTenantId: tenant.tenantId, sessionTenantId: tenant.tenantId, token: TOKEN, login: 'alice', pool: makePool(tenant),
}, extra || {}));
const ciEntry = { name: 'ci-lint', workflowFile: '.github/workflows/ci.yml', job: 'lint', guards: 'definition-of-ready' };
function setReader(r) {
  cache.resetRulesCache();
  reader.setReadTenantRulesFile(typeof r === 'function' ? r : async () => r);
  reader.setCheckRepositoryReadable(async () => ({ outcome: 'readable' }));
}
test('T1 AC1 state file, version 2: the two added entries and the declared one are returned in file order', async () => {
  setReader(fileOut(v2([PASSING('discovery', 'aa-first'), PASSING('definition', 'bb-second')], { ciChecks: [ciEntry] })));
  const r = await resolve(T1);
  assert.strictEqual(r.state, 'file');
  assert.deepStrictEqual(r.addedChecks.map((e) => e.name), ['aa-first', 'bb-second']);
  assert.deepStrictEqual(r.ciChecks.map((e) => e.name), ['ci-lint']);
});
test('T2 AC1 state file, version 1: both lists are empty arrays', async () => {
  setReader(fileOut('{"schemaVersion":1}'));
  const r = await resolve(T1);
  assert.strictEqual(r.state, 'file');
  assert.deepStrictEqual(r.addedChecks, []);
  assert.deepStrictEqual(r.ciChecks, []);
});
test('T3 AC1 no-file, no-product, no-repository and test mode: both lists are empty arrays', async () => {
  setReader({ outcome: 'no-file' });
  const nofile = await resolve(T1);
  const noprod = await resolve(T1, { productId: null });
  const norepo = await resolve(T1, { pool: { query: async (sql) => (/^\s*SELECT repo_provider/i.test(String(sql)) ? { rows: [{ repo_provider: 'github', repo_owner: null, repo_name: null }] } : { rows: [] }) } });
  reader.setReadTenantRulesFile(null); reader.setCheckRepositoryReadable(null);
  cache.resetRulesCache();
  const testMode = await resolve(T1);
  [nofile, noprod, norepo, testMode].forEach((r, i) => {
    assert.ok(Array.isArray(r.addedChecks) && r.addedChecks.length === 0, 'addedChecks of state ' + r.state + ' (' + i + ')');
    assert.ok(Array.isArray(r.ciChecks) && r.ciChecks.length === 0, 'ciChecks of state ' + r.state);
  });
  assert.deepStrictEqual([nofile.state, noprod.state, norepo.state, testMode.state], ['no-file', 'no-product', 'no-repository', 'not-read-test-mode']);
});
test('T4 AC1 unreadable and malformed: both lists are empty arrays', async () => {
  setReader(async () => { throw new Error('boom'); });
  const unreadable = await resolve(T1);
  setReader(fileOut('{"schemaVersion": 2, "addedChecks": ['));
  const malformed = await resolve(T1);
  assert.strictEqual(malformed.state, 'malformed');
  [unreadable, malformed].forEach((r) => { assert.deepStrictEqual(r.addedChecks, []); assert.deepStrictEqual(r.ciChecks, []); });
});
test('T5 AC1 a fault in one list never changes the state or the other list', async () => {
  setReader(fileOut(v2([PASSING('discovery', 'ok-one')], { ciChecks: 'not a list' })));
  const r = await resolve(T1);
  assert.strictEqual(r.state, 'file');
  assert.deepStrictEqual(r.addedChecks.map((e) => e.name), ['ok-one']);
  assert.deepStrictEqual(r.ciChecks, []);
});
test('T6 AC1 one cache, two tenants: each gets its own arrays', async () => {
  cache.resetRulesCache();
  reader.setReadTenantRulesFile(async (a) => fileOut(a.owner === 'acme' ? v2([PASSING('discovery', 'only-acme')]) : v2([PASSING('discovery', 'only-beta')])));
  reader.setCheckRepositoryReadable(async () => ({ outcome: 'readable' }));
  const a = await resolve(T1);
  const b = await resolve(T2);
  assert.deepStrictEqual(a.addedChecks.map((e) => e.name), ['only-acme']);
  assert.deepStrictEqual(b.addedChecks.map((e) => e.name), ['only-beta']);
});

// -- AC2: run, record in one insert, own mode, the same rule columns --------
test('T7 AC2 a confirm records platform and added rows in ONE insert', async () => {
  const r = await confirmWeb({ read: fileOut(v2([PASSING('discovery', 'has-heading')])), artefact: PASS.discovery });
  assert.strictEqual(r.store.inserts.length, 1, 'one insert');
  assert.ok(platRows(r.rows).length >= 2, 'platform rows');
  assert.strictEqual(orgRows(r.rows).length, 1);
});
test('T8 T9 AC2 the added row: id, result, own mode, and the same rule columns as the platform rows', async () => {
  const r = await confirmWeb({ read: fileOut(v2([FAILING('discovery', 'security-section', 'warn'), PASSING('discovery', 'has-heading', 'warn')])) });
  const o = orgRows(r.rows);
  const fail = o.find((x) => x.check_id === 'org-check:security-section');
  const pass = o.find((x) => x.check_id === 'org-check:has-heading');
  assert.strictEqual(fail.result, 'fail');
  assert.strictEqual(pass.result, 'pass');
  const p = platRows(r.rows)[0];
  ['rule_version', 'rule_file_hash', 'rule_file_state', 'applied_settings', 'product_id', 'actor', 'tenant_id', 'stage', 'story_id'].forEach((k) => {
    assert.strictEqual(fail[k], p[k], k + ' equals the platform row\'s');
  });
  assert.notStrictEqual(fail.rule_file_hash, 'none');
  assert.strictEqual(fail.stage, 'discovery');
});
test('T10 AC2 a block added check records mode block while the platform rows keep the stage mode', async () => {
  const r = await confirmWeb({ stage: 'discovery', read: fileOut(v2([PASSING('discovery', 'strict-one', 'block')])) });
  assert.strictEqual(orgRows(r.rows)[0].mode, 'block');
  platRows(r.rows).forEach((x) => assert.strictEqual(x.mode, SHIPPED.discovery));
});
test('T11 AC2 order: platform rows first, then added rows in file order, times rising', async () => {
  const r = await confirmWeb({ read: fileOut(v2([PASSING('discovery', 'zz-last'), PASSING('discovery', 'aa-first')])) });
  const names = r.rows.map((x) => x.check_id);
  const firstOrg = names.findIndex((n) => /^org-check:/.test(n));
  assert.ok(firstOrg > 0 && names.slice(firstOrg).every((n) => /^org-check:/.test(n)), names.join(','));
  assert.deepStrictEqual(names.slice(firstOrg), ['org-check:zz-last', 'org-check:aa-first']);
  const times = r.rows.map((x) => Date.parse(x.recorded_at));
  for (let i = 1; i < times.length; i++) assert.ok(times[i] > times[i - 1]);
});
test('T12 AC2 no row for a check whose stage is another', async () => {
  const r = await confirmWeb({ read: fileOut(v2([PASSING('definition', 'other-stage'), PASSING('discovery', 'this-stage')])) });
  assert.deepStrictEqual(orgRows(r.rows).map((x) => x.check_id), ['org-check:this-stage']);
});
test('T13 AC2 every added row starts org-check: and equals no platform id', async () => {
  const r = await confirmWeb({ read: fileOut(v2([PASSING('discovery', 'name-one'), FAILING('discovery', 'name-two')])) });
  const plat = new Set(platRows(r.rows).map((x) => x.check_id));
  orgRows(r.rows).forEach((x) => { assert.ok(x.check_id.indexOf('org-check:') === 0); assert.ok(!plat.has(x.check_id)); });
  assert.strictEqual(orgRows(r.rows).length, 2);
});
test('T13b AC2 the judge is called once per stage with all the entries', async () => {
  const addedModule = require(path.join(root, 'src/enforcement/added-checks.js'));
  const src = fs.readFileSync(RESULTS_PATH, 'utf8');
  assert.strictEqual((src.match(/evaluateAddedChecks\(/g) || []).length, 1, 'one call site');
  const rules = rulesFromText(v2([PASSING('discovery', 'a-one'), PASSING('discovery', 'b-two'), FAILING('discovery', 'c-three')]));
  const d = await direct({ rules });
  assert.strictEqual(orgRows(d.rows).length, 3);
  assert.ok(typeof addedModule.evaluateAddedChecks === 'function');
});

// -- AC3: every other situation is unchanged ---------------------------------
const stripVolatile = (rows) => rows.map((r) => { const c = Object.assign({}, r); delete c.id; delete c.recorded_at; return c; });
async function sameAsBefore(rules, extra) {
  const withRules = await direct(Object.assign({ rules }, extra || {}));
  const plain = Object.assign({}, rules, { addedChecks: [], ciChecks: [] });
  const baseline = await direct(Object.assign({ rules: plain }, extra || {}));
  assert.deepStrictEqual(stripVolatile(withRules.rows), stripVolatile(baseline.rows));
  assert.strictEqual(withRules.outcome.recorded, baseline.outcome.recorded);
  assert.deepStrictEqual(withRules.outcome.failed, baseline.outcome.failed);
  assert.ok(!(withRules.outcome.orgFailed && withRules.outcome.orgFailed.length));
  assert.ok(!(withRules.outcome.orgBlocking && withRules.outcome.orgBlocking.length));
  assert.strictEqual(results.needsNotice(withRules.outcome), results.needsNotice(baseline.outcome));
  withRules.rows.forEach((r) => assert.ok(!/^org-check:/.test(r.check_id)));
}
test('T14 AC3 no file', async () => { await sameAsBefore(rulesNoChecks('no-file')); });
test('T15 AC3 a version 1 file whose addedChecks key is not recognised: nothing runs and it is recorded as before', async () => {
  const rules = rulesFromText('{"schemaVersion":1,"addedChecks":[{"name":"abc","stage":"discovery","type":"text-present","text":"x"}]}');
  assert.deepStrictEqual(rules.addedChecks, []);
  await sameAsBefore(rules);
  const d = await direct({ rules });
  assert.ok(applied(d.rows[0]).notRecognised.indexOf('addedChecks') !== -1);
});
test('T16 T17 AC3 a version 2 file with ciChecks only, or an empty addedChecks', async () => {
  await sameAsBefore(rulesFromText(v2([], { ciChecks: [ciEntry] })));
  await sameAsBefore(rulesFromText(v2([])));
});
test('T18 AC3 added checks only for another stage', async () => { await sameAsBefore(rulesFromText(v2([FAILING('definition', 'other-stage', 'block')]))); });
test('T19 T20 AC3 unreadable and malformed files keep their existing refusal and record no rows', async () => {
  const unreadable = await confirmWeb({ read: { outcome: 'unreadable', class: 'fetch-failed' } });
  assert.strictEqual(unreadable.status, 502);
  assert.strictEqual(unreadable.rows.length, 0);
  const malformed = await confirmWeb({ read: fileOut('{"schemaVersion": 2, "addedChecks": [') });
  assert.strictEqual(malformed.status, 422);
  assert.strictEqual(malformed.body.error, 'rule-file-malformed');
  assert.strictEqual(malformed.rows.length, 0);
});
test('T21 T22 AC3 no repository, and test mode with no reader', async () => {
  const noRepo = rulesNoChecks('no-repository');
  await sameAsBefore(noRepo);
  await sameAsBefore(rulesNoChecks('not-read-test-mode'));
});
test('T23 AC3 a stage with no code check (review) is not run at all', async () => {
  const d = await direct({ stage: 'review', rules: rulesFromText(v2([FAILING('discovery', 'x-check', 'block')])) });
  assert.strictEqual(d.outcome.ran, false);
  assert.strictEqual(d.rows.length, 0);
});
test('T24 AC3 the rule version recorded is that of the unedited validator', async () => {
  const d = await direct({ rules: rulesFromText(v2([PASSING('discovery', 'a-check')])) });
  const expected = require('crypto').createHash('sha256').update(fs.readFileSync(path.join(root, 'src/enforcement/cli-outer-loop.js'), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n')).digest('hex').slice(0, 12);
  d.rows.forEach((r) => assert.strictEqual(r.rule_version, expected));
});

// -- AC4: a warn failure ------------------------------------------------------
test('T25 AC4 a failing warn check: the normal redirect, the failure saved, a notice is needed', async () => {
  const r = await confirmWeb({ read: fileOut(v2([FAILING('discovery', 'security-section', 'warn', 'Add a security section')])) });
  assert.strictEqual(r.status, 303, r.text);
  assert.strictEqual(orgRows(r.rows)[0].result, 'fail');
  const d = await direct({ rules: rulesFromText(v2([FAILING('discovery', 'security-section', 'warn')])) });
  assert.ok(results.needsNotice(d.outcome));
  assert.deepStrictEqual(d.outcome.orgBlocking || [], []);
});
test('T26 AC4 the notice line holds the name and message, escaped', async () => {
  const r = await confirmWeb({ read: fileOut(v2([FAILING('discovery', 'security-section', 'warn', '</b><script>alert(1)</script>')])), accept: 'text/html' });
  assert.strictEqual(r.status, 303);
  assert.ok(r.page, 'the notice page was shown');
  assert.ok(r.page.indexOf("Your organisation's check security-section did not pass:") !== -1, r.page);
  assert.ok(r.page.indexOf('<script>alert(1)') === -1 && r.page.indexOf('&lt;script&gt;alert(1)') !== -1, 'message escaped');
});
test('T27 AC4 the added failure is its own line, apart from a platform failure', async () => {
  const r = await confirmWeb({ read: fileOut(v2([FAILING('discovery', 'security-section', 'warn', 'Add it')])), platformFail: true, accept: 'text/html' });
  assert.strictEqual(r.status, 303);
  assert.ok(/did not succeed/.test(r.page), 'the platform warning is there');
  assert.ok(r.page.indexOf("Your organisation's check security-section did not pass: Add it") !== -1);
  const platformPart = r.page.slice(0, r.page.indexOf("Your organisation's check"));
  assert.ok(platformPart.indexOf('security-section') === -1, 'the added check is not in the platform list');
});
test('T28 AC4 AC6 a warn added failure does not refuse at a block stage whose platform checks all pass', async () => {
  const r = await confirmWeb({ stage: 'definition-of-ready', read: fileOut(v2([FAILING('definition-of-ready', 'dor-extra', 'warn')])) });
  assert.notStrictEqual(r.status, 422, r.text);
  assert.strictEqual(orgRows(r.rows)[0].result, 'fail');
  platRows(r.rows).forEach((x) => assert.strictEqual(x.result, 'pass'));
});

// -- AC5: a block failure refuses at all five stages -------------------------
STAGES.forEach((stage, i) => {
  test('T' + (29 + i) + ' AC5 a failing block check refuses at ' + stage, async () => {
    const r = await confirmWeb({ stage, read: fileOut(v2([FAILING(stage, 'must-have', 'block', 'Add the section')])), accept: 'application/json' });
    assert.strictEqual(r.status, 422, r.text);
    assert.strictEqual(r.body.error, 'validation-failed');
    assert.strictEqual(r.body.mode, 'block');
    assert.strictEqual(r.body.source, 'organisation-check');
    assert.ok(r.body.detail.indexOf(SENTENCE) !== -1, 'the existing sentence');
    assert.ok(r.body.detail.indexOf('must-have') !== -1 && r.body.detail.indexOf('Add the section') !== -1);
    assert.ok(orgRows(r.rows).some((x) => x.result === 'fail' && x.mode === 'block'), 'saved before the refusal');
  });
});
test('T34 AC5 the results were saved before the refusal, in one insert', async () => {
  const r = await confirmWeb({ read: fileOut(v2([FAILING('discovery', 'must-have', 'block')])) });
  assert.strictEqual(r.status, 422);
  assert.strictEqual(r.store.inserts.length, 1);
  assert.ok(platRows(r.rows).length >= 1 && orgRows(r.rows).length === 1);
});
test('T35 AC5 a page request gets the refusal page, escaped', async () => {
  const r = await confirmWeb({ read: fileOut(v2([FAILING('discovery', 'must-have', 'block', '</b><script>x</script>')])), accept: 'text/html' });
  assert.strictEqual(r.status, 422);
  assert.ok(/text\/html/.test(r.headers['Content-Type'] || ''));
  assert.ok(r.text.indexOf('must-have') !== -1);
  assert.ok(r.text.indexOf('<script>x') === -1 && r.text.indexOf('&lt;script&gt;x') !== -1);
});
test('T36 AC5 a block check that passes does not refuse', async () => {
  const r = await confirmWeb({ read: fileOut(v2([PASSING('discovery', 'strict-pass', 'block')])) });
  assert.strictEqual(r.status, 303, r.text);
  assert.strictEqual(orgRows(r.rows)[0].result, 'pass');
});

// -- AC6: nothing softens a platform result -----------------------------------
test('T37 AC6 a platform failure at a block stage plus passing added checks gives the platform refusal as before', async () => {
  const blockText = '{"schemaVersion":1,"modes":{"discovery":"block"}}';
  const withAdded = await confirmWeb({ read: fileOut(v2([PASSING('discovery', 'passes-ok', 'block')], { modes: { discovery: 'block' } })), platformFail: true });
  const before = await confirmWeb({ read: fileOut(blockText), platformFail: true });
  assert.strictEqual(withAdded.status, 422);
  assert.strictEqual(withAdded.status, before.status);
  assert.deepStrictEqual(withAdded.body, before.body);
  assert.ok(!('source' in withAdded.body));
});
test('T38 AC6 a platform failure in warn plus a passing added check gives the same warning', async () => {
  const withAdded = await confirmWeb({ read: fileOut(v2([PASSING('discovery', 'passes-ok')])), platformFail: true, accept: 'text/html' });
  const before = await confirmWeb({ read: { outcome: 'no-file' }, platformFail: true, accept: 'text/html' });
  assert.strictEqual(withAdded.status, 303);
  assert.ok(/did not succeed/.test(withAdded.page));
  const body = (p) => p.slice(p.indexOf('<div class="sw-page-content">'), p.indexOf('Continue</a></p></div>')).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, 'ID');
  assert.ok(body(withAdded.page).length > 50);
  assert.strictEqual(body(withAdded.page), body(before.page));
});
test('T39 AC6 a warn added failure on a stage whose platform checks pass: not refused, platform rows all pass', async () => {
  const r = await confirmWeb({ read: fileOut(v2([FAILING('discovery', 'just-warn', 'warn')])) });
  assert.strictEqual(r.status, 303);
  platRows(r.rows).forEach((x) => assert.strictEqual(x.result, 'pass'));
});
test('T39b AC6 an added failure cannot change a platform result', async () => {
  const d = await direct({ rules: rulesFromText(v2([FAILING('discovery', 'a-fail', 'block')])), validate: stubValidate([{ name: 'p1', result: 'fail', detail: 'bad' }, { name: 'p2', result: 'pass', detail: '' }]) });
  assert.deepStrictEqual(platRows(d.rows).map((x) => x.result), ['fail', 'pass']);
  assert.deepStrictEqual(d.outcome.failed.map((c) => c.name), ['p1']);
});

// -- AC7: unreadable or oversized artefact ------------------------------------
test('T40 AC7 an artefact removed after the platform run: each added check is not-run and never blocks', async () => {
  const rules = rulesFromText(v2([FAILING('discovery', 'blk-one', 'block'), PASSING('discovery', 'wrn-two', 'warn')]));
  const abs = path.join(tmpRoot, 'gone-' + (++seq) + '.md');
  const d = await direct({ rules, absPath: abs, validate: stubValidate() });
  assert.deepStrictEqual(orgRows(d.rows).map((x) => x.result), ['not-run', 'not-run']);
  assert.deepStrictEqual(d.outcome.orgBlocking || [], []);
  assert.deepStrictEqual(d.outcome.orgFailed || [], []);
  assert.strictEqual(d.outcome.orgNotJudged.length, 2);
});
test('T41 AC7 an artefact over 1 MB: not-run, and the notice says not judged', async () => {
  const big = 'x'.repeat(1048577);
  const rules = rulesFromText(v2([FAILING('discovery', 'blk-one', 'block')]));
  const abs = path.join(tmpRoot, writeFile('big-' + (++seq) + '.md', big));
  const d = await direct({ rules, absPath: abs });
  assert.strictEqual(orgRows(d.rows)[0].result, 'not-run');
  assert.deepStrictEqual(d.outcome.orgBlocking || [], []);
  assert.ok(results.needsNotice(d.outcome));
  const html = results.renderGateNotice(d.outcome, '/journey');
  assert.ok(/not judged/.test(html) && html.indexOf('blk-one') !== -1, html);
});
test('T41b AC7 a block check that is not judged does not refuse the move (the story: never blocks)', async () => {
  const r = await confirmWeb({ read: fileOut(v2([FAILING('discovery', 'blk-one', 'block')])), artefact: 'x'.repeat(1048577) });
  assert.notStrictEqual(r.status, 422, r.text);
});
test('T42 AC7 a validator error of the platform is unchanged: no added rows', async () => {
  const d = await direct({ rules: rulesFromText(v2([FAILING('discovery', 'x-check', 'block')])), validate: () => { throw new Error('validator broke'); } });
  assert.strictEqual(d.outcome.validatorError, true);
  assert.strictEqual(d.rows.length, 0);
});
test('T43 AC7 a not-run detail is in the notice only, not in any column', async () => {
  const rules = rulesFromText(v2([FAILING('discovery', 'blk-one', 'warn')]));
  const abs = path.join(tmpRoot, 'missing-' + (++seq) + '.md');
  const d = await direct({ rules, absPath: abs });
  const detail = d.outcome.orgNotJudged[0].detail;
  assert.ok(detail && /Not judged/.test(detail));
  d.rows.forEach((x) => Object.keys(x).forEach((k) => assert.ok(String(x[k]).indexOf(detail) === -1, k)));
});
test('T43b a judge that throws and an invalid name are handled: not-run rows, no crash', async () => {
  const rules = rulesFromText(v2([PASSING('discovery', 'good-one')]));
  rules.addedChecks.push({ name: 'Bad Name', stage: 'discovery', type: 'text-present', text: 'x', mode: 'block', message: null });
  const d = await direct({ rules });
  assert.strictEqual(d.outcome.ran, true);
  assert.deepStrictEqual(orgRows(d.rows).map((x) => x.check_id), ['org-check:good-one']);
  assert.strictEqual(d.outcome.orgSkipped, 1);
  assert.deepStrictEqual(d.outcome.orgBlocking || [], []);
});

// -- AC8: rejections stored; message, text and description not ---------------
test('T44 AC8 a rejected added check type is recorded with its reason and given value', async () => {
  const text = v2([entry('good-one', 'discovery', 'text-present', '#', 'warn'), entry('bad-type', 'discovery', 'regex', '.*', 'warn')]);
  const d = await direct({ rules: rulesFromText(text) });
  const rej = applied(d.rows[0]).rejections.find((x) => x.setting === 'addedChecks[1].type');
  assert.ok(rej, JSON.stringify(applied(d.rows[0]).rejections));
  assert.strictEqual(rej.given, 'regex');
  assert.ok(rej.reason);
});
test('T45 AC8 the given value of a rejection ending .message or .description is stored as null', async () => {
  const longMsg = 'MESSAGE-CANARY-' + 'm'.repeat(300);
  const text = v2([Object.assign(entry('msg-bad', 'discovery', 'text-present', '#'), { message: longMsg }),
    Object.assign(entry('desc-bad', 'discovery', 'text-present', '#'), { description: 'DESCRIPTION-CANARY' })], {});
  const rules = rulesFromText(text);
  const settings = rules.rejections.map((x) => x.setting);
  assert.ok(settings.some((s) => /\.message$/.test(s)), settings.join(','));
  const ci = rulesFromText(v2([], { ciChecks: [Object.assign({}, ciEntry, { description: 'x'.repeat(400) })] }));
  const both = Object.assign({}, rules, { rejections: rules.rejections.concat(ci.rejections) });
  const d = await direct({ rules: both });
  const stored = applied(d.rows[0]).rejections;
  stored.filter((x) => /\.(message|description)$/.test(x.setting)).forEach((x) => assert.strictEqual(x.given, null, x.setting));
  assert.ok(stored.filter((x) => /\.(message|description)$/.test(x.setting)).length >= 2, JSON.stringify(stored.map((x) => x.setting)));
});
test('T46 AC8 no stored column or log line holds an added check message, text or description', async () => {
  logged.length = 0;
  const CANARY = 'TEXT-CANARY-9f3';
  const MSG = 'MESSAGE-CANARY-7b1';
  const text = v2([entry('canary-check', 'discovery', 'text-present', CANARY, 'warn', MSG)]);
  const r = await confirmWeb({ read: fileOut(text) });
  const stored = JSON.stringify(r.rows);
  assert.ok(stored.indexOf(MSG) === -1, 'message not stored');
  assert.ok(stored.indexOf(CANARY) === -1, 'text not stored');
  assert.ok(logged.join('\n').indexOf(MSG) === -1 && logged.join('\n').indexOf(CANARY) === -1, 'not logged');
});
test('T47 AC8 a given value over 100 characters is cut to 100', async () => {
  const long = 'q'.repeat(150);
  const text = v2([entry('bad-type', 'discovery', long, 'x')]);
  const d = await direct({ rules: rulesFromText(text) });
  const rej = applied(d.rows[0]).rejections.find((x) => /\.type$/.test(x.setting));
  assert.strictEqual(Array.from(rej.given).length, 100);
});
test('T47b AC8 an empty-string message is treated like null in the notice (the default sentence is shown)', async () => {
  const rules = rulesFromText(v2([FAILING('discovery', 'empty-msg', 'warn', '')]));
  const d = await direct({ rules });
  const html = results.renderGateNotice(d.outcome, '/journey');
  assert.ok(html.indexOf("Your organisation's check empty-msg did not pass: Text not found: ZZ-NOT-IN-ANY-ARTEFACT") !== -1, html);
});

// -- AC9: two organisations -----------------------------------------------------
test('T48 AC9 (wiring) two organisations through the real resolver and runner record different rows', async () => {
  const run = async (tenant) => {
    const store = recordingStore();
    const out = await confirmWebWithReader(tenant, store, async (x) => fileOut(x.owner === 'acme' ? v2([FAILING('discovery', 'acme-only', 'warn', 'Acme message')]) : v2([PASSING('discovery', 'beta-only', 'warn')])));
    return out;
  };
  const ra = await run(T1);
  const rb = await run(T2);
  assert.deepStrictEqual(orgRows(ra.rows).map((x) => x.check_id), ['org-check:acme-only']);
  assert.deepStrictEqual(orgRows(rb.rows).map((x) => x.check_id), ['org-check:beta-only']);
  assert.ok(orgRows(ra.rows)[0].result === 'fail' && orgRows(rb.rows)[0].result === 'pass');
  assert.notStrictEqual(ra.rows[0].rule_file_hash, rb.rows[0].rule_file_hash);
  assert.ok(ra.rows.every((x) => x.tenant_id === 't1') && rb.rows.every((x) => x.tenant_id === 't2'));
});
async function confirmWebWithReader(tenant, store, readFn) {
  // Same as confirmWeb, with a reader that sees which repository was asked for.
  const origSet = reader.setReadTenantRulesFile;
  let used = false;
  reader.setReadTenantRulesFile = function () { used = true; return origSet.call(reader, readFn); };
  try {
    const out = await confirmWeb({ tenant, store, read: { outcome: 'no-file' }, accept: 'text/html' });
    assert.ok(used);
    return out;
  } finally { reader.setReadTenantRulesFile = origSet; }
}
test('T49 AC9 the notice and the refusal of one organisation never mention the other organisation\'s check', async () => {
  const run = (tenant) => confirmWebWithReader(tenant, recordingStore(), async (x) => fileOut(x.owner === 'acme'
    ? v2([FAILING('discovery', 'acme-only', 'block', 'Acme message')]) : v2([FAILING('discovery', 'beta-only', 'warn', 'Beta message')])));
  const a = await run(T1);
  const b = await run(T2);
  assert.strictEqual(a.status, 422);
  assert.ok(a.text.indexOf('acme-only') !== -1 && a.text.indexOf('beta-only') === -1);
  assert.strictEqual(b.status, 303);
  assert.ok(b.page.indexOf('beta-only') !== -1 && b.page.indexOf('acme-only') === -1);
});

// -- AC10: a store that cannot save -------------------------------------------
test('T50 AC10 a store that throws: the Not recorded notice and no crash', async () => {
  const r = await confirmWeb({ read: fileOut(v2([FAILING('discovery', 'wrn-one', 'warn')])), store: recordingStore({ fail: true }), accept: 'text/html' });
  assert.strictEqual(r.status, 303);
  assert.ok(/Not recorded/.test(r.page), r.page);
  assert.ok(r.page.indexOf('wrn-one') !== -1, 'the added failure is still shown');
});
test('T51 AC10 with a failing store a block failure still refuses', async () => {
  const r = await confirmWeb({ read: fileOut(v2([FAILING('discovery', 'blk-one', 'block')])), store: recordingStore({ fail: true }) });
  assert.strictEqual(r.status, 422, r.text);
  assert.strictEqual(r.body.source, 'organisation-check');
});
test('T52 AC10 an unwired store outside test mode: the checks run and the person is told', async () => {
  const fresh = (() => { const key = require.resolve(RESULTS_PATH); const saved = require.cache[key]; delete require.cache[key]; const m = require(RESULTS_PATH); require.cache[key] = saved; return m; })();
  const was = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  let out;
  try {
    const abs = path.join(tmpRoot, writeFile('unwired-' + (++seq) + '.md', PASS.discovery));
    out = await quietly(() => fresh.runAndRecord({ stage: 'discovery', absPath: abs, repoRoot: tmpRoot, validate: stubValidate(), rules: rulesFromText(v2([FAILING('discovery', 'x-check', 'block')])), tenantId: 't1', featureSlug: 'f', actor: 'a' }));
  } finally { if (was === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = was; }
  assert.strictEqual(out.ran, true);
  assert.strictEqual(out.recorded, false);
  assert.ok(out.orgBlocking.length === 1);
});

// -- AC11: time ----------------------------------------------------------------
test('T53 AC11 ten added checks over a 1 MB artefact add little time (hang guard of one second)', async () => {
  const body = 'line of text\n'.repeat(Math.floor(1000000 / 13));
  const abs = path.join(tmpRoot, writeFile('perf-' + (++seq) + '.md', body));
  const entries = [];
  const types = ['heading-present', 'text-present', 'text-absent', 'field-filled'];
  for (let i = 0; i < 10; i++) entries.push(entry('perf-check-' + i, 'discovery', types[i % 4], 'Security ' + i, 'warn'));
  const rulesWith = rulesFromText(v2(entries));
  assert.strictEqual(rulesWith.addedChecks.length, 10);
  const rulesWithout = rulesNoChecks('file');
  const time = async (rules) => { let best = Infinity; for (let i = 0; i < 3; i++) { const t = process.hrtime.bigint(); await direct({ rules, absPath: abs }); best = Math.min(best, Number(process.hrtime.bigint() - t) / 1e6); } return best; };
  const withMs = await time(rulesWith);
  const withoutMs = await time(rulesWithout);
  assert.ok(withMs - withoutMs < 1000, 'added ' + (withMs - withoutMs) + ' ms');
});

// -- Independent review additions (mutation survivors) -----------------------
// A fresh copy of the results module whose judge is replaced, so the calls to it can be counted and ordered. The original cache entry is put back.
function withSpiedJudge(replacement, fn) {
  const addedPath = require.resolve(path.join(root, 'src/enforcement/added-checks.js'));
  const addedMod = require(addedPath);
  const origJudge = addedMod.evaluateAddedChecks;
  const key = require.resolve(RESULTS_PATH);
  const origEntry = require.cache[key];
  const calls = [];
  addedMod.evaluateAddedChecks = function () { calls.push(Array.prototype.slice.call(arguments)); return replacement.apply(null, arguments); };
  delete require.cache[key];
  let fresh;
  try { fresh = require(RESULTS_PATH); } finally { addedMod.evaluateAddedChecks = origJudge; }
  return Promise.resolve(fn(fresh, calls)).finally(() => { require.cache[key] = origEntry; });
}
test('T58 review: the judge is called once per stage with all the stage entries, after the platform validator', async () => {
  const rules = rulesFromText(v2([PASSING('discovery', 'aa-one'), PASSING('discovery', 'bb-two'), FAILING('discovery', 'cc-three', 'warn')]));
  const order = [];
  await withSpiedJudge((text, stage, entries) => { order.push('judge'); return realJudge(text, stage, entries); }, async (fresh, calls) => {
    const store = recordingStore();
    fresh.setStore(store);
    const abs = path.join(tmpRoot, writeFile('spy-' + (++seq) + '.md', PASS.discovery));
    await fresh.runAndRecord({ stage: 'discovery', absPath: abs, repoRoot: tmpRoot, validate: () => { order.push('validate'); return { exitCode: 0, checks: [{ name: 'p1', result: 'pass', detail: '' }] }; }, rules, tenantId: 't1', featureSlug: 'f', storyId: 's1', actor: 'alice' });
    assert.strictEqual(calls.length, 1, 'one call for three entries');
    assert.deepStrictEqual(calls[0][2].map((e) => e.name), ['aa-one', 'bb-two', 'cc-three']);
    assert.deepStrictEqual(order, ['validate', 'judge']);
    assert.strictEqual(store.inserts.length, 1);
  });
});
const realJudge = require(path.join(root, 'src/enforcement/added-checks.js')).evaluateAddedChecks;
test('T59 review: a judge that throws gives not-run rows, never a failure and never a refusal, even for a block check', async () => {
  const rules = rulesFromText(v2([FAILING('discovery', 'aa-one', 'block'), PASSING('discovery', 'bb-two', 'block')]));
  await withSpiedJudge(() => { throw new Error('judge fault'); }, async (fresh) => {
    const store = recordingStore();
    fresh.setStore(store);
    const abs = path.join(tmpRoot, writeFile('throw-' + (++seq) + '.md', PASS.discovery));
    const outcome = await fresh.runAndRecord({ stage: 'discovery', absPath: abs, repoRoot: tmpRoot, validate: stubValidate(), rules, tenantId: 't1', featureSlug: 'f', storyId: 's1', actor: 'alice' });
    const rows = [].concat.apply([], store.inserts).filter((r) => /^org-check:/.test(r.check_id));
    assert.deepStrictEqual(rows.map((r) => [r.check_id, r.result, r.mode]), [['org-check:aa-one', 'not-run', 'block'], ['org-check:bb-two', 'not-run', 'block']]);
    assert.deepStrictEqual(outcome.orgFailed, []);
    assert.strictEqual(fresh.orgRefuses(outcome, 'discovery'), false);
    assert.ok(/not judged/.test(fresh.renderGateNotice(outcome, '/x')), 'the notice says not judged');
  });
});
test('T60 review: an unreadable artefact gives not-run rows only for the entries of this stage, each with its own mode', async () => {
  const rules = rulesFromText(v2([FAILING('discovery', 'aa-one', 'block'), FAILING('definition', 'bb-other', 'block')]));
  const d = await direct({ rules, absPath: path.join(tmpRoot, 'no-such-dir', 'gone.md') });
  assert.deepStrictEqual(orgRows(d.rows).map((r) => [r.check_id, r.result, r.mode]), [['org-check:aa-one', 'not-run', 'block']]);
  assert.strictEqual(d.outcome.orgBlocking.length, 0);
});
test('T61 review: rules in any state but file never run an added check, whatever lists they hold', async () => {
  const rules = rulesFromText(v2([FAILING('discovery', 'aa-one', 'block')]));
  rules.state = 'malformed';
  const d = await direct({ rules });
  assert.deepStrictEqual(orgRows(d.rows), []);
  assert.deepStrictEqual(d.outcome.orgBlocking, []);
});
test('T62 review: an entry with no mode is a warning, and a very long message is cut in the notice and in the refusal', async () => {
  const rules = rulesFromText(v2([FAILING('discovery', 'aa-one')]));
  delete rules.addedChecks[0].mode;
  rules.addedChecks.push({ name: 'bb-long', stage: 'discovery', type: 'text-present', text: 'ZZ-ABSENT', mode: 'block', message: 'x'.repeat(2000) });
  const d = await direct({ rules });
  const one = d.outcome.orgFailed.find((c) => c.name === 'aa-one');
  assert.strictEqual(one.mode, 'warn');
  assert.deepStrictEqual(d.outcome.orgBlocking.map((c) => c.name), ['bb-long']);
  const notice = results.renderGateNotice(d.outcome, '/x');
  assert.ok(notice.indexOf('x'.repeat(501)) === -1 && notice.indexOf('x'.repeat(500)) !== -1, 'notice cut to 500');
  const res = makeRes();
  await results.sendOrgRefusal({ headers: { accept: 'application/json' } }, res, d.outcome, async () => '');
  const body = JSON.parse(res._text);
  assert.ok(body.checks[0].message.length === 500);
  assert.ok(body.detail.indexOf('x'.repeat(501)) === -1);
});
test('T63 review: at the definition of ready, platform and block added checks both failing sends the platform refusal and still saves the added failure', async () => {
  const r = await confirmWeb({ stage: 'definition-of-ready', validate: () => ({ exitCode: 1, stderr: 'H2 FAIL: stub platform failure', checks: [{ name: 'H2', result: 'fail', detail: 'stub platform failure' }] }), read: fileOut(v2([FAILING('definition-of-ready', 'must-have', 'block', 'Add it')])), accept: 'application/json' });
  assert.strictEqual(r.status, 422, r.text);
  assert.ok(r.body.source === undefined && r.body.exitCode !== undefined, 'the platform refusal shape: ' + r.text);
  assert.ok(r.body.detail.indexOf('must-have') === -1);
  assert.ok(orgRows(r.rows).some((x) => x.result === 'fail' && x.mode === 'block'), 'the added failure is saved');
});

// -- Hygiene -------------------------------------------------------------------
test('T54 the check list stays true after the journey.js edit', () => {
  const r = spawnSync(process.execPath, [path.join(root, 'scripts/check-gate-list.js')], { cwd: root, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
});
test('T55 the validator does not run the added checks (they run in runAndRecord, after the validator)', () => {
  // Owner decision 2026-12-22. The earlier form of this test compared cli-outer-loop.js with origin/master, which failed for any later branch that edits the validator for its own reasons.
  const src = fs.readFileSync(path.join(root, 'src/enforcement/cli-outer-loop.js'), 'utf8');
  assert.ok(!/require\([^)]*added-check/.test(src), 'cli-outer-loop.js requires the added-checks judge');
});
test('T57 the new code writes no log line holding added check text', () => {
  const src = fs.readFileSync(RESULTS_PATH, 'utf8');
  const code = src.split('\n').filter((l) => /console\.(log|info|warn|error)/.test(l));
  code.forEach((l) => assert.ok(!/orgFailed|orgNotJudged|addedChecks|message/.test(l), l));
});

(async () => {
  let passed = 0; let failed = 0;
  for (const t of tests) {
    try { await t.fn(); passed++; console.log('  PASS: ' + t.name); } catch (err) { failed++; console.log('  FAIL: ' + t.name + '\n       ' + String(err && err.stack || err).split('\n').slice(0, 4).join('\n       ')); }
  }
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
