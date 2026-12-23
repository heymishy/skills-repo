'use strict';
// check-sarm-s2b-reader-merge.js -- sarm-s2b: the commands and writers that change the state file
// refuse, with a clear message, to act on an archived feature; the integrity script validates the
// archive file once; trace validation builds its track map from the active file and the archive
// file together. Everything runs against throwaway trees in the operating system temporary folder
// and no test reads or writes the real state file. Source reads are CRLF tolerant and nothing
// freezes a copy of a file another story edits.
//
// Artefacts: artefacts/2026-12-23-state-archive-reader-merge/ (story sarm-s2b, test plan, contract).

process.env.NODE_ENV = 'test';

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const cp = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const STARTED = Date.now();
const ARCHIVE_NAME = 'pipeline-state-archive.json';

let passed = 0;
let failed = 0;
const queue = [];
function test(name, fn) { queue.push([name, fn]); }
async function runQueue() {
  for (const [name, fn] of queue) {
    try { await fn(); passed++; console.log('  [PASS] ' + name); }
    catch (err) { failed++; console.error('  [FAIL] ' + name + ' -- ' + (err && err.message ? err.message : err)); }
  }
}
function assertTrue(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function eq(a, b, msg) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((msg || 'not equal') + ': ' + JSON.stringify(a) + ' vs ' + JSON.stringify(b));
}
function read(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n'); }
function sha(file) { return fs.existsSync(file) ? crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') : 'absent'; }
function skipped(label, why) { console.log('  SKIPPED ' + label + ' (' + why + ')'); }

const MESSAGE = (slug) => 'feature ' + slug + ' is archived; its record lives in .github/pipeline-state-archive.json; restore it before changing it';

// ── fixtures ────────────────────────────────────────────────────────────────
const tmpDirs = [];
function mkdir(prefix) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(d);
  return d;
}
function story(id, extra) {
  return Object.assign({ id, slug: id, name: 'Story ' + id, stage: 'test-plan', health: 'green' }, extra || {});
}
function feature(slug, track, stories) {
  return { slug, name: 'Feature ' + slug, track, stage: 'definition', health: 'green', stories: stories || [] };
}
function activeState() {
  return { features: [feature('fa', 'standard', [story('FA-1')]), feature('fp', 'standard', [story('FP-1')])] };
}
function archiveState() {
  return {
    version: 1,
    features: [
      feature('fx', 'short', [story('FX-1')]),
      feature('fs', 'standard', [story('FS-1')]),
      { slug: 'fp', completedStories: [story('FP-2')] }
    ]
  };
}
function writeState(dir, active, archive) {
  fs.mkdirSync(path.join(dir, '.github'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.github', 'pipeline-state.json'), typeof active === 'string' ? active : JSON.stringify(active, null, 2) + '\n');
  const ap = path.join(dir, '.github', ARCHIVE_NAME);
  if (archive === undefined) { if (fs.existsSync(ap)) fs.unlinkSync(ap); return; }
  fs.writeFileSync(ap, typeof archive === 'string' ? archive : JSON.stringify(archive, null, 2) + '\n');
}
function hashes(dir) {
  return [sha(path.join(dir, '.github', 'pipeline-state.json')), sha(path.join(dir, '.github', ARCHIVE_NAME))];
}
function copyFile(rel, toDir) {
  const dest = path.join(toDir, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(ROOT, rel), dest);
}

// One shared tree that holds bin/, src/ and the two scripts that resolve their root from their own location.
const tree = mkdir('sarm-s2b-tree-');
fs.cpSync(path.join(ROOT, 'src'), path.join(tree, 'src'), { recursive: true });
copyFile('bin/skills', tree);
['scripts/review-server.js', 'scripts/check-pipeline-state-integrity.js', 'scripts/lib/pipeline-state-loader.js', 'scripts/archive-completed-features.js'].forEach(f => copyFile(f, tree));
function resetTree() { writeState(tree, activeState(), archiveState()); }

const advanceMod = require(path.join(ROOT, 'src', 'enforcement', 'cli-advance.js'));
const gateMod = require(path.join(ROOT, 'src', 'enforcement', 'cli-gate-advance.js'));
const initMod = require(path.join(ROOT, 'src', 'enforcement', 'cli-init.js'));
const writerFactory = require(path.join(ROOT, 'src', 'web-ui', 'adapters', 'pipeline-state-writer.js'));

function refusedWith(result, code, slug) {
  eq(result.exitCode, code, 'exit code');
  assertTrue(result.stderr.indexOf(MESSAGE(slug)) !== -1, 'message not found in: ' + result.stderr);
}

// ── AC1 ─────────────────────────────────────────────────────────────────────
console.log('\n[sarm-s2b] commands refuse on archived features (AC1)');
test('T1: advance on a feature that is only in the archive refuses with exit 8 and writes nothing', () => {
  resetTree();
  const before = hashes(tree);
  refusedWith(advanceMod.advance('fx', 'FX-1', ['stage=test-plan'], tree), 8, 'fx');
  eq(hashes(tree), before, 'files changed');
});
test('T2: advance on a story that is only in the archive (feature still active) refuses and adds no second copy', () => {
  resetTree();
  const before = hashes(tree);
  refusedWith(advanceMod.advance('fp', 'FP-2', ['stage=test-plan'], tree), 8, 'fp');
  eq(hashes(tree), before, 'files changed');
  assertTrue(fs.readFileSync(path.join(tree, '.github', 'pipeline-state.json'), 'utf8').indexOf('FP-2') === -1, 'FP-2 was added');
});
test('T3: gateAdvance on an archived feature refuses with exit 8 and writes nothing', async () => {
  resetTree();
  const before = hashes(tree);
  const artefact = path.join(tree, 'artefacts', 'fx', 'test-plans', 'FX-1-test-plan.md');
  fs.mkdirSync(path.dirname(artefact), { recursive: true });
  fs.writeFileSync(artefact, '# plan\n');
  const res = await gateMod.gateAdvance('fx', 'FX-1', 'test-plan-complete', artefact, [], tree);
  refusedWith(res, 8, 'fx');
  eq(hashes(tree), before, 'files changed');
});
test('T4: init with the slug of an archived feature refuses with exit 2 and writes nothing', () => {
  resetTree();
  const before = hashes(tree);
  refusedWith(initMod.init('fx', null, tree), 2, 'fx');
  eq(hashes(tree), before, 'files changed');
});
test('T5: active features and new slugs behave as before, and an active hit does not read the archive', async () => {
  resetTree();
  const archivePath = path.join(tree, '.github', ARCHIVE_NAME);
  const realRead = fs.readFileSync;
  let archiveReads = 0;
  fs.readFileSync = function (p) { if (String(p).indexOf(ARCHIVE_NAME) !== -1) archiveReads++; return realRead.apply(fs, arguments); };
  let res;
  try { res = advanceMod.advance('fa', 'FA-1', ['stage=definition-of-ready'], tree); } finally { fs.readFileSync = realRead; }
  eq(res.exitCode, 0, 'advance on FA: ' + res.stderr);
  eq(archiveReads, 0, 'archive reads for an active feature and story');
  assertTrue(JSON.parse(fs.readFileSync(path.join(tree, '.github', 'pipeline-state.json'), 'utf8')).features[0].stories[0].stage === 'definition-of-ready', 'story not advanced');
  const gate = await gateMod.gateAdvance('fa', 'FA-1', 'test-plan-complete', path.join(tree, 'missing.md'), [], tree);
  assertTrue(gate.exitCode !== 0 && gate.stderr.indexOf('is archived') === -1, 'gate on FA: ' + gate.stderr);
  const created = initMod.init('brand-new-slug', null, tree);
  eq(created.exitCode, 0, 'init new slug: ' + created.stderr);
  assertTrue(fs.existsSync(archivePath), 'archive file should be untouched');
});
test('T6: node bin/skills advance and init, run as child processes, give the same exit codes and message', () => {
  resetTree();
  const before = hashes(tree);
  const a = cp.spawnSync(process.execPath, [path.join(tree, 'bin', 'skills'), 'advance', 'fx', 'FX-1', 'stage=test-plan'], { cwd: tree, encoding: 'utf8', timeout: 60000 });
  eq(a.status, 8, 'advance exit: ' + a.stderr);
  assertTrue(a.stderr.indexOf(MESSAGE('fx')) !== -1, 'advance message: ' + a.stderr);
  const i = cp.spawnSync(process.execPath, [path.join(tree, 'bin', 'skills'), 'init', 'fx'], { cwd: tree, encoding: 'utf8', timeout: 60000 });
  eq(i.status, 2, 'init exit: ' + i.stderr);
  assertTrue(i.stderr.indexOf(MESSAGE('fx')) !== -1, 'init message: ' + i.stderr);
  eq(hashes(tree), before, 'files changed');
});

// ── AC2 ─────────────────────────────────────────────────────────────────────
console.log('\n[sarm-s2b] writers refuse on archived features (AC2)');
test('T7: pipeline-state-writer refuses an archived feature and an archived story, and still writes an active one', () => {
  resetTree();
  fs.mkdirSync(path.join(tree, '.git'), { recursive: true });
  const write = writerFactory(tree);
  const before = hashes(tree);
  const info = console.info; console.info = () => {};
  try {
    let msg = '';
    try { write('fx', null, { stage: 'discovery' }); } catch (e) { msg = e.message; }
    assertTrue(msg.indexOf(MESSAGE('fx')) !== -1, 'feature refusal: ' + msg);
    msg = '';
    try { write('fp', 'FP-2', { prStatus: 'merged' }); } catch (e) { msg = e.message; }
    assertTrue(msg.indexOf(MESSAGE('fp')) !== -1, 'story refusal: ' + msg);
    eq(hashes(tree), before, 'files changed');
    write('fa', 'FA-1', { prStatus: 'draft' });
  } finally { console.info = info; }
  const st = JSON.parse(fs.readFileSync(path.join(tree, '.github', 'pipeline-state.json'), 'utf8'));
  eq(st.features.filter(f => f.slug === 'fx').length, 0, 'FX was created');
  eq(st.features[0].stories[0].prStatus, 'draft', 'active write');
});

function postJson(port, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const req = http.request({ host: '127.0.0.1', port, path: '/advance', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } }, res => {
      const chunks = []; res.on('data', c => chunks.push(c)); res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject); req.write(data); req.end();
  });
}
test('T8: review server POST /advance answers 4xx with the same message for an archived feature and 200 for an active one', async () => {
  resetTree();
  const port = 34000 + Math.floor(Math.random() * 20000);
  const child = cp.spawn(process.execPath, [path.join(tree, 'scripts', 'review-server.js')], { cwd: tree, env: Object.assign({}, process.env, { PORT: String(port) }), stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('review server did not start')), 30000);
      child.stdout.on('data', d => { if (String(d).indexOf('review-server') !== -1) { clearTimeout(t); resolve(); } });
      child.on('exit', () => { clearTimeout(t); reject(new Error('review server exited')); });
    });
    const before = hashes(tree);
    const r = await postJson(port, { featureSlug: 'fx', newStage: 'definition' });
    assertTrue(r.status >= 400 && r.status < 500, 'status ' + r.status);
    assertTrue(JSON.parse(r.body).error.indexOf(MESSAGE('fx')) !== -1, 'body ' + r.body);
    eq(hashes(tree), before, 'files changed');
    const ok = await postJson(port, { featureSlug: 'fa', newStage: 'test-plan' });
    eq(ok.status, 200, 'active feature: ' + ok.body);
  } finally { child.kill(); }
});

