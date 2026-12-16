'use strict';

// gac-s2: the outer and inner loop diagram drawn from governance/check-list.json.
// Plain Node script. Run: node tests/check-gac-s2-gates-view.js

process.env.NODE_ENV = 'test';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.resolve(__dirname, '..');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }

const picture = () => require(path.join(root, 'src/web-ui/modules/gates-picture'));
const realList = () => JSON.parse(fs.readFileSync(path.join(root, 'governance/check-list.json'), 'utf8'));

// A made-up list: known gates, one unenforced order (discovery to benefit metric), one enforced one.
function fixtureList() {
  const entry = (id, type, stage, kind, enforcement, extra) => Object.assign(
    { id, type, stage, kind, enforcement, name: id, ci: { enforced: false } }, extra || {});
  return {
    scopeNote: 'fixture',
    entries: [
      entry('gate:discovery', 'gate', 'discovery', 'code-rule', 'cli', { ci: { enforced: true } }),
      entry('gate:review', 'gate', 'review', 'model-judged', 'cli', { note: 'Recorded status only: no code judges the review.' }),
      entry('gate:definition-of-ready', 'gate', 'definition-of-ready', 'code-rule', 'both'),
      entry('hard-block:definition-of-ready:H1', 'hard-block', 'definition-of-ready', 'code-rule', 'both'),
      entry('hard-block:definition-of-ready:H-NFR', 'hard-block', 'definition-of-ready', 'model-judged', 'none'),
      entry('other-check:definition-of-ready:entry-test-plan', 'other-check', 'definition-of-ready', 'code-rule', 'both'),
      entry('gate:verify-completion', 'gate', 'verify-completion', 'model-judged', 'cli'),
      entry('gate:release', 'gate', 'release', 'model-judged', 'none'),
      entry('gate:trace', 'gate', 'trace', 'model-judged', 'none'),
      entry('check:cli:gate-order', 'other-check', 'all stages', 'code-rule', 'cli', { note: 'Covers test-plan-complete, dor-signed-off, branch-complete and definition-of-done.' }),
    ],
  };
}

const stageOf = (p, key) => p.stages.find((s) => s.key === key);
const linkOf = (p, from, to) => p.links.find((l) => l.from === from && l.to === to);

// ── Task 1: the picture description ──────────────────────────────────────────

test('AC1 every gate in the description is a rule or an AI verdict', () => {
  const p = picture().buildPicture(fixtureList());
  const kinds = p.stages.flatMap((s) => s.gates.map((g) => g.kind));
  assert.ok(kinds.length > 0);
  kinds.forEach((k) => assert.ok(k === 'rule' || k === 'ai', k));
  assert.deepStrictEqual(stageOf(p, 'definition-of-ready').gates.map((g) => g.kind), ['ai', 'rule']);
});

test('AC2 a link is required only when the list proves it', () => {
  const p = picture().buildPicture(fixtureList());
  assert.strictEqual(linkOf(p, 'review', 'test-plan').type, 'required');
  assert.strictEqual(linkOf(p, 'discovery', 'benefit-metric').type, 'usual');
  const without = fixtureList();
  without.entries = without.entries.filter((e) => e.id !== 'check:cli:gate-order');
  assert.strictEqual(linkOf(picture().buildPicture(without), 'review', 'test-plan').type, 'usual');
  const unenforced = fixtureList();
  unenforced.entries.find((e) => e.id === 'check:cli:gate-order').enforcement = 'none';
  assert.strictEqual(linkOf(picture().buildPicture(unenforced), 'review', 'test-plan').type, 'usual');
  const narrower = fixtureList();
  narrower.entries.find((e) => e.id === 'check:cli:gate-order').note = 'Covers dor-signed-off only.';
  assert.strictEqual(linkOf(picture().buildPicture(narrower), 'review', 'test-plan').type, 'usual');
});

test('AC7 steps with no gate have no gate and say so', () => {
  const p = picture().buildPicture(fixtureList());
  const marks = { release: 'no enforced gate', 'measure-learn': 'no code gate', 'branch-plan': 'no code gate', build: 'no code gate', verify: 'no code gate' };
  Object.keys(marks).forEach((key) => {
    assert.deepStrictEqual(stageOf(p, key).gates, [], key);
    assert.strictEqual(stageOf(p, key).noGateMark, marks[key], key);
  });
});

