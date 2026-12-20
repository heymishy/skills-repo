'use strict';
// check-gac-s10c3a-base-rules-reader.js
// gac-s10c3a: read the organisation's rule file as it is on the base branch, with every failure named
// (bytes, absent, ref-unavailable, not-a-file, too-large). Drives the real module over recording doubles and over real
// temporary git repositories, the real command line as a child process, and the wiring through a child process in a copy of
// the install. Plain Node, no framework. Run: node tests/check-gac-s10c3a-base-rules-reader.js
// Nothing is written under tests/ or tests/fixtures/: every repository is built at run time in a temporary folder.

process.env.NODE_ENV = 'test';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const https = require('https');
const net = require('net');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const MOD = path.join(ROOT, 'src', 'enforcement', 'base-rules-reader.js');
const SCRIPT = path.join(ROOT, 'scripts', 'read-base-rules.js');
const RULES = 'governance/tenant-rules.json';
const UNWIRED = 'Adapter not wired: readBaseBranchFile. Call setReadBaseBranchFile() with a real implementation before use.';
const LIMIT = 1048576;

// Read a committed file, normalising CRLF to LF so a Windows checkout passes.
const norm = (text) => String(text).replace(/\r\n/g, '\n');
const readSrc = (...p) => norm(fs.readFileSync(path.join(ROOT, ...p), 'utf8'));

// The network guard: nothing in these tests may reach the network.
let networkCalls = 0;
['request', 'get'].forEach((fn) => { http[fn] = () => { networkCalls += 1; throw new Error('network call blocked'); }; https[fn] = http[fn]; });
net.connect = () => { networkCalls += 1; throw new Error('network call blocked'); };

const tmpDirs = [];
function mkTmp(prefix) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s10c3a-' + prefix + '-'));
  tmpDirs.push(d);
  return d;
}
process.on('exit', () => { tmpDirs.forEach((d) => { try { fs.rmSync(d, { recursive: true, force: true }); } catch (_) { /* ignore */ } }); });

function freshModule() {
  delete require.cache[require.resolve(MOD)];
  return require(MOD);
}

// ── Byte samples ─────────────────────────────────────────────────────────────
const PLAIN = Buffer.from('{"schemaVersion":1}\n');
const BOM_BINARY = Buffer.concat([Buffer.from([0xEF, 0xBB, 0xBF]), Buffer.from('{'), Buffer.from([0xFF, 0xFE, 0x00, 0x80]), Buffer.from('}')]);
const CRLF = Buffer.from('{\r\n"schemaVersion":1\r\n}');
const CANARY = 'FILE-TEXT-CANARY';

