#!/usr/bin/env node
'use strict';

// gac-s7: every model-judged check maps to named test cases or reads "uncovered". Plain Node, no dependencies.

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const repoRoot = path.resolve(__dirname, '..');
const lib = () => require('../src/enforcement/eval-coverage');
const SCRIPT = path.join(repoRoot, 'scripts', 'check-eval-coverage.js');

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

// A made-up repository: one rubric, one corpus folder with two cases, a check list and a mapping.
function fixture(mapping, ids, extra) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s7-'));
  const put = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  };
  put('skills/alpha/EVAL.md', '# EVAL\n**Corpus path:** `.github/skills/alpha/corpus/`\n### D1 — one\n- T1 → 0.0: planted defect found\n- T2 → 1.0: clean\n');
  put('skills/alpha/corpus/T1.md', '# Case T1\n"case_id": "T1",\n"planted_defect": "an AC is missing",\n');
  put('skills/alpha/corpus/T2.md', '# Case T2\n"case_id": "T2",\n');
  put('workspace/manifest.md', '# M\n### Case detail — T1\nplanted\n');
  const list = { entries: (ids || ['rubric:alpha:D1']).map((id) => ({ id, kind: 'model-judged' })).concat([{ id: 'gate:code', kind: 'code-rule' }]) };
  put('governance/check-list.json', JSON.stringify(list));
  if (mapping) put('governance/eval-coverage.json', JSON.stringify(mapping));
  if (extra) Object.keys(extra).forEach((k) => put(k, extra[k]));
  return root;
}

function kase(over) {
  return Object.assign({
    id: 'T1', check: 'rubric:alpha:D1', kind: 'corpus', file: 'skills/alpha/corpus/T1.md',
    evidence: { line: 3, text: '"planted_defect": "an AC is missing"' },
    anchor: { file: 'skills/alpha/EVAL.md', line: 4, text: 'T1 → 0.0: planted defect found' },
    role: 'must-fail', why: 'anchor scores 0.0',
  }, over || {});
}
function mapping(entries) {
  return { schemaVersion: 1, entries };
}
function covered(check, cases) {
  return { check, status: 'covered', cases: cases || [kase({ check })] };
}
function uncovered(check) {
  return { check, status: 'uncovered', reason: 'no anchors', cases: [] };
}
function run(root) {
  return lib().runCheck(root);
}

// ── Task 1: effective status and the count ───────────────────────────────────

test('AC1 every model-judged entry is mapped or uncovered, none absent', () => {
  const ids = ['m1', 'm2', 'm3', 'm4', 'm5'];
  const root = fixture(mapping([covered('m1', [kase({ check: 'm1' })]), covered('m2', [kase({ check: 'm2' })]), uncovered('m3'), uncovered('m4'), uncovered('m5')]), ids);
  const r = run(root);
  assert.deepStrictEqual(r.errors, []);
  assert.strictEqual(r.entries.length, 5);
  assert.deepStrictEqual(r.entries.map((e) => e.status), ['covered', 'covered', 'uncovered', 'uncovered', 'uncovered']);
  assert.ok(r.entries[0].cases.length === 1);
});

test('AC1 a check-list entry missing from the mapping counts as neither and is named', () => {
  const root = fixture(mapping([uncovered('m1')]), ['m1', 'm2']);
  const r = run(root);
  assert.strictEqual(r.counts.neither, 1);
  assert.ok(r.errors.some((e) => e.includes('m2')));
});

test('AC1 code-rule entries are not required in the mapping', () => {
  const root = fixture(mapping([uncovered('m1')]), ['m1']);
  assert.deepStrictEqual(run(root).errors, []);
});

