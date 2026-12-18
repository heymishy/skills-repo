#!/usr/bin/env node
'use strict';

// gac-s1: the list of every gate and check. Plain Node, no dependencies.

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const repoRoot = path.resolve(__dirname, '..');
const LIB = '../src/enforcement/check-list';
const lib = () => require(LIB);

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('  ok   ' + name);
  } catch (err) {
    failed += 1;
    console.log('  FAIL ' + name + '\n       ' + String(err.message).split('\n').join('\n       '));
  }
}

function schema() {
  return JSON.parse(fs.readFileSync(path.join(repoRoot, 'governance', 'check-list.schema.json'), 'utf8'));
}

function entry(over) {
  return Object.assign({
    id: 'gate:alpha', type: 'gate', key: 'alpha', name: 'Alpha', kind: 'model-judged', stage: 'alpha',
    origin: 'found by script', source: { file: 'a.md', line: 1, text: 'a' },
    enforcement: 'none', enforcedBy: [], ci: { enforced: false },
  }, over || {});
}

// ── Task 1: schema ───────────────────────────────────────────────────────────
['kind', 'stage', 'source', 'enforcement'].forEach((field) => {
  test('AC2 entry without ' + field + ' is rejected naming it', () => {
    const e = entry();
    delete e[field];
    const errors = lib().validateList({ schemaVersion: 1, scopeNote: 'x', auditedSkills: [], exclusions: [], entries: [e] }, schema());
    assert.ok(errors.length > 0, 'expected an error');
    assert.ok(errors.some((m) => m.includes(field)), errors.join('; '));
  });
});

test('AC2 enforcement accepts only cli, web, both, none', () => {
  const list = (value) => ({ schemaVersion: 1, scopeNote: 'x', auditedSkills: [], exclusions: [], entries: [entry({ enforcement: value })] });
  ['cli', 'web', 'both', 'none'].forEach((v) => assert.deepStrictEqual(lib().validateList(list(v), schema()), []));
  assert.ok(lib().validateList(list('sometimes'), schema()).some((m) => m.includes('enforcement')));
});

// ── fixtures ─────────────────────────────────────────────────────────────────
const { spawnSync } = require('child_process');

const GATES = 'gates:\n\n  - id: alpha\n    label: A\n\n  - id: beta\n    label: B\n\n  - id: release\n    label: R\n\nmetaSkills:\n\n  - id: workflow\n';
const EVAL = '# E\n\n## Grading dimensions\n\n### D1 — One\n\n### D2 — Two\n\n## Judge prompt\n\n```\n### D9 — inside a fence, not a dimension\n```\n';
const SKILL = '# S\n\n### Category A: First\n\n### Category B: Second\n\n| # | Check |\n|---|---|\n| H1 | one |\n| H-X | other |\n| W1 | a warning |\n';
const VALIDATOR = "// H-X FAIL mentioned in a comment only\nreturn { stderr: 'H1 FAIL: nope' };\n";
const MAP = "module.exports = Object.freeze({\n  'alpha-approved': { gate: 'alpha-approved' },\n});\n";

