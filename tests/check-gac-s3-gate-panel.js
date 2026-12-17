'use strict';

// gac-s3: the gate detail panel, the rule file reader and the link from a failed definition of ready.
// Plain Node script. Run: node tests/check-gac-s3-gate-panel.js

process.env.NODE_ENV = 'test';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.resolve(__dirname, '..');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }

const realList = () => JSON.parse(fs.readFileSync(path.join(root, 'governance/check-list.json'), 'utf8'));
const reader = () => require(path.join(root, 'src/web-ui/modules/rule-file-reader'));
const panel = () => require(path.join(root, 'src/web-ui/modules/gates-panel'));
const picture = () => require(path.join(root, 'src/web-ui/modules/gates-picture'));

// Every file the list cites, whichever way it cites it.
function citedFiles(list) {
  const files = new Set();
  list.entries.forEach((e) => {
    if (e.source && e.source.file) files.add(e.source.file);
    (e.enforcedBy || []).forEach((x) => x.file && files.add(x.file));
    if (e.codeCheck && e.codeCheck.file) files.add(e.codeCheck.file);
    if (e.ci && e.ci.workflow) files.add(e.ci.workflow);
    ((e.ci && e.ci.evidence) || []).forEach((x) => x.file && files.add(x.file));
  });
  return files;
}

// A temporary repository with two cited files, one cited file that is missing, and files the list does not cite.
function tempRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s3-'));
  fs.mkdirSync(path.join(dir, 'skills', 'x'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'skills', 'x', 'SKILL.md'), '# Rule\n<script>alert(1)</script> & "quotes"\n');
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src', 'gate.js'), 'module.exports = 1;\n');
  fs.writeFileSync(path.join(dir, 'secret.txt'), 'not cited');
  fs.mkdirSync(path.join(dir, 'skills', 'dir.md'));
  const list = {
    entries: [
      { id: 'a', source: { file: 'skills/x/SKILL.md', line: 2 }, enforcedBy: [{ file: 'src/gate.js', line: 1 }] },
      { id: 'b', source: { file: 'scripts/missing.sh', line: 1 }, ci: { enforced: true, workflow: '.github/workflows/w.yml', evidence: [{ file: 'skills/dir.md' }] } },
    ],
  };
  return { dir, list };
}

// ── Task 1: the rule file reader (AC7) ───────────────────────────────────────

test('AC7 the allowlist is exactly the files the check list cites', () => {
  const list = realList();
  const r = reader().createRuleFileReader({ repoRoot: root, list });
  assert.deepStrictEqual([...r.allowed].sort(), [...citedFiles(list)].sort());
  assert.ok(r.allowed.size > 5);
});

test('AC7 a cited file returns its text, path and a version that is the hash of the text', () => {
  const { dir, list } = tempRepo();
  const out = reader().createRuleFileReader({ repoRoot: dir, list }).read('skills/x/SKILL.md');
  assert.strictEqual(out.status, 200);
  assert.strictEqual(out.path, 'skills/x/SKILL.md');
  assert.ok(out.text.indexOf('<script>alert(1)</script>') !== -1);
  assert.strictEqual(out.version, crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, 'skills/x/SKILL.md'))).digest('hex'));
});

test('AC7 every request outside the list is refused with 400 and reads nothing', () => {
  const { dir, list } = tempRepo();
  const real = fs.readFileSync;
  const reads = [];
  fs.readFileSync = function (p) { reads.push(String(p)); return real.apply(fs, arguments); };
  try {
    const r = reader().createRuleFileReader({ repoRoot: dir, list });
    const outside = path.join(os.tmpdir(), 'gac-s3-outside.txt');
    fs.writeFileSync(outside, 'outside');
    const bad = [
      'secret.txt', '../secret.txt', 'skills/x/../../secret.txt', '..', '../', '..\\secret.txt', 'skills\\x\\SKILL.md',
      '%2e%2e/secret.txt', '..%2fsecret.txt', '%252e%252e%252fsecret.txt', 'skills/x/SKILL.md%00.txt', 'skills/x/SKILL.md\0',
      '/skills/x/SKILL.md', path.join(dir, 'skills/x/SKILL.md'), outside, 'C:\\Windows\\win.ini', 'skills/x/', 'skills/x/skill.md',
      'package.json', '.env', '', '   ', null, undefined, 42, {}, ['skills/x/SKILL.md'],
    ];
    bad.forEach((p) => {
      const out = r.read(p);
      assert.strictEqual(out.status, 400, JSON.stringify(p));
      assert.strictEqual(out.text, undefined, JSON.stringify(p));
    });
    assert.deepStrictEqual(reads.filter((p) => /secret\.txt|outside|win\.ini|package\.json|\.env/.test(p)), []);
  } finally {
    fs.readFileSync = real;
  }
});

test('AC7 a cited file that is not in this deployment gives 404, and a cited directory is not read', () => {
  const { dir, list } = tempRepo();
  const r = reader().createRuleFileReader({ repoRoot: dir, list });
  assert.strictEqual(r.read('scripts/missing.sh').status, 404);
  assert.strictEqual(r.read('.github/workflows/w.yml').status, 404);
  assert.strictEqual(r.read('skills/dir.md').status, 404);
  assert.strictEqual(r.exists('src/gate.js'), true);
  assert.strictEqual(r.exists('scripts/missing.sh'), false);
});

test('AC7 a cited file that is a link out of the repository is refused', () => {
  const { dir, list } = tempRepo();
  const outside = path.join(os.tmpdir(), 'gac-s3-link-target-' + process.pid + '.txt');
  fs.writeFileSync(outside, 'outside');
  const link = path.join(dir, 'src', 'link.js');
  try {
    fs.symlinkSync(outside, link);
  } catch (e) {
    return; // links need a privilege on some systems; nothing to test there
  }
  list.entries.push({ id: 'c', source: { file: 'src/link.js' } });
  const out = reader().createRuleFileReader({ repoRoot: dir, list }).read('src/link.js');
  assert.ok(out.status === 400 || out.status === 404, String(out.status));
  assert.strictEqual(out.text, undefined);
});

// @@MORE

(async () => {
  let failed = 0;
  for (const t of tests) {
    try { await t.fn(); console.log('  ok  ' + t.name); } catch (err) { failed++; console.log('  FAIL ' + t.name + '\n       ' + (err && err.message)); }
  }
  console.log('\n' + (tests.length - failed) + ' passed, ' + failed + ' failed, ' + tests.length + ' total');
  process.exit(failed ? 1 : 0);
})();
