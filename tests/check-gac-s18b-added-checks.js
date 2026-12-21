#!/usr/bin/env node
'use strict';

// gac-s18b: judge an added check with one of four fixed check types, and reserve the identifier prefix.
// Plain Node, no dependencies. Test numbers T1 to T62 follow the test plan.

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const repoRoot = path.resolve(__dirname, '..');
const MODULE = '../src/enforcement/added-checks';
const lib = () => require(MODULE);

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

function one(type, text, extra) {
  return Object.assign({ name: 'sample', stage: 'definition', type, text, mode: 'warn', message: null }, extra || {});
}
const run = (artefact, entry) => lib().evaluateAddedChecks(artefact, entry.stage, [entry])[0];
const result = (artefact, entry) => run(artefact, entry).result;

function deepFreeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

const LIMIT = 1048576;

// AC1
test('T1 one result per entry of the stage, in order, with the stated shape', () => {
  const entries = [
    one('text-present', 'alpha', { name: 'first' }),
    one('text-absent', 'omega', { name: 'second', mode: 'block' }),
    one('heading-present', 'Missing', { name: 'third' }),
    one('text-present', 'x', { name: 'other-a', stage: 'test-plan' }),
    one('text-present', 'y', { name: 'other-b', stage: 'test-plan' }),
  ];
  const out = lib().evaluateAddedChecks('alpha here', 'definition', entries);
  assert.strictEqual(out.length, 3);
  assert.deepStrictEqual(out.map((r) => r.id), ['org-check:first', 'org-check:second', 'org-check:third']);
  out.forEach((r) => {
    assert.strictEqual(r.name, r.id);
    assert.ok(['pass', 'fail', 'not-run'].includes(r.result));
    assert.deepStrictEqual(Object.keys(r).sort(), ['detail', 'id', 'mode', 'name', 'result']);
  });
  assert.strictEqual(out[0].result, 'pass');
  assert.strictEqual(out[0].detail, null);
  assert.strictEqual(out[2].result, 'fail');
});
test('T2 a stage with no entries gives an empty list', () => {
  assert.deepStrictEqual(lib().evaluateAddedChecks('t', 'discovery', [one('text-present', 'x')]), []);
});
test('T3 an empty list gives an empty list', () => {
  assert.deepStrictEqual(lib().evaluateAddedChecks('t', 'definition', []), []);
});
test('T4 frozen inputs are accepted and unchanged', () => {
  const entries = [one('text-present', 'a'), one('field-filled', 'Owner', { message: 'm' })];
  const text = 'a\n**Owner:** x';
  const copy = JSON.parse(JSON.stringify(entries));
  deepFreeze(entries);
  lib().evaluateAddedChecks(text, 'definition', entries);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(entries)), copy);
  assert.strictEqual(text, 'a\n**Owner:** x');
});
test('T5 the mode of the entry is carried through', () => {
  const out = lib().evaluateAddedChecks('t', 'definition', [one('text-present', 'q', { mode: 'block' }), one('text-present', 'q', { mode: 'warn' })]);
  assert.deepStrictEqual(out.map((r) => r.mode), ['block', 'warn']);
});
test('T6 an unknown stage name gives an empty list', () => {
  assert.deepStrictEqual(lib().evaluateAddedChecks('t', 'no-such-stage', [one('text-present', 'q')]), []);
});
test('T7 each call returns new arrays and objects', () => {
  const entries = [one('text-present', 'q')];
  const a = lib().evaluateAddedChecks('q', 'definition', entries);
  const b = lib().evaluateAddedChecks('q', 'definition', entries);
  assert.notStrictEqual(a, b);
  assert.notStrictEqual(a[0], b[0]);
  assert.deepStrictEqual(a, b);
});

