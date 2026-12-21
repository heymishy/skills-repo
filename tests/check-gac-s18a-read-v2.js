#!/usr/bin/env node
'use strict';

// gac-s18a: version 2 of an organisation's rule file. interpretTenantRules reads addedChecks and ciChecks, drops each
// invalid entry alone with a fixed reason, and leaves version 1 exactly as it was. Plain Node, built-in assert only.
// Every file text is built in memory. Abbreviations: AC (Acceptance Criterion), CI (continuous integration).

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const repoRoot = path.resolve(__dirname, '..');
const MODULE_PATH = path.join(repoRoot, 'src', 'enforcement', 'tenant-rules.js');
const lib = () => require('../src/enforcement/tenant-rules');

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

const FLOORS = { acceptanceCriteriaMinimum: 3, givenWhenThenMinimum: 3 };
const MODES = JSON.parse(fs.readFileSync(path.join(repoRoot, 'governance', 'check-modes.json'), 'utf8')).stages;
const PLATFORM_SETTINGS = {
  acceptanceCriteriaMinimum: 3,
  givenWhenThenMinimum: 3,
  modes: { discovery: 'warn', 'benefit-metric': 'warn', definition: 'warn', 'test-plan': 'warn', 'definition-of-ready': 'block' },
};
const run = (text) => lib().interpretTenantRules(text, FLOORS, MODES);
const v1 = (extra) => JSON.stringify(Object.assign({ schemaVersion: 1 }, extra));
const v2 = (extra) => JSON.stringify(Object.assign({ schemaVersion: 2 }, extra));
const BAD_VERSION = 'schemaVersion is missing or not 1 or 2';
const STAGE_LIST = ['discovery', 'benefit-metric', 'definition', 'test-plan', 'definition-of-ready'];
const TYPE_LIST = ['heading-present', 'text-present', 'text-absent', 'field-filled'];
const ADDED_KEYS = ['name', 'stage', 'type', 'text', 'mode', 'message'];
const CI_KEYS = ['name', 'workflowFile', 'job', 'guards', 'description'];

const added = (over) => Object.assign({ name: 'has-owner', stage: 'discovery', type: 'text-present', text: 'Owner' }, over);
const declared = (over) => Object.assign({ name: 'unit-tests', workflowFile: '.github/workflows/ci.yml', job: 'test' }, over);
const addedRun = (list) => run(v2({ addedChecks: list }));
const ciRun = (list) => run(v2({ ciChecks: list }));
const assertAllOldAndEmpty = (r) => {
  assert.deepStrictEqual(r.addedChecks, []);
  assert.deepStrictEqual(r.ciChecks, []);
};
const allReasons = new Set();
function rejectionOf(r, setting) {
  const hit = r.rejections.filter((x) => x.setting === setting);
  assert.strictEqual(hit.length, 1, 'one rejection for ' + setting + ' in ' + JSON.stringify(r.rejections));
  allReasons.add(hit[0].reason);
  return hit[0];
}

console.log('AC1: version 1, absent and malformed results');
test('T1: a version 1 file with thresholds, modes and a note reads as before, plus two empty arrays', () => {
  const r = run(v1({ thresholds: { acceptanceCriteriaMinimum: 5 }, modes: { discovery: 'block' }, note: 'hello' }));
  assert.strictEqual(r.state, 'file');
  assert.strictEqual(r.schemaVersion, 1);
  assert.strictEqual(r.note, 'hello');
  assert.strictEqual(r.settings.acceptanceCriteriaMinimum, 5);
  assert.strictEqual(r.settings.modes.discovery, 'block');
  assert.deepStrictEqual(r.rejections, []);
  assert.deepStrictEqual(r.notRecognised, []);
  assert.deepStrictEqual(r.notices, []);
  assertAllOldAndEmpty(r);
});
test('T2: the absent file returns the two arrays empty and schemaVersion null', () => {
  const r = run(null);
  assert.strictEqual(r.state, 'no-file');
  assert.strictEqual(r.schemaVersion, null);
  assert.deepStrictEqual(r.settings, PLATFORM_SETTINGS);
  assertAllOldAndEmpty(r);
});
test('T3: a malformed file (not JSON) has no settings and the two arrays empty', () => {
  const r = run('{ nope');
  assert.strictEqual(r.state, 'malformed');
  assert.strictEqual(r.settings, null);
  assertAllOldAndEmpty(r);
});
test('T4: a malformed file for a bad version has the two arrays empty', () => {
  const r = run('{"schemaVersion":3}');
  assert.strictEqual(r.state, 'malformed');
  assertAllOldAndEmpty(r);
});
test('T5: the hash of a version 1 file is the hashRuleText of the same text', () => {
  const text = v1({ note: 'x' });
  assert.strictEqual(run(text).hash, lib().hashRuleText(text));
});
test('T6: the result keys are the old keys plus addedChecks and ciChecks, in every state', () => {
  const old = ['settings', 'rejections', 'notRecognised', 'notices', 'state', 'hash', 'schemaVersion', 'note'];
  [run(null), run('{ nope'), run(v1({})), run(v2({}))].forEach((r) => {
    assert.deepStrictEqual(Object.keys(r).sort(), old.concat(['addedChecks', 'ciChecks']).sort());
  });
});

