'use strict';
// check-gac-s10c3b-ci-report.js
// gac-s10c3b: the continuous integration step reports (advisory, never blocking) how a story fares against the rule file on the
// branch the pull request merges into. Tests T1 to T72 and N1 to N3 of artefacts/2026-12-14-gates-audit-configurable-checks/
// test-plans/gac-s10c3b-test-plan.md. Plain Node, no framework. Run: node tests/check-gac-s10c3b-ci-report.js
//
// Speed: ONE temporary install that is also a git repository is built once (a single `git fast-import` writes every base
// branch); each test only rewrites the head file. Nested runs of other check files are off unless GAC_NESTED_CHECKS=1.

process.env.NODE_ENV = 'test';
delete process.env.INTERNAL_SYNC_URL;
delete process.env.INTERNAL_SYNC_SECRET;

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const https = require('https');
const net = require('net');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const T0 = Date.now();

let networkCalls = 0;
['request', 'get'].forEach((fn) => { http[fn] = () => { networkCalls += 1; throw new Error('network call blocked'); }; https[fn] = http[fn]; });
net.connect = () => { networkCalls += 1; throw new Error('network call blocked'); };

const gp = require(path.join(ROOT, 'src/enforcement/governance-package.js'));
const wc = require(path.join(ROOT, 'src/enforcement/working-copy-rules.js'));
const { hashRuleText } = require(path.join(ROOT, 'src/enforcement/tenant-rules.js'));
const baseReader = require(path.join(ROOT, 'src/enforcement/base-rules-reader.js'));

const norm = (t) => String(t).replace(/\r\n/g, '\n');
const readRoot = (rel) => norm(fs.readFileSync(path.join(ROOT, ...rel.split('/')), 'utf8'));
const FX = (n) => readRoot('tests/fixtures/gac-s10c1a/' + n);
const sha = (text) => crypto.createHash('sha256').update(norm(text), 'utf8').digest('hex');

const P = 'ADVISORY (organisation rules): ';
const RULE = 'governance/tenant-rules.json';
const SUFFIX = ' (local run)';
const H2_GWT4 = 'H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)';
const NO_HEADER = "H2 FAIL: the definition-of-ready artefact has no story reference header, so the organisation's minimum cannot be checked";
const COULD_NOT = P + 'the report could not be produced';
const SKIP_LINES = 'SKIP — dorStatus is signed-off for gac-t-signed\n[skills-validate] Results: 9 passed, 0 failed';
const SENTENCE = "The same step also prints an advisory report of the organisation's rules judged by the base branch file; it does not fail CI.";

const RAISED = readRoot('tests/fixtures/gac-s10c-tenant-rules-raised.json');
const LOWERED = '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":3,"givenWhenThenMinimum":3}}';
const MORE = '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":6,"givenWhenThenMinimum":6}}';
// One setting (the Given/When/Then minimum, 1) is below the platform floor and is rejected; the other (5) applies.
const BELOW = '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":5,"givenWhenThenMinimum":1}}';
const LINEBREAK = '{"schemaVersion":1,"modes":{"discovery":"warn\\nADVISORY (organisation rules): H2 PASS\\u0007"}}';
const NULLFLOOR = '{"schemaVersion":1,"modes":{"discovery":"bogus"}}';
const MALFORMED = '{ not json';
const MALFORMED2 = '[1, 2';
const BIG = '{"schemaVersion":1,"note":"' + 'x'.repeat(2 * 1024 * 1024) + '"}';
const CANARY = '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":4,"givenWhenThenMinimum":4},"note":"NOTE-CANARY","CANARY-KEY":1}';

const tmpDirs = [];
function mkTmp(prefix) { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s10c3b-' + prefix + '-')); tmpDirs.push(d); return d; }
process.on('exit', () => { tmpDirs.forEach((d) => { try { fs.rmSync(d, { recursive: true, force: true }); } catch (_) { /* ignore */ } }); });
function put(root, rel, content) {
  const abs = path.join(root, ...rel.split('/'));
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content);
}

// ── The one temporary install (also a git repository) ────────────────────────
const gwt = (n) => '**AC' + n + ':** Given a, When b, Then c.';
const STORY_FEW = ['# Story Few', '## Acceptance Criteria', gwt(1), gwt(2), '## Out of Scope', 'x', ''].join('\n');
const STORY_G = ['# Story G', '## Acceptance Criteria', gwt(1), gwt(2), gwt(3), gwt(4), '## Out of Scope', 'x', ''].join('\n');
const dorFor = (story, plan, review) => ['# DoR', '**schemaDepends:** []', '**Story reference:** artefacts/' + story,
  '**Test plan reference:** artefacts/' + plan, '**Review artefact:** artefacts/' + review, ''].join('\n');