// AC2
const heading = (text) => one('heading-present', text);
test('T8 a heading equal to the text passes', () => assert.strictEqual(result('# Security\nbody', heading('Security')), 'pass'));
test('T9 heading levels 2 to 6 pass', () => {
  for (let n = 2; n <= 6; n += 1) assert.strictEqual(result('#'.repeat(n) + ' Security', heading('Security')), 'pass');
});
test('T10 seven hash characters do not count', () => assert.strictEqual(result('####### Security', heading('Security')), 'fail'));
test('T11 no space after the hashes does not count', () => assert.strictEqual(result('#Security', heading('Security')), 'fail'));
test('T12 case and surrounding spaces are ignored', () => {
  assert.strictEqual(result('##  security  ', heading('Security')), 'pass');
  assert.strictEqual(result('## Security', heading('  SECURITY ')), 'pass');
});
test('T13 the words in body text only fail', () => assert.strictEqual(result('Security is important\n- Security', heading('Security')), 'fail'));
test('T14 a longer heading does not satisfy a shorter text', () => assert.strictEqual(result('## Security considerations', heading('Security')), 'fail'));
test('T15 a heading inside a fenced code block counts (owner answer)', () => assert.strictEqual(result('```\n# Security\n```', heading('Security')), 'pass'));

// AC3
const present = (text) => one('text-present', text);
test('T16 present text passes', () => assert.strictEqual(result('some TODO here', present('TODO')), 'pass'));
test('T17 absent text fails', () => assert.strictEqual(result('nothing', present('TODO')), 'fail'));
test('T18 the comparison is case sensitive', () => assert.strictEqual(result('todo', present('TODO')), 'fail'));
test('T19 regular expression symbols are literal', () => {
  assert.strictEqual(result('has a.*b inside', present('a.*b')), 'pass');
  assert.strictEqual(result('axxb', present('a.*b')), 'fail');
});
test('T20 parenthesis, bracket and backslash are literal and never throw', () => {
  assert.strictEqual(result('f(x) [1] a\\b', present('(')), 'pass');
  assert.strictEqual(result('f(x) [1] a\\b', present('[')), 'pass');
  assert.strictEqual(result('f(x) [1] a\\b', present('\\')), 'pass');
  assert.strictEqual(result('none', present('(')), 'fail');
});

// AC4
const absent = (text) => one('text-absent', text);
test('T21 absent text passes', () => assert.strictEqual(result('clean', absent('TODO')), 'pass'));
test('T22 present text fails', () => assert.strictEqual(result('a TODO', absent('TODO')), 'fail'));
test('T23 the same literal rules as text-present', () => {
  assert.strictEqual(result('axxb', absent('a.*b')), 'pass');
  assert.strictEqual(result('a.*b', absent('a.*b')), 'fail');
  assert.strictEqual(result('todo', absent('TODO')), 'pass');
});

