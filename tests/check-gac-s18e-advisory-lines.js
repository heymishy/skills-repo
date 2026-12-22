'use strict';
// check-gac-s18e-advisory-lines.js
// gac-s18e: an organisation's added checks are printed as advisory lines by the command line (validate and gate-advance) and by
// the continuous integration report. They never change an exit code, the state written or a platform line. Tests T1 to T56, N1
// and H1 to H6 of artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18e-test-plan.md. Plain Node, no framework.
// Run: node tests/check-gac-s18e-advisory-lines.js
//
// Child process cases run bin/skills from ONE temporary install (a copy of bin, src/enforcement, src/sync and governance plus a
// small repository tree built here), never the working tree. H5 of the plan (the neighbouring test files still pass) is a manual
// run listed in the build report; it is not nested here, to keep this file short.

process.env.NODE_ENV = 'test';
delete process.env.INTERNAL_SYNC_URL;
delete process.env.INTERNAL_SYNC_SECRET;
delete process.env.GITHUB_BASE_REF;

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const https = require('https');
const net = require('net');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');

let networkCalls = 0;
['request', 'get'].forEach((fn) => { http[fn] = () => { networkCalls += 1; throw new Error('network call blocked'); }; https[fn] = http[fn]; });
net.connect = () => { networkCalls += 1; throw new Error('network call blocked'); };

const addedChecks = require(path.join(ROOT, 'src/enforcement/added-checks.js'));
const wc = require(path.join(ROOT, 'src/enforcement/working-copy-rules.js'));
const gp = require(path.join(ROOT, 'src/enforcement/governance-package.js'));
const web = require(path.join(ROOT, 'src/web-ui/modules/gate-check-results.js'));
const ADVICE = path.join(ROOT, 'src/enforcement/added-check-advice.js');
const advice = () => require(ADVICE); // loaded lazily so a missing module fails each test, not the whole file

const tmpDirs = [];
function mkTmp(prefix) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s18e-' + prefix + '-'));
  tmpDirs.push(d);
  return d;
}
process.on('exit', () => { tmpDirs.forEach((d) => { try { fs.rmSync(d, { recursive: true, force: true }); } catch (_) { /* ignore */ } }); });
function put(root, rel, content) {
  const abs = path.join(root, ...rel.split('/'));
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content);
}

// ── Fixtures ─────────────────────────────────────────────────────────────────
const gwt = (n) => '**AC' + n + ':** Given a, When b, Then c.';
function story(title, acLines) {
  return ['# ' + title, '## Benefit Linkage', 'Metric 1 moves.', '## Architecture Constraints', 'ADR-013 applies.', '## Dependencies', '**Upstream:** none',
    '## Acceptance Criteria'].concat(acLines, ['## Out of Scope', 'Switching checks to blocking.', '## Complexity Rating', '**Rating:** 2', '**Scope stability:** Stable', '']).join('\n');
}
const STORY_A = story('Story A', [gwt(1), gwt(2), gwt(3)]);
const STORY_B = story('Story B', [gwt(1), '**AC2:** The list is shown.', gwt(3), gwt(4)]);
const dorFor = (id) => ['# DoR', '**schemaDepends:** []', '**Story reference:** artefacts/f1/stories/' + id + '.md',
  '**Test plan reference:** artefacts/f1/test-plans/' + id + '-test-plan.md', '**Review artefact:** artefacts/f1/review/' + id + '-review-1.md', ''].join('\n');
const DISCOVERY = ['## Problem Statement', '', 'Real problem text.', '', '## Who It Affects', '', 'Operators.', '', '## Why Now', '', 'Because reasons.', '',
  '## MVP Scope', '', 'Bounded list.', '', '## Out of Scope', '', 'Item A.', '', '## Approved By', '', 'Hamish King - Founder - 2026-07-29', ''].join('\n');
const BENEFIT = ['## Tier 1: Product Metrics', '', '### Metric 1: Example', '', '| Field | Value |', '|-------|-------|', '| **What we measure** | Time |',
  '| **Baseline** | 10 minutes |', '| **Target** | Under 5 minutes |', '| **Measurement method** | Weekly export |', ''].join('\n');

const RULES = (entries) => JSON.stringify({ schemaVersion: 2, addedChecks: entries });
const E_SEC = { name: 'security-section', stage: 'definition', type: 'heading-present', text: 'Security', mode: 'warn', message: 'Add a Security section' };
const E_TODO = { name: 'no-todo', stage: 'definition-of-ready', type: 'text-absent', text: 'TODO', mode: 'block' };
const E_OWNER = { name: 'owner-set', stage: 'test-plan', type: 'field-filled', text: 'Owner', mode: 'warn' };
const E_DISC = { name: 'disc-ok', stage: 'discovery', type: 'text-present', text: 'Real problem', mode: 'warn' };
const E_BM = { name: 'bm-ok', stage: 'benefit-metric', type: 'text-present', text: 'Weekly export', mode: 'warn' };
const FULL = RULES([E_SEC, E_TODO, E_OWNER, E_DISC, E_BM]);

