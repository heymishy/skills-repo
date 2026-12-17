#!/usr/bin/env node
// rsj-s1: the unused Jira sign-off route (adapter) is removed and the channel is refused.
// Run: node tests/check-rsj-s1-jira-sign-off-removed.js
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const adapter = path.join('src', 'approval-channel', 'adapters', 'jira-adapter.js');
const channel = require(path.join(root, 'src', 'approval-channel', 'index.js'));

function filesUnder(dir) {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : filesUnder(rel);
    return [rel];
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

const jiraContext = { channel_hints: { approval: { type: 'jira-transition' } } };

test('AC1: the Jira adapter file does not exist', () => {
  assert.strictEqual(fs.existsSync(path.join(root, adapter)), false, adapter + ' exists');
});

test('AC1: nothing under src, scripts or .github/workflows loads the Jira adapter', () => {
  const found = ['src', 'scripts', path.join('.github', 'workflows')]
    .flatMap(filesUnder)
    .filter((rel) => /require\([^)]*jira-adapter/.test(fs.readFileSync(path.join(root, rel), 'utf8')));
  assert.deepStrictEqual(found, []);
});

test('AC2: selecting the jira-transition channel refuses with a clear message', () => {
  assert.throws(() => channel.selectAdapter(jiraContext), /jira-transition.*not supported/i);
});

test('AC2: the top-level approval_channel form is refused too', () => {
  assert.throws(() => channel.selectAdapter({ approval_channel: 'jira-transition' }), /jira-transition.*not supported/i);
});

test('AC2: dispatching does not fall back silently to another channel', () => {
  assert.throws(() => channel.dispatchNotifications(jiraContext, {}), /jira-transition.*not supported/i);
});

test('AC2: jira-transition is no longer a valid channel type; github-issue still is', () => {
  assert.ok(!channel.VALID_CHANNEL_TYPES.includes('jira-transition'));
  assert.ok(channel.VALID_CHANNEL_TYPES.includes('github-issue'));
});

test('AC2: recording a sign-off with a jira-transition context is refused and writes nothing', () => {
  const state = { features: [{ epics: [{ stories: [{ slug: 'x-s1' }] }] }] };
  const before = JSON.stringify(state);
  assert.throws(() => channel.processApproveCommentEvent({ actorUsername: 'someone', storySlug: 'x-s1' }, state, jiraContext), /jira-transition.*not supported/i);
  assert.strictEqual(JSON.stringify(state), before);
});

test('AC3: the Teams adapter still loads', () => {
  const teams = require(path.join(root, 'src', 'approval-channel', 'adapters', 'teams-adapter.js'));
  assert.strictEqual(typeof teams.handle, 'function');
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