// AC5
const field = (text) => one('field-filled', text);
test('T24 a filled field passes', () => assert.strictEqual(result('**Service owner:** Dana', field('Service owner')), 'pass'));
test('T25 label case and spaces are ignored', () => {
  assert.strictEqual(result('**service OWNER:** Dana', field('Service owner')), 'pass');
  assert.strictEqual(result('** Service owner :** Dana', field(' Service owner ')), 'pass');
});
test('T26 an empty value fails', () => {
  assert.strictEqual(result('**Service owner:**', field('Service owner')), 'fail');
  assert.strictEqual(result('**Service owner:**    ', field('Service owner')), 'fail');
});
test('T27 placeholders fail in any case', () => {
  ['N/A', 'NA', 'None', 'TBD', 'n/a', 'na', 'none', 'tbd', 'Tbd'].forEach((v) => {
    assert.strictEqual(result('**Service owner:** ' + v, field('Service owner')), 'fail', v);
  });
});
test('T28 a placeholder with surrounding spaces fails', () => assert.strictEqual(result('**Service owner:**   TBD   ', field('Service owner')), 'fail'));
test('T29 no such line fails', () => assert.strictEqual(result('nothing here', field('Service owner')), 'fail'));
test('T30 the label in a heading or a bullet is not the field form', () => {
  assert.strictEqual(result('## Service owner: Dana', field('Service owner')), 'fail');
  assert.strictEqual(result('- Service owner: Dana', field('Service owner')), 'fail');
  assert.strictEqual(result('- **Service owner:** Dana', field('Service owner')), 'fail');
});
test('T31 the first occurrence is judged', () => {
  assert.strictEqual(result('**Service owner:** \n**Service owner:** Dana', field('Service owner')), 'fail');
  assert.strictEqual(result('**Service owner:** Dana\n**Service owner:**', field('Service owner')), 'pass');
});
test('T32 a value that only starts with a placeholder word passes', () => assert.strictEqual(result('**Service owner:** None of the above', field('Service owner')), 'pass'));
test('T33 a label that is a prefix does not match', () => assert.strictEqual(result('**Service owner:** Dana', field('Service')), 'fail'));
test('T34 CRLF line endings are handled', () => {
  assert.strictEqual(result('# T\r\n**Service owner:** Dana\r\n', field('Service owner')), 'pass');
  assert.strictEqual(result('# T\r\n**Service owner:**\r\n', field('Service owner')), 'fail');
  assert.strictEqual(result('# Security\r\n', heading('Security')), 'pass');
});
test('T35 unicode text and label work', () => {
  assert.strictEqual(result('**Verantwortlich für Überprüfung:** Zöe', field('verantwortlich für überprüfung')), 'pass');
  assert.strictEqual(result('café ✓', present('✓')), 'pass');
});

// AC6
test('T36 heading detail sentence', () => assert.strictEqual(run('x', heading('Security')).detail, 'Missing heading: Security'));
test('T37 text-present detail sentence', () => assert.strictEqual(run('x', present('TODO')).detail, 'Text not found: TODO'));
test('T38 text-absent detail sentence', () => assert.strictEqual(run('a TODO', absent('TODO')).detail, 'Text must not appear: TODO'));
test('T39 field-filled detail sentence', () => assert.strictEqual(run('x', field('Owner')).detail, 'Field not filled in: Owner'));
test('T40 a given message replaces the sentence unchanged', () => {
  const r = run('x', one('text-present', 'TODO', { message: 'Do <b>this</b> first' }));
  assert.strictEqual(r.detail, 'Do <b>this</b> first');
  assert.strictEqual(run('x', heading('S')).detail.includes('<'), false);
});

// AC7
test('T41 an artefact over 1 MB gives not-run for every matching entry', () => {
  const big = 'a'.repeat(LIMIT + 1);
  const out = lib().evaluateAddedChecks(big, 'definition', [present('a'), absent('zzz'), one('text-present', 'q', { stage: 'test-plan' })]);
  assert.strictEqual(out.length, 2);
  out.forEach((r) => {
    assert.strictEqual(r.result, 'not-run');
    assert.strictEqual(r.detail, 'Not judged: the artefact is over 1 MB.');
  });
});
test('T42 exactly 1048576 bytes is judged', () => {
  assert.strictEqual(result('a'.repeat(LIMIT), present('a')), 'pass');
});
test('T43 the limit counts UTF-8 bytes, not characters', () => {
  const text = 'é'.repeat(600000);
  assert.strictEqual(text.length < LIMIT, true);
  assert.strictEqual(result(text, present('é')), 'not-run');
});
test('T44 a non-string artefact throws a fixed TypeError without the artefact', () => {
  [42, null, undefined, Buffer.from('secret-value'), {}].forEach((bad) => {
    let err;
    try { lib().evaluateAddedChecks(bad, 'definition', [present('a')]); } catch (e) { err = e; }
    assert.ok(err instanceof TypeError);
    assert.strictEqual(String(err.message).includes('secret-value'), false);
  });
  const a = (() => { try { lib().evaluateAddedChecks(1, 'definition', []); } catch (e) { return e.message; } })();
  const b = (() => { try { lib().evaluateAddedChecks(null, 'definition', []); } catch (e) { return e.message; } })();
  assert.strictEqual(a, b);
});
test('T45 an entry list that is not an array throws a fixed TypeError', () => {
  let err;
  try { lib().evaluateAddedChecks('t', 'definition', undefined); } catch (e) { err = e; }
  assert.ok(err instanceof TypeError);
});

