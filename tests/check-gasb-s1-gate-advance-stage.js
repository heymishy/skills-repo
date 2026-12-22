#!/usr/bin/env node
// check-gasb-s1-gate-advance-stage.js — tests for gasb-s1 (every gate advance writes the gate's own pipeline stage
// when the caller names none). Test plan: artefacts/2026-12-21-gate-advance-stage-bug/test-plans/gasb-s1-test-plan.md
// Run: node tests/check-gasb-s1-gate-advance-stage.js
'use strict';
process.env.NODE_ENV = 'test'; // before any require: the journey sync transport is never wired and no network is touched

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const STARTED = Date.now();
let passed = 0;
let failed = 0;
function assert(cond, label) {
  if (cond) { console.log('  ok   ' + label); passed++; } else { console.log('  FAIL ' + label); failed++; }
}
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

// The pinned table the tests assert (from the story). key is where the stage is written.
const GATES = [
  { gate: 'discovery-approved', key: 'feature.stage', stage: 'discovery', other: 'discovery-approved', featureLevel: true },
  { gate: 'benefit-metric-active', key: 'feature.stage', stage: 'benefit-metric', other: 'benefit-metric-active', featureLevel: true },
  { gate: 'definition-complete', key: 'feature.stage', stage: 'definition', other: 'definition-complete', featureLevel: true },
  { gate: 'test-plan-complete', key: 'stage', stage: 'test-plan', other: 'test-plan-complete' },
  { gate: 'dor-signed-off', key: 'stage', stage: 'definition-of-ready', other: 'dor-signed-off' },
  { gate: 'definition-of-ready', key: 'stage', stage: 'definition-of-ready', other: 'dor-signed-off' },
  { gate: 'branch-complete', key: 'stage', stage: 'branch-complete', other: 'branch-complete' },
  { gate: 'definition-of-done', key: 'stage', stage: 'definition-of-done', other: 'definition-of-done' },
];

const mod = require('../src/enforcement/cli-gate-advance');
const { gateAdvance } = mod;
const helper = mod.stageDefaultFields;
const hasHelper = typeof helper === 'function';
const call = (gate, fields) => (hasHelper ? helper(gate, fields) : null);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// gac-s17a: a passing gate also saves the record of its checks on the story; the rest of the story must be unchanged.
const noRecord = (s) => { const c = Object.assign({}, s); delete c.gateChecks; return c; };

// ── Throwaway repository roots ───────────────────────────────────────────────
const roots = [];
const DISCOVERY = ['## Problem Statement', '', 'Real problem text.', '', '## Who It Affects', '', 'Operators.', '', '## Why Now', '', 'Because reasons.', '',
  '## MVP Scope', '', 'Bounded list.', '', '## Out of Scope', '', 'Item A, Item B.', '', '## Approved By', '', 'Hamish King — Founder — 2026-07-29', ''].join('\n');
const DOD = ['## AC Coverage', '', '| AC | Satisfied? | Evidence | Verification method | Deviation |', '|----|-----------|----------|---------------------|-----------|',
  '| AC1 | ✅ | Test T1 | automated test | None |'].join('\n');