console.log('AC2: schemaVersion');
test('T7: schemaVersion 2 is a version 2 file', () => {
  const r = run('{"schemaVersion":2}');
  assert.strictEqual(r.state, 'file');
  assert.strictEqual(r.schemaVersion, 2);
  assert.deepStrictEqual(r.settings, PLATFORM_SETTINGS);
  assertAllOldAndEmpty(r);
});
test('T8: 2.0 is accepted as 2', () => {
  assert.strictEqual(run('{"schemaVersion":2.0}').schemaVersion, 2);
});
['0', '3', '"2"', 'true', 'null', '2.5', '[2]'].forEach((value, i) => {
  test('T' + (9 + Math.min(i, 4)) + ': schemaVersion ' + value + ' is malformed with the new reason', () => {
    const r = run('{"schemaVersion":' + value + '}');
    assert.strictEqual(r.state, 'malformed');
    assert.strictEqual(r.settings, null);
    assert.strictEqual(r.notices[0].text, BAD_VERSION);
  });
});
test('T13: no schemaVersion key is malformed with the new reason', () => {
  const r = run('{"addedChecks":[]}');
  assert.strictEqual(r.state, 'malformed');
  assert.strictEqual(r.notices[0].text, BAD_VERSION);
  assert.strictEqual(r.settings, null);
});

console.log('AC3: version 1 with the new keys');
test('T14: addedChecks in a version 1 file is not recognised and never acts', () => {
  const r = run(v1({ addedChecks: [{ name: 'a-b' }] }));
  assert.deepStrictEqual(r.notRecognised, ['addedChecks']);
  assertAllOldAndEmpty(r);
  assert.deepStrictEqual(r.rejections, []);
});
test('T15: ciChecks in a version 1 file is not recognised and never acts', () => {
  const r = run(v1({ ciChecks: [declared()] }));
  assert.deepStrictEqual(r.notRecognised, ['ciChecks']);
  assertAllOldAndEmpty(r);
});

console.log('AC4: valid added checks');
test('T16: one valid entry of each type returns the six fields in order', () => {
  const list = TYPE_LIST.map((type, i) => added({ name: 'chk-' + i, type, stage: STAGE_LIST[i], text: 'T' + i, mode: 'block', message: 'm' + i }));
  const r = addedRun(list);
  assert.deepStrictEqual(r.rejections, []);
  assert.strictEqual(r.addedChecks.length, 4);
  r.addedChecks.forEach((e, i) => {
    assert.deepStrictEqual(Object.keys(e), ADDED_KEYS);
    assert.deepStrictEqual(e, list[i]);
  });
});
test('T17: mode omitted returns warn', () => {
  assert.strictEqual(addedRun([added()]).addedChecks[0].mode, 'warn');
});
test('T18: message omitted returns null', () => {
  assert.strictEqual(addedRun([added()]).addedChecks[0].message, null);
});
test('T19: block and a 200 character message are kept', () => {
  const e = addedRun([added({ mode: 'block', message: 'm'.repeat(200) })]).addedChecks[0];
  assert.strictEqual(e.mode, 'block');
  assert.strictEqual(e.message.length, 200);
});
test('T20: entries come back as new plain objects', () => {
  const text = v2({ addedChecks: [added()], ciChecks: [declared()] });
  const a = run(text);
  a.addedChecks[0].name = 'changed';
  a.addedChecks.push({});
  a.ciChecks[0].job = 'changed';
  const b = run(text);
  assert.strictEqual(b.addedChecks[0].name, 'has-owner');
  assert.strictEqual(b.addedChecks.length, 1);
  assert.strictEqual(b.ciChecks[0].job, 'test');
  assert.strictEqual(Object.getPrototypeOf(b.addedChecks[0]), Object.prototype);
  assert.strictEqual(Object.getPrototypeOf(b.ciChecks[0]), Object.prototype);
});
test('T21: all five stages and all four types are accepted', () => {
  STAGE_LIST.forEach((stage, i) => {
    const r = addedRun([added({ stage, type: TYPE_LIST[i % 4] })]);
    assert.strictEqual(r.addedChecks.length, 1, stage);
    assert.deepStrictEqual(r.rejections, []);
  });
  TYPE_LIST.forEach((type) => assert.strictEqual(addedRun([added({ type })]).addedChecks.length, 1, type));
});

