#!/usr/bin/env node
// check-ils-s1-inner-loop-record.js — a story cannot be marked branch complete
// without its inner loop artefacts, or a skip that a decisions file records.
// Run: node tests/check-ils-s1-inner-loop-record.js
'use strict';

const fs   = require('fs');
const path = require('path');
const os   = require('os');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const { validate } = require('../src/enforcement/cli-outer-loop');
process.env.NODE_ENV = 'test'; // gate-advance: no journey sync from tests
const { gateAdvance } = require('../src/enforcement/cli-gate-advance');
const LIST = 'governance/inner-loop-artefacts.json';

let passed = 0;
let failed = 0;
function assert(condition, label) {
  if (condition) { console.log(`  ✓ ${label}`); passed++; }
  else           { console.log(`  ✗ ${label}`); failed++; }
}

const FIXTURE = [
  { id: 'alpha-note', name: 'alpha note', skill: 'x', folder: 'plans', suffix: '-alpha.md' },
  { id: 'beta-note', name: 'beta note', skill: 'y', folder: 'review', suffix: '-beta.md' },
];
const made = [];

function write(root, rel, content) {
  const abs = path.join(root, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
}

function makeRepo(list) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ils-s1-'));
  made.push(root);
  if (list !== null) write(root, LIST, JSON.stringify({ artefacts: list || FIXTURE }));
  write(root, 'artefacts/f/plans/ab-s1-alpha.md', '# Alpha for ab-s1\n');
  write(root, 'artefacts/f/review/ab-s1-beta.md', '# Beta for ab-s1.\n');
  return root;
}

const GOOD = { 'alpha-note': 'artefacts/f/plans/ab-s1-alpha.md', 'beta-note': 'artefacts/f/review/ab-s1-beta.md' };

// Writes the record into root and runs the gate on it.
function run(root, artefacts, extra) {
  const record = Object.assign(
    { storyId: 'ab-s1', prUrl: 'https://github.com/x/y/pull/1', verifyStatus: 'passed', innerLoopArtefacts: artefacts },
    extra
  );
  write(root, 'record.json', JSON.stringify(record));
  return validate('record.json', 'branch-complete', root);
}

const refused = (r, name) => r.exitCode === 13 && r.stderr.includes(`"${name}"`);

console.log('\n[ils-s1] AC1 — every artefact on record');
{
  const r = run(makeRepo(), GOOD);
  assert(r.exitCode === 0, `record naming a valid file for each passes (${r.stderr})`);
}

console.log('\n[ils-s1] AC2 — missing or bad artefact');
{
  const root = makeRepo();
  assert(refused(run(root, { 'alpha-note': GOOD['alpha-note'] }), 'beta note'), 'artefact absent from the record');
  assert(refused(run(root, undefined), 'alpha note'), 'record with no innerLoopArtefacts at all');
  const bad = (p) => run(root, Object.assign({}, GOOD, { 'beta-note': p }));
  assert(refused(bad('artefacts/f/review/none.md'), 'beta note'), 'missing file');
  write(root, GOOD['beta-note'], '  \n');
  assert(refused(run(root, GOOD), 'beta note'), 'empty file');
  assert(refused(bad('artefacts/f/review'), 'beta note'), 'folder instead of a file');
  write(root, GOOD['beta-note'], '# For ab-s10, ab-s1.2 and xab-s1\n');
  assert(refused(run(root, GOOD), 'beta note'), 'file naming only other stories');
  assert(run(root, GOOD, { storyId: undefined }).exitCode === 13, 'record with no storyId fails');
}

console.log('\n[ils-s1] AC2 / Security — paths stay inside the repository');
{
  const root = makeRepo();
  const outsideDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ils-s1-out-'));
  made.push(outsideDir);
  write(outsideDir, 'beta.md', 'ab-s1\n');
  const bad = (p) => run(root, Object.assign({}, GOOD, { 'beta-note': p }));
  const up = bad(`../${path.basename(outsideDir)}/beta.md`);
  assert(refused(up, 'beta note') && /outside the repository/.test(up.stderr), 'path with .. leaving the repository');
  assert(refused(bad(path.join(outsideDir, 'beta.md')), 'beta note'), 'absolute path outside the repository');
  const link = path.join(root, 'linked');
  fs.symlinkSync(outsideDir, link, 'junction');
  const linked = bad('linked/beta.md');
  assert(refused(linked, 'beta note') && /outside the repository/.test(linked.stderr), 'link leading outside the repository');
  fs.unlinkSync(link);
}

