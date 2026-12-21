#!/usr/bin/env node
'use strict';

// gac-s10a1: one pure function turns an organisation's rule file text into effective settings, never below a platform
// floor. Plain Node, no dependencies. Expected hashes are computed here with crypto, never with the module's own function
// (except in the one place that compares hashRuleText with the result's hash).

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const repoRoot = path.resolve(__dirname, '..');
const MODULE_PATH = path.join(repoRoot, 'src', 'enforcement', 'tenant-rules.js');
const FIXTURE_PATH = path.join(__dirname, 'fixtures', 'gac-s10a1-gwt-above-criteria.json');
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
const EMPTY_SHA = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
const HEX64 = /^[0-9a-f]{64}$/;

const run = (text, floors, modes) => lib().interpretTenantRules(text, floors || FLOORS, modes || MODES);
const v1 = (extra) => JSON.stringify(Object.assign({ schemaVersion: 1 }, extra));
const toBuf = (x) => (Buffer.isBuffer(x) ? x : Buffer.from(x, 'utf8'));
// Independent normaliser, written over latin1 so it shares no logic with the module: drop a leading BOM, CRLF to LF.
const expectedHash = (x) => {
  const raw = toBuf(x).toString('latin1').replace(/^\xEF\xBB\xBF/, '').replace(/\r\n/g, '\n');
  return crypto.createHash('sha256').update(Buffer.from(raw, 'latin1')).digest('hex');
};
const reasonOf = (r) => r.notices[0].text;

function assertMalformed(r, reason, sentinels) {
  assert.strictEqual(r.state, 'malformed');
  assert.strictEqual(r.settings, null);
  assert.strictEqual(r.notices.length, 1);
  assert.strictEqual(r.notices[0].kind, 'malformed');
  assert.strictEqual(r.notices[0].text, reason);
  assert.strictEqual(r.note, null);
  assert.strictEqual(r.schemaVersion, null);
  assert.ok(HEX64.test(r.hash), 'hash is returned for a malformed file: ' + r.hash);
  const all = JSON.stringify(r);
  (sentinels || []).forEach((s) => assert.ok(!all.includes(s), 'result leaks ' + s));
}

// ---------------------------------------------------------------------------------------------------------------------
// Task 1: no text, the normaliser and the hash (AC1, AC11, T52)
// ---------------------------------------------------------------------------------------------------------------------
console.log('Task 1: no file, hash');

[['T1 undefined', undefined], ['T2 null', null]].forEach(([label, input]) => {
  test(label + ': no file text gives the platform values, state no-file, hash none, one no-file notice (AC1)', () => {
    const r = run(input);
    assert.strictEqual(r.state, 'no-file');
    assert.strictEqual(r.hash, 'none');
    assert.deepStrictEqual(r.settings, PLATFORM_SETTINGS);
    assert.strictEqual(r.notices.length, 1);
    assert.strictEqual(r.notices[0].kind, 'no-file');
    assert.deepStrictEqual(r.rejections, []);
    assert.deepStrictEqual(r.notRecognised, []);
    assert.strictEqual(r.note, null);
    assert.strictEqual(r.schemaVersion, null);
  });
});

test('T3: the platform values come from the arguments, not constants (AC1)', () => {
  const allBlock = { discovery: 'block', 'benefit-metric': 'block', definition: 'block', 'test-plan': 'block', 'definition-of-ready': 'block' };
  const r = run(undefined, { acceptanceCriteriaMinimum: 5, givenWhenThenMinimum: 5 }, allBlock);
  assert.strictEqual(r.settings.acceptanceCriteriaMinimum, 5);
  assert.strictEqual(r.settings.givenWhenThenMinimum, 5);
  assert.deepStrictEqual(r.settings.modes, allBlock);
});

test('T3b: the whole check-modes file may be passed as the platform modes', () => {
  const whole = JSON.parse(fs.readFileSync(path.join(repoRoot, 'governance', 'check-modes.json'), 'utf8'));
  assert.deepStrictEqual(run(undefined, FLOORS, whole).settings, PLATFORM_SETTINGS);
});

test('T3c: floors or platform modes that are not valid throw, never a silent default', () => {
  assert.throws(() => run(undefined, { acceptanceCriteriaMinimum: 'x', givenWhenThenMinimum: 3 }), TypeError);
  assert.throws(() => lib().interpretTenantRules(undefined, null, MODES), TypeError);
  assert.throws(() => run(undefined, FLOORS, { discovery: 'warn' }), TypeError);
  assert.throws(() => run(undefined, FLOORS, Object.assign({}, MODES, { discovery: 'strict' })), TypeError);
});

test('T3d: text that is neither a string nor a Buffer throws', () => {
  assert.throws(() => run(42), TypeError);
  assert.throws(() => run({}), TypeError);
});

test('T52a: hashRuleText of nothing is none, of the empty string is the SHA-256 of nothing', () => {
  const { hashRuleText } = lib();
  assert.strictEqual(hashRuleText(null), 'none');
  assert.strictEqual(hashRuleText(undefined), 'none');
  assert.strictEqual(hashRuleText(''), EMPTY_SHA);
  assert.strictEqual(hashRuleText(Buffer.alloc(0)), EMPTY_SHA);
});

test('T52b: a lone carriage return is kept; only CRLF becomes LF', () => {
  const { hashRuleText } = lib();
  assert.strictEqual(hashRuleText('a\rb'), crypto.createHash('sha256').update('a\rb').digest('hex'));
  assert.notStrictEqual(hashRuleText('a\rb'), hashRuleText('a\nb'));
  assert.strictEqual(hashRuleText('a\r\nb'), hashRuleText('a\nb'));
  assert.strictEqual(hashRuleText('a\r\r\nb'), crypto.createHash('sha256').update('a\r\nb').digest('hex'));
});

test('T52c: only a leading BOM is removed, once', () => {
  const { hashRuleText } = lib();
  assert.strictEqual(hashRuleText('﻿abc'), crypto.createHash('sha256').update('abc').digest('hex'));
  assert.strictEqual(hashRuleText('a﻿bc'), crypto.createHash('sha256').update('a﻿bc').digest('hex'));
  assert.strictEqual(hashRuleText('﻿﻿abc'), crypto.createHash('sha256').update('﻿abc').digest('hex'));
});