const fixtures = [];
process.on('exit', () => fixtures.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

function tree(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s1-'));
  fixtures.push(root);
  const all = Object.assign({ '.github/governance-gates.yml': GATES }, files || {});
  Object.keys(all).forEach((rel) => write(root, rel, all[rel]));
  return root;
}
function write(root, rel, text) {
  const file = path.join(root, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}
function ref(root, file, contains) {
  const lines = fs.readFileSync(path.join(root, file), 'utf8').split(/\r?\n/);
  const i = lines.findIndex((l) => l.includes(contains));
  assert.ok(i !== -1, 'fixture line not found: ' + contains);
  return { file, line: i + 1, text: lines[i].trim() };
}
function item(root, type, file, contains, over) {
  const key = over.key;
  return entry(Object.assign({ id: type + ':' + key, type, name: key, stage: key, source: ref(root, file, contains) }, over));
}
function gate(root, key, over) {
  return item(root, 'gate', '.github/governance-gates.yml', '- id: ' + key, Object.assign({ key, position: 'none-proven' }, over || {}));
}
function save(root, entries, extra) {
  write(root, 'governance/check-list.json', JSON.stringify(Object.assign({ schemaVersion: 1, scopeNote: 'fixture', auditedSkills: [], exclusions: [], entries }, extra || {}), null, 2));
}
function run(root) {
  const r = spawnSync(process.execPath, [path.join(repoRoot, 'scripts', 'check-gate-list.js'), '--root', root], { encoding: 'utf8' });
  return { status: r.status, out: r.stdout + r.stderr };
}

// ── Task 2: missing items ────────────────────────────────────────────────────
test('AC1 names a gate missing from the list, with its source file', () => {
  const root = tree();
  save(root, [gate(root, 'alpha'), gate(root, 'beta')]);
  const r = run(root);
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(/release/.test(r.out) && r.out.includes('.github/governance-gates.yml:9'), r.out);
  assert.ok(!/workflow/.test(r.out), 'meta skills are not gates: ' + r.out);
});

test('AC1 names a missing stage, rubric dimension, category and hard block with file and line', () => {
  const root = tree({ 'skills/s/EVAL.md': EVAL, 'skills/s/SKILL.md': SKILL, 'src/enforcement/gate-map.js': MAP });
  save(root, [gate(root, 'alpha'), gate(root, 'beta'), gate(root, 'release'),
    item(root, 'rubric-dimension', 'skills/s/EVAL.md', '### D1', { key: 'D1' }),
    item(root, 'review-category', 'skills/s/SKILL.md', 'Category A', { key: 'A' }),
    item(root, 'hard-block', 'skills/s/SKILL.md', '| H1 |', { key: 'H1' })]);
  const r = run(root);
  assert.strictEqual(r.status, 1, r.out);
  ['D2 (skills/s/EVAL.md:7)', 'B (skills/s/SKILL.md:5)', 'H-X (skills/s/SKILL.md:10)', 'alpha-approved (src/enforcement/gate-map.js:2)']
    .forEach((s) => assert.ok(r.out.includes(s), 'missing "' + s + '" in: ' + r.out));
  assert.ok(!r.out.includes('D9'), r.out);
  assert.ok(!r.out.includes('W1'), r.out);
});

test('AC1 an excluded heading is not demanded', () => {
  const root = tree({ 'skills/s/SKILL.md': '### Category Z — not a review category\n' });
  save(root, [gate(root, 'alpha'), gate(root, 'beta'), gate(root, 'release')],
    { exclusions: [{ source: ref(root, 'skills/s/SKILL.md', 'Category Z'), reason: 'extraction bucket' }] });
  const r = run(root);
  assert.strictEqual(r.status, 0, r.out);
});

// ── Task 3: quoted lines ─────────────────────────────────────────────────────
function handTree() {
  const root = tree({ 'skills/s/SKILL.md': 'Intro\nStop if the plan is missing.\n' });
  const hand = item(root, 'other-check', 'skills/s/SKILL.md', 'Stop if', { key: 'plan', id: 'check:plan', origin: 'entered by hand' });
  save(root, [gate(root, 'alpha'), gate(root, 'beta'), gate(root, 'release'), hand]);
  return root;
}

test('AC5 a hand entry passes while its line holds the quoted text', () => {
  const root = handTree();
  const r = run(root);
  assert.strictEqual(r.status, 0, r.out);
  assert.strictEqual(lib().runCheck(root).entries[3].origin, 'entered by hand');
});

test('AC5 a hand entry fails when its quoted line changes', () => {
  const root = handTree();
  write(root, 'skills/s/SKILL.md', 'Intro\nStop if the plan is absent.\n');
  const r = run(root);
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('check:plan') && r.out.includes('skills/s/SKILL.md:2'), r.out);
});

test('AC5 a moved line fails and says where it is now', () => {
  const root = handTree();
  write(root, 'skills/s/SKILL.md', 'Intro\nNew line\nStop if the plan is missing.\n');
  const r = run(root);
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('now at line 3'), r.out);
});