console.log('AC5: invalid added checks');
function oneBad(label, bad, setting, reason, givenCheck) {
  test(label, () => {
    const r = addedRun([added({ name: 'first-ok' }), bad, added({ name: 'third-ok' })]);
    const rej = rejectionOf(r, setting);
    if (reason) assert.strictEqual(rej.reason, reason);
    if (givenCheck) givenCheck(rej);
    assert.deepStrictEqual(r.addedChecks.map((e) => e.name), ['first-ok', 'third-ok']);
    assert.deepStrictEqual(r.settings, PLATFORM_SETTINGS);
    assert.strictEqual(r.state, 'file');
  });
}
oneBad('T22: an entry that is a string', 'text', 'addedChecks[1]', 'must be an object', (x) => assert.strictEqual(x.given, 'text'));
oneBad('T23: an entry that is an array', ['a'], 'addedChecks[1]', 'must be an object');
oneBad('T24: a null entry', null, 'addedChecks[1]', 'must be an object', (x) => assert.strictEqual(x.given, null));
oneBad('T25: an unknown key inside an entry', added({ name: 'extra-key', pattern: 'x' }), 'addedChecks[1].pattern', 'is not a key of an added check');
oneBad('T26: name a number', added({ name: 5 }), 'addedChecks[1].name', 'must be text');
oneBad('T27: name of one character', added({ name: 'a' }), 'addedChecks[1].name', 'must be 2 to 40 lower case letters, digits or hyphens, starting with a letter');
oneBad('T28: name of 41 characters', added({ name: 'a'.repeat(41) }), 'addedChecks[1].name', 'must be 2 to 40 lower case letters, digits or hyphens, starting with a letter');
oneBad('T29: name with a capital', added({ name: 'Has-Capital' }), 'addedChecks[1].name', 'must be 2 to 40 lower case letters, digits or hyphens, starting with a letter');
oneBad('T30: name with a colon', added({ name: 'gate:discovery' }), 'addedChecks[1].name', 'must be 2 to 40 lower case letters, digits or hyphens, starting with a letter');
test('T31: a repeated name rejects the second and keeps the first', () => {
  const r = addedRun([added({ name: 'same-one', text: 'first' }), added({ name: 'same-one', text: 'second' })]);
  const rej = rejectionOf(r, 'addedChecks[1].name');
  assert.strictEqual(rej.reason, 'repeats the name of an earlier added check');
  assert.deepStrictEqual(r.addedChecks.map((e) => e.text), ['first']);
});
oneBad('T32: stage build', added({ stage: 'build' }), 'addedChecks[1].stage', 'must be one of the five stages');
oneBad('T33: type regex', added({ type: 'regex' }), 'addedChecks[1].type', 'must be one of the four check types');
oneBad('T34a: empty text', added({ text: '' }), 'addedChecks[1].text', 'must be 1 to 120 characters');
oneBad('T34b: text of 121 characters', added({ text: 'x'.repeat(121) }), 'addedChecks[1].text', 'must be 1 to 120 characters', (x) => assert.strictEqual(x.given.length, 100));
oneBad('T34c: text with a control character', added({ text: 'a\u0007b' }), 'addedChecks[1].text', 'must not contain a control character');
oneBad('T35: mode stop', added({ mode: 'stop' }), 'addedChecks[1].mode', 'must be warn or block');
oneBad('T36a: message of 201 characters', added({ message: 'm'.repeat(201) }), 'addedChecks[1].message', 'must be at most 200 characters');
oneBad('T36b: message with a control character', added({ message: 'a\nb' }), 'addedChecks[1].message', 'must not contain a control character');
oneBad('T36c: text a number', added({ text: 7 }), 'addedChecks[1].text', 'must be text');