test('T52d: a Buffer and the same string hash alike; invalid UTF-8 bytes are hashed as they are', () => {
  const { hashRuleText } = lib();
  assert.strictEqual(hashRuleText(Buffer.from('héllo', 'utf8')), hashRuleText('héllo'));
  const bad = Buffer.from([0x7b, 0xff, 0xfe, 0x7d]);
  assert.strictEqual(hashRuleText(bad), crypto.createHash('sha256').update(bad).digest('hex'));
});

// ---------------------------------------------------------------------------------------------------------------------
// Task 2: the malformed gate before the key scanner (AC8 rows, AC9, AC10, AC12)
// ---------------------------------------------------------------------------------------------------------------------
console.log('Task 2: malformed gate, size');

const S = 'zzSentinelKey';
const SV = 'zzSentinelValue';
[
  ['T24', '{"schemaVersion":1,"' + S + '": ' + SV + '}', 'not valid JSON'],
  ['T25', '', 'the file is empty'],
  ['T26', '[1,2]', 'the file is not a JSON object'],
  ['T27', '"' + SV + '"', 'the file is not a JSON object'],
  ['T28', 'null', 'the file is not a JSON object'],
  ['T29', '{"thresholds":{}}', 'schemaVersion is missing or not 1 or 2'],
  ['T30', '{"schemaVersion":"1"}', 'schemaVersion is missing or not 1 or 2'],
  ['T31', '{"schemaVersion":3}', 'schemaVersion is missing or not 1 or 2'],
  ['T31b', '{"schemaVersion":true}', 'schemaVersion is missing or not 1 or 2'],
  ['T31c', '{"schemaVersion":null}', 'schemaVersion is missing or not 1 or 2'],
  ['T31d', '{"schemaVersion":1,"x":1', 'not valid JSON'],
  ['T31e', '{"schemaVersion":1,}', 'not valid JSON'],
  ['T31f', '   ', 'not valid JSON'],
  ['T31g', '﻿', 'the file is empty'],
  ['T42', '{"schemaVersion":1}{"x":1}', 'not valid JSON'],
  ['T36', Buffer.from([0x7b, 0xff, 0xfe, 0x7d]), 'the file is not valid UTF-8'],
  ['T36b', 'caf�', 'the file is not valid UTF-8'],
  ['T36c', Buffer.from([0x7b, 0xc3, 0x28, 0x7d]), 'the file is not valid UTF-8'],
].forEach(([label, input, reason]) => {
  test(label + ': malformed with reason "' + reason + '" and no echo (AC8)', () => {
    const r = run(input);
    assertMalformed(r, reason, [S, SV]);
    if (label === 'T25') assert.strictEqual(r.hash, EMPTY_SHA);
  });
});

test('T31h: schemaVersion written 1.0 or 1e0 is the number 1 and is accepted', () => {
  assert.strictEqual(run('{"schemaVersion":1.0}').state, 'file');
  assert.strictEqual(run('{"schemaVersion":1e0}').state, 'file');
});

function padded(bytes, filler) {
  const head = '{"schemaVersion":1,"pad":"';
  const tail = '"}';
  const room = bytes - Buffer.byteLength(head + tail);
  const fill = filler === 'multi' ? 'é'.repeat(Math.floor(room / 2)) + 'x'.repeat(room % 2) : 'x'.repeat(room);
  const text = head + fill + tail;
  assert.strictEqual(Buffer.byteLength(text), bytes, 'padding recipe');
  return text;
}

test('T45: a multi-byte file under 10240 characters but over 10240 bytes is malformed (AC9)', () => {
  const text = '{"schemaVersion":1,"pad":"' + 'é'.repeat(6000) + '"}';
  assert.ok(text.length < 10240 && Buffer.byteLength(text) > 10240);
  assertMalformed(run(text), 'the file is over 10240 bytes');
});
test('T46: a multi-byte file of exactly 10240 bytes is accepted (AC9)', () => {
  assert.strictEqual(run(padded(10240, 'multi')).state, 'file');
});
test('T47: an ASCII file of exactly 10240 bytes is accepted (AC9)', () => {
  assert.strictEqual(run(padded(10240)).state, 'file');
});
test('T48: an ASCII file of exactly 10241 bytes is malformed (AC9)', () => {
  assertMalformed(run(padded(10241)), 'the file is over 10240 bytes');
});
test('T48b: the size check is the same for a Buffer', () => {
  assert.strictEqual(run(Buffer.from(padded(10240))).state, 'file');
  assertMalformed(run(Buffer.from(padded(10241))), 'the file is over 10240 bytes');
});

test('T49: size is measured after normalisation, so CRLF does not push a file over (AC10)', () => {
  const head = '{' + '\n'.repeat(150) + '"schemaVersion":1';
  const lf = head + ' '.repeat(10200 - Buffer.byteLength(head) - 1) + '}';
  const crlf = lf.replace(/\n/g, '\r\n');
  assert.strictEqual(Buffer.byteLength(lf), 10200);
  assert.ok(Buffer.byteLength(crlf) > 10240);
  const a = run(lf);
  const b = run(crlf);
  assert.strictEqual(a.state, 'file');
  assert.strictEqual(b.state, 'file');
  assert.deepStrictEqual(a, b);
});

test('T49b: a byte order mark does not count towards the size', () => {
  assert.strictEqual(run('﻿' + padded(10240)).state, 'file');
});

test('T53: a malformed file still returns the hash of its normalised bytes, CRLF text (AC12)', () => {
  const text = '{"schemaVersion":1,\r\n"x": nope}\r\n';
  const r = run(text);
  assertMalformed(r, 'not valid JSON');
  assert.strictEqual(r.hash, crypto.createHash('sha256').update(text.replace(/\r\n/g, '\n')).digest('hex'));
});
test('T55: a 10241-byte file still returns its hash (AC12)', () => {
  const text = padded(10241);
  assert.strictEqual(run(text).hash, crypto.createHash('sha256').update(text).digest('hex'));
});
test('T55b: invalid UTF-8 bytes still return the hash of their bytes (AC12)', () => {
  const b = Buffer.from([0x7b, 0xff, 0xfe, 0x7d]);
  assert.strictEqual(run(b).hash, crypto.createHash('sha256').update(b).digest('hex'));
});

// ---------------------------------------------------------------------------------------------------------------------
// Task 3: the duplicate and forbidden key scanner (AC8 rows, hardening). Built first on its own tests.
// ---------------------------------------------------------------------------------------------------------------------
console.log('Task 3: key scanner');