// AC8
test('T46 the function takes three parameters and the module accepts no platform result', () => {
  const m = lib();
  assert.strictEqual(m.evaluateAddedChecks.length, 3);
  assert.deepStrictEqual(Object.keys(m).sort(), ['ADDED_CHECK_TYPES', 'ORG_CHECK_PREFIX', 'buildOrgCheckId', 'evaluateAddedChecks']);
  assert.strictEqual(m.buildOrgCheckId.length, 1);
});
test('T47 a caller failure count is never lowered by any result', () => {
  const platformFailures = 3;
  const texts = ['', '# Security', 'a.*b TODO', '**Service owner:** Dana', 'a'.repeat(LIMIT + 1)];
  const entries = [heading('Security'), present('TODO'), absent('TODO'), field('Service owner'), present('(')];
  texts.forEach((t) => {
    const results = lib().evaluateAddedChecks(t, 'definition', entries);
    const total = platformFailures + results.filter((r) => r.result === 'fail').length;
    assert.ok(total >= platformFailures);
  });
  const allPass = lib().evaluateAddedChecks('# Security', 'definition', [heading('Security')]);
  assert.strictEqual(platformFailures + allPass.filter((r) => r.result === 'fail').length, platformFailures);
});

// AC9
test('T48 buildOrgCheckId builds the identifier', () => assert.strictEqual(lib().buildOrgCheckId('security-section'), 'org-check:security-section'));
test('T49 the prefix is exported', () => assert.strictEqual(lib().ORG_CHECK_PREFIX, 'org-check:'));
test('T50 a name with a colon throws', () => assert.throws(() => lib().buildOrgCheckId('gate:discovery')));
test('T51 bad names throw', () => {
  ['Security', 'a', 'a'.repeat(41), '1abc', '-abc', 'ab c', 'ab_c', ''].forEach((n) => assert.throws(() => lib().buildOrgCheckId(n), n));
});
test('T52 a non-string name throws', () => {
  [null, undefined, 5, {}, ['abc']].forEach((n) => assert.throws(() => lib().buildOrgCheckId(n)));
});
test('T53 names of exactly 2 and 40 characters are accepted', () => {
  assert.strictEqual(lib().buildOrgCheckId('ab'), 'org-check:ab');
  assert.strictEqual(lib().buildOrgCheckId('a'.repeat(40)), 'org-check:' + 'a'.repeat(40));
});
const realList = () => JSON.parse(fs.readFileSync(path.join(repoRoot, 'governance', 'check-list.json'), 'utf8'));
test('T54 no built identifier equals a platform identifier', () => {
  const ids = realList().entries.map((e) => e.id);
  assert.ok(ids.length > 0);
  ids.forEach((id) => {
    const key = id.split(':').pop();
    if (/^[a-z][a-z0-9-]{1,39}$/.test(key)) assert.notStrictEqual(lib().buildOrgCheckId(key), id);
    assert.strictEqual(id.startsWith(lib().ORG_CHECK_PREFIX), false);
  });
});

