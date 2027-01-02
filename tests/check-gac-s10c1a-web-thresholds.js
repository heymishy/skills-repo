'use strict';
process.env.PLATFORM_TENANT_ID = 'test-tenant'; // oiso-s1: journeys here have no owner or tenant, so the user is the operator
// check-gac-s10c1a-web-thresholds.js
// gac-s10c1a: an organisation's raised acceptance criteria and Given/When/Then minimums change the verdict of the definition and
// definition of ready checks on the web, at both call sites (site 1: the recorded checks in runAndRecord; site 2: the definition
// of ready refusal in journey.js). Drives the real handlers, resolver and validator, with doubles only at the reader seams and a
// fake database pool. Plain Node, no framework. Run: node tests/check-gac-s10c1a-web-thresholds.js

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
const realValidate = require(path.join(root, 'src/enforcement/cli-outer-loop.js')).validate;
const platformFloors = require(path.join(root, 'src/enforcement/platform-floors.js'));
const { createFakeTestDb } = require(path.join(root, 'src/web-ui/adapters/fake-test-db.js'));
const results = require(path.join(root, 'src/web-ui/modules/gate-check-results.js'));
const tenantRules = require(path.join(root, 'src/web-ui/modules/tenant-rules.js'));
const cache = require(path.join(root, 'src/web-ui/modules/tenant-rules-cache.js'));
const reader = require(path.join(root, 'src/web-ui/adapters/tenant-rules-reader.js'));
const exportData = require(path.join(root, 'src/web-ui/adapters/export-data-source.js'));
const commitWriter = require(path.join(root, 'src/web-ui/adapters/artefact-commit-writer.js'));
const { hashRuleText } = require(path.join(root, 'src/enforcement/tenant-rules.js'));

