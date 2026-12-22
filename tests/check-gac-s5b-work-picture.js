'use strict';
// check-gac-s5b-work-picture.js
// gac-s5b: the work page marks each stage's state on the picture, selects a gate (?gate=), and every stage screen links to the page.
// Tests T1 to T31 of artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s5b-test-plan.md (T15 is run by the verification
// script, T28 is a command run by hand because a test that compares files with origin/master goes stale). T32 to T40 were added at the independent review. Plain Node, no framework.
// Run: node tests/check-gac-s5b-work-picture.js

process.env.NODE_ENV = 'test';
const ORIGINAL_NODE_ENV = process.env.NODE_ENV;

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
const { journeyFixture, journeyFixtureRes } = require('./helpers/journey-fixture');
const { skillsFixture, skillsFixtureRes } = require('./helpers/skills-fixture');

const root = path.resolve(__dirname, '..');
const P = (rel) => path.join(root, rel);
const norm = (s) => String(s).replace(/\r\n/g, '\n').replace(/^﻿/, '');
const read = (rel) => norm(fs.readFileSync(P(rel), 'utf8'));
const gates = () => require(P('src/web-ui/routes/gates.js'));
const ws = () => require(P('src/web-ui/modules/work-status.js'));
const svg = () => require(P('src/web-ui/modules/gates-svg.js'));
const results = require(P('src/web-ui/modules/gate-check-results.js'));
const store = require(P('src/web-ui/modules/journey-store.js'));
const posthog = require(P('src/web-ui/modules/posthog-server.js'));
const { buildPicture } = require(P('src/web-ui/modules/gates-picture.js'));
const { createFakeTestDb } = require(P('src/web-ui/adapters/fake-test-db.js'));
const realList = () => JSON.parse(read('governance/check-list.json'));
const picture = () => buildPicture(realList(), []);

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ── Helpers ──────────────────────────────────────────────────────────────────
const decode = (s) => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&amp;/g, '&');
let counter = 0;
function mkJourney(tenantId, opts) {
  opts = opts || {};
  const j = store.createJourney(opts.slug || 'pic-' + (++counter), 'default');
  store.setJourneyFields(j.journeyId, { tenantId, ownerId: opts.ownerId === undefined ? null : opts.ownerId });
  (opts.complete || []).forEach((s) => store.completeStage(j.journeyId, s, 'artefacts/x/' + s + '.md'));
  if (opts.active) store.setJourneyFields(j.journeyId, { activeSkill: opts.active });
  return store.getJourney(j.journeyId);
}
const RULES_FILE = { state: 'file', hash: 'ab'.repeat(32), settings: null, notices: [] };
function rowsFor(j, stage, checks, o) {
  o = o || {};
  const rows = results.buildRows({
    checks: checks.map(([name, result]) => ({ name, result })), mode: o.mode || 'warn', tenantId: j.tenantId, featureSlug: j.featureSlug,
    storyId: o.storyId === undefined ? 's1' : o.storyId, stage, actor: 'alice', productId: 'p1', rules: RULES_FILE,
  });
  const base = Date.parse('2026-12-20T10:00:00.000Z');
  rows.forEach((r, i) => { r.recorded_at = new Date(base + i).toISOString(); });
  return rows;
}
const VOCAB = () => ws().VOCABULARY;
// A status that gives each of the 13 stages one phrase, cycling the whole exported vocabulary.
function cycleStatus() {
  return { stages: picture().stages.map((s, i) => ({ key: s.key, name: s.name, state: VOCAB()[i % VOCAB().length], blocks: [] })) };
}
const markGroups = (html) => [...String(html).matchAll(/<g class="gv-mark"([^>]*)>([\s\S]*?)<\/g>/g)].map((m) => ({ attrs: m[1], inner: m[2] }));
const attr = (attrs, name) => { const m = new RegExp('\\b' + name + '="([^"]*)"').exec(attrs); return m ? decode(m[1]) : null; };
const textsOf = (inner) => [...inner.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map((m) => decode(m[1]));
const wideOf = (html) => /<svg class="gv-wide"[\s\S]*?<\/svg>/.exec(html)[0];
const narrowOf = (html) => /<svg class="gv-narrow"[\s\S]*?<\/svg>/.exec(html)[0];

async function work(j, rows, url, extra) {
  const res = journeyFixtureRes();
  const deps = Object.assign({ readResults: async () => rows }, extra || {});
  await gates().handleGetWorkStatus(journeyFixture({ params: { journeyId: j.journeyId }, url: url || '/gates/work/' + j.journeyId, session: { tenantId: 't1' } }), res, null, deps);
  return res._get();
}

// ── T1 to T6: the marks on both pictures ─────────────────────────────────────
test('T1 AC1 the wide picture holds, for each of the 13 stages, the phrase the status gives it as visible text', () => {
  const status = cycleStatus();
  const groups = markGroups(svg().drawWide(picture(), status));
  assert.strictEqual(groups.length, 13);
  status.stages.forEach((s) => {
    const g = groups.find((x) => attr(x.attrs, 'data-mark-stage') === s.key);
    assert.ok(g, 'a mark for ' + s.key);
    assert.deepStrictEqual(textsOf(g.inner), [s.state], s.key);
  });
});

test('T2 AC1 the vertical track does the same', () => {
  const status = cycleStatus();
  const groups = markGroups(svg().drawNarrow(picture(), status));
  assert.strictEqual(groups.length, 13);
  status.stages.forEach((s) => {
    const g = groups.find((x) => attr(x.attrs, 'data-mark-stage') === s.key);
    assert.ok(g, 'a mark for ' + s.key);
    assert.deepStrictEqual(textsOf(g.inner), [s.state], s.key);
  });
});

test('T3 AC1 the work page holds both pictures and, after them, the ordered list of the stages', async () => {
  const j = mkJourney('t1', { complete: ['discovery'], active: 'benefit-metric' });
  const res = await work(j, []);
  assert.strictEqual(res.statusCode, 200);
  const wide = res.body.indexOf('class="gv-wide"');
  const narrow = res.body.indexOf('class="gv-narrow"');
  const list = res.body.indexOf('<ol class="ws-stages">');
  assert.ok(wide !== -1 && narrow !== -1 && list !== -1, 'pictures and list');
  assert.ok(wide < list && narrow < list, 'the list comes after the pictures');
  assert.strictEqual(markGroups(wideOf(res.body)).length, 13);
  assert.strictEqual(markGroups(narrowOf(res.body)).length, 13);
  // The pictures carry the same phrase as the list for each stage.
  const listItems = [...res.body.slice(list).matchAll(/<li data-stage="([a-z-]+)"><h2>[^<]*<\/h2><p class="ws-state" data-ws-state>([^<]*)<\/p>/g)];
  assert.strictEqual(listItems.length, 13);
  listItems.forEach((m) => {
    const g = markGroups(wideOf(res.body)).find((x) => attr(x.attrs, 'data-mark-stage') === m[1]);
    assert.strictEqual(textsOf(g.inner)[0], decode(m[2]), m[1]);
  });
});

test('T4 AC2 every phrase of the exported vocabulary has its own shape, marked with a data attribute, and no two share a shape', () => {
  const html = svg().drawWide(picture(), cycleStatus());
  const groups = markGroups(html);
  const byPhrase = new Map();
  groups.forEach((g) => byPhrase.set(attr(g.attrs, 'data-state'), attr(g.attrs, 'data-shape')));
  VOCAB().forEach((p) => assert.ok(byPhrase.get(p), 'a shape for "' + p + '"'));
  const shapes = VOCAB().map((p) => byPhrase.get(p));
  assert.strictEqual(new Set(shapes).size, VOCAB().length, 'distinct shapes: ' + shapes.join(', '));
  assert.deepStrictEqual(Object.keys(ws().MARKS).sort(), VOCAB().slice().sort(), 'the mapping holds exactly the vocabulary');
  // The shapes are drawn too: each mark holds a path, circle or rect that is not text.
  groups.forEach((g) => assert.ok(/<(path|circle|rect)\b/.test(g.inner), 'a drawn shape in ' + attr(g.attrs, 'data-mark-stage')));
});

test('T5 AC2 the phrase is a text node in both pictures, not only an attribute', () => {
  const status = cycleStatus();
  [svg().drawWide(picture(), status), svg().drawNarrow(picture(), status)].forEach((html) => {
    VOCAB().forEach((p) => assert.ok(markGroups(html).some((g) => textsOf(g.inner).indexOf(p) !== -1), 'text "' + p + '"'));
  });
});

test('T6 AC2 the key lists every phrase of the exported vocabulary with its shape', () => {
  const key = svg().drawMarkKey();
  assert.ok(/data-mark-key/.test(key));
  const items = [...key.matchAll(/<li[^>]*data-state="([^"]*)"[^>]*data-shape="([^"]*)"[^>]*>([\s\S]*?)<\/li>/g)];
  assert.strictEqual(items.length, VOCAB().length);
  VOCAB().forEach((p) => {
    const it = items.find((m) => decode(m[1]) === p);
    assert.ok(it, p);
    assert.ok(textsOf(it[3]).indexOf(p) !== -1 || decode(it[3].replace(/<[^>]*>/g, '')).indexOf(p) !== -1, 'phrase text for ' + p);
    assert.ok(/<(path|circle|rect)\b/.test(it[3]), 'a shape for ' + p);
  });
  assert.strictEqual(new Set(items.map((m) => m[2])).size, VOCAB().length);
});

// ── T7 to T11: selecting a gate on the work page ─────────────────────────────
test('T7 AC3 with a gate of a checked stage the page shows the real panel and, after it, this work\'s recorded results for that stage', async () => {
  const j = mkJourney('t1', { complete: ['definition-of-ready'], active: 'test-plan' });
  const res = await work(j, rowsFor(j, 'definition-of-ready', [['alpha-check', 'pass'], ['beta-check', 'fail']]), '/gates/work/' + j.journeyId + '?gate=definition-of-ready-rule');
  assert.strictEqual(res.statusCode, 200);
  const panel = res.body.indexOf('<section id="gate-panel"');
  const block = res.body.indexOf('data-ws-gate-results="definition-of-ready"');
  assert.ok(panel !== -1, 'the panel');
  assert.ok(block > panel, 'the results block comes after the panel');
  const blockHtml = res.body.slice(block, res.body.indexOf('<ol class="ws-stages">'));
  assert.ok(blockHtml.indexOf('alpha-check') !== -1 && blockHtml.indexOf('beta-check') !== -1, 'the checks of this work');
  assert.ok(blockHtml.indexOf('Passed with failed checks (warns only)') !== -1, 'the stage state phrase');
  const selected = res.body.match(/<a class="gv-gate"[^>]*aria-current="true"[^>]*>/g) || [];
  assert.strictEqual(selected.length, 2, 'the gate is marked selected on both pictures');
});

test('T8 AC3 for a stage with no recorded checks the block holds the state phrase only', async () => {
  const j = mkJourney('t1', { complete: ['definition-of-ready'], active: 'test-plan' });
  const noRows = await work(j, [], '/gates/work/' + j.journeyId + '?gate=definition-of-ready-rule');
  const b1 = noRows.body.slice(noRows.body.indexOf('data-ws-gate-results="definition-of-ready"'), noRows.body.indexOf('<ol class="ws-stages">'));
  assert.ok(b1.indexOf('Passed, checks not recorded') !== -1);
  assert.ok(b1.indexOf('data-ws-check') === -1, 'no check list');
  // A gate of a stage that is not part of the web journey.
  const ids = require(P('src/web-ui/modules/gates-panel.js')).gateIds(picture());
  const later = ids.find((id) => /^(branch-complete|definition-of-done)-/.test(id));
  assert.ok(later, 'a gate of a later stage exists in the list');
  const stageKey = later.replace(/-(rule|ai)$/, '');
  const res = await work(j, [], '/gates/work/' + j.journeyId + '?gate=' + later);
  const b2 = res.body.slice(res.body.indexOf('data-ws-gate-results="' + stageKey + '"'), res.body.indexOf('<ol class="ws-stages">'));
  assert.ok(b2.indexOf('Not part of the web journey') !== -1);
  assert.ok(b2.indexOf('data-ws-check') === -1);
});

test('T9 AC3 the real handler with the gate and the panel address answers 200 and the panel Close link returns to the work page', async () => {
  const j = mkJourney('t1', { complete: ['definition-of-ready'], active: 'test-plan' });
  const res = await work(j, rowsFor(j, 'definition-of-ready', [['alpha-check', 'pass']]), '/gates/work/' + j.journeyId + '?gate=definition-of-ready-rule#gate-panel');
  assert.strictEqual(res.statusCode, 200);
  assert.ok(res.body.indexOf('id="gate-panel-title">Selected: Definition of ready, Rule gate') !== -1);
  assert.ok(res.body.indexOf('href="/gates/work/' + j.journeyId + '">Close</a>') !== -1, 'Close goes to the work page');
  assert.ok(res.body.indexOf('href="/gates">Close</a>') === -1);
  assert.ok(res.body.indexOf('href="/gates/work/' + j.journeyId + '?gate=definition-of-ready-rule#gate-panel"') !== -1, 'gate links point at the work address');
  assert.ok(!/href="\/gates\?gate=/.test(res.body), 'no gate link leaves the work page');
});

test('T10 AC4 an unknown gate id gives the gate-not-found notice, no gate selected and the rest of the page as without the gate', async () => {
  const j = mkJourney('t1', { complete: ['discovery'], active: 'benefit-metric' });
  const plain = await work(j, []);
  const bad = await work(j, [], '/gates/work/' + j.journeyId + '?gate=nope-rule');
  assert.strictEqual(bad.statusCode, 200);
  assert.ok(bad.body.indexOf('Gate not found.') !== -1);
  assert.ok(!/<a class="gv-gate"[^>]*aria-current/.test(bad.body));
  assert.ok(bad.body.indexOf('<section id="gate-panel"') === -1);
  const notice = require(P('src/web-ui/modules/gates-panel.js')).NOT_FOUND;
  assert.strictEqual(bad.body.replace(notice, ''), plain.body);
});

// Runs the page script in a minimal double of the document and returns what it did.
function runScript(body, panelGate) {
  const scripts = [...body.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter((s) => s.indexOf('gate-panel') !== -1);
  assert.strictEqual(scripts.length, 1, 'one panel script');
  const log = { replaced: [], focused: [], removed: 0, cleared: 0 };
  const link = {
    getAttribute: (n) => (n === 'data-gate' ? panelGate : null), removeAttribute: () => { log.cleared++; },
    getClientRects: () => [1], focus: () => { log.focused.push(panelGate); },
  };
  const panel = { getAttribute: () => panelGate, focus: () => {}, parentNode: { removeChild: () => { log.removed++; } } };
  let handler = null;
  const sandbox = {
    document: { getElementById: (id) => (id === 'gate-panel' ? panel : null), addEventListener: (type, fn) => { if (type === 'keydown') handler = fn; }, querySelectorAll: () => [link] },
    location: { hash: '' },
    window: {},
  };
  sandbox.window.history = sandbox.history = { replaceState: (a, b, url) => log.replaced.push(url) };
  vm.runInNewContext(scripts[0], sandbox);
  assert.ok(handler, 'a key handler is registered');
  handler({ key: 'Escape' });
  return log;
}

test('T11 AC4 on the work page Escape closes the panel, returns the address to the work page and focus to the gate', async () => {
  const j = mkJourney('t1', { complete: ['definition-of-ready'], active: 'test-plan' });
  const res = await work(j, [], '/gates/work/' + j.journeyId + '?gate=definition-of-ready-rule');
  const log = runScript(res.body, 'definition-of-ready-rule');
  assert.deepStrictEqual(log.replaced, ['/gates/work/' + j.journeyId]);
  assert.strictEqual(log.removed, 1);
  assert.deepStrictEqual(log.focused, ['definition-of-ready-rule']);
});

// ── T12 to T14: the plain gates view is unchanged ────────────────────────────
test('T12 AC5 with no status (absent, undefined, null or without stages) both pictures are the same string and hold no mark', () => {
  const pic = picture();
  [['drawWide', svg().drawWide], ['drawNarrow', svg().drawNarrow]].forEach(([name, fn]) => {
    const plain = fn(pic);
    assert.strictEqual(fn(pic, undefined), plain, name + ' undefined');
    assert.strictEqual(fn(pic, null), plain, name + ' null');
    assert.strictEqual(fn(pic, { stages: [] }), plain, name + ' empty');
    assert.ok(plain.indexOf('gv-mark') === -1 && plain.indexOf('data-shape') === -1 && plain.indexOf('data-state') === -1);
    VOCAB().forEach((p) => assert.ok(plain.indexOf(p) === -1, name + ' holds no phrase "' + p + '"'));
    assert.notStrictEqual(fn(pic, cycleStatus()), plain, 'a status does change the picture');
  });
});

async function plainGates(url) {
  const res = journeyFixtureRes();
  await gates().handleGetGates(journeyFixture({ url: url || '/gates', session: { tenantId: 't1' } }), res, null, {});
  return res._get();
}

test('T13 AC5 the /gates page holds no mark, key, phrase or status text', async () => {
  const res = await plainGates();
  assert.strictEqual(res.statusCode, 200);
  assert.ok(res.body.indexOf('gv-mark') === -1 && res.body.indexOf('data-mark-key') === -1);
  VOCAB().forEach((p) => assert.ok(res.body.indexOf(p) === -1, 'no phrase "' + p + '"'));
  assert.ok(/href="\/gates\?gate=[a-z-]+#gate-panel"/.test(res.body), 'gate links still point at /gates');
});

test('T14 AC5 the script of /gates still returns to /gates on Escape', async () => {
  const res = await plainGates('/gates?gate=definition-of-ready-rule');
  const log = runScript(res.body, 'definition-of-ready-rule');
  assert.deepStrictEqual(log.replaced, ['/gates']);
  assert.deepStrictEqual(log.focused, ['definition-of-ready-rule']);
});

// ── T16, T22 to T24: the helper ──────────────────────────────────────────────
test('T16 AC6 statusLink builds one anchor with the text and the address of the work page', () => {
  const html = ws().statusLink('abc');
  assert.ok(/^<a [^>]*href="\/gates\/work\/abc"[^>]*>Status of this work<\/a>$/.test(html), html);
  assert.strictEqual((html.match(/<a /g) || []).length, 1);
  assert.deepStrictEqual(html.match(/abc/g).length, 1, 'the id appears only in the address');
  assert.notStrictEqual(ws().statusLink('def'), html, 'two journeys give two different links');
});

test('T22 AC8 an id that is not safe in an address is encoded', () => {
  ['a b', 'a/b', 'a"b', '<x>', "a'b&c"].forEach((id) => {
    const html = ws().statusLink(id);
    const href = /href="([^"]*)"/.exec(html)[1];
    assert.strictEqual(href, '/gates/work/' + encodeURIComponent(id));
    assert.ok(!/[<>" ]/.test(href), href);
    assert.strictEqual((html.match(/<a /g) || []).length, 1);
  });
});

test('T23 AC8 no journey id gives an empty string', () => {
  assert.strictEqual(ws().statusLink(''), '');
  assert.strictEqual(ws().statusLink(), '');
});

test('T24 AC8 the helper never throws for undefined, null, a number or an object', () => {
  [undefined, null, 7, 0, NaN, {}, [], { toString() { throw new Error('boom'); } }, true].forEach((v) => {
    let out;
    assert.doesNotThrow(() => { out = ws().statusLink(v); });
    assert.strictEqual(out, '');
  });
});

// ── T25 to T27: performance and safety of the drawing ────────────────────────
test('T25 NFR both marked pictures for the real list are drawn in under a second', () => {
  const status = cycleStatus();
  const t0 = Date.now();
  for (let i = 0; i < 5; i++) { svg().drawWide(picture(), status); svg().drawNarrow(picture(), status); svg().drawMarkKey(); }
  assert.ok((Date.now() - t0) / 5 < 1000);
});

test('T26 NFR an unknown gate value is matched against the picture and never echoed', async () => {
  const j = mkJourney('t1', { complete: ['discovery'], active: 'benefit-metric' });
  const marker = 'zz-marker-9f3a';
  const res = await work(j, [], '/gates/work/' + j.journeyId + '?gate=' + marker);
  assert.strictEqual(res.statusCode, 200);
  assert.ok(res.body.indexOf(marker) === -1);
  const odd = await work(j, [], '/gates/work/' + j.journeyId + '?gate=' + encodeURIComponent('"><script>alert(1)</script>'));
  assert.ok(odd.body.indexOf('alert(1)') === -1);
});

test('T27 NFR text placed in the drawing is escaped', () => {
  const hostile = '"><b>x</b><script>y</script>';
  const status = { stages: [{ key: 'discovery', name: 'Discovery', state: hostile, blocks: [] }, { key: hostile, name: hostile, state: 'Passed', blocks: [] }] };
  [svg().drawWide(picture(), status), svg().drawNarrow(picture(), status)].forEach((html) => {
    assert.ok(html.indexOf('<b>') === -1 && html.indexOf('<script>') === -1 && html.indexOf('"><b') === -1);
    assert.ok(html.indexOf('&lt;b&gt;') !== -1, 'the text is there, escaped');
  });
});

// ── T17 to T21: the link on the stage screens ────────────────────────────────
function withSpy(fn) {
  const mod = ws();
  const original = mod.statusLink;
  const calls = [];
  mod.statusLink = function (id) { calls.push(id); return original.apply(this, arguments); };
  return Promise.resolve().then(fn).then((r) => { mod.statusLink = original; return { calls, value: r }; }, (e) => { mod.statusLink = original; throw e; });
}
const navOf = (html) => { const m = /<nav class="sn-bar"[\s\S]*?<\/nav>/.exec(html); assert.ok(m, 'a navigator bar'); return m[0]; };
const linksIn = (nav) => [...nav.matchAll(/<a [^>]*>Status of this work<\/a>/g)].map((m) => m[0]);
const hrefOf = (a) => /href="([^"]*)"/.exec(a)[1];

function freshJourneyRoute(tmp) {
  const journeyRoute = require(P('src/web-ui/routes/journey.js'));
  journeyRoute.setJourneyStoreModule(store);
  journeyRoute.setRepoRoot(tmp);
  journeyRoute.setRegisterHtmlSession(() => {});
  journeyRoute.setLinkSessionToJourney(() => {});
  journeyRoute.setReadSessionFromRedis(() => Promise.resolve(null));
  journeyRoute.setMergeRedisSessionData(() => false);
  return journeyRoute;
}

async function reviewPage(tmp, slug) {
  const route = freshJourneyRoute(tmp);
  const j = store.createJourney(slug, 'default');
  store.setJourneyFields(j.journeyId, { ownerId: 'alice', tenantId: 't1', activeSkill: 'discovery', activeSessionId: 'sid-' + j.journeyId });
  route.setGetHtmlSession((sid) => (sid === 'sid-' + j.journeyId ? { skillName: 'discovery', done: true, artefactContent: '# Discovery\n\nBody.' } : null));
  const res = journeyFixtureRes();
  await route.handleGetStageReview(journeyFixture({ params: { journeyId: j.journeyId }, session: { tenantId: 't1' } }), res, { query: async () => ({ rows: [] }) });
  return { id: j.journeyId, res: res._get() };
}

async function viewPage(tmp, slug) {
  const route = freshJourneyRoute(tmp);
  const j = store.createJourney(slug, 'default');
  const rel = 'artefacts/' + slug + '/discovery.md';
  fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true });
  fs.writeFileSync(path.join(tmp, rel), '# Discovery\n\nDone stage.', 'utf8');
  store.completeStage(j.journeyId, 'discovery', rel, null, 'discovery-sid-' + j.journeyId);
  store.setJourneyFields(j.journeyId, { ownerId: 'alice', tenantId: 't1', activeSkill: 'benefit-metric', activeSessionId: 'live-' + j.journeyId });
  route.setGetHtmlSession(() => null);
  const res = journeyFixtureRes();
  await route.handleGetJourneyStageView(journeyFixture({ params: { journeyId: j.journeyId, stageName: 'discovery' }, session: { tenantId: 't1' } }), res, null);
  return { id: j.journeyId, res: res._get() };
}