const FORBIDDEN = 'the file holds a forbidden key';
const DUPLICATE = 'the file holds a duplicate key';
const scannerRows = [
  ['T32 __proto__ at the top level', '{"schemaVersion":1,"__proto__":{"' + S + '":1}}', FORBIDDEN],
  ['T33 constructor at depth 2', '{"schemaVersion":1,"thresholds":{"constructor":1}}', FORBIDDEN],
  ['T34 prototype at depth 2', '{"schemaVersion":1,"modes":{"prototype":"block"}}', FORBIDDEN],
  ['T35 top-level duplicate', '{"schemaVersion":1,"' + S + '":1,"' + S + '":2}', DUPLICATE],
  ['T38 duplicate in a nested object', '{"schemaVersion":1,"thresholds":{"' + S + '":1,"' + S + '":2}}', DUPLICATE],
  ['T39 duplicate by escape (a and \\u0061)', '{"schemaVersion":1,"a":1,"\\u0061":2}', DUPLICATE],
  ['T40 forbidden key written with an escape', '{"schemaVersion":1,"__pro\\u0074o__":{}}', FORBIDDEN],
  ['T41 forbidden key at depth 4', '{"schemaVersion":1,"thresholds":{"deep":{"deeper":{"__proto__":1}}}}', FORBIDDEN],
  ['T41b forbidden key at depth 6 under an unknown key', '{"schemaVersion":1,"foo":{"a":{"b":{"c":{"d":{"constructor":1}}}}}}', FORBIDDEN],
  ['T41c forbidden key inside an array of objects', '{"schemaVersion":1,"foo":[1,{"x":2},{"prototype":3}]}', FORBIDDEN],
  ['T41d duplicate inside an array of objects', '{"schemaVersion":1,"foo":[{"x":1,"x":2}]}', DUPLICATE],
  ['T41e duplicate inside an array nested in an array', '{"schemaVersion":1,"foo":[[{"y":1},{"z":1,"z":1}]]}', DUPLICATE],
  ['T41f schemaVersion twice', '{"schemaVersion":1,"schemaVersion":1}', DUPLICATE],
  ['T41g duplicate after a long nested object has closed', '{"schemaVersion":1,"a":{"b":{"c":{}}},"d":1,"a":2}', DUPLICATE],
  ['T41h duplicate where one key has an escaped quote', '{"schemaVersion":1,"a\\"b":1,"a\\"b":2}', DUPLICATE],
  ['T41i duplicate where one key is an escaped backslash', '{"schemaVersion":1,"a\\\\":1,"a\\\\":2}', DUPLICATE],
  ['T41j duplicate by surrogate pair escape', '{"schemaVersion":1,"\\ud83d\\ude00":1,"😀":2}', DUPLICATE],
  ['T41k forbidden key after a value holding braces and quotes', '{"schemaVersion":1,"note":"} {\\" ] [ , :","__proto__":1}', FORBIDDEN],
  ['T41l duplicate after a value that ends in a backslash', '{"schemaVersion":1,"note":"ends\\\\","k":1,"k":2}', DUPLICATE],
  ['T41m forbidden key whose name is in a key with a colon before it', '{"schemaVersion":1,"a:b":1,"constructor":2}', FORBIDDEN],
  ['T41n duplicate with the same key in a deeper and a shallower object is NOT a duplicate but a real one follows', '{"schemaVersion":1,"x":{"x":1},"y":1,"y":2}', DUPLICATE],
  ['T41o forbidden key with a unicode-escaped first letter', '{"schemaVersion":1,"\\u005f_proto__":1}', FORBIDDEN],
  ['T41p duplicate keys separated by whitespace and newlines', '{"schemaVersion":1,\n  "k"\n :\n 1 ,\r\n "k" : 2}', DUPLICATE],
];
scannerRows.forEach(([label, text, reason]) => {
  test(label + ' (AC8)', () => assertMalformed(run(text), reason, [S, SV]));
});

test('T41q: the first fault in file order is the one reported', () => {
  assertMalformed(run('{"schemaVersion":1,"a":1,"a":2,"__proto__":1}'), DUPLICATE);
  assertMalformed(run('{"schemaVersion":1,"__proto__":1,"a":1,"a":2}'), FORBIDDEN);
});

test('T54: a forbidden key with a leading BOM still returns the hash of the normalised bytes (AC12)', () => {
  const body = '{"schemaVersion":1,\r\n"__proto__":1}\r\n';
  const r = run('﻿' + body);
  assertMalformed(r, FORBIDDEN);
  assert.strictEqual(r.hash, crypto.createHash('sha256').update(body.replace(/\r\n/g, '\n')).digest('hex'));
});

// Files that must NOT be refused: the scanner is not over-eager.
[
  ['T43 the same key name in two different objects', '{"schemaVersion":1,"thresholds":{"x":1},"modes":{"x":1}}'],
  ['T44 a forbidden word as a value, not a key', '{"schemaVersion":1,"note":"__proto__ constructor prototype"}'],
  ['T44b a forbidden word inside a key that only contains it', '{"schemaVersion":1,"my__proto__":1,"constructors":2,"prototype2":3}'],
  ['T44c the same key in sibling objects of an array', '{"schemaVersion":1,"foo":[{"a":1},{"a":2}]}'],
  ['T44d a key text that appears as a string value elsewhere', '{"schemaVersion":1,"k":"k","j":"k"}'],
  ['T44e a value shaped like a key and a colon', '{"schemaVersion":1,"note":"\\"k\\": 1, \\"k\\": 2"}'],
  ['T44f nested empty objects and arrays', '{"schemaVersion":1,"a":{},"b":[],"c":[[],{}],"d":{"a":{}}}'],
  ['T44g numbers, literals and an exponent', '{"schemaVersion":1,"a":-1.5e+3,"b":true,"c":false,"d":null}'],
  ['T44h the same key at different depths', '{"schemaVersion":1,"a":{"a":{"a":1}}}'],
  ['T44i keys that differ only by case', '{"schemaVersion":1,"Key":1,"key":2,"__Proto__":3}'],
  ['T44j a key with an escaped backslash then a quote closing it', '{"schemaVersion":1,"a\\\\":1,"a":2}'],
  ['T44k keys that look equal only after a wrong decode (a\\\\u0061 is a, backslash, u0061)', '{"schemaVersion":1,"a":1,"\\\\u0061":2}'],
].forEach(([label, text]) => {
  test(label + ' is accepted', () => {
    const r = run(text);
    assert.strictEqual(r.state, 'file', JSON.stringify(r.notices));
    assert.deepStrictEqual(r.rejections.filter((x) => x.setting === 'note').length, 0);
  });
});