test('AC5 an entry cannot claim the script found what it did not', () => {
  const root = handTree();
  const list = JSON.parse(fs.readFileSync(path.join(root, 'governance/check-list.json'), 'utf8'));
  list.entries[3].origin = 'found by script';
  save(root, list.entries);
  const r = run(root);
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('check:plan') && r.out.includes('entered by hand'), r.out);
});

test('AC1 a source file that does not exist or lies outside the root is rejected', () => {
  const root = handTree();
  const list = JSON.parse(fs.readFileSync(path.join(root, 'governance/check-list.json'), 'utf8'));
  list.entries[3].source.file = '../outside.md';
  save(root, list.entries);
  const r = run(root);
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('outside the repository'), r.out);
});

// ── Task 4: position ─────────────────────────────────────────────────────────
function positionTree(releaseOver, alphaOver) {
  const root = tree({ 'src/enforcement/gate-map.js': MAP, 'proof.js': "MAPPING['alpha-approved'] = 'alpha';\n" });
  const stage = item(root, 'gated-stage', 'src/enforcement/gate-map.js', 'alpha-approved', { key: 'alpha-approved', position: 'alpha-approved' });
  const alpha = gate(root, 'alpha', alphaOver ? alphaOver(root) : { position: 'alpha-approved', positionProof: ref(root, 'proof.js', 'MAPPING') });
  save(root, [alpha, gate(root, 'beta'), gate(root, 'release', releaseOver), stage]);
  return root;
}

test('AC3 a gate no stage maps to is marked none-proven', () => {
  const root = positionTree();
  const r = run(root);
  assert.strictEqual(r.status, 0, r.out);
  assert.strictEqual(lib().runCheck(root).entries[2].position, 'none-proven');
});

test('AC3 a stage position without proof fails', () => {
  const r = run(positionTree({ position: 'alpha-approved' }));
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('gate:release') && r.out.includes('proves'), r.out);
});

test('AC3 a proof line that does not name the gate fails', () => {
  const r = run(positionTree(undefined, (root) => ({ position: 'alpha-approved', positionProof: ref(root, 'src/enforcement/gate-map.js', 'alpha-approved') })));
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('gate:alpha: no quoted line proves'), r.out);
});

test('AC3 a gate without a position, or with an unknown stage, fails', () => {
  [[undefined, 'gate:release: a gate or gated stage needs a position'], ['nowhere', 'gate:release: position "nowhere" is not a stage']].forEach(([position, message]) => {
    const r = run(positionTree({ position }));
    assert.strictEqual(r.status, 1, r.out);
    assert.ok(r.out.includes(message), r.out);
  });
});

// ── Task 5: hard block cover ─────────────────────────────────────────────────
function coverTree(h1, hx) {
  const root = tree({ 'skills/s/SKILL.md': SKILL.replace(/### Category.*\n\n/g, ''), 'src/enforcement/cli-outer-loop.js': VALIDATOR });
  const covered = { covered: true, extent: 'as-described', file: 'src/enforcement/cli-outer-loop.js', line: 2, text: "return { stderr: 'H1 FAIL: nope' };" };
  const block = (key, codeCheck) => item(root, 'hard-block', 'skills/s/SKILL.md', '| ' + key + ' |', { key, codeCheck: codeCheck === 'yes' ? covered : codeCheck === 'no' ? { covered: false } : codeCheck });
  save(root, [gate(root, 'alpha'), gate(root, 'beta'), gate(root, 'release'), block('H1', h1), block('H-X', hx)]);
  return root;
}

test('AC4 covered and uncovered hard blocks pass, the covered one naming the validator', () => {
  const root = coverTree('yes', 'no');
  const r = run(root);
  assert.strictEqual(r.status, 0, r.out);
  assert.strictEqual(lib().runCheck(root).entries[3].codeCheck.file, 'src/enforcement/cli-outer-loop.js');
});

test('AC4 marking an unchecked hard block covered fails', () => {
  const r = run(coverTree('yes', { covered: true, extent: 'as-described', file: 'src/enforcement/cli-outer-loop.js', line: 1, text: 'H-X FAIL' }));
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('hard-block:H-X'), r.out);
});

test('AC4 marking a checked hard block not covered fails', () => {
  const r = run(coverTree('no', 'no'));
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('hard-block:H1: codeCheck.covered is false'), r.out);
});

test('AC4 a hard block that does not say whether code covers it fails', () => {
  const r = run(coverTree('yes', undefined));
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('hard-block:H-X: a hard block must say'), r.out);
});