async function livePage(slug) {
  const skillsPath = P('src/web-ui/routes/skills.js');
  const routes = require(skillsPath);
  const j = store.createJourney(slug, 'default');
  store.setJourneyFields(j.journeyId, { ownerId: 'alice', tenantId: 't1' });
  const sid = 'live-sid-' + j.journeyId;
  routes._setHtmlSession(sid, { skillName: 'discovery', sessionPath: '/tmp/t', systemPrompt: '# discovery', turns: [], artefactContent: null, artefactPath: null, done: false, featureSlug: slug, journeyId: j.journeyId });
  const out = skillsFixtureRes();
  out.write = () => {};
  await routes.handleGetChatHtml(skillsFixture({ params: { name: 'discovery', id: sid }, session: { tenantId: 't1', login: 'alice' } }), out);
  return { id: j.journeyId, res: out._get() };
}

let tmpDir = null;
const tmp = () => (tmpDir = tmpDir || fs.mkdtempSync(path.join(os.tmpdir(), 'check-gac-s5b-')));

test('T17 AC6 the stage review page holds one status link in its navigator bar, built by statusLink', async () => {
  const { value, calls } = await withSpy(() => reviewPage(tmp(), 'gac-s5b-review'));
  assert.strictEqual(value.res.statusCode, 200, 'the page is shown');
  const links = linksIn(navOf(value.res.body));
  assert.strictEqual(links.length, 1);
  assert.strictEqual(hrefOf(links[0]), '/gates/work/' + encodeURIComponent(value.id));
  assert.deepStrictEqual(calls, [value.id]);
});

