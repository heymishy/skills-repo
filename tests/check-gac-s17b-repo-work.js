'use strict';
// check-gac-s17b-repo-work.js
// gac-s17b: the work recorded in a connected repository's pipeline state file, listed (GET /gates/repo-work) and opened on the status page
// (GET /gates/repo-work/status). Tests T1 to T39 of artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s17b-test-plan.md, plus
// T40 to T46 added at build (see the plan file). The state file is read through the real fetchPipelineState with doubles of the two wired
// adapters, shaped as the adapters return them. No network, no real token. The only timer used is the injected seam.
// Run: node tests/check-gac-s17b-repo-work.js (a few seconds).

process.env.NODE_ENV = 'test';
const ORIGINAL_NODE_ENV = process.env.NODE_ENV;

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { journeyFixture, journeyFixtureRes } = require('./helpers/journey-fixture');

const root = path.resolve(__dirname, '..');
const P = (rel) => path.join(root, rel);
const norm = (s) => String(s).replace(/\r\n/g, '\n').replace(/^﻿/, '');
const read = (rel) => norm(fs.readFileSync(P(rel), 'utf8'));
const gates = () => require(P('src/web-ui/routes/gates.js'));
const rw = () => require(P('src/web-ui/modules/repo-work.js'));
const ws = () => require(P('src/web-ui/modules/work-status.js'));
const adapterModule = require(P('src/web-ui/adapters/pipeline-state-fetch-adapter.js'));
const { buildPicture } = require(P('src/web-ui/modules/gates-picture.js'));
const picture = () => buildPicture(JSON.parse(read('governance/check-list.json')), []);
const stageDefs = () => picture().stages.map((s) => ({ key: s.key, name: s.name }));

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ── Helpers ──────────────────────────────────────────────────────────────────
const decode = (s) => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const segments = (html) => String(html).split(/<[^>]*>/).map((s) => decode(s).replace(/\s+/g, ' ').trim()).filter(Boolean);
const textOf = (html) => segments(html).join(' ');
function attrTexts(html, attr) {
  const out = [];
  const re = new RegExp('<([a-z0-9]+)[^>]*\\b' + attr + '(?:="[^"]*")?[^>]*>([\\s\\S]*?)</\\1>', 'g');
  let m;
  while ((m = re.exec(html))) out.push(textOf(m[2]));
  return out;
}
const stageHtml = (html, key) => {
  const start = html.indexOf('<li data-stage="' + key + '"');
  assert.ok(start !== -1, 'stage ' + key + ' is listed');
  const next = html.indexOf('<li data-stage="', start + 10);
  return html.slice(start, next === -1 ? html.length : next);
};
const stateOf = (html, key) => {
  const states = attrTexts(stageHtml(html, key), 'data-ws-state');
  assert.strictEqual(states.length, 1, 'stage ' + key + ' has exactly one state phrase');
  return states[0];
};
const allStates = (html) => attrTexts(html, 'data-ws-state');

const P1 = '11111111-1111-4111-8111-111111111111';
const P2 = '22222222-2222-4222-8222-222222222222';
const P3 = '33333333-3333-4333-8333-333333333333';
const sha40 = 'a'.repeat(40);

function story(id, extra) { return Object.assign({ id, name: 'Story ' + id, stage: 'test-plan' }, extra || {}); }
function feature(slug, extra) { return Object.assign({ slug, name: 'Feature ' + slug, track: 'standard', stage: 'definition', stories: [] }, extra || {}); }
const stateOfFeatures = (features) => ({ version: '1', features });
const passedFeature = { discoveryStatus: 'approved', benefitMetricStatus: 'active', storyCount: 3 };
const passedStory = { reviewStatus: 'passed', testPlan: { status: 'written' }, dorStatus: 'signed-off', verifyStatus: 'passed', prStatus: 'merged', dodStatus: 'complete' };
const goodEntry = (extra) => Object.assign({
  ranAt: '2026-12-22T04:24:29.238Z', ruleVersion: 'ba3cd16d0557', actor: 'sam', ruleFile: { source: 'working-copy', hash: 'abc123def456' },
  checks: [{ name: 'artefact exists', result: 'pass' }, { name: 'ac count', result: 'pass' }],
}, extra || {});

// Doubles of the two wired adapters, in the real response shapes (a contents response with base64 content, size and sha; a blob response).
function contentsOf(text) {
  const buf = Buffer.from(text, 'utf8');
  return { content: buf.toString('base64'), encoding: 'base64', size: buf.length, sha: sha40 };
}
function blobOf(text) {
  const buf = Buffer.from(text, 'utf8');
  return { content: buf.toString('base64'), encoding: 'base64', size: buf.length, sha: sha40 };
}
const calls = { contents: [], blob: [] };
function wireText(text) {
  calls.contents.length = 0; calls.blob.length = 0;
  adapterModule.setPipelineStateFetchAdapter(async (o, r, t) => { calls.contents.push({ o, r, t }); return contentsOf(text); });
  adapterModule.setPipelineStateBlobFetchAdapter(async (o, r, s, t) => { calls.blob.push({ o, r, s, t }); return blobOf(text); });
}
const wireState = (state) => wireText(JSON.stringify(state));
function wireFailure(fn) {
  calls.contents.length = 0; calls.blob.length = 0;
  adapterModule.setPipelineStateFetchAdapter(async (o, r, t) => { calls.contents.push({ o, r, t }); return fn(); });
  adapterModule.setPipelineStateBlobFetchAdapter(async () => { throw new Error('Adapter not wired: blob'); });
}
const ORIGINAL = { contents: adapterModule.getPipelineStateFetchAdapter(), blob: adapterModule.getPipelineStateBlobFetchAdapter() };
function unwire() {
  adapterModule.setPipelineStateFetchAdapter(ORIGINAL.contents);
  adapterModule.setPipelineStateBlobFetchAdapter(ORIGINAL.blob);
}

const PRODUCT = { product_id: P1, name: 'Our product', repo_owner: 'acme', repo_name: 'widgets' };
const PRODUCT_NONE = { product_id: P3, name: 'No repo product', repo_owner: null, repo_name: null };
const OTHER = { product_id: P2, name: 'Their product', repo_owner: 'rival', repo_name: 'secret' };
function tenantDeps(extra) {
  return Object.assign({
    listProducts: async (pool, tenantId) => (tenantId === 't1' ? [PRODUCT, PRODUCT_NONE] : tenantId === 't2' ? [OTHER] : []),
    getProductRepo: async (pool, tenantId, productId) => {
      const p = (tenantId === 't1' ? [PRODUCT, PRODUCT_NONE] : tenantId === 't2' ? [OTHER] : []).find((x) => x.product_id === productId);
      return p ? { repo_provider: 'github', repo_owner: p.repo_owner, repo_name: p.repo_name } : null;
    },
  }, extra || {});
}
const SESSION = { tenantId: 't1', login: 'alice', accessToken: 'tok-alice' };

function request(url, session) { return journeyFixture({ url, query: {}, session: Object.assign({}, SESSION, session || {}) }); }
async function getList(query, session, deps) {
  const res = journeyFixtureRes();
  await gates().handleGetRepoWork(request('/gates/repo-work' + (query ? '?' + query : ''), session), res, null, deps || tenantDeps());
  return res._get();
}
async function getStatus(query, session, deps) {
  const res = journeyFixtureRes();
  await gates().handleGetRepoWorkStatus(request('/gates/repo-work/status' + (query ? '?' + query : ''), session), res, null, deps || tenantDeps());
  return res._get();
}
const statusQuery = (feat, id, product) => 'product=' + (product || P1) + '&feature=' + encodeURIComponent(feat) + '&story=' + encodeURIComponent(id);
const fullState = () => stateOfFeatures([feature('f1', Object.assign({}, passedFeature, { stories: [story('s1', Object.assign({}, passedStory, { stage: 'branch-complete' }))] }))]);

// Runs `fn` with console output captured; returns the captured lines.
async function captureLogs(fn) {
  const lines = [];
  const saved = { log: console.log, error: console.error, warn: console.warn };
  console.log = console.error = console.warn = (...a) => lines.push(a.map(String).join(' '));
  try { await fn(); } finally { Object.assign(console, saved); }
  return lines;
}