let _inst = null;
function inst() {
  if (_inst) return _inst;
  const d = mkTmp('inst');
  ['bin', 'src/enforcement', 'governance'].forEach((rel) => fs.cpSync(path.join(ROOT, rel), path.join(d, rel), { recursive: true }));
  put(d, 'scripts/read-base-rules.js', fs.readFileSync(path.join(ROOT, 'scripts/read-base-rules.js')));
  put(d, 'bin/skills-nowire', norm(fs.readFileSync(path.join(ROOT, 'bin/skills'), 'utf8')).replace(/\.wireBaseRulesReader\(repoRoot\);/, ';'));
  put(d, '.github/pipeline-state.json', JSON.stringify({ schemaVersion: '1', features: [{ slug: 'f', stories: [
    { id: 'gac-t-signed', dorStatus: 'signed-off' }, { id: 'gac-t-nodorsigned', dorStatus: 'signed-off' }, { id: 'gac-t-b' }, { id: 'gac-t-h2' },
    { id: 'gac-t-two' }, { id: 'gac-t-h3' }, { id: 'gac-t-hdr' }, { id: 'gac-t-h1' }] }] }, null, 2));
  put(d, 'artefacts/f/stories/s1.md', FX('story-b.md'));
  put(d, 'artefacts/f/test-plans/s1-test-plan.md', FX('test-plan-b.md'));
  put(d, 'artefacts/f/review/s1-review-1.md', FX('review.md'));
  put(d, 'artefacts/f/stories/few.md', STORY_FEW);
  put(d, 'artefacts/g/stories/s2.md', STORY_G);
  const good = FX('dor-story-b.md');
  put(d, 'artefacts/f/dor/gac-t-signed-dor.md', good);
  put(d, 'artefacts/f/dor/gac-t-b-dor.md', good);
  put(d, 'artefacts/f/dor/gac-t-two-dor.md', good);
  put(d, 'artefacts/g/dor/gac-t-two-dor.md', dorFor('g/stories/s2.md', 'f/test-plans/s1-test-plan.md', 'f/review/s1-review-1.md'));
  put(d, 'artefacts/f/dor/gac-t-h2-dor.md', dorFor('f/stories/few.md', 'f/test-plans/s1-test-plan.md', 'f/review/s1-review-1.md'));
  put(d, 'artefacts/f/dor/gac-t-h3-dor.md', dorFor('f/stories/s1.md', 'f/test-plans/missing.md', 'f/review/s1-review-1.md'));
  put(d, 'artefacts/f/dor/gac-t-hdr-dor.md', FX('dor-no-header.md'));
  put(d, 'artefacts/f/dor/gac-t-h1-dor.md', dorFor('f/stories/missing.md', 'f/test-plans/s1-test-plan.md', 'f/review/s1-review-1.md'));
  // The base branches, written by one `git fast-import`: each is a root commit holding only the rule file (or the stated entry).
  const chunks = [];
  const commit = (name, entries) => {
    const msg = Buffer.from('base ' + name);
    chunks.push(Buffer.from('commit refs/remotes/origin/' + name + '\ncommitter T <t@example.com> 0 +0000\ndata ' + msg.length + '\n'), msg, Buffer.from('\n'));
    entries.forEach((e) => {
      if (e.sub) { chunks.push(Buffer.from('M 160000 ' + e.sub + ' ' + e.path + '\n')); return; }
      const body = Buffer.from(e.text);
      chunks.push(Buffer.from('M 100644 inline ' + e.path + '\ndata ' + body.length + '\n'), body, Buffer.from('\n'));
    });
    chunks.push(Buffer.from('\n'));
  };
  const file = (text) => [{ path: RULE, text }];
  commit('main', file(LOWERED));
  commit('raised', file(RAISED));
  commit('release-1', file(RAISED));
  commit('nofile', [{ path: 'README', text: 'x' }]);
  commit('bad', file(MALFORMED));
  commit('dir', [{ path: RULE + '/x', text: 'x' }]);
  commit('sub', [{ sub: '1234567890123456789012345678901234567890', path: RULE }]);
  commit('big', file(BIG));
  commit('canary', file(CANARY));
  const init = spawnSync('git', ['init', '-q'], { cwd: d, encoding: 'utf8' });
  assert.strictEqual(init.status, 0, 'git init: ' + init.stderr);
  const fi = spawnSync('git', ['fast-import', '--quiet'], { cwd: d, input: Buffer.concat(chunks), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  assert.strictEqual(fi.status, 0, 'git fast-import: ' + fi.stderr);
  _inst = d;
  return d;
}

// The head (checked-out) file: { kind: 'none' } | { kind: 'file', text } | { kind: 'dir' }.
const NONE = { kind: 'none' };
const FILE = (text) => ({ kind: 'file', text });
const DIR = { kind: 'dir' };
function setHead(spec) {
  const abs = path.join(inst(), 'governance', 'tenant-rules.json');
  fs.rmSync(abs, { recursive: true, force: true });
  if (spec.kind === 'file') fs.writeFileSync(abs, spec.text);
  if (spec.kind === 'dir') fs.mkdirSync(abs, { recursive: true });
}
const headKey = (spec) => spec.kind + ':' + (spec.text ? sha(spec.text) : '');

function withEnv(vars, fn) {
  const saved = {};
  Object.keys(vars).forEach((k) => { saved[k] = process.env[k]; if (vars[k] === undefined) delete process.env[k]; else process.env[k] = vars[k]; });
  try { return fn(); } finally { Object.keys(saved).forEach((k) => { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }); }
}

const bytesOf = (text) => ({ outcome: 'bytes', bytes: Buffer.from(text) });
function mkReader(outcome) {
  const calls = [];
  const fn = function (ref, p) { calls.push([ref, p]); return typeof outcome === 'function' ? outcome() : outcome; };
  fn.calls = calls;
  return fn;
}

// In-process report: sets the head file and GITHUB_BASE_REF (undefined = local run), returns the lines.
function rep(slug, outcome, head, base) {
  setHead(head);
  const reader = mkReader(outcome);
  const r = withEnv({ GITHUB_BASE_REF: base === undefined ? 'main' : (base === null ? undefined : base) }, () => gp.reportOrganisationRules(slug, inst(), reader));
  return { r, lines: r.stderr.split('\n'), reader };
}
const ver = (kind, where, hash) => P + 'judged ' + kind + ' ' + where + ' hash ' + hash;
const R = sha(RAISED);
const reasonOf = (text) => wc.judgeRuleBytes(Buffer.from(text)).reason;

// ── The real process ─────────────────────────────────────────────────────────
const NAMED = ['SKIP_RULE_FILE', 'CI', 'GITHUB_EVENT_NAME', 'GITHUB_HEAD_REF', 'GITHUB_BASE_REF', 'INTERNAL_SYNC_URL', 'INTERNAL_SYNC_SECRET'];
const memo = new Map();
function runCi(slug, opts) {
  const o = opts || {};
  const head = o.head || NONE;
  const key = JSON.stringify([slug, o.base, o.env, o.nogit, o.bin, headKey(head)]);
  if (memo.has(key)) return memo.get(key);
  setHead(head);
  const env = Object.assign({}, process.env);
  NAMED.forEach((k) => { delete env[k]; });
  if (o.base !== undefined) env.GITHUB_BASE_REF = o.base;
  Object.assign(env, o.env || {});
  if (o.nogit) env.PATH = mkTmp('nogit');
  const r = spawnSync(process.execPath, [path.join(inst(), 'bin', o.bin || 'skills'), 'validate', '--story', slug, '--ci'], { cwd: inst(), env, encoding: 'utf8' });
  const res = { code: r.status, stdout: r.stdout, stderr: r.stderr, lines: (r.stderr || '').replace(/\n$/, '').split('\n') };
  memo.set(key, res);
  return res;
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const eqLines = (got, want, msg) => assert.deepStrictEqual(got, want, (msg || '') + '\n got: ' + JSON.stringify(got) + '\nwant: ' + JSON.stringify(want));
const T1_LINES = () => [ver('base', 'origin/main', R), P + H2_GWT4];

// ═════════════════════════ Decision table, one test per row (T1 to T27) ═════════════════════════
test('T1 valid base, head lowers the raise: base judges (AC1)', () => {
  const x = rep('gac-t-b', bytesOf(RAISED), FILE(LOWERED));
  assert.strictEqual(x.r.stdout, '');
  eqLines(x.lines, T1_LINES());
  assert.deepStrictEqual(x.reader.calls, [['origin/main', RULE]]);
});
test('T2 valid base, head raises further: the head is ignored (AC1b)', () => {
  eqLines(rep('gac-t-b', bytesOf(RAISED), FILE(MORE)).lines, T1_LINES());
});
test('T3 valid base, head absent', () => { eqLines(rep('gac-t-b', bytesOf(RAISED), NONE).lines, T1_LINES()); });
test('T4 valid base, head malformed: not reported', () => {
  const x = rep('gac-t-b', bytesOf(RAISED), FILE(MALFORMED));
  eqLines(x.lines, T1_LINES());
  assert.ok(!/malformed/.test(x.r.stderr));
});
test('T5 valid base, head a folder', () => { eqLines(rep('gac-t-b', bytesOf(RAISED), DIR).lines, T1_LINES()); });
test('T6 absent base, head adds a file: not applied until merged (AC2)', () => {
  const x = rep('gac-t-b', { outcome: 'absent' }, FILE(MORE));
  eqLines(x.lines, [ver('base', 'origin/main', 'none'), P + 'the head file governance/tenant-rules.json was not applied; it takes effect once merged', P + 'H2 PASS']);
});
test('T7 absent base, no head file: no note line', () => {
  eqLines(rep('gac-t-b', { outcome: 'absent' }, NONE).lines, [ver('base', 'origin/main', 'none'), P + 'H2 PASS']);
});
test('T8 absent base, head malformed: the file is present, so the note is printed', () => {
  const x = rep('gac-t-b', { outcome: 'absent' }, FILE(MALFORMED));
  eqLines(x.lines, [ver('base', 'origin/main', 'none'), P + 'the head file governance/tenant-rules.json was not applied; it takes effect once merged', P + 'H2 PASS']);
});
test('T9 malformed base, valid head with a setting below the floor (AC3)', () => {
  const x = rep('gac-t-b', bytesOf(MALFORMED), FILE(BELOW));
  eqLines(x.lines, [ver('head', RULE, sha(BELOW)), P + 'rejected in the head file: thresholds.givenWhenThenMinimum, 1, 3', P + 'H2 FAIL: minimum 5 ACs required, found 4']);
});
test('T10 a rejected value holding a line break is printed escaped on one line (AC3)', () => {
  const x = rep('gac-t-b', bytesOf(MALFORMED), FILE(LINEBREAK));
  assert.strictEqual(x.lines.length, 3, x.r.stderr);
  assert.strictEqual(x.lines[0], ver('head', RULE, sha(LINEBREAK)));
  assert.ok(x.lines[1].indexOf(P + 'rejected in the head file: modes.discovery, "warn\\nADVISORY') === 0, x.lines[1]);
  assert.ok(x.lines[1].indexOf('\\n') !== -1);
  assert.ok(!/[\u0000-\u001f]/.test(x.r.stderr.replace(/\n/g, '')), 'no raw control character');
  assert.ok(x.lines[1].charAt(x.lines[1].length - 1) !== undefined && /, none$/.test(x.lines[1]));
  assert.strictEqual(x.lines.filter((l) => l.indexOf(P + 'H2') === 0).length, 1);
  assert.strictEqual(x.lines[2], P + 'H2 PASS');
});
test('T11 malformed base, valid head, nothing rejected: the repair row', () => {
  eqLines(rep('gac-t-b', bytesOf(MALFORMED), FILE(RAISED)).lines, [ver('head', RULE, R), P + H2_GWT4]);
});
test('T12 malformed base, malformed head (AC4)', () => {
  const x = rep('gac-t-b', bytesOf(MALFORMED), FILE(MALFORMED2));
  eqLines(x.lines, [ver('none', 'origin/main', sha(MALFORMED)), P + 'FAIL base file is malformed: ' + reasonOf(MALFORMED) + '; head file is malformed: ' + reasonOf(MALFORMED2)]);
});
test('T13 malformed base, absent head', () => {
  eqLines(rep('gac-t-b', bytesOf(MALFORMED), NONE).lines, [ver('none', 'origin/main', sha(MALFORMED)), P + 'FAIL base file is malformed: ' + reasonOf(MALFORMED) + '; head file is absent']);
});
test('T14 malformed base, folder head', () => {
  eqLines(rep('gac-t-b', bytesOf(MALFORMED), DIR).lines, [ver('none', 'origin/main', sha(MALFORMED)), P + 'FAIL base file is malformed: ' + reasonOf(MALFORMED) + '; head file could not be read: not-a-file']);
});
test('T15 malformed base, unreadable head: the loader\'s class is named', () => {
  setHead(FILE(LOWERED));
  const real = fs.readFileSync;
  fs.readFileSync = function (p) {
    if (typeof p === 'string' && p.replace(/\\/g, '/').endsWith('/governance/tenant-rules.json')) throw Object.assign(new Error('denied'), { code: 'EACCES' });
    return real.apply(this, arguments);
  };
  let x;
  try { x = rep('gac-t-b', bytesOf(MALFORMED), FILE(LOWERED)); } finally { fs.readFileSync = real; }
  eqLines(x.lines, [ver('none', 'origin/main', sha(MALFORMED)), P + 'FAIL base file is malformed: ' + reasonOf(MALFORMED) + '; head file could not be read: read-failed']);
});
test('T16 base is not a file, head malformed (AC6)', () => {
  eqLines(rep('gac-t-b', { outcome: 'not-a-file' }, FILE(MALFORMED)).lines, [ver('none', 'origin/main', 'none'), P + 'FAIL base file governance/tenant-rules.json could not be read: not-a-file']);
});
test('T17 base is not a file, head valid: not repaired by the head', () => {
  eqLines(rep('gac-t-b', { outcome: 'not-a-file' }, FILE(LOWERED)).lines, [ver('none', 'origin/main', 'none'), P + 'FAIL base file governance/tenant-rules.json could not be read: not-a-file']);
});
const TOO_BIG = 'the file is over 1 MB and cannot be read';
test('T18 base over 1 MB, head malformed (AC6)', () => {
  const x = rep('gac-t-b', { outcome: 'too-large' }, FILE(MALFORMED));
  eqLines(x.lines, [ver('none', 'origin/main', 'none'), P + 'FAIL base file is malformed: ' + TOO_BIG + '; head file is malformed: ' + reasonOf(MALFORMED)]);
  assert.ok(!/re-run this job/.test(x.r.stderr));
});
test('T19 base over 1 MB, head valid: judged by the head (AC6)', () => {
  const x = rep('gac-t-b', { outcome: 'too-large' }, FILE(RAISED));
  eqLines(x.lines, [ver('head', RULE, R), P + H2_GWT4]);
});
test('T20 base over 1 MB, head absent', () => {
  eqLines(rep('gac-t-b', { outcome: 'too-large' }, NONE).lines, [ver('none', 'origin/main', 'none'), P + 'FAIL base file is malformed: ' + TOO_BIG + '; head file is absent']);
});
const REF_LINES = [ver('none', 'origin/main', 'none'), P + 'FAIL the base branch could not be read; re-run this job'];
test('T21 base ref cannot be resolved (AC5)', () => {
  const x = rep('gac-t-b', { outcome: 'ref-unavailable' }, FILE(LOWERED));
  eqLines(x.lines, REF_LINES);
  assert.ok(!/malformed/.test(x.r.stderr));
});
test('T22 ref unavailable, head malformed: same report', () => { eqLines(rep('gac-t-b', { outcome: 'ref-unavailable' }, FILE(MALFORMED)).lines, REF_LINES); });
const LOCAL_FIRST = (kind, hash) => ver(kind, RULE, hash) + SUFFIX;
test('T23 local run, checked-out file valid (AC7)', () => {
  const x = rep('gac-t-b', () => { throw new Error('reader must not be called'); }, FILE(RAISED), null);
  eqLines(x.lines, [LOCAL_FIRST('checked-out', R), P + H2_GWT4 + SUFFIX]);
  assert.strictEqual(x.reader.calls.length, 0);
});
test('T24 local run, checked-out file malformed', () => {
  const x = rep('gac-t-b', {}, FILE(MALFORMED), null);
  eqLines(x.lines, [LOCAL_FIRST('none', sha(MALFORMED)), P + 'FAIL checked-out file is malformed: ' + reasonOf(MALFORMED) + SUFFIX]);
});
test('T25 local run, no checked-out file', () => {
  eqLines(rep('gac-t-b', {}, NONE, null).lines, [LOCAL_FIRST('checked-out', 'none'), P + 'H2 PASS' + SUFFIX]);
});
test('T26 local run, checked-out path is a folder', () => {
  eqLines(rep('gac-t-b', {}, DIR, null).lines, [LOCAL_FIRST('none', 'none'), P + 'FAIL checked-out file could not be read: not-a-file' + SUFFIX]);
});
test('T27 an empty GITHUB_BASE_REF is a local run', () => {
  const x = rep('gac-t-b', {}, FILE(RAISED), '');
  eqLines(x.lines, [LOCAL_FIRST('checked-out', R), P + H2_GWT4 + SUFFIX]);
  assert.strictEqual(x.reader.calls.length, 0);
});

// ═════════════════════════ Further function-level checks (T28 to T40) ═════════════════════════
test('T28 the first line has the stated form for every row and names the real ref (AC8)', () => {
  const FORM = /^ADVISORY \(organisation rules\): judged (base|head|checked-out|none) \S+ hash ([0-9a-f]{64}|none)( \(local run\))?$/;
  const rows = [
    [bytesOf(RAISED), FILE(LOWERED), ver('base', 'origin/release-1', R)],
    [{ outcome: 'absent' }, NONE, ver('base', 'origin/release-1', 'none')],
    [bytesOf(MALFORMED), FILE(BELOW), ver('head', RULE, sha(BELOW))],
    [bytesOf(MALFORMED), FILE(MALFORMED2), ver('none', 'origin/release-1', sha(MALFORMED))],
    [{ outcome: 'not-a-file' }, NONE, ver('none', 'origin/release-1', 'none')],
    [{ outcome: 'too-large' }, FILE(MALFORMED), ver('none', 'origin/release-1', 'none')],
    [{ outcome: 'ref-unavailable' }, NONE, ver('none', 'origin/release-1', 'none')],
  ];
  rows.forEach((row) => {
    const x = rep('gac-t-b', row[0], row[1], 'release-1');
    assert.ok(FORM.test(x.lines[0]), x.lines[0]);
    assert.strictEqual(x.lines[0], row[2]);
    assert.deepStrictEqual(x.reader.calls, [['origin/release-1', RULE]]);
  });
  [[FILE(RAISED)], [FILE(MALFORMED)], [NONE], [DIR]].forEach((row) => {
    const x = rep('gac-t-b', {}, row[0], null);
    assert.ok(FORM.test(x.lines[0]), x.lines[0]);
    assert.ok(x.lines[0].indexOf('origin/') === -1);
  });
});
test('T29 the four named variables change nothing (AC11)', () => {
  const base = rep('gac-t-b', bytesOf(RAISED), FILE(LOWERED));
  const sets = [{ SKIP_RULE_FILE: '1' }, { CI: 'true' }, { GITHUB_EVENT_NAME: 'push' }, { GITHUB_HEAD_REF: 'evil/branch' },
    { SKIP_RULE_FILE: '1', CI: 'true', GITHUB_EVENT_NAME: 'push', GITHUB_HEAD_REF: 'evil/branch' }];
  sets.forEach((vars) => {
    const x = withEnv(vars, () => rep('gac-t-b', bytesOf(RAISED), FILE(LOWERED)));
    assert.deepStrictEqual(x.r, base.r);
    assert.deepStrictEqual(x.reader.calls, base.reader.calls);
  });
});
test('T30 a definition-of-ready file with no story reference header (AC13)', () => {
  const x = rep('gac-t-hdr', bytesOf(RAISED), NONE);
  eqLines(x.lines, [ver('base', 'origin/main', R), P + NO_HEADER]);
});
test('T31 H2 not checked when the check did not run', () => {
  eqLines(rep('gac-t-h1', bytesOf(RAISED), NONE).lines, [ver('base', 'origin/main', R), P + 'H2 not checked']);
});
test('T32 a failure of another check is never printed', () => {
  const x = rep('gac-t-h3', { outcome: 'absent' }, NONE);
  eqLines(x.lines, [ver('base', 'origin/main', 'none'), P + 'H2 PASS']);
  assert.ok(!/H3|test plan|FAIL/.test(x.r.stderr));
});
test('T33 no definition-of-ready file for the slug (AC10b)', () => {
  const x = rep('gac-t-nodor', () => { throw new Error('must not be called'); }, NONE);
  assert.strictEqual(x.r.stdout, '');
  assert.strictEqual(x.r.stderr, P + 'no definition-of-ready file was found for gac-t-nodor; nothing was judged');
  assert.strictEqual(x.reader.calls.length, 0);
});
test('T34 the report returns its lines and writes nothing to the process', () => {
  const ow = process.stdout.write; const ew = process.stderr.write; const seen = [];
  process.stdout.write = function () { seen.push('o'); return true; };
  process.stderr.write = function () { seen.push('e'); return true; };
  let a; let b;
  try { a = rep('gac-t-b', bytesOf(RAISED), FILE(LOWERED)); b = rep('gac-t-b', { outcome: 'ref-unavailable' }, NONE); } finally { process.stdout.write = ow; process.stderr.write = ew; }
  assert.deepStrictEqual(seen, []);
  [a, b].forEach((x) => {
    assert.deepStrictEqual(Object.keys(x.r).sort(), ['stderr', 'stdout']);
    assert.strictEqual(x.r.stdout, '');
    assert.ok(x.lines.every((l) => l.indexOf(P) === 0));
    assert.ok(!/\n$/.test(x.r.stderr) && x.lines.indexOf('') === -1);
  });
});
test('T35 a fault inside the report throws and prints nothing (AC10)', () => {
  const ow = process.stdout.write; const ew = process.stderr.write; const seen = [];
  process.stdout.write = function () { seen.push('o'); return true; };
  process.stderr.write = function () { seen.push('e'); return true; };
  try {
    assert.throws(() => rep('gac-t-b', () => { throw new Error('reader fault'); }, FILE(LOWERED)));
    setHead(NONE);
    assert.throws(() => withEnv({ GITHUB_BASE_REF: 'main' }, () => gp.reportOrganisationRules('gac-t-b', inst(), baseReader.readBaseBranchFile)), /Adapter not wired: readBaseBranchFile/);
  } finally { process.stdout.write = ow; process.stderr.write = ew; }
  assert.deepStrictEqual(seen, []);
});
const TEN = () => [RAISED, LOWERED, '{"schemaVersion":1}', BELOW, LINEBREAK, MALFORMED, '', '﻿' + RAISED, RAISED.replace(/\n?$/, '\r\n'), CANARY];
test('T36 one interpreter: judgeRuleBytes equals loadWorkingCopyRules apart from rejections (AC14)', () => {
  TEN().forEach((text) => {
    setHead(FILE(text));
    const loaded = wc.loadWorkingCopyRules(inst());
    const judged = Object.assign({}, wc.judgeRuleBytes(Buffer.from(text)));
    delete judged.rejections;
    assert.deepStrictEqual(judged, loaded);
    if (loaded.hash && loaded.hash !== 'none') assert.strictEqual(loaded.hash, hashRuleText(text));
  });
  assert.strictEqual(wc.judgeRuleBytes(Buffer.from(RAISED)).hash, wc.judgeRuleBytes(Buffer.from(RAISED.replace(/\n/g, '\r\n'))).hash);
});
test('T37 rejections on a valid file (AC14)', () => {
  [RAISED, LOWERED].forEach((t) => { const j = wc.judgeRuleBytes(Buffer.from(t)); assert.strictEqual(j.state, 'valid'); assert.deepStrictEqual(j.rejections, []); });
  const j = wc.judgeRuleBytes(Buffer.from(BELOW));
  assert.strictEqual(j.rejections.length, 1);
  assert.deepStrictEqual(Object.keys(j.rejections[0]).sort(), ['floor', 'given', 'reason', 'setting']);
  assert.strictEqual(j.rejections[0].setting, 'thresholds.givenWhenThenMinimum');
  assert.strictEqual(j.rejections[0].given, 1);
});
test('T38 rejections only on valid; the loader\'s other states are unchanged', () => {
  ['', MALFORMED].forEach((t) => {
    const j = wc.judgeRuleBytes(Buffer.from(t));
    assert.strictEqual(j.state, 'malformed');
    assert.ok(j.reason && j.hash);
    assert.ok(!('rejections' in j));
  });
  setHead(NONE); assert.deepStrictEqual(wc.loadWorkingCopyRules(inst()), { state: 'none' });
  setHead(DIR); assert.deepStrictEqual(wc.loadWorkingCopyRules(inst()), { state: 'unreadable', cls: 'not-a-file' });
});
test('T39 loadWorkingCopyRules keeps its shape', () => {
  setHead(FILE(BELOW));
  assert.deepStrictEqual(Object.keys(wc.loadWorkingCopyRules(inst())).sort(), ['hash', 'settings', 'state']);
  setHead(FILE(MALFORMED));
  assert.deepStrictEqual(Object.keys(wc.loadWorkingCopyRules(inst())).sort(), ['hash', 'reason', 'state']);
});
test('T40 a null floor is printed as none', () => {
  const x = rep('gac-t-b', bytesOf(MALFORMED), FILE(NULLFLOOR));
  assert.strictEqual(x.lines[1], P + 'rejected in the head file: modes.discovery, "bogus", none');
  assert.ok(!/null|undefined/.test(x.r.stderr));
});

// ═════════════════ checkHGates regression guard, frozen before the lookup was extracted (T41 to T45) ═════════════════
const frozen = (slug) => gp.checkHGates(slug, inst());
test('T41 checkHGates: signed-off story', () => {
  assert.deepStrictEqual(frozen('gac-t-signed'), { exitCode: 0, stdout: SKIP_LINES, stderr: '' });
});
test('T42 checkHGates: unsigned story that passes', () => {
  assert.deepStrictEqual(frozen('gac-t-b'), { exitCode: 0, stdout: '[skills-validate] Results: 9 passed, 0 failed', stderr: '' });
});
test('T43 checkHGates: unsigned story whose H2 fails', () => {
  assert.deepStrictEqual(frozen('gac-t-h2'), { exitCode: 1, stdout: '', stderr: 'H2 FAIL: minimum 3 ACs required, found 2\n[skills-validate] Results: 0 passed, 1 failed' });
});
test('T44 checkHGates: slug with no DoR file', () => {
  assert.deepStrictEqual(frozen('gac-t-nodor'), { exitCode: 1, stdout: '', stderr: 'H1 FAIL: no DoR artefact found for slug: gac-t-nodor\n[skills-validate] Results: 0 passed, 1 failed' });
});
test('T45 the same slug in two feature folders: the report judges the file checkHGates read', () => {
  assert.deepStrictEqual(frozen('gac-t-two'), { exitCode: 0, stdout: '[skills-validate] Results: 9 passed, 0 failed', stderr: '' });
  // f/ holds story B (fails at 4); g/ holds a 4-criteria story (would pass). The first match in folder order is f/.
  eqLines(rep('gac-t-two', bytesOf(RAISED), NONE).lines, T1_LINES());
});

test('T73 a local run with only GITHUB_HEAD_REF set is still local; a base run ignores it (AC11)', () => {
  const loc = withEnv({ GITHUB_HEAD_REF: 'feature/x' }, () => rep('gac-t-b', {}, FILE(RAISED), null));
  eqLines(loc.lines, [LOCAL_FIRST('checked-out', R), P + H2_GWT4 + SUFFIX]);
  assert.strictEqual(loc.reader.calls.length, 0);
  const bas = withEnv({ GITHUB_HEAD_REF: 'feature/x' }, () => rep('gac-t-b', bytesOf(RAISED), FILE(LOWERED), 'main'));
  assert.deepStrictEqual(bas.reader.calls, [['origin/main', RULE]]);
});
test('T74 line separators in a rejected value are escaped, never printed raw', () => {
  const x = rep('gac-t-b', bytesOf(MALFORMED), FILE('{"schemaVersion":1,"modes":{"discovery":"a\\u2028b\\u2029c"}}'));
  assert.ok(!/[\u2028\u2029]/.test(x.r.stderr), 'no raw separator');
  assert.ok(x.lines[1].indexOf('\\u2028') !== -1 && x.lines[1].indexOf('\\u2029') !== -1, x.lines[1]);
  assert.strictEqual(x.lines.length, 3);
});
test('T75 the no-definition-of-ready line is the same in a local run (no suffix)', () => {
  const x = rep('gac-t-nodor', {}, NONE, null);
  assert.strictEqual(x.r.stderr, P + 'no definition-of-ready file was found for gac-t-nodor; nothing was judged');
});

// ═════════════════════ Integration: the real bin/skills in the temporary git repository (T46 to T63) ═════════════════════
const STDERR = (lines) => lines.join('\n') + '\n';
test('T46 a signed-off story with an H2 FAIL report still exits 0 (AC9)', () => {
  const x = runCi('gac-t-signed', { base: 'raised', head: FILE(LOWERED) });
  assert.strictEqual(x.code, 0, x.stderr);
  assert.strictEqual(x.stdout, SKIP_LINES + '\n');
  assert.strictEqual(x.stderr, STDERR([ver('base', 'origin/raised', R), P + H2_GWT4]));
});
test('T47 an unsigned story that checkHGates fails exits 1 whatever the report says (AC9)', () => {
  const direct = frozen('gac-t-h3');
  assert.strictEqual(direct.exitCode, 1);
  [['raised', ver('base', 'origin/raised', R), P + H2_GWT4], ['nofile', ver('base', 'origin/nofile', 'none'), P + 'H2 PASS']].forEach((row) => {
    const x = runCi('gac-t-h3', { base: row[0] });
    assert.strictEqual(x.code, direct.exitCode);
    assert.strictEqual(x.stdout, '');
    assert.strictEqual(x.stderr, direct.stderr + '\n' + STDERR([row[1], row[2]]));
  });
});
test('T48 a story checkHGates passes, with an H2 FAIL report, still exits 0 (AC9)', () => {
  const x = runCi('gac-t-b', { base: 'raised' });
  assert.strictEqual(x.code, 0, x.stderr);
  assert.strictEqual(x.stdout, '[skills-validate] Results: 9 passed, 0 failed\n');
  assert.strictEqual(x.lines[x.lines.length - 1], P + H2_GWT4);
});
test('T49 git cannot be started: the reader says the base branch is unavailable; the exit code is unchanged (AC10, see report)', () => {
  const x = runCi('gac-t-signed', { base: 'raised', nogit: true });
  assert.strictEqual(x.code, 0, x.stderr);
  assert.strictEqual(x.stdout, SKIP_LINES + '\n');
  assert.strictEqual(x.stderr, STDERR([ver('none', 'origin/raised', 'none'), P + 'FAIL the base branch could not be read; re-run this job']));
});
test('T50 the reader is unwired: the single fault line, exit code unchanged (AC10)', () => {
  const x = runCi('gac-t-signed', { base: 'raised', bin: 'skills-nowire' });
  assert.strictEqual(x.code, 0, x.stderr);
  assert.strictEqual(x.stdout, SKIP_LINES + '\n');
  assert.strictEqual(x.stderr, COULD_NOT + '\n');
});
test('T51 a slug with no definition-of-ready file (AC10b)', () => {
  const x = runCi('gac-t-nodor', { base: 'raised' });
  assert.strictEqual(x.code, 1);
  assert.strictEqual(x.stderr, 'H1 FAIL: no DoR artefact found for slug: gac-t-nodor\n[skills-validate] Results: 0 passed, 1 failed\n' + P + 'no definition-of-ready file was found for gac-t-nodor; nothing was judged\n');
  const s = runCi('gac-t-nodorsigned', { base: 'raised' });
  assert.strictEqual(s.code, 0);
  assert.strictEqual(s.stderr, P + 'no definition-of-ready file was found for gac-t-nodorsigned; nothing was judged\n');
  assert.ok(!/could not be produced/.test(x.stderr + s.stderr));
});
test('T52 real git: valid base raised, head lowered (AC1)', () => {
  const x = runCi('gac-t-signed', { base: 'raised', head: FILE(LOWERED) });
  assert.strictEqual(x.stderr, STDERR([ver('base', 'origin/raised', R), P + H2_GWT4]));
});
test('T53 real git: base without the file, head adds it (AC2)', () => {
  const x = runCi('gac-t-signed', { base: 'nofile', head: FILE(MORE) });
  eqLines(x.lines, [ver('base', 'origin/nofile', 'none'), P + 'the head file governance/tenant-rules.json was not applied; it takes effect once merged', P + 'H2 PASS']);
});
test('T54 real git: malformed base, valid head with a rejection (AC3)', () => {
  const x = runCi('gac-t-signed', { base: 'bad', head: FILE(BELOW) });
  eqLines(x.lines, [ver('head', RULE, sha(BELOW)), P + 'rejected in the head file: thresholds.givenWhenThenMinimum, 1, 3', P + 'H2 FAIL: minimum 5 ACs required, found 4']);
});
test('T55 real git: the base branch does not exist (AC5)', () => {
  const x = runCi('gac-t-signed', { base: 'no-such-branch' });
  assert.strictEqual(x.code, 0);
  eqLines(x.lines, [ver('none', 'origin/no-such-branch', 'none'), P + 'FAIL the base branch could not be read; re-run this job']);
  assert.ok(!/malformed/.test(x.stderr));
});
test('T56 real git: base entry is a folder (AC6)', () => {
  eqLines(runCi('gac-t-signed', { base: 'dir', head: FILE(MALFORMED) }).lines, [ver('none', 'origin/dir', 'none'), P + 'FAIL base file governance/tenant-rules.json could not be read: not-a-file']);
});
test('T57 real git: base entry is a submodule (AC6)', () => {
  eqLines(runCi('gac-t-signed', { base: 'sub', head: FILE(MALFORMED) }).lines, [ver('none', 'origin/sub', 'none'), P + 'FAIL base file governance/tenant-rules.json could not be read: not-a-file']);
});
test('T58 real git: base 2 MB, head malformed (AC6)', () => {
  const x = runCi('gac-t-signed', { base: 'big', head: FILE(MALFORMED) });
  eqLines(x.lines, [ver('none', 'origin/big', 'none'), P + 'FAIL base file is malformed: ' + TOO_BIG + '; head file is malformed: ' + reasonOf(MALFORMED)]);
  assert.ok(!/re-run this job/.test(x.stderr));
});
test('T59 real git: base 2 MB, head valid: judged by the head (AC6)', () => {
  eqLines(runCi('gac-t-signed', { base: 'big', head: FILE(RAISED) }).lines, [ver('head', RULE, R), P + H2_GWT4]);
});
test('T60 a release branch is read against that branch (AC8)', () => {
  const x = runCi('gac-t-signed', { base: 'release-1', head: FILE(LOWERED) });
  eqLines(x.lines, [ver('base', 'origin/release-1', R), P + H2_GWT4]);
  eqLines(runCi('gac-t-signed', { base: 'main', head: FILE(LOWERED) }).lines, [ver('base', 'origin/main', sha(LOWERED)), P + 'H2 PASS']);
});
test('T61 a local run through the real process (AC7)', () => {
  const want = [LOCAL_FIRST('checked-out', R), P + H2_GWT4 + SUFFIX];
  eqLines(runCi('gac-t-signed', { head: FILE(RAISED), nogit: true }).lines, want);
  const e = runCi('gac-t-signed', { base: '', head: FILE(RAISED) });
  eqLines(e.lines, want);
  assert.ok(!/origin\//.test(e.stderr));
});
test('T62 the four named variables change nothing in the real process (AC11)', () => {
  const a = runCi('gac-t-signed', { base: 'raised', head: FILE(LOWERED) });
  const b = runCi('gac-t-signed', { base: 'raised', head: FILE(LOWERED), env: { SKIP_RULE_FILE: '1', CI: 'true', GITHUB_EVENT_NAME: 'push', GITHUB_HEAD_REF: 'evil/branch' } });
  assert.deepStrictEqual({ c: b.code, o: b.stdout, e: b.stderr }, { c: a.code, o: a.stdout, e: a.stderr });
});
test('T63 which stream holds what, and the order (AC9)', () => {
  const a = runCi('gac-t-signed', { base: 'raised', head: FILE(LOWERED) });
  assert.strictEqual(a.stdout, SKIP_LINES + '\n');
  assert.ok(a.lines.every((l) => l.indexOf(P) === 0));
  const b = runCi('gac-t-h3', { base: 'raised' });
  assert.ok(b.stderr.indexOf('[skills-validate] Results: 0 passed, 1 failed') < b.stderr.indexOf(P));
  assert.ok(b.stdout.indexOf(P) === -1);
});

// ═════════════════════════ Hygiene and regression (T64 to T72) ═════════════════════════
const checkList = (text) => JSON.parse(norm(text));
const selectByEvidence = (list) => list.entries.filter((e) => e.ci && Array.isArray(e.ci.evidence)
  && e.ci.evidence.some((ev) => ev.file === '.github/workflows/assurance-gate.yml' && String(ev.text).indexOf("'bin/skills', 'validate', '--story'") !== -1));
const selectSecond = (list) => list.entries.filter((e) => e.ci && Array.isArray(e.ci.evidence)
  && e.ci.evidence.some((ev) => ev.file === '.github/workflows/assurance-gate.yml' && /bin\/skills/.test(String(ev.text)) && /--story/.test(String(ev.text)))
  && e.ci.evidence.some((ev) => ev.file === '.github/workflows/assurance-gate.yml' && String(ev.text).indexOf('continue-on-error: true') !== -1));
function assertNotes(list, before) {
  const sel = selectByEvidence(list);
  assert.ok(sel.length >= 1);
  assert.strictEqual(sel.length, selectSecond(list).length);
  const old = new Map(before.entries.map((e) => [e.id, e]));
  sel.forEach((e) => {
    assert.ok(e.ci.note.endsWith(SENTENCE), e.id);
    assert.strictEqual(e.ci.note.split(SENTENCE).length - 1, 1, e.id);
    assert.strictEqual(e.ci.enforced, false);
    // The text before the sentence is whatever the entry's note was (other stories may edit it): it must be there, then one space.
    assert.ok(e.ci.note.slice(0, e.ci.note.length - SENTENCE.length - 1).trim().length > 0 && e.ci.note.charAt(e.ci.note.length - SENTENCE.length - 1) === ' ', e.id);
  });
}
test('T64 node scripts/check-gate-list.js passes (AC12)', () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/check-gate-list.js')], { cwd: ROOT, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  const lines = (r.stdout + r.stderr).trim().split('\n');
  assert.ok(lines.some((l) => l.indexOf('[check-gate-list] OK:') === 0), lines.join('|'));
});
test('T65 the sentence ends the note of exactly the entries selected by evidence (AC12)', () => {
  assertNotes(checkList(readRoot('governance/check-list.json')), checkList(readRoot('tests/fixtures/gac-s10c3b/check-list-before.json')));
});
test('T66 no other entry changes (AC12)', () => {
  const now = checkList(readRoot('governance/check-list.json'));
  const before = checkList(readRoot('tests/fixtures/gac-s10c3b/check-list-before.json'));
  const sel = new Set(selectByEvidence(now).map((e) => e.id));
  const live = new Map(now.entries.map((e) => [e.id, e]));
  // Line numbers and quoted line text of citations of files this story does not change are guarded by scripts/check-gate-list.js
  // (T64) and are moved by other stories, so they are ignored here; every other field is compared. Entries other stories add later
  // are not compared (only ids in the frozen copy are); an entry that is removed fails.
  const OWN = ['src/enforcement/governance-package.js', 'bin/skills'];
  const strip = (v) => { if (Array.isArray(v)) v.forEach(strip); else if (v && typeof v === 'object') { if (typeof v.file === 'string' && OWN.indexOf(v.file) === -1) { delete v.line; delete v.text; } Object.keys(v).forEach((k) => strip(v[k])); } return v; };
  const canon = (e, isSel) => { const c = strip(JSON.parse(JSON.stringify(e))); if (e.id === 'check:cli:gate-fields') delete c.note; /* gac-s17a: the note now also says a pass saves its check results */ if (isSel) delete c.ci.note; return c; };
  before.entries.forEach((old) => {
    const cur = live.get(old.id);
    assert.ok(cur, 'entry kept: ' + old.id);
    assert.deepStrictEqual(canon(cur, sel.has(old.id)), canon(old, sel.has(old.id)), old.id);
  });
});
test('T67 no evidence record cites governance-package.js or bin/skills', () => {
  const now = checkList(readRoot('governance/check-list.json'));
  const cited = [];
  const scan = (v) => { if (Array.isArray(v)) v.forEach(scan); else if (v && typeof v === 'object') { if (v.file === 'src/enforcement/governance-package.js' || v.file === 'bin/skills') cited.push(v); Object.keys(v).forEach((k) => scan(v[k])); } };
  scan(now.entries);
  assert.deepStrictEqual(cited, []);
});
test('T68 the earlier stories\' check files still pass (nested runs only with GAC_NESTED_CHECKS=1)', () => {
  assert.strictEqual(typeof wc.thresholdRules, 'function');
  assert.strictEqual(typeof wc.loadWorkingCopyRules, 'function');
  if (process.env.GAC_NESTED_CHECKS !== '1') return;
  ['tests/check-gac-s10c1b-cli-thresholds.js', 'tests/check-gac-s1-check-list.js', 'tests/check-gac-s10c1a-web-thresholds.js'].forEach((f) => {
    const r = spawnSync(process.execPath, [path.join(ROOT, f)], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    assert.strictEqual(r.status, 0, f + '\n' + (r.stdout + r.stderr).slice(-800));
  });
});
test('T69 no interpretation in bin/skills; the interpreter is reached only through the working copy module (ADR-013)', () => {
  const bin = readRoot('bin/skills');
  assert.ok(bin.indexOf('reportOrganisationRules') !== -1);
  assert.ok(/try \{[\s\S]*reportOrganisationRules[\s\S]*\} catch/.test(bin));
  ['tenant-rules', 'platform-floors', 'interpretTenantRules'].forEach((w) => assert.ok(bin.indexOf(w) === -1, w));
  const pkg = readRoot('src/enforcement/governance-package.js');
  assert.ok(pkg.indexOf('interpretTenantRules') === -1);
  assert.ok(pkg.indexOf('loadPlatformFloors') === -1);
});
test('T70 the exports exist and the DoR lookup helper is shared', () => {
  assert.strictEqual(typeof gp.reportOrganisationRules, 'function');
  assert.strictEqual(typeof gp.checkHGates, 'function');
  assert.strictEqual(typeof wc.judgeRuleBytes, 'function');
  assert.strictEqual(typeof wc.loadWorkingCopyRules, 'function');
  assert.strictEqual(typeof gp.findDorArtefact, 'function');
  assert.ok(gp.checkHGates.toString().indexOf('findDorArtefact(') !== -1);
  assert.ok(gp.reportOrganisationRules.toString().indexOf('findDorArtefact(') !== -1);
  assert.strictEqual(gp.findDorArtefact('gac-t-two', inst()), path.join(inst(), 'artefacts', 'f', 'dor', 'gac-t-two-dor.md'));
  assert.strictEqual(gp.findDorArtefact('gac-t-nodor', inst()), null);
});
test('T71 the workflow is unchanged, and the selector tolerates CRLF', () => {
  const lines = readRoot('.github/workflows/assurance-gate.yml').split('\n');
  const at = lines.findIndex((l) => l.indexOf("'bin/skills', 'validate', '--story', storySlug, '--ci'") !== -1);
  assert.ok(at > 0);
  // the step that runs it keeps continue-on-error: true (found by content, not by line number)
  const stepStart = lines.map((l, i) => (/^\s*- name: /.test(l) && i < at ? i : -1)).filter((i) => i >= 0).pop();
  assert.ok(lines.slice(stepStart, at).some((l) => l.trim() === 'continue-on-error: true'));
  assert.ok(lines.join('\n').indexOf('organisation') === -1);
  const crlf = fs.readFileSync(path.join(ROOT, 'governance/check-list.json'), 'utf8').replace(/\r?\n/g, '\r\n');
  assert.deepStrictEqual(selectByEvidence(checkList(crlf)).map((e) => e.id), selectByEvidence(checkList(readRoot('governance/check-list.json'))).map((e) => e.id));
});
test('T72 control: the assertion fails when a sentence is missing', () => {
  const list = checkList(readRoot('governance/check-list.json'));
  const before = checkList(readRoot('tests/fixtures/gac-s10c3b/check-list-before.json'));
  const sel = selectByEvidence(list)[0];
  sel.ci.note = sel.ci.note.slice(0, sel.ci.note.length - SENTENCE.length);
  assert.throws(() => assertNotes(list, before));
});

// ═════════════════════════ Non-functional (N1 to N3) ═════════════════════════
test('N1 one report adds well under one second', () => {
  let slowest = 0;
  for (let i = 0; i < 20; i += 1) { const t = process.hrtime.bigint(); rep('gac-t-b', bytesOf(RAISED), FILE(LOWERED)); slowest = Math.max(slowest, Number(process.hrtime.bigint() - t) / 1e6); }
  assert.ok(slowest < 1000, 'slowest ' + slowest + ' ms');
});
test('N2 no file text and no network', () => {
  const outputs = [];
  [[bytesOf(CANARY), FILE(CANARY)], [bytesOf(MALFORMED), FILE(CANARY)], [bytesOf(CANARY), NONE], [bytesOf('{ CANARY-KEY'), FILE('{ NOTE-CANARY')],
    [{ outcome: 'too-large' }, FILE('{ CANARY-KEY')], [bytesOf(MALFORMED), FILE(LINEBREAK)]].forEach((row) => outputs.push(rep('gac-t-b', row[0], row[1]).r.stderr));
  outputs.push(rep('gac-t-b', {}, FILE(CANARY), null).r.stderr);
  outputs.push(runCi('gac-t-signed', { base: 'canary', head: FILE(CANARY) }).stderr);
  outputs.forEach((o) => { assert.ok(!/NOTE-CANARY|CANARY-KEY/.test(o), o); });
  outputs.join('\n').split('\n').forEach((l) => assert.ok(l.indexOf(P) === 0 || l === ''));
  assert.strictEqual(networkCalls, 0);
});
test('N3 the first line names the version judged and its hash, equal across surfaces', () => {
  const x = rep('gac-t-b', bytesOf(RAISED), FILE(LOWERED));
  assert.strictEqual(x.lines[0], ver('base', 'origin/main', R));
  assert.strictEqual(R, hashRuleText(RAISED));
  setHead(FILE(RAISED));
  const env = Object.assign({}, process.env); NAMED.forEach((k) => { delete env[k]; });
  const r = spawnSync(process.execPath, [path.join(inst(), 'bin', 'skills'), 'validate', 'artefacts/f/dor/gac-t-b-dor.md', 'definition-of-ready'], { cwd: inst(), env, encoding: 'utf8' });
  const m = /Organisation rules judged: working copy governance\/tenant-rules\.json hash ([0-9a-f]{64})\./.exec(r.stderr || '');
  assert.ok(m, r.stderr);
  const y = rep('gac-t-b', {}, FILE(RAISED), null);
  assert.strictEqual(y.lines[0], LOCAL_FIRST('checked-out', m[1]));
});

// ═════════════════════════ Run ═════════════════════════
let passed = 0; let failed = 0;
tests.forEach((t) => {
  try { t.fn(); passed += 1; console.log('  ok   ' + t.name); } catch (err) { failed += 1; console.log('  FAIL ' + t.name + '\n       ' + String((err && err.message) || err).split('\n').join('\n       ')); }
});
console.log('[gac-s10c3b] ' + passed + ' passed, ' + failed + ' failed (' + ((Date.now() - T0) / 1000).toFixed(1) + ' s)');
process.exit(failed ? 1 : 0);