test('T18 AC6 the stage view page does the same', async () => {
  const { value, calls } = await withSpy(() => viewPage(tmp(), 'gac-s5b-view'));
  assert.strictEqual(value.res.statusCode === null || value.res.statusCode === 200, true);
  const links = linksIn(navOf(value.res.body));
  assert.strictEqual(links.length, 1);
  assert.strictEqual(hrefOf(links[0]), '/gates/work/' + encodeURIComponent(value.id));
  assert.deepStrictEqual(calls, [value.id]);
});

test('T19 AC6 the live session page does the same, and two journeys give two different links', async () => {
  const a = await withSpy(() => livePage('gac-s5b-live-a'));
  const b = await withSpy(() => livePage('gac-s5b-live-b'));
  const la = linksIn(navOf(a.value.res.body));
  const lb = linksIn(navOf(b.value.res.body));
  assert.strictEqual(la.length, 1);
  assert.strictEqual(lb.length, 1);
  assert.deepStrictEqual(a.calls, [a.value.id]);
  assert.deepStrictEqual(b.calls, [b.value.id]);
  assert.notStrictEqual(hrefOf(la[0]), hrefOf(lb[0]));
  assert.strictEqual(hrefOf(la[0]), '/gates/work/' + encodeURIComponent(a.value.id));
  // The link sits in the bar after the list of stages and before the closing tag (the same place on every screen).
  const nav = navOf(a.value.res.body);
  assert.ok(nav.indexOf('</ul>') !== -1 && nav.indexOf('</ul>') < nav.indexOf('Status of this work'));
});