function makeRoot(storyOverrides, withSequencing) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gasb-s1-'));
  roots.push(dir);
  fs.mkdirSync(path.join(dir, '.github'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'artefacts', 'f1'), { recursive: true });
  const story = Object.assign({ id: 's1', stage: 'before' }, withSequencing === false ? {} :
    { reviewStatus: 'passed', testPlan: { status: 'written' }, dorStatus: 'signed-off', prStatus: 'merged' }, storyOverrides || {});
  fs.writeFileSync(path.join(dir, '.github', 'pipeline-state.json'), JSON.stringify({ schemaVersion: '1', features: [{ slug: 'f1', stage: 'x', stories: [story] }] }, null, 2));
  fs.writeFileSync(path.join(dir, 'artefacts', 'f1', 'discovery.md'), DISCOVERY);
  fs.writeFileSync(path.join(dir, 'artefacts', 'f1', 'story.md'), '## Acceptance Criteria\n**AC1:** Given a, When b, Then c.\n');
  fs.writeFileSync(path.join(dir, 'artefacts', 'f1', 'tp.md'), '**Story reference:** artefacts/f1/story.md\n## AC Coverage\nAC1 — T1\n');
  fs.writeFileSync(path.join(dir, 'artefacts', 'f1', 'dod.md'), DOD);
  return dir;
}
const statePath = (dir) => path.join(dir, '.github', 'pipeline-state.json');
const stateBytes = (dir) => fs.readFileSync(statePath(dir));
const stateOf = (dir) => JSON.parse(fs.readFileSync(statePath(dir), 'utf8'));
const unchanged = (dir, before) => Buffer.compare(before, stateBytes(dir)) === 0;
const ARTEFACT = { 'discovery-approved': 'artefacts/f1/discovery.md', 'test-plan-complete': 'artefacts/f1/tp.md', 'definition-of-done': 'artefacts/f1/dod.md' };
const E2E = ['discovery-approved', 'definition-of-done', 'test-plan-complete'];
const spec = (g) => GATES.find((x) => x.gate === g);