// The spies are installed on the module exports BEFORE journey.js is required, so both binding styles see them.
const runCalls = [];
const resolveCalls = [];
const valCalls = [];
const realRun = results.runAndRecord;
results.runAndRecord = async function (args) {
  const rec = { args };
  runCalls.push(rec);
  rec.outcome = await realRun.apply(this, arguments);
  return rec.outcome;
};
const realResolve = tenantRules.resolveTenantRules;
tenantRules.resolveTenantRules = async function (args) {
  const out = await realResolve.apply(this, arguments);
  resolveCalls.push({ args, out, appliedAtResolve: out && out.appliedToVerdict });
  return out;
};
function spyValidate(p, g, r, c, s) {
  const result = realValidate.apply(null, arguments);
  valCalls.push({ path: p, gate: g, repoRoot: r, context: c, settings: s, result });
  return result;
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ── Fixtures ─────────────────────────────────────────────────────────────────
const FX = path.join(root, 'tests', 'fixtures', 'gac-s10c1a');
const norm = (s) => String(s).replace(/^﻿/, '').replace(/\r\n/g, '\n');
const fx = (name) => norm(fs.readFileSync(path.join(FX, name), 'utf8'));
const RAISED_PATH = path.join(root, 'tests', 'fixtures', 'gac-s10c-tenant-rules-raised.json');
const RAISED = norm(fs.readFileSync(RAISED_PATH, 'utf8')).trim();
const raisedFile = (a, g) => '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":' + a + ',"givenWhenThenMinimum":' + g + '}}';
const READ_RAISED = { outcome: 'text', text: RAISED };
const READ_NONE = { outcome: 'no-file' };
const SENTENCE = (n) => "Set by your organisation's rule file; the platform minimum is " + n + '.';
const HEADERLESS = "H2 FAIL: the definition-of-ready artefact has no story reference header, so the organisation's minimum cannot be checked";

const DISCOVERY_PASS = ['# Discovery', '## Problem Statement', 'People cannot see what ran.', '## Who It Affects', 'Leads.', '## Why Now', 'The audit.',
  '## MVP Scope', 'A view.', '## Out of Scope', 'Switching checks to blocking.', '## Approved By', 'Hamish King, Platform Owner', ''].join('\n');
const DISCOVERY_FAIL = DISCOVERY_PASS.replace('The audit.', '');
const BENEFIT_PASS = ['# Benefit metrics', '## Tier 1: Product Metrics', '### Metric 1', '| **What we measure** | Matches | ', '| **Baseline** | none |',
  '| **Target** | all |', '| **Measurement method** | audit |', ''].join('\n');
const BENEFIT_FAIL = '# Benefit metrics\n## Tier 2: Meta\nnothing\n';
const PLAN_PASS = '# Test plan\n**Story reference:** artefacts/f/stories/s1.md\n## AC Coverage\nAC1 AC2 AC3\n';
const PLAN_FAIL = '# Test plan\n**Story reference:** artefacts/f/stories/s1.md\nAC1 AC2\n';

// A synthetic story: `criteria` markers of which `gwt` are in Given/When/Then form (the plain ones come first, so the last block
// of the file, which runs to the end, is always a Given/When/Then one and trailing sections cannot affect a plain block).
function makeStory(criteria, gwt, opts) {
  const o = opts || {};
  const lines = ['# Story', '## Benefit Linkage', 'Metric 1 moves.', '## Architecture Constraints', 'ADR-013 applies.', '## Dependencies', '**Upstream:** gac-s1', '## Acceptance Criteria'];
  for (let i = 1; i <= criteria; i++) lines.push('**AC' + i + ':** ' + (i <= criteria - gwt ? 'The list is shown.' : 'Given a, When b, Then c.'));
  lines.push('## Out of Scope', o.blankScope ? '' : 'Switching checks to blocking.', '## Complexity Rating', '**Rating:** 2', '**Scope stability:** Stable', '');
  return lines.join('\n');
}
const makePlan = (n) => '# Test plan\n**Story reference:** artefacts/f/stories/s1.md\n## AC Coverage\n' + Array.from({ length: n }, (_, i) => 'AC' + (i + 1)).join(' ') + '\n';
const countMarkers = (s) => (String(s).match(/\*\*AC\d+:\*\*/g) || []).length;

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s10c1a-'));
const writeFile = (rel, content) => {
  const abs = path.join(tmpRoot, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
  return rel;
};

const TOKEN = 'tok-TOKEN-CANARY';
const PRODUCT_ID = '11111111-1111-4111-8111-111111111111';

function makePool() {
  const pool = {
    productQueries: [],
    query: async (sql, params) => {
      const text = String(sql);
      if (/^\s*SELECT repo_provider/i.test(text)) {
        pool.productQueries.push(params);
        if (params[0] !== PRODUCT_ID) return { rows: [] };
        return { rows: [{ repo_provider: 'github', repo_owner: 'acme', repo_name: 'repo' }] };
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
const orgEvents = (lines) => lines.map((l) => { try { return JSON.parse(l); } catch (_) { return null; } })
  .filter((e) => e && (e.event === 'org_thresholds_not_applied' || e.eventType === 'org_thresholds_not_applied'));

const decode = (s) => String(s).replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const count = (hay, needle) => hay.split(needle).length - 1;

// The harness. opts: stage, artefact (stage artefact text), story, plan, read (reader double), accept (null for a scripted caller),
// repoRoot/relPath (replay of a real file), productless.
async function harness(opts) {
  const o = opts || {};
  cache.resetRulesCache();
  runCalls.length = 0; resolveCalls.length = 0; valCalls.length = 0;
  results.wireGateCheckResults(createFakeTestDb());
  const stage = o.stage || 'definition';
  const pool = makePool();
  exportData.setDbPool(pool);
  commitWriter.setArtefactCommitAdapter(commitWriter.testCommitArtefact);
  const readDouble = o.read !== undefined ? o.read : READ_RAISED;
  const readerCalls = [];
  reader.setReadTenantRulesFile(readDouble === null ? null : async (a) => { readerCalls.push(a); return typeof readDouble === 'function' ? readDouble(a) : readDouble; });
  reader.setCheckRepositoryReadable(async () => ({ outcome: 'readable' }));

  const { journey, store } = freshJourney();
  store._clear();
  const j = store.createJourney('feat');
  store.setStoryList(j.journeyId, ['s1']);
  store.setJourneyFields(j.journeyId, { tenantId: 'tenant-a', productId: PRODUCT_ID });
  const sid = 'sid-' + Math.random();
  store.setActiveSession(j.journeyId, sid, stage);

  let rel; let content; let repoRoot = tmpRoot;
  if (o.relPath) {
    rel = o.relPath; repoRoot = o.repoRoot; content = '';
  } else {
    const story = o.story !== undefined ? o.story : fx('story-a.md');
    writeFile('artefacts/f/stories/s1.md', story);
    writeFile('artefacts/f/test-plans/s1-test-plan.md', o.plan !== undefined ? o.plan : makePlan(Math.max(countMarkers(story), 1)));
    writeFile('artefacts/f/review/s1-review-1.md', 'No findings.\n');
    const defaults = { definition: story, 'definition-of-ready': fx('dor-story-a.md') };
    content = o.artefact !== undefined ? o.artefact : defaults[stage];
    rel = writeFile('artefacts/f/' + stage + '.md', content);
  }
  const writer = { calls: 0 };
  const session = { skillName: stage, done: true, artefactPath: rel, artefactContent: content, journeyId: j.journeyId, turns: [], systemPrompt: 't', _stageDone: true };
  journey.setJourneyStoreModule(store);
  journey.setRegisterHtmlSession(() => {});
  journey.setLinkSessionToJourney(() => {});
  journey.setRepoRoot(repoRoot);
  journey.setGetHtmlSession((s) => (s === sid ? session : null));
  journey.setValidate(spyValidate);
  journey.setPipelineStateWriter(() => { writer.calls++; });
  journey.setWriteTrace(() => {});
  const accept = o.accept === undefined ? null : o.accept;
  const req = journeyFixture({
    session: { accessToken: TOKEN, login: 'alice', tenantId: 'tenant-a', csrfToken: 'c' },
    headers: accept === null ? {} : { accept }, params: { journeyId: j.journeyId }, body: { _csrf: 'c' },
  });
  const activeBefore = store.getJourney(j.journeyId).activeSkill;
  const run = async () => {
    const res = makeRes();
    const logged = await withLogs(() => journey.handlePostGateConfirm(req, res));
    let body = null; try { body = JSON.parse(res._text); } catch (_) { /* a redirect or a page */ }
    let page = null;
    if (res._status === 303 && /\/gate-notice$/.test(res._headers.Location || '')) {
      page = makeRes();
      await journey.handleGetGateNotice(req, page);
    }
    const rows = await results.readResults({ tenantId: 'tenant-a', featureSlug: 'feat' });
    return { res, status: res._status, headers: res._headers, text: res._text, body, page: page ? page._text : null, lines: logged.lines, rows, events: orgEvents(logged.lines) };
  };
  return { run, pool, journey, store, journeyId: j.journeyId, req, writer, session, rel, readerCalls, activeBefore };
}
const confirm = async (opts) => { const h = await harness(opts); const out = await h.run(); return Object.assign(h, out); };
const rowMap = (r, stage) => Object.fromEntries(r.rows.filter((x) => x.stage === stage).map((x) => [x.check_id, x.result]));
const detailOf = (call, name) => { const c = call.result.checks.find((x) => x.name === name); return c && c.detail; };
const NAMES_H = ['H3', 'H4', 'H5', 'H6', 'H7', 'H8', 'H8-ext', 'H9'];

const DEF = { stage: 'definition' };
const DOR = (kind) => ({ stage: 'definition-of-ready', artefact: fx('dor-story-' + kind + '.md'), story: fx('story-' + kind + '.md'), plan: fx('test-plan-' + kind + '.md') });

// ── AC1 to AC4 ───────────────────────────────────────────────────────────────
test('T1 AC1 definition stage, story A, raised file: ac-count fails naming 4 (site 1)', async () => {
  const r = await confirm(Object.assign({ accept: 'text/html' }, DEF));
  assert.strictEqual(resolveCalls.length, 1);
  assert.strictEqual(resolveCalls[0].out.state, 'file', 'the raised file was read');
  assert.strictEqual(resolveCalls[0].out.settings.acceptanceCriteriaMinimum, 4);
  const m = rowMap(r, 'definition');
  assert.strictEqual(m['ac-count'], 'fail');
  assert.strictEqual(m['out-of-scope'], 'not-run');
  assert.strictEqual(m['complexity-rating'], 'not-run');
  assert.strictEqual(detailOf(valCalls[0], 'ac-count'), 'DEFINITION_COMPLETE FAIL: minimum 4 ACs required, found 3');
  assert.ok(r.page && r.page.indexOf('ac-count') !== -1 && r.page.indexOf('DEFINITION_COMPLETE FAIL: minimum 4 ACs required, found 3') !== -1);
});

test('T2 AC7 a one-story consolidated definition.md also fails naming 4', async () => {
  const r = await confirm(Object.assign({}, DEF, { artefact: fx('definition-one-story.md') }));
  assert.strictEqual(rowMap(r, 'definition')['ac-count'], 'fail');
  const d = detailOf(valCalls[0], 'ac-count');
  assert.ok(/minimum 4/.test(d) && /found 3/.test(d), d);
});

test('T3 AC2 DoR, story A, raised file: H2 fails the count (site 1)', async () => {
  const r = await confirm(DOR('a'));
  const m = rowMap(r, 'definition-of-ready');
  assert.strictEqual(m.H1, 'pass');
  assert.strictEqual(m.H2, 'fail');
  NAMES_H.forEach((n) => assert.strictEqual(m[n], 'not-run', n));
  assert.strictEqual(detailOf(valCalls[0], 'H2'), 'H2 FAIL: minimum 4 ACs required, found 3');
  r.rows.filter((x) => x.stage === 'definition-of-ready').forEach((x) => assert.strictEqual(x.mode, 'block'));
});

test('T4 AC3 DoR, story B, raised file: H2 fails the Given/When/Then count (site 1)', async () => {
  const r = await confirm(DOR('b'));
  const m = rowMap(r, 'definition-of-ready');
  assert.strictEqual(m.H1, 'pass');
  assert.strictEqual(m.H2, 'fail');
  assert.strictEqual(detailOf(valCalls[0], 'H2'), 'H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)');
});

test('T5 AC4 DoR, story B, raised file: site 2 refuses with 422 and the move on is stopped', async () => {
  const r = await confirm(DOR('b'));
  assert.strictEqual(r.status, 422, r.text);
  assert.strictEqual(r.body.error, 'validation-failed');
  assert.ok(r.body.detail.indexOf('H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)') !== -1, r.body.detail);
  const dorCalls = valCalls.filter((c) => c.gate === 'definition-of-ready');
  assert.strictEqual(dorCalls.length, 2, 'both sites ran');
  assert.strictEqual(dorCalls[1].settings, resolveCalls[0].out.settings);
  assert.strictEqual(r.headers.Location, undefined);
  assert.strictEqual(r.writer.calls, 0);
  assert.strictEqual(r.store.getJourney(r.journeyId).activeSkill, r.activeBefore);
});

test('T6 AC4 control: the same story passes with no organisation file', async () => {
  const r = await confirm(Object.assign({ read: READ_NONE }, DOR('b')));
  assert.strictEqual(r.status, 303, r.text);
  assert.strictEqual(r.writer.calls, 1);
  Object.keys(rowMap(r, 'definition-of-ready')).forEach((k) => assert.strictEqual(rowMap(r, 'definition-of-ready')[k], 'pass', k));
});

test('T7 AC5 one confirmation: both sites receive the identical settings object', async () => {
  const gwt4 = makeStory(4, 4);
  const r = await confirm({ stage: 'definition-of-ready', artefact: fx('dor-story-a.md'), story: gwt4, plan: makePlan(4) });
  assert.strictEqual(r.status, 303, r.text);
  assert.strictEqual(resolveCalls.length, 1, 'one resolve');
  assert.strictEqual(r.pool.productQueries.length, 1, 'one product query');
  const dorCalls = valCalls.filter((c) => c.gate === 'definition-of-ready');
  assert.strictEqual(dorCalls.length, 2);
  const settings = resolveCalls[0].out.settings;
  assert.strictEqual(dorCalls[0].settings, settings);
  assert.strictEqual(dorCalls[1].settings, settings);
  assert.strictEqual(runCalls[0].args.rules.settings, settings);
  assert.strictEqual(settings.acceptanceCriteriaMinimum, 4);
  assert.strictEqual(settings.givenWhenThenMinimum, 4);
});

test('T8 AC6 a consolidated definition.md with two stories of three criteria passes (6 meets 4)', async () => {
  const r = await confirm(Object.assign({}, DEF, { artefact: fx('definition-two-stories.md') }));
  const m = rowMap(r, 'definition');
  assert.strictEqual(m['ac-count'], 'pass');
  assert.deepStrictEqual(Object.values(m), ['pass', 'pass', 'pass']);
  assert.strictEqual(r.status, 303);
  assert.strictEqual(r.headers['X-Gate-Check-Notice'], undefined);
});

// ── AC8: the sentence at site 1 ──────────────────────────────────────────────
const noticeText = (r) => decode(r.page || '');
test('T9 AC8 the notice carries the sentence, with the floor 3', async () => {
  const r = await confirm(Object.assign({ accept: 'text/html' }, DEF));
  const t = noticeText(r);
  assert.strictEqual(count(t, SENTENCE(3)), 1, t);
});

async function withFloors(floor, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s10c1a-plat-'));
  fs.mkdirSync(path.join(dir, 'governance'));
  fs.writeFileSync(path.join(dir, 'governance', 'platform-floors.json'), JSON.stringify({ acceptanceCriteriaMinimum: floor, givenWhenThenMinimum: floor }));
  fs.copyFileSync(path.join(root, 'governance', 'check-modes.json'), path.join(dir, 'governance', 'check-modes.json'));
  platformFloors.setPlatformDir(dir);
  try { return await fn(); } finally { platformFloors.setPlatformDir(null); }
}

test('T10 AC8 the number in the sentence is the loader floor, not 3', async () => {
  await withFloors(5, async () => {
    const r = await confirm({ stage: 'definition', accept: 'text/html', story: makeStory(5, 5), read: { outcome: 'text', text: raisedFile(6, 6) } });
    assert.strictEqual(count(noticeText(r), SENTENCE(5)), 1, noticeText(r));
    assert.strictEqual(count(noticeText(r), SENTENCE(3)), 0);
  });
});

[
  ['T11', 'no organisation file, two criteria', { read: READ_NONE, story: makeStory(2, 2) }],
  ['T12', 'raised file, two criteria (below the platform floor)', { story: makeStory(2, 2) }],
  ['T13', 'raised file, four criteria and a blank Out of Scope', { story: makeStory(4, 4, { blankScope: true }) }],
].forEach((row) => {
  test(row[0] + ' AC8 no sentence: ' + row[1], async () => {
    const r = await confirm(Object.assign({ accept: 'text/html' }, DEF, row[2]));
    assert.ok(r.page, 'a failing warn stage shows a notice: ' + r.status);
    assert.strictEqual(count(noticeText(r), "Set by your organisation's rule file"), 0, noticeText(r));
  });
});
test('T14 AC8 no sentence for a failure that is not a threshold failure (discovery)', async () => {
  const r = await confirm({ stage: 'discovery', accept: 'text/html', artefact: DISCOVERY_FAIL });
  assert.ok(r.page);
  assert.ok(noticeText(r).indexOf('why-now') !== -1);
  assert.strictEqual(count(noticeText(r), "Set by your organisation's rule file"), 0);
});

test('T15 AC8 the sentence is built from the failed check (count and Given/When/Then), independently of site 2', async () => {
  for (const kind of ['a', 'b']) {
    await confirm(DOR(kind));
    const outcome = runCalls[0].outcome;
    assert.strictEqual(outcome.orgSentence, SENTENCE(3), kind);
    assert.strictEqual(count(decode(results.renderGateNotice(outcome, '/journey')), SENTENCE(3)), 1, kind);
  }
});

// ── AC9 ──────────────────────────────────────────────────────────────────────
test('T16 AC9 appliedToVerdict is true after a failing check', async () => {
  await confirm(DEF);
  assert.strictEqual(runCalls[0].args.rules.appliedToVerdict, true);
});
test('T17 AC9 appliedToVerdict is true after a passing check', async () => {
  await confirm(Object.assign({}, DEF, { artefact: fx('definition-two-stories.md') }));
  assert.strictEqual(runCalls[0].args.rules.appliedToVerdict, true);
});
test('T18 AC9 the resolver does not set it', async () => {
  await confirm(DEF);
  assert.strictEqual(resolveCalls[0].appliedAtResolve, false);
});
test('T19 AC9 true with no organisation file too (platform settings were still handed over)', async () => {
  await confirm(Object.assign({ read: READ_NONE }, DEF, { artefact: fx('definition-two-stories.md') }));
  assert.strictEqual(runCalls[0].args.rules.appliedToVerdict, true);
});

// ── AC10: the frozen fixture ─────────────────────────────────────────────────
const FROZEN = JSON.parse(norm(fs.readFileSync(path.join(root, 'tests', 'fixtures', 'gac-s10a-old-verdicts.json'), 'utf8')));
const hashIn = (rel) => hashRuleText(fs.readFileSync(path.join(root, ...rel.split('/'))));
function matchingEntries() {
  return FROZEN.entries.filter((e) => {
    const dorAbs = path.join(root, ...e.dorPath.split('/'));
    const storyAbs = path.join(root, ...e.storyPath.split('/'));
    if (!fs.existsSync(dorAbs) || !fs.existsSync(storyAbs)) return false;
    if (hashIn(e.dorPath) !== e.dorSha256 || hashIn(e.storyPath) !== e.storySha256) return false;
    const deps = e.dependencies || {};
    return Object.keys(deps).every((rel) => {
      const abs = path.join(root, ...rel.split('/'));
      return (fs.existsSync(abs) ? hashIn(rel) : 'absent') === deps[rel];
    });
  });
}
const isH2Fail = (e) => e.dorVerdict.exitCode === 2;
// The sample for site 2: the first 8 matching entries failing H2 (never fewer than 5), then passing ones, 20 in all.
function chooseSample(entries) {
  const failing = entries.filter(isH2Fail).slice(0, 8);
  const passing = entries.filter((e) => e.dorVerdict.exitCode === 0).slice(0, 20 - failing.length);
  return { sample: failing.concat(passing), shortfall: failing.length < 5 };
}
const pick = (r) => ({ exitCode: r.exitCode, stderr: r.stderr, checks: r.checks });

async function platformRules() {
  const h = await harness({ read: READ_NONE });
  return tenantRules.resolveTenantRules({ journeyTenantId: 'tenant-a', sessionTenantId: 'tenant-a', productId: PRODUCT_ID, token: TOKEN, login: 'alice', pool: h.pool });
}

test('T20 AC10 site 1 replay, no file: every matching entry gives its recorded DoR verdict', async () => {
  const matching = matchingEntries();
  assert.ok(matching.length >= 40, 'only ' + matching.length + ' entries still match; regenerate the fixture in a reviewed pull request');
  assert.ok(matching.filter(isH2Fail).length >= 5, 'fewer than 5 matching entries fail H2');
  const rules = await platformRules();
  assert.strictEqual(rules.state, 'no-file');
  const bad = [];
  let expectedRows = 0;
  for (const e of matching) {
    const out = await results.runAndRecord({ stage: 'definition-of-ready', absPath: path.join(root, ...e.dorPath.split('/')), repoRoot: root, validate: spyValidate, rules, tenantId: 'tenant-a', featureSlug: 'feat', storyId: 's1', actor: 'alice' });
    try { assert.deepStrictEqual(pick(out.validation), e.dorVerdict); } catch (_) { bad.push(e.dorPath); }
    assert.strictEqual(out.orgSentence || '', '', 'no sentence with default values');
    expectedRows += e.dorVerdict.checks.length;
  }
  assert.deepStrictEqual(bad, [], bad.slice(0, 5).join('; '));
  const rows = await results.readResults({ tenantId: 'tenant-a', featureSlug: 'feat' });
  assert.strictEqual(rows.length, expectedRows);
});

test('T21 AC10 site 1 replay, no file: every matching entry gives its recorded definition-complete verdict', async () => {
  const matching = matchingEntries();
  const rules = await platformRules();
  const bad = [];
  for (const e of matching) {
    const out = await results.runAndRecord({ stage: 'definition', absPath: path.join(root, ...e.storyPath.split('/')), repoRoot: root, validate: spyValidate, rules, tenantId: 'tenant-a', featureSlug: 'feat', storyId: 's1', actor: 'alice' });
    try { assert.deepStrictEqual(pick(out.validation), e.definitionCompleteVerdict); } catch (_) { bad.push(e.storyPath); }
  }
  assert.deepStrictEqual(bad, [], bad.slice(0, 5).join('; '));
});

test('T22 AC10 site 2 replay: a sample of 20 confirms through the handler gives the recorded verdicts', async () => {
  const picked = chooseSample(matchingEntries());
  assert.strictEqual(picked.shortfall, false);
  assert.strictEqual(picked.sample.length, 20);
  for (const e of picked.sample) {
    const r = await confirm({ stage: 'definition-of-ready', read: READ_NONE, relPath: e.dorPath, repoRoot: root });
    const second = valCalls.filter((c) => c.gate === 'definition-of-ready')[1];
    assert.ok(second, 'site 2 ran for ' + e.dorPath);
    assert.strictEqual(second.settings.acceptanceCriteriaMinimum, 3);
    assert.strictEqual(second.settings.givenWhenThenMinimum, 3);
    if (e.dorVerdict.exitCode === 0) {
      assert.strictEqual(r.status, 303, e.dorPath + ' ' + r.text);
    } else {
      assert.strictEqual(r.status, 422, e.dorPath);
      assert.strictEqual(r.body.exitCode, e.dorVerdict.exitCode);
      assert.strictEqual(r.body.detail, e.dorVerdict.stderr);
    }
  }
});

test('T23 AC10 the sample rule is itself enforced', () => {
  const all = matchingEntries();
  const a = chooseSample(all);
  assert.strictEqual(a.sample.length, 20);
  assert.ok(a.sample.filter(isH2Fail).length >= 5 && a.sample.filter(isH2Fail).length <= 8);
  assert.strictEqual(a.shortfall, false);
  const failing = all.filter(isH2Fail); const passing = all.filter((e) => e.dorVerdict.exitCode === 0);
  const b = chooseSample(failing.slice(0, 4).concat(passing.slice(0, 40)));
  assert.strictEqual(b.shortfall, true, 'a shortfall is reported');
  const c = chooseSample(failing.slice(0, 10).concat(passing.slice(0, 50)));
  assert.strictEqual(c.sample.length, 20);
  assert.strictEqual(c.shortfall, false);
});

// ── AC12: the sentence at site 2 ─────────────────────────────────────────────
[
  ['T24', 'JSON', 'b', 'H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)'],
  ['T25', 'JSON', 'a', 'H2 FAIL: minimum 4 ACs required, found 3'],
  ['T26', 'page', 'b', 'H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)'],
  ['T27', 'page', 'a', 'H2 FAIL: minimum 4 ACs required, found 3'],
].forEach((row) => {
  test(row[0] + ' AC12 the 422 ' + row[1] + ' for story ' + row[2].toUpperCase() + ' carries the sentence and the H2 text', async () => {
    const r = await confirm(Object.assign({}, DOR(row[2]), row[1] === 'page' ? { accept: 'text/html' } : {}));
    assert.strictEqual(r.status, 422, r.text);
    if (row[1] === 'JSON') {
      assert.strictEqual(count(r.body.detail, SENTENCE(3)), 1);
      assert.ok(r.body.detail.indexOf(row[3]) !== -1);
    } else {
      assert.ok(/text\/html/.test(r.headers['Content-Type']));
      const t = decode(r.text);
      assert.strictEqual(count(t, SENTENCE(3)), 1, t);
      assert.ok(t.indexOf(row[3]) !== -1);
      assert.ok(/<pre[^>]*>[^]*Set by your organisation[^]*<\/pre>/.test(r.text), 'inside the preformatted failure text');
    }
  });
});
test('T28 AC12 site 2 uses the loader floor too', async () => {
  await withFloors(5, async () => {
    const r = await confirm({ stage: 'definition-of-ready', artefact: fx('dor-story-a.md'), story: makeStory(5, 5), read: { outcome: 'text', text: raisedFile(6, 6) } });
    assert.strictEqual(r.status, 422, r.text);
    assert.ok(r.body.detail.indexOf(SENTENCE(5)) !== -1, r.body.detail);
  });
});
test('T29 AC12 no organisation file: the 422 detail is the validator text only', async () => {
  const r = await confirm({ stage: 'definition-of-ready', read: READ_NONE, artefact: fx('dor-story-a.md'), story: makeStory(3, 3, { blankScope: true }), plan: makePlan(3) });
  assert.strictEqual(r.status, 422, r.text);
  assert.strictEqual(r.body.detail, 'H4 FAIL: Out of Scope section body is blank');
});
test('T30 AC12 raised file, a non-count failure adds nothing', async () => {
  const r = await confirm({ stage: 'definition-of-ready', artefact: fx('dor-story-a.md'), story: makeStory(4, 4, { blankScope: true }), plan: makePlan(4) });
  assert.strictEqual(r.status, 422, r.text);
  assert.strictEqual(r.body.detail, 'H4 FAIL: Out of Scope section body is blank');
});

// ── AC13 to AC16: no story reference header ──────────────────────────────────
const NOHDR = { stage: 'definition-of-ready', artefact: fx('dor-no-header.md') };
test('T31 AC13 raised file, header-less DoR: H2 fails with the header text (site 1)', async () => {
  const r = await confirm(NOHDR);
  const m = rowMap(r, 'definition-of-ready');
  assert.strictEqual(m.H1, 'pass');
  assert.strictEqual(m.H2, 'fail');
  NAMES_H.forEach((n) => assert.strictEqual(m[n], 'not-run', n));
  assert.strictEqual(detailOf(valCalls[0], 'H2'), HEADERLESS);
});
test('T32 AC14 raised file, header-less DoR: 422 and the move on is refused (site 2)', async () => {
  const r = await confirm(NOHDR);
  assert.strictEqual(r.status, 422, r.text);
  assert.ok(r.body.detail.indexOf(HEADERLESS) !== -1);
  assert.strictEqual(r.headers.Location, undefined);
  assert.strictEqual(r.writer.calls, 0);
  assert.strictEqual(r.store.getJourney(r.journeyId).activeSkill, r.activeBefore);
});
test('T33 AC15 exactly one event line with stage, story and reason; nothing sensitive in the logs', async () => {
  const r = await confirm(NOHDR);
  assert.strictEqual(r.events.length, 1, r.lines.join('\n'));
  const e = r.events[0];
  assert.strictEqual(e.event, 'org_thresholds_not_applied');
  assert.strictEqual(e.stage, 'definition-of-ready');
  assert.strictEqual(e.story, 's1');
  assert.strictEqual(e.reason, 'no story reference header');
  assert.deepStrictEqual(Object.keys(e).sort(), ['event', 'reason', 'stage', 'story']);
  r.lines.forEach((l) => { assert.ok(l.indexOf('TOKEN-CANARY') === -1 && l.indexOf(tmpRoot) === -1, l); });
});
test('T34 AC13 AC15 a criteria-only file (effective 4 and 3) also fails and logs once', async () => {
  const r = await confirm(Object.assign({}, NOHDR, { read: { outcome: 'text', text: '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":4}}' } }));
  assert.strictEqual(resolveCalls[0].out.state, 'file');
  assert.strictEqual(detailOf(valCalls[0], 'H2'), HEADERLESS);
  assert.strictEqual(r.events.length, 1);
});
test('T35 AC16 no organisation file: header-less DoR passes, H2 does not run, no event', async () => {
  const r = await confirm(Object.assign({ read: READ_NONE }, NOHDR));
  assert.strictEqual(rowMap(r, 'definition-of-ready').H2, 'not-run');
  assert.strictEqual(r.status, 303, r.text);
  assert.strictEqual(r.writer.calls, 1);
  assert.strictEqual(r.events.length, 0);
  assert.strictEqual(r.lines.filter((l) => l.indexOf('org_thresholds_not_applied') !== -1).length, 0);
});
test('T36 AC16 a file that sets only a mode changes nothing for a header-less DoR', async () => {
  const r = await confirm(Object.assign({ read: { outcome: 'text', text: '{"schemaVersion":1,"modes":{"discovery":"block"}}' } }, NOHDR));
  assert.strictEqual(resolveCalls[0].out.state, 'file');
  assert.strictEqual(rowMap(r, 'definition-of-ready').H2, 'not-run');
  assert.strictEqual(r.status, 303, r.text);
  assert.strictEqual(r.events.length, 0);
});
test('T37 AC15 control: with a header the failure is about the count, and no event is logged', async () => {
  const r = await confirm(DOR('b'));
  assert.strictEqual(detailOf(valCalls[0], 'H2'), 'H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)');
  assert.strictEqual(r.events.length, 0);
});

// ── The settings reach the right parameter ───────────────────────────────────
const defAt = (a, g, story) => ({ stage: 'definition', story, artefact: story, read: { outcome: 'text', text: raisedFile(a, g) } });
const dorAt = (a, g, story) => ({ stage: 'definition-of-ready', artefact: fx('dor-story-a.md'), story, plan: makePlan(countMarkers(story)), read: { outcome: 'text', text: raisedFile(a, g) } });
test('T38 5 and 4, definition, four criteria: the criteria count uses 5', async () => {
  await confirm(defAt(5, 4, fx('story-b.md')));
  assert.strictEqual(detailOf(valCalls[0], 'ac-count'), 'DEFINITION_COMPLETE FAIL: minimum 5 ACs required, found 4');
});
test('T39 5 and 4, DoR, four criteria: H2 uses 5', async () => {
  await confirm(dorAt(5, 4, fx('story-b.md')));
  assert.strictEqual(detailOf(valCalls[0], 'H2'), 'H2 FAIL: minimum 5 ACs required, found 4');
});
test('T40 4 and 3, DoR, three Given/When/Then criteria: H2 fails the count of 4', async () => {
  await confirm(dorAt(4, 3, fx('story-a.md')));
  assert.strictEqual(detailOf(valCalls[0], 'H2'), 'H2 FAIL: minimum 4 ACs required, found 3');
});
test('T41 4 and 3, DoR, four criteria with three Given/When/Then: passes and the confirm continues', async () => {
  const r = await confirm(dorAt(4, 3, fx('story-b.md')));
  assert.strictEqual(rowMap(r, 'definition-of-ready').H2, 'pass');
  assert.strictEqual(r.status, 303, r.text);
});
test('T42 4 and 4, definition, four criteria with three Given/When/Then: the Given/When/Then minimum is not applied at definition', async () => {
  const r = await confirm(defAt(4, 4, fx('story-b.md')));
  assert.strictEqual(rowMap(r, 'definition')['ac-count'], 'pass');
  assert.strictEqual(r.status, 303);
});
test('T43 4 and 4, DoR, three plain criteria: H2 fails the count first', async () => {
  await confirm(dorAt(4, 4, makeStory(3, 0)));
  assert.strictEqual(detailOf(valCalls[0], 'H2'), 'H2 FAIL: minimum 4 ACs required, found 3');
});

// ── Other stages ignore the settings ─────────────────────────────────────────
[['T44', 'discovery', DISCOVERY_FAIL], ['T45', 'benefit-metric', BENEFIT_FAIL], ['T46', 'test-plan', PLAN_FAIL]].forEach((row) => {
  test(row[0] + ' ' + row[1] + ': the rows are identical with the raised file and with no file', async () => {
    const shape = (r) => r.rows.filter((x) => x.stage === row[1]).map((x) => [x.check_id, x.result, x.mode]);
    const withFile = await confirm({ stage: row[1], artefact: row[2], read: READ_RAISED });
    const rowsWith = shape(withFile);
    const none = await confirm({ stage: row[1], artefact: row[2], read: READ_NONE });
    assert.ok(rowsWith.length > 0);
    assert.deepStrictEqual(rowsWith, shape(none));
    assert.ok(rowsWith.some((x) => x[1] === 'fail'));
    assert.strictEqual(withFile.status, none.status);
  });
});

// ── Review follow-ups: stage narrowness and the two floors ──────────────────
test('T53 only the threshold gates are handed the settings (the other stages get undefined and the flag stays false)', () => {
  ['discovery-approved', 'benefit-metric-active', 'test-plan-complete', 'branch-complete', 'definition-of-done'].forEach((g) => {
    const rules = { settings: { acceptanceCriteriaMinimum: 4, givenWhenThenMinimum: 4 }, appliedToVerdict: false };
    assert.strictEqual(results.settingsForGate(g, rules), undefined, g);
    assert.strictEqual(rules.appliedToVerdict, false, g);
  });
  ['definition-complete', 'definition-of-ready', 'dor-signed-off'].forEach((g) => {
    const rules = { settings: { acceptanceCriteriaMinimum: 4, givenWhenThenMinimum: 4 }, appliedToVerdict: false };
    assert.strictEqual(results.settingsForGate(g, rules), rules.settings, g);
    assert.strictEqual(rules.appliedToVerdict, true, g);
  });
});
test('T54 the sentence uses the criteria floor for a count failure and the Given/When/Then floor for a Given/When/Then failure', () => {
  const rules = { floors: { acceptanceCriteriaMinimum: 3, givenWhenThenMinimum: 5 } };
  assert.strictEqual(results.thresholdSentence('H2 FAIL: minimum 6 ACs required, found 4', rules), SENTENCE(3));
  assert.strictEqual(results.thresholdSentence('H2 FAIL: fewer than 7 ACs in Given/When/Then format (found 5)', rules), SENTENCE(5));
  assert.strictEqual(results.thresholdSentence('H2 FAIL: fewer than 7 ACs in Given/When/Then format (found 4)', rules), '');
});

// ── AC11: the check list stays true to the code ──────────────────────────────
const WEB_FILES = ['src/web-ui/routes/journey.js', 'src/web-ui/modules/gate-check-results.js'];
function citedWebLines(listText) {
  const out = [];
  (function walk(v) {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (v && typeof v === 'object') {
      if (typeof v.file === 'string' && Number.isInteger(v.line) && typeof v.text === 'string' && WEB_FILES.indexOf(v.file) !== -1) out.push(v);
      Object.keys(v).forEach((k) => walk(v[k]));
    }
  })(JSON.parse(listText));
  return out;
}
function staleCitations(listText, fileTextOf) {
  return citedWebLines(listText).filter((c) => {
    const lines = norm(fileTextOf(c.file)).split('\n');
    return (lines[c.line - 1] || '').indexOf(c.text.trim()) === -1;
  });
}
const readRepo = (rel) => fs.readFileSync(path.join(root, ...rel.split('/')), 'utf8');
test('T47 AC11 node scripts/check-gate-list.js passes', () => {
  const r = spawnSync(process.execPath, ['scripts/check-gate-list.js'], { cwd: root, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
});
test('T48 AC11 every cited web line is at its cited line number', () => {
  const list = readRepo('governance/check-list.json');
  const cited = citedWebLines(list);
  assert.ok(cited.filter((c) => c.file === 'src/web-ui/routes/journey.js').length >= 14);
  assert.deepStrictEqual(staleCitations(list, readRepo).map((c) => c.file + ':' + c.line), []);
});
test('T49 AC11 negative control: a line moved in journey.js is caught', () => {
  const list = readRepo('governance/check-list.json');
  const moved = (f) => (f === 'src/web-ui/routes/journey.js' ? '\n' + readRepo(f) : readRepo(f));
  assert.ok(staleCitations(list, moved).length >= 14);
});
test('T50 AC11 the suites that run the gate list and the check list pass', () => {
  ['tests/check-gac-s4-web-check-results.js', 'tests/check-gac-s1-check-list.js'].forEach((f) => {
    const r = spawnSync(process.execPath, [f], { cwd: root, encoding: 'utf8', timeout: 240000, maxBuffer: 64 * 1024 * 1024 });
    assert.strictEqual(r.status, 0, f + '\n' + String(r.stdout).slice(-800) + r.stderr);
  });
});
test('T51 AC11 the web notes of the two threshold gates say the organisation\'s rule file sets them', () => {
  const list = JSON.parse(readRepo('governance/check-list.json'));
  ['definition', 'definition-of-ready'].forEach((key) => {
    const gate = list.entries.find((e) => e.type === 'gate' && e.key === key);
    assert.ok(gate, key);
    assert.ok(/organisation's rule file/.test(gate.note), key + ': ' + gate.note);
  });
  const def = list.entries.find((e) => e.type === 'gate' && e.key === 'definition');
  assert.ok(!/at least 3 acceptance criteria[^(]/.test(def.note.replace(/at least 3 acceptance criteria \(/, '')), 'the unqualified wording is gone');
});
test('T52 the test file does not hand-roll a request (Category F)', () => {
  const r = spawnSync(process.execPath, ['scripts/check-journey-fixture-usage.js', 'tests/check-gac-s10c1a-web-thresholds.js'], { cwd: root, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
});

// ── NFR ──────────────────────────────────────────────────────────────────────
test('N1 performance: settings add under 100 ms (median of 21), and one resolve per confirmation', async () => {
  writeFile('artefacts/f/stories/s1.md', fx('story-a.md'));
  const file = path.join(tmpRoot, 'artefacts/f/stories/s1.md');
  const median = (settings) => {
    realValidate(file, 'definition-of-ready', tmpRoot, undefined, settings);
    const t = [];
    for (let i = 0; i < 21; i++) { const s = process.hrtime.bigint(); realValidate(file, 'definition-complete', tmpRoot, undefined, settings); t.push(Number(process.hrtime.bigint() - s) / 1e6); }
    return t.sort((a, b) => a - b)[10];
  };
  const raised = { acceptanceCriteriaMinimum: 4, givenWhenThenMinimum: 4 };
  assert.ok(median(raised) - median(undefined) < 100);
  await confirm(DOR('a'));
  assert.strictEqual(resolveCalls.length, 1);
});
test('N2 security: file-derived text is escaped and the file note is never shown', async () => {
  const hostile = '# DoR\n**Story reference:** artefacts/f/stories/<b>x.md\n';
  const a = await confirm({ stage: 'definition-of-ready', artefact: hostile, accept: 'text/html' });
  assert.strictEqual(a.status, 422, a.text);
  assert.ok(a.text.indexOf('&lt;b&gt;x') !== -1 && a.text.indexOf('<b>x') === -1, a.text);
  const noteFile = '{"schemaVersion":1,"note":"NOTE-CANARY <script>x</script>","thresholds":{"acceptanceCriteriaMinimum":4,"givenWhenThenMinimum":4}}';
  const surfaces = [];
  for (const o of [Object.assign({ accept: 'text/html' }, DEF), Object.assign({ accept: 'text/html' }, DOR('a')), DOR('b')]) {
    const r = await confirm(Object.assign({ read: { outcome: 'text', text: noteFile } }, o));
    surfaces.push(r.text, r.page || '', r.lines.join('\n'));
  }
  surfaces.forEach((s) => assert.strictEqual(s.indexOf('NOTE-CANARY'), -1));
});
test('N3 accessibility: the notice keeps role="alert" and the sentence is inside it', async () => {
  const r = await confirm(Object.assign({ accept: 'text/html' }, DEF));
  const start = r.page.indexOf('role="alert"');
  assert.ok(start !== -1);
  const end = r.page.indexOf('</div>', start);
  assert.ok(decode(r.page.slice(start, end)).indexOf(SENTENCE(3)) !== -1);
});
test('N4 audit: the settings handed to each validator are exactly rules.settings, never in context', async () => {
  const gwt4 = makeStory(4, 4);
  const stages = [
    { stage: 'discovery', artefact: DISCOVERY_PASS }, { stage: 'benefit-metric', artefact: BENEFIT_PASS }, { stage: 'definition', story: gwt4, artefact: gwt4 },
    { stage: 'test-plan', artefact: PLAN_PASS }, { stage: 'definition-of-ready', artefact: fx('dor-story-a.md'), story: gwt4, plan: makePlan(4) },
  ];
  for (const s of stages) {
    await confirm(s);
    assert.ok(valCalls.length >= 1, s.stage);
    valCalls.forEach((c) => {
      assert.strictEqual(c.context, undefined, s.stage);
      if (c.settings !== undefined) assert.strictEqual(c.settings, resolveCalls[0].out.settings, s.stage);
    });
    if (s.stage === 'definition' || s.stage === 'definition-of-ready') assert.ok(valCalls.every((c) => c.settings === resolveCalls[0].out.settings), s.stage);
  }
});

(async () => {
  let passed = 0; let failed = 0;
  for (const t of tests) {
    try { await t.fn(); passed++; console.log('  PASS: ' + t.name); } catch (err) { failed++; console.log('  FAIL: ' + t.name + '\n       ' + (err && err.message || err)); }
  }
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