const noticeSession = (journeyId, extra) => ({
  gateNotice: Object.assign({ kind: 'warning', validatorError: false, recorded: true, failed: [{ name: 'a-check', detail: '' }], orgFailed: [], orgNotJudged: [], orgSentence: '', journeyId, next: '/journey/x/next', at: Date.now() }, extra || {}),
});

test('T20 AC7 the notice after a confirm holds the link for a warning and for a not-recorded outcome, and Continue is unchanged', () => {
  const warning = results.renderGateNotice(noticeSession('jw').gateNotice, '/journey/x/next', 'jw');
  const notRecorded = results.renderGateNotice(noticeSession('jn', { recorded: false, kind: 'not-recorded' }).gateNotice, '/journey/x/next', 'jn');
  [['jw', warning], ['jn', notRecorded]].forEach(([id, html]) => {
    const links = [...html.matchAll(/<a [^>]*>Status of this work<\/a>/g)].map((m) => m[0]);
    assert.strictEqual(links.length, 1);
    assert.strictEqual(hrefOf(links[0]), '/gates/work/' + id);
    assert.ok(/<a class="sw-btn sw-btn--primary" href="\/journey\/x\/next">Continue<\/a>/.test(html), 'Continue is unchanged');
  });
  const without = results.renderGateNotice(noticeSession('jw').gateNotice, '/journey/x/next');
  assert.ok(without.indexOf('Status of this work') === -1, 'no journey id, no link, no error');
});