// ── Task 6: enforcement claims ───────────────────────────────────────────────
const WORKFLOW = 'jobs:\n  a:\n    steps:\n      - run: node check.js\n';
function claimTree(build) {
  const root = tree({
    'src/enforcement/cli-outer-loop.js': "if (gate === 'alpha') return check();\n// gate === 'alpha' in a comment\n",
    'src/web-ui/routes/journey.js': "validate(path, 'alpha');\n",
    '.github/workflows/ok.yml': WORKFLOW,
  });
  const cli = Object.assign({ surface: 'cli' }, ref(root, 'src/enforcement/cli-outer-loop.js', 'return check'));
  const web = Object.assign({ surface: 'web' }, ref(root, 'src/web-ui/routes/journey.js', 'validate('));
  const comment = Object.assign({ surface: 'cli' }, ref(root, 'src/enforcement/cli-outer-loop.js', '// gate'));
  const run1 = ref(root, '.github/workflows/ok.yml', 'node check.js');
  save(root, [gate(root, 'alpha', build({ cli, web, comment, run1 })), gate(root, 'beta'), gate(root, 'release')]);
  return run(root);
}
const rejected = (name, message, build) => test(name, () => {
  const r = claimTree(build);
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('gate:alpha: ' + message), r.out);
});

test('AC2 AC7 claims with evidence pass, and CI no needs no workflow', () => {
  const r = claimTree((x) => ({ enforcement: 'both', enforcedBy: [x.cli, x.web], ci: { enforced: true, workflow: '.github/workflows/ok.yml', evidence: [x.run1] } }));
  assert.strictEqual(r.status, 0, r.out);
});
rejected('AC2 cli with no code line fails', 'enforcement "cli" needs a code line', () => ({ enforcement: 'cli', enforcedBy: [] }));
rejected('AC2 both with only a command line reference fails', 'enforcement "both" needs a code line', (x) => ({ enforcement: 'both', enforcedBy: [x.cli] }));
rejected('AC2 web evidence cannot point at command line code', 'src/enforcement/cli-outer-loop.js:1 is not web code', (x) => ({ enforcement: 'web', enforcedBy: [Object.assign({}, x.cli, { surface: 'web' })] }));
rejected('AC2 a comment is not evidence', 'src/enforcement/cli-outer-loop.js:2 is not cli code', (x) => ({ enforcement: 'cli', enforcedBy: [x.comment] }));
rejected('AC2 none with a reference fails', 'enforcement "none" needs a code line', (x) => ({ enforcement: 'none', enforcedBy: [x.cli] }));
rejected('AC7 CI yes naming a workflow that does not exist fails', 'CI enforced needs an existing workflow file', (x) => ({ ci: { enforced: true, workflow: '.github/workflows/nope.yml', evidence: [x.run1] } }));
rejected('AC7 CI yes without naming a workflow fails', 'CI enforced needs an existing workflow file', (x) => ({ ci: { enforced: true, evidence: [x.run1] } }));
rejected('AC7 CI yes without a line in that workflow fails', 'CI enforced needs the line of', () => ({ ci: { enforced: true, workflow: '.github/workflows/ok.yml', evidence: [] } }));

