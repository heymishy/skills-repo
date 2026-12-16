#!/usr/bin/env node
'use strict';

// gac-s1: the list of every gate and check. Plain Node, no dependencies.

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const repoRoot = path.resolve(__dirname, '..');
const LIB = '../src/enforcement/check-list';
const lib = () => require(LIB);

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

function schema() {
  return JSON.parse(fs.readFileSync(path.join(repoRoot, 'governance', 'check-list.schema.json'), 'utf8'));
}

function entry(over) {
  return Object.assign({
    id: 'gate:alpha', type: 'gate', key: 'alpha', name: 'Alpha', kind: 'model-judged', stage: 'alpha',
    origin: 'found by script', source: { file: 'a.md', line: 1, text: 'a' },
    enforcement: 'none', enforcedBy: [], ci: { enforced: false },
  }, over || {});
}

// ── Task 1: schema ───────────────────────────────────────────────────────────
['kind', 'stage', 'source', 'enforcement'].forEach((field) => {
  test('AC2 entry without ' + field + ' is rejected naming it', () => {
    const e = entry();
    delete e[field];
    const errors = lib().validateList({ schemaVersion: 1, scopeNote: 'x', auditedSkills: [], exclusions: [], entries: [e] }, schema());
    assert.ok(errors.length > 0, 'expected an error');
    assert.ok(errors.some((m) => m.includes(field)), errors.join('; '));
  });
});

test('AC2 enforcement accepts only cli, web, both, none', () => {
  const list = (value) => ({ schemaVersion: 1, scopeNote: 'x', auditedSkills: [], exclusions: [], entries: [entry({ enforcement: value })] });
  ['cli', 'web', 'both', 'none'].forEach((v) => assert.deepStrictEqual(lib().validateList(list(v), schema()), []));
  assert.ok(lib().validateList(list('sometimes'), schema()).some((m) => m.includes('enforcement')));
});

console.log('[gac-s1] Results: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