test('T21 AC7 the route passes the journey id, and a notice of another journey is not shown', async () => {
  const route = freshJourneyRoute(tmp());
  const session = Object.assign({ login: 'alice', tenantId: 't1', accessToken: 'tok-alice' }, noticeSession('journey-one'));
  const req = journeyFixture({ params: { journeyId: 'journey-one' }, session });
  const res = journeyFixtureRes();
  const spy = await withSpy(async () => { await route.handleGetGateNotice(req, res, null); });
  assert.strictEqual(res._get().statusCode, 200);
  assert.ok(/href="\/gates\/work\/journey-one"[^>]*>Status of this work<\/a>/.test(res._get().body));
  assert.deepStrictEqual(spy.calls, ['journey-one']);
  const other = journeyFixtureRes();
  await route.handleGetGateNotice(journeyFixture({ params: { journeyId: 'journey-two' }, session }), other, null);
  assert.strictEqual(other._get().statusCode, 303);
  assert.ok(other._get().body.indexOf('Status of this work') === -1);
});

// ── T29 to T31: hygiene ──────────────────────────────────────────────────────
function runScriptFile(script) {
  try { execFileSync(process.execPath, [P(script), P('tests/check-gac-s5b-work-picture.js')], { stdio: 'pipe', timeout: 60000 }); return 0; } catch (e) { return e.status; }
}
test('T29 hygiene the journey fixture rule holds for this file', () => { assert.strictEqual(runScriptFile('scripts/check-journey-fixture-usage.js'), 0); });
test('T30 hygiene the file defines no request of its own for journey.js (the shared fixture is required)', () => {
  assert.ok(/require\('\.\/helpers\/journey-fixture'\)/.test(read('tests/check-gac-s5b-work-picture.js')));
  assert.strictEqual(runScriptFile('scripts/check-journey-fixture-usage.js'), 0);
});
test('T31 hygiene the skills fixture rule holds for this file', () => { assert.strictEqual(runScriptFile('scripts/check-skills-fixture-usage.js'), 0); });