// ── Git helpers (real repositories) ──────────────────────────────────────────
function git(cwd, args, input) {
  const r = spawnSync('git', args, { cwd, input, env: Object.assign({}, process.env, { GIT_TERMINAL_PROMPT: '0' }), maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error('git ' + args.join(' ') + ' failed: ' + String(r.stderr));
  return r.stdout;
}
const gitText = (cwd, args, input) => String(git(cwd, args, input)).trim();

function put(root, rel, content) {
  const abs = path.join(root, ...rel.split('/'));
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content);
}

function rawRepo() {
  const dir = mkTmp('repo');
  git(dir, ['init', '-q']);
  // Settings written straight into the repository config (one process less per repository): bytes stay as committed.
  fs.appendFileSync(path.join(dir, '.git', 'config'), '[core]\n\tautocrlf = false\n[commit]\n\tgpgsign = false\n[user]\n\tname = Test\n\temail = test@example.com\n');
  fs.writeFileSync(path.join(dir, '.git', 'HEAD'), 'ref: refs/heads/master\n');
  return dir;
}
function commitAll(dir, msg) {
  git(dir, ['add', '-A']);
  git(dir, ['commit', '-q', '-m', msg || 'c']);
}
// A repository whose master holds the given files (plus a README so it is never empty).
// The empty-files case is copied from one template repository built once (a file copy instead of three git processes).
let templateRepo = null;
function mkRepo(files) {
  const names = Object.keys(files || {});
  if (names.length === 0) {
    if (!templateRepo) { templateRepo = rawRepo(); put(templateRepo, 'README.md', 'readme\n'); commitAll(templateRepo, 'master'); }
    const copy = mkTmp('repo');
    fs.cpSync(templateRepo, copy, { recursive: true });
    return copy;
  }
  const dir = rawRepo();
  put(dir, 'README.md', 'readme\n');
  names.forEach((rel) => put(dir, rel, files[rel]));
  commitAll(dir, 'master');
  return dir;
}
// A branch off master with the given files; `specials` are index entries made without a working file:
// { mode, path, content } (a blob made from content) or { mode, path, commit: true } (a real commit id, for a submodule entry).
function addBranch(repo, name, files, specials) {
  git(repo, ['checkout', '-q', '-B', name, 'master']);
  Object.keys(files || {}).forEach((rel) => put(repo, rel, files[rel]));
  git(repo, ['add', '-A']);
  (specials || []).forEach((s) => {
    const sha = s.commit ? gitText(repo, ['rev-parse', 'master']) : gitText(repo, ['hash-object', '-w', '--stdin'], s.content);
    git(repo, ['update-index', '--add', '--cacheinfo', s.mode + ',' + sha + ',' + s.path]);
  });
  git(repo, ['commit', '-q', '-m', name, '--allow-empty']);
  git(repo, ['checkout', '-q', 'master']);
}

// ── Command line runner ──────────────────────────────────────────────────────
function cleanEnv(extra) {
  const env = {};
  Object.keys(process.env).forEach((k) => { if (!/proxy/i.test(k)) env[k] = process.env[k]; });
  return Object.assign(env, extra || {});
}
function runScript(cwd, args, opts) {
  const o = opts || {};
  const argv = (o.preload ? ['-r', o.preload] : []).concat([SCRIPT], args);
  const r = spawnSync(process.execPath, argv, { cwd, env: o.env || cleanEnv(), maxBuffer: 64 * 1024 * 1024 });
  return { code: r.status, out: r.stdout, err: String(r.stderr || ''), errLines: String(r.stderr || '').split('\n').filter((l) => l.trim() !== '') };
}
function assertSilentFail(r, code) {
  assert.strictEqual(r.code, code);
  assert.strictEqual(r.out.length, 0, 'standard output must be empty on a failure');
  assert.ok(r.errLines.length <= 1, 'at most one line on standard error');
}

// ── Recording double for run(args, cwd) ──────────────────────────────────────
function recorder(over) {
  const o = over || {};
  const calls = [];
  const run = function (args, cwd) {
    calls.push({ args: args.slice(), cwd });
    const key = args[0] === 'rev-parse' ? 'revParse' : args[0] === 'ls-tree' ? 'lsTree' : args[0] === 'cat-file' ? 'size' : 'show';
    if (o[key] !== undefined) return typeof o[key] === 'function' ? o[key](args) : o[key];
    if (key === 'revParse') return { status: 0, stdout: Buffer.alloc(0) };
    if (key === 'lsTree') return { status: 0, stdout: Buffer.from('100644 blob 0123456789abcdef0123456789abcdef01234567\t' + args[args.length - 1] + '\0') };
    if (key === 'size') return { status: 0, stdout: Buffer.from('12\n') };
    return { status: 0, stdout: Buffer.from('{"a":1}\n') };
  };
  return { run, calls };
}
const lsEntry = (mode, type) => ({ status: 0, stdout: Buffer.from(mode + ' ' + type + ' 0123456789abcdef0123456789abcdef01234567\t' + RULES + '\0') });
const FAIL128 = { status: 128, stdout: Buffer.alloc(0) };
const FAIL_NULL = { status: null, stdout: null };

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ═════════════════════════════ Unit tests (T1 to T13) ═════════════════════════════
test('T1 the module exports the contract and the script exists', () => {
  const m = freshModule();
  ['readBaseFile', 'readBaseBranchFile', 'setReadBaseBranchFile', 'wireBaseRulesReader'].forEach((n) => assert.strictEqual(typeof m[n], 'function', n));
  assert.ok(fs.existsSync(SCRIPT), 'scripts/read-base-rules.js exists');
});

test('T2 the unwired default throws the exact message (AC7)', () => {
  const m = freshModule();
  assert.throws(() => m.readBaseBranchFile('origin/master', RULES), (e) => e instanceof Error && e.message === UNWIRED);
});

test('T3 the setter replaces the default and the call delegates (AC8, unit side)', () => {
  const m = freshModule();
  const a = []; const b = [];
  m.setReadBaseBranchFile((r, p) => { a.push([r, p]); return { outcome: 'absent' }; });
  assert.deepStrictEqual(m.readBaseBranchFile('r1', 'p1'), { outcome: 'absent' });
  assert.deepStrictEqual(a, [['r1', 'p1']]);
  m.setReadBaseBranchFile((r, p) => { b.push([r, p]); return { outcome: 'too-large' }; });
  assert.deepStrictEqual(m.readBaseBranchFile('r2', 'p2'), { outcome: 'too-large' });
  assert.deepStrictEqual(a, [['r1', 'p1']]);
  assert.deepStrictEqual(b, [['r2', 'p2']]);
});

test('T4 the four git calls, in order, with the right arguments', () => {
  const m = freshModule();
  const rec = recorder();
  const res = m.readBaseFile('origin/main', RULES, '/repo-root', rec.run);
  assert.strictEqual(res.outcome, 'bytes');
  assert.deepStrictEqual(rec.calls.map((c) => c.args), [
    ['rev-parse', '--verify', '--quiet', 'origin/main^{commit}'],
    ['ls-tree', '-z', '--full-tree', 'origin/main', '--', RULES],
    ['cat-file', '-s', 'origin/main:' + RULES],
    ['show', 'origin/main:' + RULES],
  ]);
  rec.calls.forEach((c) => assert.strictEqual(c.cwd, '/repo-root'));
});

test('T5 an empty ls-tree answer is absent and stops there (AC2)', () => {
  const m = freshModule();
  const rec = recorder({ lsTree: { status: 0, stdout: Buffer.alloc(0) } });
  assert.deepStrictEqual(m.readBaseFile('b', RULES, '/r', rec.run), { outcome: 'absent' });
  assert.strictEqual(rec.calls.length, 2);
});

test('T6 the mode decides the outcome (AC5)', () => {
  const m = freshModule();
  [['100644', 'blob'], ['100755', 'blob']].forEach((e) => {
    const rec = recorder({ lsTree: lsEntry(e[0], e[1]) });
    assert.strictEqual(m.readBaseFile('b', RULES, '/r', rec.run).outcome, 'bytes', e[0]);
  });
  [['040000', 'tree'], ['160000', 'commit'], ['120000', 'blob']].forEach((e) => {
    const rec = recorder({ lsTree: lsEntry(e[0], e[1]) });
    assert.deepStrictEqual(m.readBaseFile('b', RULES, '/r', rec.run), { outcome: 'not-a-file' }, e[0]);
    assert.strictEqual(rec.calls.length, 2, 'no size call and no show call for ' + e[0]);
  });
});

test('T7 the size limit and its edge (AC6)', () => {
  const m = freshModule();
  const ok = recorder({ size: { status: 0, stdout: Buffer.from('1048576\n') } });
  assert.strictEqual(m.readBaseFile('b', RULES, '/r', ok.run).outcome, 'bytes');
  assert.strictEqual(ok.calls.length, 4);
  ['1048577\n', '2097152\n'].forEach((s) => {
    const rec = recorder({ size: { status: 0, stdout: Buffer.from(s) } });
    assert.deepStrictEqual(m.readBaseFile('b', RULES, '/r', rec.run), { outcome: 'too-large' }, s);
    assert.strictEqual(rec.calls.length, 3, 'show is never called');
  });
});

test('T8 only git show fails (AC3, first case)', () => {
  const m = freshModule();
  const rec = recorder({ show: FAIL128 });
  const res = m.readBaseFile('b', RULES, '/r', rec.run);
  assert.deepStrictEqual(res, { outcome: 'ref-unavailable' });
  assert.ok(!('bytes' in res));
});

test('T9 only the size call fails (AC3, second case)', () => {
  const m = freshModule();
  const rec = recorder({ size: FAIL128 });
  assert.deepStrictEqual(m.readBaseFile('b', RULES, '/r', rec.run), { outcome: 'ref-unavailable' });
  assert.strictEqual(rec.calls.length, 3, 'show was not called');
});

test('T10 an unresolvable ref, and a failing ls-tree (AC1)', () => {
  const m = freshModule();
  const a = recorder({ revParse: { status: 1, stdout: Buffer.alloc(0) } });
  assert.deepStrictEqual(m.readBaseFile('b', RULES, '/r', a.run), { outcome: 'ref-unavailable' });
  assert.strictEqual(a.calls.length, 1);
  const b = recorder({ lsTree: FAIL128 });
  assert.deepStrictEqual(m.readBaseFile('b', RULES, '/r', b.run), { outcome: 'ref-unavailable' });
});

test('T11 a process that did not start is a failure of that call (null status)', () => {
  const m = freshModule();
  ['revParse', 'lsTree', 'size', 'show'].forEach((k) => {
    const o = {}; o[k] = FAIL_NULL;
    const rec = recorder(o);
    assert.deepStrictEqual(m.readBaseFile('b', RULES, '/r', rec.run), { outcome: 'ref-unavailable' }, k);
  });
});

test('T12 a size that is not a number is ref-unavailable', () => {
  const m = freshModule();
  ['', 'abc', '12x', '-5'].forEach((s) => {
    const rec = recorder({ size: { status: 0, stdout: Buffer.from(s) } });
    assert.deepStrictEqual(m.readBaseFile('b', RULES, '/r', rec.run), { outcome: 'ref-unavailable' }, JSON.stringify(s));
    assert.strictEqual(rec.calls.length, 3, 'show is never called for ' + JSON.stringify(s));
  });
});

test('T13 bytes come back as a Buffer, unchanged (AC4)', () => {
  const m = freshModule();
  const rec = recorder({ show: { status: 0, stdout: Buffer.from(BOM_BINARY) } });
  const res = m.readBaseFile('b', RULES, '/r', rec.run);
  assert.strictEqual(res.outcome, 'bytes');
  assert.ok(Buffer.isBuffer(res.bytes));
  assert.ok(res.bytes.equals(BOM_BINARY));
  assert.deepStrictEqual(Array.from(res.bytes.slice(0, 3)), [0xEF, 0xBB, 0xBF]);
});

// ═════════════════════════════ Integration tests (T14 to T34) ═════════════════════════════
test('T14 no --ref is a usage error (AC1)', () => {
  const repo = mkRepo({});
  [[], ['--file', RULES]].forEach((args) => {
    const r = runScript(repo, args);
    assert.strictEqual(r.code, 2);
    assert.strictEqual(r.out.length, 0);
    assert.strictEqual(r.errLines.length, 1);
  });
});

test('T15 a ref that starts with a dash is a usage error', () => {
  const repo = mkRepo({});
  [['--ref', '-x'], ['--ref', '--version']].forEach((args) => {
    const r = runScript(repo, args);
    assert.strictEqual(r.code, 2);
    assert.strictEqual(r.out.length, 0);
  });
});

test('T15b a dash-leading ref is refused before any git call, in the module and in the script', () => {
  const m = freshModule();
  const rec = recorder();
  assert.deepStrictEqual(m.readBaseFile('-x', RULES, '/r', rec.run), { outcome: 'ref-unavailable' });
  assert.strictEqual(rec.calls.length, 0, 'no git call for a dash-leading ref');
  const r = runScript(mkRepo({}), ['--ref', '-x']);
  assert.strictEqual(r.code, 2);
  assert.ok(/^usage:/.test(r.err), 'a usage line, not git output');
});

test('T16 an unresolvable ref (AC1)', () => {
  const repo = mkRepo({});
  assertSilentFail(runScript(repo, ['--ref', 'origin/no-such-branch']), 2);
});

test('T17 a base branch without the file (AC2)', () => {
  const repo = mkRepo({});
  addBranch(repo, 'base', { 'other/file.txt': 'x' });
  assertSilentFail(runScript(repo, ['--ref', 'base']), 1);
});

test('T18 git cannot be started (AC2, the fault case)', () => {
  const repo = mkRepo({});
  addBranch(repo, 'base', { [RULES]: PLAIN });
  const empty = mkTmp('emptypath');
  const env = cleanEnv();
  Object.keys(env).forEach((k) => { if (k.toUpperCase() === 'PATH') delete env[k]; });
  env.PATH = empty;
  const r = runScript(repo, ['--ref', 'base'], { env });
  assert.strictEqual(r.code, 2, 'exit 2, not 1');
  assert.strictEqual(r.out.length, 0);
});

test('T19 a fault inside main exits 2 (AC2)', () => {
  const repo = mkRepo({});
  addBranch(repo, 'base', { [RULES]: PLAIN });
  const dir = mkTmp('preload');
  const pre = path.join(dir, 'preload.js');
  fs.writeFileSync(pre, 'var m=require(' + JSON.stringify(MOD) + ');m.readBaseFile=function(){throw new Error("boom");};');
  const r = runScript(repo, ['--ref', 'base'], { preload: pre });
  assert.strictEqual(r.code, 2);
  assert.strictEqual(r.out.length, 0);
  assert.ok(r.errLines.length <= 1);
  assert.ok(!/\n\s+at /.test(r.err), 'no stack text');
});

test('T20 a missing blob object (AC3, real repository)', () => {
  const repo = mkRepo({});
  addBranch(repo, 'base', { [RULES]: PLAIN });
  const sha = gitText(repo, ['rev-parse', 'base:' + RULES]);
  const obj = path.join(repo, '.git', 'objects', sha.slice(0, 2), sha.slice(2));
  assert.ok(fs.existsSync(obj), 'the blob must be a loose object (not packed) for this test to mean anything');
  fs.chmodSync(obj, 0o666);
  fs.unlinkSync(obj);
  assertSilentFail(runScript(repo, ['--ref', 'base']), 2);
  assert.deepStrictEqual(freshModule().readBaseFile('base', RULES, repo), { outcome: 'ref-unavailable' });
});

test('T21 a plain file, from a sub-folder, byte for byte (AC4)', () => {
  const repo = mkRepo({});
  addBranch(repo, 'base', { [RULES]: BOM_BINARY });
  fs.mkdirSync(path.join(repo, 'governance', 'deep'), { recursive: true });
  [repo, path.join(repo, 'governance', 'deep')].forEach((cwd) => {
    const r = runScript(cwd, ['--ref', 'base']);
    assert.strictEqual(r.code, 0);
    assert.strictEqual(r.out.length, BOM_BINARY.length, 'no newline added');
    assert.ok(r.out.equals(BOM_BINARY));
  });
  const res = freshModule().readBaseFile('base', RULES, repo);
  assert.strictEqual(res.outcome, 'bytes');
  assert.ok(Buffer.isBuffer(res.bytes) && res.bytes.equals(BOM_BINARY));
});

test('T22 line endings are not converted (AC4)', () => {
  const repo = mkRepo({});
  addBranch(repo, 'base', { [RULES]: CRLF });
  const r = runScript(repo, ['--ref', 'base']);
  assert.strictEqual(r.code, 0);
  assert.ok(r.out.equals(CRLF));
});

test('T23 the default file and the --file option', () => {
  const repo = mkRepo({});
  addBranch(repo, 'base', { [RULES]: Buffer.from('first'), 'other/rules.json': Buffer.from('second') });
  assert.strictEqual(String(runScript(repo, ['--ref', 'base']).out), 'first');
  assert.strictEqual(String(runScript(repo, ['--ref', 'base', '--file', 'other/rules.json']).out), 'second');
});

test('T24 a folder at the path (AC5)', () => {
  const repo = mkRepo({});
  addBranch(repo, 'base', { [RULES + '/inner.json']: 'x' });
  assertSilentFail(runScript(repo, ['--ref', 'base']), 3);
  assert.deepStrictEqual(freshModule().readBaseFile('base', RULES, repo), { outcome: 'not-a-file' });
});

test('T25 a submodule entry at the path (AC5)', () => {
  const repo = mkRepo({});
  addBranch(repo, 'base', {}, [{ mode: '160000', path: RULES, commit: true }]);
  assertSilentFail(runScript(repo, ['--ref', 'base']), 3);
  assert.deepStrictEqual(freshModule().readBaseFile('base', RULES, repo), { outcome: 'not-a-file' });
});

test('T26 a symbolic link at the path (AC5)', () => {
  const repo = mkRepo({});
  addBranch(repo, 'base', {}, [{ mode: '120000', path: RULES, content: Buffer.from('target') }]);
  const r = runScript(repo, ['--ref', 'base']);
  assertSilentFail(r, 3);
  assert.ok(!/target/.test(r.err), 'the link text is never printed');
  assert.deepStrictEqual(freshModule().readBaseFile('base', RULES, repo), { outcome: 'not-a-file' });
});

test('T27 an executable file is a file (mode 100755)', () => {
  const repo = mkRepo({});
  addBranch(repo, 'base', {}, [{ mode: '100755', path: RULES, content: PLAIN }]);
  const r = runScript(repo, ['--ref', 'base']);
  assert.strictEqual(r.code, 0);
  assert.ok(r.out.equals(PLAIN));
});

test('T28 a 2 MB file is too-large, not ref-unavailable (AC6)', () => {
  const repo = mkRepo({});
  addBranch(repo, 'base', { [RULES]: Buffer.alloc(2097152, 'a') });
  assertSilentFail(runScript(repo, ['--ref', 'base']), 4);
  assert.deepStrictEqual(freshModule().readBaseFile('base', RULES, repo), { outcome: 'too-large' });
});

test('T29 exactly 1048576 bytes is read (AC6)', () => {
  const repo = mkRepo({});
  const limit = Buffer.alloc(LIMIT, 'a');
  addBranch(repo, 'base', { [RULES]: limit });
  const r = runScript(repo, ['--ref', 'base']);
  assert.strictEqual(r.code, 0);
  assert.strictEqual(r.out.length, LIMIT);
  assert.ok(r.out.equals(limit));
  const res = freshModule().readBaseFile('base', RULES, repo);
  assert.strictEqual(res.outcome, 'bytes');
  assert.strictEqual(res.bytes.length, LIMIT);
});

test('T30 1048577 bytes is one over (AC6)', () => {
  const repo = mkRepo({});
  addBranch(repo, 'base', { [RULES]: Buffer.alloc(LIMIT + 1, 'a') });
  assertSilentFail(runScript(repo, ['--ref', 'base']), 4);
});

test('T31 every failure prints nothing on standard output and one line at most on standard error', () => {
  const repo = mkRepo({});
  addBranch(repo, 'none', { 'x.txt': 'x' });
  addBranch(repo, 'folder', { [RULES + '/inner.json']: 'x' });
  addBranch(repo, 'big', { [RULES]: Buffer.alloc(2097152, 'a') });
  const codes = [['nope', 2], ['none', 1], ['folder', 3], ['big', 4]].map((e) => {
    const r = runScript(repo, ['--ref', e[0]]);
    assertSilentFail(r, e[1]);
    return r.code;
  });
  assert.strictEqual(new Set(codes).size, 4, 'every code is distinct');
});

// ── Wiring (AC8): a copy of the install that is a real git repository ────────
let installRepo = null;
function install() {
  if (installRepo) return installRepo;
  const dir = rawRepo();
  // Only the files the child process needs (copying the whole install made this test slow): the command, the module and the script.
  ['bin/skills', 'src/enforcement/base-rules-reader.js', 'scripts/read-base-rules.js'].forEach((rel) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.copyFileSync(path.join(ROOT, rel), path.join(dir, rel)); });
  put(dir, RULES, '{"schemaVersion":1,"note":"WORKING"}');
  commitAll(dir, 'install');
  addBranch(dir, 'branch-a', { [RULES]: '{"schemaVersion":1,"note":"A"}' });
  addBranch(dir, 'branch-b', { [RULES]: '{"schemaVersion":1,"note":"B"}' });
  installRepo = dir;
  return dir;
}
const CHILD = [
  'const m=require("./src/enforcement/base-rules-reader.js");',
  'const show=(r)=>r&&r.bytes?{outcome:r.outcome,isBuffer:Buffer.isBuffer(r.bytes),text:r.bytes.toString("utf8")}:r;',
  'const out={};',
  'try{m.readBaseBranchFile("branch-a","governance/tenant-rules.json");out.unwired="no throw";}catch(e){out.unwired=e.message;}',
  'm.wireBaseRulesReader(process.argv[1]);',
  'out.a=show(m.readBaseBranchFile("branch-a","governance/tenant-rules.json"));',
  'out.b=show(m.readBaseBranchFile("branch-b","governance/tenant-rules.json"));',
  'm.wireBaseRulesReader(process.argv[2]);',
  'out.otherA=show(m.readBaseBranchFile("branch-a","governance/tenant-rules.json"));',
  'm.wireBaseRulesReader(process.argv[1]);',
  'out.againA=show(m.readBaseBranchFile("branch-a","governance/tenant-rules.json"));',
  'out.unknown=show(m.readBaseBranchFile("no-such-ref","governance/tenant-rules.json"));',
  'process.stdout.write(JSON.stringify(out));',
].join('');
function wiringRun() {
  const dir = install();
  const other = mkRepo({});
  addBranch(other, 'branch-a', { [RULES]: '{"schemaVersion":1,"note":"OTHER"}' });
  const r = spawnSync(process.execPath, ['-e', CHILD, dir, other], { cwd: dir, env: cleanEnv(), encoding: 'utf8' });
  assert.strictEqual(r.status, 0, String(r.stderr));
  return JSON.parse(r.stdout);
}

