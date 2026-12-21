'use strict';
// check-gac-s4-web-check-results.js
// gac-s4: the web confirm step runs the rule checks for the discovery, benefit metric, definition, test plan and
// definition of ready stages and saves every result. Plain Node, no framework. Run: node tests/check-gac-s4-web-check-results.js

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync, spawn } = require('child_process');

const root = path.resolve(__dirname, '..');
const JOURNEY_PATH = path.join(root, 'src/web-ui/routes/journey.js');
const JOURNEY_STORE_PATH = path.join(root, 'src/web-ui/modules/journey-store.js');
const RESULTS_PATH = path.join(root, 'src/web-ui/modules/gate-check-results.js');
const VALIDATOR_PATH = path.join(root, 'src/enforcement/cli-outer-loop.js');

const dropResults = () => { try { delete require.cache[require.resolve(RESULTS_PATH)]; } catch (_) { /* not written yet */ } };
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

const validate = () => require(VALIDATOR_PATH).validate;
const results = () => require(RESULTS_PATH);
const { createFakeTestDb } = require(path.join(root, 'src/web-ui/adapters/fake-test-db.js'));

// ── Fixture artefacts: one passing and one failing file for each stage ───────

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s4-'));
const writeFile = (rel, content) => {
  const abs = path.join(tmpRoot, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
  return rel;
};

const DISCOVERY_PASS = [
  '# Discovery', '## Problem Statement', 'People cannot see what ran.', '## Who It Affects', 'Leads.',
  '## Why Now', 'The audit.', '## MVP Scope', 'A view.', '## Out of Scope', 'Switching checks to blocking.',
  '## Approved By', 'Hamish King, Platform Owner', '',
].join('\n');
const DISCOVERY_FAIL = DISCOVERY_PASS.replace('The audit.', '');
const BENEFIT_PASS = [
  '# Benefit metrics', '## Tier 1: Product Metrics', '### Metric 1',
  '| **What we measure** | Matches | ', '| **Baseline** | none |', '| **Target** | all |', '| **Measurement method** | audit |', '',
].join('\n');
const BENEFIT_FAIL = '# Benefit metrics\n## Tier 2: Meta\nnothing\n';
const STORY_PASS = [
  '# Story', '## Benefit Linkage', 'Metric 1 moves.', '## Architecture Constraints', 'ADR-013 applies.',
  '## Dependencies', '**Upstream:** gac-s1', '## Acceptance Criteria',
  '**AC1:** Given a, When b, Then c.', '**AC2:** Given a, When b, Then c.', '**AC3:** Given a, When b, Then c.',
  '## Out of Scope', 'Switching checks to blocking.', '## Complexity Rating', '**Rating:** 2', '**Scope stability:** Stable', '',
].join('\n');
const STORY_BAD_SCOPE = STORY_PASS.replace('Switching checks to blocking.', '');
const PLAN_PASS = '# Test plan\n**Story reference:** artefacts/f/stories/s1.md\n## AC Coverage\nAC1 AC2 AC3\n';
const PLAN_FAIL = '# Test plan\n**Story reference:** artefacts/f/stories/s1.md\nAC1 AC2\n';
const DOR_HEADER = [
  '# DoR', '**schemaDepends:** []', '**Story reference:** artefacts/f/stories/s1.md',
  '**Test plan reference:** artefacts/f/test-plans/s1-test-plan.md',
  '**Review artefact:** artefacts/f/review/s1-review-1.md', '',
].join('\n');

function fixtures(story) {
  writeFile('artefacts/f/stories/s1.md', story);
  writeFile('artefacts/f/test-plans/s1-test-plan.md', PLAN_PASS);
  writeFile('artefacts/f/review/s1-review-1.md', 'No findings.\n');
}

const STAGES = {
  discovery:             { gate: 'discovery-approved',    pass: DISCOVERY_PASS, fail: DISCOVERY_FAIL, firstFail: 'why-now',
    names: ['problem-statement', 'who-it-affects', 'why-now', 'mvp-scope', 'out-of-scope', 'approved-by'] },
  'benefit-metric':      { gate: 'benefit-metric-active', pass: BENEFIT_PASS,    fail: BENEFIT_FAIL,    firstFail: 'tier-1-section',
    names: ['tier-1-section', 'metric-subsections', 'metric-fields-populated'] },
  definition:            { gate: 'definition-complete',   pass: STORY_PASS,      fail: STORY_BAD_SCOPE, firstFail: 'out-of-scope',
    names: ['ac-count', 'out-of-scope', 'complexity-rating'] },
  'test-plan':           { gate: 'test-plan-complete',    pass: PLAN_PASS,       fail: PLAN_FAIL,       firstFail: 'ac-coverage',
    names: ['story-reference', 'story-readable', 'ac-coverage'] },
  'definition-of-ready': { gate: 'definition-of-ready',   pass: DOR_HEADER,      fail: DOR_HEADER,      firstFail: 'H4',
    names: ['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'H7', 'H8', 'H8-ext', 'H9'] },
};

// Writes the stage's artefact (and the files it refers to) and returns its path under tmpRoot.
function artefactFor(stage, kind, tag) {
  const def = STAGES[stage];
  if (stage === 'test-plan' || stage === 'definition-of-ready') fixtures(kind === 'pass' ? STORY_PASS : STORY_BAD_SCOPE);
  if (stage === 'test-plan') writeFile('artefacts/f/stories/s1.md', STORY_PASS);
  return writeFile('artefacts/f/' + stage + '-' + kind + (tag || '') + '.md', def[kind]);
}

const run = (stage, kind) => validate()(artefactFor(stage, kind), STAGES[stage].gate, tmpRoot);

// ── Validators return a named result for each check (AC1, AC6, AC7) ──────────

Object.keys(STAGES).forEach((stage) => {
  test('AC1 ' + stage + ': a passing artefact lists every check by its stable name as pass', () => {
    const r = run(stage, 'pass');
    assert.strictEqual(r.exitCode, 0, r.stderr);
    assert.deepStrictEqual(r.checks.map((c) => c.name), STAGES[stage].names);
    assert.deepStrictEqual(r.checks.map((c) => c.result), STAGES[stage].names.map(() => 'pass'));
  });

  test('AC6 ' + stage + ': checks after the first failure are "not-run", never "pass"', () => {
    const r = run(stage, 'fail');
    assert.notStrictEqual(r.exitCode, 0);
    const names = STAGES[stage].names;
    const at = names.indexOf(STAGES[stage].firstFail);
    assert.ok(at !== -1);
    r.checks.forEach((c, i) => {
      assert.strictEqual(c.result, i < at ? 'pass' : i === at ? 'fail' : 'not-run', c.name);
    });
    assert.ok(r.checks[at].detail && r.checks[at].detail.length > 0, 'the failure says what was wrong');
  });
});

test('AC6 a check that does not apply is "not-run": a readiness file with no story reference runs only H1', () => {
  writeFile('artefacts/f/dor-no-story.md', '# DoR with no story header\n');
  const r = validate()('artefacts/f/dor-no-story.md', 'definition-of-ready', tmpRoot);
  assert.strictEqual(r.exitCode, 0);
  assert.strictEqual(r.checks[0].result, 'pass');
  assert.deepStrictEqual(r.checks.slice(1).map((c) => c.result), Array(9).fill('not-run'));
});

test('AC6 a short-track readiness file has H7 "not-run" and no story dependency has H8-ext "not-run"', () => {
  fixtures(STORY_PASS.replace(/## Dependencies[\s\S]*?(?=## Acceptance)/, ''));
  writeFile('artefacts/f/dor-short.md', DOR_HEADER.replace(/\*\*Review artefact:\*\*.*\n/, '') + '**Track:** short\n');
  const r = validate()('artefacts/f/dor-short.md', 'definition-of-ready', tmpRoot);
  assert.strictEqual(r.exitCode, 0, r.stderr);
  const by = Object.fromEntries(r.checks.map((c) => [c.name, c.result]));
  assert.strictEqual(by.H7, 'not-run');
  assert.strictEqual(by['H8-ext'], 'not-run');
  assert.strictEqual(by.H9, 'pass');
});

test('AC7 verdicts, messages and exit codes are what they were (known failing answers)', () => {
  const expect = {
    discovery: [9, 'DISCOVERY FAIL: "Why Now" section body is blank'],
    'benefit-metric': [10, 'BENEFIT_METRIC FAIL: benefit-metric artefact has no "Tier 1: Product Metrics" section'],
    definition: [11, 'DEFINITION_COMPLETE FAIL: "Out of Scope" section body is blank'],
    'test-plan': [12, 'TEST_PLAN_COMPLETE FAIL: AC3 not covered in test plan'],
    'definition-of-ready': [4, 'H4 FAIL: Out of Scope section body is blank'],
  };
  Object.keys(expect).forEach((stage) => {
    const r = run(stage, 'fail');
    assert.strictEqual(r.exitCode, expect[stage][0], stage);
    assert.strictEqual(r.stderr, expect[stage][1], stage);
    assert.strictEqual(r.stdout, '', stage);
  });
});

test('AC7 the results of a path outside the repository and of an unknown gate are unchanged', () => {
  const out = validate()('../outside.md', 'definition-of-ready', tmpRoot);
  assert.strictEqual(out.exitCode, 8);
  const unknown = validate()('artefacts/f/x.md', 'no-such-gate', tmpRoot);
  assert.strictEqual(unknown.exitCode, 8);
  assert.ok(/UNSUPPORTED_GATE/.test(unknown.stderr));
});

test('the branch complete and definition of done validators also name their checks', () => {
  writeFile('artefacts/f/bc.json', JSON.stringify({ prUrl: '', verifyStatus: 'passed' }));
  const bc = validate()('artefacts/f/bc.json', 'branch-complete', tmpRoot);
  assert.notStrictEqual(bc.exitCode, 0);
  assert.deepStrictEqual(bc.checks.map((c) => c.result), ['pass', 'fail', 'not-run', 'not-run']);
  writeFile('artefacts/f/dod.md', '# DoD\n');
  const dod = validate()('artefacts/f/dod.md', 'definition-of-done', tmpRoot);
  assert.deepStrictEqual(dod.checks.map((c) => c.result), ['fail', 'not-run']);
});

// ── Modes file (AC2, AC3) ────────────────────────────────────────────────────

test('AC2 AC3 the modes file holds warn for four stages and block for definition of ready', () => {
  const read = results().readCheckModes(path.join(root, 'governance/check-modes.json'));
  assert.strictEqual(read.failedClosed, false);
  assert.deepStrictEqual(read.modes, {
    discovery: 'warn', 'benefit-metric': 'warn', definition: 'warn', 'test-plan': 'warn', 'definition-of-ready': 'block',
  });
});

test('AC3 a missing, malformed or incomplete modes file fails closed: every stage blocks, and it says so', () => {
  const bad = (name, content) => {
    const file = path.join(tmpRoot, name);
    if (content !== null) fs.writeFileSync(file, content, 'utf8');
    return results().readCheckModes(file);
  };
  [bad('absent-modes.json', null), bad('broken-modes.json', '{ not json'), bad('partial-modes.json', '{"stages":{"discovery":"warn"}}'),
    bad('wrong-modes.json', '{"stages":{"discovery":"maybe","benefit-metric":"warn","definition":"warn","test-plan":"warn","definition-of-ready":"block"}}'),
  ].forEach((r) => {
    assert.strictEqual(r.failedClosed, true);
    assert.ok(r.problem && /check-modes/.test(r.problem), 'it says why');
    Object.keys(STAGES).forEach((stage) => assert.strictEqual(r.modes[stage], 'block', stage));
  });
});

// ── The results store (AC1, AC8, constraint 5, security, audit) ──────────────

const rowsFor = (stage, kind, extra) => results().buildRows(Object.assign({
  checks: run(stage, kind).checks, mode: 'warn', tenantId: 't1', featureSlug: 'feat', storyId: 's1', stage, actor: 'alice',
}, extra || {}));

test('AC8 an unwired store throws instead of returning an empty list', async () => {
  const fresh = (() => { dropResults(); return require(RESULTS_PATH); })();
  assert.strictEqual(fresh.isWired(), false);
  await assert.rejects(() => fresh.saveResults(rowsFor('discovery', 'pass')), /Adapter not wired/);
  await assert.rejects(() => fresh.readResults({ tenantId: 't1', featureSlug: 'feat' }), /Adapter not wired/);
});

test('AC1 each saved row carries name, result, mode, rule version, actor, time, tenant, feature, story and stage', async () => {
  const pool = createFakeTestDb();
  results().wireGateCheckResults(pool);
  await results().saveResults(rowsFor('discovery', 'fail'));
  const rows = await results().readResults({ tenantId: 't1', featureSlug: 'feat' });
  assert.strictEqual(rows.length, 6);
  rows.forEach((r) => {
    ['id', 'tenant_id', 'feature_slug', 'story_id', 'stage', 'check_id', 'result', 'mode', 'rule_version', 'actor', 'recorded_at']
      .forEach((k) => assert.ok(r[k] !== undefined && r[k] !== null && r[k] !== '', k + ' is set'));
    assert.strictEqual(r.actor, 'alice');
    assert.strictEqual(r.mode, 'warn');
    assert.ok(!Number.isNaN(Date.parse(r.recorded_at)));
  });
  assert.deepStrictEqual(rows.map((r) => r.result), ['pass', 'pass', 'fail', 'not-run', 'not-run', 'not-run']);
});

test('AC1 the rule version changes when the validator source changes, and is the real validator\'s otherwise', () => {
  const a = path.join(tmpRoot, 'v1.js'); const b = path.join(tmpRoot, 'v2.js');
  fs.writeFileSync(a, 'module.exports = 1;\n'); fs.writeFileSync(b, 'module.exports = 2;\n');
  assert.notStrictEqual(results().ruleVersionOf(a), results().ruleVersionOf(b));
  assert.strictEqual(results().ruleVersionOf(a), results().ruleVersionOf(a));
  assert.strictEqual(results().ruleVersion(), results().ruleVersionOf(VALIDATOR_PATH));
  assert.ok(/^[0-9a-f]{12}$/.test(results().ruleVersion()));
});

test('constraint 5 results are only added: confirming twice leaves two sets, and only INSERT and SELECT are ever issued', async () => {
  const issued = [];
  const pool = createFakeTestDb();
  const spy = { query: (sql, params) => { issued.push(String(sql).trim().split(/\s+/)[0].toUpperCase()); return pool.query(sql, params); } };
  results().wireGateCheckResults(spy);
  await results().saveResults(rowsFor('discovery', 'pass'));
  await results().saveResults(rowsFor('discovery', 'pass'));
  const rows = await results().readResults({ tenantId: 't1', featureSlug: 'feat' });
  assert.strictEqual(rows.length, 12);
  assert.strictEqual(new Set(rows.map((r) => r.id)).size, 12);
  const writes = issued.filter((w) => w !== 'SELECT' && w !== 'CREATE' && w !== 'ALTER');
  assert.deepStrictEqual([...new Set(writes)], ['INSERT']);
  assert.strictEqual(issued.filter((w) => w === 'UPDATE' || w === 'DELETE').length, 0);
});

test('security one tenant cannot read another tenant\'s results', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  await results().saveResults(rowsFor('discovery', 'pass', { tenantId: 'tenant-a' }));
  await results().saveResults(rowsFor('discovery', 'fail', { tenantId: 'tenant-b' }));
  const a = await results().readResults({ tenantId: 'tenant-a', featureSlug: 'feat' });
  const b = await results().readResults({ tenantId: 'tenant-b', featureSlug: 'feat' });
  assert.ok(a.length === 6 && a.every((r) => r.tenant_id === 'tenant-a'));
  assert.ok(b.length === 6 && b.every((r) => r.tenant_id === 'tenant-b'));
  assert.ok(a.every((r) => r.result === 'pass') && b.some((r) => r.result === 'fail'));
  await assert.rejects(() => results().readResults({ featureSlug: 'feat' }), /tenant/i);
  await assert.rejects(() => results().saveResults(rowsFor('discovery', 'pass', { tenantId: '' })), /tenant/i);
});

test('the migration creates the append-only table', async () => {
  const sql = [];
  await results().migrateGateCheckResultsSchema({ query: (s) => { sql.push(String(s)); return Promise.resolve({ rows: [] }); } });
  const text = sql.join('\n').replace(/\s+/g, ' ');
  assert.ok(/CREATE TABLE IF NOT EXISTS gate_check_results/.test(text));
  ['id UUID PRIMARY KEY', 'tenant_id', 'feature_slug', 'story_id', 'stage', 'check_id', 'result', 'mode', 'rule_version', 'actor', 'recorded_at TIMESTAMPTZ']
    .forEach((c) => assert.ok(text.indexOf(c) !== -1, c));
});

// ── The web confirm step (AC1 to AC6) ────────────────────────────────────────

function freshJourney() {
  delete require.cache[require.resolve(JOURNEY_PATH)];
  delete require.cache[require.resolve(JOURNEY_STORE_PATH)];
  return { journey: require(JOURNEY_PATH), store: require(JOURNEY_STORE_PATH) };
}

function makeRes() {
  const res = { _status: null, _headers: {}, _body: '' };
  res.writeHead = (status, headers) => { res._status = status; Object.assign(res._headers, headers || {}); };
  res.setHeader = (k, v) => { res._headers[k] = v; };
  res.end = (body) => { res._body += body || ''; };
  return res;
}

// Confirms `stage` for a new journey owned by `tenantId`, using the real validator, and returns what came back.
async function confirm(stage, kind, opts) {
  opts = opts || {};
  const { journey, store } = opts.fresh || freshJourney();
  if (!opts.fresh) store._clear();
  const feature = opts.feature || 'feat';
  const j = store.createJourney(feature);
  store.setStoryList(j.journeyId, ['s1']);
  const sid = 'sid-' + Math.random();
  store.setActiveSession(j.journeyId, sid, stage);
  const rel = artefactFor(stage, kind, opts.tag);
  journey.setJourneyStoreModule(store);
  journey.setRegisterHtmlSession(() => {});
  journey.setLinkSessionToJourney(() => {});
  journey.setRepoRoot(tmpRoot);
  journey.setGetHtmlSession((s) => (s === sid
    ? { skillName: stage, done: true, artefactPath: rel, artefactContent: fs.readFileSync(path.join(tmpRoot, rel), 'utf8'), journeyId: j.journeyId, turns: [], systemPrompt: 't' }
    : null));
  journey.setValidate(opts.validate || validate());
  journey.setPipelineStateWriter(() => {});
  journey.setWriteTrace(() => {});
  // A browser form post asks for a page; a scripted caller sends no Accept (opts.accept = null) or something else.
  const accept = opts.accept === undefined ? 'text/html,application/xhtml+xml' : opts.accept;
  const req = { session: { accessToken: 'tok', userId: 1, login: opts.login || 'alice', tenantId: opts.tenantId || 't1', csrfToken: 'c' }, headers: accept === null ? {} : { accept }, params: { journeyId: j.journeyId }, body: { _csrf: 'c' } };
  const res = makeRes();
  await journey.handlePostGateConfirm(req, res);
  // Post-redirect-get: a notice is shown on the page the confirm redirects to, never as the answer to the POST.
  let page = null;
  if (res._status === 303 && /\/gate-notice$/.test(res._headers.Location || '')) {
    page = makeRes();
    await journey.handleGetGateNotice(req, page);
  }
  return { res, page, req, journeyId: j.journeyId, journey, store };
}

const noticeUrl = (journeyId) => '/journey/' + journeyId + '/gate-notice';

const read = (tenantId, feature) => results().readResults({ tenantId: tenantId || 't1', featureSlug: feature || 'feat' });

test('AC2 a failing warns-only check lets the stage continue, is announced, and is saved', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  const { res, page, journeyId } = await confirm('discovery', 'fail');
  assert.strictEqual(res._status, 303, 'the POST still redirects (post-redirect-get)');
  assert.strictEqual(res._headers.Location, noticeUrl(journeyId));
  assert.strictEqual(page._status, 200);
  assert.ok(/role="alert"/.test(page._body), 'announced by role');
  assert.ok(/Warning:/.test(page._body), 'and by text, not colour alone');
  assert.ok(/why-now/.test(page._body), 'names the failed check');
  const cont = /href="(\/skills\/benefit-metric\/sessions\/[^"]+\/chat)"/.exec(page._body);
  assert.ok(cont, 'the person can continue to the next stage');
  const rows = await read();
  assert.ok(rows.some((r) => r.check_id === 'why-now' && r.result === 'fail' && r.mode === 'warn'));
  assert.ok(rows.filter((r) => r.result === 'not-run').length === 3);
});

test('AC1 a passing stage redirects as before and saves one passing row for each check', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  const { res } = await confirm('discovery', 'pass');
  assert.strictEqual(res._status, 303);
  assert.ok(/^\/skills\/benefit-metric\/sessions\//.test(res._headers.Location));
  const rows = await read();
  assert.deepStrictEqual(rows.map((r) => r.check_id), STAGES.discovery.names);
  assert.ok(rows.every((r) => r.result === 'pass' && r.actor === 'alice' && r.stage === 'discovery' && r.story_id === 's1' && r.feature_slug === 'feat'));
});

['benefit-metric', 'definition', 'test-plan'].forEach((stage) => {
  test('AC1 AC2 ' + stage + ' runs in warn mode: a failure advances with a warning and is saved', async () => {
    results().wireGateCheckResults(createFakeTestDb());
    const { res, page } = await confirm(stage, 'fail');
    assert.strictEqual(res._status, 303, stage);
    assert.ok(page && /role="alert"/.test(page._body) && /Warning:/.test(page._body));
    const rows = await read();
    assert.strictEqual(rows.length, STAGES[stage].names.length);
    assert.ok(rows.some((r) => r.result === 'fail' && r.mode === 'warn' && r.stage === stage));
  });
});

test('AC3 a definition of ready failure still blocks with the same 422 body, and its results are still saved', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  const expected = run('definition-of-ready', 'fail');
  const { res } = await confirm('definition-of-ready', 'fail', { accept: null });
  assert.strictEqual(res._status, 422);
  const body = JSON.parse(res._body);
  assert.deepStrictEqual({ error: body.error, exitCode: body.exitCode, detail: body.detail }, { error: 'validation-failed', exitCode: expected.exitCode, detail: expected.stderr });
  const rows = await read();
  assert.deepStrictEqual(rows.map((r) => r.check_id), STAGES['definition-of-ready'].names);
  assert.strictEqual(rows.find((r) => r.check_id === 'H4').result, 'fail');
  assert.strictEqual(rows.find((r) => r.check_id === 'H4').mode, 'block');
  assert.strictEqual(rows.find((r) => r.check_id === 'H5').result, 'not-run');
});

