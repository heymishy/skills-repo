'use strict';
// check-gac-s10c1b-cli-thresholds.js
// gac-s10c1b: the command line (gate-advance and validate) judges an organisation's raised minimums from the working copy file
// governance/tenant-rules.json, says plainly what it judged, fails closed on a file it cannot read or understand, and is
// advisory for an organisation's own rules. Drives the real gateAdvance, the real bin/skills (in process and as a child
// process), and the real validator. Plain Node, no framework. Run: node tests/check-gac-s10c1b-cli-thresholds.js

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
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');

// The network guard: nothing in these tests may reach the network.
let networkCalls = 0;
['request', 'get'].forEach((fn) => { http[fn] = () => { networkCalls += 1; throw new Error('network call blocked'); }; https[fn] = http[fn]; });
net.connect = () => { networkCalls += 1; throw new Error('network call blocked'); };

// The recorder wraps validate BEFORE cli-gate-advance.js is loaded fresh (it binds validate at load).
const outerLoop = require(path.join(ROOT, 'src/enforcement/cli-outer-loop.js'));
const realValidate = outerLoop.validate;
const valCalls = [];
outerLoop.validate = function (p, g, r, c, s) {
  const result = realValidate.apply(null, arguments);
  valCalls.push({ path: p, gate: g, repoRoot: r, context: c, settings: s, result, args: arguments.length });
  return result;
};
delete require.cache[require.resolve(path.join(ROOT, 'src/enforcement/cli-gate-advance.js'))];
const { gateAdvance, stageDefaultFields } = require(path.join(ROOT, 'src/enforcement/cli-gate-advance.js'));
const { advance } = require(path.join(ROOT, 'src/enforcement/cli-advance.js'));
const { hashRuleText, interpretTenantRules } = require(path.join(ROOT, 'src/enforcement/tenant-rules.js'));
const platformFloors = require(path.join(ROOT, 'src/enforcement/platform-floors.js'));
const wc = require(path.join(ROOT, 'src/enforcement/working-copy-rules.js'));

const RAISED_PATH = path.join(ROOT, 'tests/fixtures/gac-s10c-tenant-rules-raised.json');
const RAISED = fs.readFileSync(RAISED_PATH, 'utf8');
const LF_FORM = fs.readFileSync(path.join(ROOT, 'tests/fixtures/gac-s10c1b/rules/lf-form.json'), 'utf8').replace(/\r\n/g, '\n');
const CANARY_FILE = fs.readFileSync(path.join(ROOT, 'tests/fixtures/gac-s10c1b/rules/note-canary.json'), 'utf8');

const ADVISORY = 'Advisory: the command line judges your working copy file; the web judges the default branch file.';
const NO_FILE = 'No rule file in this working copy; the platform values apply. The web judges the default branch file.';
const JUDGED_RE = /^Organisation rules judged: working copy governance\/tenant-rules\.json hash ([0-9a-f]{64})\.$/m;
const lineCount = (text, line) => String(text).split('\n').filter((l) => l === line).length;

// ── Fixture builder: a mini repository root ──────────────────────────────────
const gwt = (n) => '**AC' + n + ':** Given a, When b, Then c.';
function story(title, acLines) {
  return ['# ' + title, '## Benefit Linkage', 'Metric 1 moves.', '## Architecture Constraints', 'ADR-013 applies.', '## Dependencies', '**Upstream:** none',
    '## Acceptance Criteria'].concat(acLines, ['## Out of Scope', 'Switching checks to blocking.', '## Complexity Rating', '**Rating:** 2', '**Scope stability:** Stable', '']).join('\n');
}
const STORIES = {
  'story-a': story('Story A', [gwt(1), gwt(2), gwt(3)]),
  'story-b': story('Story B', [gwt(1), '**AC2:** The list is shown.', gwt(3), gwt(4)]),
  'story-c': story('Story C', [gwt(1), gwt(2), gwt(3), gwt(4)]),
  'story-d': story('Story D', [gwt(1), gwt(2)]),
};
const acCount = (id) => (STORIES[id].match(/\*\*AC\d+:\*\*/g) || []).length;
const dorFor = (id) => ['# DoR', '**schemaDepends:** []', '**Story reference:** artefacts/f1/stories/' + id + '.md',
  '**Test plan reference:** artefacts/f1/test-plans/' + id + '-test-plan.md', '**Review artefact:** artefacts/f1/review/' + id + '-review-1.md', ''].join('\n');
const planFor = (id) => '# Test plan\n**Story reference:** artefacts/f1/stories/' + id + '.md\n## AC Coverage\n' +
  Array.from({ length: acCount(id) }, (_, i) => 'AC' + (i + 1)).join(' ') + '\n';

const DISCOVERY = ['## Problem Statement', '', 'Real problem text.', '', '## Who It Affects', '', 'Operators.', '', '## Why Now', '', 'Because reasons.', '',
  '## MVP Scope', '', 'Bounded list.', '', '## Out of Scope', '', 'Item A.', '', '## Approved By', '', 'Hamish King - Founder - 2026-07-29', ''].join('\n');
const BENEFIT = ['## Tier 1: Product Metrics', '', '### Metric 1: Example', '', '| Field | Value |', '|-------|-------|', '| **What we measure** | Time |',
  '| **Baseline** | 10 minutes |', '| **Target** | Under 5 minutes |', '| **Measurement method** | Weekly export |', ''].join('\n');
const DOD = ['## AC Coverage', '', '| AC | Satisfied? | Evidence | Verification method | Deviation |', '|----|-----------|----------|---------------------|-----------|',
  '| AC1 | ✅ | Test T1 | automated test | None |', ''].join('\n');

const tmpDirs = [];
function mkTmp(prefix) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s10c1b-' + prefix + '-'));
  tmpDirs.push(d);
  return d;
}
process.on('exit', () => { tmpDirs.forEach((d) => { try { fs.rmSync(d, { recursive: true, force: true }); } catch (_) { /* ignore */ } }); });