function buildRoot(root) {
  const mk = (id, extra) => Object.assign({ id, reviewStatus: 'passed', testPlan: { status: 'written' } }, extra || {});
  put(root, '.github/pipeline-state.json', JSON.stringify({ schemaVersion: '1', features: [{ slug: 'f1', stories: [mk('story-a'), mk('story-b')] }] }, null, 2));
  put(root, 'artefacts/f1/stories/story-a.md', STORY_A);
  put(root, 'artefacts/f1/stories/story-sec.md', STORY_A + '\n## Security\nCovered.\n');
  put(root, 'artefacts/f1/stories/story-b.md', STORY_B);
  put(root, 'artefacts/f1/dor/story-b-dor.md', dorFor('story-b'));
  put(root, 'artefacts/f1/dor/todo-dor.md', dorFor('story-b') + 'TODO fix\n');
  put(root, 'artefacts/f1/dor/hostile-dor.md', dorFor('story-b') + 'TODO\n');
  put(root, 'artefacts/f1/dor/bom-dor.md', '﻿' + dorFor('story-b'));
  put(root, 'artefacts/f1/dor/empty-dor.md', '# nothing\n**Story reference:** artefacts/f1/stories/nope.md\n');
  put(root, 'artefacts/f1/dor/big-dor.md', 'a'.repeat(1048577));
  put(root, 'artefacts/f1/test-plans/story-b-test-plan.md', '# Test plan\n**Story reference:** artefacts/f1/stories/story-b.md\n## AC Coverage\nAC1 AC2 AC3 AC4\n');
  put(root, 'artefacts/f1/review/story-b-review-1.md', 'No findings.\n');
  put(root, 'artefacts/f1/discovery.md', DISCOVERY);
  put(root, 'artefacts/f1/benefit-metric.md', BENEFIT);
  put(root, 'artefacts/f1/dod.md', '## AC Coverage\n');
  put(root, 'artefacts/f1/tp-a.md', '**Story reference:** artefacts/f1/stories/story-a.md\n## AC Coverage\nAC1 - T1\nAC2 - T2\nAC3 - T3\n');
}