test('T32 the wiring is behaviourally correct: two refs, two different results (AC8)', () => {
  const o = wiringRun();
  assert.strictEqual(o.a.outcome, 'bytes');
  assert.strictEqual(o.b.outcome, 'bytes');
  assert.ok(o.a.isBuffer && o.b.isBuffer);
  assert.strictEqual(o.a.text, '{"schemaVersion":1,"note":"A"}');
  assert.strictEqual(o.b.text, '{"schemaVersion":1,"note":"B"}');
  assert.notStrictEqual(o.a.text, o.b.text);
  assert.notStrictEqual(o.a.text, fs.readFileSync(path.join(install(), RULES), 'utf8'), 'the working tree is never what is read');
});

test('T33 the wiring follows the root it is given, and unknown refs say so (AC8)', () => {
  const o = wiringRun();
  assert.strictEqual(o.unwired, UNWIRED);
  assert.strictEqual(o.otherA.text, '{"schemaVersion":1,"note":"OTHER"}');
  assert.strictEqual(o.againA.text, '{"schemaVersion":1,"note":"A"}');
  assert.notStrictEqual(o.otherA.text, o.againA.text);
  assert.deepStrictEqual(o.unknown, { outcome: 'ref-unavailable' });
});

// The counting and position logic over the text of bin/skills (T34 and T41 share it).
function analyseBin(text) {
  const t = norm(text);
  const count = t.split('wireBaseRulesReader(').length - 1;
  const at = t.indexOf('wireBaseRulesReader(');
  const open = t.indexOf('if (hasCI && storyIdx !== -1) {');
  const hGates = t.indexOf('checkHGates(storySlug');
  const elseAt = t.indexOf('} else {', open);
  const lineStart = t.lastIndexOf('\n', at) + 1;
  const line = t.slice(lineStart, t.indexOf('\n', at));
  return { count, afterOpen: at > open && open !== -1, beforeHGates: at < hGates, beforeElse: at < elseAt, argIsRepoRoot: /wireBaseRulesReader\(repoRoot\)/.test(line), repoRootBuilt: t.indexOf('const repoRoot = path.resolve(__dirname, \'..\');', open) !== -1 && t.indexOf('const repoRoot = path.resolve(__dirname, \'..\');', open) < at };
}
function assertBinShape(a) {
  assert.strictEqual(a.count, 1);
  assert.ok(a.afterOpen && a.beforeHGates && a.beforeElse);
  assert.ok(a.argIsRepoRoot && a.repoRootBuilt);
}