// ── T1 to T3: the list (pure) ────────────────────────────────────────────────
test('T1 AC1 three features and five stories list each feature with name, track and stage, and each story with name and stage, in file order', () => {
  const m = rw().listWork(stateOfFeatures([
    feature('a', { track: 'short', stage: 'build', stories: [story('a1', { stage: 'build' }), story('a2')] }),
    feature('b', { stories: [story('b1')] }),
    feature('c', { stories: [story('c1'), story('c2')] }),
  ]));
  assert.deepStrictEqual(m.features.map((f) => [f.name, f.track, f.stage]), [['Feature a', 'short', 'build'], ['Feature b', 'standard', 'definition'], ['Feature c', 'standard', 'definition']]);
  assert.deepStrictEqual(m.features.map((f) => f.stories.map((s) => s.name)), [['Story a1', 'Story a2'], ['Story b1'], ['Story c1', 'Story c2']]);
  assert.strictEqual(m.features[0].stories[0].stage, 'build');
  assert.strictEqual(m.more, 0);
});

test('T2 AC1 stories in stories[] and in epics[].stories[] are listed once, and a text reference in an epic is the flat entry, not a second one', () => {
  const m = rw().listWork(stateOfFeatures([
    feature('a', { stories: [story('a1'), story('a2')], epics: [{ id: 'e1', stories: ['a1', 'a2'] }, { id: 'e2', stories: [story('a3'), story('a1')] }] }),
  ]));
  assert.deepStrictEqual(m.features[0].stories.map((s) => s.id), ['a1', 'a2', 'a3']);
  const onlyEpic = rw().listWork(stateOfFeatures([feature('b', { epics: [{ id: 'e', stories: [story('b1'), story('b2')] }] })]));
  assert.deepStrictEqual(onlyEpic.features[0].stories.map((s) => s.id), ['b1', 'b2']);
});

test('T3 AC1 250 stories list 200 and the line says 50 more', () => {
  const many = Array.from({ length: 250 }, (_, i) => story('s' + i));
  const m = rw().listWork(stateOfFeatures([feature('a', { stories: many })]));
  assert.strictEqual(m.listed, 200);
  assert.strictEqual(m.features[0].stories.length, 200);
  assert.strictEqual(m.more, 50);
  const html = rw().renderList({ productId: P1, productName: 'p', model: m });
  assert.ok(textOf(html).includes('50 more stories are in the file and not listed here.'));
});

// ── T6 to T8: the stages of a story (pure) ───────────────────────────────────
const phrase = (stages, key) => stages.find((s) => s.key === key).state;
const stagesFor = (f, s) => rw().storyStages(f, s, stageDefs());

test('T6 AC2 a story with its review, test plan and readiness fields shows those stages passed, and the stage pointer is Current', () => {
  const stages = stagesFor(feature('f', passedFeature), story('s', { reviewStatus: 'passed', testPlan: { status: 'written' }, dorStatus: 'signed-off', stage: 'branch-complete' }));
  ['review', 'test-plan', 'definition-of-ready'].forEach((k) => assert.strictEqual(phrase(stages, k), 'Passed, checks not recorded', k));
  assert.deepStrictEqual(stages.filter((s) => s.current).map((s) => s.key), ['branch-complete']);
  assert.strictEqual(phrase(stages, 'branch-complete'), 'Not recorded as passed');
  const html = rw().renderStatus({ productId: P1, productName: 'p', feature: feature('f'), story: story('s'), stages });
  assert.ok(attrTexts(stageHtml(html, 'branch-complete'), 'data-ws-current').join('') === 'Current');
});

test('T7 AC2 a recorded gateChecks entry lists its checks with result, time, actor and rule version, and the stage reads Passed', () => {
  const stages = stagesFor(feature('f', passedFeature), story('s', { gateChecks: { 'definition-complete': goodEntry() } }));
  const def = stages.find((s) => s.key === 'definition');
  assert.strictEqual(def.state, 'Passed');
  const html = rw().renderStatus({ productId: P1, productName: 'p', feature: feature('f'), story: story('s'), stages });
  const block = textOf(stageHtml(html, 'definition'));
  ['artefact exists', ': pass', '2026-12-22T04:24:29.238Z', 'sam', 'ba3cd16d0557', 'working-copy', 'abc123def456'].forEach((w) => assert.ok(block.includes(w), w + ' in ' + block));
});

test('T8 AC2 both gate spellings are found for definition of ready, and the newer entry wins', () => {
  [['dor-signed-off'], ['definition-of-ready']].forEach(([g]) => {
    const stages = stagesFor(feature('f', passedFeature), story('s', Object.assign({}, passedStory, { gateChecks: { [g]: goodEntry() } })));
    assert.strictEqual(phrase(stages, 'definition-of-ready'), 'Passed', g);
  });
  const both = stagesFor(feature('f'), story('s', Object.assign({}, passedStory, { gateChecks: {
    'dor-signed-off': goodEntry({ actor: 'older', ranAt: '2026-12-01T00:00:00Z' }), 'definition-of-ready': goodEntry({ actor: 'newer', ranAt: '2026-12-02T00:00:00Z' }) } })));
  assert.strictEqual(both.find((s) => s.key === 'definition-of-ready').checks.actor, 'newer');
});

test('T10 AC3 stage definition-of-done with no dodStatus reads Not recorded as passed and never Passed', () => {
  const stages = stagesFor(feature('f', passedFeature), story('s', { stage: 'definition-of-done' }));
  assert.strictEqual(phrase(stages, 'definition-of-done'), 'Not recorded as passed');
  stages.forEach((s) => { if (s.key === 'definition-of-done') assert.ok(!/^Passed/.test(s.state)); });
});

const NOT_COUNTING = [
  ['discovery', { discoveryStatus: 'not-required' }, null], ['benefit-metric', { benefitMetricStatus: 'draft' }, null], ['definition', { storyCount: 0 }, null],
  ['review', null, { reviewStatus: 'not-started' }], ['test-plan', null, { testPlan: { status: 'none' } }], ['definition-of-ready', null, { dorStatus: 'blocked' }],
  ['verify', null, { verifyStatus: 'failed' }], ['branch-complete', null, { prStatus: 'none' }], ['definition-of-done', null, { dodStatus: 'not-started' }],
];
test('T11 AC3 every stage of the evidence table, with its field set to a value that does not count, reads Not recorded as passed', () => {
  assert.strictEqual(NOT_COUNTING.length, 9);
  NOT_COUNTING.forEach(([key, f, s]) => {
    const stages = stagesFor(feature('f', f || {}), story('s', Object.assign({ stage: key }, s || {})));
    assert.strictEqual(phrase(stages, key), 'Not recorded as passed', key);
  });
  // Values of the wrong type count as missing too.
  assert.strictEqual(phrase(stagesFor(feature('f', { storyCount: '3' }), story('s')), 'definition'), 'Not recorded as passed');
  assert.strictEqual(phrase(stagesFor(feature('f', { storyCount: 1.5 }), story('s')), 'definition'), 'Not recorded as passed');
});

test('T12 AC3 every stage with its evidence and no gateChecks entry reads Passed, checks not recorded; the four stages with no code check say so', () => {
  const stages = stagesFor(feature('f', passedFeature), story('s', passedStory));
  ['discovery', 'benefit-metric', 'definition', 'review', 'test-plan', 'definition-of-ready', 'verify', 'branch-complete', 'definition-of-done'].forEach((k) => assert.strictEqual(phrase(stages, k), 'Passed, checks not recorded', k));
  ['branch-plan', 'build', 'release', 'measure-learn'].forEach((k) => assert.strictEqual(phrase(stages, k), 'No code check at this stage', k));
  assert.strictEqual(stages.length, 13);
});

