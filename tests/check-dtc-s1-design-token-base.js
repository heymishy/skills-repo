#!/usr/bin/env node
'use strict';

// dtc-s1: the design colour check judges only the colours a change adds.
// artefacts/2026-12-17-design-token-check-fix/

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const repoRoot = path.join(__dirname, '..');
const script = path.join(repoRoot, 'scripts', 'check-design-tokens.js');

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  PASS: ' + name); }
  catch (e) { failed++; console.log('  FAIL: ' + name + '\n        ' + e.message); }
}

const DESIGN = '# D\n\n## Color tokens (dark)\n\n| a | `#000000` |\n\n## Spacing & radius\n';

// A throwaway repository with one committed file, so "base" is a real commit.
function fixture(baseFiles) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dtc-'));
  const git = (...args) => execFileSync('git', args, { cwd: dir, stdio: 'pipe' });
  git('init', '-q');
  git('config', 'user.email', 'test@example.invalid');
  git('config', 'user.name', 'test');
  git('config', 'core.autocrlf', 'false');
  git('config', 'core.hooksPath', path.join(dir, 'no-hooks'));
  fs.writeFileSync(path.join(dir, 'DESIGN.md'), DESIGN);
  for (const [name, text] of Object.entries(baseFiles)) fs.writeFileSync(path.join(dir, name), text);
  git('add', '-A');
  git('commit', '-q', '-m', 'base');
  return dir;
}

function run(dir, file, ...extra) {
  const r = spawnSync(process.execPath, [script, path.join(dir, file), '--design-md', path.join(dir, 'DESIGN.md'), ...extra], { cwd: dir, encoding: 'utf8' });
  return { code: r.status, out: r.stdout + r.stderr };
}

const BASE = 'a { color: #111111; }\nb { color: #000000; }\n';

test('AC1: an off-palette colour already in the base is not counted', () => {
  const dir = fixture({ 'page.js': BASE });
  fs.appendFileSync(path.join(dir, 'page.js'), 'c { color: #000000; }\n');
  const r = run(dir, 'page.js', '--base', 'HEAD');
  assert.strictEqual(r.code, 0, r.out);
  assert.match(r.out, /1 existing off-palette colour/);
});

test('AC2: a new off-palette value fails and is named', () => {
  const dir = fixture({ 'page.js': BASE });
  fs.appendFileSync(path.join(dir, 'page.js'), 'c { color: #222222; }\n');
  const r = run(dir, 'page.js', '--base', 'HEAD');
  assert.strictEqual(r.code, 1, r.out);
  assert.match(r.out, /#222222/);
  assert.doesNotMatch(r.out, /#111111/);
});

test('AC2: one more use of an existing off-palette value fails', () => {
  const dir = fixture({ 'page.js': BASE });
  fs.appendFileSync(path.join(dir, 'page.js'), 'c { color: #111111; }\n');
  const r = run(dir, 'page.js', '--base', 'HEAD');
  assert.strictEqual(r.code, 1, r.out);
  assert.match(r.out, /#111111/);
});

test('AC3: a file that is not in the base is judged in full', () => {
  const dir = fixture({ 'page.js': BASE });
  fs.writeFileSync(path.join(dir, 'new.js'), 'a { color: #111111; }\n');
  const r = run(dir, 'new.js', '--base', 'HEAD');
  assert.strictEqual(r.code, 1, r.out);
  assert.match(r.out, /#111111/);
});

test('AC4: an issue number on a comment line is not a colour', () => {
  const dir = fixture({ 'page.js': '// fixes (issue #1141)\n/*\n * see #1140\n */\n  // lpw (#1141): x\n' });
  assert.strictEqual(run(dir, 'page.js').code, 0);
  assert.strictEqual(run(dir, 'page.js', '--base', 'HEAD').code, 0);
});

test('AC4: the same digits used in code are still reported', () => {
  const dir = fixture({ 'page.js': 'a { color: #1141; }\n* { color: #2250; }\n' });
  const r = run(dir, 'page.js');
  assert.strictEqual(r.code, 1, r.out);
  assert.match(r.out, /#1141/);
});

test('AC4: a universal CSS selector line is not treated as a comment', () => {
  const dir = fixture({ 'page.js': '* { color: #2250; }\n*{ color: #3360; }\n' });
  const r = run(dir, 'page.js');
  assert.match(r.out, /#2250/);
  assert.match(r.out, /#3360/);
});

test('AC5: an unknown base ref is an error and never a pass', () => {
  const dir = fixture({ 'page.js': 'x\n' });
  const r = run(dir, 'page.js', '--base', 'nosuchref');
  assert.strictEqual(r.code, 1, r.out);
  assert.match(r.out, /base ref/i);
  assert.doesNotMatch(r.out, /PASS/);
});

test('AC5 and security: a ref starting with a dash is refused and writes nothing', () => {
  const dir = fixture({ 'page.js': 'x\n' });
  const r = run(dir, 'page.js', '--base', '--output=written.txt');
  assert.strictEqual(r.code, 1, r.out);
  assert.ok(!fs.existsSync(path.join(dir, 'written.txt')));
});

test('AC5: --base with no value is an error', () => {
  const dir = fixture({ 'page.js': 'x\n' });
  const r = run(dir, 'page.js', '--base');
  assert.strictEqual(r.code, 1, r.out);
  assert.doesNotMatch(r.out, /PASS/);
});

test('AC6: without --base every off-palette colour is still reported', () => {
  const dir = fixture({ 'page.js': BASE });
  const r = run(dir, 'page.js');
  assert.strictEqual(r.code, 1, r.out);
  assert.match(r.out, /#111111/);
});

test('AC7: the definition of ready skill names --base and the second run', () => {
  const skill = fs.readFileSync(path.join(repoRoot, 'skills', 'definition-of-ready', 'SKILL.md'), 'utf8');
  assert.match(skill, /check-design-tokens\.js <file> --base origin\/master/);
  assert.match(skill, /again before the pull request is opened/);
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