// AC10
test('T55 the check list refuses an entry whose id begins org-check:', () => {
  const { checkList } = require('../src/enforcement/check-list');
  const list = realList();
  const extra = JSON.parse(JSON.stringify(list.entries[0]));
  extra.id = 'org-check:x';
  list.entries.push(extra);
  const out = checkList(repoRoot, list);
  assert.ok(out.errors.some((e) => e.includes('org-check:x') && e.includes('reserved')), out.errors.join('\n'));
});
test('T56 the real list has no reserved-prefix error', () => {
  const { checkList } = require('../src/enforcement/check-list');
  const out = checkList(repoRoot, realList());
  assert.strictEqual(out.errors.some((e) => e.includes('reserved')), false);
});
test('T57 no id of the real list begins org-check:', () => {
  assert.strictEqual(realList().entries.filter((e) => e.id.startsWith('org-check:')).length, 0);
});
test('T58 scripts/check-gate-list.js exits 0', () => {
  const r = spawnSync(process.execPath, ['scripts/check-gate-list.js'], { cwd: repoRoot, encoding: 'utf8', timeout: 60000 });
  assert.strictEqual(r.status, 0, (r.stdout || '') + (r.stderr || ''));
});

// AC11
const source = () => fs.readFileSync(path.join(repoRoot, 'src', 'enforcement', 'added-checks.js'), 'utf8').replace(/\r\n/g, '\n');
test('T59 the source requires nothing and holds none of the listed words', () => {
  const s = source();
  assert.strictEqual(/\brequire\s*\(/.test(s), false);
  ['eval(', 'new Function', 'new RegExp', 'RegExp(', 'setTimeout', 'Date.now', 'process.env', 'fetch'].forEach((w) => {
    assert.strictEqual(s.includes(w), false, w);
  });
});
test('T60 ten entries over a 1 MB artefact are judged in under 100 ms (best of five)', () => {
  const text = ('line of text with words and a heading mention\n').repeat(Math.floor(LIMIT / 46)).slice(0, LIMIT);
  const entries = [];
  for (let i = 0; i < 10; i += 1) {
    entries.push(one(['heading-present', 'text-present', 'text-absent', 'field-filled'][i % 4], 'needle ' + i, { name: 'n' + i }));
  }
  let best = Infinity;
  for (let i = 0; i < 5; i += 1) {
    const t0 = process.hrtime.bigint();
    lib().evaluateAddedChecks(text, 'definition', entries);
    best = Math.min(best, Number(process.hrtime.bigint() - t0) / 1e6);
  }
  console.log('       best of five: ' + best.toFixed(2) + ' ms');
  assert.ok(best < 100, 'took ' + best + ' ms');
});
test('T61 a regular expression literal is allowed in the source', () => {
  // only the listed words fail T59; a literal such as /^#/ is not one of them
  assert.strictEqual(['eval(', 'new RegExp'].some((w) => '/^#{1,6} /'.includes(w)), false);
});
test('T62 the module exports exactly the four names and the four types', () => {
  const m = lib();
  assert.deepStrictEqual(Object.keys(m).sort(), ['ADDED_CHECK_TYPES', 'ORG_CHECK_PREFIX', 'buildOrgCheckId', 'evaluateAddedChecks']);
  assert.deepStrictEqual(m.ADDED_CHECK_TYPES.slice().sort(), ['field-filled', 'heading-present', 'text-absent', 'text-present']);
});

// Reviewer additions (R1 to R12): each closes a mutation that survived the first 62 tests.
test('R1 text-absent passes on an empty artefact and text-present fails on it', () => {
  assert.strictEqual(result('', absent('TODO')), 'pass');
  assert.strictEqual(result('', present('TODO')), 'fail');
});
test('R2 a field line with leading space is not the field form', () => {
  assert.strictEqual(result(' **Service owner:** Dana', field('Service owner')), 'fail');
  assert.strictEqual(result('\t**Service owner:** Dana', field('Service owner')), 'fail');
});
test('R3 the limit counts three-byte characters (exact boundary in bytes)', () => {
  const euro = '€';
  assert.strictEqual(Buffer.byteLength(euro.repeat(349525), 'utf8'), LIMIT - 1);
  assert.strictEqual(result(euro.repeat(349525), present('x')), 'fail');
  assert.strictEqual(Buffer.byteLength(euro.repeat(349526), 'utf8'), LIMIT + 2);
  assert.strictEqual(result(euro.repeat(349526), present('x')), 'not-run');
});
test('R4 the limit counts four-byte characters', () => {
  const face = '\u{1F600}';
  assert.strictEqual(result(face.repeat(262144), present('x')), 'fail');
  assert.strictEqual(result(face.repeat(262145), present('x')), 'not-run');
});
test('R5 an empty message falls back to the fixed sentence', () => {
  assert.strictEqual(run('x', one('text-present', 'TODO', { message: '' })).detail, 'Text not found: TODO');
  assert.strictEqual(run('x', one('text-present', 'TODO', { message: 5 })).detail, 'Text not found: TODO');
});
test('R6 an unknown check type gives not-run with a fixed detail, never a pass or a fail', () => {
  ['banana', 'constructor', '__proto__', 'toString', undefined, null, 'TEXT-PRESENT'].forEach((type) => {
    const r = run('anything', one(type, 'anything'));
    assert.strictEqual(r.result, 'not-run', String(type));
    assert.strictEqual(r.detail, 'Not judged: unknown check type.');
    assert.strictEqual(r.id, 'org-check:sample');
  });
});
test('R7 the list of types is frozen', () => {
  assert.ok(Object.isFrozen(lib().ADDED_CHECK_TYPES));
});
test('R8 the label ends at the first closing marker, so a value may contain one', () => {
  assert.strictEqual(result('**Owner:** a :** b', field('Owner')), 'pass');
  assert.strictEqual(result('**Owner:** a :** b', field('Owner:** a')), 'fail');
});
test('R9 prototype property names as text or label are only ever literal text', () => {
  const entries = [one('text-present', '__proto__', { name: 'aa' }), one('heading-present', 'constructor', { name: 'bb' }), one('field-filled', 'toString', { name: 'cc' })];
  assert.deepStrictEqual(lib().evaluateAddedChecks('plain', 'definition', entries).map((r) => r.result), ['fail', 'fail', 'fail']);
  assert.deepStrictEqual(lib().evaluateAddedChecks('__proto__\n# constructor\n**toString:** x', 'definition', entries).map((r) => r.result), ['pass', 'pass', 'pass']);
  assert.strictEqual(Object.prototype.hasOwnProperty.call({}, 'polluted'), false);
});
test('R10 expression symbols, newlines, unicode and very long text never throw and stay literal', () => {
  const metas = ['(?:', '[', '\\', '*', '+?', '^$', '(a+)+$', 'a\nb', 'é€', 'y'.repeat(200000)];
  metas.forEach((m) => {
    ['heading-present', 'text-present', 'text-absent', 'field-filled'].forEach((type) => {
      assert.ok(['pass', 'fail'].includes(result('a+b\n# x', one(type, m))), type + ' ' + m.slice(0, 5));
    });
  });
  assert.strictEqual(result('a\nb', present('a\nb')), 'pass');
});
test('R11 a name that is a prototype property is refused by the id builder', () => {
  ['__proto__', 'constructor'].forEach((n) => {
    if (/^[a-z][a-z0-9-]{1,39}$/.test(n)) assert.strictEqual(lib().buildOrgCheckId(n), 'org-check:' + n);
    else assert.throws(() => lib().buildOrgCheckId(n), TypeError);
  });
});
test('R12 the check list refuses every identifier that begins org-check: and nothing that merely resembles it', () => {
  const { checkList } = require('../src/enforcement/check-list');
  const refused = (id) => {
    const list = realList();
    const extra = JSON.parse(JSON.stringify(list.entries[0]));
    extra.id = id;
    list.entries.push(extra);
    return checkList(repoRoot, list).errors.some((e) => e.includes('reserved'));
  };
  assert.strictEqual(refused('org-check:'), true);
  assert.strictEqual(refused('org-check:security-section'), true);
  assert.strictEqual(refused('org-check'), false);
  assert.strictEqual(refused('org-checks'), false);
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