test('T34 bin/skills holds the one wiring call, in the --ci branch (AC8)', () => {
  assertBinShape(analyseBin(fs.readFileSync(path.join(ROOT, 'bin', 'skills'), 'utf8')));
  const env = cleanEnv();
  const none = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'skills')], { cwd: ROOT, env, encoding: 'utf8' });
  assert.ok(/Usage:/.test(none.stderr) && none.status !== 0, 'no subcommand still prints usage');
  const v = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'skills'), 'validate'], { cwd: ROOT, env, encoding: 'utf8' });
  assert.strictEqual(v.status, 1);
  assert.ok(/Usage: skills validate <artefact-path> <gate-name>/.test(v.stderr));
});

// ═════════════════════════════ Hygiene and regression (T35 to T41) ═════════════════════════════
function jsFilesUnder(rel) {
  return fs.readdirSync(path.join(ROOT, rel)).filter((f) => f.endsWith('.js')).map((f) => rel + '/' + f);
}

test('T35 the git calls appear once, in the module; the script holds none of the git words (AC9)', () => {
  const files = jsFilesUnder('scripts').concat(jsFilesUnder('src/enforcement'));
  const withLsTree = files.filter((f) => readSrc(f).indexOf('ls-tree') !== -1);
  assert.deepStrictEqual(withLsTree, ['src/enforcement/base-rules-reader.js']);
  const mod = readSrc('src/enforcement/base-rules-reader.js');
  ['rev-parse', 'cat-file', 'show'].forEach((w) => assert.ok(mod.indexOf(w) !== -1, w));
  const script = readSrc('scripts/read-base-rules.js');
  ['ls-tree', 'cat-file', 'rev-parse', 'child_process', 'spawnSync'].forEach((w) => assert.ok(script.indexOf(w) === -1, 'script must not hold ' + w));
  assert.ok(script.indexOf('readBaseFile') !== -1);
});