console.log('AC6: declared CI checks');
test('T37: a valid declared entry with all five fields', () => {
  const e = declared({ guards: 'test-plan', description: 'Runs the unit tests' });
  const r = ciRun([e]);
  assert.deepStrictEqual(r.rejections, []);
  assert.deepStrictEqual(Object.keys(r.ciChecks[0]), CI_KEYS);
  assert.deepStrictEqual(r.ciChecks[0], e);
});
test('T38: guards and description omitted return null', () => {
  const e = ciRun([declared()]).ciChecks[0];
  assert.strictEqual(e.guards, null);
  assert.strictEqual(e.description, null);
});
function oneBadCi(label, bad, setting, reason) {
  test(label, () => {
    const r = ciRun([declared({ name: 'first-ok' }), bad, declared({ name: 'third-ok', job: 'other' })]);
    const rej = rejectionOf(r, setting);
    if (reason) assert.strictEqual(rej.reason, reason);
    assert.deepStrictEqual(r.ciChecks.map((e) => e.name), ['first-ok', 'third-ok']);
    assert.deepStrictEqual(r.settings, PLATFORM_SETTINGS);
  });
}
oneBadCi('T39: workflowFile not under .github/workflows/', declared({ name: 'bad-path', workflowFile: 'ci.yml' }), 'ciChecks[1].workflowFile', 'must be a .yml or .yaml file under .github/workflows/, at most 100 characters');
oneBadCi('T40: workflowFile ending .txt', declared({ name: 'bad-path', workflowFile: '.github/workflows/ci.txt' }), 'ciChecks[1].workflowFile', 'must be a .yml or .yaml file under .github/workflows/, at most 100 characters');
oneBadCi('T41: workflowFile holding ..', declared({ name: 'bad-path', workflowFile: '.github/workflows/../x.yml' }), 'ciChecks[1].workflowFile', 'must be a .yml or .yaml file under .github/workflows/, at most 100 characters');
oneBadCi('T42: workflowFile holding a backslash', declared({ name: 'bad-path', workflowFile: '.github/workflows/a\\b.yml' }), 'ciChecks[1].workflowFile', 'must be a .yml or .yaml file under .github/workflows/, at most 100 characters');
oneBadCi('T43: workflowFile of 101 characters', declared({ name: 'bad-path', workflowFile: '.github/workflows/' + 'a'.repeat(101 - 18 - 4) + '.yml' }), 'ciChecks[1].workflowFile', 'must be a .yml or .yaml file under .github/workflows/, at most 100 characters');
test('T44: .yaml is accepted and 100 characters is accepted', () => {
  const long = '.github/workflows/' + 'a'.repeat(100 - 18 - 5) + '.yaml';
  assert.strictEqual(long.length, 100);
  const r = ciRun([declared({ workflowFile: '.github/workflows/ci.yaml' }), declared({ name: 'long-one', workflowFile: long })]);
  assert.strictEqual(r.ciChecks.length, 2);
  assert.deepStrictEqual(r.rejections, []);
});
oneBadCi('T45a: job empty', declared({ name: 'bad-job', job: '' }), 'ciChecks[1].job', 'must be 1 to 100 characters');
oneBadCi('T45b: job of 101 characters', declared({ name: 'bad-job', job: 'j'.repeat(101) }), 'ciChecks[1].job', 'must be 1 to 100 characters');
oneBadCi('T45c: job with a control character', declared({ name: 'bad-job', job: 'a\tb' }), 'ciChecks[1].job', 'must not contain a control character');
oneBadCi('T46: guards build', declared({ name: 'bad-guard', guards: 'build' }), 'ciChecks[1].guards', 'must be one of the five stages');
oneBadCi('T47: description of 201 characters', declared({ name: 'bad-desc', description: 'd'.repeat(201) }), 'ciChecks[1].description', 'must be at most 200 characters');
oneBadCi('T47b: an unknown key', declared({ name: 'bad-key', extra: 1 }), 'ciChecks[1].extra', 'is not a key of a declared check');
oneBadCi('T47c: an entry that is not an object', 'x', 'ciChecks[1]', 'must be an object');
test('T48: a repeated pair is rejected; the same file with another job is accepted', () => {
  const r = ciRun([declared({ name: 'one-aa' }), declared({ name: 'two-bb' }), declared({ name: 'three-cc', job: 'lint' })]);
  const rej = rejectionOf(r, 'ciChecks[1].job');
  assert.strictEqual(rej.reason, 'repeats the workflow file and job of an earlier declared check');
  assert.deepStrictEqual(r.ciChecks.map((e) => e.name), ['one-aa', 'three-cc']);
});
test('T49: a repeated declared name is rejected; the same name in addedChecks and ciChecks is accepted', () => {
  const r = ciRun([declared({ name: 'dup-nm' }), declared({ name: 'dup-nm', job: 'other' })]);
  const rej = rejectionOf(r, 'ciChecks[1].name');
  assert.strictEqual(rej.reason, 'repeats the name of an earlier declared check');
  const both = run(v2({ addedChecks: [added({ name: 'same-name' })], ciChecks: [declared({ name: 'same-name' })] }));
  assert.deepStrictEqual(both.rejections, []);
  assert.strictEqual(both.addedChecks.length, 1);
  assert.strictEqual(both.ciChecks.length, 1);
});
test('T50: the pair comparison is exact (a different case is a different pair)', () => {
  const r = ciRun([declared({ name: 'one-aa' }), declared({ name: 'two-bb', workflowFile: '.github/workflows/CI.yml' }), declared({ name: 'three-cc', job: 'Test' })]);
  assert.deepStrictEqual(r.rejections, []);
  assert.strictEqual(r.ciChecks.length, 3);
});