console.log('\n[ils-s1] AC2 — a list that cannot be read fails the gate');
{
  assert(run(makeRepo(null), GOOD).exitCode === 13, 'no list file');
  assert(run(makeRepo([]), GOOD).exitCode === 13, 'empty list');
}

console.log('\n[ils-s1] AC3 — recorded skip');
{
  const root = makeRepo();
  write(root, 'artefacts/f/decisions.md', '## Skip\n\nSkip: ab-s1 beta-note, approved by Sam Owner\n');
  const skip = { skipped: true, decisions: 'artefacts/f/decisions.md' };
  const r = run(root, Object.assign({}, GOOD, { 'beta-note': skip }));
  assert(r.exitCode === 0, `skip with a decisions file passes (${r.stderr})`);
  assert(/skipped/i.test(r.stdout) && r.stdout.includes('beta note') && r.stdout.includes('artefacts/f/decisions.md') && r.stdout.includes('Sam Owner'),
    'output lists the skip');
}

console.log('\n[ils-s1] AC4 — unrecorded skip');
{
  const root = makeRepo();
  const skipWith = (decisions) => run(root, Object.assign({}, GOOD, { 'beta-note': { skipped: true, decisions } }));
  assert(refused(skipWith(undefined), 'beta note'), 'skip with no decisions file');
  assert(refused(skipWith('artefacts/f/decisions.md'), 'beta note'), 'skip with a decisions file that does not exist');
  write(root, 'artefacts/f/decisions.md', 'Skip: ab-s10 beta-note, approved by Sam\n');
  assert(refused(skipWith('artefacts/f/decisions.md'), 'beta note'), 'decisions file naming another story');
  write(root, 'artefacts/f/decisions.md', 'Skip: ab-s1 alpha-note, approved by Sam\n');
  assert(refused(skipWith('artefacts/f/decisions.md'), 'beta note'), 'decisions file not naming the artefact');
  write(root, 'artefacts/f/story.md', 'Skip: ab-s1 beta-note, approved by Sam\n');
  assert(refused(skipWith('artefacts/f/story.md'), 'beta note'), 'a file that is not a decisions file');
}

console.log('\n[ils-s1] AC4 — mere mention or an incomplete line is not a skip');
{
  const root = makeRepo();
  const attempt = (line) => {
    write(root, 'artefacts/f/decisions.md', line + '\n');
    return run(root, Object.assign({}, GOOD, { 'beta-note': { skipped: true, decisions: 'artefacts/f/decisions.md' } }));
  };
  [
    ['Story ab-s1 must not skip the beta note (beta-note).', 'story and artefact merely mentioned'],
    ['Skip: ab-s1 beta-note', 'no approver'],
    ['Skip: ab-s1 beta-note, approved by ', 'empty approver'],
    ['Skip: ab-s1 beta-note, approved by <name>', 'approver left as the placeholder'],
    ['We never write Skip: ab-s1 beta-note, approved by Sam', 'form quoted inside a sentence'],
    ['Skip: ab-s1-e2e beta-note, approved by Sam', 'line for a longer story ID'],
    ['Skip: ab-s1 beta-note-2, approved by Sam', 'line for another artefact ID'],
  ].forEach(([line, label]) => assert(refused(attempt(line), 'beta note'), label));
  assert(attempt('- Skip: ab-s1 beta-note, approved by Sam').exitCode === 0, 'the line as a list item passes');
}