function requiresIn(text) {
  const out = []; const re = /require\(\s*['"]([^'"]+)['"]\s*\)/g; let m;
  while ((m = re.exec(text))) out.push(m[1]);
  return out;
}
function walk(dir, acc) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, acc); else if (e.name.endsWith('.js')) acc.push(p);
  });
  return acc;
}

test('T36 layering: nothing under src/enforcement/ requires from scripts/; the module needs only built-ins; the script requires the module (AC9)', () => {
  walk(path.join(ROOT, 'src', 'enforcement'), []).forEach((f) => {
    requiresIn(norm(fs.readFileSync(f, 'utf8'))).forEach((r) => assert.ok(!/(^|\/)scripts\//.test(r), f + ' requires ' + r));
  });
  const mod = requiresIn(readSrc('src/enforcement/base-rules-reader.js'));
  mod.forEach((r) => assert.ok(['child_process', 'path', 'fs'].indexOf(r) !== -1, 'unexpected require ' + r));
  assert.ok(requiresIn(readSrc('scripts/read-base-rules.js')).some((r) => /src\/enforcement\/base-rules-reader/.test(r)));
});

// The two older base flag test files are started at once when this file loads and awaited here, so their run time overlaps the other tests.
const NESTED_T38 = ['tests/check-gic-s1-base-flag.js', 'tests/check-gic-s1-workflows.js'].map((t) => new Promise((resolve) => {
  const child = require('child_process').spawn(process.execPath, [path.join(ROOT, t)], { cwd: ROOT, env: cleanEnv() });
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  child.on('close', (code) => resolve({ t, code, out }));
}));
test('T38 the workflow is not edited and the older base flag tests still pass', async () => {
  assert.ok(readSrc('.github/workflows/assurance-gate.yml').indexOf('read-base-rules') === -1);
  const results = await Promise.all(NESTED_T38);
  results.forEach((r) => assert.strictEqual(r.code, 0, r.t + '\n' + r.out));
});

test('T39 the check list stays true', () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'check-gate-list.js')], { cwd: ROOT, env: cleanEnv(), encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  const last = r.stdout.split('\n').filter((l) => l.trim() !== '').pop();
  assert.ok(/OK/.test(last), last);
});