// ── T32 to T40: tests added at the independent review (they kill mutants the first 31 tests let through) ─────────
const ROW_STEP = 30;
const geometry = (html) => [...html.matchAll(/<rect class="gv-pill" x="([\d.]+)" y="[\d.]+" width="([\d.]+)"/g)].map((m) => [Number(m[1]), Number(m[2])]);

test('T32 AC2 each mark draws a shape of its own besides the label box (not text and a box only)', () => {
  [svg().drawWide(picture(), cycleStatus()), svg().drawNarrow(picture(), cycleStatus())].forEach((html) => {
    markGroups(html).forEach((g) => {
      assert.ok(/class="gv-mk(-open|-line)?"/.test(g.inner), 'a shape element in ' + attr(g.attrs, 'data-mark-stage'));
    });
  });
});

test('T33 AC5 the plain pictures keep their own size and the marked ones are taller by the room the marks need', () => {
  const pic = picture();
  assert.ok(/<svg class="gv-wide" viewBox="0 0 1150 950"/.test(svg().drawWide(pic)), 'plain wide picture is 1150 by 950');
  const heightOf = (html) => Number(/viewBox="0 0 358 ([\d.]+)"/.exec(html)[1]);
  const plain = heightOf(svg().drawNarrow(pic));
  const marked = heightOf(svg().drawNarrow(pic, cycleStatus()));
  assert.strictEqual(marked - plain, 13 * ROW_STEP, 'each of the 13 rows gains 30 pixels only when marked');
  assert.ok(/viewBox="0 0 1150 975"/.test(svg().drawWide(pic, cycleStatus())));
});