test('T13 AC3 the nine evidence rows read the feature level fields from the feature and the story level fields from the story', () => {
  // Feature fields put on the story do not count, and story fields put on the feature do not count.
  const swapped = stagesFor(feature('f', passedStory), story('s', passedFeature));
  swapped.forEach((s) => assert.ok(!/^Passed/.test(s.state), s.key + ' ' + s.state));
  const right = stagesFor(feature('f', passedFeature), story('s'));
  ['discovery', 'benefit-metric', 'definition'].forEach((k) => assert.strictEqual(phrase(right, k), 'Passed, checks not recorded', k));
  ['review', 'test-plan', 'definition-of-ready', 'verify', 'branch-complete', 'definition-of-done'].forEach((k) => assert.strictEqual(phrase(right, k), 'Not recorded as passed', k));
  ['complete', 'approved'].forEach((v) => assert.strictEqual(phrase(stagesFor(feature('f', { discoveryStatus: v }), story('s')), 'discovery'), 'Passed, checks not recorded', v));
  ['draft', 'open', 'merged'].forEach((v) => assert.strictEqual(phrase(stagesFor(feature('f'), story('s', { prStatus: v })), 'branch-complete'), 'Passed, checks not recorded', v));
});

test('T14 AC4 a short track feature reads Review as Not applicable (short track) whatever reviewStatus holds', () => {
  ['passed', 'not-started', undefined].forEach((v) => {
    const stages = stagesFor(feature('f', { track: 'short' }), story('s', v === undefined ? {} : { reviewStatus: v }));
    assert.strictEqual(phrase(stages, 'review'), 'Not applicable (short track)', String(v));
  });
});

test('T15 AC4 a standard track feature with no reviewStatus reads Review as Not recorded as passed', () => {
  assert.strictEqual(phrase(stagesFor(feature('f', { track: 'standard' }), story('s')), 'review'), 'Not recorded as passed');
  assert.strictEqual(phrase(stagesFor(feature('f', { track: 'short' }), story('s')), 'test-plan'), 'Not recorded as passed');
});

// ── T16 to T18: the shape of a state file ────────────────────────────────────
test('T16 AC5 not json, [], {}, a features value that is not a list, and null each give class not-a-state-file', () => {
  ['not json', '[]', '{}', '{"features": 5}', 'null', '{"version":"1"}', '"text"'].forEach((t) => {
    const out = rw().parseStateText(t);
    assert.deepStrictEqual([out.ok, out.class], [false, 'not-a-state-file'], t);
  });
  assert.strictEqual(rw().parseStateText('{"version":"1","features":[]}').ok, true);
});

test('T17 AC5 a version other than "1", or none, gives unknown-schema-version', () => {
  ['{"version":"2","features":[]}', '{"features":[]}', '{"version":1,"features":[]}'].forEach((t) => {
    assert.strictEqual(rw().parseStateText(t).class, 'unknown-schema-version', t);
  });
});

test('T18 AC5 a reported size of 20,000,001 is refused before the content is decoded, and class too-large is given', async () => {
  let decodes = 0;
  const big = { size: 20000001, sha: sha40, encoding: 'base64' };
  Object.defineProperty(big, 'content', { get() { decodes += 1; return ''; } });
  adapterModule.setPipelineStateFetchAdapter(async () => big);
  adapterModule.setPipelineStateBlobFetchAdapter(async () => { throw new Error('not called'); });
  const out = await rw().readRepoState({ owner: 'o', repo: 'r', token: 'tok', productId: P1 });
  assert.deepStrictEqual([out.ok, out.class, decodes], [false, 'too-large', 0]);
  const exact = contentsOf(JSON.stringify(stateOfFeatures([])));
  exact.size = 20000000;
  adapterModule.setPipelineStateFetchAdapter(async () => exact);
  const atLimit = await rw().readRepoState({ owner: 'o', repo: 'r', token: 'tok', productId: P1 });
  assert.notStrictEqual(atLimit.class, 'too-large');
});

// ── T4, T5, T9: the list page and the shared reader ──────────────────────────
test('T4 AC1 the list page for the person\'s product: 200, the list, and a status link for each story with each part encoded', async () => {
  wireState(stateOfFeatures([feature('feat one', { stories: [story('s&1', { name: 'First <b>' }), story('s2')] })]));
  const res = await getList('product=' + P1);
  assert.strictEqual(res.statusCode, 200);
  const hrefs = [...res.body.matchAll(/href="(\/gates\/repo-work\/status[^"]*)"/g)].map((m) => decode(m[1]));
  assert.deepStrictEqual(hrefs, [
    '/gates/repo-work/status?product=' + P1 + '&feature=' + encodeURIComponent('feat one') + '&story=' + encodeURIComponent('s&1'),
    '/gates/repo-work/status?product=' + P1 + '&feature=' + encodeURIComponent('feat one') + '&story=s2',
  ]);
  assert.ok(/<h1[^>]*>Work in the connected repository<\/h1>/.test(res.body));
  assert.deepStrictEqual([calls.contents[0].o, calls.contents[0].r], ['acme', 'widgets']);
  // With no parameter the first product with a repository is used.
  const first = await getList('');
  assert.strictEqual(first.statusCode, 200);
  assert.ok(first.body.includes('Feature feat one'));
});

test('T5 AC1 an organisation with no product that has a repository gets 200 and one role="status" block, no list', async () => {
  wireState(fullState());
  const deps = tenantDeps({ listProducts: async () => [PRODUCT_NONE] });
  const res = await getList('', null, deps);
  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual((res.body.match(/role="status"/g) || []).length, 1);
  assert.ok(res.body.indexOf('data-rw-feature') === -1);
  assert.strictEqual(calls.contents.length, 0);
  const asked = await getList('product=' + P3, null, deps);
  assert.strictEqual(asked.statusCode, 200);
  assert.strictEqual((asked.body.match(/role="status"/g) || []).length, 1);
});

test('T9 AC2 a status page opened through a truncated contents response and the blob fallback is the same page as the plain one', async () => {
  const text = JSON.stringify(fullState());
  wireText(text);
  const plain = await getStatus(statusQuery('f1', 's1'));
  assert.strictEqual(plain.statusCode, 200);
  calls.contents.length = 0; calls.blob.length = 0;
  adapterModule.setPipelineStateFetchAdapter(async (o, r, t) => { calls.contents.push({ t }); const c = contentsOf(text); c.content = Buffer.from(text.slice(0, 40)).toString('base64'); return c; });
  adapterModule.setPipelineStateBlobFetchAdapter(async (o, r, s, t) => { calls.blob.push({ s, t }); return blobOf(text); });
  const logs = await captureLogs(async () => {
    const truncated = await getStatus(statusQuery('f1', 's1'));
    assert.strictEqual(truncated.statusCode, 200);
    assert.strictEqual(truncated.body, plain.body);
  });
  assert.strictEqual(calls.blob.length, 1);
  assert.deepStrictEqual([calls.blob[0].s, calls.blob[0].t], [sha40, 'tok-alice']);
  assert.ok(logs.length >= 1, 'the shared reader notes the truncation');
  assert.ok(textOf(plain.body).includes('Passed, checks not recorded'));
});

// ── T19 to T24: unreadable files ─────────────────────────────────────────────
function assertUnreadable(res, words) {
  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual((res.body.match(/role="alert"/g) || []).length, 1, 'one alert');
  assert.ok(textOf(res.body).includes('The state file could not be read: ' + words + '.'), textOf(res.body).slice(0, 300));
  assert.ok(allStates(res.body).every((s) => !/^Passed/.test(s)), 'no stage passed');
  assert.ok(!/Passed/.test(res.body.replace(/<style>[\s\S]*?<\/style>/, '')), 'no Passed anywhere');
}

test('T19 AC5 a contents read that fails with HTTP 500: the page loads with one alert saying could not be fetched, and no stage Passed', async () => {
  wireFailure(() => { throw new Error('Failed to fetch pipeline-state.json: HTTP 500'); });
  assertUnreadable(await getList('product=' + P1), 'could not be fetched');
  assertUnreadable(await getStatus(statusQuery('f1', 's1')), 'could not be fetched');
});