test('T44l: a 5000-deep array does not crash the scanner and is not a key fault', () => {
  const text = '{"schemaVersion":1,"deep":' + '['.repeat(4000) + ']'.repeat(4000) + '}';
  assert.ok(Buffer.byteLength(text) <= 10240);
  const r = run(text);
  assert.ok(r.state === 'file' || (r.state === 'malformed' && r.notices[0].text === 'not valid JSON'));
});

test('T44m: a 5000-deep object nest with a forbidden key at the bottom is refused', () => {
  const n = 1000;
  const text = '{"schemaVersion":1,"d":' + '{"a":'.repeat(n) + '{"__proto__":1}' + '}'.repeat(n) + '}';
  assert.ok(Buffer.byteLength(text) <= 10240);
  assertMalformed(run(text), FORBIDDEN);
});

// ---------------------------------------------------------------------------------------------------------------------
// Task 4: the combination rule, the exact reasons and the unknown keys (AC2 to AC7, AC13, AC16, T37)
// ---------------------------------------------------------------------------------------------------------------------
console.log('Task 4: combination rule');

const withModes = (over) => ({ modes: Object.assign({}, PLATFORM_SETTINGS.modes, over) });

test('T4: a valid file applies its two settings and nothing else (AC2)', () => {
  const text = '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":5},"modes":{"discovery":"block"}}';
  const r = run(text);
  assert.strictEqual(r.state, 'file');
  assert.deepStrictEqual(r.settings, Object.assign({ acceptanceCriteriaMinimum: 5, givenWhenThenMinimum: 3 }, withModes({ discovery: 'block' })));
  assert.deepStrictEqual(r.rejections, []);
  assert.deepStrictEqual(r.notRecognised, []);
  assert.deepStrictEqual(r.notices, []);
  assert.strictEqual(r.schemaVersion, 1);
  assert.strictEqual(r.note, null);
  assert.strictEqual(r.hash, crypto.createHash('sha256').update(text).digest('hex'));
});

test('T4b: a different platform mode shows no hard-coded default is used (AC2)', () => {
  const modes = Object.assign({}, MODES, { 'test-plan': 'block' });
  const r = run('{"schemaVersion":1,"modes":{"discovery":"block"}}', FLOORS, modes);
  assert.strictEqual(r.settings.modes['test-plan'], 'block');
  assert.strictEqual(r.settings.modes.discovery, 'block');
});

test('T5: a below-floor threshold and a weaker mode are rejected with exact objects (AC3)', () => {
  const r = run('{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":2},"modes":{"definition-of-ready":"warn","discovery":"block"}}');
  assert.strictEqual(r.settings.acceptanceCriteriaMinimum, 3);
  assert.strictEqual(r.settings.modes['definition-of-ready'], 'block');
  assert.strictEqual(r.settings.modes.discovery, 'block');
  assert.deepStrictEqual(r.rejections, [
    { setting: 'thresholds.acceptanceCriteriaMinimum', given: 2, floor: 3, reason: 'is below the platform floor of 3' },
    { setting: 'modes.definition-of-ready', given: 'warn', floor: 'block', reason: 'is weaker than the platform mode block' },
  ]);
});

test('T5b: a mode equal to the platform mode is accepted; the floor in the reason is the real floor', () => {
  const r = run('{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":3},"modes":{"definition-of-ready":"block","discovery":"warn"}}', { acceptanceCriteriaMinimum: 6, givenWhenThenMinimum: 3 });
  assert.deepStrictEqual(r.rejections, [{ setting: 'thresholds.acceptanceCriteriaMinimum', given: 3, floor: 6, reason: 'is below the platform floor of 6' }]);
  assert.strictEqual(r.settings.acceptanceCriteriaMinimum, 6);
});

test('T5c: when the platform later blocks a stage, an organisation warn for it is rejected as weaker (gac-s6)', () => {
  const r = run('{"schemaVersion":1,"modes":{"test-plan":"warn"}}', FLOORS, Object.assign({}, MODES, { 'test-plan': 'block' }));
  assert.deepStrictEqual(r.rejections, [{ setting: 'modes.test-plan', given: 'warn', floor: 'block', reason: 'is weaker than the platform mode block' }]);
  assert.strictEqual(r.settings.modes['test-plan'], 'block');
});