(async function main() {
  // ── T1 / T2 / T3 / T6 pure layer ──────────────────────────────────────────
  console.log('\n[gasb-s1] pure layer: stageDefaultFields');
  assert(hasHelper, 'the helper stageDefaultFields is exported');
  GATES.forEach((g) => {
    const want = g.key + '=' + g.stage;
    assert(same(call(g.gate, ['health=green']), ['health=green', want]), 'T1 ' + g.gate + ': caller field plus exactly the pinned stage field');
  });
  GATES.forEach((g) => {
    assert(same(call(g.gate, []), [g.key + '=' + g.stage]), 'T2 ' + g.gate + ': no fields gives exactly the pinned stage field');
  });
  GATES.forEach((g) => {
    const lists = [['stage=' + g.stage], ['stage=' + g.other], ['stage=' + g.other, 'stage=' + g.stage]];
    if (g.featureLevel) { lists.push(['feature.stage=' + g.stage]); }
    const ok = lists.every((l) => same(call(g.gate, l), l));
    assert(ok, 'T3 ' + g.gate + ': a named stage (' + lists.length + ' spellings) is returned unchanged, nothing added or repeated');
  });
  {
    const out = call('discovery-approved', ['madeUp=1']);
    assert(Array.isArray(out) && same(out, ['madeUp=1', 'feature.stage=discovery']), 'T6 helper adds only the one stage field, no other field');
    const input = ['health=green'];
    call('definition-of-done', input);
    assert(same(input, ['health=green']), 'T6 helper does not change the caller list');
    assert(hasHelper && same(helper('not-a-gate', ['health=green']), ['health=green']), 'T6 an unknown gate name adds nothing');
  }

  // Review additions (independent reviewer): names inherited from Object.prototype are not gates; only a field that STARTS with
  // stage= or feature.stage= counts as naming the stage; the table is frozen; the caller's list is never changed in place.
  ['constructor', 'toString', '__proto__', 'hasOwnProperty', ''].forEach((g) => {
    assert(hasHelper && same(helper(g, ['health=green']), ['health=green']) && same(helper(g, []), []), 'R1 "' + g + '" is not a gate: nothing added');
  });
  assert(hasHelper && same(helper('definition-of-done', ['blocker=see stage=x']), ['blocker=see stage=x', 'stage=definition-of-done']),
    'R2 a value that merely contains "stage=" does not count as naming the stage');
  assert(hasHelper && same(helper('definition-of-done', ['stagefoo=1']), ['stagefoo=1', 'stage=definition-of-done']) &&
    same(helper('discovery-approved', ['xfeature.stage=a']), ['xfeature.stage=a', 'feature.stage=discovery']),
  'R3 only the exact field names stage and feature.stage count as naming the stage');
  assert(/var GATE_STAGE = Object\.freeze\(\{/.test(read('src/enforcement/cli-gate-advance.js')), 'R4 the gate stage table is frozen');
  {
    const input = ['health=green'];
    const out = call('definition-of-done', input);
    assert(out !== input && same(input, ['health=green']) && out.length === 2, 'R5 the helper returns a new list and leaves the caller list alone');
    const named = ['stage=x'];
    assert(call('definition-of-done', named) !== null && same(named, ['stage=x']), 'R5 a named-stage list is not changed either');
  }

  // ── End to end layer ───────────────────────────────────────────────────────
  console.log('\n[gasb-s1] end to end: gateAdvance');
  const extra = { 'discovery-approved': ['feature.discoveryStatus=approved'], 'test-plan-complete': ['acVerified=3'], 'definition-of-done': ['releaseReady=true', 'acVerified=3'] };
  for (const gate of E2E) {
    const g = spec(gate);
    const dir = makeRoot();
    const r = await gateAdvance('f1', 's1', gate, ARTEFACT[gate], extra[gate], dir);
    const st = stateOf(dir);
    const f = st.features[0];
    const s = f.stories[0];
    const where = g.featureLevel ? f : s;
    assert(r.exitCode === 0 && where.stage === g.stage, 'T1e ' + gate + ': exit 0 and stage ' + g.stage + ' written (got ' + r.exitCode + ', ' + where.stage + ')');
    if (gate === 'discovery-approved') { assert(f.discoveryStatus === 'approved', 'T1e ' + gate + ': named field written with the stage'); }
    if (gate === 'test-plan-complete') { assert(s.acVerified === 3, 'T1e ' + gate + ': acVerified is the number 3'); }
    if (gate === 'definition-of-done') { assert(s.releaseReady === true && s.acVerified === 3, 'T1e ' + gate + ': releaseReady boolean and acVerified number'); }
  }
  for (const gate of E2E) {
    const g = spec(gate);
    const dir = makeRoot();
    const r = await gateAdvance('f1', 's1', gate, ARTEFACT[gate], [], dir);
    const st = stateOf(dir);
    const where = g.featureLevel ? st.features[0] : st.features[0].stories[0];
    assert(r.exitCode === 0 && where.stage === g.stage, 'T2e ' + gate + ': no fields exits 0 and writes ' + g.stage + ' (got ' + r.exitCode + ', ' + where.stage + ')');
  }
  {
    const dir = makeRoot();
    const before = stateBytes(dir);
    const a = await gateAdvance('f1', 's1', '', 'artefacts/f1/dod.md', [], dir);
    const b = await gateAdvance('f1', 's1', 'definition-of-done', '', [], dir);
    assert(a.exitCode === 8 && b.exitCode === 8 && /Usage: skills gate-advance/.test(a.stderr) && /Usage: skills gate-advance/.test(b.stderr) && unchanged(dir, before),
      'T2m a missing gate name or artefact path still exits 8 with the gate-advance usage text, nothing written');
  }

  // T3e: a named stage is kept exactly as named
  {
    let dir = makeRoot();
    let r = await gateAdvance('f1', 's1', 'test-plan-complete', ARTEFACT['test-plan-complete'], ['stage=test-plan-complete'], dir);
    assert(r.exitCode === 0 && stateOf(dir).features[0].stories[0].stage === 'test-plan-complete', 'T3e test-plan-complete: the long spelling the caller named is the one stored');
    dir = makeRoot();
    r = await gateAdvance('f1', 's1', 'definition-of-done', ARTEFACT['definition-of-done'], ['stage=definition-of-done', 'health=green'], dir);
    assert(r.exitCode === 0 && stateOf(dir).features[0].stories[0].stage === 'definition-of-done' && stateOf(dir).features[0].stage === 'x', 'T3e definition-of-done: named stage stored, feature stage untouched');
    dir = makeRoot();
    r = await gateAdvance('f1', 's1', 'discovery-approved', ARTEFACT['discovery-approved'], ['feature.stage=discovery-approved'], dir);
    let st = stateOf(dir);
    assert(r.exitCode === 0 && st.features[0].stage === 'discovery-approved' && st.features[0].stories[0].stage === 'before', 'T3e discovery-approved: feature.stage written as named, story stage untouched');
    dir = makeRoot();
    r = await gateAdvance('f1', 's1', 'discovery-approved', ARTEFACT['discovery-approved'], ['stage=discovery'], dir);
    st = stateOf(dir);
    assert(r.exitCode === 0 && st.features[0].stories[0].stage === 'discovery' && st.features[0].stage === 'x', 'T3e discovery-approved: a named short stage goes to the story and the feature stage is left as it is');
  }
  // T3f: feature.stage at a story-level gate is refused
  for (const gate of ['test-plan-complete', 'dor-signed-off', 'branch-complete', 'definition-of-done']) {
    const dir = makeRoot();
    const before = stateBytes(dir);
    const r = await gateAdvance('f1', 's1', gate, ARTEFACT[gate] || 'artefacts/f1/dod.md', ['feature.stage=' + spec(gate).stage], dir);
    assert(r.exitCode === 8 && /does not write/.test(r.stderr) && unchanged(dir, before), 'T3f ' + gate + ': feature.stage refused with "does not write", nothing written');
  }
  // T4: a stage from another gate
  for (const g of GATES) {
    const dir = makeRoot();
    const before = stateBytes(dir);
    const bad = g.gate === 'discovery-approved' ? 'definition-of-done' : 'discovery';
    const r = await gateAdvance('f1', 's1', g.gate, ARTEFACT[g.gate] || 'artefacts/f1/dod.md', ['stage=' + bad], dir);
    assert(r.exitCode === 8 && /does not write/.test(r.stderr) && unchanged(dir, before), 'T4 ' + g.gate + ': a disallowed stage is refused, nothing written');
  }
  // T5v: artefact that does not exist
  for (const g of GATES) {
    const dir = makeRoot();
    const before = stateBytes(dir);
    const r = await gateAdvance('f1', 's1', g.gate, 'artefacts/f1/does-not-exist.md', [], dir);
    assert(r.exitCode !== 0 && unchanged(dir, before), 'T5v ' + g.gate + ': a missing artefact fails and nothing is written, not even the default stage');
  }
  // T5s: sequencing not met
  for (const gate of ['test-plan-complete', 'dor-signed-off', 'definition-of-ready', 'branch-complete', 'definition-of-done']) {
    const dir = makeRoot({}, false);
    const before = stateBytes(dir);
    const r = await gateAdvance('f1', 's1', gate, ARTEFACT[gate] || 'artefacts/f1/dod.md', [], dir);
    assert(r.exitCode === 8 && /SEQUENCING FAIL/.test(r.stderr) && unchanged(dir, before), 'T5s ' + gate + ': unmet sequencing exits 8, nothing written');
  }
  // T6: a field outside the allow-list; a prototype field name
  for (const gate of ['discovery-approved', 'definition-of-done']) {
    const dir = makeRoot();
    const before = stateBytes(dir);
    const r = await gateAdvance('f1', 's1', gate, ARTEFACT[gate], ['madeUp=1'], dir);
    assert(r.exitCode === 8 && /does not write/.test(r.stderr) && unchanged(dir, before), 'T6 ' + gate + ': a field outside the allow-list is refused, nothing written');
  }
  {
    const dir = makeRoot();
    const before = stateBytes(dir);
    const r = require('../src/enforcement/cli-advance').advance('f1', 's1', ['constructor=1', 'stage=x'], dir);
    assert(r.exitCode === 8 && unchanged(dir, before), 'T6 advance still rejects a prototype field name');
  }
  // T7: feature-level default touches only feature.stage and feature.updatedAt
  {
    const dir = makeRoot();
    const before = stateOf(dir);
    const r = await gateAdvance('f1', 's1', 'discovery-approved', ARTEFACT['discovery-approved'], [], dir);
    const after = stateOf(dir);
    const strip = (f) => { const c = Object.assign({}, f); delete c.stage; delete c.updatedAt; delete c.stories; return c; };
    assert(r.exitCode === 0 && after.features[0].stage === 'discovery' && typeof after.features[0].updatedAt === 'string' &&
      same(strip(after.features[0]), strip(before.features[0])) && same(after.features[0].stories.map(noRecord), before.features[0].stories),
    'T7 only feature.stage and feature.updatedAt changed, the story record is identical');
    const dir2 = makeRoot();
    const r2 = await gateAdvance('f1', 'no-such-story', 'discovery-approved', ARTEFACT['discovery-approved'], [], dir2);
    const a2 = stateOf(dir2);
    assert(r2.exitCode === 0 && a2.features[0].stories.length === 1 && a2.features[0].stage === 'discovery', 'T7 an unknown story id creates no story record at a feature-level gate');
  }

  // ── T8: the pinned values are valid stages in the repository's own lists ───
  console.log('\n[gasb-s1] vocabulary and documentation');
  {
    const integrity = read('scripts/check-pipeline-state-integrity.js');
    const m = integrity.match(/const VALID_FEATURE_STAGES = \[([\s\S]*?)\]/);
    const valid = m ? (m[1].match(/'([^']+)'/g) || []).map((x) => x.slice(1, -1)) : [];
    const viz = read('dashboards/pipeline-viz.html');
    const v = viz.match(/const STAGES = \[([\s\S]*?)\n\];/);
    const vizIds = v ? (v[1].match(/id:\s*'([^']+)'/g) || []).map((x) => x.replace(/id:\s*'/, '').replace(/'$/, '')) : [];
    const pinned = Array.from(new Set(GATES.map((g) => g.stage)));
    const needTable = hasHelper && GATES.every((g) => same(call(g.gate, []), [g.key + '=' + g.stage]));
    assert(valid.length > 10 && vizIds.length > 10, 'T8 both stage lists were read (' + valid.length + ' and ' + vizIds.length + ' values)');
    assert(needTable && pinned.every((s) => valid.indexOf(s) !== -1 && vizIds.indexOf(s) !== -1), 'T8 every pinned stage value is in the integrity script list and the visualiser list, and the table writes it');
  }
  // T9: registration with the runner
  {
    const runner = require('../scripts/run-all-tests');
    const me = path.join(ROOT, 'tests', 'check-gasb-s1-gate-advance-stage.js');
    const all = runner.getAllTestFiles(ROOT).map((f) => path.resolve(f));
    assert(all.indexOf(path.resolve(me)) !== -1, 'T9 scripts/run-all-tests.js picks up this file by its name pattern');
  }
  // T10: skill text
  {
    const skill = read('skills/definition-of-done/SKILL.md');
    const idx = skill.indexOf('## State update');
    const sec = idx === -1 ? '' : skill.slice(idx);
    const need = ['gate-advance', 'definition-of-done', 'dated feature slug', 'stage', 'prStatus', 'releaseReady'];
    const missing = need.filter((p) => sec.indexOf(p) === -1);
    assert(sec && missing.length === 0, 'T10 the skill state update section shows the gate-advance call and the stage (missing: ' + missing.join(', ') + ')');
  }
  // T10u: usage text
  {
    const PHRASE = "the gate's stage is written when none is named";
    const run = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'skills')], { encoding: 'utf8', env: Object.assign({}, process.env, { NODE_ENV: 'test' }) });
    const line = ((run.stderr || '') + (run.stdout || '')).split('\n').filter((l) => /skills gate-advance/.test(l)).join('\n');
    const miss = await gateAdvance('', '', '', '', [], ROOT);
    assert(line.indexOf(PHRASE) !== -1 && miss.stderr.indexOf(PHRASE) !== -1, 'T10u both usage texts say the gate stage is written when none is named');
  }

  roots.forEach((d) => { try { fs.rmSync(d, { recursive: true, force: true }); } catch (_) { /* best effort */ } });
  const secs = (Date.now() - STARTED) / 1000;
  assert(secs < 30, 'T9 the whole file finished in under 30 seconds (' + secs.toFixed(1) + ' s)');
  console.log('\n[gasb-s1] ' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed === 0 ? 0 : 1);
})().catch((e) => { console.log('  FAIL unexpected error: ' + (e && e.stack || e)); process.exit(1); });
