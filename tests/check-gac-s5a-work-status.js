'use strict';
// check-gac-s5a-work-status.js
// gac-s5a: the status page of one piece of work, GET /gates/work/<journey id>. Tests T1 to T42 of
// artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s5a-test-plan.md. Journeys are built through the real journey store,
// rows through the real buildRows and saveResults on the fake database. Plain Node, no framework.
// Run: node tests/check-gac-s5a-work-status.js (a few seconds).

process.env.NODE_ENV = 'test';
const ORIGINAL_NODE_ENV = process.env.NODE_ENV;

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { journeyFixture, journeyFixtureRes } = require('./helpers/journey-fixture');

const root = path.resolve(__dirname, '..');
const P = (rel) => path.join(root, rel);
const norm = (s) => String(s).replace(/\r\n/g, '\n').replace(/^﻿/, '');
const read = (rel) => norm(fs.readFileSync(P(rel), 'utf8'));
const gates = () => require(P('src/web-ui/routes/gates.js'));
const ws = () => require(P('src/web-ui/modules/work-status.js'));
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
function decode(s) {
  return String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}
const segments = (html) => String(html).split(/<[^>]*>/).map((s) => decode(s).replace(/\s+/g, ' ').trim()).filter(Boolean);
const textOf = (html) => segments(html).join(' ');
// The inner text of every element carrying an attribute, in page order.
function attrTexts(html, attr) {
  const out = [];
  const re = new RegExp('<([a-z0-9]+)[^>]*\\b' + attr + '(?:="[^"]*")?[^>]*>([\\s\\S]*?)</\\1>', 'g');
  let m;
  while ((m = re.exec(html))) out.push(textOf(m[2]));
  return out;
}
const stageHtml = (html, key) => {
  const start = html.indexOf('data-stage="' + key + '"');
  assert.ok(start !== -1, 'stage ' + key + ' is listed');
  const next = html.indexOf('data-stage="', start + 10);
  return html.slice(start, next === -1 ? html.length : next);
};

const stateOf = (html, key) => {
  const states = attrTexts(stageHtml(html, key), 'data-ws-state');
  assert.strictEqual(states.length, 1, 'stage ' + key + ' has exactly one state phrase');
  return states[0];
};

let counter = 0;
function mkJourney(tenantId, opts) {
  opts = opts || {};
  const j = store.createJourney(opts.slug || 'feat-' + (++counter), 'default');
  store.setJourneyFields(j.journeyId, { tenantId, ownerId: opts.ownerId === undefined ? null : opts.ownerId, displayName: opts.displayName || null });
  (opts.complete || []).forEach((s) => store.completeStage(j.journeyId, s, 'artefacts/x/' + s + '.md'));
  if (opts.active) store.setJourneyFields(j.journeyId, { activeSkill: opts.active });
  if (opts.done) store.setJourneyFields(j.journeyId, { complete: true });
  return store.getJourney(j.journeyId);
}
const RULES_FILE = { state: 'file', hash: 'ab'.repeat(32), settings: null, notices: [] };
const RULES_NONE = { state: 'no-repository', hash: 'none', settings: null, notices: [] };
// Rows for one run of one stage; `at` is a millisecond offset so a later run is newer.
function rowsFor(j, stage, checks, o) {
  o = o || {};
  const rows = results.buildRows({
    checks: checks.map(([name, result]) => ({ name, result })), mode: o.mode || 'warn', tenantId: o.tenantId || j.tenantId, featureSlug: j.featureSlug,
    storyId: o.storyId === undefined ? 's1' : o.storyId, stage, actor: o.actor || 'alice', productId: 'p1', rules: o.rules === undefined ? RULES_FILE : o.rules,
  });
  const base = Date.parse('2026-12-20T10:00:00.000Z') + (o.at || 0);
  rows.forEach((r, i) => { r.recorded_at = new Date(base + i).toISOString(); });
  return rows;
}
const build = (j, rows, extra) => ws().buildWorkStatus(Object.assign({ picture: picture(), journey: j, rows }, extra || {}));
const render = (j, rows, extra) => ws().renderWorkStatus(build(j, rows, extra));
const FOUR = [['a', 'pass'], ['b', 'pass'], ['c', 'pass'], ['d', 'pass']];

function req(id, session, url) {
  return journeyFixture({ params: { journeyId: id }, url: url || '/gates/work/' + id, session: session || {} });
}
async function get(id, session, deps, url) {
  const res = journeyFixtureRes();
  await gates().handleGetWorkStatus(req(id, session, url), res, null, deps);
  return res._get();
}
function wire() { results.wireGateCheckResults(createFakeTestDb()); }
function unwire() { results.setStore({ insert: () => { throw new Error('Adapter not wired: gateCheckResultsStore. Call setStore() with a real implementation before use.'); }, select: () => { throw new Error('Adapter not wired: gateCheckResultsStore. Call setStore() with a real implementation before use.'); } }); }