function put(root, rel, content) {
  const abs = path.join(root, ...rel.split('/'));
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content);
}

function buildRoot(root) {
  const mk = (id, extra) => Object.assign({ id, reviewStatus: 'passed', testPlan: { status: 'written' } }, extra || {});
  put(root, '.github/pipeline-state.json', JSON.stringify({
    schemaVersion: '1',
    features: [{ slug: 'f1', stories: [mk('story-a'), mk('story-b'), mk('story-c'), mk('story-d'), mk('story-e', { dorStatus: 'signed-off' }), mk('story-f', { prStatus: 'merged' })] }],
  }, null, 2));
  Object.keys(STORIES).forEach((id) => {
    put(root, 'artefacts/f1/stories/' + id + '.md', STORIES[id]);
    put(root, 'artefacts/f1/dor/' + id + '-dor.md', dorFor(id));
    put(root, 'artefacts/f1/test-plans/' + id + '-test-plan.md', planFor(id));
    put(root, 'artefacts/f1/review/' + id + '-review-1.md', 'No findings.\n');
  });
  put(root, 'artefacts/f1/discovery.md', DISCOVERY);
  put(root, 'artefacts/f1/benefit-metric.md', BENEFIT);
  put(root, 'artefacts/f1/dod.md', DOD);
  // test-plan-complete passes on its own story A pair
  put(root, 'artefacts/f1/tp-a.md', '**Story reference:** artefacts/f1/stories/story-a.md\n## AC Coverage\nAC1 - T1\nAC2 - T2\nAC3 - T3\n');
  // branch-complete record for story-e
  put(root, 'governance/inner-loop-artefacts.json', read('governance/inner-loop-artefacts.json'));
  const innerLoopArtefacts = {};
  JSON.parse(read('governance/inner-loop-artefacts.json')).artefacts.forEach((a) => {
    innerLoopArtefacts[a.id] = 'artefacts/f1/' + a.folder + '/story-e' + a.suffix;
    put(root, innerLoopArtefacts[a.id], '# Record for story story-e\n');
  });
  put(root, 'artefacts/f1/branch-record.json', JSON.stringify({ storyId: 'story-e', prUrl: 'https://github.com/x/y/pull/1', verifyStatus: 'passed', innerLoopArtefacts }));
}

function newRoot(ruleState, ruleText) {
  const root = mkTmp('root');
  buildRoot(root);
  setRule(root, ruleState, ruleText);
  return root;
}

// ruleState: 'none' | 'file' (ruleText) | 'dir'
function setRule(root, ruleState, ruleText) {
  const abs = path.join(root, 'governance', 'tenant-rules.json');
  fs.rmSync(abs, { recursive: true, force: true });
  if (ruleState === 'file') put(root, 'governance/tenant-rules.json', ruleText);
  if (ruleState === 'dir') fs.mkdirSync(abs, { recursive: true });
}

const stateBytes = (root) => fs.readFileSync(path.join(root, '.github', 'pipeline-state.json'));
const stripClock = (text) => JSON.stringify(JSON.parse(text), (k, v) => (/At$/.test(k) || k === 'updatedAt' ? undefined : v));

// What each gate runs on, and the fields it may write.
const GATES = {
  'definition-complete': { path: (id) => 'artefacts/f1/stories/' + id + '.md', story: 'story-a', fields: ['stage=definition-complete'] },
  'dor-signed-off': { path: (id) => 'artefacts/f1/dor/' + id + '-dor.md', story: 'story-b', fields: ['dorStatus=signed-off'] },
  'discovery-approved': { path: () => 'artefacts/f1/discovery.md', story: 'story-a', fields: ['stage=discovery-approved'] },
  'benefit-metric-active': { path: () => 'artefacts/f1/benefit-metric.md', story: 'story-a', fields: ['stage=benefit-metric-active'] },
  'test-plan-complete': { path: () => 'artefacts/f1/tp-a.md', story: 'story-a', fields: ['stage=test-plan-complete'] },
  'branch-complete': { path: () => 'artefacts/f1/branch-record.json', story: 'story-e', fields: ['stage=branch-complete'] },
  'definition-of-done': { path: () => 'artefacts/f1/dod.md', story: 'story-f', fields: ['stage=definition-of-done'] },
};
const NON_THRESHOLD = ['discovery-approved', 'benefit-metric-active', 'test-plan-complete', 'branch-complete', 'definition-of-done'];

// Runs gateAdvance on a fresh root with the given rule file state; returns the result, the state before and after, the root.
async function run(gate, storyId, ruleState, ruleText) {
  const root = newRoot(ruleState, ruleText);
  const g = GATES[gate];
  const sid = storyId || g.story;
  const before = stateBytes(root);
  const result = await gateAdvance('f1', sid, gate, g.path(sid), g.fields, root);
  return { result, root, before, after: stateBytes(root), unchanged: Buffer.compare(before, stateBytes(root)) === 0 };
}

// ── Site 4: a temporary install of the command ───────────────────────────────
let installDir = null;
function install() {
  if (installDir) return installDir;
  installDir = mkTmp('install');
  const copy = (rel) => fs.cpSync(path.join(ROOT, rel), path.join(installDir, rel), { recursive: true });
  ['bin', 'src/enforcement', 'src/sync', 'governance'].forEach(copy);
  put(installDir, 'package.json', read('package.json'));
  buildRoot(installDir);
  return installDir;
}
const GUARD_PRELOAD_BODY = "var h=require('http'),s=require('https'),n=require('net'),fs=require('fs');var c=0;" +
  "function b(){c++;fs.writeFileSync(process.env.GUARD_FILE,String(c));throw new Error('network call blocked');}" +
  "h.request=h.get=s.request=s.get=n.connect=b;";