// AC4: one setting rejected alone, with the exact reason and the witness still applied.
const W = { 'benefit-metric': 'block' };
const witnessModes = Object.assign({}, W);
[
  ['T6', { thresholds: { acceptanceCriteriaMinimum: '4' } }, 'thresholds.acceptanceCriteriaMinimum', '4', 'must be a whole number'],
  ['T7', { thresholds: { acceptanceCriteriaMinimum: true } }, 'thresholds.acceptanceCriteriaMinimum', true, 'must be a whole number'],
  ['T8', { thresholds: { acceptanceCriteriaMinimum: null } }, 'thresholds.acceptanceCriteriaMinimum', null, 'must be a whole number'],
  ['T9', { thresholds: { acceptanceCriteriaMinimum: 4.5 } }, 'thresholds.acceptanceCriteriaMinimum', 4.5, 'must be a whole number'],
  ['T10', { thresholds: { acceptanceCriteriaMinimum: 21 } }, 'thresholds.acceptanceCriteriaMinimum', 21, 'must not be above 20'],
  ['T11', { modes: { discovery: 'strict' } }, 'modes.discovery', 'strict', 'must be warn or block'],
  ['T12', { note: 42 }, 'note', 42, 'the note must be text'],
  ['T13', { note: 'x'.repeat(501) }, 'note', 'x'.repeat(100), 'the note is over 500 characters'],
  ['T14', { note: 'a\nb' }, 'note', 'a\nb', 'the note contains a control character'],
  ['T14b', { thresholds: { givenWhenThenMinimum: 2.5 } }, 'thresholds.givenWhenThenMinimum', 2.5, 'must be a whole number'],
  ['T14c', { thresholds: { givenWhenThenMinimum: 21 } }, 'thresholds.givenWhenThenMinimum', 21, 'must not be above 20'],
  ['T14d', { thresholds: { givenWhenThenMinimum: 1 } }, 'thresholds.givenWhenThenMinimum', 1, 'is below the platform floor of 3'],
  ['T14e', { modes: { discovery: 'BLOCK' } }, 'modes.discovery', 'BLOCK', 'must be warn or block'],
  ['T14f', { modes: { discovery: 1 } }, 'modes.discovery', 1, 'must be warn or block'],
  ['T14g', { note: null }, 'note', null, 'the note must be text'],
  ['T14h', { note: ['a'] }, 'note', '["a"]', 'the note must be text'],
  ['T14i', { thresholds: { acceptanceCriteriaMinimum: -1 } }, 'thresholds.acceptanceCriteriaMinimum', -1, 'is below the platform floor of 3'],
  ['T14j', { thresholds: { acceptanceCriteriaMinimum: { a: 1 } } }, 'thresholds.acceptanceCriteriaMinimum', '{"a":1}', 'must be a whole number'],
  ['T14k', { thresholds: { acceptanceCriteriaMinimum: 'y'.repeat(300) } }, 'thresholds.acceptanceCriteriaMinimum', 'y'.repeat(100), 'must be a whole number'],
].forEach(([label, extra, setting, given, reason]) => {
  test(label + ': ' + setting + ' rejected alone with "' + reason + '" (AC4)', () => {
    const file = Object.assign({}, extra);
    // the witness is a valid setting in the same file, which proves only that setting was rejected
    file.modes = Object.assign({}, W, extra.modes);
    const r = run(v1(file));
    assert.strictEqual(r.state, 'file');
    assert.strictEqual(r.rejections.length, 1, JSON.stringify(r.rejections));
    assert.strictEqual(r.rejections[0].setting, setting);
    assert.strictEqual(r.rejections[0].reason, reason);
    assert.deepStrictEqual(r.rejections[0].given, given);
    assert.ok(!reason.includes(String(given)) || String(given).length < 2, 'the offending value is not in the reason');
    assert.strictEqual(r.settings.modes['benefit-metric'], 'block', 'the witness is applied');
    assert.strictEqual(r.settings.acceptanceCriteriaMinimum, 3);
    assert.strictEqual(r.settings.givenWhenThenMinimum, 3);
    if (setting === 'note') assert.strictEqual(r.note, null);
    if (setting === 'modes.discovery') assert.strictEqual(r.settings.modes.discovery, 'warn');
    const expectFloor = setting.startsWith('thresholds') && reason.startsWith('is below') ? 3 : null;
    assert.strictEqual(r.rejections[0].floor, expectFloor);
  });
});

test('T14l: a rejected mode that is not warn or block has floor null', () => {
  assert.strictEqual(run(v1({ modes: { discovery: 'strict' } })).rejections[0].floor, null);
});

test('T15: a note of exactly 500 astral code points is accepted (AC4)', () => {
  const note = '\u{1F600}'.repeat(500);
  const r = run(v1({ note }));
  assert.deepStrictEqual(r.rejections, []);
  assert.strictEqual(r.note, note);
});
test('T15b: a note of 500 ASCII characters is accepted and 501 is not', () => {
  assert.strictEqual(run(v1({ note: 'n'.repeat(500) })).rejections.length, 0);
  assert.strictEqual(run(v1({ note: '\u{1F600}'.repeat(501) })).rejections[0].reason, 'the note is over 500 characters');
});
[
  ['T16 tab (U+0009)', '\\t'],
  ['T17 delete (U+007F)', '\\u007f'],
  ['T17b null character (U+0000)', '\\u0000'],
  ['T17c unit separator (U+001F)', '\\u001f'],
  ['T17d carriage return', '\\r'],
].forEach(([label, esc]) => {
  test(label + ' in a note is rejected alone (AC4)', () => {
    const r = run('{"schemaVersion":1,"note":"a' + esc + 'b"}');
    assert.strictEqual(r.state, 'file');
    assert.strictEqual(r.rejections.length, 1);
    assert.strictEqual(r.rejections[0].reason, 'the note contains a control character');
    assert.strictEqual(r.note, null);
  });
});
test('T17e: a space (U+0020), U+0080 and a non-Latin note are not control characters', () => {
  assert.strictEqual(run(v1({ note: 'a b \u0080 日本' })).rejections.length, 0);
});
test('T17f: a note that is both too long and holds a control character is rejected once, as too long', () => {
  const r = run(v1({ note: 'x'.repeat(501) + '\n' }));
  assert.strictEqual(r.rejections.length, 1);
  assert.strictEqual(r.rejections[0].reason, 'the note is over 500 characters');
});

[
  ['T18', '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":3,"givenWhenThenMinimum":3},"note":"Our rules"}', 3, 3, 'Our rules'],
  ['T19', '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":1e1,"givenWhenThenMinimum":4.0}}', 10, 4, null],
  ['T20', '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":20,"givenWhenThenMinimum":20}}', 20, 20, null],
  ['T20b', '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":1E1,"givenWhenThenMinimum":4e0}}', 10, 4, null],
].forEach(([label, text, ac, gwt, note]) => {
  test(label + ': valid values are applied (AC5)', () => {
    const r = run(text);
    assert.strictEqual(r.state, 'file');
    assert.strictEqual(r.settings.acceptanceCriteriaMinimum, ac);
    assert.strictEqual(r.settings.givenWhenThenMinimum, gwt);
    assert.strictEqual(r.note, note);
    assert.strictEqual(r.schemaVersion, 1);
    assert.deepStrictEqual(r.rejections, []);
  });
});

test('T20c: 1e999 is not a whole number and is rejected for that setting', () => {
  const r = run('{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":1e999}}');
  assert.strictEqual(r.rejections[0].reason, 'must be a whole number');
  assert.strictEqual(r.settings.acceptanceCriteriaMinimum, 3);
});