// ── T1 to T4: the list of stages ─────────────────────────────────────────────
test('T1 AC1 the list has the 13 stages of the picture in order and one phrase each, from the vocabulary', () => {
  const j = mkJourney('t1', { complete: ['discovery'], active: 'benefit-metric' });
  const html = render(j, rowsFor(j, 'discovery', FOUR, { stage: 'discovery' }));
  const keys = picture().stages.map((s) => s.key);
  assert.strictEqual(keys.length, 13);
  const found = [...html.matchAll(/data-stage="([a-z-]+)"/g)].map((m) => m[1]);
  assert.deepStrictEqual(found, keys);
  keys.forEach((k) => assert.ok(ws().VOCABULARY.indexOf(stateOf(html, k)) !== -1, k + ': ' + stateOf(html, k)));
});

test('T2 AC1 the active stage reads Current and earlier completed ones do not', () => {
  const j = mkJourney('t1', { complete: ['discovery', 'benefit-metric', 'definition', 'review'], active: 'test-plan' });
  const html = render(j, []);
  assert.strictEqual(stateOf(html, 'test-plan'), 'Current');
  assert.notStrictEqual(stateOf(html, 'definition'), 'Current');
  assert.strictEqual(attrTexts(html, 'data-ws-state').filter((t) => t === 'Current').length, 1);
});

test('T3 AC1 a web stage neither complete nor active reads Still to come', () => {
  const j = mkJourney('t1', { complete: ['discovery'], active: 'benefit-metric' });
  const html = render(j, []);
  assert.strictEqual(stateOf(html, 'definition'), 'Still to come');
  assert.strictEqual(stateOf(html, 'definition-of-ready'), 'Still to come');
});

test('T4 AC1 a journey that is complete has no stage reading Current', () => {
  const j = mkJourney('t1', { complete: ['discovery'], active: 'definition-of-ready', done: true });
  const html = render(j, []);
  assert.strictEqual(attrTexts(html, 'data-ws-state').filter((t) => t === 'Current').length, 0);
});

test('T5 AC1 the page title and heading name the work (escaped), in the shared shell with the Gates entry active', async () => {
  wire();
  const j = mkJourney('t1', { slug: 'my-feature<b>' });
  const out = await get(j.journeyId, { tenantId: 't1' });
  assert.strictEqual(out.statusCode, 200);
  assert.ok(/<title>[^<]*my-feature&lt;b&gt;/.test(out.body) || /<h1[^>]*>[^<]*my-feature&lt;b&gt;/.test(out.body));
  assert.ok(/<h1[^>]*>[^<]*my-feature&lt;b&gt;/.test(out.body), 'the heading names the work');
  assert.ok(!out.body.includes('my-feature<b>'));
  assert.ok(/<a href="\/gates" class="sw-nav-item sw-nav-item--active">/.test(out.body), 'the Gates entry is active');
});

// ── T6 to T10: complete stages with results ──────────────────────────────────
test('T6 AC2 a complete stage with four passing checks lists each with name, result, mode, time, actor, rule version and reads Passed', () => {
  const j = mkJourney('t1', { complete: ['discovery'] });
  const rows = rowsFor(j, 'discovery', FOUR, { mode: 'warn' });
  const html = render(j, rows);
  assert.strictEqual(stateOf(html, 'discovery'), 'Passed');
  const items = attrTexts(stageHtml(html, 'discovery'), 'data-ws-check');
  assert.strictEqual(items.length, 4);
  items.forEach((t, i) => {
    assert.ok(t.includes(['a', 'b', 'c', 'd'][i]));
    assert.ok(/\bpass\b/.test(t), t);
    assert.ok(t.includes('warns only'), t);
    assert.ok(t.includes(rows[i].recorded_at), t);
    assert.ok(t.includes('alice'), t);
    assert.ok(t.includes(rows[i].rule_version), t);
  });
});

test('T7 AC2 a not-run result is worded not run and is never worded as passed', () => {
  const j = mkJourney('t1', { complete: ['discovery'] });
  const html = render(j, rowsFor(j, 'discovery', [['a', 'pass'], ['b', 'not-run']]));
  const items = attrTexts(stageHtml(html, 'discovery'), 'data-ws-check');
  assert.ok(items[1].includes('not run'), items[1]);
  assert.ok(!/\bpass\b/.test(items[1]), items[1]);
});

test('T8 AC2 a row from a rule file shows its state and exactly the first 12 characters of the hash', () => {
  const j = mkJourney('t1', { complete: ['discovery'] });
  const html = render(j, rowsFor(j, 'discovery', [['a', 'pass']]));
  const item = attrTexts(stageHtml(html, 'discovery'), 'data-ws-check')[0];
  assert.ok(item.includes('file'), item);
  assert.ok(item.includes('abababababab'), item);
  assert.ok(!item.includes('ab'.repeat(7)), 'only 12 characters of the hash');
});