function skills(args, extraEnv, preload) {
  const dir = install();
  const argv = preload ? ['-r', preload].concat([path.join(dir, 'bin', 'skills')], args) : [path.join(dir, 'bin', 'skills')].concat(args);
  const env = Object.assign({}, process.env, { NODE_ENV: 'test', NODE_PATH: path.join(ROOT, 'node_modules') }, extraEnv || {});
  delete env.INTERNAL_SYNC_URL;
  const r = spawnSync(process.execPath, argv, { cwd: os.tmpdir(), encoding: 'utf8', env });
  return { code: r.status, stdout: r.stdout, stderr: r.stderr };
}
const validateCmd = (id, gate) => (gate === 'definition-complete'
  ? ['validate', 'artefacts/f1/stories/' + id + '.md', 'definition-complete']
  : ['validate', 'artefacts/f1/dor/' + id + '-dor.md', 'definition-of-ready']);

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const MALFORMED = [
  ['not valid JSON', '{ not json'],
  ['the file is empty', ''],
  ['the file is not a JSON object', '[]'],
  ['schemaVersion is missing or not 1 or 2', '{"CANARY-KEY":1}'],
  ['the file holds a forbidden key', '{"schemaVersion":1,"__proto__":{"x":1}}'],
  ['the file holds a duplicate key', '{"schemaVersion":1,"a":1,"a":2}'],
  ['the file is over 10240 bytes', '{"schemaVersion":1,"note":"' + 'x'.repeat(10300) + '"}'],
];

// ── AC1 to AC3: the raised file changes the verdict ─────────────────────────
test('T1 definition-complete, story A, raised file: refused, state unchanged, the count text', async () => {
  const r = await run('definition-complete', 'story-a', 'file', RAISED);
  assert.notStrictEqual(r.result.exitCode, 0);
  assert.ok(r.unchanged, 'state file bytes must be identical');
  assert.ok(r.result.stderr.includes('DEFINITION_COMPLETE FAIL: minimum 4 ACs required, found 3'), r.result.stderr);
});
test('T2 the refusal carries the validator exit code and nothing on stdout', async () => {
  const r = await run('definition-complete', 'story-a', 'file', RAISED);
  assert.strictEqual(r.result.exitCode, 11);
  assert.strictEqual(r.result.stdout, '');
});
test('T3 dor-signed-off, story B, raised file: refused with the Given/When/Then text', async () => {
  const r = await run('dor-signed-off', 'story-b', 'file', RAISED);
  assert.notStrictEqual(r.result.exitCode, 0);
  assert.ok(r.unchanged);
  assert.ok(r.result.stderr.includes('H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)'), r.result.stderr);
});
test('T4 control: story A passes definition-complete with no file and the state advances', async () => {
  const r = await run('definition-complete', 'story-a', 'none');
  assert.strictEqual(r.result.exitCode, 0, r.result.stderr);
  assert.ok(!r.unchanged);
});
test('T5 control: story B passes dor-signed-off with no file and the state advances', async () => {
  const r = await run('dor-signed-off', 'story-b', 'none');
  assert.strictEqual(r.result.exitCode, 0, r.result.stderr);
  assert.ok(!r.unchanged);
});

// ── AC4: the five other gates never read the file ───────────────────────────
const strippedState = (r) => stripClock(r.after.toString('utf8'));
NON_THRESHOLD.forEach((gate, gi) => {
  [['missing', 'none', null], ['unreadable (a folder)', 'dir', null], ['malformed', 'file', 'not json']].forEach((row, ri) => {
    test('T' + (6 + gi * 3 + ri) + ' ' + gate + ' with the file ' + row[0] + ' equals the no-file result', async () => {
      const base = await run(gate, null, 'none');
      assert.strictEqual(base.result.exitCode, 0, gate + ' baseline must pass: ' + base.result.stderr);
      assert.ok(!/Advisory:|Organisation rules judged|No rule file/.test(base.result.stderr), 'a non-threshold gate prints none of the lines');
      if (row[1] === 'none') return;
      const r = await run(gate, null, row[1], row[2]);
      assert.deepStrictEqual(r.result, base.result);
      assert.strictEqual(strippedState(r), strippedState(base));
    });
  });
});

// ── AC5: context ─────────────────────────────────────────────────────────────
test('T21 branch-complete keeps its context whether or not a file is present', async () => {
  valCalls.length = 0;
  const withFile = await run('branch-complete', null, 'file', RAISED);
  const noFile = await run('branch-complete', null, 'none');
  const a = valCalls[0];
  const b = valCalls[1];
  assert.deepStrictEqual(a.context, b.context);
  assert.ok(a.context && a.context.storyIds.indexOf('story-e') !== -1 && a.context.featureFolder === 'f1', JSON.stringify(a.context));
  assert.deepStrictEqual(Object.keys(a.context).sort(), ['featureFolder', 'storyIds']);
  assert.strictEqual(a.settings, undefined);
  assert.deepStrictEqual(withFile.result, noFile.result);
});
test('T22 the definition of ready gate gets no context and the settings travel in the fifth parameter', async () => {
  valCalls.length = 0;
  await run('dor-signed-off', 'story-c', 'file', RAISED);
  const c = valCalls[0];
  assert.strictEqual(c.context, undefined);
  assert.strictEqual(c.settings.acceptanceCriteriaMinimum, 4);
  assert.strictEqual(c.settings.givenWhenThenMinimum, 4);
});