test('T21: a thresholds section that is an array is rejected whole (AC6)', () => {
  const r = run('{"schemaVersion":1,"thresholds":[],"modes":{"discovery":"block"}}');
  assert.strictEqual(r.rejections.length, 1);
  assert.strictEqual(r.rejections[0].setting, 'thresholds');
  assert.strictEqual(r.rejections[0].reason, 'must be an object');
  assert.strictEqual(r.rejections[0].floor, null);
  assert.strictEqual(r.settings.acceptanceCriteriaMinimum, 3);
  assert.strictEqual(r.settings.givenWhenThenMinimum, 3);
  assert.strictEqual(r.settings.modes.discovery, 'block');
});
test('T22: a modes section that is a string is rejected whole (AC6)', () => {
  const r = run('{"schemaVersion":1,"modes":"strict","thresholds":{"acceptanceCriteriaMinimum":5}}');
  assert.strictEqual(r.rejections.length, 1);
  assert.strictEqual(r.rejections[0].setting, 'modes');
  assert.strictEqual(r.rejections[0].reason, 'must be an object');
  assert.deepStrictEqual(r.settings.modes, PLATFORM_SETTINGS.modes);
  assert.strictEqual(r.settings.acceptanceCriteriaMinimum, 5);
});
test('T22b: null, a number or true as a section is also rejected whole', () => {
  [['thresholds', 'null'], ['thresholds', '7'], ['modes', 'true'], ['modes', 'null']].forEach(([key, lit]) => {
    const r = run('{"schemaVersion":1,"' + key + '":' + lit + '}');
    assert.strictEqual(r.rejections.length, 1, key + lit);
    assert.strictEqual(r.rejections[0].reason, 'must be an object');
    assert.strictEqual(r.rejections[0].setting, key);
  });
});
test('T22c: a section that is an object and empty is fine', () => {
  const r = run('{"schemaVersion":1,"thresholds":{},"modes":{}}');
  assert.deepStrictEqual(r.rejections, []);
  assert.deepStrictEqual(r.settings, PLATFORM_SETTINGS);
});

test('T23: unknown keys are ignored and listed (AC7)', () => {
  const r = run('{"schemaVersion":1,"foo":1,"thresholds":{"foo":2},"modes":{"deploy":"block"}}');
  assert.strictEqual(r.state, 'file');
  assert.deepStrictEqual(r.settings, PLATFORM_SETTINGS);
  assert.ok(!('deploy' in r.settings.modes));
  assert.deepStrictEqual(r.rejections, []);
  assert.deepStrictEqual(r.notRecognised.slice().sort(), ['foo', 'modes.deploy', 'thresholds.foo']);
});
test('T23b: names that are properties of every object are unknown keys, not settings', () => {
  const r = run('{"schemaVersion":1,"toString":1,"hasOwnProperty":2,"thresholds":{"valueOf":1},"modes":{"toString":"block"}}');
  assert.deepStrictEqual(r.notRecognised.slice().sort(), ['hasOwnProperty', 'modes.toString', 'thresholds.valueOf', 'toString']);
  assert.deepStrictEqual(r.settings, PLATFORM_SETTINGS);
  assert.deepStrictEqual(r.rejections, []);
});
test('T23c: a file with a rejected section lists nothing under it', () => {
  const r = run('{"schemaVersion":1,"thresholds":[{"foo":1}]}');
  assert.deepStrictEqual(r.notRecognised, []);
});
test('T23d: the same name in two sections is listed twice with its own path', () => {
  const r = run('{"schemaVersion":1,"thresholds":{"x":1},"modes":{"x":1}}');
  assert.deepStrictEqual(r.notRecognised.slice().sort(), ['modes.x', 'thresholds.x']);
});

test('T37: a rejected note is cut to its first 100 code points in given (rule outside the ACs)', () => {
  const long = 'y'.repeat(10000);
  const r = run(v1({ note: long }));
  assert.strictEqual(r.rejections.length, 1);
  assert.strictEqual(r.rejections[0].reason, 'the note is over 500 characters');
  assert.strictEqual(Array.from(r.rejections[0].given).length, 100);
  assert.strictEqual(r.rejections[0].given, 'y'.repeat(100));
  const astral = run(v1({ note: '\u{1F600}'.repeat(600) }));
  assert.strictEqual(Array.from(astral.rejections[0].given).length, 100);
  assert.strictEqual(astral.rejections[0].given, '\u{1F600}'.repeat(100));
  assert.ok(JSON.stringify(r).length < 2000, 'the recorded result stays small');
});

test('T56: Given/When/Then above the effective criteria minimum is rejected, from the named fixture (AC13)', () => {
  const buf = fs.readFileSync(FIXTURE_PATH);
  assert.strictEqual(buf.toString('utf8').replace(/\r\n/g, '\n'), '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":4,"givenWhenThenMinimum":5}}\n');
  const a = run(buf.toString('utf8'));
  const b = run(buf);
  [a, b].forEach((r) => {
    assert.strictEqual(r.state, 'file');
    assert.strictEqual(r.settings.acceptanceCriteriaMinimum, 4);
    assert.strictEqual(r.settings.givenWhenThenMinimum, 3);
    assert.deepStrictEqual(r.rejections, [
      { setting: 'thresholds.givenWhenThenMinimum', given: 5, floor: 4, reason: 'is above the acceptance criteria minimum of 4, so no story could meet it' },
    ]);
  });
  assert.deepStrictEqual(a, b);
});

test('T62: criteria rejected to 3 then Given/When/Then 4 is rejected against the effective 3 (AC16)', () => {
  const r = run('{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":2,"givenWhenThenMinimum":4}}');
  assert.strictEqual(r.settings.acceptanceCriteriaMinimum, 3);
  assert.strictEqual(r.settings.givenWhenThenMinimum, 3);
  assert.deepStrictEqual(r.rejections, [
    { setting: 'thresholds.acceptanceCriteriaMinimum', given: 2, floor: 3, reason: 'is below the platform floor of 3' },
    { setting: 'thresholds.givenWhenThenMinimum', given: 4, floor: 3, reason: 'is above the acceptance criteria minimum of 3, so no story could meet it' },
  ]);
});
test('T62b: equal criteria and Given/When/Then values are accepted; Given/When/Then alone at the floor is fine', () => {
  assert.deepStrictEqual(run('{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":5,"givenWhenThenMinimum":5}}').rejections, []);
  assert.deepStrictEqual(run('{"schemaVersion":1,"thresholds":{"givenWhenThenMinimum":3}}').rejections, []);
});
test('T62c: Given/When/Then 4 with criteria not set is above the effective 3 and is rejected', () => {
  const r = run('{"schemaVersion":1,"thresholds":{"givenWhenThenMinimum":4}}');
  assert.strictEqual(r.rejections[0].reason, 'is above the acceptance criteria minimum of 3, so no story could meet it');
});
test('T62d: a Given/When/Then value that is below its own floor is rejected for that, not for the criteria', () => {
  const r = run('{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":5,"givenWhenThenMinimum":2}}');
  assert.strictEqual(r.rejections[0].reason, 'is below the platform floor of 3');
});

// ---------------------------------------------------------------------------------------------------------------------
// Task 5: whole-function properties and NFRs (AC11, AC14, AC15, NFR)
// ---------------------------------------------------------------------------------------------------------------------
console.log('Task 5: properties and NFRs');