test('T9 AC2 a row with null rule file columns says recorded before rule files existed, never none or blank', () => {
  const j = mkJourney('t1', { complete: ['discovery'] });
  const rows = rowsFor(j, 'discovery', [['a', 'pass']], { rules: null });
  assert.strictEqual(rows[0].rule_file_state, null);
  const item = attrTexts(stageHtml(render(j, rows), 'discovery'), 'data-ws-check')[0];
  assert.ok(item.includes('recorded before rule files existed'), item);
  assert.ok(!/\bnone\b/.test(item), item);
});

test('T10 AC2 results of two stories and of no story give three blocks, the last for the whole piece of work', () => {
  const j = mkJourney('t1', { complete: ['definition'] });
  const rows = rowsFor(j, 'definition', [['a', 'pass']], { storyId: 's1' }).concat(rowsFor(j, 'definition', [['a', 'pass']], { storyId: 's2' }), rowsFor(j, 'definition', [['a', 'pass']], { storyId: null }));
  const html = stageHtml(render(j, rows), 'definition');
  const blocks = attrTexts(html, 'data-ws-block');
  assert.strictEqual(blocks.length, 3);
  assert.ok(blocks[0].includes('s1') && blocks[1].includes('s2'));
  assert.ok(/whole piece of work/i.test(blocks[2]), blocks[2]);
});

test('T11 AC2 two runs of one stage: only the newest result of each check shows and the stage reads Passed', async () => {
  wire();
  const j = mkJourney('t1', { complete: ['discovery'] });
  await results.saveResults(rowsFor(j, 'discovery', [['a', 'pass'], ['b', 'fail']], { at: 0 }));
  await results.saveResults(rowsFor(j, 'discovery', [['a', 'pass'], ['b', 'pass']], { at: 60000 }));
  const out = await get(j.journeyId, { tenantId: 't1' });
  const html = stageHtml(out.body, 'discovery');
  assert.strictEqual(attrTexts(html, 'data-ws-check').length, 2);
  assert.strictEqual(stateOf(out.body, 'discovery'), 'Passed');
  assert.ok(!attrTexts(html, 'data-ws-check').some((t) => /\bfail\b/.test(t)));
});

test('T12 AC2 wiring: two journeys of two tenants read back their own different rows through the wired store and nothing of the other', async () => {
  wire();
  const a = mkJourney('tenant-a', { slug: 'same-slug', complete: ['discovery'] });
  const b = mkJourney('tenant-b', { slug: 'same-slug', complete: ['discovery'] });
  await results.saveResults(rowsFor(a, 'discovery', [['only-a-check', 'pass']], { actor: 'amy' }));
  await results.saveResults(rowsFor(b, 'discovery', [['only-b-check', 'fail'], ['second-b-check', 'pass']], { actor: 'bob', mode: 'block' }));
  const pa = await get(a.journeyId, { tenantId: 'tenant-a' });
  const pb = await get(b.journeyId, { tenantId: 'tenant-b' });
  assert.ok(pa.body.includes('only-a-check') && pa.body.includes('amy'));
  assert.ok(!pa.body.includes('only-b-check') && !pa.body.includes('bob') && !pa.body.includes('second-b-check'));
  assert.ok(pb.body.includes('only-b-check') && pb.body.includes('bob'));
  assert.ok(!pb.body.includes('only-a-check') && !pb.body.includes('amy'));
  assert.strictEqual(stateOf(pa.body, 'discovery'), 'Passed');
  assert.strictEqual(stateOf(pb.body, 'discovery'), 'Blocked');
});

// ── T13 to T19: states ───────────────────────────────────────────────────────
test('T13 AC3 a newest fail in warns-only mode reads Passed with failed checks (warns only) and lists the failed check as fail', () => {
  const j = mkJourney('t1', { complete: ['discovery'] });
  const html = render(j, rowsFor(j, 'discovery', [['a', 'pass'], ['bad-check', 'fail']], { mode: 'warn' }));
  assert.strictEqual(stateOf(html, 'discovery'), 'Passed with failed checks (warns only)');
  assert.ok(attrTexts(html, 'data-ws-check').some((t) => t.includes('bad-check') && /\bfail\b/.test(t)));
});

test('T14 AC3 that stage never has the bare phrase Passed as its state', () => {
  const j = mkJourney('t1', { complete: ['discovery'] });
  const html = render(j, rowsFor(j, 'discovery', [['a', 'fail']], { mode: 'warn' }));
  assert.ok(attrTexts(html, 'data-ws-state').indexOf('Passed') === -1);
});