console.log('AC7: counts over the limits');
const many = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const addedN = (i) => added({ name: 'chk-' + String(i).padStart(2, '0') });
const ciN = (i) => declared({ name: 'job-' + String(i).padStart(2, '0'), job: 'job' + i });
test('T51: 10 added checks are all returned', () => {
  const r = addedRun(many(10, addedN));
  assert.strictEqual(r.addedChecks.length, 10);
  assert.deepStrictEqual(r.rejections, []);
});
test('T52: 11 returns 10 and rejects the eleventh', () => {
  const r = addedRun(many(11, addedN));
  assert.strictEqual(r.addedChecks.length, 10);
  assert.strictEqual(r.rejections.length, 1);
  assert.strictEqual(rejectionOf(r, 'addedChecks[10]').reason, 'more than 10 entries');
});
test('T53: 20 declared are returned and 21 rejects the last', () => {
  assert.strictEqual(ciRun(many(20, ciN)).ciChecks.length, 20);
  const r = ciRun(many(21, ciN));
  assert.strictEqual(r.ciChecks.length, 20);
  assert.strictEqual(rejectionOf(r, 'ciChecks[20]').reason, 'more than 20 entries');
});
test('T54: 12 entries with an invalid third give 9 valid, one own fault and two for the limit', () => {
  const list = many(12, addedN);
  list[2] = added({ name: 'chk-02', type: 'regex' });
  const r = addedRun(list);
  assert.strictEqual(r.addedChecks.length, 9);
  assert.strictEqual(r.rejections.length, 3);
  assert.deepStrictEqual(r.rejections.map((x) => x.setting), ['addedChecks[2].type', 'addedChecks[10]', 'addedChecks[11]']);
  assert.strictEqual(r.rejections[1].reason, 'more than 10 entries');
  assert.strictEqual(r.rejections[2].reason, 'more than 10 entries');
});

console.log('AC8: a key that is not an array');
test('T55: addedChecks as an object is rejected as a whole and the rest applies', () => {
  const r = run(v2({ addedChecks: {}, thresholds: { acceptanceCriteriaMinimum: 5 } }));
  assert.strictEqual(rejectionOf(r, 'addedChecks').reason, 'addedChecks must be an array');
  assert.strictEqual(r.settings.acceptanceCriteriaMinimum, 5);
  assertAllOldAndEmpty(r);
});
test('T56: ciChecks as text is rejected as a whole', () => {
  const r = run(v2({ ciChecks: 'x', addedChecks: [added()] }));
  assert.strictEqual(rejectionOf(r, 'ciChecks').reason, 'ciChecks must be an array');
  assert.strictEqual(r.addedChecks.length, 1);
  assert.deepStrictEqual(r.ciChecks, []);
});

console.log('AC9: order, and never weaker than the platform');
test('T57: rejections are ordered thresholds, modes, note, added checks, declared checks', () => {
  const text = JSON.stringify({
    schemaVersion: 2,
    ciChecks: [declared({ job: '' })],
    addedChecks: [added({ type: 'nope' })],
    note: 5,
    modes: { discovery: 'maybe' },
    thresholds: { acceptanceCriteriaMinimum: 1 },
  });
  const r = run(text);
  assert.deepStrictEqual(r.rejections.map((x) => x.setting), ['thresholds.acceptanceCriteriaMinimum', 'modes.discovery', 'note', 'addedChecks[0].type', 'ciChecks[0].job']);
});
test('T58: a file whose entries are all rejected still has the platform values', () => {
  const r = run(v2({ addedChecks: [1, 2], ciChecks: [3] }));
  assert.deepStrictEqual(r.settings, PLATFORM_SETTINGS);
  assert.strictEqual(r.rejections.length, 3);
  assertAllOldAndEmpty(r);
});
test('T59: a valid raise and an invalid added check in one file apply the raise', () => {
  const r = run(v2({ thresholds: { acceptanceCriteriaMinimum: 6 }, addedChecks: [added({ stage: 'x' })] }));
  assert.strictEqual(r.settings.acceptanceCriteriaMinimum, 6);
  assert.strictEqual(r.rejections.length, 1);
});
test('T60: no result settings value is lower than the platform value', () => {
  const texts = [v2({}), v2({ addedChecks: many(12, addedN) }), v2({ ciChecks: 1, addedChecks: 2 }), '{"schemaVersion":2,"thresholds":{"acceptanceCriteriaMinimum":1},"modes":{"definition-of-ready":"warn"}}'];
  texts.forEach((t) => {
    const r = run(t);
    assert.ok(r.settings.acceptanceCriteriaMinimum >= 3 && r.settings.givenWhenThenMinimum >= 3);
    assert.strictEqual(r.settings.modes['definition-of-ready'], 'block');
  });
});