// ── AC6, AC7: the lines ──────────────────────────────────────────────────────
test('T23 no file, definition-complete: the no-file line, exit 0', async () => {
  const r = await run('definition-complete', 'story-a', 'none');
  assert.strictEqual(r.result.exitCode, 0);
  assert.strictEqual(lineCount(r.result.stderr, NO_FILE), 1);
});
test('T24 no file, dor-signed-off: the no-file line, exit 0', async () => {
  const r = await run('dor-signed-off', 'story-b', 'none');
  assert.strictEqual(r.result.exitCode, 0);
  assert.strictEqual(lineCount(r.result.stderr, NO_FILE), 1);
});
test('T25 no file, bin/skills validate definition-of-ready: the no-file line on the process stderr', () => {
  setRule(install(), 'none');
  const r = skills(validateCmd('story-b', 'dor'));
  assert.strictEqual(r.code, 0, r.stderr);
  assert.strictEqual(lineCount(r.stderr, NO_FILE), 1, r.stderr);
});
[
  ['T26', 'definition-complete', 'story-a', false], ['T27', 'dor-signed-off', 'story-c', true],
].forEach((row) => {
  test(row[0] + ' valid file at site 3, ' + row[1] + ' (' + (row[3] ? 'pass' : 'fail') + '): the judged line with the hash', async () => {
    const r = await run(row[1], row[2], 'file', RAISED);
    assert.strictEqual(r.result.exitCode === 0, row[3], r.result.stderr);
    const m = JUDGED_RE.exec(r.result.stderr);
    assert.ok(m, r.result.stderr);
    assert.strictEqual(m[1], hashRuleText(RAISED));
    assert.strictEqual(r.result.stderr.split('\n').filter((l) => JUDGED_RE.test(l)).length, 1);
  });
});
[['T28', 'story-b', false], ['T29', 'story-c', true]].forEach((row) => {
  test(row[0] + ' valid file at site 4 (' + (row[2] ? 'pass' : 'fail') + '): the judged line with the hash', () => {
    setRule(install(), 'file', RAISED);
    const r = skills(validateCmd(row[1], 'dor'));
    assert.strictEqual(r.code === 0, row[2], r.stderr);
    const m = JUDGED_RE.exec(r.stderr);
    assert.ok(m, r.stderr);
    assert.strictEqual(m[1], hashRuleText(RAISED));
  });
});

// ── AC8: the hash ────────────────────────────────────────────────────────────
const independentHash = (lf) => crypto.createHash('sha256').update(Buffer.from(lf, 'utf8')).digest('hex');
const printedHash = (r) => { const m = JUDGED_RE.exec(r.result.stderr); assert.ok(m, r.result.stderr); return m[1]; };
test('T30 LF and CRLF forms print the same hash, equal to the independent one and to gac-s10a1', async () => {
  const crlf = LF_FORM.replace(/\n/g, '\r\n');
  assert.ok(crlf.indexOf('\r\n') !== -1 && LF_FORM.indexOf('\r') === -1);
  const lf = await run('definition-complete', 'story-a', 'file', LF_FORM);
  const cr = await run('definition-complete', 'story-a', 'file', crlf);
  const expected = independentHash(LF_FORM);
  assert.strictEqual(printedHash(lf), printedHash(cr));
  assert.strictEqual(printedHash(lf), expected);
  assert.strictEqual(expected, hashRuleText(LF_FORM));
  assert.strictEqual(expected, interpretTenantRules(LF_FORM, platformFloors.loadPlatformFloors().floors, platformFloors.loadPlatformFloors().platformModes).hash);
});
test('T31 a byte order mark form prints the same hash', async () => {
  const bom = await run('definition-complete', 'story-a', 'file', '﻿' + LF_FORM);
  assert.strictEqual(printedHash(bom), independentHash(LF_FORM));
});
test('T32 different content prints a different hash', async () => {
  const a = await run('definition-complete', 'story-a', 'file', RAISED);
  const b = await run('definition-complete', 'story-a', 'file', RAISED.replace('4', '5'));
  assert.notStrictEqual(printedHash(a), printedHash(b));
});

// ── AC9: unreadable ──────────────────────────────────────────────────────────
const NOT_A_FILE = 'Rule file governance/tenant-rules.json could not be read: not-a-file.';
const READ_FAILED = 'Rule file governance/tenant-rules.json could not be read: read-failed.';
function assertFailClosedMessage(r, message) {
  assert.notStrictEqual(r.result.exitCode, 0);
  assert.ok(r.unchanged, 'state file must be unchanged');
  assert.strictEqual(r.result.stdout, '');
  assert.strictEqual(lineCount(r.result.stderr, message), 1, r.result.stderr);
  assert.ok(!/\n\s+at /.test(r.result.stderr) && r.result.stderr.indexOf(os.tmpdir()) === -1, 'no stack trace and no absolute path');
}
test('T33 the rule path is a folder: fails closed with the not-a-file message', async () => {
  const r = await run('definition-complete', 'story-a', 'dir');
  assertFailClosedMessage(r, NOT_A_FILE);
  assert.strictEqual(r.result.stderr, ADVISORY + '\n' + NOT_A_FILE);
});
test('T34 a permission error (readFileSync stubbed) fails closed with the read-failed message', async () => {
  const root = newRoot('file', RAISED);
  const target = path.join(root, 'governance', 'tenant-rules.json');
  const real = fs.readFileSync;
  fs.readFileSync = function (p) {
    if (path.resolve(String(p)) === path.resolve(target)) { const e = new Error('EACCES: permission denied'); e.code = 'EACCES'; throw e; }
    return real.apply(fs, arguments);
  };
  let result;
  const before = stateBytes(root);
  try { result = await gateAdvance('f1', 'story-a', 'definition-complete', 'artefacts/f1/stories/story-a.md', ['stage=definition-complete'], root); } finally { fs.readFileSync = real; }
  assertFailClosedMessage({ result, unchanged: Buffer.compare(before, stateBytes(root)) === 0 }, READ_FAILED);
  assert.strictEqual(result.stderr, ADVISORY + '\n' + READ_FAILED);
});
test('T35 the rule path is a folder at site 4: non-zero exit and the message on the process stderr', () => {
  setRule(install(), 'dir');
  const r = skills(validateCmd('story-a', 'definition-complete'));
  assert.notStrictEqual(r.code, 0);
  assert.strictEqual(lineCount(r.stderr, NOT_A_FILE), 1, r.stderr);
  assert.ok(!/validate OK/.test(r.stdout));
});