test('AC3 a passing definition of ready confirms as before and is saved in block mode', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  const { res } = await confirm('definition-of-ready', 'pass');
  assert.notStrictEqual(res._status, 422);
  const rows = await read();
  assert.ok(rows.length === 10 && rows.every((r) => r.result === 'pass' && r.mode === 'block'));
});

test('AC3 a stage whose mode is block (a modes file that could not be read) refuses a failing check with 422', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  results().setModesPath(path.join(tmpRoot, 'no-such-modes.json'));
  try {
    const { res } = await confirm('discovery', 'fail');
    assert.strictEqual(res._status, 422);
    const body = JSON.parse(res._body);
    assert.strictEqual(body.error, 'validation-failed');
    assert.ok(/modes file could not be read/.test(body.detail), 'it says the modes file was the reason');
    assert.ok(/already recorded as complete/.test(body.detail), 'it says the stage was already recorded as complete');
    assert.ok((await read()).some((r) => r.result === 'fail' && r.mode === 'block'));
  } finally { results().setModesPath(null); }
});

test('AC4 when saving fails the person is told, and no check is shown as passed', async () => {
  results().setStore({ insert: async () => { throw new Error('db down'); }, select: async () => [] });
  const { res, page } = await confirm('discovery', 'pass');
  assert.strictEqual(res._status, 303);
  assert.strictEqual(page._status, 200);
  assert.ok(/role="alert"/.test(page._body));
  assert.ok(/not recorded/i.test(page._body));
  assert.ok(!/passed?\b/i.test(page._body.replace(/<a [^>]*>/g, '')), 'nothing says a check passed');
  STAGES.discovery.names.forEach((n) => assert.ok(page._body.indexOf(n) === -1, n + ' is not listed'));
  assert.ok(/href="\/skills\/benefit-metric\/sessions\//.test(page._body), 'the person can still continue');
  assert.ok(page._body.indexOf('db down') === -1, 'the database message is not shown');
});

test('M1 refreshing the notice page saves nothing more; only a new confirm adds rows', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  const { page, req, journey, journeyId } = await confirm('discovery', 'fail');
  const before = (await read()).length;
  for (let i = 0; i < 3; i++) {
    const again = makeRes();
    await journey.handleGetGateNotice(req, again);
    assert.strictEqual(again._status, 200);
    assert.strictEqual(again._body, page._body);
  }
  assert.strictEqual((await read()).length, before);
  const other = makeRes();
  await journey.handleGetGateNotice(Object.assign({}, req, { params: { journeyId: 'someone-elses-journey' } }), other);
  assert.strictEqual(other._status, 303, 'another journey has no notice here');
  assert.ok(!/gate-notice/.test(other._headers.Location || ''));
  assert.ok(journeyId);
});