// ── Task 7: audit coverage ───────────────────────────────────────────────────
function auditTree(auditedSkills) {
  const root = tree({ 'skills/alpha/SKILL.md': '# a\n', 'skills/beta/SKILL.md': '# b\n' });
  save(root, [gate(root, 'alpha'), gate(root, 'beta'), gate(root, 'release')], { auditedSkills });
  return root;
}

test('AC6 a skill not read through is named and the list is not complete', () => {
  const root = auditTree(['alpha']);
  assert.deepStrictEqual(lib().runCheck(root).coverage, { skills: 2, unaudited: ['beta'], complete: false });
  const r = run(root);
  assert.strictEqual(r.status, 0, r.out);
  assert.ok(/not yet audited.*beta/.test(r.out) && /NOT complete/.test(r.out), r.out);
});

test('AC6 the list is complete only when every skill is audited', () => {
  const root = auditTree(['alpha', 'beta']);
  assert.strictEqual(lib().runCheck(root).coverage.complete, true);
  assert.ok(!/NOT complete/.test(run(root).out));
});

test('AC6 an audited skill that does not exist fails', () => {
  const r = run(auditTree(['alpha', 'gamma']));
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('gamma'), r.out);
});

// ── Task 9: review fixes to the checking rules ───────────────────────────────
const CODE = 'start();\nreturn check();\nend();\n';
function movedTree(code, after) {
  const root = tree({ 'src/enforcement/cli-outer-loop.js': code });
  const cli = Object.assign({ surface: 'cli' }, ref(root, 'src/enforcement/cli-outer-loop.js', 'return check'));
  save(root, [gate(root, 'alpha', { enforcement: 'cli', enforcedBy: [cli] }), gate(root, 'beta'), gate(root, 'release')]);
  write(root, 'src/enforcement/cli-outer-loop.js', after);
  return run(root);
}

test('AC2 commenting out a cited line fails', () => {
  const r = movedTree(CODE, CODE.replace('return check();', '// return check();'));
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('gate:alpha: src/enforcement/cli-outer-loop.js:2 no longer holds'), r.out);
});

test('AC5 commenting out a hand entry line fails', () => {
  const root = handTree();
  write(root, 'skills/s/SKILL.md', 'Intro\n<!-- Stop if the plan is missing. -->\n');
  const r = run(root);
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('check:plan: skills/s/SKILL.md:2 no longer holds'), r.out);
});

test('AC2 a unique evidence line that moved still passes', () => {
  const r = movedTree(CODE, 'added();\n' + CODE);
  assert.strictEqual(r.status, 0, r.out);
});

test('AC2 a repeated evidence line must be at its named line', () => {
  const twice = CODE + 'return check();\n';
  assert.strictEqual(movedTree(twice, twice).status, 0);
  const r = movedTree(twice, 'added();\n' + twice);
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('gate:alpha: src/enforcement/cli-outer-loop.js:2 no longer holds'), r.out);
});

test('AC1 an excluded heading that moved is still excluded', () => {
  const root = tree({ 'skills/s/SKILL.md': '### Category Z — not a review category\n' });
  save(root, [gate(root, 'alpha'), gate(root, 'beta'), gate(root, 'release')],
    { exclusions: [{ source: ref(root, 'skills/s/SKILL.md', 'Category Z'), reason: 'extraction bucket' }] });
  write(root, 'skills/s/SKILL.md', 'New line\n### Category Z — not a review category\n');
  const r = run(root);
  assert.strictEqual(r.status, 0, r.out);
});

[['beta', 'gate:alpha: key must be "alpha"'], [undefined, 'gate:alpha: list.entries[0]: missing field "key"']].forEach(([key, message]) => {
  test('AC1 a found entry with key ' + key + ' reports an error', () => {
    const root = tree();
    const alpha = gate(root, 'alpha');
    alpha.key = key;
    save(root, [alpha, gate(root, 'beta'), gate(root, 'release')]);
    const r = run(root);
    assert.strictEqual(r.status, 1, r.out);
    assert.ok(r.out.includes(message), r.out);
    assert.ok(!/TypeError/.test(r.out), r.out);
  });
});