// ── AC3 ─────────────────────────────────────────────────────────────────────
console.log('\n[sarm-s2b] trace validation sees archived tracks (AC3)');
function findPython() {
  for (const cand of ['python3', 'python']) {
    const r = cp.spawnSync(cand, ['-c', 'import sys, json; print(sys.executable)'], { encoding: 'utf8' });
    if (r.status !== 0 || !r.stdout.trim()) continue;
    const exe = r.stdout.trim().replace(/\\/g, '/');
    // the program must also be runnable from bash (a store alias may run from node only)
    const viaBash = cp.spawnSync('bash', ['-c', '"' + exe + '" -c "print(1)"'], { encoding: 'utf8' });
    if (viaBash.status === 0) return exe;
  }
  return null;
}
const python = findPython();
const bash = cp.spawnSync('bash', ['-c', 'echo ok'], { encoding: 'utf8' });
const hasBash = bash.status === 0;
const pwsh = cp.spawnSync('pwsh', ['-NoProfile', '-Command', '$PSVersionTable.PSVersion.Major'], { encoding: 'utf8' });
const hasPwsh = pwsh.status === 0;
let shimDir = null;
if (python && hasBash) {
  shimDir = mkdir('sarm-s2b-shim-');
  fs.writeFileSync(path.join(shimDir, 'python3'), '#!/usr/bin/env bash\nexec "' + python + '" "$@"\n');
  try { fs.chmodSync(path.join(shimDir, 'python3'), 0o755); } catch (_) { /* ignore */ }
}
function traceRoot(active, archive, folders) {
  const dir = mkdir('sarm-s2b-trace-');
  writeState(dir, active, archive);
  fs.writeFileSync(path.join(dir, '.github', 'trace-validation.yml'), 'tracks_without_discovery:\n  - short\n');
  copyFile('scripts/validate-trace.sh', dir);
  copyFile('scripts/validate-trace.ps1', dir);
  for (const f of folders) fs.mkdirSync(path.join(dir, 'artefacts', f), { recursive: true });
  return dir;
}
function runTraceSh(dir) {
  const env = Object.assign({}, process.env, { PATH: shimDir + path.delimiter + process.env.PATH });
  return cp.spawnSync('bash', ['scripts/validate-trace.sh', '--check', 'discovery_exists'], { cwd: dir, encoding: 'utf8', env, timeout: 120000 });
}
function runTracePs(dir) {
  return cp.spawnSync('pwsh', ['-NoProfile', '-File', 'scripts/validate-trace.ps1', '-check', 'discovery_exists'], { cwd: dir, encoding: 'utf8', timeout: 120000 });
}
const traceActive = { features: [feature('fa', 'standard', [story('FA-1')])] };
test('T9: validate-trace.sh does not fail the discovery check for an archived short-track folder', () => {
  if (!shimDir) return skipped('T9', 'no usable bash and python here');
  const r = runTraceSh(traceRoot(traceActive, archiveState(), ['fx']));
  eq(r.status, 0, 'exit ' + r.status + ' ' + r.stdout + r.stderr);
});
test('T10: validate-trace.sh still fails an archived standard-track folder with no discovery file', () => {
  if (!shimDir) return skipped('T10', 'no usable bash and python here');
  const r = runTraceSh(traceRoot(traceActive, archiveState(), ['fs']));
  eq(r.status, 1, 'exit ' + r.status);
  assertTrue((r.stdout + r.stderr).indexOf('fs') !== -1, 'FS not named');
});
test('T11: validate-trace.sh with no archive file behaves as before', () => {
  if (!shimDir) return skipped('T11', 'no usable bash and python here');
  const withFx = { features: [feature('fx', 'short', [])] };
  eq(runTraceSh(traceRoot(withFx, undefined, ['fx'])).status, 0, 'registered short track');
  eq(runTraceSh(traceRoot(traceActive, undefined, ['fx'])).status, 1, 'unregistered folder');
});
test('T12: validate-trace.ps1 gives the same three results where PowerShell is available', () => {
  if (!hasPwsh) return skipped('T12', 'PowerShell not available here');
  eq(runTracePs(traceRoot(traceActive, archiveState(), ['fx'])).status, 0, 'archived short track');
  eq(runTracePs(traceRoot(traceActive, archiveState(), ['fs'])).status, 1, 'archived standard track');
  eq(runTracePs(traceRoot({ features: [feature('fx', 'short', [])] }, undefined, ['fx'])).status, 0, 'no archive, registered');
  eq(runTracePs(traceRoot(traceActive, undefined, ['fx'])).status, 1, 'no archive, unregistered');
});