test('M1 the notice never redirects anywhere but a path on this site', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  const { req, journey } = await confirm('discovery', 'fail');
  req.session.gateNotice.next = '//evil.example/steal';
  const page = makeRes();
  await journey.handleGetGateNotice(req, page);
  assert.ok(page._body.indexOf('evil.example') === -1);
  assert.ok(/href="\/journey"/.test(page._body));
  req.session.gateNotice.next = 'https://evil.example/';
  const page2 = makeRes();
  await journey.handleGetGateNotice(req, page2);
  assert.ok(page2._body.indexOf('evil.example') === -1);
});

test('L1 hostile text in the artefact is escaped in the notice', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  const hostile = '# Test plan\n**Story reference:** artefacts/f/<svg/onload=alert(1)>.md\n';
  const { journey, store } = freshJourney();
  store._clear();
  const j = store.createJourney('feat');
  const sid = 'sid-hostile';
  store.setActiveSession(j.journeyId, sid, 'test-plan');
  const rel = writeFile('artefacts/f/hostile-plan.md', hostile);
  journey.setJourneyStoreModule(store); journey.setRegisterHtmlSession(() => {}); journey.setLinkSessionToJourney(() => {}); journey.setRepoRoot(tmpRoot);
  journey.setGetHtmlSession((s) => (s === sid ? { skillName: 'test-plan', done: true, artefactPath: rel, artefactContent: hostile, journeyId: j.journeyId, turns: [], systemPrompt: 't' } : null));
  journey.setValidate(validate()); journey.setPipelineStateWriter(() => {}); journey.setWriteTrace(() => {});
  const req = { session: { accessToken: 'tok', login: '<img src=x onerror=alert(2)>', tenantId: 't1', csrfToken: 'c' }, headers: { accept: 'text/html' }, params: { journeyId: j.journeyId }, body: { _csrf: 'c' } };
  const res = makeRes();
  await journey.handlePostGateConfirm(req, res);
  const page = makeRes();
  await journey.handleGetGateNotice(req, page);
  assert.ok(/TEST_PLAN_COMPLETE FAIL/.test(page._body) || /story-readable|story-reference/.test(page._body), page._body.slice(0, 300));
  assert.ok(page._body.indexOf('<svg/onload') === -1 && page._body.indexOf('<img src=x') === -1, 'raw markup is not in the page');
  assert.ok(page._body.indexOf('&lt;svg/onload') !== -1, 'it is shown as text');
  const html = results().renderGateNotice({ failed: [{ name: '<script>alert(1)</script>', detail: '"><script>x</script>' }], recorded: true }, 'javascript:alert(1)');
  assert.ok(html.indexOf('<script>') === -1);
});