test('AC1 an AI verdict gate is drawn only where the list has a model judgement', () => {
  const p = picture().buildPicture(realList());
  const ai = p.stages.filter((s) => s.gates.some((g) => g.kind === 'ai')).map((s) => s.key);
  assert.deepStrictEqual(ai, ['review', 'definition-of-ready']);
  const rule = p.stages.filter((s) => s.gates.some((g) => g.kind === 'rule')).map((s) => s.key);
  assert.deepStrictEqual(rule, ['discovery', 'benefit-metric', 'definition', 'test-plan', 'definition-of-ready', 'branch-complete', 'definition-of-done']);
});

test('nothing in the real list is left out of the description', () => {
  const list = realList();
  const p = picture().buildPicture(list);
  const shown = new Set();
  p.stages.forEach((s) => {
    s.checks.concat(s.evaluations, s.undrawnGates).forEach((e) => shown.add(e.id));
    s.gates.forEach((g) => g.entries.forEach((id) => shown.add(id)));
  });
  p.acrossChecks.concat(p.offLoopGates).forEach((e) => shown.add(e.id));
  assert.deepStrictEqual(list.entries.map((e) => e.id).filter((id) => !shown.has(id)), []);
});

test('AC2 the real list gives these required links and no others', () => {
  const p = picture().buildPicture(realList());
  assert.deepStrictEqual(p.links.filter((l) => l.type === 'required').map((l) => l.from + '>' + l.to + ':' + l.surfaces).sort(), [
    'definition-of-ready>branch-complete:cli',
    'review>definition-of-ready:cli',
    'review>test-plan:cli',
    'test-plan>definition-of-ready:both',
    'verify>branch-complete:cli',
  ]);
});