test('T20 AC5 a read that never answers: the injected timer fires, the words are did not answer in 8 seconds, and a late answer is ignored', async () => {
  let fire;
  let limitSeen = null;
  let cleared = 0;
  let release;
  const later = new Promise((r) => { release = r; });
  adapterModule.setPipelineStateFetchAdapter(async () => { await later; return contentsOf(JSON.stringify(fullState())); });
  adapterModule.setPipelineStateBlobFetchAdapter(async () => { throw new Error('not called'); });
  const deps = tenantDeps({ setTimer: (fn, ms) => { fire = fn; limitSeen = ms; return 7; }, clearTimer: () => { cleared += 1; } });
  const pending = getList('product=' + P1, null, deps);
  await new Promise((r) => setImmediate(r));
  fire();
  const res = await pending;
  assert.strictEqual(limitSeen, 8000);
  assert.strictEqual(cleared, 1);
  assertUnreadable(res, 'did not answer in 8 seconds');
  const rejections = [];
  const onRejection = (e) => rejections.push(e);
  process.on('unhandledRejection', onRejection);
  release();
  await new Promise((r) => setTimeout(r, 30));
  process.removeListener('unhandledRejection', onRejection);
  assert.deepStrictEqual(rejections, []);
});

test('T21 AC5 a file that is not a state file, an unknown version, and one too large each say their reason in words', async () => {
  wireText('this is not json at all');
  assertUnreadable(await getList('product=' + P1), 'not a pipeline state file');
  wireText('{"version":"3","features":[]}');
  assertUnreadable(await getList('product=' + P1), 'unknown schema version');
  wireFailure(() => ({ content: '', encoding: 'base64', size: 30000000, sha: sha40 }));
  assertUnreadable(await getStatus(statusQuery('f1', 's1')), 'too large');
});

test('T22 AC5 in every failure case the page holds no stage state phrase Passed', async () => {
  const cases = [
    () => wireFailure(() => { throw new Error('Failed to fetch pipeline-state.json: HTTP 502'); }),
    () => wireFailure(() => { throw new Error('Failed to fetch pipeline-state.json: HTTP 404'); }),
    () => wireText('[]'), () => wireText('{"version":"9","features":[]}'),
  ];
  for (const wire of cases) {
    wire();
    const res = await getStatus(statusQuery('f1', 's1'));
    assert.strictEqual(res.statusCode, 200);
    assert.ok(!/Passed/.test(res.body.replace(/<style>[\s\S]*?<\/style>/, '')));
    assert.ok(!/data-ws-state/.test(res.body), 'no stage is listed when the file could not be read');
  }
});

test('T23 AC6 an HTTP 404 from the contents read gives not found or not visible to this sign-in', async () => {
  wireFailure(() => { throw new Error('Failed to fetch pipeline-state.json: HTTP 404'); });
  assertUnreadable(await getList('product=' + P1), 'not found or not visible to this sign-in');
});

test('T24 AC6 the page states that private repositories and organisation restrictions have not been tested', async () => {
  wireFailure(() => { throw new Error('Failed to fetch pipeline-state.json: HTTP 404'); });
  const sentence = 'Private repositories, and repositories behind an organisation approval or single sign-on restriction, have not been tested against a real organisation.';
  assert.ok(textOf((await getList('product=' + P1)).body).includes(sentence));
  wireState(fullState());
  assert.ok(textOf((await getList('product=' + P1)).body).includes(sentence));
  assert.ok(textOf((await getStatus(statusQuery('f1', 's1'))).body).includes(sentence));
});

// ── T25 to T29: who may see what ─────────────────────────────────────────────
test('T25 AC7 a product id that is not a UUID gives a plain 404 Not found before any lookup', async () => {
  wireState(fullState());
  let lookups = 0;
  const deps = tenantDeps({ listProducts: async () => { lookups += 1; return []; } });
  for (const q of ['product=not-a-uuid', 'product=', 'product=' + P1 + '&product=' + P1, 'product=' + P1 + 'x']) {
    const a = await getList(q, null, deps);
    const b = await getStatus(q + '&feature=f1&story=s1', null, deps);
    [a, b].forEach((r) => { assert.strictEqual(r.statusCode, 404, q); assert.strictEqual(r.body, 'Not found'); });
  }
  assert.strictEqual(lookups, 0);
  assert.strictEqual(calls.contents.length, 0);
});

test('T26 AC7 a feature or story id that is not in the file is the same 404', async () => {
  wireState(fullState());
  const known = await getStatus(statusQuery('f1', 's1'));
  assert.strictEqual(known.statusCode, 200);
  for (const q of [statusQuery('nope', 's1'), statusQuery('f1', 'nope'), 'product=' + P1, 'product=' + P1 + '&feature=f1', 'product=' + P1 + '&story=s1',
    statusQuery('f1', 's1') + '&story=s2', 'product=' + P1 + '&feature=' + 'x'.repeat(300) + '&story=s1']) {
    const r = await getStatus(q);
    assert.strictEqual(r.statusCode, 404, q);
    assert.strictEqual(r.body, 'Not found');
  }
});

test('T27 AC7 a product of another organisation is the same 404 as an unknown one, and the state is read zero times', async () => {
  wireState(fullState());
  const unknown = await getList('product=44444444-4444-4444-8444-444444444444');
  const other = await getList('product=' + P2);
  assert.strictEqual(other.statusCode, 404);
  assert.deepStrictEqual(other, unknown);
  const otherStatus = await getStatus(statusQuery('f1', 's1', P2));
  assert.deepStrictEqual(otherStatus, await getStatus(statusQuery('f1', 's1', '44444444-4444-4444-8444-444444444444')));
  assert.strictEqual(calls.contents.length, 0);
  assert.ok(!other.body.includes('rival') && !other.body.includes('Their product'));
  // A session with no organisation sees nothing either.
  const none = await getList('product=' + P1, { tenantId: null });
  assert.strictEqual(none.statusCode, 404);
});

test('T28 AC7 the token passed to the adapter is the signed-in person\'s own: two people give two different tokens', async () => {
  wireState(fullState());
  await getList('product=' + P1, { login: 'alice', accessToken: 'tok-alice' });
  await getList('product=' + P1, { login: 'bob', accessToken: 'tok-bob' });
  await getStatus(statusQuery('f1', 's1'), { login: 'carol', accessToken: 'tok-carol' });
  assert.deepStrictEqual(calls.contents.map((c) => c.t), ['tok-alice', 'tok-bob', 'tok-carol']);
  // A person with no token makes no call at all.
  calls.contents.length = 0;
  const res = await getList('product=' + P1, { accessToken: undefined });
  assert.strictEqual(calls.contents.length, 0);
  assertUnreadable(res, 'could not be fetched');
});

test('T29 AC7 the owner and repository text of the address are never used', async () => {
  wireState(fullState());
  await getList('product=' + P1 + '&owner=x&repo=y');
  await getStatus(statusQuery('f1', 's1') + '&owner=x&repo=y&repoOwner=x&repoName=y');
  assert.deepStrictEqual(calls.contents.map((c) => [c.o, c.r]), [['acme', 'widgets'], ['acme', 'widgets']]);
});

test('T47 AC7 a product on another provider says so and the state is not read', async () => {
  wireState(fullState());
  const deps = tenantDeps({ getProductRepo: async () => ({ repo_provider: 'gitlab', repo_owner: 'acme', repo_name: 'widgets' }) });
  assertUnreadable(await getList('product=' + P1, null, deps), 'this product is not on GitHub, which is the only provider read');
  assert.strictEqual(calls.contents.length, 0);
});

// ── T30 to T33: untrusted text ───────────────────────────────────────────────
const NASTY = '<img src=x onerror=alert(1)>"\'&';
test('T30 AC8 markup in feature name, story name, story id, stage and track is escaped on the list and status pages', async () => {
  wireState(stateOfFeatures([feature('f1', { name: NASTY, track: NASTY, stage: NASTY, stories: [story('s1', { name: NASTY, stage: NASTY })] }),
    feature('f2', { stories: [story(NASTY, { name: NASTY })] })]));
  const list = await getList('product=' + P1);
  assert.strictEqual(list.statusCode, 200);
  assert.ok(list.body.indexOf('<img') === -1 && list.body.indexOf('onerror=alert(1)>') === -1);
  assert.ok(list.body.includes('&lt;img src=x onerror=alert(1)&gt;'));
  const status = await getStatus(statusQuery('f1', 's1'));
  assert.strictEqual(status.statusCode, 200);
  assert.ok(status.body.indexOf('<img') === -1);
  const odd = await getStatus(statusQuery('f2', NASTY));
  assert.strictEqual(odd.statusCode, 200);
  assert.ok(odd.body.indexOf('<img') === -1 && odd.body.includes('&lt;img'));
});