test('AC4 a save failure with a failed check still lists the failure, never a pass', async () => {
  results().setStore({ insert: async () => { throw new Error('db down'); }, select: async () => [] });
  const { page } = await confirm('discovery', 'fail');
  assert.ok(/not recorded/i.test(page._body) && /why-now/.test(page._body));
  assert.ok(!/passed?\b/i.test(page._body));
});

test('AC4 a save failure on definition of ready does not weaken the block', async () => {
  results().setStore({ insert: async () => { throw new Error('db down'); }, select: async () => [] });
  const { res } = await confirm('definition-of-ready', 'fail');
  assert.strictEqual(res._status, 422);
});

test('AC5 the command line and the web give the same result for each check', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  for (const stage of Object.keys(STAGES)) {
    const kind = 'fail';
    const rel = artefactFor(stage, kind, '-cmp');
    const cli = validate()(rel, STAGES[stage].gate, tmpRoot);
    results().wireGateCheckResults(createFakeTestDb());
    await confirm(stage, kind, { feature: 'cmp', tag: '-cmp' });
    const saved = await read('t1', 'cmp');
    assert.deepStrictEqual(saved.map((r) => [r.check_id, r.result]), cli.checks.map((c) => [c.name, c.result]), stage);
  }
});

test('H1 in test mode (NODE_ENV=test) an unwired store skips the checks: a plain redirect, nothing saved', async () => {
  dropResults();
  const was = process.env.NODE_ENV;
  process.env.NODE_ENV = 'test';
  try {
    const { res, page } = await confirm('discovery', 'fail');
    assert.strictEqual(res._status, 303);
    assert.strictEqual(page, null);
  } finally { if (was === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = was; }
});

test('H1 outside test mode an unwired store is never skipped: the person is told, and the log names the adapter', async () => {
  dropResults();
  const was = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  const logged = [];
  const realError = console.error;
  console.error = (...a) => { logged.push(a.join(' ')); };
  try {
    const { res, page } = await confirm('discovery', 'pass');
    assert.strictEqual(res._status, 303);
    assert.ok(page && /role="alert"/.test(page._body) && /not recorded/i.test(page._body));
    assert.ok(!/passed?\b/i.test(page._body.replace(/<a [^>]*>/g, '')));
    assert.ok(logged.some((l) => /Adapter not wired: gateCheckResultsStore/.test(l)), logged.join('|'));
    const direct = await results().runAndRecord({ stage: 'discovery', absPath: path.join(tmpRoot, artefactFor('discovery', 'pass')), repoRoot: tmpRoot, validate: validate(), tenantId: 't1', featureSlug: 'feat', actor: 'alice', rules: { state: 'no-product', hash: 'none', settings: null, notices: [] } });
    assert.strictEqual(direct.recorded, false);
    assert.ok(/Adapter not wired: gateCheckResultsStore/.test(direct.saveError));
  } finally { console.error = realError; if (was === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = was; }
});

test('H1 outside test mode an unwired store still leaves the definition of ready refusal in place', async () => {
  dropResults();
  const was = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  const realError = console.error;
  console.error = () => {};
  try {
    const { res } = await confirm('definition-of-ready', 'fail');
    assert.strictEqual(res._status, 422);
  } finally { console.error = realError; if (was === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = was; }
});

test('a validator that returns no per-check list (a stub) saves nothing and changes nothing', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  const { res } = await confirm('discovery', 'pass', { validate: () => ({ exitCode: 0 }) });
  assert.strictEqual(res._status, 303);
  assert.strictEqual((await read()).length, 0);
});

test('the warning is readable by a screen reader: text label and a role, not colour alone', () => {
  const html = results().renderGateNotice({ failed: [{ name: 'H4', detail: 'H4 FAIL: <b>x</b>' }], recorded: true, mode: 'warn' }, '/next');
  assert.ok(/<div[^>]*role="alert"[^>]*>/.test(html));
  assert.ok(/Warning:/.test(html));
  assert.ok(html.indexOf('<b>x</b>') === -1 && html.indexOf('&lt;b&gt;') !== -1, 'text is escaped');
  assert.ok(!/style=|color:/i.test(html), 'no colour is the only signal');
});

test('NFR performance confirming a stage with recording adds well under 2 seconds', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  const started = Date.now();
  await confirm('definition-of-ready', 'pass');
  assert.ok(Date.now() - started < 2000);
});

// ── The board's Advance relay (products.js) shows the same result ────────────

const PRODUCTS_PATH = path.join(root, 'src/web-ui/routes/products.js');

// Runs the board's real advance route over the real gate confirm for one stage.
async function boardAdvance(stage, kind, validateFn) {
  const { journey, store } = freshJourney();
  store._clear();
  delete require.cache[require.resolve(PRODUCTS_PATH)];
  const products = require(PRODUCTS_PATH);
  const j = store.createJourney('feat');
  store.setStoryList(j.journeyId, ['s1']);
  store.setJourneyFields(j.journeyId, { tenantId: 't1' });
  const sid = 'sid-board-' + Math.random();
  store.setActiveSession(j.journeyId, sid, stage);
  const rel = artefactFor(stage, kind, '-board');
  const session = { skillName: stage, done: true, artefactPath: rel, artefactContent: fs.readFileSync(path.join(tmpRoot, rel), 'utf8'), journeyId: j.journeyId, turns: [], systemPrompt: 't' };
  journey.setJourneyStoreModule(store); journey.setRegisterHtmlSession(() => {}); journey.setLinkSessionToJourney(() => {}); journey.setRepoRoot(tmpRoot);
  journey.setGetHtmlSession((s) => (s === sid ? session : null));
  journey.setValidate(validateFn || validate()); journey.setPipelineStateWriter(() => {}); journey.setWriteTrace(() => {});
  products.setGetHtmlSessionsBulk((ids) => { const m = {}; (ids || []).forEach((x) => { if (x === sid) m[x] = session; }); return m; });
  const pool = { query: async (sql) => ({ rows: /FROM journeys WHERE journey_id/i.test(sql) ? [{ tenant_id: 't1' }] : [] }) };
  const req = { session: { tenantId: 't1', accessToken: 'tok', login: 'alice', csrfToken: 'c' }, params: { journeyId: j.journeyId }, body: { _csrf: 'c' } };
  const res = { _status: null, _body: '', writeHead(c) { this._status = c; }, end(b) { this._body += (b || ''); }, json() {} };
  await products.handlePostBoardAdvance(req, res, null, pool, { capture() {} });
  let body = {}; try { body = JSON.parse(res._body); } catch (_) { /* leave empty */ }
  return { res, body, req };
}

test('B1 the board shows a warn-mode failure: advanced, and a warning notice with the failed check, saved', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  const { res, body, req } = await boardAdvance('discovery', 'fail');
  assert.strictEqual(res._status, 200, res._body);
  assert.strictEqual(body.advanced, true);
  assert.strictEqual(body.stage, 'benefit-metric');
  assert.strictEqual(body.notice.kind, 'warning');
  assert.strictEqual(body.notice.recorded, true);
  assert.ok(body.notice.failed.some((c) => c.name === 'why-now'));
  assert.ok((await read()).some((r) => r.check_id === 'why-now' && r.result === 'fail'));
  assert.strictEqual(req.session.gateNotice, undefined, 'the board path leaves no notice behind in the session');
});