const CONTENT_LF = '{"schemaVersion":1,\n"thresholds":{"acceptanceCriteriaMinimum":4}}\n';
const forms = { lf: CONTENT_LF, crlf: CONTENT_LF.replace(/\n/g, '\r\n'), bom: '﻿' + CONTENT_LF };
const EXPECTED = crypto.createHash('sha256').update(CONTENT_LF).digest('hex');

test('T50: LF, CRLF and BOM forms give identical results and hash; hashRuleText agrees (AC11)', () => {
  const { hashRuleText } = lib();
  const keys = Object.keys(forms);
  const results = keys.map((k) => run(forms[k]));
  assert.deepStrictEqual(results[1], results[0]);
  assert.deepStrictEqual(results[2], results[0]);
  results.forEach((r, i) => {
    assert.strictEqual(r.hash, EXPECTED);
    assert.strictEqual(hashRuleText(forms[keys[i]]), r.hash);
  });
  assert.strictEqual(results[0].settings.acceptanceCriteriaMinimum, 4);
});

test('T51: the same forms as Buffers, and a BOM with CRLF together, give the same result (AC11)', () => {
  const base = run(CONTENT_LF);
  Object.keys(forms).forEach((k) => assert.deepStrictEqual(run(Buffer.from(forms[k], 'utf8')), base, k));
  const both = '﻿' + forms.crlf;
  assert.deepStrictEqual(run(both), base);
  assert.deepStrictEqual(run(Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(forms.crlf)])), base);
  assert.strictEqual(lib().hashRuleText(both), EXPECTED);
});

test('T51b: a hash is independent of the floors and modes passed', () => {
  assert.strictEqual(run(CONTENT_LF, { acceptanceCriteriaMinimum: 9, givenWhenThenMinimum: 9 }).hash, EXPECTED);
});

test('T57: the same inputs give deeply equal results, with frozen inputs (AC14)', () => {
  const floors = Object.freeze(Object.assign({}, FLOORS));
  const modes = Object.freeze(Object.assign({}, MODES));
  const text = '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":2},"modes":{"definition-of-ready":"warn","discovery":"block"},"foo":1}';
  assert.deepStrictEqual(run(text, floors, modes), run(text, floors, modes));
  assert.deepStrictEqual(run(undefined, floors, modes), run(undefined, floors, modes));
});

test('T58: changing one result does not change the next (no shared mutable objects) (AC14)', () => {
  const text = '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":2},"foo":1}';
  const first = run(text);
  first.settings.acceptanceCriteriaMinimum = 99;
  first.settings.modes.discovery = 'block';
  first.rejections.push('x');
  first.notRecognised.push('y');
  const second = run(text);
  assert.strictEqual(second.settings.acceptanceCriteriaMinimum, 3);
  assert.strictEqual(second.settings.modes.discovery, 'warn');
  assert.strictEqual(second.rejections.length, 1);
  assert.deepStrictEqual(second.notRecognised, ['foo']);
  const none = run(undefined);
  none.settings.modes.discovery = 'block';
  assert.strictEqual(run(undefined).settings.modes.discovery, 'warn');
  assert.strictEqual(MODES.discovery, 'warn');
});