test('AC4 a hand-entered hard block without a key reports an error', () => {
  const root = handTree();
  const list = JSON.parse(fs.readFileSync(path.join(root, 'governance/check-list.json'), 'utf8'));
  list.entries[3].type = 'hard-block';
  delete list.entries[3].key;
  save(root, list.entries);
  const r = run(root);
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('check:plan: list.entries[3]: missing field "key"'), r.out);
});

function toleratedRun(workflow) {
  const root = tree({ '.github/workflows/w.yml': workflow });
  const ci = { enforced: true, workflow: '.github/workflows/w.yml', evidence: [ref(root, '.github/workflows/w.yml', 'node check.js')] };
  save(root, [gate(root, 'alpha', { ci }), gate(root, 'beta'), gate(root, 'release')]);
  return run(root);
}
const STEPS = 'jobs:\n  a:\n    steps:\n';
[['a step with continue-on-error after the run line', STEPS + '      - name: s\n        run: node check.js\n        continue-on-error: true\n'],
  ['a step with continue-on-error before the run line', STEPS + '      - continue-on-error: true\n        run: |\n          - not a step\n          node check.js\n'],
  ['a job with continue-on-error', 'jobs:\n  a:\n    continue-on-error: true\n    steps:\n      - run: node check.js\n']].forEach(([name, workflow]) => {
  test('AC7 CI yes is rejected for ' + name, () => {
    const r = toleratedRun(workflow);
    assert.strictEqual(r.status, 1, r.out);
    assert.ok(r.out.includes('gate:alpha: CI enforced, but .github/workflows/w.yml'), r.out);
  });
});

test('AC7 continue-on-error false, or on another step, is accepted', () => {
  const r = toleratedRun(STEPS + '      - run: node other.js\n        continue-on-error: true\n      - run: node check.js\n        continue-on-error: false\n');
  assert.strictEqual(r.status, 0, r.out);
});

// ── Task 8: the repository's own list ────────────────────────────────────────
const listFile = path.join(repoRoot, 'governance', 'check-list.json');
const realList = () => JSON.parse(fs.readFileSync(listFile, 'utf8'));
let realRun;
let realMs;
const runReal = () => {
  if (!realRun) {
    const started = Date.now();
    realRun = run(repoRoot);
    realMs = Date.now() - started;
  }
  return realRun;
};

test('AC1 the repository list passes the script', () => {
  const r = runReal();
  assert.strictEqual(r.status, 0, r.out);
});

test('AC1 every entry names a line that holds its text', () => {
  realList().entries.forEach((e) => {
    const lines = fs.readFileSync(path.join(repoRoot, e.source.file), 'utf8').split(/\r?\n/);
    assert.strictEqual(lines[e.source.line - 1].trim(), e.source.text, e.id);
  });
});

test('AC2 only definition of ready is enforced in the web, and command line claims cite the command line gate code', () => {
  const calls = fs.readFileSync(path.join(repoRoot, 'src/web-ui/routes/journey.js'), 'utf8').match(/_validate\([^)]*\)/g);
  assert.deepStrictEqual(calls, ["_validate(absPath, 'definition-of-ready', repoRoot, undefined, _gateChecks.settingsForGate('definition-of-ready', _ruleRead.rules)"]);
  const entries = realList().entries;
  const web = entries.filter((e) => e.enforcement === 'web' || e.enforcement === 'both');
  assert.ok(web.length > 0);
  web.forEach((e) => {
    assert.strictEqual(e.enforcement, 'both', e.id);
    assert.ok(['definition-of-ready', 'dor-signed-off'].includes(e.stage), e.id);
  });
  entries.filter((e) => e.enforcement === 'cli' || e.enforcement === 'both').forEach((e) => {
    assert.ok(e.enforcedBy.some((r) => /cli-(gate-advance|outer-loop)\.js$/.test(r.file)), e.id);
  });
});