test('AC2 the command line code really refuses each required link', async () => {
  const { gateAdvance } = require(path.join(root, 'src/enforcement/cli-gate-advance'));
  const { validate } = require(path.join(root, 'src/enforcement/cli-outer-loop'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s2-'));
  fs.mkdirSync(path.join(dir, '.github'));
  const artefact = path.join(dir, 'a.md');
  fs.writeFileSync(artefact, 'x');
  const attempt = async (story, gate) => {
    fs.writeFileSync(path.join(dir, '.github', 'pipeline-state.json'), JSON.stringify({ features: [{ slug: 'f', stories: [Object.assign({ id: 's' }, story)] }] }));
    return gateAdvance('f', 's', gate, artefact, [], dir);
  };
  const refused = async (story, gate, what) => {
    const r = await attempt(story, gate);
    assert.ok(/SEQUENCING FAIL/.test(r.stderr) && r.stderr.indexOf(what) !== -1, gate + ': ' + r.stderr);
  };
  await refused({}, 'test-plan-complete', 'reviewStatus');
  await refused({ testPlan: { status: 'written' } }, 'dor-signed-off', 'reviewStatus');
  await refused({ reviewStatus: 'passed' }, 'dor-signed-off', 'testPlan');
  await refused({}, 'branch-complete', 'dorStatus');
  const snapshot = path.join(dir, 'b.json');
  fs.writeFileSync(snapshot, JSON.stringify({ prUrl: 'https://example.test/pr/1', verifyStatus: 'failed' }));
  assert.ok(/verifyStatus/.test(validate(snapshot, 'branch-complete', dir).stderr));
  // Why no solid line runs into definition of done: it asks for a merged pull request, not for branch complete.
  const dod = await attempt({ prStatus: 'merged' }, 'definition-of-done');
  assert.ok(!/SEQUENCING FAIL/.test(dod.stderr), dod.stderr);
  fs.rmSync(dir, { recursive: true, force: true });
});

// ── Task 2: the drawing ──────────────────────────────────────────────────────

const svg = () => require(path.join(root, 'src/web-ui/modules/gates-svg'));
const drawBoth = (list) => { const p = picture().buildPicture(list); return [svg().drawWide(p), svg().drawNarrow(p)]; };
const gateLinks = (out) => out.match(/<a class="gv-gate"[\s\S]*?<\/a>/g) || [];
const pathFor = (cls, from, to) => '<path class="gv-' + cls + '" data-link="' + from + '&gt;' + to + '"';

test('AC1 rule gates are rectangles labelled Rule and AI gates hexagons labelled AI verdict', () => {
  drawBoth(fixtureList()).forEach((out) => {
    const gates = gateLinks(out);
    const rules = gates.filter((g) => /data-kind="rule"/.test(g));
    const ais = gates.filter((g) => /data-kind="ai"/.test(g));
    assert.ok(rules.length && ais.length);
    rules.forEach((g) => assert.ok(/<rect class="gv-rule"/.test(g) && />Rule</.test(g) && !/<path class="gv-ai"/.test(g), g));
    ais.forEach((g) => assert.ok(/<path class="gv-ai"/.test(g) && />AI verdict</.test(g) && !/<rect class="gv-rule"/.test(g), g));
  });
});

test('AC1 each gate has a name giving its stage and kind', () => {
  drawBoth(fixtureList()).forEach((out) => gateLinks(out).forEach((g) => assert.ok(/aria-label="[^"]*(Rule|AI verdict) gate/.test(g), g)));
});

test('AC1 an AI verdict that no code enforces says so on the gate', () => {
  drawBoth(realList()).forEach((out) => {
    const dor = gateLinks(out).find((g) => /data-stage="definition-of-ready" data-kind="ai"/.test(g));
    assert.ok(/>not in code</.test(dor), dor);
    const review = gateLinks(out).find((g) => /data-stage="review" data-kind="ai"/.test(g));
    assert.ok(/>status only</.test(review), review);
  });
});

test('AC2 only a required link has the requirement class, the others are dashed usual order', () => {
  drawBoth(fixtureList()).forEach((out) => {
    assert.ok(out.indexOf(pathFor('req', 'review', 'test-plan')) !== -1);
    assert.ok(out.indexOf(pathFor('usual', 'discovery', 'benefit-metric')) !== -1);
    assert.ok(out.indexOf(pathFor('req', 'discovery', 'benefit-metric')) === -1);
  });
  assert.ok(/\.gv-usual\{[^}]*stroke-dasharray/.test(svg().DIAGRAM_CSS));
  assert.ok(!/\.gv-req\{[^}]*stroke-dasharray/.test(svg().DIAGRAM_CSS));
});

test('AC2 every link in the description is drawn once, with its own type', () => {
  const p = picture().buildPicture(realList());
  [svg().drawWide(p), svg().drawNarrow(p)].forEach((out) => {
    p.links.forEach((l) => {
      assert.strictEqual(out.split('data-link="' + l.from + '&gt;' + l.to + '"').length - 1, 1, l.from + '>' + l.to);
      assert.ok(out.indexOf(pathFor(l.type === 'required' ? 'req' : 'usual', l.from, l.to)) !== -1, l.from + '>' + l.to);
    });
  });
});

test('AC4 gates are drawn in pipeline order', () => {
  const p = picture().buildPicture(realList());
  const expected = [].concat.apply([], p.stages.map((s) => s.gates.map((g) => s.key + ':' + g.kind)));
  [svg().drawWide(p), svg().drawNarrow(p)].forEach((out) => {
    assert.deepStrictEqual(gateLinks(out).map((g) => /data-stage="([^"]+)" data-kind="([^"]+)"/.exec(g).slice(1).join(':')), expected);
  });
});

test('AC7 a step with no gate is a box with no gate shape and nothing to focus', () => {
  drawBoth(realList()).forEach((out) => {
    ['branch-plan', 'build', 'verify', 'release', 'measure-learn'].forEach((key) => {
      const box = new RegExp('<g class="gv-step" data-stage="' + key + '">([\\s\\S]*?)</g>').exec(out);
      assert.ok(box, key);
      assert.ok(/no (code|enforced) gate/.test(box[1]), key);
      assert.ok(!/gv-rule|gv-ai|<a /.test(box[1]), key);
      assert.ok(out.indexOf('data-stage="' + key + '" data-kind=') === -1, key);
    });
  });
});

test('AC6 each stage with checks shows how many on the diagram', () => {
  const p = picture().buildPicture(realList());
  const dor = stageOf(p, 'definition-of-ready').checks.length;
  assert.ok(dor > 8);
  [svg().drawWide(p), svg().drawNarrow(p)].forEach((out) => assert.ok(out.indexOf('>' + dor + ' checks<') !== -1));
});

test('MC-SEC-01 text from the list is escaped in the drawing', () => {
  const list = fixtureList();
  list.entries.find((e) => e.id === 'gate:review').note = '"><script>alert(1)</script>';
  drawBoth(list).forEach((out) => assert.ok(out.indexOf('<script>') === -1));
});

(async function run() {
  let passed = 0; let failed = 0;
  for (const t of tests) {
    try { await t.fn(); console.log('  ok   ' + t.name); passed++; }
    catch (e) { console.log('  FAIL ' + t.name + '\n       ' + String((e && e.message) || e).split('\n').join('\n       ')); failed++; }
  }
  console.log('[gac-s2] Results: ' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed > 0 ? 1 : 0);
})();