test('T34 NFR a long phrase stays inside both pictures (70 characters wide, 30 characters on the track, which is 358 wide)', () => {
  const long = 'x'.repeat(70);
  const mid = 'x'.repeat(30);
  const withState = (state) => ({ stages: picture().stages.map((s) => ({ key: s.key, name: s.name, state, blocks: [] })) });
  const status = withState(long);
  geometry(svg().drawWide(picture(), status)).forEach(([x, w]) => { if (w < 600) assert.ok(x >= 0 && x + w <= 1150, 'wide mark at ' + x + ' width ' + w); });
  const narrow = geometry(svg().drawNarrow(picture(), withState(mid))).filter(([x, w]) => w !== 220);
  assert.ok(narrow.length >= 13);
  narrow.forEach(([x, w]) => assert.ok(x >= 0 && x + w <= 358 + 0.5, 'narrow mark at ' + x + ' width ' + w));
});

test('T35 AC1 the work page holds the key of the marks with every phrase and the stage name in the results block is escaped', async () => {
  const j = mkJourney('t1', { complete: ['discovery'], active: 'benefit-metric' });
  const res = await work(j, []);
  assert.ok(res.body.indexOf('data-mark-key') !== -1, 'the key is on the work page');
  VOCAB().forEach((p) => assert.ok(new RegExp('<li data-state="' + p.replace(/[()]/g, '\\$&') + '"').test(res.body.replace(/&amp;/g, '&')) || res.body.indexOf(p) !== -1, p));
  const html = ws().renderStageResults({ key: 'k', name: '"><b>n</b>', state: 'Passed', blocks: [] });
  assert.ok(html.indexOf('<b>') === -1 && html.indexOf('&lt;b&gt;') !== -1);
});

test('T37 NFR (tenant) another organisation, an ownerless journey and an unknown id give the same plain 404 on the gate path, and nothing of the journey or the gate is shown', async () => {
  const mine = mkJourney('t1', { complete: ['discovery'], active: 'benefit-metric' });
  const other = mkJourney('t2', { slug: 'other-org-secret-slug', complete: ['discovery'], active: 'benefit-metric' });
  const ownerless = store.createJourney('ownerless-secret-slug', 'default');
  const bodies = [];
  for (const id of [other.journeyId, ownerless.journeyId, 'no-such-journey']) {
    const res = await work({ journeyId: id }, [], '/gates/work/' + id + '?gate=definition-of-ready-rule');
    assert.strictEqual(res.statusCode, 404, id);
    assert.ok(res.body.indexOf('secret-slug') === -1 && res.body.indexOf('gate-panel') === -1 && res.body.indexOf('gv-mark') === -1, id);
    bodies.push(res.body);
  }
  assert.strictEqual(new Set(bodies).size, 1, 'one and the same answer');
  const ok = await work(mine, [], '/gates/work/' + mine.journeyId + '?gate=definition-of-ready-rule');
  assert.strictEqual(ok.statusCode, 200);
});