// ── AC10: malformed ──────────────────────────────────────────────────────────
MALFORMED.forEach((row, i) => {
  test('T' + (36 + i) + ' malformed (' + row[0] + '): fails closed, no platform value substituted, reason text, nothing echoed', async () => {
    const r = await run('definition-complete', 'story-a', 'file', row[1]);
    assert.notStrictEqual(r.result.exitCode, 0, 'story A passes at the platform values, so exit 0 would mean a substitution');
    assert.ok(r.unchanged);
    assert.ok(r.result.stderr.indexOf('Rule file governance/tenant-rules.json') !== -1, r.result.stderr);
    assert.ok(r.result.stderr.indexOf(row[0]) !== -1, r.result.stderr);
    assert.ok(r.result.stderr.indexOf('CANARY-KEY') === -1);
  });
});
test('T43 malformed, dor-signed-off: fails closed with the duplicate key reason', async () => {
  const r = await run('dor-signed-off', 'story-c', 'file', MALFORMED[5][1]);
  assert.notStrictEqual(r.result.exitCode, 0);
  assert.ok(r.unchanged);
  assert.ok(r.result.stderr.indexOf('the file holds a duplicate key') !== -1);
});
test('T44 malformed at site 4: non-zero exit, the reason, no validate OK', () => {
  setRule(install(), 'file', '{ not json');
  const r = skills(validateCmd('story-c', 'dor'));
  assert.notStrictEqual(r.code, 0);
  assert.ok(r.stderr.indexOf('not valid JSON') !== -1, r.stderr);
  assert.ok(!/validate OK/.test(r.stdout));
});

// ── AC11: the advisory sentence in every state ──────────────────────────────
[
  ['T45', 'definition-complete', 'file', 'story-c', 0], ['T46', 'definition-complete', 'file', 'story-a', 1],
  ['T47', 'definition-complete', 'none', 'story-a', 0], ['T48', 'definition-complete', 'none', 'story-d', 1],
  ['T49', 'dor-signed-off', 'file', 'story-c', 0], ['T50', 'dor-signed-off', 'file', 'story-b', 1],
  ['T51', 'dor-signed-off', 'none', 'story-b', 0], ['T52', 'dor-signed-off', 'none', 'story-d', 1],
].forEach((row) => {
  test(row[0] + ' advisory sentence at site 3: ' + row[1] + ', ' + row[2] + ', ' + row[3], async () => {
    const r = await run(row[1], row[3], row[2] === 'file' ? 'file' : 'none', RAISED);
    assert.strictEqual(r.result.exitCode === 0, row[4] === 0, r.result.stderr);
    assert.strictEqual(lineCount(r.result.stderr, ADVISORY), 1, r.result.stderr);
  });
});
[
  ['T53', 'file', 'story-c', 0], ['T54', 'file', 'story-b', 1], ['T55', 'none', 'story-b', 0], ['T56', 'none', 'story-d', 1],
].forEach((row) => {
  test(row[0] + ' advisory sentence at site 4: definition-of-ready, ' + row[1] + ', ' + row[2], () => {
    setRule(install(), row[1] === 'file' ? 'file' : 'none', RAISED);
    const r = skills(validateCmd(row[2], 'dor'));
    assert.strictEqual(r.code === 0, row[3] === 0, r.stderr);
    assert.strictEqual(lineCount(r.stderr, ADVISORY), 1, r.stderr);
  });
});
test('T56a the advisory sentence is also printed when failing closed (folder and malformed, both sites)', async () => {
  const folder = await run('dor-signed-off', 'story-c', 'dir');
  const bad = await run('definition-complete', 'story-a', 'file', '{ not json');
  assert.strictEqual(lineCount(folder.result.stderr, ADVISORY), 1);
  assert.strictEqual(lineCount(bad.result.stderr, ADVISORY), 1);
  setRule(install(), 'dir');
  assert.strictEqual(lineCount(skills(validateCmd('story-c', 'dor')).stderr, ADVISORY), 1);
  setRule(install(), 'file', '{ not json');
  assert.strictEqual(lineCount(skills(validateCmd('story-c', 'dor')).stderr, ADVISORY), 1);
});
test('T57 both lines come before the validator text and never go to stdout', async () => {
  const fail = await run('definition-complete', 'story-a', 'file', RAISED);
  const pass = await run('definition-complete', 'story-c', 'file', RAISED);
  assert.strictEqual(fail.result.stdout, '');
  const s = fail.result.stderr;
  const at = s.indexOf('DEFINITION_COMPLETE FAIL');
  assert.ok(at > s.indexOf(ADVISORY) && s.indexOf(ADVISORY) > s.search(JUDGED_RE) && s.search(JUDGED_RE) >= 0, s);
  assert.ok(pass.result.stdout.indexOf('Advisory') === -1 && pass.result.stdout.indexOf('Organisation rules judged') === -1);
});

// ── AC12: the frozen fixture replayed, no file ───────────────────────────────
const FROZEN = JSON.parse(read('tests/fixtures/gac-s10a-old-verdicts.json').replace(/^﻿/, '').replace(/\r\n/g, '\n'));
const fileHash = (rel) => hashRuleText(fs.readFileSync(path.join(ROOT, ...rel.split('/'))));
function matchingEntries() {
  assert.ok(!fs.existsSync(path.join(ROOT, 'governance', 'tenant-rules.json')), 'the platform checkout must not hold its own governance/tenant-rules.json: the replay would judge it');
  return FROZEN.entries.filter((e) => {
    const abs = (rel) => path.join(ROOT, ...rel.split('/'));
    if (!fs.existsSync(abs(e.dorPath)) || !fs.existsSync(abs(e.storyPath))) return false;
    if (fileHash(e.dorPath) !== e.dorSha256 || fileHash(e.storyPath) !== e.storySha256) return false;
    const deps = e.dependencies || {};
    return Object.keys(deps).every((rel) => (fs.existsSync(abs(rel)) ? fileHash(rel) : 'absent') === deps[rel]);
  });
}
const stripLines = (s) => String(s).split('\n').filter((l) => l !== ADVISORY && l !== NO_FILE).join('\n');
const endsWithRecorded = (got, recorded) => stripLines(got).endsWith(recorded);

