#!/usr/bin/env node
// rsr-s1: the unused comment sign-off route (workflow and script) is removed.
// Run: node tests/check-rsr-s1-comment-sign-off-removed.js
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const workflow = path.join('.github', 'workflows', 'approve-dor-github-issue.yml');
const script = path.join('scripts', 'process-dor-approval.js');

function filesUnder(dir) {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : filesUnder(rel);
    return [rel];
  });
}

function filesMatching(dirs, patterns) {
  return dirs.flatMap(filesUnder).filter((rel) => {
    const text = fs.readFileSync(path.join(root, rel), 'utf8');
    return patterns.some((pattern) => pattern.test(text));
  });
}

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  ✓ ' + name);
  } catch (err) {
    failed++;
    console.log('  ✗ ' + name + '\n    ' + err.message);
  }
}

test('AC1: the comment sign-off workflow does not exist', () => {
  assert.strictEqual(fs.existsSync(path.join(root, workflow)), false, workflow + ' exists');
});

test('AC1: no workflow mentions the /approve-dor command', () => {
  const found = filesMatching([path.join('.github', 'workflows')], [/\/approve-dor/]);
  assert.deepStrictEqual(found, []);
});

test('AC2: the sign-off script does not exist', () => {
  assert.strictEqual(fs.existsSync(path.join(root, script)), false, script + ' exists');
});

// A comment that names the script is allowed; running or loading it is not.
test('AC2: nothing under scripts, src or .github/workflows runs or loads the script', () => {
  const found = filesMatching(['scripts', 'src', path.join('.github', 'workflows')], [
    /require\([^)\n]*process-dor-approval/,
    /\bnode\s+[^\n]*process-dor-approval/,
    /['"][^'"\n]*process-dor-approval(\.js)?['"]/,
  ]);
  assert.deepStrictEqual(found, []);
});

// Approvers are sent to the normal definition of ready sign-off, not to the removed command.
test('the approval notification points at the definition of ready sign-off', () => {
  const { buildNotificationPayload } = require(path.join(root, 'src', 'approval-channel', 'index.js'));
  const text = buildNotificationPayload('story', 'squad', {}).approvalActionDescription;
  assert.doesNotMatch(text, /approve-dor/);
  assert.match(text, /\/definition-of-ready/);
});

test('the persona-routing skill does not tell approvers to use the removed command', () => {
  const text = fs.readFileSync(path.join(root, 'skills', 'persona-routing', 'SKILL.md'), 'utf8');
  assert.doesNotMatch(text, /approve-dor|process-dor-approval/);
  assert.match(text, /\/definition-of-ready/);
});

console.log('\n[rsr-s1] '+ passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
