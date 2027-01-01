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
  ]);
});

// A temporary repository holding one story, for calls to the real command line code.
function tempRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s2-'));
  fs.mkdirSync(path.join(dir, '.github'));
  fs.writeFileSync(path.join(dir, 'a.md'), 'x');
  const stateFile = path.join(dir, '.github', 'pipeline-state.json');
  const { gateAdvance } = require(path.join(root, 'src/enforcement/cli-gate-advance'));
  const attempt = async (story, gate, file, fields) => {
    fs.writeFileSync(stateFile, JSON.stringify({ features: [{ slug: 'f', stories: [Object.assign({ id: 's' }, story)] }] }));
    return gateAdvance('f', 's', gate, path.join(dir, file || 'a.md'), fields || [], dir);
  };
  const readStory = () => JSON.parse(fs.readFileSync(stateFile, 'utf8')).features[0].stories[0];
  return { dir, attempt, readStory, done: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

test('AC2 gate-advance refuses each solid line on a wrong value, and passes it on the right one', async () => {
  const repo = tempRepo();
  const refused = async (story, gate, what) => {
    const r = await repo.attempt(story, gate);
    assert.ok(/SEQUENCING FAIL/.test(r.stderr) && r.stderr.indexOf(what) !== -1, gate + ' ' + JSON.stringify(story) + ': ' + r.stderr);
  };
  const past = async (story, gate) => {
    const r = await repo.attempt(story, gate);
    assert.ok(!/SEQUENCING FAIL/.test(r.stderr), gate + ' ' + JSON.stringify(story) + ': ' + r.stderr);
  };
  const plan = { status: 'written' };
  for (const reviewStatus of [undefined, 'not-started', 'has-findings']) {
    await refused({ reviewStatus, testPlan: plan }, 'test-plan-complete', 'reviewStatus');
    await refused({ reviewStatus, testPlan: plan }, 'dor-signed-off', 'reviewStatus');
  }
  await past({ reviewStatus: 'passed' }, 'test-plan-complete');
  await refused({ reviewStatus: 'passed', testPlan: {} }, 'dor-signed-off', 'testPlan');
  await refused({ reviewStatus: 'passed', testPlan: { status: '' } }, 'dor-signed-off', 'testPlan');
  await past({ reviewStatus: 'passed', testPlan: plan }, 'dor-signed-off');
  for (const dorStatus of ['not-started', 'in-progress']) await refused({ dorStatus }, 'branch-complete', 'dorStatus');
  await past({ dorStatus: 'signed-off' }, 'branch-complete');
  for (const prStatus of ['none', 'draft', 'open']) await refused({ prStatus }, 'definition-of-done', 'prStatus');
  // Why no solid line runs into definition of done: it asks for a merged pull request, not for branch complete.
  await past({ prStatus: 'merged' }, 'definition-of-done');
  repo.done();
});

// A branch complete record written by hand, with the files it names, for story "s" of feature "f".
function handWrittenRecord(repo, verifyStatus) {
  const artefacts = JSON.parse(fs.readFileSync(path.join(root, 'governance/inner-loop-artefacts.json'), 'utf8'));
  fs.mkdirSync(path.join(repo.dir, 'governance'), { recursive: true });
  fs.writeFileSync(path.join(repo.dir, 'governance/inner-loop-artefacts.json'), JSON.stringify(artefacts));
  const recorded = {};
  artefacts.artefacts.forEach((a) => {
    const rel = 'artefacts/f/' + a.folder + '/s' + a.suffix;
    fs.mkdirSync(path.join(repo.dir, 'artefacts/f', a.folder), { recursive: true });
    fs.writeFileSync(path.join(repo.dir, rel), 's\n');
    recorded[a.id] = rel;
  });
  fs.writeFileSync(path.join(repo.dir, 'record.json'), JSON.stringify({ storyId: 's', prUrl: 'anything', verifyStatus, innerLoopArtefacts: recorded }));
}

test('AC2 why verify to branch complete is dashed: the record states its own verify status', async () => {
  const repo = tempRepo();
  handWrittenRecord(repo, 'passed');
  const r = await repo.attempt({ dorStatus: 'signed-off', verifyStatus: 'failed' }, 'branch-complete', 'record.json', ['health=green']);
  assert.strictEqual(r.exitCode, 0, r.stderr);
  fs.writeFileSync(path.join(repo.dir, 'bare.json'), JSON.stringify({ storyId: 's', prUrl: 'anything', verifyStatus: 'passed' }));
  assert.ok(/inner loop artefact/.test((await repo.attempt({ dorStatus: 'signed-off' }, 'branch-complete', 'bare.json')).stderr));
  repo.done();
  const p = picture().buildPicture(realList());
  assert.strictEqual(linkOf(p, 'verify', 'branch-complete').type, 'usual');
  assert.ok(stageOf(p, 'branch-complete').notes.some((n) => /nothing checks that verification was run/.test(n)));
});

test('AC2 gate-advance writes only the fields of the gate named, and no gate writes review status or short track', async () => {
  const repo = tempRepo();
  const ready = { reviewStatus: 'passed', testPlan: { status: 'written' }, dorStatus: 'signed-off', prStatus: 'merged' };
  const gates = Object.keys(require(path.join(root, 'src/enforcement/gate-map.js')));
  for (const gate of gates) {
    for (const field of ['reviewStatus=passed', 'feature.track=short']) {
      const r = await repo.attempt(ready, gate, 'a.md', [field]);
      assert.ok(/FIELD FAIL/.test(r.stderr), gate + ' ' + field + ': ' + r.stderr);
    }
  }
  repo.done();
});

test('AC2 what a gate can still be made to record', async () => {
  const repo = tempRepo();
  // Sign-off: a readiness file that names no story passes, once the order check is met.
  fs.writeFileSync(path.join(repo.dir, 'bare.md'), 'Proceed: Yes\n');
  let r = await repo.attempt({ reviewStatus: 'passed', testPlan: { status: 'not-started' } }, 'dor-signed-off', 'bare.md', ['dorStatus=signed-off']);
  assert.strictEqual(r.exitCode, 0, r.stderr);
  assert.strictEqual(repo.readStory().dorStatus, 'signed-off');
  // Test plan status: another story's test plan passes.
  fs.writeFileSync(path.join(repo.dir, 'other.md'), '**AC1:** other story\n');
  fs.writeFileSync(path.join(repo.dir, 'plan.md'), '**Story reference:** other.md\nAC1\n');
  r = await repo.attempt({ reviewStatus: 'passed' }, 'test-plan-complete', 'plan.md', ['testPlan.status=written']);
  assert.strictEqual(r.exitCode, 0, r.stderr);
  assert.strictEqual(repo.readStory().testPlan.status, 'written');
  // Merged pull request: recorded by the branch complete gate with nothing merged.
  handWrittenRecord(repo, 'passed');
  r = await repo.attempt({ dorStatus: 'signed-off' }, 'branch-complete', 'record.json', ['prStatus=merged']);
  assert.strictEqual(r.exitCode, 0, r.stderr);
  assert.strictEqual(repo.readStory().prStatus, 'merged');
  // Anything at all: skills advance.
  const { advance } = require(path.join(root, 'src/enforcement/cli-advance'));
  assert.strictEqual(advance('f', 's', ['reviewStatus=passed', 'feature.track=short', 'stage=branch-complete'], repo.dir).exitCode, 0);
  repo.done();
});

// Read from the source: the web confirm handler has no seam that runs without a whole journey session.
test('AC2 why the web confirm is named: it records sign-off and branch complete with no order check', () => {
  const source = fs.readFileSync(path.join(root, 'src/web-ui/routes/journey.js'), 'utf8');
  assert.ok(/stateUpdate\.dorStatus = 'signed-off';\s+stateUpdate\.stage = 'branch-complete';/.test(source));
  assert.ok(!/checkGateSequencing|gateAdvance\(/.test(source));
});

test('AC2 why the test plan line has a condition: without a story reference the plan is not looked for', () => {
  const repo = tempRepo();
  const { validate } = require(path.join(root, 'src/enforcement/cli-outer-loop'));
  fs.writeFileSync(path.join(repo.dir, 'bare.md'), 'Proceed: Yes\n');
  assert.strictEqual(validate(path.join(repo.dir, 'bare.md'), 'dor-signed-off', repo.dir).exitCode, 0);
  fs.writeFileSync(path.join(repo.dir, 'st.md'), '**AC1:** Given a When b Then c\n**AC2:** Given a When b Then c\n**AC3:** Given a When b Then c\n');
  fs.writeFileSync(path.join(repo.dir, 'named.md'), '**Story reference:** st.md\n**Test plan reference:** none.md\n');
  assert.ok(/H3 FAIL/.test(validate(path.join(repo.dir, 'named.md'), 'dor-signed-off', repo.dir).stderr));
  repo.done();
});

test('AC2 each solid line says where it holds and on what condition', () => {
  const p = picture().buildPicture(realList());
  const want = {
    'review>test-plan': ['review passed', 'command line only', 'not short track'],
    'review>definition-of-ready': ['review passed', 'command line only', 'not short track'],
    'test-plan>definition-of-ready': ['test plan exists', 'command line and web', 'only if readiness', 'file names story'],
    'definition-of-ready>branch-complete': ['sign-off recorded', 'command line only'],
  };
  p.links.filter((l) => l.type === 'required').forEach((l) => assert.deepStrictEqual(l.lines, want[l.from + '>' + l.to]));
});

test('an entry with no kind is never an AI verdict', () => {
  const list = fixtureList();
  list.entries.push({ id: 'x:kindless', type: 'gate', stage: 'discovery', enforcement: 'cli', name: 'Kindless thing' });
  list.entries.push({ id: 'x:kindless2', type: 'other-check', stage: 'benefit-metric', enforcement: 'cli', name: 'Kindless check' });
  const p = picture().buildPicture(list);
  assert.ok(!stageOf(p, 'discovery').gates.some((g) => g.kind === 'ai'));
  const body = route().renderGatesBody(p);
  const item = /<li data-check="x:kindless2">([\s\S]*?)<\/li>/.exec(body)[1];
  assert.ok(/Kind not recorded/.test(item) && !/AI verdict/.test(item), item);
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
  list.entries.find((e) => e.id === 'gate:discovery').ci = { enforced: true, note: 'checks only "><script>alert(1)</script>' };
  drawBoth(list).forEach((out) => {
    assert.ok(out.indexOf('&lt;script&gt;') !== -1, 'the list text is not drawn, so this proves nothing');
    assert.ok(out.indexOf('<script>') === -1);
  });
});

test('AC2 every solid line is labelled with all of its own words, in both views', () => {
  const p = picture().buildPicture(realList());
  [svg().drawWide(p), svg().drawNarrow(p)].forEach((out) => {
    p.links.filter((l) => l.type === 'required').forEach((l) => {
      const label = new RegExp('<g class="gv-label" data-label="' + l.from + '&gt;' + l.to + '">([\\s\\S]*?)</g>').exec(out);
      assert.ok(label, l.from + '>' + l.to);
      const words = (label[1].match(/>[^<>]+</g) || []).map((t) => t.slice(1, -1)).join(' ');
      l.lines.forEach((line) => assert.ok(words.indexOf(line) !== -1, l.from + '>' + l.to + ' lacks "' + line + '": ' + words));
    });
  });
});

test('AC2 a gate whose CI check has limits says part CI and carries the limits', () => {
  drawBoth(realList()).forEach((out) => {
    ['discovery', 'test-plan'].forEach((key) => {
      const g = gateLinks(out).find((a) => a.indexOf('data-stage="' + key + '" data-kind="rule"') !== -1);
      assert.ok(/>CLI, part CI</.test(g), g);
      assert.ok(/<title>CI limits: [^<]+<\/title>/.test(g), g);
    });
  });
});

// ── Task 3: the route, the navigation and the page-view event ────────────────

const route = () => require(path.join(root, 'src/web-ui/routes/gates'));
const posthog = () => require(path.join(root, 'src/web-ui/modules/posthog-server'));

// Tenant A and tenant B each own one product; every query is scoped by the value it is given.
function fakePool() {
  const products = { 'tenant-a': [{ product_id: 'pa', name: 'Alpha product', repo_owner: 'acme', repo_name: 'rules' }], 'tenant-b': [{ product_id: 'pb', name: 'Bravo secret', repo_owner: 'acme', repo_name: 'rules2' }] };
  return {
    query: async (sql, params) => ({ rows: /FROM products WHERE tenant_id|FROM products AS p WHERE p\.tenant_id/.test(sql) ? (products[params[0]] || []) : [] }),
  };
}

async function open(session, deps, pool) {
  const events = [];
  const real = posthog().capture;
  posthog().capture = (distinctId, event, properties, groups) => events.push({ distinctId, event, properties, groups });
  const res = { status: 0, headers: {}, body: '', writeHead(s, h) { this.status = s; this.headers = h || {}; }, end(b) { this.body = b || ''; } };
  try {
    await route().handleGetGates({ session, url: '/gates' }, res, pool || fakePool(), deps);
  } finally {
    posthog().capture = real;
  }
  return { res, events };
}
const alice = () => ({ accessToken: 't', login: 'alice', tenantId: 'tenant-a' });

const stageItems = (html) => {
  const list = /<ol class="gl-stages">([\s\S]*)<\/ol>/.exec(html);
  assert.ok(list, 'no ordered list of stages');
  return list[1].split(/(?=<li id="gates-stage-)/).filter((s) => s.indexOf('<li id="gates-stage-') === 0);
};

test('AC1 the page holds both views of the diagram and the navigation entry is active', async () => {
  const { res } = await open(alice());
  assert.strictEqual(res.status, 200);
  assert.ok(res.body.indexOf('class="gv-wide"') !== -1 && res.body.indexOf('class="gv-narrow"') !== -1);
  assert.ok(/<a href="\/gates" class="sw-nav-item sw-nav-item--active"/.test(res.body));
});

test('AC4 an ordered list holds every stage in order with every gate and its kind', async () => {
  const p = picture().buildPicture(realList());
  const items = stageItems((await open(alice())).res.body);
  assert.deepStrictEqual(items.map((s) => /id="gates-stage-([a-z-]+)"/.exec(s)[1]), p.stages.map((s) => s.key));
  p.stages.forEach((stage, i) => {
    const gates = (items[i].match(/<li class="gl-gate"><strong>(Rule|AI verdict) gate/g) || []).map((g) => (/Rule/.test(g) ? 'rule' : 'ai'));
    assert.deepStrictEqual(gates, stage.gates.map((g) => g.kind), stage.key);
    if (!stage.gates.length) assert.ok(items[i].toLowerCase().indexOf(stage.noGateMark) !== -1, stage.key);
  });
});

test('AC6 more than 8 checks are collapsed behind a count, 8 or fewer are listed', async () => {
  const p = picture().buildPicture(realList());
  const items = stageItems((await open(alice())).res.body);
  p.stages.forEach((stage, i) => {
    const n = stage.checks.length;
    if (!n) return;
    const collapsed = items[i].indexOf('<summary>' + n + (n === 1 ? ' check' : ' checks') + '</summary>') !== -1;
    assert.strictEqual(collapsed, n > 8, stage.key + ' ' + n);
    assert.strictEqual((new RegExp('<ul id="gates-checks-' + stage.key + '"[^>]*>([\\s\\S]*?)</ul>').exec(items[i])[1].match(/<li/g) || []).length, n, stage.key);
  });
});

test('AC2 the page claims no enforcement the list does not have', async () => {
  const html = (await open(alice())).res.body;
  const design = /<li[^>]*data-check="hard-block:definition-of-ready:H-DESIGN"[^>]*>([\s\S]*?)<\/li>/.exec(html);
  assert.ok(design && /no code refuses to proceed/.test(design[1]), design && design[1]);
});

test('AC5 one view captures exactly one event', async () => {
  const { events } = await open(alice());
  assert.strictEqual(events.length, 1);
  assert.strictEqual(events[0].event, 'gates_view_opened');
});

test('AC8 two signed-in people give two identifiers', async () => {
  const a = (await open(alice())).events[0].distinctId;
  const b = (await open({ accessToken: 't', login: 'bob', tenantId: 'tenant-a' })).events[0].distinctId;
  const c = (await open({ accessToken: 't', userId: 42, tenantId: 'tenant-a' })).events[0].distinctId;
  assert.deepStrictEqual([a, b, c], ['alice', 'bob', '42']);
});

test('NFR security: the page holds nothing of another tenant', async () => {
  const html = (await open(alice())).res.body;
  assert.ok(html.indexOf('Alpha product') !== -1);
  assert.ok(html.indexOf('Bravo secret') === -1);
});

test('MC-SEC-01 text from the list is escaped on the page', () => {
  const list = fixtureList();
  const bad = (tag) => '<img src=x data-from="' + tag + '">';
  list.entries.forEach((e) => { e.name = bad('name'); e.note = bad('note'); e.ci = { enforced: false, note: bad('ci') }; });
  list.entries.find((e) => e.id === 'gate:trace').id = bad('id');
  list.scopeNote = bad('scope');
  list.auditedSkills = [bad('skill')];
  const body = route().renderGatesBody(picture().buildPicture(list));
  ['name', 'note', 'ci', 'id', 'scope', 'skill'].forEach((tag) => assert.ok(body.indexOf('data-from=&quot;' + tag) !== -1, tag + ' is not rendered'));
  assert.ok(body.indexOf('<img') === -1);
});

test('AC2 the heading claims no completeness, and what is missing is visible without opening anything', async () => {
  const html = (await open(alice())).res.body;
  const visible = html.replace(/<details>[\s\S]*?<\/details>/g, '');
  const { escapeText } = route();
  // The list's own scope note says which file every gate was taken from; the page's own words claim no such thing.
  assert.ok(!/every gate/i.test(html.replace(escapeText(realList().scopeNote), '')), 'says every gate');
  assert.ok(/This list is not complete/.test(visible));
  assert.ok(visible.indexOf('definition-of-ready, review') !== -1, 'which skills were read');
  assert.ok(/Not on the loops: Architecture, Decisions, ADR-005, Trace/.test(visible));
  assert.ok(/Defined in the list but not drawn as gates: Verify, Release/.test(visible));
  assert.ok(visible.indexOf(escapeText(realList().scopeNote)) !== -1, 'the scope note is hidden');
});

// Everything a reader sees without opening anything.
const visibleText = (html) => /<div class="gv">[\s\S]*<\/div>/.exec(html)[0].replace(/<details>[\s\S]*?<\/details>/g, '')
  .replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '');
const topText = (html) => visibleText(html).split('<div class="gv-settings"')[0].split('<ul class="gv-legend"')[0].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

test('the text above the diagram is short and still says the picture is not complete', async () => {
  const top = topText((await open(alice())).res.body);
  assert.ok(/This list is not complete\./.test(top), top);
  assert.ok(/continuous integration \(CI\) jobs that run tests, lint, the build and end-to-end tests are not included/i.test(top), top);
  assert.ok(/can be written without passing the step before/.test(top), top);
  assert.ok(top.length < 420, top.length + ': ' + top);
});

test('AC2 every limit is visible without opening anything', async () => {
  const seen = visibleText((await open(alice())).res.body);
  [
    /these skills only: definition-of-ready, review/,
    /Not on the loops: Architecture, Decisions, ADR-005, Trace/,
    /not drawn as gates: Verify, Release/,
    /gate-advance writes the fields of the gate named, plus stage, health, blocker and date, and, when the gate passes, the record of its checks \(gateChecks\)/,
    /test plan status \(test plan gate\) or sign-off \(definition of ready gate, which passes a readiness file that names no story\)/,
    /branch complete gate can record the pull request as merged when nothing was merged/,
    /Confirming definition of ready in the web[^<]*no order check[^<]*branch-complete without calling the branch complete gate/,
    /bin\/skills advance writes any field or stage with no gate check, including review status and short-track/,
    /order check is skipped when the story is not found/,
    /nothing checks that verification was run/i,
  ].forEach((limit) => assert.ok(limit.test(seen), String(limit)));
  assert.ok(!/writes any field passed with it/.test(seen));
});

test('the branch complete entry names the files the gate asks for and shows the list\'s own note', async () => {
  const html = (await open(alice())).res.body;
  const item = stageItems(html).find((i) => i.indexOf('id="gates-stage-branch-complete"') !== -1);
  assert.ok(/a file for each of: implementation plan, review record, or a recorded skip/.test(item), item);
  const note = realList().entries.find((e) => e.id === 'stage:branch-complete').note;
  assert.ok(item.indexOf(route().escapeText(note)) !== -1, 'the list note is not shown');
});

test('AC2 each CI note is shown, and Trace does not read as failing CI', async () => {
  const html = (await open(alice())).res.body;
  const { escapeText } = route();
  realList().entries.filter((e) => e.ci && e.ci.note && e.type !== 'rubric-dimension').forEach((e) => {
    assert.ok(html.indexOf(escapeText(e.ci.note)) !== -1, e.id);
  });
  const trace = /<li data-check="gate:trace">([\s\S]*?)<\/li>/.exec(html)[1];
  assert.ok(!/a CI job fails/.test(trace) && /no CI job makes this judgement/.test(trace), trace);
});

test('the shell gets the admin role and the impersonation banner', async () => {
  process.env.PLATFORM_OPERATORS = 'github:alice'; // pas-s1: the Admin credits link is the operator's
  const admin = () => Object.assign(alice(), { role: 'admin', userId: 1, authProvider: 'github' });
  const plain = (await open(alice())).res.body;
  const asAdmin = (await open(admin())).res.body;
  assert.ok(plain.indexOf('href="/admin/credits"') === -1 && asAdmin.indexOf('href="/admin/credits"') !== -1);
  const viewing = (await open(Object.assign(admin(), { impersonation: { active: true, target: { login: 'carol', tenantId: 'tenant-a' } } }))).res.body;
  assert.ok(viewing.indexOf('carol') !== -1 && plain.indexOf('carol') === -1);
});

test('a failing sidebar query still serves the page', async () => {
  const { res, events } = await open(alice(), undefined, { query: async () => { throw new Error('database down'); } });
  assert.strictEqual(res.status, 200);
  assert.ok(res.body.indexOf('class="gv-wide"') !== -1);
  assert.strictEqual(events.length, 1);
});

test('the event carries the company group', async () => {
  assert.deepStrictEqual((await open(alice())).events[0].groups, { company: 'tenant-a' });
});

test('a server without the list file says so and records no view', async () => {
  const { res, events } = await open(alice(), { listPath: path.join(os.tmpdir(), 'no-such-check-list.json') });
  assert.strictEqual(res.status, 200);
  assert.ok(/list of gates and checks is not available/.test(res.body));
  assert.ok(res.body.indexOf('class="gv-wide"') === -1);
  assert.strictEqual(events.length, 0);
});

test('NFR performance: 100 checks render in under 2 seconds', () => {
  const list = fixtureList();
  for (let i = 0; i < 100; i++) list.entries.push({ id: 'c' + i, type: 'other-check', stage: 'review', kind: 'code-rule', enforcement: 'cli', name: 'check ' + i });
  const started = Date.now();
  route().renderGatesBody(picture().buildPicture(list));
  assert.ok(Date.now() - started < 2000);
});

test('AC1 the real server redirects a signed-out person and serves a signed-in one', async () => {
  const { spawn } = require('child_process');
  const port = 3000 + 1000 + (process.pid % 900);
  const server = spawn(process.execPath, ['src/web-ui/server.js'], {
    cwd: root,
    stdio: 'ignore',
    env: Object.assign({}, process.env, {
      NODE_ENV: 'test', PORT: String(port), DATABASE_URL: '', POSTHOG_KEY: '',
      GITHUB_CLIENT_ID: 'e2e-test-client-id', GITHUB_CLIENT_SECRET: 'e2e-test-client-secret',
      SESSION_SECRET: 'e2e-test-session-secret-minimum32chars',
    }),
  });
  const base = 'http://localhost:' + port;
  try {
    let signedOut = null;
    for (let i = 0; i < 100 && !signedOut; i++) {
      signedOut = await fetch(base + '/gates', { redirect: 'manual' }).catch(() => null);
      if (!signedOut) await new Promise((r) => setTimeout(r, 200));
    }
    assert.ok(signedOut, 'server did not start');
    assert.strictEqual(signedOut.status, 302);
    assert.strictEqual(signedOut.headers.get('location'), '/');
    const cookie = (await fetch(base + '/test/session')).headers.get('set-cookie').split(';')[0];
    const page = await fetch(base + '/gates', { headers: { cookie } });
    assert.strictEqual(page.status, 200);
    const html = await page.text();
    assert.ok(html.indexOf('href="/gates"') !== -1 && html.indexOf('class="gv-wide"') !== -1);
  } finally {
    server.kill();
  }
});

// The list is read at run time, so the production image has to hold it.
test('the production image copies the list the page reads', () => {
  const dockerfile = fs.readFileSync(path.join(root, 'Dockerfile'), 'utf8');
  const production = dockerfile.slice(dockerfile.indexOf('AS production'));
  assert.ok(/^COPY --chown=node:node governance\/ \.\/governance\/\r?$/m.test(production));
  assert.ok(!/^\/?governance\b/m.test(fs.readFileSync(path.join(root, '.dockerignore'), 'utf8')));
});

// ── Wording found on the second review ───────────────────────────────────────

// The page's own sentences: the list's names, notes and scope note are data and are left out.
function ownSentences(html) {
  const { escapeText } = route();
  let body = /<div class="gv">[\s\S]*<\/div>/.exec(html)[0]
    .replace(/<style>[\s\S]*?<\/style>/g, '')
    .replace(/<svg[\s\S]*?<\/svg>/g, '')
    .replace(/<span class="gl-note">[\s\S]*?<\/span>/g, '')
    .replace(escapeText(realList().scopeNote), 'X');
  realList().entries.forEach((e) => { body = body.split(escapeText(e.name)).join('X'); });
  return body.split(/<\/?(?:p|li|h1|h2|h3|summary|ul|ol|div|details)\b[^>]*>/)
    .map((t) => t.replace(/<[^>]+>/g, '').trim()).filter(Boolean);
}

test('every sentence on screen starts with a capital', async () => {
  const html = (await open(alice())).res.body;
  const sentences = ownSentences(html);
  assert.ok(sentences.length > 40);
  assert.deepStrictEqual(sentences.filter((t) => /^[a-z]/.test(t) || /[.!?] [a-z]/.test(t)), []);
  assert.ok(!/\(command line only\)\. [a-z]/.test(html));
  assert.ok(html.indexOf('>Needs the pull request recorded as merged, command line only<') !== -1);
});

test('the top of the page says tests, lint, build and end-to-end CI jobs are not included', async () => {
  const html = (await open(alice())).res.body;
  const top = html.slice(0, html.indexOf('<svg class="gv-wide"')).replace(/<details>[\s\S]*?<\/details>/g, '');
  assert.ok(/This list is not complete\.<\/strong>[^<]*\(CI\) jobs that run tests, lint, the build and end-to-end tests are not included/.test(top));
});

test('a CI job is said to check part only where the note says what it leaves unchecked', () => {
  const p = picture().buildPicture(realList());
  const all = p.stages.flatMap((s) => s.checks.concat(s.undrawnGates)).concat(p.acrossChecks, p.offLoopGates);
  const partly = (id) => all.find((e) => e.id === id).ciPartial;
  assert.strictEqual(partly('gate:trace'), true);
  assert.strictEqual(partly('other-check:definition-of-ready:guardrail-values'), true);
  assert.strictEqual(partly('check:trace-validation:test_plan_coverage'), true);
  ['schema_valid', 'discovery_exists', 'unresolved_blockers', 'no_eval_mode_artefacts'].forEach((k) => {
    assert.strictEqual(partly('check:trace-validation:' + k), false, k);
  });
  const item = new RegExp('<li data-check="check:trace-validation:unresolved_blockers">[^<]*<strong>Rule</strong>[^<]*; a CI job fails\\.');
  assert.ok(item.test(route().renderGatesBody(p)));
  const list = fixtureList();
  list.entries.find((e) => e.id === 'gate:discovery').ci = { enforced: true, note: 'Runs on pull requests.' };
  const gates = stageOf(picture().buildPicture(list), 'discovery').gates;
  assert.deepStrictEqual(gates[0].ciLimits, []);
});

test('the caveat does not say the test plan line holds against recorded state alone', async () => {
  const html = (await open(alice())).res.body;
  assert.ok(!/A solid line holds only against the recorded state/.test(html));
  assert.ok(/The line from Test plan looks for the test plan file, only when the readiness file names the story/.test(html));
});

test('in the narrow view no words sit on a dashed arrow', () => {
  const p = picture().buildPicture(realList());
  const out = svg().drawNarrow(p);
  const dashed = (out.match(/<path class="gv-usual"[^>]* d="M179 [\d.]+V[\d.]+"/g) || [])
    .map((t) => /d="M179 ([\d.]+)V([\d.]+)"/.exec(t).slice(1).map(Number));
  assert.ok(dashed.length > 5);
  const words = out.match(/<g class="gv-(label|cond)"[^>]*><rect[^>]*>/g) || [];
  assert.strictEqual(words.length, 5);
  words.forEach((w) => {
    const top = Number(/ y="([\d.]+)"/.exec(w)[1]);
    const bottom = top + Number(/ height="([\d.]+)"/.exec(w)[1]);
    dashed.forEach(([a, b]) => assert.ok(b <= top || a >= bottom, w + ' sits on the dashed arrow ' + a + ' to ' + b));
  });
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