// Speed: each replay call used to parse the 2.3 MB real pipeline state file again (about 65 times). The replay story id exists nowhere in that
// file, so the calls need only the answer "feature not found". While they run, a read of the real state file returns the same state with an
// empty features list, after the test has asserted that the real file holds no feature with the replay id. Every other read passes through.
const REPLAY_SLUG = 'gac-s10c1b-replay-none';
const REAL_STATE_PATH = path.join(ROOT, '.github', 'pipeline-state.json');
const REAL_READ = fs.readFileSync;
// The replay calls name their story 's': a story with that id or slug anywhere in the real state would also change the answer.
const hasStoryNamed = (node, name) => !!node && typeof node === 'object' && (Array.isArray(node) ? node.some((x) => hasStoryNamed(x, name)) : ((node.id === name || node.slug === name) && !('features' in node)) || Object.keys(node).some((k) => k !== 'features' && hasStoryNamed(node[k], name)));
async function withReducedState(fn) {
  const real = fs.readFileSync;
  const realState = JSON.parse(real.call(fs, REAL_STATE_PATH, 'utf8'));
  const clash = (realState.features || []).filter((f) => f && (f.slug === REPLAY_SLUG || f.id === REPLAY_SLUG));
  assert.strictEqual(clash.length, 0, 'the real pipeline state holds a feature named ' + REPLAY_SLUG + ': the replay would judge it');
  assert.ok(!(realState.features || []).some((f) => hasStoryNamed(f.stories || f.epics || [], 's')), 'the real pipeline state holds a story with id or slug s: the replay would judge it');
  const reduced = JSON.stringify(Object.assign({}, realState, { features: [] }));
  fs.readFileSync = function (p, opts) {
    if (typeof p === 'string' && path.resolve(p) === REAL_STATE_PATH) {
      const enc = typeof opts === 'string' ? opts : (opts && opts.encoding);
      return enc ? reduced : Buffer.from(reduced, 'utf8');
    }
    return real.apply(fs, arguments);
  };
  try { return await fn(); } finally { fs.readFileSync = real; }
}
const assertReadRestored = () => assert.strictEqual(fs.readFileSync, REAL_READ, 'the read intercept was not removed');

test('T58 site 3 replay, no file, every failing entry equals the fixture', async () => {
  const m = matchingEntries();
  const failing = [];
  m.forEach((e) => {
    if (e.dorVerdict.exitCode !== 0) failing.push({ gate: 'dor-signed-off', p: e.dorPath, v: e.dorVerdict });
    if (e.definitionCompleteVerdict.exitCode !== 0) failing.push({ gate: 'definition-complete', p: e.storyPath, v: e.definitionCompleteVerdict });
  });
  assert.ok(m.length >= 40 && failing.filter((f) => /^H2 FAIL/.test(f.v.stderr)).length >= 5, 'matching ' + m.length);
  await withReducedState(async () => {
    for (const f of failing) {
      const r = await gateAdvance(REPLAY_SLUG, 's', f.gate, f.p, [], ROOT);
      assert.strictEqual(r.exitCode, f.v.exitCode, f.p + ' ' + f.gate);
      assert.ok(endsWithRecorded(r.stderr, f.v.stderr), f.p + ' ' + f.gate + ': ' + r.stderr);
    }
  });
  assertReadRestored();
});
test('T59 site 3 replay, no file, every passing entry reaches advance and writes nothing', async () => {
  const m = matchingEntries();
  const stateFile = path.join(ROOT, '.github', 'pipeline-state.json');
  const before = fs.readFileSync(stateFile);
  let n = 0;
  await withReducedState(async () => {
    for (const e of m) {
      const rows = [['dor-signed-off', e.dorPath, e.dorVerdict], ['definition-complete', e.storyPath, e.definitionCompleteVerdict]];
      for (const row of rows) {
        if (row[2].exitCode !== 0) continue;
        n += 1;
        // gasb-s1: a passing gate with no fields now hands advance() the gate's own stage field
        const direct = advance(REPLAY_SLUG, 's', stageDefaultFields(row[0], []), ROOT);
        const r = await gateAdvance(REPLAY_SLUG, 's', row[0], row[1], [], ROOT);
        assert.strictEqual(r.exitCode, direct.exitCode, row[1]);
        assert.strictEqual(stripLines(r.stderr), direct.stderr, row[1]);
      }
    }
  });
  assert.ok(n > 0);
  assertReadRestored();
  assert.strictEqual(Buffer.compare(before, fs.readFileSync(stateFile)), 0);
});
test('T60 site 4 replay in process, no file, every entry equals the fixture', () => {
  const m = matchingEntries();
  const skillsPath = path.join(ROOT, 'bin', 'skills');
  const realExit = process.exit;
  const realOut = process.stdout.write;
  const realErr = process.stderr.write;
  function runSkills(p, gate) {
    let out = '';
    let err = '';
    let code = null;
    process.argv = ['node', skillsPath, 'validate', p, gate];
    process.exit = (c) => { const e = new Error('exit'); e.exitCode = c; throw e; };
    process.stdout.write = (s) => { out += s; return true; };
    process.stderr.write = (s) => { err += s; return true; };
    delete require.cache[skillsPath];
    try { require(skillsPath); } catch (e) { if (e && e.message === 'exit') code = e.exitCode; else throw e; } finally {
      process.exit = realExit; process.stdout.write = realOut; process.stderr.write = realErr;
    }
    return { code, out, err };
  }
  const argv = process.argv;
  try {
    m.forEach((e) => {
      [['definition-of-ready', e.dorPath, e.dorVerdict], ['definition-complete', e.storyPath, e.definitionCompleteVerdict]].forEach((row) => {
        const r = runSkills(row[1], row[0]);
        assert.strictEqual(r.code, row[2].exitCode, row[1]);
        if (row[2].exitCode === 0) assert.ok(/validate OK/.test(r.out), row[1]);
        else assert.ok(endsWithRecorded(r.err.replace(/\n$/, ''), row[2].stderr), row[1] + ': ' + r.err);
      });
    });
  } finally { process.argv = argv; process.exit = realExit; process.stdout.write = realOut; process.stderr.write = realErr; }
});
test('T61 five entries through the real bin/skills process (first two failing H2, first three passing)', () => {
  const m = matchingEntries();
  const failing = m.filter((e) => e.dorVerdict.exitCode === 2).slice(0, 2);
  const passing = m.filter((e) => e.dorVerdict.exitCode === 0).slice(0, 3);
  assert.strictEqual(failing.length, 2);
  assert.strictEqual(passing.length, 3);
  const base = path.join(ROOT, 'bin', 'skills');
  const run1 = (e) => spawnSync(process.execPath, [base, 'validate', e.dorPath, 'definition-of-ready'], { cwd: ROOT, encoding: 'utf8', env: Object.assign({}, process.env, { NODE_ENV: 'test' }) });
  failing.forEach((e) => { const r = run1(e); assert.strictEqual(r.status, e.dorVerdict.exitCode); assert.ok(endsWithRecorded(r.stderr.replace(/\n$/, ''), e.dorVerdict.stderr), r.stderr); });
  passing.forEach((e) => { const r = run1(e); assert.strictEqual(r.status, 0, r.stderr); assert.ok(/validate OK/.test(r.stdout)); });
});