// ── AC4 ─────────────────────────────────────────────────────────────────────
console.log('\n[sarm-s2b] integrity script validates the archive file once (AC4)');
function runIntegrity(active, archive) {
  writeState(tree, active, archive);
  return cp.spawnSync(process.execPath, [path.join(tree, 'scripts', 'check-pipeline-state-integrity.js')], { cwd: tree, encoding: 'utf8', timeout: 60000 });
}
const ARCHIVE_FILE_TEXT = '.github/pipeline-state-archive.json';
test('T13: a valid archive file passes and is reported as checked once', () => {
  const r = runIntegrity(activeState(), archiveState());
  eq(r.status, 0, r.stdout.slice(-300) + r.stderr);
  assertTrue(r.stdout.indexOf(ARCHIVE_FILE_TEXT) !== -1, 'archive check not reported: ' + r.stdout.slice(-300));
});
test('T14: a damaged archive file exits 1 and names the archive file', () => {
  const cases = {
    'not valid JSON': '{ not json',
    'features not an array': { features: {} },
    'entry with no slug': { features: [{ name: 'x', track: 'short', stage: 'definition', health: 'green' }] },
    'slug in both files, not a partial archive': { features: [{ slug: 'fa', name: 'copy', track: 'standard', stage: 'definition', health: 'green' }] }
  };
  Object.keys(cases).forEach(k => {
    const r = runIntegrity(activeState(), cases[k]);
    eq(r.status, 1, k + ': exit ' + r.status + ' ' + r.stdout.slice(-200));
    assertTrue(r.stderr.indexOf(ARCHIVE_FILE_TEXT) !== -1, k + ': archive file not named: ' + r.stderr);
  });
});
test('T15: with no archive file the script behaves as before and exits 0', () => {
  const r = runIntegrity(activeState(), undefined);
  eq(r.status, 0, r.stdout.slice(-300) + r.stderr);
});
test('T16: per-story counts of archived stories are not rechecked', () => {
  const arch = archiveState();
  arch.features[0].stories[0].testPlan = { status: 'all-passing', totalTests: 1, passing: 9 };
  const r = runIntegrity(activeState(), arch);
  eq(r.status, 0, r.stdout.slice(-300) + r.stderr);
});
test('T16b: no rule of the integrity script resolves a story by id across features', () => {
  const src = read('scripts/check-pipeline-state-integrity.js');
  assertTrue(!/allStories\.(find|some|filter|findIndex)\(/.test(src), 'a cross-feature story lookup exists');
  assertTrue(!/features\.(flatMap|reduce)\(/.test(src.split('// ── Integration check')[1] || ''), 'a cross-feature reduce exists');
});

// ── AC5 and AC6 ─────────────────────────────────────────────────────────────
console.log('\n[sarm-s2b] guard register and files that must not change (AC5, AC6)');
const SEVEN = ['src/enforcement/cli-advance.js', 'src/enforcement/cli-gate-advance.js', 'src/enforcement/cli-init.js', 'src/web-ui/adapters/pipeline-state-writer.js', 'scripts/review-server.js', 'scripts/validate-trace.sh', 'scripts/validate-trace.ps1'];
function registerOf(text) {
  const map = {};
  text.replace(/\n\s*\['([^']+)',\s*'([^']+)',\s*'((?:[^'\\]|\\.)*)'\]/g, (_, f, c, r) => { map[f] = c + '|' + r; return ''; });
  return map;
}
function git(args) { return cp.spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' }); }
test('T17: the seven files are no longer known-pending and the guard passes', () => {
  const text = read('tests/check-sarm-s1-reader-merge.js');
  const reg = registerOf(text);
  SEVEN.forEach(f => {
    assertTrue(!(reg[f] || '').startsWith('known-pending'), f + ' is still known-pending');
    assertTrue(text.split('const UNSCANNED_PENDING')[1].split('];')[0].indexOf("'" + f + "'") === -1, f + ' is still in the unscanned pending list');
  });
  const r = cp.spawnSync(process.execPath, [path.join(ROOT, 'tests', 'check-sarm-s1-reader-merge.js')], { cwd: ROOT, encoding: 'utf8', timeout: 120000, env: Object.assign({}, process.env, { SARM_S1_SKIP_CHILD_RUNS: '1' }) });
  eq(r.status, 0, 'guard exit ' + r.status + ' ' + (r.stderr || '').slice(-400));
});
test('T18: only the seven files and the integrity script left the register; every other entry is unchanged', () => {
  const base = git(['show', 'origin/master:tests/check-sarm-s1-reader-merge.js']);
  if (base.status !== 0) return skipped('T18', 'origin/master is not available here');
  const before = registerOf(base.stdout.replace(/\r\n/g, '\n'));
  const after = registerOf(read('tests/check-sarm-s1-reader-merge.js'));
  const allowed = new Set(SEVEN.concat(['scripts/check-pipeline-state-integrity.js']));
  Object.keys(before).forEach(f => {
    if (after[f] === undefined) assertTrue(allowed.has(f), f + ' left the register but is not one of the files of this story');
    else eq(after[f], before[f], 'entry changed for ' + f);
  });
  Object.keys(after).forEach(f => assertTrue(before[f] !== undefined, 'new register entry ' + f));
});
test('T19: the five files that must not change are identical to origin/master', () => {
  const files = ['.github/pipeline-state.json', '.github/pipeline-state-archive.json', '.github/pipeline-state.schema.json', 'scripts/archive-completed-features.js', 'scripts/lib/pipeline-state-loader.js'];
  if (git(['rev-parse', '--verify', 'origin/master']).status !== 0) return skipped('T19', 'not a git checkout with origin/master');
  files.forEach(f => {
    const want = git(['rev-parse', 'origin/master:' + f]).stdout.trim();
    const got = git(['hash-object', f]).stdout.trim();
    eq(got, want, f + ' differs from origin/master');
  });
});

// ── AC7 ─────────────────────────────────────────────────────────────────────
console.log('\n[sarm-s2b] runner and timing (AC7)');
test('T20: the runner picks this file up by its name pattern, and the file finishes well inside its hang guard', () => {
  const runner = read('scripts/run-all-tests.js');
  assertTrue(/check-\*\.js/.test(runner), 'runner no longer globs check-*.js');
  assertTrue(/^check-.*\.js$/.test('check-sarm-s2b-reader-merge.js'), 'name pattern');
  assertTrue(Date.now() - STARTED < 60000, 'over the 60 s hang guard');
});

// ── review additions (independent review of sarm-s2b: gaps found by mutation) ──
console.log('\n[sarm-s2b] review additions R1 to R9');
function archiveWithFp(heldKey, held) {
  const a = archiveState();
  a.features[2] = { slug: 'fp', [heldKey]: held };
  return a;
}
test('R1: a story archived under an active feature is refused by its slug as well as by its id', () => {
  writeState(tree, activeState(), archiveWithFp('completedStories', [story('FP-9', { slug: 'fp-nine' })]));
  const before = hashes(tree);
  refusedWith(advanceMod.advance('fp', 'fp-nine', ['stage=test-plan'], tree), 8, 'fp');
  eq(hashes(tree), before, 'files changed');
});
test('R2: a story held in the flat stories list of a partial archive entry is refused too', () => {
  writeState(tree, activeState(), archiveWithFp('stories', [story('FP-8')]));
  const before = hashes(tree);
  refusedWith(advanceMod.advance('fp', 'FP-8', ['stage=test-plan'], tree), 8, 'fp');
  eq(hashes(tree), before, 'files changed');
});
test('R3: a story id that is archived under a different feature is not refused for an active feature', () => {
  resetTree();
  const res = advanceMod.advance('fa', 'FX-1', ['stage=test-plan'], tree);
  eq(res.exitCode, 0, 'advance: ' + res.stderr);
  assertTrue(res.stderr.indexOf('is archived') === -1, 'wrongly refused: ' + res.stderr);
});
test('R4: an unreadable archive file never turns an active-feature command into an error', () => {
  writeState(tree, activeState(), '{ not json');
  const res = advanceMod.advance('fa', 'FA-1', ['stage=definition-of-ready'], tree);
  eq(res.exitCode, 0, 'advance on an active story: ' + res.stderr);
  const miss = advanceMod.advance('fp', 'FP-new', ['stage=test-plan'], tree);
  eq(miss.exitCode, 0, 'advance on a new story of an active feature: ' + miss.stderr);
  const created = initMod.init('another-new-slug', null, tree);
  eq(created.exitCode, 0, 'init: ' + created.stderr);
});
test('R5: the web writer refuses an archived story before its feature-level write, so the state file is not rewritten', () => {
  resetTree();
  fs.mkdirSync(path.join(tree, '.git'), { recursive: true });
  const write = writerFactory(tree);
  const before = hashes(tree);
  const info = console.info; console.info = () => {};
  let msg = '';
  try { write('fp', 'FP-2', { stage: 'definition-of-done', health: 'red', prStatus: 'merged' }); } catch (e) { msg = e.message; } finally { console.info = info; }
  assertTrue(msg.indexOf(MESSAGE('fp')) !== -1, 'refusal: ' + msg);
  eq(hashes(tree), before, 'files changed (a feature-level field was written before the refusal)');
});
test('R6: an archived entry that fails the per-feature checks fails the integrity script and names the archive file', () => {
  const arch = archiveState();
  arch.features.push({ slug: 'fbad', name: 'Bad', track: 'short', stage: 'definition', health: 'purple' });
  const r = runIntegrity(activeState(), arch);
  eq(r.status, 1, 'exit ' + r.status);
  assertTrue(r.stderr.indexOf(ARCHIVE_FILE_TEXT) !== -1, 'archive file not named: ' + r.stderr);
});
test('R7: the integrity script says the archive file was checked once', () => {
  const r = runIntegrity(activeState(), archiveState());
  assertTrue(/checked once/.test(r.stdout), 'no "checked once" line: ' + r.stdout.slice(-300));
});
test('R8: validate-trace.sh keeps the active track when a partial archive entry has the same slug and no track', () => {
  if (!shimDir) return skipped('R8', 'no usable bash and python here');
  const active = { features: [feature('fx', 'short', [])] };
  const arch = { features: [{ slug: 'fx', completedStories: [story('FX-1')] }] };
  eq(runTraceSh(traceRoot(active, arch, ['fx'])).status, 0, 'active short track must win over the archive entry');
});
test('R9: an archived feature with no track field is standard in both trace scripts, and a partial entry never overrides the active track in the PowerShell script', () => {
  const arch = { features: [{ slug: 'ftn', name: 'No track', stage: 'definition', health: 'green' }] };
  if (shimDir) eq(runTraceSh(traceRoot(traceActive, arch, ['ftn'])).status, 1, 'sh: default standard');
  else skipped('R9 (sh part)', 'no usable bash and python here');
  if (!hasPwsh) return skipped('R9 (ps1 part)', 'PowerShell not available here');
  eq(runTracePs(traceRoot(traceActive, arch, ['ftn'])).status, 1, 'ps1: default standard');
  const active = { features: [feature('fx', 'short', [])] };
  eq(runTracePs(traceRoot(active, { features: [{ slug: 'fx', completedStories: [story('FX-1')] }] }, ['fx'])).status, 0, 'ps1: active short track must win');
});

// ── run ─────────────────────────────────────────────────────────────────────
runQueue().then(() => {
  tmpDirs.forEach(d => { try { fs.rmSync(d, { recursive: true, force: true }); } catch (_) { /* ignore */ } });
  console.log('\n[sarm-s2b] ' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed > 0 ? 1 : 0);
});