test('B2 the board says "not-recorded" when saving fails, and never lists a pass', async () => {
  results().setStore({ insert: async () => { throw new Error('db down'); }, select: async () => [] });
  const { res, body } = await boardAdvance('discovery', 'pass');
  assert.strictEqual(res._status, 200, res._body);
  assert.strictEqual(body.advanced, true);
  assert.strictEqual(body.notice.kind, 'not-recorded');
  assert.strictEqual(body.notice.recorded, false);
  assert.deepStrictEqual(body.notice.failed, []);
  assert.ok(!/pass/i.test(JSON.stringify(body.notice)));
  assert.ok(JSON.stringify(body).indexOf('db down') === -1);
});

test('B3 a clean advance has no notice and is answered as before', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  const { res, body } = await boardAdvance('discovery', 'pass');
  assert.strictEqual(res._status, 200);
  assert.strictEqual(body.advanced, true);
  assert.strictEqual(body.notice, undefined);
});

test('B4 finishing the last stage still counts as finished when there is a notice (no 502)', async () => {
  results().setStore({ insert: async () => { throw new Error('db down'); }, select: async () => [] });
  const { res, body } = await boardAdvance('definition-of-ready', 'pass');
  assert.strictEqual(res._status, 200, res._body);
  assert.strictEqual(body.advanced, true);
  assert.strictEqual(body.notice.kind, 'not-recorded');
});