test('AC4 the validator covers H1 to H9 and H8-ext and no other hard block', () => {
  const blocks = realList().entries.filter((e) => e.type === 'hard-block');
  const covered = blocks.filter((e) => e.codeCheck.covered).map((e) => e.key).sort();
  assert.deepStrictEqual(covered, ['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'H7', 'H8', 'H8-ext', 'H9']);
  assert.ok(blocks.length > covered.length);
});

test('NFR the script finishes in under 30 seconds', () => {
  runReal();
  assert.ok(realMs < 30000, realMs + ' ms');
});

test('NFR the list holds no credentials or tenant data', () => {
  const text = fs.readFileSync(listFile, 'utf8');
  const patterns = [/gh[pousr]_[A-Za-z0-9]{10,}/, /github_pat_/, /\bsk-[A-Za-z0-9-]{10,}/, /sk_(live|test)_/, /whsec_/, /AKIA[0-9A-Z]{16}/,
    /BEGIN [A-Z ]*PRIVATE KEY/, /postgres(ql)?:\/\/\S+@/, /tenant[_-]?id\\?["']?\s*[:=]\s*\\?["']?[A-Za-z0-9-]{6,}/i];
  patterns.forEach((p) => assert.ok(!p.test(text), String(p)));
});

// ── Task 10: what the repository list claims ─────────────────────────────────
const byId = (id) => {
  const found = realList().entries.find((e) => e.id === id);
  assert.ok(found, 'no entry ' + id);
  return found;
};
const says = (id, text, parts) => parts.forEach((part) => assert.ok(String(text).includes(part), id + ' does not say "' + part + '": ' + text));

test('AC7 the test plan coverage notes say what validate-trace.sh really checks', () => {
  ['check:trace-validation:test_plan_coverage', 'gate:test-plan', 'stage:test-plan-complete'].forEach((id) => {
    says(id, byId(id).ci.note, ['only stories whose recorded stage is test-plan, definition-of-ready, implementation, done or definition-of-done',
      'epic-nested stories are not checked', 'test_plan_exempt_features']);
  });
});

test('AC7 the discovery notes say which folders are skipped', () => {
  ['check:trace-validation:discovery_approved', 'gate:discovery', 'stage:discovery-approved'].forEach((id) => {
    says(id, byId(id).ci.note, ['not registered in pipeline-state.json', 'status draft', 'status approved']);
  });
  says('discovery_exists', byId('check:trace-validation:discovery_exists').ci.note, ['reference_dirs', 'tracks_without_discovery']);
});

test('AC4 H2 to H9 and the readiness stage carry the header caveat', () => {
  const header = '"**Story reference:** <path>.md" header';
  ['H2', 'H3', 'H4', 'H5', 'H6', 'H7', 'H8', 'H8-ext', 'H9'].forEach((key) => {
    const id = 'hard-block:definition-of-ready:' + key;
    says(id, byId(id).note, [header]);
  });
  ['stage:dor-signed-off', 'gate:definition-of-ready', 'other-check:definition-of-ready:entry-test-plan'].forEach((id) => says(id, byId(id).note, [header]));
  assert.ok(!String(byId('hard-block:definition-of-ready:H1').note).includes(header));
});

test('AC2 the scope note names the state bypass and what is left out', () => {
  says('scopeNote', realList().scopeNote, ['bin/skills advance', 'dorStatus, reviewStatus, verifyStatus and prStatus', 'coverage ratchet',
    'known-failures baseline', 'core browser tests', 'scenario jobs', 'cross-tenant repeat', 'fake-database differential', 'vulnerability check',
    'multi-line block comment', 'unreachable code']);
});

test('AC7 the guardrail values note says the schema also accepts active', () => {
  says('guardrail-values', byId('other-check:definition-of-ready:guardrail-values').ci.note, ['also accepts "active"']);
});

console.log('[gac-s1] Results: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