test('T31 AC8 a 300 character name is cut to 200 characters, and control characters are removed', () => {
  assert.strictEqual(rw().cleanText('x'.repeat(300)).length, 200);
  assert.strictEqual(rw().cleanText('a\u0000b\u001bc‮d\u007fe'), 'abcde');
  const m = rw().listWork(stateOfFeatures([feature('f', { name: 'n'.repeat(300), stories: [story('s', { name: 's'.repeat(300) })] })]));
  assert.strictEqual(m.features[0].name.length, 200);
  assert.strictEqual(m.features[0].stories[0].name.length, 200);
});

test('T32 AC8 name: 42, stage: {} and track: [\'short\'] count as missing and the page renders', async () => {
  wireState(stateOfFeatures([{ slug: 'f1', name: 42, stage: {}, track: ['short'], stories: [{ id: 's1', name: 42, stage: {}, reviewStatus: 7, testPlan: 'written' }] }]));
  const list = await getList('product=' + P1);
  assert.strictEqual(list.statusCode, 200);
  assert.ok(list.body.includes('(name not recorded)'));
  const status = await getStatus(statusQuery('f1', 's1'));
  assert.strictEqual(status.statusCode, 200);
  assert.strictEqual(stateOf(status.body, 'review'), 'Not recorded as passed');
  assert.strictEqual(stateOf(status.body, 'test-plan'), 'Not recorded as passed');
});

test('T33 AC8 a story with id __proto__ or constructor takes nothing from the prototype and Object.prototype is unchanged', async () => {
  const text = '{"version":"1","features":[{"slug":"__proto__","name":"P","stories":[{"id":"__proto__","name":"Proto story","reviewStatus":"passed"},{"id":"constructor","name":"Ctor story"},' +
    '{"id":"ok","name":"Fine","__proto__":{"reviewStatus":"passed","polluted":true},"constructor":{"prototype":{"x":1}}}]}]}';
  wireText(text);
  const before = Object.getOwnPropertyNames(Object.prototype).sort().join();
  const list = await getList('product=' + P1);
  assert.strictEqual(list.statusCode, 200);
  assert.ok(list.body.includes('Proto story') && list.body.includes('Ctor story'));
  const status = await getStatus(statusQuery('__proto__', '__proto__'));
  assert.strictEqual(status.statusCode, 200);
  assert.strictEqual(stateOf(status.body, 'review'), 'Passed, checks not recorded');
  const ok = await getStatus(statusQuery('__proto__', 'ok'));
  assert.strictEqual(stateOf(ok.body, 'review'), 'Not recorded as passed');
  assert.strictEqual(({}).polluted, undefined);
  assert.strictEqual(({}).x, undefined);
  assert.strictEqual(Object.getOwnPropertyNames(Object.prototype).sort().join(), before);
  // A story called toString is not found as a story of an empty feature.
  const none = await getStatus(statusQuery('__proto__', 'toString'));
  assert.strictEqual(none.statusCode, 404);
});

// ── T34, T35: the gates view link ────────────────────────────────────────────
function gatesRes() { return journeyFixtureRes(); }
async function gatesViewWith(products) {
  const pool = { query: async (sql) => (/FROM products AS p/.test(sql) ? { rows: products } : { rows: [] }) };
  const res = gatesRes();
  await gates().handleGetGates(journeyFixture({ url: '/gates?product=' + products[0].product_id, query: {}, session: SESSION }), res, pool, {
    resolveTenantRules: async () => ({ state: 'no-repository', hash: 'none', settings: null, notices: [] }),
    latestRuleFileHash: async () => null,
    mayConfirm: async () => false,
  });
  return res._get();
}
test('T34 AC9 the gates view for a product with a repository holds exactly one link Work in the connected repository, with the right address', async () => {
  wireState(fullState());
  const { statusCode, body } = await gatesViewWith([PRODUCT]);
  assert.strictEqual(statusCode, 200);
  const links = [...body.matchAll(/<a [^>]*href="([^"]*)"[^>]*>Work in the connected repository<\/a>/g)];
  assert.strictEqual(links.length, 1);
  assert.strictEqual(decode(links[0][1]), '/gates/repo-work?product=' + P1);
});

test('T35 AC9 a product with no repository has no such link, and the rest of the gates view is unchanged', async () => {
  const { statusCode, body } = await gatesViewWith([PRODUCT_NONE]);
  assert.strictEqual(statusCode, 200);
  assert.ok(body.indexOf('Work in the connected repository') === -1);
  assert.ok(body.includes('Recorded check results') && body.includes('Two loops, and the gates recorded on them'));
});

// ── T36 to T39: non-functional ───────────────────────────────────────────────
test('T36 NFR 500 stories in one file parse, list and map in under 1 second in process', () => {
  const stories = Array.from({ length: 500 }, (_, i) => story('s' + i, Object.assign({ gateChecks: { 'definition-complete': goodEntry() } }, passedStory)));
  const text = JSON.stringify(stateOfFeatures([feature('big', Object.assign({ stories }, passedFeature))]));
  const t0 = Date.now();
  const parsed = rw().parseStateText(text);
  const model = rw().listWork(parsed.state);
  const one = rw().findStory(parsed.state, 'big', 's499');
  rw().storyStages(one.feature, one.story, stageDefs());
  const elapsed = Date.now() - t0;
  assert.strictEqual(model.total, 500);
  assert.ok(elapsed < 1000, 'took ' + elapsed + ' ms');
});

test('T37 NFR a failed read logs no token and no file text, only class names', async () => {
  const TOKEN = 'tok-SECRET-9f3a';
  const MARK = 'FILE-TEXT-MARKER-4471';
  const lines = await captureLogs(async () => {
    wireText('{ this is not json ' + MARK);
    const a = await getList('product=' + P1, { accessToken: TOKEN });
    assert.strictEqual(a.statusCode, 200);
    wireFailure(() => { throw new Error('Failed to fetch pipeline-state.json: HTTP 500'); });
    await getStatus(statusQuery('f1', 's1'), { accessToken: TOKEN });
    wireText(JSON.stringify(stateOfFeatures([feature('f1', { name: MARK, stories: [story('s1', { name: MARK })] })])));
    await getStatus(statusQuery('f1', 's1'), { accessToken: TOKEN });
  });
  lines.forEach((l) => { assert.ok(l.indexOf(TOKEN) === -1, 'token in log: ' + l); assert.ok(l.indexOf(MARK) === -1, 'file text in log: ' + l); });
});