test('B5 the board relay does not change how a definition of ready refusal is reported', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  const { res, body } = await boardAdvance('definition-of-ready', 'fail');
  assert.strictEqual(res._status, 422);
  assert.strictEqual(body.error, 'validation-failed');
});

const boardAdvanceWith = boardAdvance;

// ── The board page shows the notice (kanban-view.js) ─────────────────────────

function boardScript() {
  const html = require(path.join(root, 'src/web-ui/views/kanban-view.js'))._renderKanbanColumns({ columns: [{ stage: 'review', cards: [] }] });
  return { html, script: html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>')) };
}

// A small stand-in for the page, enough to build and read the notice.
function fakeDom() {
  const el = (tag) => ({ tag, children: [], attrs: {}, textContent: '', className: '', id: '', parentNode: null,
    setAttribute(k, v) { this.attrs[k] = v; }, appendChild(c) { c.parentNode = this; this.children.push(c); return c; } });
  const doc = {
    createElement: el, createTextNode: (t) => ({ tag: '#text', textContent: t, children: [] }),
    getElementById: () => null,
    querySelector: () => { const board = el('div'); const parent = el('div'); board.parentNode = parent; parent.insertBefore = (n) => { parent.inserted = n; }; doc.parent = parent; return board; },
  };
  return doc;
}
const textOf = (n) => (n.textContent || '') + ' ' + (n.children || []).map(textOf).join(' ');

function showNotice(notice) {
  const vm = require('vm');
  const { script } = boardScript();
  const doc = fakeDom();
  const ctx = { document: doc, window: { location: { reload() {} } } };
  vm.createContext(ctx);
  vm.runInContext(script.slice(script.indexOf('function _kbShowNotice'), script.indexOf('function _kbAfterAdvance')), ctx);
  ctx._kbShowNotice(notice);
  return doc.parent.inserted;
}

test('V1 the board shows a warning as text with a role, escaped, listing only failed checks', () => {
  const box = showNotice({ kind: 'warning', recorded: true, failed: [{ name: 'why-now', detail: 'DISCOVERY FAIL: <img src=x onerror=alert(1)>' }] });
  assert.strictEqual(box.attrs.role, 'alert');
  const text = textOf(box);
  assert.ok(/Warning:/.test(text) && /why-now/.test(text));
  assert.ok(!/pass/i.test(text));
  assert.ok(!('innerHTML' in box) && box.children.every((c) => !('innerHTML' in c)), 'built with text, not markup');
});

test('V2 the board says "Not recorded:" and shows nothing as passed when the result was not saved', () => {
  const box = showNotice({ kind: 'not-recorded', recorded: false, failed: [] });
  const text = textOf(box);
  assert.strictEqual(box.attrs.role, 'alert');
  assert.ok(/Not recorded:/.test(text));
  assert.ok(!/pass/i.test(text));
});

test('V3 both board paths (button and drag) go through one function that shows the notice before reloading', () => {
  const { script } = boardScript();
  assert.strictEqual((script.match(/_kbAfterAdvance\(result\.body(, btn)?\)/g) || []).length, 2);
  assert.ok(/function _kbAfterAdvance\(body, btn\) \{ if \(body && body\.notice\) \{/.test(script));
  assert.ok(!/style=/.test(script.slice(script.indexOf('function _kbShowNotice'), script.indexOf('function _kbAfterAdvance'))), 'no colour set inline');
});

// ── The notice is stamped and expires; only the success redirect is held ─────

test('M2 a notice is stamped with its journey and the time, and a stale one is not shown', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  const { req, journey, journeyId } = await confirm('discovery', 'fail');
  assert.strictEqual(req.session.gateNotice.journeyId, journeyId);
  assert.ok(Math.abs(Date.now() - req.session.gateNotice.at) < 5000);
  const first = makeRes(); await journey.handleGetGateNotice(req, first);
  const again = makeRes(); await journey.handleGetGateNotice(req, again);
  assert.strictEqual(first._status, 200); assert.strictEqual(again._status, 200, 'a refresh within the window still shows it');
  req.session.gateNotice.at = Date.now() - 10 * 60 * 1000;
  const stale = makeRes(); await journey.handleGetGateNotice(req, stale);
  assert.strictEqual(stale._status, 303, 'ten minutes later it is gone');
  assert.strictEqual(stale._headers.Location, '/journey/' + journeyId);
  assert.strictEqual(req.session.gateNotice, undefined, 'and is cleared');
});

test('M2 a notice for another journey is not shown and is not cleared by it', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  const a = await confirm('discovery', 'fail');
  const other = makeRes();
  await a.journey.handleGetGateNotice(Object.assign({}, a.req, { params: { journeyId: 'another' } }), other);
  assert.strictEqual(other._status, 303);
  assert.ok(a.req.session.gateNotice, 'a different journey does not clear it');
});

test('L3 only a success redirect is held: other statuses pass through, and nothing is stored for them', () => {
  const calls = [];
  const res = { writeHead(c, h) { calls.push([c, h]); }, end() {} };
  const session = {};
  results().holdRedirectForNotice(res, session, 'j1', { failed: [], recorded: false }, { headers: { accept: 'text/html' } });
  res.writeHead(500, { 'Content-Type': 'text/plain' });
  res.writeHead(303, {});
  res.writeHead(422, { 'Content-Type': 'application/json' });
  assert.deepStrictEqual(calls.map((c) => c[0]), [500, 303, 422]);
  assert.strictEqual(session.gateNotice, undefined);
  res.writeHead(303, { Location: '/journey/j1/stories' });
  assert.strictEqual(calls[3][1].Location, '/journey/j1/gate-notice');
  assert.strictEqual(session.gateNotice.next, '/journey/j1/stories');
});

test('L3 a definition of ready refusal with a failed save leaves no notice behind', async () => {
  results().setStore({ insert: async () => { throw new Error('db down'); }, select: async () => [] });
  const { res, req } = await confirm('definition-of-ready', 'fail');
  assert.strictEqual(res._status, 422);
  assert.strictEqual(req.session.gateNotice, undefined);
});

test('L4 the plan and the code say the notice lives only in the in-memory session', () => {
  assert.ok(/in-memory session/i.test(fs.readFileSync(RESULTS_PATH, 'utf8')));
  assert.ok(/in-memory session/i.test(fs.readFileSync(path.join(root, 'artefacts/2026-12-14-gates-audit-configurable-checks/plans/gac-s4-plan.md'), 'utf8')));
});

// ── Third review: malformed notices, validator errors, prototype pollution ───

test('LOW1 the board shows something for every malformed or hostile notice, never nothing and never a throw', () => {
  const hostile = [
    undefined, null, {}, 'text', 5, [],
    { kind: 'warning' },
    { kind: 'warning', recorded: false, failed: [] },
    { kind: 'warning', recorded: 'yes', failed: [] },
    { kind: 'warning', recorded: true, failed: 'not a list' },
    { kind: 'warning', recorded: true, failed: { length: 3 } },
    { kind: 'warning', recorded: true, failed: [null, 5, 'x', { name: { a: 1 } }, { detail: 7 }, { name: '<b>why</b>', detail: '<script>1</script>' }] },
    { recorded: true, failed: [] },
  ];
  hostile.forEach((n, i) => {
    const box = showNotice(n);
    assert.ok(box, 'case ' + i + ' shows a box');
    assert.strictEqual(box.attrs.role, 'alert', 'case ' + i);
    const text = textOf(box);
    assert.ok(/Not recorded:|Warning:/.test(text), 'case ' + i + ' has a label: ' + text);
    assert.ok(/Reload the board/.test(text), 'case ' + i + ' has the reload button');
    assert.ok(!/pass/i.test(text), 'case ' + i);
    assert.ok(!/0 rule check/.test(text), 'case ' + i + ' never says 0 checks did not succeed');
  });
  assert.ok(/Not recorded:/.test(textOf(showNotice({ kind: 'warning' }))), 'no recorded:true means not recorded');
  assert.ok(/Not recorded:/.test(textOf(showNotice({ kind: 'warning', recorded: 'yes', failed: [] }))), 'only recorded === true counts');
  const good = textOf(showNotice({ kind: 'warning', recorded: true, failed: [{ name: 'why-now', detail: 'x' }] }));
  assert.ok(/Warning:/.test(good) && /1 rule check/.test(good));
});

test('LOW3 a validator that could not run is said so on the board, and in the data', async () => {
  const text = textOf(showNotice({ kind: 'not-recorded', recorded: false, validatorError: true, failed: [] }));
  assert.ok(/could not be run/.test(text) && !/could not be saved/.test(text) && !/pass/i.test(text));
  assert.strictEqual(results().noticeData({ validatorError: true, recorded: false, failed: [] }).validatorError, true);
  results().wireGateCheckResults(createFakeTestDb());
  const realError = console.error; console.error = () => {};
  try {
    const { body } = await boardAdvanceWith('discovery', 'pass', () => { throw new Error('validator broke'); });
    assert.strictEqual(body.notice.kind, 'not-recorded');
    assert.strictEqual(body.notice.validatorError, true);
    assert.strictEqual(body.notice.recorded, false);
  } finally { console.error = realError; }
});

test('LOW2 the clicked card shows "Advanced" and stays disabled when a notice is shown, and a plain advance still reloads', () => {
  const vm = require('vm');
  const { script } = boardScript();
  const doc = fakeDom();
  let reloads = 0;
  const ctx = { document: doc, window: { location: { reload() { reloads++; } } } };
  vm.createContext(ctx);
  vm.runInContext(script.slice(script.indexOf('function _kbShowNotice'), script.indexOf('function _kbAdvanceErrorMessage')), ctx);
  const btn = { textContent: 'Advancing…', disabled: true };
  ctx._kbAfterAdvance({ notice: { kind: 'warning', recorded: true, failed: [{ name: 'a' }] } }, btn);
  assert.strictEqual(btn.textContent, 'Advanced');
  assert.strictEqual(btn.disabled, true);
  assert.strictEqual(reloads, 0);
  ctx._kbAfterAdvance({ notice: { kind: 'warning' } });
  assert.strictEqual(reloads, 0, 'a notice with no button still waits for the reload button');
  ctx._kbAfterAdvance({ advanced: true }, btn);
  assert.strictEqual(reloads, 1);
});

test('LOW5 the board relay keeps the definition of ready refusal fields gateUrl and gateName', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  const { res, body } = await boardAdvance('definition-of-ready', 'fail');
  assert.strictEqual(res._status, 422);
  assert.ok(/^\/gates\?gate=.+#gate-panel$/.test(body.gateUrl), String(body.gateUrl));
  assert.strictEqual(body.gateName, 'Definition of ready, rule gate');
});

test('HARDEN a polluted Object.prototype cannot switch the browser notice off, or add one to the board', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  Object.prototype.gateNoticeInline = true;
  try {
    const { res, page } = await confirm('discovery', 'fail');
    assert.strictEqual(res._headers.Location.endsWith('/gate-notice'), true, 'still redirects to the notice page');
    assert.ok(page && page._status === 200);
  } finally { delete Object.prototype.gateNoticeInline; }
  Object.prototype.gateConfirmResult = { notice: { kind: 'warning', recorded: true, failed: [{ name: 'planted' }] } };
  try {
    const { body } = await boardAdvance('discovery', 'pass');
    assert.strictEqual(body.advanced, true);
    assert.strictEqual(body.notice, undefined, 'a planted result is not shown');
  } finally { delete Object.prototype.gateConfirmResult; }
});