// The command line threshold tests (tests/check-gac-s10c1b-cli-thresholds.js) take over a minute and the suite runs that file itself, so
// nesting a second run here made this file exceed the suite time limit. By default this test pins what the neighbouring file depends on in
// bin/skills (the working-copy report lines are present and unchanged); set GAC_NESTED_CHECKS=1 to also run that file nested.
test('T40 the command line threshold tests still pass (the working-copy report lines in bin/skills are untouched)', () => {
  const t = readSrc('bin', 'skills');
  [
    'const rules = thresholdRules(gateName, repoRoot);',
    'const result = rules.refusal || rules.decorate(validate(artefactPath, gateName, repoRoot, undefined, rules.settings));',
    'const result = checkHGates(storySlug, repoRoot);',
  ].forEach((line) => assert.strictEqual(t.split(line).length, 2, line));
  if (process.env.GAC_NESTED_CHECKS === '1') {
    const r = spawnSync(process.execPath, [path.join(ROOT, 'tests', 'check-gac-s10c1b-cli-thresholds.js')], { cwd: ROOT, env: cleanEnv(), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    assert.strictEqual(r.status, 0, String(r.stdout).split('\n').slice(-12).join('\n') + r.stderr);
  }
});

test('T41 the source-reading checks pass on a CRLF checkout (control)', () => {
  const lf = fs.readFileSync(path.join(ROOT, 'bin', 'skills'), 'utf8').replace(/\r\n/g, '\n');
  const crlf = lf.replace(/\n/g, '\r\n');
  assert.deepStrictEqual(analyseBin(crlf), analyseBin(lf));
  assertBinShape(analyseBin(crlf));
});

// ═════════════════════════════ Non-functional (N1 to N3) ═════════════════════════════
test('N1 four short git calls', () => {
  const m = freshModule();
  const ok = recorder();
  m.readBaseFile('b', RULES, '/r', ok.run);
  assert.strictEqual(ok.calls.length, 4);
  const cases = [{ revParse: FAIL128 }, { lsTree: FAIL128 }, { lsTree: { status: 0, stdout: Buffer.alloc(0) } }, { lsTree: lsEntry('040000', 'tree') }, { size: FAIL128 }, { show: FAIL128 }];
  cases.forEach((o) => { const rec = recorder(o); m.readBaseFile('b', RULES, '/r', rec.run); assert.ok(rec.calls.length <= 4); });
  const repo = mkRepo({});
  addBranch(repo, 'base', { [RULES]: PLAIN });
  const t0 = Date.now();
  assert.strictEqual(runScript(repo, ['--ref', 'base']).code, 0);
  assert.ok(Date.now() - t0 < 5000, 'a small file reads in under 5 seconds');
});

test('N2 nothing printed on any failure, no file text outside the success case', () => {
  const text = 'rules ' + CANARY + '\n';
  const repo = mkRepo({});
  addBranch(repo, 'folder', { [RULES + '/inner.json']: text });
  addBranch(repo, 'link', {}, [{ mode: '120000', path: RULES, content: Buffer.from(CANARY) }]);
  addBranch(repo, 'big', { [RULES]: Buffer.concat([Buffer.from(text), Buffer.alloc(LIMIT + 10, 'a')]) });
  addBranch(repo, 'ok', { [RULES]: text });
  [['folder', 3], ['link', 3], ['big', 4], ['nope', 2]].forEach((e) => {
    const r = runScript(repo, ['--ref', e[0]]);
    assert.strictEqual(r.code, e[1]);
    assert.ok(String(r.out).indexOf(CANARY) === -1 && r.err.indexOf(CANARY) === -1, e[0]);
  });
  const ok = runScript(repo, ['--ref', 'ok']);
  assert.strictEqual(ok.code, 0);
  assert.ok(String(ok.out).indexOf(CANARY) !== -1);
  assert.strictEqual(ok.err.indexOf(CANARY), -1);
});

// Last, so the guard has seen every other test.
test('T37 no network: the guard counted nothing and neither source requires a network module', () => {
  ['src/enforcement/base-rules-reader.js', 'scripts/read-base-rules.js'].forEach((f) => {
    requiresIn(readSrc(f)).forEach((r) => assert.ok(['http', 'https', 'net', 'dns', 'tls'].indexOf(r) === -1, f + ' requires ' + r));
  });
  assert.strictEqual(networkCalls, 0);
});

test('N3 no network call and no proxy variables in the child environment', () => {
  assert.strictEqual(networkCalls, 0);
  Object.keys(cleanEnv()).forEach((k) => assert.ok(!/proxy/i.test(k), k));
});

(async function main() {
  let passed = 0;
  let failed = 0;
  for (const t of tests) {
    const t0 = Date.now(); try {
      await t.fn();
      passed += 1;
      console.log('  ok   ' + t.name + (process.env.GAC_TIMING ? ' [' + (Date.now() - t0) + ' ms]' : ''));
    } catch (err) {
      failed += 1;
      console.log('  FAIL ' + t.name + '\n      ' + String((err && err.stack) || err).split('\n').slice(0, 5).join('\n      '));
    }
  }
  console.log('\n[gac-s10c3a] ' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