console.log('AC10: hostile values');
const protoBefore = Object.getOwnPropertyNames(Object.prototype).sort();
const globalBefore = Object.getOwnPropertyNames(global).sort();
test('T61: hostile text comes back only as plain strings and never throws', () => {
  ['</script><b>', 'a.*b', '(', '${x}', "constructor.constructor('return 1')()"].forEach((text) => {
    const r = addedRun([added({ text, message: text })]);
    assert.strictEqual(r.addedChecks[0].text, text);
    assert.strictEqual(r.addedChecks[0].message, text);
  });
  const big = run(v2({ addedChecks: [added({ text: 'x'.repeat(100000) })] }));
  assert.strictEqual(big.state, 'malformed');
  assert.strictEqual(big.notices[0].text, 'the file is over 10240 bytes');
});
test('T62: an entry holding __proto__ makes the whole file malformed', () => {
  const r = run('{"schemaVersion":2,"addedChecks":[{"name":"ab","__proto__":{"x":1}}]}');
  assert.strictEqual(r.state, 'malformed');
  assert.strictEqual(r.notices[0].text, 'the file holds a forbidden key');
  assertAllOldAndEmpty(r);
});
test('T63: an entry key constructor makes the whole file malformed', () => {
  const r = run('{"schemaVersion":2,"ciChecks":[{"name":"ab","constructor":{}}]}');
  assert.strictEqual(r.state, 'malformed');
  assert.strictEqual(r.notices[0].text, 'the file holds a forbidden key');
  assertAllOldAndEmpty(r);
});
test('T64: nothing was added to Object.prototype or the global object', () => {
  assert.deepStrictEqual(Object.getOwnPropertyNames(Object.prototype).sort(), protoBefore);
  assert.deepStrictEqual(Object.getOwnPropertyNames(global).sort(), globalBefore);
  assert.strictEqual(({}).x, undefined);
});
test('T65: deeply nested arrays in a field are rejected with no throw', () => {
  const deep = '['.repeat(2000) + ']'.repeat(2000);
  const r = run('{"schemaVersion":2,"addedChecks":[{"name":"ab-cd","stage":"discovery","type":"text-present","text":' + deep + '}]}');
  assert.strictEqual(r.state, 'file');
  assert.strictEqual(r.rejections.length, 1);
  assert.strictEqual(r.rejections[0].setting, 'addedChecks[0].text');
  assert.strictEqual(r.rejections[0].reason, 'must be text');
  assert.ok(typeof r.rejections[0].given === 'string' && r.rejections[0].given.length <= 100);
});
test('T66: the module source holds no evaluation, pattern construction or I/O', () => {
  const src = fs.readFileSync(MODULE_PATH, 'utf8');
  ['eval(', 'new Function', 'new RegExp(', 'RegExp(', "require('vm')", 'child_process', "require('fs')", "require('http')", "require('https')", "require('net')"].forEach((s) => {
    assert.ok(!src.includes(s), 'source holds ' + s);
  });
  const requires = src.match(/require\([^)]*\)/g) || [];
  assert.deepStrictEqual(requires, ["require('crypto')"]);
});
test('T67: every reason is one of a fixed list and never echoes a value', () => {
  const FIXED = new Set([
    'must be an object', 'is not a key of an added check', 'is not a key of a declared check', 'must be text',
    'must be 2 to 40 lower case letters, digits or hyphens, starting with a letter', 'repeats the name of an earlier added check',
    'repeats the name of an earlier declared check', 'must be one of the five stages', 'must be one of the four check types',
    'must be 1 to 120 characters', 'must not contain a control character', 'must be warn or block', 'must be at most 200 characters',
    'must be a .yml or .yaml file under .github/workflows/, at most 100 characters', 'must be 1 to 100 characters',
    'repeats the workflow file and job of an earlier declared check', 'more than 10 entries', 'more than 20 entries',
    'addedChecks must be an array', 'ciChecks must be an array', 'must not be only spaces or line breaks',
  ]);
  assert.ok(allReasons.size > 10, 'reasons were collected: ' + allReasons.size);
  allReasons.forEach((r) => assert.ok(FIXED.has(r), 'reason not in the fixed list: ' + r));
});
test('T68: returned entries hold only the stated fields', () => {
  const r = run(v2({ addedChecks: [added()], ciChecks: [declared()] }));
  assert.deepStrictEqual(Object.keys(r.addedChecks[0]), ADDED_KEYS);
  assert.deepStrictEqual(Object.keys(r.ciChecks[0]), CI_KEYS);
});