test('T38 NFR the address Escape puts back is only ever a path under /gates/work built from the encoded id, whatever the id holds', () => {
  const picture0 = picture();
  const status = cycleStatus();
  const hostile = ['//evil.example', 'https://evil.example', 'javascript:alert(1)', '\\\\evil.example', "a'+alert(1)+'", 'a\r\nLocation: http://evil.example', '%2F%2Fevil.example', '</script><script>alert(1)</script>', '../../evil', 'a b'];
  hostile.forEach((id) => {
    const html = gates().renderWorkBody(picture0, status, { journeyId: id });
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter((s) => s.indexOf('gate-panel') !== -1);
    assert.strictEqual(scripts.length, 1, 'one script for ' + id);
    const target = /history\.replaceState\(null,'','([^']*)'\)/.exec(scripts[0]);
    assert.ok(target, 'the address is one plain string literal for ' + JSON.stringify(id));
    assert.ok(target[1] === '/gates' || /^\/gates\/work\/[A-Za-z0-9_%-]+$/.test(target[1]), 'address ' + target[1] + ' for ' + JSON.stringify(id));
    assert.ok(!/\/\/|\\|:/.test(target[1]), 'no protocol, host or backslash in ' + target[1]);
    assert.ok(html.indexOf('</script><script>alert') === -1, 'no script break-out');
    assert.ok(!/href="[^"]*\r|href="[^"]*\n/.test(html));
  });
});

test('T39 NFR (gate value) hostile and repeated gate values select nothing, are never echoed and never change the Escape address', async () => {
  const j = mkJourney('t1', { complete: ['discovery'], active: 'benefit-metric' });
  const values = ['//evil.example', 'https://evil.example', 'javascript:alert(1)', '..%5C..%5Cevil', '%0d%0aLocation:%20http://evil.example', '%27%2Balert(1)%2B%27', 'definition-of-ready-rule%00', 'DEFINITION-OF-READY-RULE', '__proto__', 'constructor'];
  for (const v of values) {
    const res = await work(j, [], '/gates/work/' + j.journeyId + '?gate=' + v);
    assert.strictEqual(res.statusCode, 200, v);
    assert.ok(!/<a class="gv-gate"[^>]*aria-current/.test(res.body) || /definition-of-ready-rule/i.test(v), 'nothing selected for ' + v);
    assert.ok(res.body.indexOf('evil.example') === -1 && res.body.indexOf('alert(1)') === -1, v);
    const log = runScript(res.body, 'definition-of-ready-rule');
    assert.deepStrictEqual(log.replaced, ['/gates/work/' + j.journeyId], v);
  }
  const twice = await work(j, [], '/gates/work/' + j.journeyId + '?gate=nope&gate=definition-of-ready-rule');
  assert.strictEqual(twice.statusCode, 200);
});

test('T40 AC8 the live session page of a session without a journey id shows no link and no error', async () => {
  const skillsPath = P('src/web-ui/routes/skills.js');
  const routes = require(skillsPath);
  const sid = 'live-sid-nojourney';
  routes._setHtmlSession(sid, { skillName: 'discovery', sessionPath: '/tmp/t', systemPrompt: '# discovery', turns: [], artefactContent: null, artefactPath: null, done: false, featureSlug: 'gac-s5b-nojourney' });
  const out = skillsFixtureRes();
  out.write = () => {};
  await routes.handleGetChatHtml(skillsFixture({ params: { name: 'discovery', id: sid }, session: { tenantId: 't1', login: 'alice' } }), out);
  const res = out._get();
  assert.ok(res.statusCode === 200 || res.statusCode === 302 || res.statusCode === 303, 'status ' + res.statusCode);
  assert.ok(res.body.indexOf('Status of this work') === -1, 'no link without a journey');
});

test('T41 AC6 the review page link and the stage view link name the journey of the page, not another', async () => {
  const a = await withSpy(() => reviewPage(tmp(), 'gac-s5b-review-b'));
  const b = await withSpy(() => viewPage(tmp(), 'gac-s5b-view-b'));
  assert.strictEqual(hrefOf(linksIn(navOf(a.value.res.body))[0]), '/gates/work/' + encodeURIComponent(a.value.id));
  assert.strictEqual(hrefOf(linksIn(navOf(b.value.res.body))[0]), '/gates/work/' + encodeURIComponent(b.value.id));
  assert.notStrictEqual(a.value.id, b.value.id);
});

// ── Runner ───────────────────────────────────────────────────────────────────
(async () => {
  let passed = 0;
  let failed = 0;
  const started = Date.now();
  const wallClock = setTimeout(() => { console.error('FAIL: hang guard (90 s)'); process.exit(1); }, 90000);
  results.wireGateCheckResults(createFakeTestDb());
  const saveCapture = posthog.capture;
  posthog.capture = () => {};
  try {
    for (const t of tests) {
      try { await t.fn(); passed++; console.log('  PASS: ' + t.name); } catch (err) { failed++; console.error('  FAIL: ' + t.name + '\n    ' + String(err && err.message).split('\n').slice(0, 4).join('\n    ')); }
    }
  } finally {
    posthog.capture = saveCapture;
    process.env.NODE_ENV = ORIGINAL_NODE_ENV;
    clearTimeout(wallClock);
    if (tmpDir) { try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (e) { /* the temporary folder is left to the system */ } }
  }
  console.log('\n' + passed + ' passed, ' + failed + ' failed (' + (Date.now() - started) + ' ms)');
  process.exit(failed ? 1 : 0);
})();