console.log('\n[ils-s1] AC2 — the record itself, one file twice, wrong folder');
{
  const root = makeRepo();
  write(root, 'artefacts/f/review/record.json', JSON.stringify({ storyId: 'ab-s1', prUrl: 'u', verifyStatus: 'passed',
    innerLoopArtefacts: Object.assign({}, GOOD, { 'beta-note': 'artefacts/f/review/record.json' }) }));
  const self = validate('artefacts/f/review/record.json', 'branch-complete', root);
  assert(refused(self, 'beta note') && /record itself/.test(self.stderr), 'the record itself is refused');

  const one = makeRepo([FIXTURE[0], Object.assign({}, FIXTURE[1], { folder: 'plans' })]);
  const twice = run(one, { 'alpha-note': GOOD['alpha-note'], 'beta-note': 'artefacts/f/plans/./ab-s1-alpha.md' });
  assert(refused(twice, 'beta note') && /already/.test(twice.stderr), 'one file for two artefacts is refused');
  fs.linkSync(path.join(one, GOOD['alpha-note']), path.join(one, 'artefacts/f/plans/again.md'));
  assert(refused(run(one, { 'alpha-note': GOOD['alpha-note'], 'beta-note': 'artefacts/f/plans/again.md' }), 'beta note'),
    'a hard link to the same file is refused');

  write(root, 'artefacts/f/plans/beta.md', 'ab-s1\n');
  write(root, 'review/beta.md', 'ab-s1\n');
  write(root, 'artefacts/f/stories/ab-s1.md', 'ab-s1\n');
  ['artefacts/f/plans/beta.md', 'review/beta.md', 'artefacts/f/stories/ab-s1.md'].forEach((p) => {
    const r = run(root, Object.assign({}, GOOD, { 'beta-note': p }));
    assert(refused(r, 'beta note') && /review\//.test(r.stderr), `${p} is not in the artefact's folder`);
  });
  assert(run(makeRepo([{ id: 'alpha-note', name: 'alpha note' }]), GOOD).exitCode === 13, 'a list entry with no folder fails the gate');
}

console.log('\n[ils-s1] AC2 — other files in the same folder do not stand for the artefact (the real list)');
{
  const real = JSON.parse(fs.readFileSync(path.join(ROOT, LIST), 'utf8')).artefacts;
  const root = makeRepo(real);
  const file = (rel) => { write(root, rel, '# ab-s1\n'); return rel; };
  const plan = file('artefacts/f/plans/ab-s1-plan.md');
  const review = file('artefacts/f/review/ab-s1-implementation-review.md');
  const go = (p, r) => run(root, { 'implementation-plan': p, 'review-record': r });
  assert(go(plan, review).exitCode === 0, 'the plan and the implementation review pass');
  const outer = go(plan, file('artefacts/f/review/ab-s1-review-1.md'));
  assert(refused(outer, 'review record') && /-implementation-review\.md/.test(outer.stderr), 'the outer loop review report is refused');
  const verify = go(file('artefacts/f/plans/ab-s1-verify-completion.md'), review);
  assert(refused(verify, 'implementation plan') && /-plan\.md/.test(verify.stderr), 'another note in plans/ is refused as the plan');
  const noSuffix = makeRepo([{ id: 'alpha-note', name: 'alpha note', folder: 'plans' }]);
  assert(run(noSuffix, GOOD).exitCode === 13, 'a list entry with no suffix fails the gate');
}

console.log('\n[ils-s1] AC2 — a longer story ID is not this story');
{
  const root = makeRepo();
  const bad = (content, storyId) => {
    const own = { 'alpha-note': `artefacts/f/plans/${storyId}-alpha.md`, 'beta-note': `artefacts/f/review/${storyId}-beta.md` };
    write(root, own['alpha-note'], storyId + '\n');
    write(root, own['beta-note'], content + '\n');
    return run(root, own, { storyId });
  };
  [['ils-s1', 's1'], ['ab-s1-e2e', 'ab-s1'], ['ab-s1_old', 'ab-s1'], ['ab-s1.2', 'ab-s1'], ['ab-s1-plan.md', 'ab-s1']]
    .forEach(([content, id]) => assert(refused(bad(content, id), 'beta note'), `"${id}" is not found in "${content}"`));
  [['see stories/ab-s1.md', 'ab-s1'], ['**ab-s1**: review', 'ab-s1'], ['_ab-s1_.', 'ab-s1'], ['(AB-S1)', 'ab-s1']]
    .forEach(([content, id]) => assert(bad(content, id).exitCode === 0, `"${id}" is found in "${content}"`));
}

console.log('\n[ils-s1] AC2 — backslash paths are refused on every platform');
{
  const root = makeRepo();
  const r = run(root, Object.assign({}, GOOD, { 'beta-note': 'artefacts\\f\\review\\beta.md' }));
  assert(refused(r, 'beta note') && /forward slashes/.test(r.stderr), 'artefact path with backslashes');
  const s = run(root, Object.assign({}, GOOD, { 'beta-note': { skipped: true, decisions: 'artefacts\\f\\decisions.md' } }));
  assert(refused(s, 'beta note') && /forward slashes/.test(s.stderr), 'decisions path with backslashes');
}

console.log('\n[ils-s1] AC5 — definition of ready instructions');
{
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
  const template = read('templates/definition-of-ready-checklist.md').split(/^## Coding Agent Instructions$/m).slice(1).join('');
  const skill = read('skills/definition-of-ready/SKILL.md').split('## Coding agent instructions block')[1] || '';
  [['template', template], ['skill', skill.split('## Completion output')[0]]].forEach(([label, block]) => {
    assert(/follow the inner loop/i.test(block), `${label}: says to follow the inner loop`);
    assert(/every inner loop artefact/i.test(block) && block.includes(LIST), `${label}: says to produce every artefact in the list`);
    assert(/owner/i.test(block) && /decisions/i.test(block) && /skip/i.test(block), `${label}: gives the skip rule`);
  });
}

console.log('\n[ils-s1] AC6 — skills say what to write');
{
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const bc = read('skills/branch-complete/SKILL.md');
  assert(bc.includes(LIST) && bc.includes('"innerLoopArtefacts"') && bc.includes('"storyId"'), 'branch complete: describes the record and the list');
  assert(/node bin\/skills gate-advance .* branch-complete /.test(bc), 'branch complete: names the gate command');
  const list = JSON.parse(read(LIST)).artefacts;
  assert(list.length >= 2 && list.every((a) => a.id && a.name && a.skill && a.folder && a.suffix), 'list entries each have id, name, skill, folder and suffix');
  assert(['implementation-plan', 'review-record'].every((id) => list.some((a) => a.id === id)), 'list starts with the plan and the review record');
  list.forEach((a) => {
    const text = read(`skills/${a.skill}/SKILL.md`);
    assert(/inner loop artefact/i.test(text) && /save[^\n]*`artefacts\/\[feature\]\/[^`]+\.md`/i.test(text),
      `${a.skill}: says to save its inner loop artefact to a file`);
  });
}

console.log('\n[ils-s1] instructions a person can follow');
{
  assert(/id or slug.*suffix.*list/i.test(fs.readFileSync(path.join(ROOT, 'skills/branch-complete/SKILL.md'), 'utf8')), 'branch complete: says how the file is named');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
  const bc = read('skills/branch-complete/SKILL.md');
  const dorSkill = read('skills/definition-of-ready/SKILL.md');
  [['branch complete', bc], ['definition of ready skill', dorSkill], ['definition of ready template', read('templates/definition-of-ready-checklist.md')]]
    .forEach(([label, text]) => {
      assert(/Skip: \S+ \S+, approved by/.test(text.replace(/\[[^\]\n]*\]|<[^>\n]*>/g, 'x')), `${label}: gives the skip line`);
      assert(/owner[^.]*say-so[^.]*before|say-so[^.]*before[^.]*line|before[^.]*line[^.]*owner/i.test(text), `${label}: say-so comes before the line`);
    });
  const option1 = bc.split('### Option 1 - Merge locally')[1].split('### Option 2')[0];
  const gate = option1.search(/record and gate/i);
  const del = option1.indexOf('git branch -d');
  assert(gate !== -1 && del > gate && option1.indexOf('git worktree remove') < del && option1.includes('git rev-parse HEAD'),
    'local merge: record and gate, then remove the worktree, then delete the branch');
  const loop = dorSkill.split('**Inner coding loop order:**')[1].split('Support skills')[0];
  const review = loop.indexOf('/implementation-review');
  assert(review !== -1 && review < loop.indexOf('/branch-complete') && review > loop.indexOf('/subagent-execution'),
    'numbered inner loop list includes the review step before branch complete');
}

console.log('\n[ils-s1] AC7 — existing state still passes');
{
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'check-pipeline-state-integrity.js')], { cwd: ROOT, encoding: 'utf8' });
  assert(r.status === 0, 'pipeline state integrity check passes');
}

console.log('\n[ils-s1] AC8 — the list drives the gate');
{
  const r = run(makeRepo(FIXTURE.concat({ id: 'gamma-note', name: 'gamma note', skill: 'z', folder: 'plans', suffix: '-gamma.md' })), GOOD);
  assert(refused(r, 'gamma note'), 'an artefact added to the list is required');
}

console.log('\n[ils-s1] NFR — performance');
{
  const root = makeRepo();
  const start = Date.now();
  run(root, GOOD);
  assert(Date.now() - start < 2000, 'gate runs in under 2 seconds');
}

// A repository with a pipeline state, for gate-advance.
function makeStateRepo() {
  const root = makeRepo();
  write(root, '.github/pipeline-state.json', JSON.stringify({ version: '1', features: [{ slug: 'f', track: 'short', stories: [
    { id: 'ab-s1', slug: 'ab-s1-a-long-name', dorStatus: 'signed-off', prStatus: 'merged', testPlan: { status: 'written' } },
    { id: 'cd-s2', dorStatus: 'signed-off' },
  ] }] }));
  return root;
}
const storyState = (root) => fs.readFileSync(path.join(root, '.github/pipeline-state.json'), 'utf8');
const record = (root, artefacts, extra) => write(root, 'record.json', JSON.stringify(Object.assign(
  { storyId: 'ab-s1', prUrl: 'u', verifyStatus: 'passed', innerLoopArtefacts: artefacts || GOOD }, extra)));

async function gateTests() {
  console.log('\n[ils-s1] gate-advance — the record is for the story and feature being advanced');
  const go = (root, storyId, feature) => gateAdvance(feature || 'f', storyId, 'branch-complete', 'record.json', ['stage=branch-complete', 'prStatus=draft'], root);
  {
    const root = makeStateRepo();
    record(root);
    const ok = await go(root, 'ab-s1');
    assert(ok.exitCode === 0, `the story's own record advances it (${ok.stderr})`);
    assert((await go(root, 'ab-s1-a-long-name')).exitCode === 0, 'advancing by the story slug accepts the record naming its id');

    const before = storyState(root);
    const other = await go(root, 'cd-s2');
    assert(other.exitCode === 13 && /record is for story "ab-s1"/.test(other.stderr), "another story's record is refused");
    assert(storyState(root) === before, 'and nothing is written');
  }
  {
    const root = makeStateRepo();
    write(root, 'artefacts/g/review/ab-s1-beta.md', 'ab-s1\n');
    record(root, Object.assign({}, GOOD, { 'beta-note': 'artefacts/g/review/ab-s1-beta.md' }));
    const r = await go(root, 'ab-s1');
    assert(refused(r, 'beta note') && /artefacts\/f\//.test(r.stderr), "an artefact in another feature's folder is refused");
    assert(validate('record.json', 'branch-complete', root).exitCode === 0, 'skills validate, which has no story, does not check the feature');

    write(root, 'artefacts/g/decisions.md', 'Skip: ab-s1 beta-note, approved by Sam\n');
    record(root, Object.assign({}, GOOD, { 'beta-note': { skipped: true, decisions: 'artefacts/g/decisions.md' } }));
    assert(refused(await go(root, 'ab-s1'), 'beta note'), "a skip in another feature's decisions.md is refused");
  }

  console.log('\n[ils-s1] the file name is the story\'s id or slug and the suffix');
  {
    const root = makeStateRepo();
    const sibling = 'artefacts/f/review/cd-s2-beta.md';
    write(root, sibling, '# Review of cd-s2, which also mentions ab-s1\n');
    record(root, Object.assign({}, GOOD, { 'beta-note': sibling }));
    const r = await go(root, 'ab-s1');
    assert(refused(r, 'beta note') && /ab-s1-beta\.md/.test(r.stderr) && /ab-s1-a-long-name-beta\.md/.test(r.stderr),
      "a sibling story's review that mentions this story is refused");
    assert(refused(validate('record.json', 'branch-complete', root), 'beta note'), 'and by skills validate');

    const long = { 'alpha-note': 'artefacts/f/plans/ab-s1-a-long-name-alpha.md', 'beta-note': 'artefacts/f/review/ab-s1-a-long-name-beta.md' };
    Object.values(long).forEach((p) => write(root, p, '# For stories/ab-s1-a-long-name.md\n'));
    record(root, long);
    const byGate = await go(root, 'ab-s1');
    assert(byGate.exitCode === 0, `files named by the slug pass (${byGate.stderr})`);
    assert(validate('record.json', 'branch-complete', root).exitCode === 0, 'and pass skills validate');

    const extra = 'artefacts/f/review/ab-s1-second-beta.md';
    write(root, extra, 'ab-s1\n');
    record(root, Object.assign({}, GOOD, { 'beta-note': extra }));
    assert(refused(await go(root, 'ab-s1'), 'beta note'), 'a longer name that the slug does not carry is refused');
  }

  console.log('\n[ils-s1] a Skip line inside a fenced code block does not count');
  {
    const root = makeRepo();
    const line = 'Skip: ab-s1 beta-note, approved by Sam';
    const attempt = (...lines) => {
      write(root, 'artefacts/f/decisions.md', lines.join('\n') + '\n');
      return run(root, Object.assign({}, GOOD, { 'beta-note': { skipped: true, decisions: 'artefacts/f/decisions.md' } }));
    };
    const F = '`'.repeat(3);
    assert(refused(attempt(F, line, F), 'beta note'), 'backtick fence');
    assert(refused(attempt('  ~~~text', line, '  ~~~'), 'beta note'), 'tilde fence, indented, with a language');
    assert(refused(attempt('`' + F, F, line, F, '`' + F), 'beta note'), 'a shorter fence inside does not close a longer one');
    assert(refused(attempt(F, '~~~', line, F), 'beta note'), 'another kind of fence does not close it');
    assert(refused(attempt(F, line), 'beta note'), 'an unclosed fence');
    assert(attempt(F, 'example', F, line).exitCode === 0, 'a line after a closed fence counts');
    assert(attempt(F + 'x' + F + ' is inline code', line).exitCode === 0, 'inline backticks do not open a fence');
  }

  console.log('\n[ils-s1] gate-advance — only the fields that belong to the gate');
  {
    const root = makeStateRepo();
    record(root);
    const before = storyState(root);
    for (const field of ['dodStatus=complete', 'releaseReady=true', 'dorStatus=signed-off', 'stage=definition-of-done',
      'feature.stage=released', 'testPlan.totalTests=1', 'madeUp=1', 'constructor=1']) {
      const r = await gateAdvance('f', 'ab-s1', 'branch-complete', 'record.json', ['prStatus=draft', field], root);
      assert(r.exitCode === 8 && r.stderr.includes('does not write') && r.stderr.includes(field.split('=')[0]), `branch-complete refuses ${field}`);
    }
    assert(storyState(root) === before, 'a refused call writes nothing, its allowed fields included');
  }

  for (const field of ['prStatus=merged', 'prStatus=open', 'dodStatus=complete']) {
    const r = await gateAdvance('f', 'ab-s1', 'dor-signed-off', 'artefacts/none.md', [field], makeStateRepo());
    assert(r.exitCode === 8 && r.stderr.includes('does not write ' + field), `dor-signed-off refuses ${field}`);
  }

  // Calls that skills, documents and tests make. A gate may still fail these on
  // the artefact (there is none here), but never on the fields.
  const calls = {
    'discovery-approved': 'stage=discovery-approved stage=discovery health=green updatedAt=x discoveryStatus=approved regulated=false complianceProfile=standard discoveryArtefact=a feature.stage=discovery feature.health=green',
    'benefit-metric-active': 'stage=benefit-metric-active stage=benefit-metric health=green feature.stage=benefit-metric',
    'definition-complete': 'stage=definition-complete stage=definition health=green slicingStrategy=vertical-slice feature.slicingStrategy=risk-first',
    'test-plan-complete': 'stage=test-plan testPlanWritten=true testPlan.status=written testPlan.totalTests=3 testPlan.passing=0 testPlan.artefact=a acTotal=3 acVerified=0 health=green hasLayoutDependentGaps=false e2eToolingRequired=false updatedAt=x',
    'dor-signed-off': 'dorStatus=signed-off health=green stage=definition-of-ready stage=dor-signed-off dorArtefact=a dorContractArtefact=b updatedAt=x blocker= prStatus=draft prStatus=none',
    'definition-of-ready': 'dorStatus=signed-off health=green stage=dor-signed-off',
    'branch-complete': 'stage=branch-complete prStatus=draft prUrl=u prNumber=1 verifyStatus=passed health=green testPlan.passing=3 acVerified=3 updatedAt=x',
    'definition-of-done': 'stage=definition-of-done dodStatus=complete prStatus=merged health=green releaseReady=true dodArtefact=a updatedAt=x blocker= layoutGapsAtMerge=false layoutGapsRiskAccepted=false acVerified=3',
  };
  for (const [gate, fields] of Object.entries(calls)) {
    const r = await gateAdvance('f', 'ab-s1', gate, 'artefacts/none.md', fields.split(' '), makeStateRepo());
    assert(!/does not write/.test(r.stderr), `${gate}: documented fields are accepted (${r.stderr.split('\n')[0]})`);
  }
}

console.log('\n[ils-s1] subagent execution saves the review record');
{
  const text = fs.readFileSync(path.join(ROOT, 'skills/subagent-execution/SKILL.md'), 'utf8');
  assert(/inner loop artefact/i.test(text) && /save[^\n]*`artefacts\/\[feature\]\/review\/[^`]+\.md`/i.test(text),
    'subagent-execution: says to save the review record to a file');
}

gateTests().catch((err) => { console.log(err); failed++; }).then(() => {
  made.forEach((dir) => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {} });
  console.log(`\n[ils-s1] ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
});