console.log('Owner decision 2026-12-22 (review finding L2): blank added check text');
const BLANK = 'must not be only spaces or line breaks';
[['spaces', '   '], ['one space', ' '], ['tabs', '\t\t'], ['newlines', '\n\n'], ['carriage returns', '\r\r'], ['a mix', ' \t\n \r ']].forEach(([label, text]) => {
  test('T70 ' + label + ': whitespace-only text rejects that entry alone with a fixed reason', () => {
    const r = addedRun([added({ name: 'first-ok' }), added({ name: 'blank-one', text }), added({ name: 'third-ok' })]);
    const rej = r.rejections.filter((x) => x.setting === 'addedChecks[1].text');
    assert.strictEqual(rej.length, 1);
    assert.strictEqual(rej[0].reason, BLANK);
    assert.deepStrictEqual(r.addedChecks.map((e) => e.name), ['first-ok', 'third-ok']);
    assert.deepStrictEqual(r.settings, PLATFORM_SETTINGS);
  });
});
test('T71: text with surrounding spaces and real content is accepted and returned untrimmed', () => {
  const r = addedRun([added({ text: '  Owner  ' }), added({ name: 'inner-sp', text: 'two  words' })]);
  assert.deepStrictEqual(r.rejections, []);
  assert.strictEqual(r.addedChecks[0].text, '  Owner  ');
  assert.strictEqual(r.addedChecks[1].text, 'two  words');
});
test('T72: the blank rule applies to the added check text only (a declared job keeps its own rules)', () => {
  const r = ciRun([declared({ job: 'a b' })]);
  assert.deepStrictEqual(r.rejections, []);
});

console.log('AC11: time');
test('T69: a 10240 byte file full of entries is read in under 20 ms on average', () => {
  const list = many(10, (i) => added({ name: 'chk-' + String(i).padStart(2, '0'), text: 't'.repeat(120), message: 'm'.repeat(200) }));
  const ci = many(20, (i) => declared({ name: 'job-' + String(i).padStart(2, '0'), job: 'job' + i, guards: 'definition', description: 'd'.repeat(120) }));
  let text = v2({ addedChecks: list, ciChecks: ci });
  assert.ok(Buffer.byteLength(text) <= 10240, 'file size ' + Buffer.byteLength(text));
  // top the file up to the limit with a note so the size is near the largest allowed
  const room = 10240 - Buffer.byteLength(text) - Buffer.byteLength(',"note":""');
  text = v2({ addedChecks: list, ciChecks: ci, note: 'n'.repeat(Math.min(room, 500)) });
  assert.ok(Buffer.byteLength(text) <= 10240);
  assert.ok(Buffer.byteLength(text) > 8000, 'file size ' + Buffer.byteLength(text));
  const start = process.hrtime.bigint();
  let last;
  for (let i = 0; i < 100; i += 1) last = run(text);
  const mean = Number(process.hrtime.bigint() - start) / 1e6 / 100;
  console.log('       mean ' + mean.toFixed(3) + ' ms');
  assert.strictEqual(last.addedChecks.length, 10);
  assert.strictEqual(last.ciChecks.length, 20);
  assert.ok(mean < 20, 'mean ' + mean);
});