test('T59: the module requires only crypto (AC15)', () => {
  const src = fs.readFileSync(MODULE_PATH, 'utf8');
  const required = Array.from(src.matchAll(/require\(\s*['"`]([^'"`]+)['"`]\s*\)/g)).map((m) => m[1]);
  assert.deepStrictEqual(required, ['crypto']);
  assert.ok(!/\bimport\b[^\n]*\bfrom\b|\bimport\(/.test(src));
  assert.ok(!/process\.env|\bfetch\b|XMLHttpRequest|child_process/.test(src));
});

test('T60: the module has no Date token, no random source and no logging (AC15)', () => {
  const src = fs.readFileSync(MODULE_PATH, 'utf8');
  assert.ok(!/\bDate\b/.test(src));
  assert.ok(!/Math\.random|randomBytes|randomUUID|hrtime|performance\./.test(src));
  assert.ok(!/console\.|process\.std/.test(src));
});

test('T61: with the clock unusable, the AC1 and AC2 calls give the same results (AC15)', () => {
  const text = '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":5},"modes":{"discovery":"block"}}';
  const expected1 = run(undefined);
  const expected2 = run(text);
  const RealDate = global.Date;
  const boom = function () {
    throw new Error('the clock was touched');
  };
  boom.now = boom;
  global.Date = boom;
  let a;
  let b;
  try {
    a = run(undefined);
    b = run(text);
  } finally {
    global.Date = RealDate;
  }
  assert.deepStrictEqual(a, expected1);
  assert.deepStrictEqual(b, expected2);
});

test('T63: a 10240-byte file with many keys is read in under 50 milliseconds, median of 20 (performance)', () => {
  let body = '';
  let i = 0;
  while (Buffer.byteLength('{"schemaVersion":1' + body + '}') < 10200) {
    body += ',"k' + i + '":{"a":[1,2,{"b":"v"}]}';
    i += 1;
  }
  let text = '{"schemaVersion":1' + body + '}';
  text = text.slice(0, -1) + ' '.repeat(10240 - Buffer.byteLength(text)) + '}';
  assert.strictEqual(Buffer.byteLength(text), 10240);
  assert.strictEqual(run(text).state, 'file');
  run(text);
  const times = [];
  for (let n = 0; n < 20; n += 1) {
    const t0 = process.hrtime.bigint();
    run(text);
    times.push(Number(process.hrtime.bigint() - t0) / 1e6);
  }
  times.sort((x, y) => x - y);
  const median = (times[9] + times[10]) / 2;
  console.log('       median ' + median.toFixed(2) + ' ms, max ' + times[19].toFixed(2) + ' ms');
  assert.ok(median < 50, 'median ' + median);
});

test('T64: nothing from the file is executed or added to a prototype or the global object (security)', () => {
  const protoBefore = Object.getOwnPropertyNames(Object.prototype).sort();
  const globalBefore = Object.getOwnPropertyNames(global).sort();
  const texts = [
    '{"schemaVersion":1,"__proto__":{"' + S + '":1}}',
    '{"schemaVersion":1,"thresholds":{"constructor":1}}',
    '{"schemaVersion":1,"modes":{"prototype":"block"}}',
    '{"schemaVersion":1,"__pro\\u0074o__":{}}',
    '{"schemaVersion":1,"a":{"b":{"__proto__":{"polluted":true}}}}',
    JSON.stringify({ schemaVersion: 1, note: "constructor.constructor('return 1')()" }),
  ];
  texts.forEach((t) => run(t));
  assert.strictEqual(({}).zzSentinelKey, undefined);
  assert.strictEqual(({}).polluted, undefined);
  assert.deepStrictEqual(Object.getOwnPropertyNames(Object.prototype).sort(), protoBefore);
  assert.deepStrictEqual(Object.getOwnPropertyNames(global).sort(), globalBefore);
  assert.strictEqual(run(texts[5]).note, "constructor.constructor('return 1')()");
});

test('T65: nothing from the file is logged raw (security)', () => {
  const recorded = [];
  const saved = {};
  ['log', 'info', 'warn', 'error'].forEach((m) => {
    saved[m] = console[m];
    console[m] = (...a) => recorded.push(a.join(' '));
  });
  const so = process.stdout.write;
  const se = process.stderr.write;
  process.stdout.write = (c) => (recorded.push(String(c)), true);
  process.stderr.write = (c) => (recorded.push(String(c)), true);
  try {
    [
      '{"schemaVersion":1,"' + S + '": ' + SV + '}',
      '{"schemaVersion":1,"' + S + '":1,"' + S + '":2}',
      '{"schemaVersion":1,"__proto__":{"' + S + '":1}}',
      '{"schemaVersion":1,"' + S + '":"' + SV + '","note":' + JSON.stringify(SV + 'x'.repeat(600)) + '}',
      '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":"' + SV + '"},"modes":{"discovery":"' + SV + '"}}',
      Buffer.from([0x7b, 0xff, 0x7d]),
    ].forEach((t) => run(t));
  } finally {
    ['log', 'info', 'warn', 'error'].forEach((m) => {
      console[m] = saved[m];
    });
    process.stdout.write = so;
    process.stderr.write = se;
  }
  assert.ok(!recorded.join('').includes(S) && !recorded.join('').includes(SV), 'output: ' + recorded.join('').slice(0, 200));
});

test('T66: the hash is none only when there is no text, and a 64 character hex string otherwise (audit)', () => {
  assert.strictEqual(run(undefined).hash, 'none');
  assert.strictEqual(run(null).hash, 'none');
  [
    v1({}),
    '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":2}}',
    '',
    '[1]',
    'nope',
    Buffer.from([0xff]),
    '{"schemaVersion":1,"a":1,"a":1}',
    '{"schemaVersion":1,"__proto__":1}',
    '{"schemaVersion":2}',
  ].forEach((t) => assert.ok(HEX64.test(run(t).hash), String(t)));
});

// ---------------------------------------------------------------------------------------------------------------------
// Review fixes: the function never throws on tenant text (H1), a long rejected structure is cut (M1), arrays are not key frames (M2)
// ---------------------------------------------------------------------------------------------------------------------
console.log('Review fixes');

[2000, 4900].forEach((depth) => {
  const deep = '['.repeat(depth) + ']'.repeat(depth);
  [
    ['thresholds', '{"schemaVersion":1,"thresholds":' + deep + '}', 'thresholds'],
    ['modes', '{"schemaVersion":1,"modes":' + deep + '}', 'modes'],
    ['thresholds.acceptanceCriteriaMinimum', '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":' + deep + '}}', 'thresholds.acceptanceCriteriaMinimum'],
    ['thresholds.givenWhenThenMinimum', '{"schemaVersion":1,"thresholds":{"givenWhenThenMinimum":' + deep + '}}', 'thresholds.givenWhenThenMinimum'],
    ['modes.discovery', '{"schemaVersion":1,"modes":{"discovery":' + deep + '}}', 'modes.discovery'],
    ['note', '{"schemaVersion":1,"note":' + deep + '}', 'note'],
  ].forEach(([label, text, setting]) => {
    test('H1: a rejected ' + label + ' nested ' + depth + ' deep does not throw and gives a short given', () => {
      assert.ok(Buffer.byteLength(text) <= 10240);
      let r;
      assert.doesNotThrow(() => {
        r = run(text);
      });
      if (r.state === 'malformed') {
        // JSON.parse itself may refuse extreme depth; that is a normal malformed result, not a throw
        assert.strictEqual(r.notices[0].text, 'not valid JSON');
        return;
      }
      assert.strictEqual(r.state, 'file');
      assert.strictEqual(r.rejections.length, 1);
      assert.strictEqual(r.rejections[0].setting, setting);
      assert.strictEqual(typeof r.rejections[0].given, 'string');
      assert.ok(Array.from(r.rejections[0].given).length <= 100);
    });
  });
});

test('H1b: a deep object nest as a rejected value does not throw either', () => {
  const n = 1500;
  const text = '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":' + '{"a":'.repeat(n) + '1' + '}'.repeat(n) + '}}';
  let r;
  assert.doesNotThrow(() => {
    r = run(text);
  });
  assert.ok(r.state === 'malformed' || (typeof r.rejections[0].given === 'string' && Array.from(r.rejections[0].given).length <= 100));
});

test('M1: a rejected array or object value over 100 code points gives a given of at most 100 code points', () => {
  const arr = run('{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":' + JSON.stringify(Array.from({ length: 200 }, (_, i) => 'item' + i)) + '}}');
  const obj = run('{"schemaVersion":1,"modes":{"discovery":' + JSON.stringify({ k: 'v'.repeat(500) }) + '}}');
  [arr, obj].forEach((r) => {
    assert.strictEqual(r.rejections.length, 1);
    assert.strictEqual(typeof r.rejections[0].given, 'string');
    assert.ok(Array.from(r.rejections[0].given).length <= 100);
    assert.ok(Array.from(r.rejections[0].given).length > 0);
  });
});

test('M2: an array is not a key frame: repeated values and repeated keys in sibling objects are accepted', () => {
  assert.strictEqual(run('{"schemaVersion":1,"x":["a","a"]}').state, 'file');
  assert.strictEqual(run('{"schemaVersion":1,"x":[{"a":1},{"a":2}]}').state, 'file');
  assert.strictEqual(run('{"schemaVersion":1,"x":["a","a",{"a":1},"a"]}').state, 'file');
});
test('M2b: a duplicate key inside an object inside an array is refused', () => {
  assertMalformed(run('{"schemaVersion":1,"x":[{"a":1,"a":2}]}'), DUPLICATE);
});

console.log('[gac-s10a1] Results: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