test('T15 AC4 a newest fail in blocking mode reads Blocked', () => {
  const j = mkJourney('t1', { complete: ['definition'] });
  assert.strictEqual(stateOf(render(j, rowsFor(j, 'definition', [['a', 'fail']], { mode: 'block' })), 'definition'), 'Blocked');
});

test('T16 AC4 a real failed definition of ready run, saved through runAndRecord with the real validator, reads Blocked', async () => {
  wire();
  const j = mkJourney('t1', { complete: ['definition-of-ready'] });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s5a-'));
  fs.mkdirSync(path.join(dir, 'artefacts', 'f'), { recursive: true });
  const abs = path.join(dir, 'artefacts', 'f', 'dor.md');
  fs.writeFileSync(abs, ['# DoR', '**schemaDepends:** []', '**Story reference:** artefacts/f/stories/s1.md', '**Test plan reference:** artefacts/f/test-plans/s1-test-plan.md', '**Review artefact:** artefacts/f/review/s1-review-1.md', ''].join('\n'));
  const out = await results.runAndRecord({ stage: 'definition-of-ready', absPath: abs, repoRoot: dir, validate: require(P('src/enforcement/cli-outer-loop.js')).validate,
    tenantId: 't1', featureSlug: j.featureSlug, storyId: 's1', actor: 'alice', rules: RULES_NONE });
  assert.strictEqual(out.recorded, true);
  assert.ok(out.failed.length > 0, 'the real validator failed the bad artefact');
  const page = await get(j.journeyId, { tenantId: 't1' });
  assert.strictEqual(stateOf(page.body, 'definition-of-ready'), 'Blocked');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('T17 AC4 the worst of the stories decides the stage', () => {
  const j = mkJourney('t1', { complete: ['definition'] });
  const blocked = rowsFor(j, 'definition', [['a', 'pass']], { storyId: 's1' }).concat(rowsFor(j, 'definition', [['a', 'fail']], { storyId: 's2', mode: 'block' }));
  assert.strictEqual(stateOf(render(j, blocked), 'definition'), 'Blocked');
  const warn = rowsFor(j, 'definition', [['a', 'fail']], { storyId: 's1', mode: 'warn' }).concat(rowsFor(j, 'definition', [['a', 'pass']], { storyId: 's2' }));
  assert.strictEqual(stateOf(render(j, warn), 'definition'), 'Passed with failed checks (warns only)');
});

test('T18 AC5 a complete stage with no row reads Passed, checks not recorded', () => {
  const j = mkJourney('t1', { complete: ['discovery'] });
  assert.strictEqual(stateOf(render(j, []), 'discovery'), 'Passed, checks not recorded');
});

test('T19 AC5 that stage lists no check and no rule file line', () => {
  const j = mkJourney('t1', { complete: ['discovery'] });
  const html = stageHtml(render(j, []), 'discovery');
  assert.strictEqual(attrTexts(html, 'data-ws-check').length, 0);
  assert.ok(!/rule file/i.test(textOf(html)));
});

// ── T20 to T23: Review and the later stages ──────────────────────────────────
test('T20 AC6 Review complete reads Confirmed, no code check at this stage', () => {
  const j = mkJourney('t1', { complete: ['review'] });
  assert.strictEqual(stateOf(render(j, []), 'review'), 'Confirmed, no code check at this stage');
});

test('T21 AC6 Review never reads Passed, whatever the rows', () => {
  const j = mkJourney('t1', { complete: ['review'] });
  [[], rowsFor(j, 'review', [['a', 'pass']]), rowsFor(j, 'discovery', [['a', 'pass']])].forEach((rows) => {
    assert.notStrictEqual(stateOf(render(j, rows), 'review'), 'Passed');
    assert.ok(stateOf(render(j, rows), 'review').indexOf('Passed') === -1);
  });
});

test('T22 AC6 each stage after definition of ready reads Not part of the web journey', () => {
  const j = mkJourney('t1', { complete: ['discovery'] });
  const html = render(j, []);
  ['branch-plan', 'build', 'verify', 'branch-complete', 'definition-of-done', 'release', 'measure-learn'].forEach((k) => assert.strictEqual(stateOf(html, k), 'Not part of the web journey', k));
});

test('T23 AC6 none of those stages lists a check, even when rows exist for them', () => {
  const j = mkJourney('t1', { complete: ['discovery'] });
  const rows = rowsFor(j, 'build', [['a', 'pass']]).concat(rowsFor(j, 'branch-complete', [['a', 'fail']], { mode: 'block' }));
  const html = render(j, rows);
  ['branch-plan', 'build', 'verify', 'branch-complete', 'definition-of-done', 'release', 'measure-learn'].forEach((k) => assert.strictEqual(attrTexts(stageHtml(html, k), 'data-ws-check').length, 0, k));
});

// ── T24 to T30: tenant isolation ─────────────────────────────────────────────
function spyDeps() {
  const calls = [];
  return { calls, deps: { getJourney: store.getJourney, readResults: async (q) => { calls.push(q); return []; } } };
}
test('T24 AC7 a journey of another tenant answers 404 Not found, byte-identical to the answer for an unknown id', async () => {
  const j = mkJourney('t2', { slug: 'secret-slug' });
  const other = await get(j.journeyId, { tenantId: 't1' });
  const unknown = await get('00000000-0000-4000-8000-000000000000', { tenantId: 't1' });
  assert.strictEqual(other.statusCode, 404);
  assert.strictEqual(other.body, 'Not found');
  assert.deepStrictEqual(other, unknown);
});

test('T25 AC7 a journey with no owner of another tenant answers the same 404', async () => {
  const j = mkJourney('t2', { ownerId: null });
  const out = await get(j.journeyId, { tenantId: 't1', login: 'alice' });
  assert.deepStrictEqual(out, { statusCode: 404, body: 'Not found' });
});

test('T26 AC7 a session with no tenant answers the same 404', async () => {
  const j = mkJourney('t1');
  const a = await get(j.journeyId, { tenantId: null });
  const b = await get(j.journeyId, { tenantId: undefined });
  assert.deepStrictEqual(a, { statusCode: 404, body: 'Not found' });
  assert.deepStrictEqual(b, { statusCode: 404, body: 'Not found' });
  const noTenantJourney = mkJourney(null);
  assert.deepStrictEqual(await get(noTenantJourney.journeyId, { tenantId: null }), { statusCode: 404, body: 'Not found' });
});

test('T27 AC7 in T24 to T26 no result is read', async () => {
  const s = spyDeps();
  const j = mkJourney('t2');
  const mine = mkJourney(null);
  await get(j.journeyId, { tenantId: 't1' }, s.deps);
  await get('nope', { tenantId: 't1' }, s.deps);
  await get(j.journeyId, { tenantId: null }, s.deps);
  await get(mine.journeyId, { tenantId: null }, s.deps);
  assert.strictEqual(s.calls.length, 0);
});

test('T28 AC7 the same tenant is served 200; the journey owner whose session carries another tenant is refused (the story governs)', async () => {
  wire();
  const j = mkJourney('t1', { ownerId: 'owner-login' });
  assert.strictEqual((await get(j.journeyId, { tenantId: 't1', login: 'someone-else' })).statusCode, 200);
  assert.strictEqual((await get(j.journeyId, { tenantId: 't1', login: 'owner-login' })).statusCode, 200);
  assert.deepStrictEqual(await get(j.journeyId, { tenantId: 't9', login: 'owner-login' }), { statusCode: 404, body: 'Not found' });
});

test('T29 AC7 results are read for the journey\'s own tenant and slug, never one given in the address', async () => {
  const s = spyDeps();
  const j = mkJourney('t1', { slug: 'real-slug' });
  const out = await get(j.journeyId, { tenantId: 't1' }, s.deps, '/gates/work/' + j.journeyId + '?tenant=t2&tenantId=t2&featureSlug=other');
  assert.strictEqual(out.statusCode, 200);
  assert.strictEqual(s.calls.length, 1);
  assert.strictEqual(s.calls[0].tenantId, 't1');
  assert.strictEqual(s.calls[0].featureSlug, 'real-slug');
});

test('T30 AC7 server.js registers /gates/work/ behind authGuard and the handler is imported', () => {
  const src = read('src/web-ui/server.js');
  assert.ok(/handleGetWorkStatus[^\n]*require\('\.\/routes\/gates'\)|require\('\.\/routes\/gates'\)[^\n]*handleGetWorkStatus/.test(src), 'imported');
  assert.ok(/pathname\.startsWith\('\/gates\/work\/'\)[^\n]*\n[^\n]*\n?[^\n]*authGuard\(req, res, async \(\) => \{[^\n]*handleGetWorkStatus/.test(src), 'behind authGuard');
});

// ── T31, T32: results that cannot be read ────────────────────────────────────
test('T31 AC8 a store that throws on read: HTTP 200, one alert, each complete stage reads Results could not be read, no check listed', async () => {
  const j = mkJourney('t1', { complete: ['discovery', 'review', 'definition'] });
  const logs = [];
  const real = console.error;
  console.error = (...a) => logs.push(a.join(' '));
  let out;
  try { out = await get(j.journeyId, { tenantId: 't1' }, { readResults: async () => { const e = new Error('boom secret detail'); e.code = 'ECONNRESET'; throw e; } }); } finally { console.error = real; }
  assert.strictEqual(out.statusCode, 200);
  assert.strictEqual((out.body.match(/role="alert"/g) || []).length, 1);
  ['discovery', 'definition'].forEach((k) => assert.strictEqual(stateOf(out.body, k), 'Results could not be read'));
  assert.strictEqual(attrTexts(out.body, 'data-ws-check').length, 0);
  assert.ok(!out.body.includes('boom secret detail'));
});

test('T32 AC8 an unwired store: same page, no part of the thrown message, and a log line of only the fixed text and the code', async () => {
  unwire();
  const j = mkJourney('t1', { slug: 'slug-for-log', complete: ['discovery'] });
  const logs = [];
  const real = console.error;
  console.error = (...a) => logs.push(a.join(' '));
  let out;
  try { out = await get(j.journeyId, { tenantId: 't1', login: 'alice' }); } finally { console.error = real; }
  assert.strictEqual(out.statusCode, 200);
  assert.strictEqual(stateOf(out.body, 'discovery'), 'Results could not be read');
  assert.ok(!/Adapter not wired/.test(out.body));
  const line = logs.find((l) => l.indexOf('[gates] the recorded results could not be read') === 0);
  assert.ok(line, 'a log line: ' + JSON.stringify(logs));
  assert.ok(/^\[gates\] the recorded results could not be read: [A-Za-z0-9_-]+$/.test(line), line);
  assert.ok(!line.includes('slug-for-log') && !line.includes('t1') && !line.includes(j.journeyId) && !line.includes('s1'), line);
});

// ── T33, T34: escaping and cuts ──────────────────────────────────────────────
test('T33 AC9 markup in the slug, story id, actor, check name and rule file text is escaped everywhere', () => {
  const evil = '<img src=x onerror=1>';
  const j = mkJourney('t1', { slug: evil, complete: ['discovery'] });
  const rows = rowsFor(j, 'discovery', [['"><script>alert(1)</script>', 'pass']], { storyId: evil, actor: evil });
  rows[0].rule_file_state = '<b>state</b>';
  rows[0].rule_file_hash = '<script>' + 'x'.repeat(30);
  rows[0].rule_version = '<i>v</i>';
  const html = render(j, rows);
  assert.ok(!/<img src=x/.test(html) && !/<script>alert/.test(html) && !html.includes('<b>state') && !html.includes('<i>v'), 'no raw markup');
  assert.ok(html.includes('&lt;img src=x onerror=1&gt;'));
  assert.ok(html.includes('&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!/<script>(?!\s*\(function)/.test(html.replace(/<style[\s\S]*?<\/style>/g, '')));
});

test('T34 AC9 a 300 character slug and story id are cut to 200, an actor to 100, a check name to 80', () => {
  const j = mkJourney('t1', { slug: 'S'.repeat(300), complete: ['discovery'] });
  const rows = rowsFor(j, 'discovery', [['N'.repeat(120), 'pass']], { storyId: 'Q'.repeat(300), actor: 'A'.repeat(150) });
  const html = render(j, rows);
  const longest = (ch) => Math.max.apply(null, [0].concat((html.match(new RegExp(ch + '+', 'g')) || []).map((s) => s.length)));
  assert.strictEqual(longest('S'), 200);
  assert.strictEqual(longest('Q'), 200);
  assert.strictEqual(longest('A'), 100);
  assert.strictEqual(longest('N'), 80);
});

// ── T35, T36: the page-view event ────────────────────────────────────────────
function captureEvents(fn) {
  const events = [];
  const real = posthog.capture;
  posthog.capture = (distinctId, event, properties, groups) => events.push({ distinctId, event, properties, groups });
  return fn(events).then((v) => { posthog.capture = real; return v; }, (e) => { posthog.capture = real; throw e; });
}
test('T35 AC10 one gates_work_status_opened event for a 200, with the login, tenant_id and the company group', async () => {
  wire();
  const j = mkJourney('t1');
  await captureEvents(async (events) => {
    const out = await get(j.journeyId, { tenantId: 't1', login: 'alice' });
    assert.strictEqual(out.statusCode, 200);
    assert.strictEqual(events.length, 1);
    assert.deepStrictEqual(events[0], { distinctId: 'alice', event: 'gates_work_status_opened', properties: { tenant_id: 't1' }, groups: { company: 't1' } });
  });
});

test('T36 AC10 no event for a 404', async () => {
  const j = mkJourney('t2');
  await captureEvents(async (events) => {
    await get(j.journeyId, { tenantId: 't1' });
    await get('missing', { tenantId: 't1' });
    assert.strictEqual(events.length, 0);
  });
});

// ── T37 to T40: non-functional ───────────────────────────────────────────────
test('T37 NFR 500 rows for one piece of work render in under 1 second in process', () => {
  const j = mkJourney('t1', { complete: ['discovery', 'benefit-metric', 'definition', 'review', 'test-plan', 'definition-of-ready'] });
  let rows = [];
  ['discovery', 'benefit-metric', 'definition', 'test-plan', 'definition-of-ready'].forEach((stage, si) => {
    for (let run = 0; run < 10; run++) {
      const checks = Array.from({ length: 10 }, (_, i) => ['check-' + i, 'pass']);
      rows = rows.concat(rowsFor(j, stage, checks, { at: run * 1000 + si, storyId: 's' + (run % 2) }));
    }
  });
  assert.strictEqual(rows.length, 500);
  const t0 = Date.now();
  const html = render(j, rows);
  assert.ok(Date.now() - t0 < 1000, 'took ' + (Date.now() - t0) + ' ms');
  assert.ok(html.length > 1000);
});

test('T38 NFR the handler is read only: the store insert is never called', async () => {
  const inserts = [];
  results.setStore({ insert: async (r) => { inserts.push(r); }, select: async () => [], latestRuleFileHash: async () => null });
  const j = mkJourney('t1', { complete: ['discovery'] });
  assert.strictEqual((await get(j.journeyId, { tenantId: 't1' })).statusCode, 200);
  assert.strictEqual(inserts.length, 0);
  const src = read('src/web-ui/modules/work-status.js') + read('src/web-ui/routes/gates.js');
  assert.ok(!/saveResults|\.insert\(|runAndRecord/.test(read('src/web-ui/modules/work-status.js')));
  assert.ok(src.length > 0);
});

function tokens(file) {
  const { spawnSync } = require('child_process');
  const r = spawnSync(process.execPath, [P('scripts/check-design-tokens.js'), file, '--base', 'origin/master'], { cwd: root, encoding: 'utf8' });
  return r;
}
test('T39 NFR check-design-tokens passes for work-status.js and routes/gates.js', () => {
  ['src/web-ui/modules/work-status.js', 'src/web-ui/routes/gates.js'].forEach((f) => {
    const r = tokens(f);
    assert.strictEqual(r.status, 0, f + ': ' + r.stdout + r.stderr);
  });
});

test('T40 NFR the page has an ordered list of stages, one h1 and each state in a text node, not in an attribute', () => {
  const j = mkJourney('t1', { complete: ['discovery'] });
  const html = render(j, rowsFor(j, 'discovery', FOUR));
  assert.strictEqual((html.match(/<h1[ >]/g) || []).length, 1);
  assert.ok(/<ol[^>]*>/.test(html));
  assert.strictEqual((html.match(/<ol[^>]*>/g) || []).length >= 1, true);
  const states = attrTexts(html, 'data-ws-state');
  assert.strictEqual(states.length, 13);
  states.forEach((s) => assert.ok(s.length > 0));
  assert.ok(!/content:\s*['"]?(Passed|Blocked|Current)/.test(html));
  assert.ok(!/(title|aria-label|data-state)="[^"]*(Passed|Blocked)/.test(html));
});

// ── T41, T42: hygiene ────────────────────────────────────────────────────────
test('T41 the browser spec is listed once in the capability matrix, with a lane', () => {
  const m = JSON.parse(read('tests/e2e/capability-matrix.json'));
  const all = JSON.stringify(m);
  const entries = [];
  (function walk(v) { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') { if (v.file === 'tests/e2e/gac-s5a-work-status.spec.js') entries.push(v); Object.values(v).forEach(walk); } })(m);
  assert.strictEqual(entries.length, 1, 'listed once');
  assert.ok(entries[0].lane === 'extended' || entries[0].lane === 'core');
  assert.strictEqual((all.match(/gac-s5a-work-status\.spec\.js/g) || []).length, 1);
  assert.ok(fs.existsSync(P('tests/e2e/gac-s5a-work-status.spec.js')));
});

test('T42 the new module and the edited route use no colour except from tokens', () => {
  const css = read('src/web-ui/modules/work-status.js');
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(css.replace(/&#x?[0-9a-f]+;/gi, '')), 'no hex colours');
  assert.ok(!/\b(rgb|hsl)a?\(/.test(css));
  assert.ok(/var\(--/.test(css));
});

// ── R1 to R8: added by the independent review (mutations that survived the first 42 tests) ──────────────────────────
test('R1 AC7 an id that is not a plain id (markup, a slash, a dot, over 100 characters, empty) never reaches the journey lookup and answers the same 404', async () => {
  const looked = [];
  const deps = { getJourney: (id) => { looked.push(id); return null; }, readResults: async () => [] };
  const bad = ['<script>x</script>', 'a/b', '..', 'a.b', 'a b', 'x'.repeat(101), ''];
  for (const id of bad) assert.deepStrictEqual(await get(id, { tenantId: 't1' }, deps), { statusCode: 404, body: 'Not found' }, JSON.stringify(id));
  assert.deepStrictEqual(looked, [], 'the lookup is never made for a malformed id');
  await get('x'.repeat(100), { tenantId: 't1' }, deps);
  assert.strictEqual(looked.length, 1, 'a plain id of exactly 100 characters is looked up');
});

test('R2 AC8 a complete Review stage also reads Results could not be read when the read failed (the story: every complete stage)', () => {
  const j = mkJourney('t1', { complete: ['discovery', 'review'] });
  const html = render(j, [], { readFailed: true });
  assert.strictEqual(stateOf(html, 'review'), 'Results could not be read');
  assert.strictEqual(stateOf(html, 'discovery'), 'Results could not be read');
});

test('R3 AC2 the hash is cut at exactly 12 characters (not 13)', () => {
  const j = mkJourney('t1', { complete: ['discovery'] });
  const rules = { state: 'file', hash: '0123456789abcdef'.repeat(4), settings: null, notices: [] };
  const item = attrTexts(stageHtml(render(j, rowsFor(j, 'discovery', [['a', 'pass']], { rules })), 'discovery'), 'data-ws-check')[0];
  assert.ok(item.includes('hash 0123456789ab.'), item);
  assert.ok(!item.includes('0123456789abc'), item);
});

test('R4 AC2 the rule file state is shown with the hash, and a row with state but no hash shows the state alone, never none', () => {
  const j = mkJourney('t1', { complete: ['discovery'] });
  const withHash = attrTexts(stageHtml(render(j, rowsFor(j, 'discovery', [['a', 'pass']], { rules: { state: 'file', hash: 'cd'.repeat(32), settings: null, notices: [] } })), 'discovery'), 'data-ws-check')[0];
  assert.ok(/Rule file: file, hash cdcdcdcdcdcd\./.test(withHash), withHash);
  const noRepo = attrTexts(stageHtml(render(j, rowsFor(j, 'discovery', [['a', 'pass']], { rules: RULES_NONE })), 'discovery'), 'data-ws-check')[0];
  assert.ok(/Rule file: no-repository\./.test(noRepo), noRepo);
  assert.ok(!/none/.test(noRepo), noRepo);
});

test('R5 AC2 two rows of one check with the same time: the later row in the list is the newest', () => {
  const j = mkJourney('t1', { complete: ['discovery'] });
  const first = rowsFor(j, 'discovery', [['a', 'fail']]);
  const second = rowsFor(j, 'discovery', [['a', 'pass']]);
  second[0].recorded_at = first[0].recorded_at;
  assert.strictEqual(stateOf(render(j, first.concat(second)), 'discovery'), 'Passed');
  assert.strictEqual(stateOf(render(j, second.concat(first)), 'discovery'), 'Passed with failed checks (warns only)');
});

test('R6 AC2 checks are listed oldest first whatever the order the rows were read in', () => {
  const j = mkJourney('t1', { complete: ['discovery'] });
  const early = rowsFor(j, 'discovery', [['early-check', 'pass']], { at: 0 });
  const late = rowsFor(j, 'discovery', [['late-check', 'pass']], { at: 120000 });
  const names = (rows) => attrTexts(stageHtml(render(j, rows), 'discovery'), 'data-ws-check-name');
  assert.deepStrictEqual(names(late.concat(early)), ['early-check', 'late-check']);
  assert.deepStrictEqual(names(early.concat(late)), ['early-check', 'late-check']);
});

test('R7 AC1 a complete piece of work says it is complete and an unfinished one says it is in progress', () => {
  const done = textOf(render(mkJourney('t1', { complete: ['discovery'], done: true }), []));
  const open = textOf(render(mkJourney('t1', { complete: ['discovery'], active: 'benefit-metric' }), []));
  assert.ok(done.includes('This piece of work is complete.') && !done.includes('in progress'), done.slice(0, 200));
  assert.ok(open.includes('This piece of work is in progress.') && !open.includes('is complete.'), open.slice(0, 200));
});

test('R8 AC10 the event carries tenant_id and the company group, and the distinct id falls back from login to user id to tenant', async () => {
  wire();
  const j = mkJourney('t1');
  await captureEvents(async (events) => {
    await get(j.journeyId, { tenantId: 't1', login: null, userId: 'u-7' });
    await get(j.journeyId, { tenantId: 't1', login: null, userId: null });
    assert.deepStrictEqual(events.map((e) => e.distinctId), ['u-7', 't1']);
    events.forEach((e) => { assert.deepStrictEqual(e.properties, { tenant_id: 't1' }); assert.deepStrictEqual(e.groups, { company: 't1' }); });
  });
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
    }
  }
  process.env.NODE_ENV = ORIGINAL_NODE_ENV;
  console.log('\n' + (tests.length - failed) + ' passed, ' + failed + ' failed, ' + tests.length + ' total');
  process.exit(failed ? 1 : 0);
})();