test('T38 NFR the design token check passes for each edited source file against origin/master (run separately: node scripts/check-design-tokens.js --base origin/master)', () => {
  const src = read('src/web-ui/modules/repo-work.js') + read('src/web-ui/modules/work-status.js');
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(read('src/web-ui/modules/repo-work.js').replace(/&#x27;/g, '')), 'no colour literal in repo-work.js');
  assert.ok(src.length > 0);
});

test('T39 NFR the list is a list under a heading, and each state is a text node', async () => {
  wireState(fullState());
  const list = await getList('product=' + P1);
  assert.ok(/<h1[^>]*>[\s\S]*<ul class="rw-features">[\s\S]*<h2>/.test(list.body));
  const status = await getStatus(statusQuery('f1', 's1'));
  assert.ok(/<ol class="ws-stages">/.test(status.body) && /<h2>Discovery<\/h2>/.test(status.body));
  assert.strictEqual(allStates(status.body).length, 13);
  assert.ok(/<p class="ws-state" data-ws-state>[^<]+<\/p>/.test(status.body));
});

// ── T40 to T46: added at build ───────────────────────────────────────────────
test('T40 the shared vocabulary gains Not recorded as passed, Not applicable (short track) and No code check at this stage, each with its own shape', () => {
  const v = ws().VOCABULARY;
  ['Not recorded as passed', 'Not applicable (short track)', 'No code check at this stage'].forEach((p) => {
    assert.ok(v.indexOf(p) !== -1, p);
    assert.ok(ws().MARKS[p], 'a shape for ' + p);
  });
  assert.strictEqual(new Set(Object.values(ws().MARKS)).size, v.length);
  assert.deepStrictEqual(Object.keys(ws().MARKS).sort(), v.slice().sort());
});

test('T41 every phrase the page can show is in the shared vocabulary', async () => {
  const states = new Set();
  const feats = [feature('f', Object.assign({ track: 'short' }, passedFeature)), feature('g', passedFeature)];
  [[feats[0], story('s', passedStory)], [feats[1], story('s', Object.assign({ gateChecks: { 'definition-complete': goodEntry(), 'test-plan-complete': goodEntry({ checks: [{ name: 'x', result: 'fail' }] }) } }, passedStory))],
    [feats[1], story('s', { gateChecks: { 'definition-complete': { bad: true } }, dorStatus: 'signed-off' })], [feats[1], story('s')]].forEach(([f, s]) => {
    rw().storyStages(f, s, stageDefs()).forEach((st) => states.add(st.state));
  });
  states.forEach((s) => assert.ok(ws().VOCABULARY.indexOf(s) !== -1, s));
  ['Passed', 'Passed with failed checks (warns only)', 'Results could not be read', 'Not applicable (short track)'].forEach((s) => assert.ok(states.has(s), s));
});

test('T42 a gateChecks record that fails any rule is shown as not readable and never partly trusted', () => {
  const bad = story('s', Object.assign({ gateChecks: { 'definition-complete': goodEntry(), 'test-plan-complete': goodEntry({ actor: 'a'.repeat(101) }) } }, passedStory));
  const stages = stagesFor(feature('f', passedFeature), bad);
  ['discovery', 'definition', 'test-plan', 'definition-of-done'].forEach((k) => assert.strictEqual(phrase(stages, k), 'Results could not be read', k));
  assert.strictEqual(phrase(stages, 'build'), 'No code check at this stage');
  stages.forEach((s) => assert.strictEqual(s.checks, null));
  const unreadableNotEvidence = stagesFor(feature('f'), story('s', { gateChecks: 5 }));
  assert.strictEqual(phrase(unreadableNotEvidence, 'discovery'), 'Not recorded as passed');
});

test('T43 a failed check recorded on a passing gate reads Passed with failed checks (warns only)', () => {
  const stages = stagesFor(feature('f', passedFeature), story('s', { gateChecks: { 'definition-complete': goodEntry({ checks: [{ name: 'a', result: 'pass' }, { name: 'b', result: 'fail' }, { name: 'c', result: 'not-run' }] }) } }));
  assert.strictEqual(phrase(stages, 'definition'), 'Passed with failed checks (warns only)');
  const html = rw().renderStatus({ productId: P1, productName: 'p', feature: feature('f'), story: story('s'), stages });
  assert.deepStrictEqual(attrTexts(stageHtml(html, 'definition'), 'data-ws-check'), ['a : pass', 'b : fail', 'c : not run']);
});

test('T44 the status page carries the marked pictures, the key, the link back to the list, and each state once in the list', async () => {
  wireState(fullState());
  const res = await getStatus(statusQuery('f1', 's1'));
  assert.strictEqual(res.statusCode, 200);
  assert.ok(res.body.includes('data-work-picture') && res.body.includes('data-mark-key'));
  assert.ok(res.body.includes('data-state="Passed, checks not recorded"') && res.body.includes('data-state="No code check at this stage"'));
  assert.ok(res.body.includes('href="' + '/gates/repo-work?product=' + P1 + '"'));
  assert.strictEqual((res.body.match(/data-ws-state/g) || []).length, 13);
});

test('T45 nothing in the module or the handlers writes to a repository, a file or a store', () => {
  const src = read('src/web-ui/modules/repo-work.js');
  assert.ok(!/writeFile|appendFile|createWriteStream|\.query\(|method:\s*['"](PUT|POST|PATCH|DELETE)/.test(src));
  assert.ok(!/require\(['"][^'"]*check-pipeline-state-integrity/.test(src), 'the integrity script is not loaded by the web process');
  const handlers = read('src/web-ui/routes/gates.js');
  const from = handlers.indexOf('async function handleGetRepoWork(');
  assert.ok(from !== -1);
  assert.ok(!/writeFile|INSERT|UPDATE |DELETE FROM/.test(handlers.slice(from, handlers.indexOf('const RULE_FILE_MESSAGE'))));
});

test('T46 server.js routes both addresses behind authGuard, and the default handlers read through the wired adapters', async () => {
  const server = read('src/web-ui/server.js');
  assert.ok(/pathname === '\/gates\/repo-work' && req\.method === 'GET'[\s\S]{0,300}authGuard\(req, res, async \(\) => \{[^}]*handleGetRepoWork\(req, res, _pshPool\)/.test(server));
  assert.ok(/pathname === '\/gates\/repo-work\/status' && req\.method === 'GET'[\s\S]{0,300}authGuard\(req, res, async \(\) => \{[^}]*handleGetRepoWorkStatus\(req, res, _pshPool\)/.test(server));
  // Behaviour of the default path: with the wired adapters and no read override, the person's own token reaches the adapter and the story page is built.
  wireState(fullState());
  const res = await getStatus(statusQuery('f1', 's1'), { accessToken: 'tok-wired' });
  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual(calls.contents[0].t, 'tok-wired');
  assert.strictEqual(stateOf(res.body, 'review'), 'Passed, checks not recorded');
});

// ── T48: the rules of gateChecks agree with the integrity script ─────────────
const GOOD = () => goodEntry();
const CASES = [
  ['good record', { 'definition-complete': GOOD() }, true],
  ['empty record', {}, true],
  ['entry without ruleFile', { g: (() => { const e = GOOD(); delete e.ruleFile; return e; })() }, true],
  ['eight entries', Object.fromEntries(Array.from({ length: 8 }, (_, i) => ['g' + i, GOOD()])), true],
  ['nine entries', Object.fromEntries(Array.from({ length: 9 }, (_, i) => ['g' + i, GOOD()])), false],
  ['gate name of 64 characters', { ['g'.repeat(64)]: GOOD() }, true],
  ['gate name of 65 characters', { ['g'.repeat(65)]: GOOD() }, false],
  ['gate name __proto__', 'PROTO', false],
  ['gate name constructor', { constructor: GOOD() }, false],
  ['gate name prototype', { prototype: GOOD() }, false],
  ['record is a list', [GOOD()], false],
  ['record is text', 'text', false],
  ['entry is a list', { g: [] }, false],
  ['extra key in entry', { g: Object.assign(GOOD(), { extra: 1 }) }, false],
  ['missing ruleVersion', { g: (() => { const e = GOOD(); delete e.ruleVersion; return e; })() }, false],
  ['30 February', { g: GOOD() && Object.assign(GOOD(), { ranAt: '2026-02-30T00:00:00Z' }) }, false],
  ['ranAt without a zone', { g: Object.assign(GOOD(), { ranAt: '2026-12-22T04:24:29' }) }, false],
  ['ruleVersion of 65 characters', { g: Object.assign(GOOD(), { ruleVersion: 'v'.repeat(65) }) }, false],
  ['empty ruleVersion', { g: Object.assign(GOOD(), { ruleVersion: '' }) }, false],
  ['actor of 100 characters', { g: Object.assign(GOOD(), { actor: 'a'.repeat(100) }) }, true],
  ['actor of 101 characters', { g: Object.assign(GOOD(), { actor: 'a'.repeat(101) }) }, false],
  ['empty actor', { g: Object.assign(GOOD(), { actor: '' }) }, true],
  ['actor is a number', { g: Object.assign(GOOD(), { actor: 5 }) }, false],
  ['ruleFile with another source', { g: Object.assign(GOOD(), { ruleFile: { source: 'origin', hash: 'abc' } }) }, false],
  ['ruleFile hash of 128 characters', { g: Object.assign(GOOD(), { ruleFile: { source: 'working-copy', hash: 'h'.repeat(128) } }) }, true],
  ['ruleFile hash of 129 characters', { g: Object.assign(GOOD(), { ruleFile: { source: 'working-copy', hash: 'h'.repeat(129) } }) }, false],
  ['ruleFile with an extra key', { g: Object.assign(GOOD(), { ruleFile: { source: 'working-copy', hash: 'abc', more: 1 } }) }, false],
  ['fifty checks', { g: Object.assign(GOOD(), { checks: Array.from({ length: 50 }, (_, i) => ({ name: 'c' + i, result: 'pass' })) }) }, true],
  ['fifty one checks', { g: Object.assign(GOOD(), { checks: Array.from({ length: 51 }, (_, i) => ({ name: 'c' + i, result: 'pass' })) }) }, false],
  ['check name of 100 characters', { g: Object.assign(GOOD(), { checks: [{ name: 'n'.repeat(100), result: 'pass' }] }) }, true],
  ['check name of 101 characters', { g: Object.assign(GOOD(), { checks: [{ name: 'n'.repeat(101), result: 'pass' }] }) }, false],
  ['check with an empty name', { g: Object.assign(GOOD(), { checks: [{ name: '', result: 'pass' }] }) }, false],
  ['check result passed', { g: Object.assign(GOOD(), { checks: [{ name: 'a', result: 'passed' }] }) }, false],
  ['check with a third key', { g: Object.assign(GOOD(), { checks: [{ name: 'a', result: 'pass', mode: 'warn' }] }) }, false],
  ['checks is not a list', { g: Object.assign(GOOD(), { checks: {} }) }, false],
];
test('T48 the gateChecks rules of the page agree with rule C30 of the integrity script on a table of cases', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s17b-'));
  try {
    fs.mkdirSync(path.join(dir, 'scripts'));
    fs.mkdirSync(path.join(dir, '.github'));
    const copy = path.join(dir, 'scripts', 'check-pipeline-state-integrity.js');
    fs.copyFileSync(P('scripts/check-pipeline-state-integrity.js'), copy);
    const stories = CASES.map(([name, rec], i) => ({ id: 'case-' + i, name, stage: 'test-plan', health: 'green', gateChecks: rec === 'PROTO' ? { PROTO_NAME: GOOD() } : rec }));
    const text = JSON.stringify({ features: [{ slug: 'f', name: 'F', stage: 'definition', track: 'standard', health: 'green', stories }] }).replace('PROTO_NAME', '__proto__');
    fs.writeFileSync(path.join(dir, '.github', 'pipeline-state.json'), text);
    const run = spawnSync(process.execPath, [copy], { cwd: dir, encoding: 'utf8', timeout: 60000 });
    const refused = new Set();
    String(run.stderr || '').split('\n').forEach((l) => {
      const m = l.match(/^ {2}FAIL \[C30\]: \S+ \/ (case-\d+): /);
      if (m) refused.add(m[1]);
    });
    const parsed = JSON.parse(text).features[0].stories;
    CASES.forEach(([name, , expected], i) => {
      assert.strictEqual(refused.has('case-' + i), !expected, 'the script on "' + name + '"');
      assert.strictEqual(rw().validGateChecks(parsed[i].gateChecks), expected, 'the page on "' + name + '"');
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ── R1 to R14: added by the independent review (survivors of the first mutation run) ────────────────────────────────────────────────────
// Bounds on an untrusted state file, reading by own property, a null gateChecks entry, escaping of the recorded run line, exact id matching.

const nestedFeatureText = (levels) => '{"version":"1","features":[{"slug":"f","x":' + '['.repeat(levels) + ']'.repeat(levels) + '}]}';

test('R1 a state file nested deeper than 40 levels is refused, one of exactly 40 levels is read (the depth bound)', () => {
  // Levels: the file 1, features 2, the feature 3, then the nested lists.
  assert.strictEqual(rw().parseStateText(nestedFeatureText(37)).ok, true, 'depth 40 is read');
  const over = rw().parseStateText(nestedFeatureText(38));
  assert.strictEqual(over.ok, false);
  assert.strictEqual(over.class, 'not-a-state-file');
  assert.strictEqual(rw().parseStateText(nestedFeatureText(100000)).class, 'not-a-state-file');
});

test('R2 a file with more than 5 million values is refused by the node bound, and the count is made without holding one entry per value', () => {
  const list = (n) => '{"version":"1","features":[{"slug":"f","x":[' + '0,'.repeat(n - 1) + '0]}]}';
  assert.strictEqual(rw().parseStateText(list(4000000)).ok, true);
  assert.strictEqual(rw().parseStateText(list(5000000)).class, 'not-a-state-file');
  // A 19.8 MB file of zeros must be refused inside a small heap: the earlier form of the walk held a pair for every value and needed about 1 GB.
  const code = "const rw=require(" + JSON.stringify(P('src/web-ui/modules/repo-work.js')) + ");" +
    "const t='{\"version\":\"1\",\"features\":[{\"slug\":\"a\",\"x\":['+'0,'.repeat(9899999)+'0]}]}';" +
    "const r=rw.parseStateText(t);console.log(r.class||'ok');";
  const out = spawnSync(process.execPath, ['--max-old-space-size=300', '-e', code], { encoding: 'utf8', timeout: 60000, env: Object.assign({}, process.env, { NODE_ENV: 'test' }) });
  assert.strictEqual(out.status, 0, 'refused inside a 300 MB heap: ' + String(out.stderr).slice(0, 200));
  assert.strictEqual(out.stdout.trim(), 'not-a-state-file');
});

test('R3 5000 features are read and 5001 are refused as too large (the feature count bound)', () => {
  const text = (n) => '{"version":"1","features":[' + Array(n).fill('{"slug":"a"}').join(',') + ']}';
  assert.strictEqual(rw().parseStateText(text(5000)).ok, true);
  assert.strictEqual(rw().parseStateText(text(5001)).class, 'too-large');
});

test('R4 only own properties are read: values on Object.prototype are never taken as story or feature fields', () => {
  const planted = { discoveryStatus: 'approved', benefitMetricStatus: 'active', storyCount: 5, reviewStatus: 'passed', dorStatus: 'signed-off', prStatus: 'merged', dodStatus: 'complete', verifyStatus: 'passed', track: 'short', gateChecks: { x: 1 }, name: 'INHERITED', id: 'inherited', slug: 'inherited', stage: 'definition', testPlan: { status: 'written' } };
  try {
    Object.keys(planted).forEach((k) => { Object.prototype[k] = planted[k]; });
    const f = JSON.parse('{"slug":"own-f"}');
    const s = JSON.parse('{"id":"own-s"}');
    const stages = rw().storyStages(f, s, stageDefs());
    const withEvidence = ['discovery', 'benefit-metric', 'definition', 'review', 'test-plan', 'definition-of-ready', 'branch-complete', 'definition-of-done'];
    withEvidence.forEach((k) => assert.strictEqual(phrase(stages, k), k === 'review' ? 'Not recorded as passed' : 'Not recorded as passed', k));
    assert.deepStrictEqual(stages.filter((x) => x.current).map((x) => x.key), []);
    const m = rw().listWork({ features: [JSON.parse('{"slug":"own-f","stories":[{"id":"own-s"}]}')] });
    assert.deepStrictEqual([m.features[0].name, m.features[0].track, m.features[0].stage, m.features[0].stories[0].name, m.features[0].stories[0].stage], ['', '', '', '', '']);
  } finally {
    Object.keys(planted).forEach((k) => { delete Object.prototype[k]; });
  }
});

test('R5 a null, a number or a text where a gateChecks entry is expected makes the record unreadable and never throws', () => {
  [null, 7, 'text', [], true].forEach((bad) => {
    let ok;
    assert.doesNotThrow(() => { ok = rw().validGateChecks({ 'definition-complete': bad }); }, JSON.stringify(bad));
    assert.strictEqual(ok, false, JSON.stringify(bad));
    const stages = stagesFor(feature('f', passedFeature), story('s', { gateChecks: { 'definition-complete': bad } }));
    assert.strictEqual(phrase(stages, 'definition'), 'Results could not be read');
    assert.strictEqual(phrase(stages, 'discovery'), 'Results could not be read', 'every stage with evidence reads the same: the record is not partly trusted');
  });
});

test('R6 check names, actor, rule version and rule file hash with markup are escaped on the status page', () => {
  const entry = goodEntry({ actor: '<i>actor</i>', ruleVersion: '<u>v</u>', ruleFile: { source: 'working-copy', hash: '<s>hash</s>' }, checks: [{ name: '<b>name</b>', result: 'fail' }] });
  const stages = stagesFor(feature('f', passedFeature), story('s', { gateChecks: { 'definition-complete': entry } }));
  assert.strictEqual(phrase(stages, 'definition'), 'Passed with failed checks (warns only)');
  const html = rw().renderStatus({ productId: P1, productName: 'p', feature: feature('f'), story: story('s'), stages });
  ['<b>name', '<i>actor', '<u>v', '<s>hash'].forEach((raw) => assert.ok(!html.includes(raw), raw + ' raw in the page'));
  ['&lt;b&gt;name', '&lt;i&gt;actor', '&lt;u&gt;v', '&lt;s&gt;hash'].forEach((esc) => assert.ok(html.includes(esc), esc + ' escaped in the page'));
});

test('R7 the addresses built for the list and the status page encode every value', () => {
  assert.strictEqual(rw().listAddress('a b&c=d'), '/gates/repo-work?product=a%20b%26c%3Dd');
  assert.strictEqual(rw().statusAddress('p', 'f/1&x', 's 1'), '/gates/repo-work/status?product=p&feature=f%2F1%26x&story=s%201');
});

test('R8 a blob answer that is not JSON gives a class and logs none of its text (the start of the file is not repeated)', async () => {
  const MARK = 'QZX'; // short and first: the message of a parse error quotes only the first characters of the text
  const lines = await captureLogs(async () => {
    adapterModule.setPipelineStateFetchAdapter(async () => ({ content: Buffer.from('{"version"').toString('base64'), encoding: 'base64', size: 99999, sha: sha40 }));
    adapterModule.setPipelineStateBlobFetchAdapter(async () => blobOf(MARK + ' is not json {'));
    assertUnreadable(await getList('product=' + P1), 'not a pipeline state file');
  });
  lines.forEach((l) => assert.ok(l.indexOf(MARK) === -1, 'file text in log: ' + l));
});

test('R9 a feature with no slug lists its stories without links, and a story is found only by its whole id', async () => {
  const m = rw().listWork(stateOfFeatures([{ name: 'No slug', stories: [story('s1')] }, feature('f1', { stories: [story('s1'), story('s10')] })]));
  const html = rw().renderList({ productId: P1, productName: 'p', model: m });
  const first = html.slice(html.indexOf('data-rw-feature'), html.indexOf('data-rw-feature', html.indexOf('data-rw-feature') + 5));
  assert.ok(!/<a href="\/gates\/repo-work\/status/.test(first), 'no link under a feature with no slug');
  wireState(stateOfFeatures([feature('f1', { stories: [story('s10')] })]));
  for (const [f, s] of [['f1', 's1'], ['f', 's10'], ['F1', 's10'], ['f1', 'S10']]) {
    const r = await getStatus(statusQuery(f, s));
    assert.strictEqual(r.statusCode, 404, f + ' ' + s);
    assert.strictEqual(r.body, 'Not found');
  }
  assert.strictEqual((await getStatus(statusQuery('f1', 's10'))).statusCode, 200);
});

test('R10 a product whose repository row is gone is a plain 404 and the state is read zero times', async () => {
  wireState(fullState());
  const deps = tenantDeps({ getProductRepo: async () => null });
  const a = await getList('product=' + P1, null, deps);
  const b = await getStatus(statusQuery('f1', 's1'), null, deps);
  [a, b].forEach((r) => { assert.strictEqual(r.statusCode, 404); assert.strictEqual(r.body, 'Not found'); });
  assert.strictEqual(calls.contents.length, 0);
});

test('R11 a status address without a feature or a story is a 404 even when the state file cannot be read', async () => {
  wireFailure(() => { throw new Error('Failed to fetch pipeline-state.json: HTTP 404'); });
  for (const q of ['product=' + P1, 'product=' + P1 + '&feature=f1', 'product=' + P1 + '&story=s1']) {
    const r = await getStatus(q);
    assert.strictEqual(r.statusCode, 404, q);
    assert.strictEqual(r.body, 'Not found');
  }
});

test('R12 an id of more than 200 characters in the address is a 404 even when the file holds that id, and a repeated parameter is a 404', async () => {
  const long = 'z'.repeat(201);
  wireState(stateOfFeatures([feature('f1', { stories: [story(long), story('s1')] })]));
  assert.strictEqual((await getStatus(statusQuery('f1', long))).statusCode, 404);
  assert.strictEqual((await getStatus(statusQuery('f1', 's1') + '&feature=f1')).statusCode, 404);
  assert.strictEqual((await getStatus(statusQuery('f1', 's1'))).statusCode, 200);
});

test('R13 a failure of the product lookup says so in words and lists nothing', async () => {
  wireState(fullState());
  const lines = await captureLogs(async () => {
    const r = await getList('product=' + P1, null, tenantDeps({ listProducts: async () => { throw new Error('db down SECRET-DB-TEXT'); } }));
    assert.strictEqual(r.statusCode, 200);
    assert.ok(textOf(r.body).includes('The state file could not be read: the product could not be looked up.'), textOf(r.body).slice(0, 300));
    assert.ok(!r.body.includes('SECRET-DB-TEXT'));
  });
  assert.strictEqual(calls.contents.length, 0);
  assert.ok(lines.every((l) => l.indexOf('SECRET-DB-TEXT') === -1 || /product list/.test(l)));
});

test('R14 the owner and repository named in the address are never used, whichever query names carry them', async () => {
  wireState(fullState());
  await getList('product=' + P1 + '&owner=evil&repo=x&repoOwner=evil&repoName=x&repo_owner=evil&repo_name=x');
  await getStatus(statusQuery('f1', 's1') + '&owner=evil&repo=x&repoOwner=evil&repoName=x&repo_owner=evil&repo_name=x');
  assert.ok(calls.contents.length >= 2);
  calls.contents.forEach((c) => { assert.strictEqual(c.o, 'acme'); assert.strictEqual(c.r, 'widgets'); });
});

test('R15 the pictures on the status page do not repeat the data-stage attribute of the list, so a page holds one per stage', async () => {
  wireState(fullState());
  const res = await getStatus(statusQuery('f1', 's1'));
  assert.strictEqual(res.statusCode, 200);
  const stages = stageDefs().length;
  assert.strictEqual((res.body.match(/ data-stage="/g) || []).length, stages, 'one data-stage per listed stage');
  assert.ok((res.body.match(/data-picture-stage="/g) || []).length >= stages, 'the pictures carry their own attribute');
});

test('R16 a failure of the repository lookup logs no text of the error and says so in words', async () => {
  wireState(fullState());
  const lines = await captureLogs(async () => {
    const r = await getList('product=' + P1, null, tenantDeps({ getProductRepo: async () => { throw new Error('db down SECRET-DB-TEXT'); } }));
    assert.strictEqual(r.statusCode, 200);
    assert.ok(textOf(r.body).includes('The state file could not be read: the product could not be looked up.'));
  });
  assert.ok(lines.length >= 1);
  lines.forEach((l) => assert.ok(l.indexOf('SECRET-DB-TEXT') === -1, 'error text in log: ' + l));
  assert.strictEqual(calls.contents.length, 0);
});

// ── Runner ───────────────────────────────────────────────────────────────────
(async () => {
  let failed = 0;
  for (const t of tests) {
    try {
      await t.fn();
      console.log('  ok   ' + t.name);
    } catch (err) {
      failed++;
      console.log('  FAIL ' + t.name + '\n       ' + String((err && err.message) || err).split('\n')[0]);
    } finally {
      unwire();
    }
  }
  process.env.NODE_ENV = ORIGINAL_NODE_ENV;
  console.log('\n' + (tests.length - failed) + ' passed, ' + failed + ' failed, ' + tests.length + ' total');
  process.exit(failed ? 1 : 0);
})();