console.log('Independent review additions (R1 to R21)');
const NAME_FAULT = 'must be 2 to 40 lower case letters, digits or hyphens, starting with a letter';
const noKey = (obj, key) => { const c = Object.assign({}, obj); delete c[key]; return c; };
oneBad('R1: name missing', noKey(added(), 'name'), 'addedChecks[1].name', 'must be text');
oneBad('R2: text missing', noKey(added(), 'text'), 'addedChecks[1].text', 'must be text');
oneBad('R3: text a number', added({ text: 5 }), 'addedChecks[1].text', 'must be text');
oneBad('R4: text null', added({ text: null }), 'addedChecks[1].text', 'must be text');
oneBad('R5: type missing', noKey(added(), 'type'), 'addedChecks[1].type', 'must be one of the four check types');
oneBad('R6: stage missing', noKey(added(), 'stage'), 'addedChecks[1].stage', 'must be one of the five stages');
oneBad('R7: name with a leading digit', added({ name: '1abc' }), 'addedChecks[1].name', NAME_FAULT);
oneBad('R8: name with an upper case letter in the middle', added({ name: 'abC' }), 'addedChecks[1].name', NAME_FAULT);
oneBad('R9: name with an underscore', added({ name: 'ab_c' }), 'addedChecks[1].name', NAME_FAULT);
oneBad('R10: mode null', added({ mode: null }), 'addedChecks[1].mode', 'must be warn or block');
oneBad('R11: message null', added({ message: null }), 'addedChecks[1].message', 'must be text');
oneBad('R12: an added check with a guards key', added({ guards: 'definition' }), 'addedChecks[1].guards', 'is not a key of an added check');
oneBad('R13: unknown key longer than 100 characters is cut in the setting', added({ ['k'.repeat(150)]: 1 }), 'addedChecks[1].' + 'k'.repeat(100), 'is not a key of an added check');
test('R14: a name of exactly 40 characters is accepted', () => {
  const r = addedRun([added({ name: 'a'.repeat(40) })]);
  assert.strictEqual(r.addedChecks.length, 1);
  assert.deepStrictEqual(r.rejections, []);
});
test('R15: ciChecks null optional fields are rejected, a text key is not a declared key', () => {
  const r = ciRun([declared({ name: 'one-ok', guards: null }), declared({ name: 'two-ok', description: null }), declared({ name: 'three-ok', text: 'x' })]);
  assert.deepStrictEqual(r.ciChecks, []);
  assert.deepStrictEqual(r.rejections.map((x) => x.setting), ['ciChecks[0].guards', 'ciChecks[1].description', 'ciChecks[2].text']);
});
test('R16: two different pairs whose texts joined are the same are both accepted', () => {
  const r = ciRun([declared({ name: 'one-ok', workflowFile: '.github/workflows/a.yml', job: '.ymlx' }), declared({ name: 'two-ok', workflowFile: '.github/workflows/a.yml.yml', job: 'x' })]);
  assert.strictEqual(r.ciChecks.length, 2);
  assert.deepStrictEqual(r.rejections, []);
});
test('R17: text of 120 characters outside the basic plane is accepted (length is counted in characters)', () => {
  const r = addedRun([added({ text: '\u{1F600}'.repeat(120) })]);
  assert.strictEqual(r.addedChecks.length, 1);
  const r2 = addedRun([added({ text: '\u{1F600}'.repeat(121) })]);
  assert.strictEqual(r2.addedChecks.length, 0);
});
test('R18: a delete character (U+007F) in text is rejected', () => {
  const r = addedRun([added({ text: 'a\u007fb' })]);
  assert.strictEqual(r.addedChecks.length, 0);
  assert.strictEqual(r.rejections[0].reason, 'must not contain a control character');
});
test('R19: a version 2 file with an unknown top level key lists it as not recognised', () => {
  const r = run(v2({ addedChecks: [added()], mystery: 1 }));
  assert.deepStrictEqual(r.notRecognised, ['mystery']);
  assert.strictEqual(r.addedChecks.length, 1);
});
test('R20: the file size limit is 10240 bytes for a version 2 file', () => {
  const base = v2({ note: '' });
  const ok = v2({ note: 'n'.repeat(10240 - Buffer.byteLength(base)) });
  assert.strictEqual(Buffer.byteLength(ok), 10240);
  assert.strictEqual(run(ok).state, 'file');
  const over = run(v2({ note: 'n'.repeat(10241 - Buffer.byteLength(base)) }));
  assert.strictEqual(over.state, 'malformed');
  assert.strictEqual(over.notices[0].text, 'the file is over 10240 bytes');
});
test('R21: the result arrays are fresh on every call', () => {
  const a = run(v1({}));
  a.addedChecks.push('x');
  a.ciChecks.push('y');
  const b = run(v1({}));
  assert.deepStrictEqual(b.addedChecks, []);
  assert.deepStrictEqual(b.ciChecks, []);
  const c = run(null);
  c.addedChecks.push('z');
  assert.deepStrictEqual(run(null).addedChecks, []);
});

oneBad('R22: name with a leading upper case letter', added({ name: 'Abc' }), 'addedChecks[1].name', NAME_FAULT);
test('R23: a workflowFile that is not text, or holds a control character, is rejected', () => {
  const r = ciRun([declared({ name: 'one-ok', workflowFile: 5 }), declared({ name: 'two-ok', workflowFile: '.github/workflows/a\nb.yml' }), declared({ name: 'three-ok', workflowFile: null })]);
  assert.deepStrictEqual(r.ciChecks, []);
  assert.deepStrictEqual(r.rejections.map((x) => x.setting), ['ciChecks[0].workflowFile', 'ciChecks[1].workflowFile', 'ciChecks[2].workflowFile']);
  assert.strictEqual(r.rejections[0].reason, 'must be text');
});
test('R24: an added check with several faults is rejected once, for the first fault in field order', () => {
  const r1 = addedRun([added({ name: 'BAD', stage: 'build', type: 'regex', text: '' })]);
  assert.deepStrictEqual(r1.rejections.map((x) => x.setting), ['addedChecks[0].name']);
  const r2 = addedRun([added({ stage: 'build', type: 'regex', text: '' })]);
  assert.deepStrictEqual(r2.rejections.map((x) => x.setting), ['addedChecks[0].stage']);
  const r3 = addedRun([added({ type: 'regex', text: '' })]);
  assert.deepStrictEqual(r3.rejections.map((x) => x.setting), ['addedChecks[0].type']);
  const r4 = addedRun([added({ text: '', mode: 'stop', message: 5 })]);
  assert.deepStrictEqual(r4.rejections.map((x) => x.setting), ['addedChecks[0].text']);
});
test('R25: a declared check with several faults is rejected once, for the first fault in field order', () => {
  const r1 = ciRun([declared({ workflowFile: 'x.txt', job: '' })]);
  assert.deepStrictEqual(r1.rejections.map((x) => x.setting), ['ciChecks[0].workflowFile']);
  const r2 = ciRun([declared({ job: '', guards: 'build' })]);
  assert.deepStrictEqual(r2.rejections.map((x) => x.setting), ['ciChecks[0].job']);
});

console.log('[gac-s18a] Results: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