let installDir = null;
let pristineState = null;
function install() {
  if (installDir) return installDir;
  installDir = mkTmp('install');
  ['bin', 'src/enforcement', 'src/sync', 'governance'].forEach((rel) => fs.cpSync(path.join(ROOT, rel), path.join(installDir, rel), { recursive: true }));
  put(installDir, 'src/web-ui/adapters/sync-log.js', read('src/web-ui/adapters/sync-log.js'));
  put(installDir, 'package.json', read('package.json'));
  buildRoot(installDir);
  pristineState = fs.readFileSync(path.join(installDir, '.github', 'pipeline-state.json'));
  fs.rmSync(path.join(installDir, 'governance', 'tenant-rules.json'), { force: true });
  return installDir;
}
const RULE_PATH = () => path.join(install(), 'governance', 'tenant-rules.json');
function setRule(text) {
  fs.rmSync(RULE_PATH(), { recursive: true, force: true });
  if (text === 'dir') fs.mkdirSync(RULE_PATH(), { recursive: true });
  else if (text !== null) fs.writeFileSync(RULE_PATH(), text);
}
// the state file records a time of writing; every other byte must be equal (the plan's W5 (c): the platform's own clock)
const stripClock = (buf) => JSON.stringify(JSON.parse(buf.toString('utf8')), (k, v) => (/At$/.test(k) || k === 'updatedAt' || k === 'lastUpdated' || k === 'gateChecks' ? undefined : v)); // gac-s17a: the record of a pass holds the rule file hash, which differs with and without a file
const stateFile = () => path.join(install(), '.github', 'pipeline-state.json');
const resetState = () => fs.writeFileSync(stateFile(), pristineState);
function skills(args, extraEnv) {
  const dir = install();
  const env = Object.assign({}, process.env, { NODE_ENV: 'test', NODE_PATH: process.env.NODE_PATH || path.join(ROOT, 'node_modules') }, extraEnv || {});
  delete env.INTERNAL_SYNC_URL;
  delete env.GITHUB_BASE_REF;
  Object.keys(extraEnv || {}).forEach((k) => { if (extraEnv[k] === undefined) delete env[k]; else env[k] = extraEnv[k]; });
  const r = spawnSync(process.execPath, [path.join(dir, 'bin', 'skills')].concat(args), { cwd: os.tmpdir(), encoding: 'utf8', env });
  return { code: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}
const advLines = (text) => String(text).split('\n').filter((l) => l.indexOf('ADVISORY org-check') === 0);
const nonAdv = (text) => String(text).split('\n').filter((l) => l.indexOf('ADVISORY org-check') !== 0).join('\n');
const V_DEF = (a) => ['validate', a || 'artefacts/f1/stories/story-a.md', 'definition-complete'];
const V_DOR = (a) => ['validate', a || 'artefacts/f1/dor/story-b-dor.md', 'definition-of-ready'];

// A run with and without the rules file; the platform output must be the same string for string.
function withAndWithout(args, rules) {
  setRule(null);
  const without = skills(args);
  setRule(rules);
  const withFile = skills(args);
  setRule(null);
  return { without, withFile };
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ── AC1 ──────────────────────────────────────────────────────────────────────
test('T1 the stage mapping', () => {
  const s = advice().stageForGate;
  assert.strictEqual(s('discovery-approved'), 'discovery');
  assert.strictEqual(s('benefit-metric-active'), 'benefit-metric');
  assert.strictEqual(s('definition-complete'), 'definition');
  assert.strictEqual(s('test-plan-complete'), 'test-plan');
  assert.strictEqual(s('definition-of-ready'), 'definition-of-ready');
  assert.strictEqual(s('dor-signed-off'), 'definition-of-ready');
  ['branch-complete', 'definition-of-done', 'nonsense', undefined].forEach((g) => assert.strictEqual(s(g), null));
});
test('T2 the mapping equals the web STAGE_GATES (read live)', () => {
  const s = advice().stageForGate;
  Object.keys(web.STAGE_GATES).forEach((stage) => assert.strictEqual(s(web.STAGE_GATES[stage]), stage));
  assert.strictEqual(Object.keys(web.STAGE_GATES).length, 5);
});
test('T3 a passing definition check prints a pass line after the platform lines', () => {
  setRule(FULL);
  const r = skills(V_DEF('artefacts/f1/stories/story-sec.md'));
  setRule(null);
  assert.deepStrictEqual(advLines(r.stderr), ['ADVISORY org-check:security-section: pass']);
});
test('T4 a failing check prints the entry message; T5 no message prints the judge text', () => {
  setRule(FULL);
  const r = skills(V_DEF());
  const d = skills(V_DOR('artefacts/f1/dor/todo-dor.md'));
  setRule(null);
  assert.deepStrictEqual(advLines(r.stderr), ['ADVISORY org-check:security-section: fail: Add a Security section']);
  assert.ok(advLines(d.stderr).indexOf('ADVISORY org-check:no-todo: fail: Text must not appear: TODO (blocks on the web only)') !== -1, d.stderr);
});
test('T6 two entries at one stage print in the file order', () => {
  setRule(RULES([E_SEC, Object.assign({}, E_SEC, { name: 'aaa-second', text: 'Nothing here', message: 'second' })]));
  const r = skills(V_DEF());
  setRule(null);
  assert.deepStrictEqual(advLines(r.stderr), ['ADVISORY org-check:security-section: fail: Add a Security section', 'ADVISORY org-check:aaa-second: fail: second']);
});
test('T7 platform lines are identical with and without the file; T8 exit codes equal (pass and fail)', () => {
  [V_DEF(), V_DOR(), V_DOR('artefacts/f1/dor/empty-dor.md')].forEach((args) => {
    const { without, withFile } = withAndWithout(args, FULL);
    assert.strictEqual(withFile.code, without.code);
    assert.strictEqual(withFile.stdout, without.stdout);
    // the thresholds-judged lines of gac-s10c1b differ by design; compare everything except those and the advisory lines
    const strip = (t) => nonAdv(t).split('\n').filter((l) => !/^Organisation rules judged:|^No rule file in this working copy|^Advisory: the command line/.test(l)).join('\n');
    assert.strictEqual(strip(withFile.stderr), strip(without.stderr));
  });
  const ok = withAndWithout(V_DEF(), FULL);
  const bad = withAndWithout(V_DOR('artefacts/f1/dor/empty-dor.md'), FULL);
  assert.strictEqual(ok.without.code, 0);
  assert.notStrictEqual(bad.without.code, 0);
});
test('T9 dor-signed-off and definition-of-ready print the same lines', () => {
  setRule(FULL);
  const a = skills(['validate', 'artefacts/f1/dor/todo-dor.md', 'dor-signed-off']);
  const b = skills(V_DOR('artefacts/f1/dor/todo-dor.md'));
  setRule(null);
  assert.ok(advLines(a.stderr).length >= 1);
  assert.deepStrictEqual(advLines(a.stderr), advLines(b.stderr));
});
test('T10 an entry for another stage prints nothing', () => {
  setRule(RULES([E_OWNER]));
  const r = skills(V_DEF());
  setRule(null);
  assert.deepStrictEqual(advLines(r.stderr), []);
});
test('T11 the lines come after every platform line', () => {
  setRule(FULL);
  const r = skills(V_DOR('artefacts/f1/dor/todo-dor.md'));
  setRule(null);
  const lines = r.stderr.split('\n').filter((l) => l !== '');
  const firstAdv = lines.findIndex((l) => l.indexOf('ADVISORY org-check') === 0);
  assert.ok(firstAdv >= 0);
  lines.forEach((l, i) => { if (l.indexOf('ADVISORY org-check') !== 0) assert.ok(i < firstAdv, 'platform line after advisory: ' + l); });
});
test('T12 discovery and benefit-metric gates print their stage lines', () => {
  setRule(FULL);
  const d = skills(['validate', 'artefacts/f1/discovery.md', 'discovery-approved']);
  const b = skills(['validate', 'artefacts/f1/benefit-metric.md', 'benefit-metric-active']);
  const t = skills(['validate', 'artefacts/f1/tp-a.md', 'test-plan-complete']);
  setRule(null);
  assert.deepStrictEqual(advLines(d.stderr), ['ADVISORY org-check:disc-ok: pass']);
  assert.deepStrictEqual(advLines(b.stderr), ['ADVISORY org-check:bm-ok: pass']);
  assert.deepStrictEqual(advLines(t.stderr), ['ADVISORY org-check:owner-set: fail: Field not filled in: Owner']);
});

// ── AC2 ──────────────────────────────────────────────────────────────────────
const GA = ['gate-advance', 'f1', 'story-b', 'definition-of-ready', 'artefacts/f1/dor/todo-dor.md', 'dorStatus=signed-off'];
test('T13 a failing block check says it blocks on the web only; T18 a failing warn check does not', () => {
  setRule(FULL);
  const r = skills(V_DOR('artefacts/f1/dor/todo-dor.md'));
  const w = skills(V_DEF());
  setRule(null);
  assert.ok(advLines(r.stderr).indexOf('ADVISORY org-check:no-todo: fail: Text must not appear: TODO (blocks on the web only)') !== -1);
  assert.ok(advLines(w.stderr).every((l) => l.indexOf('blocks on the web') === -1));
});
test('T14 the validate exit code equals the run without the file', () => {
  const { without, withFile } = withAndWithout(V_DOR('artefacts/f1/dor/todo-dor.md'), FULL);
  assert.strictEqual(withFile.code, without.code);
});
test('T15 gate-advance with a failing block check is not refused; T16 the state written is the same bytes; T19 lines come last', () => {
  resetState();
  setRule(null);
  const without = skills(GA);
  const stateWithout = fs.readFileSync(stateFile());
  resetState();
  setRule(FULL);
  const withFile = skills(GA);
  const stateWith = fs.readFileSync(stateFile());
  setRule(null);
  resetState();
  assert.strictEqual(without.code, 0, without.stderr);
  assert.strictEqual(withFile.code, 0, withFile.stderr);
  assert.strictEqual(stripClock(stateWith), stripClock(stateWithout), 'state differs');
  assert.notStrictEqual(Buffer.compare(stateWith, pristineState), 0, 'the advance wrote nothing');
  assert.ok(advLines(withFile.stderr).some((l) => /no-todo: fail/.test(l)));
  assert.strictEqual(strip3(nonAdv(withFile.stderr)), strip3(nonAdv(without.stderr)));
});
test('T17 a gate-advance the platform refuses keeps its code and prints the lines after its text', () => {
  const args = ['gate-advance', 'f1', 'story-b', 'definition-of-ready', 'artefacts/f1/dor/empty-dor.md', 'dorStatus=signed-off'];
  resetState();
  setRule(null);
  const without = skills(args);
  resetState();
  setRule(RULES([Object.assign({}, E_TODO, { text: 'nothing', type: 'text-present' })]));
  const withFile = skills(args);
  setRule(null);
  resetState();
  assert.notStrictEqual(without.code, 0);
  assert.strictEqual(withFile.code, without.code);
  const lines = withFile.stderr.split('\n').filter((l) => l !== '');
  assert.ok(/^ADVISORY org-check:no-todo: pass$/.test(lines[lines.length - 1]), withFile.stderr);
});

// ── AC3 ──────────────────────────────────────────────────────────────────────
function sameAsWithout(args, rules) {
  const { without, withFile } = withAndWithout(args, rules);
  assert.strictEqual(withFile.code, without.code);
  assert.deepStrictEqual(advLines(withFile.stderr), []);
  return { without, withFile };
}
const strip3 = (t) => String(t).split('\n').filter((l) => !/^Organisation rules judged:|^No rule file in this working copy|^Advisory: the command line/.test(l)).join('\n');
test('T20 to T24 no file, version 1, empty list, ciChecks only, other stages: nothing added', () => {
  setRule(null);
  assert.deepStrictEqual(advLines(skills(V_DEF()).stderr), []);
  [JSON.stringify({ schemaVersion: 1 }), RULES([]), JSON.stringify({ schemaVersion: 2, ciChecks: [] }), RULES([E_OWNER])].forEach((rules) => {
    const r = sameAsWithout(V_DEF(), rules);
    assert.strictEqual(strip3(r.withFile.stderr), strip3(r.without.stderr));
  });
});
test('T25 and T26 branch-complete and definition-of-done print nothing', () => {
  sameAsWithout(['validate', 'artefacts/f1/dod.md', 'definition-of-done'], FULL);
  sameAsWithout(['validate', 'artefacts/f1/branch-record.json', 'branch-complete'], FULL);
});
test('T27 a malformed file keeps the existing refusal (exit 8) with no advisory line', () => {
  setRule('{ not json');
  const r = skills(V_DEF());
  setRule(null);
  assert.strictEqual(r.code, 8);
  assert.deepStrictEqual(advLines(r.stderr), []);
});
test('T28 an unreadable file (a folder) keeps the existing refusal', () => {
  setRule('dir');
  const r = skills(V_DEF());
  setRule(null);
  assert.strictEqual(r.code, 8);
  assert.deepStrictEqual(advLines(r.stderr), []);
});
test('T29 a version 2 file whose only entry is rejected prints no line', () => {
  const r = sameAsWithout(V_DEF(), RULES([{ name: 'Bad Name', stage: 'definition', type: 'heading-present', text: 'X' }]));
  assert.strictEqual(strip3(r.withFile.stderr), strip3(r.without.stderr));
});
test('T30 an unsupported gate keeps the usage failure and prints no advisory line', () => {
  const r = sameAsWithout(['validate', 'artefacts/f1/stories/story-a.md', 'no-such-gate'], FULL);
  assert.notStrictEqual(r.withFile.code, 0);
});
test('T31 the gac-s10c1b lines are still present at the threshold gates', () => {
  setRule(FULL);
  const r = skills(V_DEF());
  setRule(null);
  assert.ok(/Organisation rules judged: working copy governance\/tenant-rules\.json hash [0-9a-f]{64}\./.test(r.stderr));
  assert.ok(r.stderr.indexOf('Advisory: the command line judges your working copy file') !== -1);
});

// ── AC4: the CI report ───────────────────────────────────────────────────────
const P = 'ADVISORY (organisation rules): ';
function report(slug, readBase, env) {
  const old = process.env.GITHUB_BASE_REF;
  if (env && env.base) process.env.GITHUB_BASE_REF = env.base; else delete process.env.GITHUB_BASE_REF;
  try { return gp.reportOrganisationRules(slug, install(), readBase || (() => { throw new Error('base reader must not be called'); })); } finally {
    if (old === undefined) delete process.env.GITHUB_BASE_REF; else process.env.GITHUB_BASE_REF = old;
  }
}
const orgLines = (r) => r.stderr.split('\n').filter((l) => l.indexOf(P + 'org-check:') === 0);
const baseBytes = (text) => () => ({ outcome: 'bytes', bytes: Buffer.from(text) });
// story-b's DoR file is the one the report finds (findDorArtefact); swap its content to make it pass or fail.
function withDor(content, fn) {
  const file = path.join(install(), 'artefacts', 'f1', 'dor', 'story-b-dor.md');
  const old = fs.readFileSync(file);
  fs.writeFileSync(file, content);
  try { return fn(); } finally { fs.writeFileSync(file, old); }
}
test('T32 a failing artefact adds a fail line after the report lines, which are unchanged; T33 a passing one adds a pass line', () => {
  setRule(null);
  withDor(dorFor('story-b') + 'TODO\n', () => {
    const plain = report('story-b', baseBytes(JSON.stringify({ schemaVersion: 1 })), { base: 'main' });
    const added = report('story-b', baseBytes(RULES([E_TODO])), { base: 'main' });
    assert.deepStrictEqual(orgLines(added), [P + 'org-check:no-todo: fail: Text must not appear: TODO (blocks on the web only)']);
    const lines = added.stderr.split('\n');
    assert.ok(lines[lines.length - 1].indexOf('org-check:no-todo') !== -1);
    assert.ok(plain.stderr.split('\n').length < lines.length);
  });
  const pass = report('story-b', baseBytes(RULES([E_TODO])), { base: 'main' });
  assert.deepStrictEqual(orgLines(pass), [P + 'org-check:no-todo: pass']);
});
test('T34 the base file is judged, not the head file, when they differ', () => {
  setRule(RULES([Object.assign({}, E_TODO, { name: 'head-entry' })]));
  const r = report('story-b', baseBytes(RULES([Object.assign({}, E_TODO, { name: 'base-entry' })])), { base: 'main' });
  setRule(null);
  assert.deepStrictEqual(orgLines(r), [P + 'org-check:base-entry: pass']);
});
test('T35 a valid base with no entry for the stage adds no line', () => {
  const r = report('story-b', baseBytes(RULES([E_SEC])), { base: 'main' });
  assert.deepStrictEqual(orgLines(r), []);
});
test('T36 a base with no valid rules is repaired by a valid head file: its entries are judged', () => {
  setRule(RULES([E_TODO]));
  const r = report('story-b', baseBytes('{ not json'), { base: 'main' });
  setRule(null);
  assert.deepStrictEqual(orgLines(r), [P + 'org-check:no-todo: pass']);
});
test('T37 an absent base adds no lines (the head file is not applied)', () => {
  setRule(RULES([E_TODO]));
  const r = report('story-b', () => ({ outcome: 'absent' }), { base: 'main' });
  setRule(null);
  assert.deepStrictEqual(orgLines(r), []);
});
test('T38 a local run judges the checked out file and the lines end with the local suffix', () => {
  setRule(RULES([E_TODO]));
  const r = report('story-b', null, {});
  setRule(null);
  assert.deepStrictEqual(orgLines(r), [P + 'org-check:no-todo: pass (local run)']);
});
test('T39 validate --story --ci exits exactly as checkHGates does, with and without the lines', () => {
  [['story-b', 0], ['no-such-story', 1]].forEach(([slug]) => {
    const { without, withFile } = withAndWithout(['validate', '--story', slug, '--ci'], RULES([E_TODO]));
    assert.strictEqual(withFile.code, without.code);
    assert.strictEqual(withFile.stdout, without.stdout);
  });
  setRule(RULES([E_TODO]));
  const r = skills(['validate', '--story', 'story-b', '--ci']);
  setRule(null);
  assert.ok(r.stderr.indexOf(P + 'org-check:no-todo: pass (local run)') !== -1, r.stderr);
});
test('T40 no definition of ready file found: the existing single line, no added lines', () => {
  setRule(RULES([E_TODO]));
  const r = report('no-such-story', null, {});
  setRule(null);
  assert.strictEqual(r.stderr, P + 'no definition-of-ready file was found for no-such-story; nothing was judged');
});

// ── AC5 ──────────────────────────────────────────────────────────────────────
test('T41 an artefact over 1 MB prints not judged and never fail; T45 the exit code is the platform own', () => {
  const { without, withFile } = withAndWithout(V_DOR('artefacts/f1/dor/big-dor.md'), RULES([E_TODO]));
  assert.deepStrictEqual(advLines(withFile.stderr), ['ADVISORY org-check:no-todo: not judged: the artefact is over 1 MB.']);
  assert.strictEqual(withFile.code, without.code);
});
test('T42 an artefact that does not exist is not judged', () => {
  setRule(RULES([E_TODO]));
  const r = skills(V_DOR('artefacts/f1/dor/missing-dor.md'));
  setRule(null);
  assert.deepStrictEqual(advLines(r.stderr), ['ADVISORY org-check:no-todo: not judged: the artefact could not be read']);
});
test('T43 a path outside the repository is not judged and the validator refusal is unchanged', () => {
  const { without, withFile } = withAndWithout(V_DOR('../x-outside.md'), RULES([E_TODO]));
  assert.deepStrictEqual(advLines(withFile.stderr), ['ADVISORY org-check:no-todo: not judged: the path is outside the repository']);
  assert.strictEqual(withFile.code, without.code);
  const refusal = without.stderr.split('\n').filter((l) => /outside/.test(l));
  assert.ok(refusal.length >= 1 && withFile.stderr.indexOf(refusal[0]) !== -1);
});
test('T44 an unknown check type (a double that bypasses the reader) is not judged', () => {
  const lines = advice().adviceLines({ entries: [{ name: 'odd-one', stage: 'definition', type: 'mystery', text: 'x', mode: 'warn', message: null }], stage: 'definition', artefactText: 'abc' });
  assert.deepStrictEqual(lines, ['ADVISORY org-check:odd-one: not judged: unknown check type.']);
});
test('T46 a leading byte order mark is not read as a failure', () => {
  setRule(RULES([Object.assign({}, E_TODO, { type: 'heading-present', text: 'DoR', name: 'dor-heading' })]));
  const r = skills(V_DOR('artefacts/f1/dor/bom-dor.md'));
  setRule(null);
  assert.deepStrictEqual(advLines(r.stderr), ['ADVISORY org-check:dor-heading: pass']);
});

// ── AC6 ──────────────────────────────────────────────────────────────────────
const one = (entry, text) => advice().adviceLines({ entries: [Object.assign({ name: 'chk', stage: 'definition', type: 'text-present', text: 'zzz', mode: 'warn' }, entry)], stage: 'definition', artefactText: text || 'abc' });
test('T47 and T51 control characters, escape and U+2028 are shown as escapes on one line', () => {
  const lines = one({ message: 'a\nb\rc\u001b[31md\u2028e' });
  assert.strictEqual(lines.length, 1);
  assert.strictEqual(lines[0], 'ADVISORY org-check:chk: fail: a\\u000ab\\u000dc\\u001b[31md\\u2028e');
  assert.ok(!/[\u0000-\u001f\u2028\u2029]/.test(lines[0]));
});
test('T48 a long message is cut so the whole line is at most 300 characters, and keeps the block wording', () => {
  const lines = one({ message: 'm'.repeat(400), mode: 'block' });
  assert.ok(lines[0].length <= 300, String(lines[0].length));
  assert.ok(lines[0].endsWith(' (blocks on the web only)'));
  const plain = one({ message: 'm'.repeat(400) });
  assert.strictEqual(plain[0].length, 300);
});
test('T49 markup in a message is printed as it is', () => {
  assert.strictEqual(one({ message: '</b><script>' })[0], 'ADVISORY org-check:chk: fail: </b><script>');
});
test('T50 a name with a bad character is still one line (the judge refuses it as a fault)', () => {
  const lines = one({ name: 'bad\nname', message: 'x' });
  assert.strictEqual(lines.length, 1);
  assert.ok(!/\n/.test(lines[0]));
});

// ── AC7 ──────────────────────────────────────────────────────────────────────
const FAULT = 'ADVISORY org-check: the advisory lines could not be produced';
test('T52 the judge is called once for a stage of three entries and the artefact is read once', () => {
  setRule(RULES([E_TODO, Object.assign({}, E_TODO, { name: 'second-one' }), Object.assign({}, E_TODO, { name: 'third-one' })]));
  const realEval = addedChecks.evaluateAddedChecks;
  const realRead = fs.readFileSync;
  const target = path.join(install(), 'artefacts', 'f1', 'dor', 'story-b-dor.md');
  let judged = 0;
  let reads = 0;
  addedChecks.evaluateAddedChecks = function () { judged += 1; return realEval.apply(this, arguments); };
  fs.readFileSync = function (p) { if (path.resolve(String(p)) === target) reads += 1; return realRead.apply(this, arguments); };
  let lines;
  try { lines = advice().adviceForCommand({ gateName: 'definition-of-ready', artefactPath: 'artefacts/f1/dor/story-b-dor.md', repoRoot: install() }); } finally {
    addedChecks.evaluateAddedChecks = realEval;
    fs.readFileSync = realRead;
    setRule(null);
  }
  assert.strictEqual(lines.length, 3);
  assert.strictEqual(judged, 1);
  assert.strictEqual(reads, 1);
});
test('T53 a judge that throws gives the one fixed line', () => {
  setRule(RULES([E_TODO]));
  const realEval = addedChecks.evaluateAddedChecks;
  addedChecks.evaluateAddedChecks = () => { throw new Error('boom'); };
  let lines;
  try { lines = advice().adviceForCommand({ gateName: 'definition-of-ready', artefactPath: 'artefacts/f1/dor/story-b-dor.md', repoRoot: install() }); } finally { addedChecks.evaluateAddedChecks = realEval; setRule(null); }
  assert.deepStrictEqual(lines, [FAULT]);
});
test('T54 an invalid name (TypeError from buildOrgCheckId) gives the one fixed line and no other', () => {
  const lines = advice().adviceLines({ entries: [{ name: 'ok-name', stage: 'definition', type: 'text-present', text: 'abc', mode: 'warn' }, { name: 'BAD', stage: 'definition', type: 'text-present', text: 'abc', mode: 'warn' }], stage: 'definition', artefactText: 'abc' });
  assert.deepStrictEqual(lines, [FAULT]);
});
test('T55 a fault in the CI added lines prints one line and leaves the report and its own lines alone', () => {
  setRule(RULES([E_TODO]));
  const realEval = addedChecks.evaluateAddedChecks;
  addedChecks.evaluateAddedChecks = () => { throw new Error('boom'); };
  let r;
  try { r = report('story-b', baseBytes(RULES([E_TODO])), { base: 'main' }); } finally { addedChecks.evaluateAddedChecks = realEval; setRule(null); }
  const faults = r.stderr.split('\n').filter((l) => l.indexOf('the advisory lines could not be produced') !== -1);
  assert.strictEqual(faults.length, 1);
  assert.ok(r.stderr.indexOf(P + 'judged base origin/main hash ') === 0);
});
test('T56 no advisory line goes to standard output', () => {
  setRule(FULL);
  const r = skills(V_DOR('artefacts/f1/dor/todo-dor.md'));
  setRule(null);
  assert.ok(r.stdout.indexOf('ADVISORY') === -1);
  assert.ok(advLines(r.stderr).length > 0);
});

// ── Non-functional and hygiene ───────────────────────────────────────────────
// ── Reviewer additions (R1 to R9): survivors of the independent mutation run ─────────────────────
test('R1 a fault that escapes the advice module is caught by bin/skills: one fixed line, same exit code', () => {
  setRule(RULES([E_SEC]));
  const without = (() => { const f = path.join(install(), 'src', 'enforcement', 'added-check-advice.js'); const keep = fs.readFileSync(f); fs.writeFileSync(f, 'throw new Error("gone");\n'); const r = skills(V_DEF()); fs.writeFileSync(f, keep); return r; })();
  const normal = skills(V_DEF());
  setRule(null);
  assert.strictEqual(without.code, normal.code);
  assert.deepStrictEqual(advLines(without.stderr), [FAULT]);
  assert.strictEqual(nonAdv(without.stderr), nonAdv(normal.stderr));
});
test('R2 delete and C1 control characters are escaped', () => {
  const lines = one({ message: 'a\u007fb\u0085c\u009fd' });
  assert.strictEqual(lines[0], 'ADVISORY org-check:chk: fail: a\\u007fb\\u0085c\\u009fd');
});
test('R3 an entry for another stage prints nothing even when the artefact could not be read', () => {
  assert.deepStrictEqual(advice().adviceLines({ entries: [E_OWNER], stage: 'definition', artefactProblem: 'the artefact could not be read' }), []);
});
test('R4 names inherited from Object.prototype have no stage', () => {
  ['constructor', 'toString', '__proto__', 'hasOwnProperty'].forEach((g) => assert.strictEqual(advice().stageForGate(g), null, g));
});
test('R5 a path into a sibling directory whose name starts with the root name is outside the repository', () => {
  setRule(RULES([E_TODO]));
  const sibling = install() + '-sibling';
  fs.mkdirSync(sibling, { recursive: true });
  tmpDirs.push(sibling);
  fs.writeFileSync(path.join(sibling, 'x.md'), 'TODO\n');
  const lines = advice().adviceForCommand({ gateName: 'definition-of-ready', artefactPath: '../' + path.basename(sibling) + '/x.md', repoRoot: install() });
  setRule(null);
  assert.deepStrictEqual(lines, ['ADVISORY org-check:no-todo: not judged: the path is outside the repository']);
});
test('R6 a fault while reading the entries gives the one fixed line', () => {
  const real = wc.loadWorkingCopyAddedChecks;
  wc.loadWorkingCopyAddedChecks = () => { throw new Error('boom'); };
  let lines;
  try { lines = advice().adviceForCommand({ gateName: 'definition-of-ready', artefactPath: 'artefacts/f1/dor/story-b-dor.md', repoRoot: install() }); } finally { wc.loadWorkingCopyAddedChecks = real; }
  assert.deepStrictEqual(lines, [FAULT]);
});
test('R7 the fixed fault line keeps the prefix and suffix it is given', () => {
  const lines = advice().adviceLines({ entries: [{ name: 'BAD', stage: 'definition', type: 'text-present', text: 'a', mode: 'warn' }], stage: 'definition', artefactText: 'a', prefix: P, suffix: ' (local run)' });
  assert.deepStrictEqual(lines, [P + 'org-check: the advisory lines could not be produced (local run)']);
});
test('R8 a fault while the report reads the entries gives one fixed line with the report prefix and local suffix', () => {
  setRule(RULES([E_TODO]));
  const real = wc.loadWorkingCopyAddedChecks;
  wc.loadWorkingCopyAddedChecks = () => { throw new Error('boom'); };
  let r;
  try { r = report('story-b', null, {}); } finally { wc.loadWorkingCopyAddedChecks = real; setRule(null); }
  const faults = r.stderr.split('\n').filter((l) => l.indexOf('the advisory lines could not be produced') !== -1);
  assert.deepStrictEqual(faults, [P + 'org-check: the advisory lines could not be produced (local run)']);
});
test('R9 the report reads the artefact once for the lines and reports an unreadable one as not judged', () => {
  setRule(RULES([E_TODO]));
  const realRead = fs.readFileSync;
  let seen = 0;
  fs.readFileSync = function (p) {
    if (/story-b-dor\.md$/.test(String(p)) && /withAdded/.test(new Error().stack)) { seen += 1; throw new Error('EACCES'); }
    return realRead.apply(this, arguments);
  };
  let r;
  try { r = report('story-b', null, {}); } finally { fs.readFileSync = realRead; setRule(null); }
  assert.strictEqual(seen, 1);
  assert.deepStrictEqual(orgLines(r), [P + 'org-check:no-todo: not judged: the artefact could not be read (local run)']);
});
test('N1 a 1 MB artefact with ten entries adds under a second', () => {
  const entries = [];
  for (let i = 0; i < 10; i += 1) entries.push({ name: 'chk-' + i, stage: 'definition-of-ready', type: 'text-absent', text: 'needle' + i, mode: 'warn' });
  setRule(RULES(entries));
  let best = Infinity;
  for (let i = 0; i < 3; i += 1) {
    const t = Date.now();
    advice().adviceForCommand({ gateName: 'definition-of-ready', artefactPath: 'artefacts/f1/dor/big-dor.md', repoRoot: install() });
    best = Math.min(best, Date.now() - t);
  }
  setRule(null);
  assert.ok(best < 1000, 'took ' + best + ' ms');
});
test('H1 scripts/check-gate-list.js exits 0', () => {
  const r = spawnSync(process.execPath, ['scripts/check-gate-list.js'], { cwd: ROOT, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
});
// The earlier form of H2 compared cli-outer-loop.js, cli-gate-advance.js and governance/check-list.json with origin/master. That was a build-time
// scope check: it failed for any later branch that edits those files for its own reasons, so it is gone. What it protected is kept in a form that
// still holds after merge: the validator and gate-advance do not add advice lines; they are added by bin/skills.
test('H2 the validator and gate-advance do not load the advice modules; bin/skills writes the advice', () => {
  ['src/enforcement/cli-outer-loop.js', 'src/enforcement/cli-gate-advance.js'].forEach((f) => {
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.ok(!/added-check-advice|added-checks|added-check-judge|adviceForCommand/.test(text), f + ' must not load or call the advice or judge modules');
  });
  assert.ok(/added-check-advice/.test(fs.readFileSync(path.join(ROOT, 'bin/skills'), 'utf8')), 'bin/skills must load the advice module');
});
test('H3 the existing reader functions return the shapes they returned', () => {
  setRule(FULL);
  const loaded = wc.loadWorkingCopyRules(install());
  assert.deepStrictEqual(Object.keys(loaded).sort(), ['hash', 'settings', 'state']);
  const judged = wc.judgeRuleBytes(Buffer.from(FULL));
  assert.deepStrictEqual(Object.keys(judged).sort(), ['hash', 'rejections', 'settings', 'state']);
  const t = wc.thresholdRules('definition-complete', install());
  assert.deepStrictEqual(Object.keys(t).sort(), ['decorate', 'refusal', 'ruleFile', 'settings']);
  const list = wc.loadWorkingCopyAddedChecks(install());
  assert.strictEqual(list.length, 5);
  assert.strictEqual(wc.judgeAddedCheckBytes(Buffer.from(FULL)).length, 5);
  setRule(null);
  assert.deepStrictEqual(wc.loadWorkingCopyAddedChecks(install()), []);
  assert.deepStrictEqual(wc.judgeAddedCheckBytes(Buffer.from('{ not json')), []);
});
test('H4 the advice module reads no environment and runs nothing', () => {
  const text = fs.readFileSync(ADVICE, 'utf8');
  ['fetch(', "require('http", "require('https", 'child_process', 'eval(', 'new Function', 'process.env'].forEach((w) => assert.ok(text.indexOf(w) === -1, w));
});
test('H6 no req.session.token use in src', () => {
  const hits = [];
  (function walk(dir) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach((d) => {
      const p = path.join(dir, d.name);
      if (d.isDirectory()) walk(p);
      else if (/\.js$/.test(d.name) && fs.readFileSync(p, 'utf8').split('\n').some((l) => !/^\s*(\*|\/\/)/.test(l) && /req\.session\.token[^A]/.test(l))) hits.push(p);
    });
  })(path.join(ROOT, 'src'));
  assert.deepStrictEqual(hits, []);
});
test('N0 no network call was made', () => { assert.strictEqual(networkCalls, 0); });

(async function main() {
  const t0 = Date.now();
  let passed = 0;
  let failed = 0;
  for (const t of tests) {
    try {
      await t.fn();
      passed += 1;
      console.log('  ✓ ' + t.name);
    } catch (err) {
      failed += 1;
      console.log('  ✗ ' + t.name + '\n      ' + String((err && err.stack) || err).split('\n').slice(0, 5).join('\n      '));
    }
  }
  console.log('\n[gac-s18e] ' + passed + ' passed, ' + failed + ' failed in ' + (Date.now() - t0) + ' ms');
  assert.ok(Date.now() - t0 < 60000, 'hang guard');
  process.exit(failed ? 1 : 0);
})();