test('AC3 the count reports covered, uncovered and neither, and fails while neither is above zero', () => {
  const ids = ['c1', 'c2', 'c3', 'u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'n1'];
  const entries = ['c1', 'c2', 'c3'].map((c) => covered(c, [kase({ check: c })]));
  ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'].forEach((u) => entries.push(uncovered(u)));
  entries.push({ check: 'n1' });
  const root = fixture(mapping(entries), ids);
  const r = run(root);
  assert.deepStrictEqual({ covered: r.counts.covered, uncovered: r.counts.uncovered, neither: r.counts.neither }, { covered: 3, uncovered: 6, neither: 1 });
  assert.ok(r.errors.some((e) => e.includes('n1')));
  const out = spawnSync(process.execPath, [SCRIPT, '--root', root], { encoding: 'utf8' });
  assert.strictEqual(out.status, 1);
  assert.ok(/covered 3, uncovered 6, neither 1/.test(out.stdout + out.stderr));
});

test('AC4 a case set with only a pass case reads uncovered with a reason', () => {
  const root = fixture(mapping([covered('rubric:alpha:D1', [kase({ role: 'pass', anchor: { file: 'skills/alpha/EVAL.md', line: 5, text: 'T2 → 1.0: clean' } })])]));
  const r = run(root);
  assert.deepStrictEqual(r.errors, []);
  assert.strictEqual(r.entries[0].status, 'uncovered');
  assert.ok(/must fail/i.test(r.entries[0].reason));
  assert.strictEqual(r.counts.uncovered, 1);
});

test('AC4 a case with no check id fails naming the case', () => {
  const root = fixture(mapping([covered('rubric:alpha:D1', [kase({ check: undefined })])]));
  const r = run(root);
  assert.ok(r.errors.some((e) => e.includes('rubric:alpha:D1') && e.includes('T1') && /check/.test(e)));
});

test('AC4 a case naming a different check than its entry fails', () => {
  const root = fixture(mapping([covered('rubric:alpha:D1', [kase({ check: 'rubric:alpha:D9' })])]));
  assert.ok(run(root).errors.some((e) => e.includes('rubric:alpha:D1') && e.includes('D9')));
});

test('an uncovered entry with no reason is neither', () => {
  const root = fixture(mapping([{ check: 'rubric:alpha:D1', status: 'uncovered', cases: [] }]));
  const r = run(root);
  assert.strictEqual(r.counts.neither, 1);
});

// ── Task 2: cited files and lines ────────────────────────────────────────────

test('AC2 a cited corpus file that is missing fails naming the check and the file', () => {
  const root = fixture(mapping([covered('rubric:alpha:D1', [kase({ file: 'skills/alpha/corpus/T9.md' })])]));
  const r = run(root);
  assert.ok(r.errors.some((e) => e.includes('rubric:alpha:D1') && e.includes('skills/alpha/corpus/T9.md')));
  const out = spawnSync(process.execPath, [SCRIPT, '--root', root], { encoding: 'utf8' });
  assert.strictEqual(out.status, 1);
  assert.ok(out.stderr.includes('rubric:alpha:D1'));
});

test('AC2 an anchor file (rubric) that does not exist fails naming the check', () => {
  const root = fixture(mapping([covered('rubric:alpha:D1', [kase({ anchor: { file: 'skills/zeta/EVAL.md', line: 4, text: 'x' } })])]));
  assert.ok(run(root).errors.some((e) => e.includes('rubric:alpha:D1') && e.includes('skills/zeta/EVAL.md')));
});

test('AC2 a quoted anchor line that has changed fails naming the check', () => {
  const root = fixture(mapping([covered('rubric:alpha:D1', [kase()])]));
  fs.writeFileSync(path.join(root, 'skills/alpha/EVAL.md'), '# EVAL\nx\ny\n- T1 → 0.5: reworded\n');
  assert.ok(run(root).errors.some((e) => e.includes('rubric:alpha:D1') && /anchor/.test(e)));
});

test('AC2 a case evidence line that has changed fails naming the check', () => {
  const root = fixture(mapping([covered('rubric:alpha:D1', [kase({ evidence: { line: 3, text: '"planted_defect": "another"' } })])]));
  assert.ok(run(root).errors.some((e) => e.includes('rubric:alpha:D1') && /evidence/.test(e)));
});

test('AC2 a manifest heading that is gone fails naming the check; a present one passes', () => {
  const good = kase({ kind: 'manifest', file: 'workspace/manifest.md', evidence: { line: 2, text: '### Case detail — T1' } });
  assert.deepStrictEqual(run(fixture(mapping([covered('rubric:alpha:D1', [good])]))).errors, []);
  const bad = kase({ kind: 'manifest', file: 'workspace/manifest.md', evidence: { line: 2, text: '### Case detail — T8' } });
  assert.ok(run(fixture(mapping([covered('rubric:alpha:D1', [bad])]))).errors.some((e) => e.includes('rubric:alpha:D1')));
});

test('a mapping entry that is not in the check list as model-judged fails', () => {
  const root = fixture(mapping([uncovered('rubric:alpha:D1'), uncovered('gate:code')]));
  assert.ok(run(root).errors.some((e) => e.includes('gate:code')));
});

// ── Review fixes: the must-fail guard, shared cases, honest output ───────────

test('M3 a must-fail label with no stated failing outcome in the anchor or the case file is refused', () => {
  const bad = kase({ evidence: { line: 2, text: '"case_id": "T1"' }, anchor: { file: 'skills/alpha/EVAL.md', line: 5, text: 'T2 → 1.0: clean' } });
  const root = fixture(mapping([covered('rubric:alpha:D1', [bad])]));
  assert.ok(run(root).errors.some((e) => e.includes('rubric:alpha:D1') && /failing outcome/.test(e)));
});

test('M3 a mislabelled must-fail case on a neutral evidence line is refused', () => {
  const neutral = kase({ evidence: { line: 1, text: '# Case T1' }, anchor: { file: 'skills/alpha/EVAL.md', line: 5, text: 'T2 → 1.0: clean' } });
  const root = fixture(mapping([covered('rubric:alpha:D1', [neutral])]));
  assert.ok(run(root).errors.some((e) => e.includes('rubric:alpha:D1') && /failing outcome/.test(e)));
});

test('M3 a case title line or a bare case id is refused as evidence', () => {
  const title = fixture(mapping([covered('rubric:alpha:D1', [kase({ evidence: { line: 1, text: '# Case T1' } })])]));
  assert.ok(run(title).errors.some((e) => e.includes('rubric:alpha:D1') && /title|case id/.test(e)));
  const id = fixture(mapping([covered('rubric:alpha:D1', [kase({ evidence: { line: 2, text: '"case_id": "T1"' } })])]));
  assert.ok(run(id).errors.some((e) => e.includes('rubric:alpha:D1') && /title|case id/.test(e)));
});

test('M3 a must-fail case whose evidence states a failing outcome passes the guard', () => {
  assert.deepStrictEqual(run(fixture(mapping([covered('rubric:alpha:D1', [kase()])]))).errors, []);
});

test('L3 a case file outside the check own skill corpus fails unless marked shared', () => {
  const other = kase({ file: 'skills/beta/corpus/T1.md' });
  const extra = { 'skills/beta/corpus/T1.md': '# B\n"case_id": "T1",\n"planted_defect": "an AC is missing",\n' };
  const bad = fixture(mapping([covered('rubric:alpha:D1', [other])]), undefined, extra);
  assert.ok(run(bad).errors.some((e) => e.includes('rubric:alpha:D1') && /own skill/.test(e)));
  const ok = fixture(mapping([covered('rubric:alpha:D1', [Object.assign({ shared: true }, other)])]), undefined, extra);
  assert.deepStrictEqual(run(ok).errors, []);
});

test('L2 the script says covered is not a model run, and that the check list is incomplete', () => {
  const root = fixture(mapping([covered('rubric:alpha:D1', [kase()])]));
  fs.writeFileSync(path.join(root, 'governance/check-list.json'), JSON.stringify({ auditedSkills: [], entries: [{ id: 'rubric:alpha:D1', kind: 'model-judged' }] }));
  fs.writeFileSync(path.join(root, 'skills/alpha/SKILL.md'), '# s\n');
  const out = spawnSync(process.execPath, [SCRIPT, '--root', root], { encoding: 'utf8' }).stdout;
  assert.ok(/not run against a model/.test(out) && /gac-s8/.test(out), out);
  assert.ok(/check list is NOT complete/.test(out) && /1 of 1/.test(out), out);
});

test('review findings: the real entries follow one rule (planted defect or stated failing outcome in the case file)', () => {
  const byId = {};
  run(repoRoot).entries.forEach((e) => { byId[e.check] = e; });
  ['rubric:test-plan:D1', 'rubric:definition:D4', 'rubric:review:D4'].forEach((id) => assert.strictEqual(byId[id].status, 'uncovered', id));
  ['rubric:definition-of-done:D1', 'rubric:definition-of-done:D2', 'rubric:definition-of-done:D3', 'rubric:definition-of-done:D5',
    'rubric:definition-of-ready:G1', 'rubric:definition-of-ready:G2', 'warning:definition-of-ready:W3', 'rubric:review:D2', 'rubric:definition:D1'].forEach((id) => assert.strictEqual(byId[id].status, 'covered', id));
  Object.keys(byId).forEach((id) => byId[id].cases.forEach((c) => {
    assert.ok(!(c.role === 'must-fail' && /T5-clean-baseline|T6-false-positive|T4-no-regulated|T4-genuinely|T1-payment-email-clean/.test(c.file) && !/H-|W\d|expected_warnings/.test(c.evidence.text)), id + ' ' + c.id + ' clean input labelled must-fail');
  }));
});

// ── Task 3: stale corpus paths ───────────────────────────────────────────────

test('the stale corpus path is reported with the real folder, and no rubric is written', () => {
  const root = fixture(mapping([uncovered('rubric:alpha:D1')]));
  const file = path.join(root, 'skills/alpha/EVAL.md');
  const before = fs.readFileSync(file);
  const r = run(root);
  assert.deepStrictEqual(r.stale, [{ skill: 'alpha', stated: '.github/skills/alpha/corpus/', real: 'skills/alpha/corpus/', realExists: true }]);
  assert.ok(before.equals(fs.readFileSync(file)));
  const out = spawnSync(process.execPath, [SCRIPT, '--root', root], { encoding: 'utf8' });
  assert.ok(out.stdout.includes('.github/skills/alpha/corpus/') && out.stdout.includes('skills/alpha/corpus/'));
});

// ── Task 4: the real repository ──────────────────────────────────────────────

const evalFiles = () => fs.readdirSync(path.join(repoRoot, 'skills'))
  .map((d) => path.join(repoRoot, 'skills', d, 'EVAL.md')).filter((f) => fs.existsSync(f));
const hashAll = () => evalFiles().map((f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')).join();

test('integration: the real mapping passes and every cited file and line exists', () => {
  const r = run(repoRoot);
  assert.deepStrictEqual(r.errors, []);
});

test('integration: every model-judged entry in the real check list is accounted for, neither is zero', () => {
  const list = JSON.parse(fs.readFileSync(path.join(repoRoot, 'governance/check-list.json'), 'utf8'));
  const ids = list.entries.filter((e) => e.kind === 'model-judged').map((e) => e.id);
  const r = run(repoRoot);
  assert.strictEqual(r.counts.neither, 0);
  assert.strictEqual(r.counts.total, ids.length);
  assert.strictEqual(r.counts.covered + r.counts.uncovered, ids.length);
  ids.forEach((id) => assert.ok(r.entries.some((e) => e.check === id), 'missing ' + id));
});

test('integration: every covered entry has a must-fail case naming its own check; every uncovered entry has a reason', () => {
  run(repoRoot).entries.forEach((e) => {
    if (e.status === 'covered') assert.ok(e.cases.some((c) => c.role === 'must-fail' && c.check === e.check), e.check);
    else assert.ok(e.reason && e.reason.length > 10, e.check);
  });
});

test('integration: the stale corpus path of every rubric is reported', () => {
  const r = run(repoRoot);
  assert.strictEqual(r.stale.length, evalFiles().length);
  r.stale.forEach((s) => {
    assert.ok(s.stated.startsWith('.github/skills/'));
    assert.strictEqual(s.real, 'skills/' + s.skill + '/corpus/');
    assert.ok(s.realExists, s.skill);
  });
});

test('integration: running the script writes no rubric file, finishes under 30 seconds, needs no environment', () => {
  const before = hashAll();
  const started = Date.now();
  const out = spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8', env: {} });
  assert.strictEqual(out.status, 0, out.stdout + out.stderr);
  assert.ok(Date.now() - started < 30000);
  assert.strictEqual(hashAll(), before);
  assert.ok(/neither 0/.test(out.stdout));
});

test('integration: the module and script load no network module', () => {
  ['src/enforcement/eval-coverage.js', 'scripts/check-eval-coverage.js'].forEach((f) => {
    const src = fs.readFileSync(path.join(repoRoot, f), 'utf8');
    assert.ok(!/require\(['"](https?|net|dns|tls|http2)['"]\)|fetch\(/.test(src), f);
  });
});

console.log('[gac-s7] Results: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