// ── AC13: the web and the command line judge the same file the same way ──────
test('T62 the web path and the command line path give the same failing check, naming 4', async () => {
  const platform = platformFloors.loadPlatformFloors();
  const interpreted = interpretTenantRules(RAISED, platform.floors, platform.platformModes);
  const root = newRoot('file', RAISED);
  const dorAbs = path.join(root, 'artefacts/f1/dor/story-b-dor.md');
  const web = realValidate(dorAbs, 'dor-signed-off', root, undefined, interpreted.settings);
  valCalls.length = 0;
  await gateAdvance('f1', 'story-b', 'dor-signed-off', 'artefacts/f1/dor/story-b-dor.md', ['dorStatus=signed-off'], root);
  const cli = valCalls[0].result;
  const fw = web.checks.filter((c) => c.result === 'fail');
  const fc = cli.checks.filter((c) => c.result === 'fail');
  assert.strictEqual(fw.length, 1);
  assert.deepStrictEqual(fc.map((c) => [c.name, c.detail]), fw.map((c) => [c.name, c.detail]));
  assert.strictEqual(fc[0].name, 'H2');
  assert.ok(/4/.test(fc[0].detail), fc[0].detail);
});

// ── AC14: the check list ─────────────────────────────────────────────────────
const checkListEntriesCiting = (file) => {
  const out = [];
  (function walk(o) {
    if (o && typeof o === 'object') {
      if (o.file === file && o.line) out.push(o);
      Object.keys(o).forEach((k) => walk(o[k]));
    }
  })(JSON.parse(read('governance/check-list.json')));
  return out;
};
const cited = (text, entries) => entries.filter((e) => String(text).split(/\r?\n/)[e.line - 1] === undefined || String(text).split(/\r?\n/)[e.line - 1].indexOf(e.text) === -1);
const childOk = (args) => { const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', env: Object.assign({}, process.env, { NODE_ENV: 'test' }) }); return r; };
test('T63 scripts/check-gate-list.js passes', () => { const r = childOk(['scripts/check-gate-list.js']); assert.strictEqual(r.status, 0, r.stdout + r.stderr); });
test('T64 every check list entry citing cli-gate-advance.js points at the line it quotes', () => {
  const entries = checkListEntriesCiting('src/enforcement/cli-gate-advance.js');
  assert.ok(entries.length >= 8);
  assert.deepStrictEqual(cited(read('src/enforcement/cli-gate-advance.js'), entries), []);
});
test('T65 negative control: a blank line added at the top of cli-gate-advance.js breaks the quoted lines', () => {
  const entries = checkListEntriesCiting('src/enforcement/cli-gate-advance.js');
  assert.ok(cited('\n' + read('src/enforcement/cli-gate-advance.js'), entries).length > 0);
});
// The suite runs these three files itself, so nesting them here was a duplicate that cost about 5 seconds. By default this test checks they
// exist; set GAC_NESTED_CHECKS=1 (the switch tests/check-gac-s10c3a-base-rules-reader.js uses) to run them nested.
test('T66 the three sibling suites that run the check list still pass', () => {
  ['tests/check-gac-s1-check-list.js', 'tests/check-gav-s1-gate-advance-validation.js', 'tests/check-cli-outer-loop.js'].forEach((f) => {
    if (process.env.GAC_NESTED_CHECKS !== '1') { assert.ok(fs.existsSync(path.join(ROOT, f)), f + ' is missing'); return; }
    const r = childOk([f]);
    assert.strictEqual(r.status, 0, f + '\n' + r.stdout.slice(-600) + r.stderr.slice(-300));
  });
});
test('T67 the definition and definition of ready notes say the command line is advisory for an organisation\'s own rules', () => {
  const list = JSON.parse(read('governance/check-list.json'));
  const gates = list.entries.filter((e) => e.type === 'gate' && ['definition', 'definition-of-ready'].indexOf(e.key) !== -1);
  assert.strictEqual(gates.length >= 2, true);
  gates.forEach((e) => assert.ok(/advisory/i.test(e.note || ''), e.key + ': ' + e.note));
  assert.ok(gates.some((e) => /judged nowhere in CI|nowhere in CI/.test(e.note)), 'the definition note says definition-complete is judged nowhere in CI');
});

// ── Rules outside the ACs ────────────────────────────────────────────────────
test('T68 nothing reaches the network (both sites, valid, none and malformed)', async () => {
  const guardFile = path.join(mkTmp('guard'), 'guard-count.txt');
  const preload = path.join(path.dirname(guardFile), 'guard.js');
  fs.writeFileSync(preload, GUARD_PRELOAD_BODY);
  networkCalls = 0;
  await run('definition-complete', 'story-c', 'file', RAISED);
  await run('definition-complete', 'story-a', 'file', RAISED);
  await run('dor-signed-off', 'story-c', 'file', RAISED);
  await run('dor-signed-off', 'story-b', 'file', RAISED);
  await run('definition-complete', 'story-a', 'none');
  await run('definition-complete', 'story-a', 'file', '{ not json');
  assert.strictEqual(networkCalls, 0);
  [['file', RAISED], ['none'], ['file', '{ not json']].forEach((s) => {
    setRule(install(), s[0], s[1]);
    skills(validateCmd('story-b', 'dor'), { GUARD_FILE: guardFile }, preload);
  });
  assert.ok(!fs.existsSync(guardFile), 'the guard recorded a network call');
});
test('T69 the five non-threshold gates never read the rule path; the threshold gates read it once', async () => {
  const reads = { count: 0, target: null };
  const real = fs.readFileSync;
  fs.readFileSync = function (p) {
    if (reads.target && path.resolve(String(p)) === reads.target) reads.count += 1;
    return real.apply(fs, arguments);
  };
  try {
    for (const gate of Object.keys(GATES)) {
      const root = newRoot('file', RAISED);
      reads.target = path.resolve(path.join(root, 'governance', 'tenant-rules.json'));
      reads.count = 0;
      await gateAdvance('f1', GATES[gate].story, gate, GATES[gate].path(GATES[gate].story), GATES[gate].fields, root);
      assert.strictEqual(reads.count, NON_THRESHOLD.indexOf(gate) === -1 ? 1 : 0, gate);
    }
  } finally { fs.readFileSync = real; }
});
test('T70 the informational lines are in the returned stderr only; nothing is written with process.stderr.write', async () => {
  const realOut = process.stdout.write;
  const realErr = process.stderr.write;
  let wrote = '';
  process.stdout.write = (s) => { wrote += s; return true; };
  process.stderr.write = (s) => { wrote += s; return true; };
  let r;
  try { r = await run('definition-complete', 'story-a', 'file', RAISED); } finally { process.stdout.write = realOut; process.stderr.write = realErr; }
  assert.strictEqual(wrote, '');
  assert.ok(r.result.stderr.indexOf(ADVISORY) !== -1);
});

// ── The loader itself ────────────────────────────────────────────────────────
test('L1 loadWorkingCopyRules reports each state and never echoes file text', () => {
  const root = newRoot('none');
  assert.strictEqual(wc.loadWorkingCopyRules(root).state, 'none');
  setRule(root, 'dir');
  assert.deepStrictEqual(wc.loadWorkingCopyRules(root), { state: 'unreadable', cls: 'not-a-file' });
  setRule(root, 'file', RAISED);
  const ok = wc.loadWorkingCopyRules(root);
  assert.strictEqual(ok.state, 'valid');
  assert.strictEqual(ok.settings.acceptanceCriteriaMinimum, 4);
  setRule(root, 'file', '{"CANARY-KEY":1}');
  const bad = wc.loadWorkingCopyRules(root);
  assert.strictEqual(bad.state, 'malformed');
  assert.ok(JSON.stringify(bad).indexOf('CANARY-KEY') === -1);
});
test('L2 a different story in the same temporary root reads the temporary root file while the floors come from the checkout', async () => {
  const r = await run('definition-complete', 'story-a', 'file', RAISED);
  assert.ok(r.result.stderr.indexOf('minimum 4 ACs required') !== -1);
  assert.ok(!fs.existsSync(path.join(ROOT, 'governance', 'tenant-rules.json')));
});

// ── NFRs ─────────────────────────────────────────────────────────────────────
test('N1 exactly one read of the rule path in a threshold gate run', async () => {
  const root = newRoot('file', RAISED);
  const target = path.resolve(path.join(root, 'governance', 'tenant-rules.json'));
  let n = 0;
  const real = fs.readFileSync;
  fs.readFileSync = function (p) { if (path.resolve(String(p)) === target) n += 1; return real.apply(fs, arguments); };
  try { await gateAdvance('f1', 'story-c', 'definition-complete', 'artefacts/f1/stories/story-c.md', ['stage=definition-complete'], root); } finally { fs.readFileSync = real; }
  assert.strictEqual(n, 1);
});
test('N2 no raw file text in any output: the canary note and keys never appear', async () => {
  const seen = [];
  for (const row of MALFORMED) seen.push((await run('definition-complete', 'story-a', 'file', row[1])).result);
  seen.push((await run('definition-complete', 'story-c', 'file', CANARY_FILE)).result);
  seen.push((await run('dor-signed-off', 'story-c', 'file', CANARY_FILE)).result);
  setRule(install(), 'file', CANARY_FILE);
  const cp = skills(validateCmd('story-c', 'dor'));
  const all = JSON.stringify(seen) + cp.stdout + cp.stderr;
  assert.ok(all.indexOf('NOTE-CANARY') === -1 && all.indexOf('CANARY-KEY') === -1);
  assert.strictEqual(networkCalls, 0);
});
test('N3 the printed hash is the value the shared interpreter records', async () => {
  const platform = platformFloors.loadPlatformFloors();
  const recorded = interpretTenantRules(RAISED, platform.floors, platform.platformModes).hash;
  const r = await run('definition-complete', 'story-c', 'file', RAISED);
  assert.strictEqual(printedHash(r), recorded);
  assert.strictEqual(printedHash(r), hashRuleText(RAISED));
});

(async function main() {
  let passed = 0;
  let failed = 0;
  for (const t of tests) {
    try {
      await t.fn();
      passed += 1;
      console.log('  ✓ ' + t.name);
    } catch (err) {
      failed += 1;
      console.log('  ✗ ' + t.name + '\n      ' + String((err && err.stack) || err).split('\n').slice(0, 6).join('\n      '));
    }
  }
  console.log('\n[gac-s10c1b] ' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