// ── A scripted caller keeps the original redirect (the b1 spec reads the Location to find the next skill) ──

// The b1 spec's extraction, copied: the next skill is whatever the redirect names.
const extractSkillName = (location) => { if (!location) return null; const m = location.match(/\/skills\/([^/]+)\/sessions\//); return m ? m[1] : null; };

[undefined, null, '*/*', 'application/json'].forEach((accept) => {
  test('R1 a caller that is not a browser page (Accept ' + String(accept) + ') gets the original redirect and a header, and the results are saved', async () => {
    results().wireGateCheckResults(createFakeTestDb());
    const { res, page, req } = await confirm('discovery', 'fail', { accept: accept === undefined ? null : accept });
    assert.strictEqual(res._status, 303);
    assert.strictEqual(extractSkillName(res._headers.Location), 'benefit-metric', res._headers.Location);
    assert.strictEqual(res._headers['X-Gate-Check-Notice'], 'warning');
    assert.strictEqual(page, null);
    assert.strictEqual(req.session.gateNotice, undefined, 'no notice is stored for a caller that will never see the page');
    assert.ok((await read()).some((r) => r.check_id === 'why-now' && r.result === 'fail'));
    assert.deepStrictEqual(Object.keys(res._headers).sort(), ['Location', 'X-Gate-Check-Notice']);
  });
});

test('R2 a scripted caller finishing the last stage still gets the /complete redirect, with the not-recorded header when saving fails', async () => {
  results().setStore({ insert: async () => { throw new Error('db down'); }, select: async () => [] });
  const { res, page } = await confirm('definition-of-ready', 'pass', { accept: null });
  assert.strictEqual(res._status, 303);
  assert.ok(/\/complete$/.test(res._headers.Location), res._headers.Location);
  assert.strictEqual(res._headers['X-Gate-Check-Notice'], 'not-recorded');
  assert.strictEqual(page, null);
});

test('R3 a scripted caller with nothing to be told gets no extra header', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  const { res } = await confirm('discovery', 'pass', { accept: null });
  assert.strictEqual(res._status, 303);
  assert.strictEqual(extractSkillName(res._headers.Location), 'benefit-metric');
  assert.deepStrictEqual(Object.keys(res._headers), ['Location']);
});

test('R4 a browser form post (Accept text/html,application/xhtml+xml) gets the notice redirect, with the original destination kept for Continue', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  const { res, page, req } = await confirm('discovery', 'fail', { accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' });
  assert.ok(/\/gate-notice$/.test(res._headers.Location));
  assert.strictEqual(res._headers['X-Gate-Check-Notice'], undefined);
  assert.strictEqual(extractSkillName(req.session.gateNotice.next), 'benefit-metric');
  assert.ok(page && /Continue/.test(page._body));
});

test('R5 a scripted definition of ready refusal is unchanged: 422 and no notice header', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  const { res } = await confirm('definition-of-ready', 'fail', { accept: null });
  assert.strictEqual(res._status, 422);
  assert.strictEqual(res._headers['X-Gate-Check-Notice'], undefined);
});

test('R6 the code and the plan say a notice page is only for a browser page request', () => {
  assert.ok(/text\/html/.test(fs.readFileSync(RESULTS_PATH, 'utf8')));
  assert.ok(/X-Gate-Check-Notice/.test(fs.readFileSync(RESULTS_PATH, 'utf8')));
  assert.ok(/X-Gate-Check-Notice/.test(fs.readFileSync(path.join(root, 'artefacts/2026-12-14-gates-audit-configurable-checks/plans/gac-s4-plan.md'), 'utf8')));
});

// ── Production wiring is its own piece of work (AC8) ─────────────────────────

const stripComments = (src) => src.replace(/^\s*\/\/.*$/gm, '');

test('AC8 server.js wires the results store in the database block and the fake-database block, and hands the pool to the confirm handler', () => {
  const src = stripComments(fs.readFileSync(path.join(root, 'src/web-ui/server.js'), 'utf8'));
  const dbBlock = src.indexOf('if (process.env.DATABASE_URL) {', src.indexOf('const _userRolesPool'));
  const real = src.indexOf('wireGateCheckResults(_userRolesPool)');
  const fake = src.indexOf('wireGateCheckResults(_fakeTestDb)');
  assert.ok(real !== -1 && fake !== -1, 'both wirings exist');
  assert.ok(src.lastIndexOf('const _userRolesPool = new Pool(', real) !== -1, 'the real pool is the one wired');
  assert.ok(/handlePostGateConfirm\(req, res, _pshPool\)/.test(src), 'the confirm handler is given the pool');
  assert.ok(dbBlock === -1 || real !== dbBlock);
});

test('AC8 two journeys confirmed through the wired store each read back only their own, differing results', async () => {
  results().wireGateCheckResults(createFakeTestDb());
  const fresh = freshJourney();
  await confirm('discovery', 'pass', { fresh, feature: 'feat-a', tenantId: 'tenant-a', login: 'alice', tag: '-a' });
  await confirm('benefit-metric', 'fail', { fresh, feature: 'feat-b', tenantId: 'tenant-b', login: 'bob', tag: '-b' });
  const a = await read('tenant-a', 'feat-a');
  const b = await read('tenant-b', 'feat-b');
  assert.deepStrictEqual(a.map((r) => [r.check_id, r.result]), STAGES.discovery.names.map((n) => [n, 'pass']));
  assert.deepStrictEqual(b.map((r) => [r.check_id, r.result]), [['tier-1-section', 'fail'], ['metric-subsections', 'not-run'], ['metric-fields-populated', 'not-run']]);
  assert.ok(a.every((r) => r.actor === 'alice') && b.every((r) => r.actor === 'bob'));
  assert.deepStrictEqual(await read('tenant-a', 'feat-b'), []);
  assert.deepStrictEqual(await read('tenant-b', 'feat-a'), []);
});

test('AC8 the real server, started in test mode, reports the results store wired', async () => {
  const port = 5000 + (process.pid % 900);
  let output = '';
  const server = spawn(process.execPath, ['src/web-ui/server.js'], {
    cwd: root, stdio: ['ignore', 'pipe', 'pipe'],
    env: Object.assign({}, process.env, {
      NODE_ENV: 'test', PORT: String(port), DATABASE_URL: '', POSTHOG_KEY: '',
      GITHUB_CLIENT_ID: 'e2e-test-client-id', GITHUB_CLIENT_SECRET: 'e2e-test-client-secret', SESSION_SECRET: 'e2e-test-session-secret-minimum32chars',
    }),
  });
  server.stdout.on('data', (d) => { output += d; });
  server.stderr.on('data', (d) => { output += d; });
  try {
    for (let i = 0; i < 100 && output.indexOf('[gac-s4]') === -1; i++) await new Promise((r) => setTimeout(r, 200));
    assert.ok(/\[gac-s4\] gate check results store wired/.test(output), output.slice(-400));
  } finally { server.kill(); }
});

// ── The list and the view say what the web now enforces ──────────────────────

test('the check list is still true to the files (scripts/check-gate-list.js passes)', () => {
  const r = spawnSync(process.execPath, ['scripts/check-gate-list.js'], { cwd: root, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
});

test('the list says the web runs the discovery, benefit metric, definition and test plan checks in warn mode and saves results', () => {
  const list = JSON.parse(fs.readFileSync(path.join(root, 'governance/check-list.json'), 'utf8'));
  ['discovery', 'benefit-metric', 'definition', 'test-plan'].forEach((key) => {
    const gate = list.entries.find((e) => e.type === 'gate' && e.key === key);
    assert.ok(gate, key);
    assert.ok(/web/i.test(gate.note || '') && /warn/i.test(gate.note) && /saves? each result|saved/i.test(gate.note), key + ': ' + gate.note);
    assert.notStrictEqual(gate.enforcement, 'web', key + ' is not refused by the web, it only warns');
  });
  const dor = list.entries.find((e) => e.type === 'gate' && e.key === 'definition-of-ready');
  assert.ok(/saves? each result|saved/i.test(dor.note));
});

(async () => {
  let passed = 0; let failed = 0;
  for (const t of tests) {
    // Each test starts from no wired store, so one test cannot depend on another's wiring.
    dropResults();
    try { await t.fn(); passed++; console.log('  PASS: ' + t.name); } catch (err) { failed++; console.log('  FAIL: ' + t.name + '\n       ' + (err && err.message || err)); }
  }
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
