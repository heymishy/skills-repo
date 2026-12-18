#!/usr/bin/env node
'use strict';

// gac-s10a2: the platform's floors and modes are data with a fail closed last resort, the definition validators take an
// optional settings parameter, and no existing verdict changes. Plain Node, no dependencies.
//
// Portability: this file is read on Windows (core.autocrlf) and on Linux. Every committed text file read here is normalised
// (BOM removed, CRLF to LF) before it is compared, and every hash is hashRuleText.

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const pf = () => require('../src/enforcement/platform-floors');
const validator = () => require('../src/enforcement/cli-outer-loop');
const web = () => require('../src/web-ui/modules/gate-check-results');
const rules = () => require('../src/enforcement/tenant-rules');
const FIXTURE_PATH = path.join(__dirname, 'fixtures', 'gac-s10a-old-verdicts.json');

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('  ok   ' + name);
  } catch (err) {
    failed += 1;
    console.log('  FAIL ' + name + '\n       ' + String(err && err.message).split('\n').join('\n       '));
  }
}

const normText = (s) => String(s).replace(/^﻿/, '').replace(/\r\n/g, '\n');
const readRepo = (...p) => normText(fs.readFileSync(path.join(ROOT, ...p), 'utf8'));
const SHIPPED_MODES_TEXT = fs.readFileSync(path.join(ROOT, 'governance', 'check-modes.json'), 'utf8');
const SHIPPED_MODES = JSON.parse(normText(SHIPPED_MODES_TEXT)).stages;
const STAGES = ['discovery', 'benefit-metric', 'definition', 'test-plan', 'definition-of-ready'];
const ALL_BLOCK = { discovery: 'block', 'benefit-metric': 'block', definition: 'block', 'test-plan': 'block', 'definition-of-ready': 'block' };
const LAST = { acceptanceCriteriaMinimum: 3, givenWhenThenMinimum: 3 };

const tmpDirs = [];
function mkTmp(prefix) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s10a2-' + prefix + '-'));
  tmpDirs.push(d);
  return d;
}
process.on('exit', () => { tmpDirs.forEach((d) => { try { fs.rmSync(d, { recursive: true, force: true }); } catch (_) { /* ignore */ } }); });

// A platform install directory. A spec value that is a string is written as it is; an object is written as JSON;
// undefined leaves the file absent; modes default to the shipped file.
function mkPlatform(spec) {
  const s = spec || {};
  const d = mkTmp('platform');
  fs.mkdirSync(path.join(d, 'governance'), { recursive: true });
  const put = (name, v) => {
    if (v === undefined) return;
    fs.writeFileSync(path.join(d, 'governance', name), typeof v === 'string' ? v : JSON.stringify(v));
  };
  put('platform-floors.json', 'floors' in s ? s.floors : { acceptanceCriteriaMinimum: 3, givenWhenThenMinimum: 3 });
  put('check-modes.json', 'modes' in s ? s.modes : SHIPPED_MODES_TEXT);
  return d;
}
const modesFile = (stages) => JSON.stringify({ version: 1, stages });
const stagesWith = (over) => Object.assign({}, { discovery: 'warn', 'benefit-metric': 'warn', definition: 'warn', 'test-plan': 'warn', 'definition-of-ready': 'block' }, over);
const floorsOf = (a, g) => ({ acceptanceCriteriaMinimum: a, givenWhenThenMinimum: g });

function resetAll() {
  const p = pf();
  p.setPlatformDir(null);
  p.setModesPath(null);
  p.resetPlatformCache();
}
// Runs fn with the loader pointed at a platform dir, and always restores the loader.
function withPlatform(spec, fn) {
  const dir = mkPlatform(spec);
  try {
    resetAll();
    pf().setPlatformDir(dir);
    return fn(dir);
  } finally {
    resetAll();
  }
}
const notices = (r) => r.notices.map((n) => n.kind);

// ── Task 2: the shipped files and the shape of the loader (T1 to T4, T69) ─────

console.log('\nTask 2: shipped files, positive floors, independence, cache, stage lists');

test('T1 the shipped platform files hold the expected data', () => {
  resetAll();
  const floorsFile = JSON.parse(readRepo('governance', 'platform-floors.json'));
  assert.strictEqual(floorsFile.acceptanceCriteriaMinimum, 3);
  assert.strictEqual(floorsFile.givenWhenThenMinimum, 3);
  const r = pf().loadPlatformFloors();
  assert.deepStrictEqual(r.floors, LAST);
  assert.deepStrictEqual(r.platformModes, SHIPPED_MODES);
  assert.deepStrictEqual(r.platformModes, { discovery: 'warn', 'benefit-metric': 'warn', definition: 'warn', 'test-plan': 'warn', 'definition-of-ready': 'block' });
  assert.deepStrictEqual(r.notices, []);
  assert.deepStrictEqual(pf().LAST_RESORT, { acceptanceCriteriaMinimum: 3, givenWhenThenMinimum: 3, mode: 'block' });
  assert.deepStrictEqual(pf().STAGE_NAMES, STAGES);
  assert.strictEqual('modes' in floorsFile, false, 'the floors file has no modes key');
});

test('T2 a valid raised floor is used, boundaries 3 and 20 included', () => {
  [[5, 20], [3, 3], [20, 20]].forEach(([a, g]) => {
    withPlatform({ floors: floorsOf(a, g) }, () => {
      const r = pf().loadPlatformFloors();
      assert.deepStrictEqual(r.floors, floorsOf(a, g));
      assert.deepStrictEqual(r.notices, []);
    });
  });
});

test('T3 floors and modes fail independently', () => {
  withPlatform({ floors: '{not json' }, () => {
    const r = pf().loadPlatformFloors();
    assert.deepStrictEqual(r.floors, LAST);
    assert.deepStrictEqual(notices(r), ['floors-unreadable']);
    assert.deepStrictEqual(r.platformModes, SHIPPED_MODES);
  });
  withPlatform({ floors: floorsOf(5, 5), modes: '{not json' }, () => {
    const r = pf().loadPlatformFloors();
    assert.deepStrictEqual(r.floors, floorsOf(5, 5));
    assert.deepStrictEqual(notices(r), ['modes-unreadable']);
    assert.deepStrictEqual(r.platformModes, ALL_BLOCK);
  });
});

test('T4 the loader reads once per process (cache), and a reset reads again', () => {
  const dir = mkPlatform({ floors: floorsOf(4, 4) });
  try {
    resetAll();
    pf().setPlatformDir(dir);
    assert.strictEqual(pf().loadPlatformFloors().floors.acceptanceCriteriaMinimum, 4);
    fs.writeFileSync(path.join(dir, 'governance', 'platform-floors.json'), JSON.stringify(floorsOf(6, 6)));
    assert.strictEqual(pf().loadPlatformFloors().floors.acceptanceCriteriaMinimum, 4, 'served from the cache');
    pf().resetPlatformCache();
    assert.strictEqual(pf().loadPlatformFloors().floors.acceptanceCriteriaMinimum, 6);
  } finally {
    resetAll();
  }
});

test('T69 STAGE_NAMES equals the keys of STAGE_GATES (same members, length and order)', () => {
  assert.deepStrictEqual(pf().STAGE_NAMES, Object.keys(web().STAGE_GATES));
});

// ── Task 3: floors fail closed (T5 to T19, IT1, IT2) ─────────────────────────

console.log('\nTask 3: the floors file fails closed');

const BAD_FLOORS = [
  ['T5', 'deleted (file absent)', undefined],
  ['T6', 'empty file', ''],
  ['T7', '{not json', '{not json'],
  ['T8', 'an array', '[3,3]'],
  ['T9', 'null', 'null'],
  ['T10', '5 (not an object)', '5'],
  ['T11', 'criteria floor 2', { acceptanceCriteriaMinimum: 2, givenWhenThenMinimum: 5 }],
  ['T12', 'criteria floor 21', { acceptanceCriteriaMinimum: 21, givenWhenThenMinimum: 5 }],
  ['T13', 'criteria floor "4"', { acceptanceCriteriaMinimum: '4', givenWhenThenMinimum: 5 }],
  ['T14', 'Given/When/Then floor 4.5', { acceptanceCriteriaMinimum: 5, givenWhenThenMinimum: 4.5 }],
  ['T15', 'Given/When/Then floor null', { acceptanceCriteriaMinimum: 5, givenWhenThenMinimum: null }],
  ['T16', 'Given/When/Then floor 2', { acceptanceCriteriaMinimum: 5, givenWhenThenMinimum: 2 }],
  ['T17', 'Given/When/Then floor 21', { acceptanceCriteriaMinimum: 5, givenWhenThenMinimum: 21 }],
  ['T18', '{} (floors missing)', {}],
];
BAD_FLOORS.forEach(([id, label, content]) => {
  test(id + ' a floors file that is ' + label + ' gives 3 and 3 and a floors-unreadable notice', () => {
    withPlatform({ floors: content }, () => {
      const r = pf().loadPlatformFloors();
      assert.deepStrictEqual(r.floors, LAST);
      assert.ok(Number.isInteger(r.floors.acceptanceCriteriaMinimum) && Number.isInteger(r.floors.givenWhenThenMinimum));
      assert.strictEqual(r.notices.length, 1);
      assert.strictEqual(r.notices[0].kind, 'floors-unreadable');
      assert.strictEqual(r.notices[0].text, "the platform's own floors file could not be read; the last resort values 3, 3 and block are in force");
      assert.deepStrictEqual(r.platformModes, SHIPPED_MODES);
    });
  });
});

test('T19 a corrupt floors file leaves the modes untouched', () => {
  withPlatform({ floors: '{not json' }, () => {
    const r = pf().loadPlatformFloors();
    assert.deepStrictEqual(r.platformModes, SHIPPED_MODES);
    assert.ok(!notices(r).includes('modes-unreadable'));
  });
});

test('IT1 a corrupt floors file does not stop an organisation raising a minimum', () => {
  withPlatform({ floors: '{not json' }, () => {
    const l = pf().loadPlatformFloors();
    const r = rules().interpretTenantRules('{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":4}}', l.floors, l.platformModes);
    assert.strictEqual(r.settings.acceptanceCriteriaMinimum, 4);
    assert.strictEqual(r.settings.givenWhenThenMinimum, 3);
    assert.deepStrictEqual(r.rejections, []);
    assert.deepStrictEqual(l.platformModes, SHIPPED_MODES);
  });
});

test('IT2 an organisation cannot go below the last resort even with a corrupt floors file', () => {
  withPlatform({ floors: '{not json' }, () => {
    const l = pf().loadPlatformFloors();
    const r = rules().interpretTenantRules('{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":2}}', l.floors, l.platformModes);
    assert.strictEqual(r.settings.acceptanceCriteriaMinimum, 3);
    assert.strictEqual(r.rejections.length, 1);
    assert.ok(r.rejections[0].reason.includes('is below the platform floor of 3'), r.rejections[0].reason);
  });
});

// ── Task 4: modes fail closed (T21 to T29) ───────────────────────────────────

console.log('\nTask 4: the modes file fails closed');

const BAD_MODES = [
  ['T21', 'deleted', undefined],
  ['T22', 'corrupt', '{not json'],
  ['T23', 'discovery "strict"', modesFile(stagesWith({ discovery: 'strict' }))],
  ['T24', 'benefit-metric a number', modesFile(stagesWith({ 'benefit-metric': 5 }))],
  ['T25', 'definition null', modesFile(stagesWith({ definition: null }))],
  ['T26', 'test-plan "Warn"', modesFile(stagesWith({ 'test-plan': 'Warn' }))],
  ['T27', 'definition-of-ready ""', modesFile(stagesWith({ 'definition-of-ready': '' }))],
  ['T28', 'test-plan key absent', (() => { const s = stagesWith({}); delete s['test-plan']; return modesFile(s); })()],
  ['T29', 'no stages object', '{}'],
];
BAD_MODES.forEach(([id, label, content]) => {
  test(id + ' a modes file with ' + label + ' makes every stage block and gives a modes-unreadable notice', () => {
    withPlatform({ modes: content }, () => {
      const r = pf().loadPlatformFloors();
      assert.deepStrictEqual(r.platformModes, ALL_BLOCK);
      assert.strictEqual(r.notices.length, 1);
      assert.strictEqual(r.notices[0].kind, 'modes-unreadable');
      assert.strictEqual(r.notices[0].text, "the platform's own modes file could not be read; every stage is block");
      assert.deepStrictEqual(r.floors, LAST);
    });
    if (id === 'T29') {
      withPlatform({ modes: '{"stages": []}' }, () => {
        const r = pf().loadPlatformFloors();
        assert.deepStrictEqual(r.platformModes, ALL_BLOCK);
        assert.deepStrictEqual(notices(r), ['modes-unreadable']);
      });
    }
  });
});

test('T80 a corrupt platform file only makes the platform stricter', () => {
  BAD_FLOORS.forEach(([, , content]) => {
    withPlatform({ floors: content }, () => {
      const r = pf().loadPlatformFloors();
      assert.ok(r.floors.acceptanceCriteriaMinimum >= pf().LAST_RESORT.acceptanceCriteriaMinimum);
      assert.ok(r.floors.givenWhenThenMinimum >= pf().LAST_RESORT.givenWhenThenMinimum);
    });
  });
  BAD_MODES.forEach(([, , content]) => {
    withPlatform({ modes: content }, () => {
      const r = pf().loadPlatformFloors();
      STAGES.forEach((s) => assert.strictEqual(r.platformModes[s], 'block'));
    });
  });
});

// ── Task 5: the setters and the single modes path (T76 to T78, T70) ───────────

console.log('\nTask 5: the setters clear the cache');

test('T76 setModesPath with a missing file then a valid file, in one process', () => {
  const dir = mkTmp('modes');
  const good = path.join(dir, 'good.json');
  fs.writeFileSync(good, modesFile(stagesWith({ discovery: 'block', 'test-plan': 'block' })));
  try {
    resetAll();
    pf().setModesPath(path.join(dir, 'missing.json'));
    const first = pf().loadPlatformFloors();
    assert.deepStrictEqual(first.platformModes, ALL_BLOCK);
    assert.deepStrictEqual(notices(first), ['modes-unreadable']);
    pf().setModesPath(good);
    const second = pf().loadPlatformFloors();
    assert.deepStrictEqual(second.platformModes, stagesWith({ discovery: 'block', 'test-plan': 'block' }));
    assert.deepStrictEqual(second.notices, []);
  } finally {
    resetAll();
  }
});

test('T77 setModesPath re-exported by gate-check-results is the same stored path, and null restores the shipped file', () => {
  const dir = mkTmp('modes');
  const good = path.join(dir, 'good.json');
  fs.writeFileSync(good, modesFile(stagesWith({ definition: 'block' })));
  try {
    resetAll();
    assert.strictEqual(web().setModesPath, pf().setModesPath, 'one exporter of the seam');
    web().setModesPath(good);
    assert.strictEqual(pf().loadPlatformFloors().platformModes.definition, 'block');
    web().setModesPath(null);
    assert.deepStrictEqual(pf().loadPlatformFloors().platformModes, SHIPPED_MODES);
  } finally {
    resetAll();
  }
});

test('T78 setPlatformDir clears the cache', () => {
  const a = mkPlatform({ floors: floorsOf(4, 4) });
  const b = mkPlatform({ floors: floorsOf(6, 6) });
  try {
    resetAll();
    pf().setPlatformDir(a);
    assert.strictEqual(pf().loadPlatformFloors().floors.acceptanceCriteriaMinimum, 4);
    pf().setPlatformDir(b);
    assert.strictEqual(pf().loadPlatformFloors().floors.acceptanceCriteriaMinimum, 6);
  } finally {
    resetAll();
  }
});

test('T70 readCheckModes checks every stage of STAGE_GATES (fails closed when any one is missing)', () => {
  const dir = mkTmp('modes');
  STAGES.forEach((stage) => {
    const s = stagesWith({});
    delete s[stage];
    const f = path.join(dir, 'm-' + stage + '.json');
    fs.writeFileSync(f, modesFile(s));
    const r = web().readCheckModes(f);
    assert.strictEqual(r.failedClosed, true, stage);
    assert.ok(r.problem && r.problem.length > 0);
  });
});

// ── Task 5b: the two modes callers agree (T30) ───────────────────────────────

test('T30 readCheckModes and the loader give the same modes for the same file, and readCheckModes keeps its shape', () => {
  const dir = mkTmp('modes');
  const files = {
    valid: modesFile(stagesWith({ definition: 'block' })),
    corrupt: '{not json',
    four: (() => { const s = stagesWith({}); delete s['test-plan']; return modesFile(s); })(),
  };
  Object.keys(files).forEach((k) => {
    const f = path.join(dir, k + '.json');
    fs.writeFileSync(f, files[k]);
    try {
      resetAll();
      pf().setModesPath(f);
      const viaLoader = pf().loadPlatformFloors().platformModes;
      const viaWeb = web().readCheckModes(f);
      assert.deepStrictEqual(viaWeb.modes, viaLoader, k);
      assert.deepStrictEqual(Object.keys(viaWeb).sort(), ['failedClosed', 'modes', 'problem']);
      if (k === 'valid') {
        assert.strictEqual(viaWeb.failedClosed, false);
        assert.strictEqual(viaWeb.problem, null);
      } else {
        assert.strictEqual(viaWeb.failedClosed, true);
        assert.ok(viaWeb.problem.length > 0);
      }
    } finally {
      resetAll();
    }
  });
});

// ── Task 7: the validators take settings ─────────────────────────────────────

console.log('\nTask 7: the validators take settings');

function mkRoot() { return mkTmp('root'); }
function writeIn(root, rel, text) {
  const abs = path.join(root, ...rel.split('/'));
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, text);
  return rel;
}
const GWT = (n) => '**AC' + n + ':** Given a state, When an action happens, Then a result shows.';
const PLAIN = (n) => '**AC' + n + ':** The page is fine.';
// A story with `total` criteria of which the first `gwt` are in Given/When/Then form.
function story(total, gwt) {
  const lines = ['## Story: a test story', '', '## Acceptance Criteria', ''];
  for (let i = 1; i <= total; i += 1) lines.push(i <= gwt ? GWT(i) : PLAIN(i), '');
  lines.push('## Out of Scope', '', '- none planned', '', '**Rating:** 2', '');
  return lines.join('\n');
}
const S = { S3: story(3, 3), S3x2: story(3, 2), S2: story(2, 2), S4: story(4, 4), S4g3: story(4, 3), S5g4: story(5, 4) };
const STORY_REL = 'artefacts/f/stories/s.md';
const dorText = (withHeader) => withHeader
  ? ['## Definition of Ready', '', '**Story reference:** ' + STORY_REL, '**Test plan reference:** artefacts/f/test-plans/s-test-plan.md', '**Review artefact:** artefacts/f/review/s-review-1.md', ''].join('\n')
  : '## Definition of Ready\n\nNo story header in this artefact.\n';
// A temp repo root holding the story and its DoR; returns the paths.
function fixtureFor(storyText, withHeader) {
  const root = mkRoot();
  writeIn(root, STORY_REL, storyText);
  writeIn(root, 'artefacts/f/test-plans/s-test-plan.md', '## Test plan\n');
  writeIn(root, 'artefacts/f/review/s-review-1.md', '## Review\n');
  const dor = writeIn(root, 'artefacts/f/dor/s-dor.md', dorText(withHeader !== false));
  return { root, story: STORY_REL, dor };
}
const run = (f, which, gate, settings, context) => validator().validate(f[which], gate, f.root, context, settings);
const checkOf = (r, id) => r.checks.find((c) => c.id === id || c.name === id);
const S44 = { acceptanceCriteriaMinimum: 4, givenWhenThenMinimum: 4 };
const MSG_NO_HEADER = "H2 FAIL: the definition-of-ready artefact has no story reference header, so the organisation's minimum cannot be checked";

test('T31 no settings: a 3-criteria Given/When/Then story passes definition-complete and check H2', () => {
  resetAll();
  const f = fixtureFor(S.S3);
  const a = run(f, 'story', 'definition-complete');
  assert.strictEqual(a.exitCode, 0);
  assert.ok(a.stdout.startsWith('validate OK: definition-complete'));
  assert.strictEqual(checkOf(run(f, 'dor', 'definition-of-ready'), 'H2').result, 'pass');
});

test('T32 settings 4 and 4 fail a 3-criteria story under definition-complete with the exact message', () => {
  resetAll();
  const r = run(fixtureFor(S.S3), 'story', 'definition-complete', S44);
  assert.strictEqual(r.exitCode, 11);
  assert.strictEqual(r.stdout, '');
  assert.strictEqual(r.stderr, 'DEFINITION_COMPLETE FAIL: minimum 4 ACs required, found 3');
  assert.strictEqual(checkOf(r, 'ac-count').result, 'fail');
  assert.strictEqual(checkOf(r, 'out-of-scope').result, 'not-run');
  assert.strictEqual(checkOf(r, 'complexity-rating').result, 'not-run');
});

test('T33 the same settings pass a 4-criteria story (the value is honoured, not just rejected)', () => {
  resetAll();
  assert.strictEqual(run(fixtureFor(S.S4), 'story', 'definition-complete', S44).exitCode, 0);
});

test('T34 the same settings fail check H2 under definition-of-ready', () => {
  resetAll();
  const r = run(fixtureFor(S.S3), 'dor', 'definition-of-ready', S44);
  assert.strictEqual(r.exitCode, 2);
  assert.strictEqual(r.stderr, 'H2 FAIL: minimum 4 ACs required, found 3');
  assert.strictEqual(checkOf(r, 'H1').result, 'pass');
  assert.strictEqual(checkOf(r, 'H2').result, 'fail');
  ['H3', 'H4', 'H5', 'H6', 'H7', 'H8', 'H8-ext', 'H9'].forEach((id) => assert.strictEqual(checkOf(r, id).result, 'not-run', id));
});

test('T35 a 4-criteria story with 3 in Given/When/Then form fails H2 with the Given/When/Then message', () => {
  resetAll();
  const r = run(fixtureFor(S.S4g3), 'dor', 'definition-of-ready', S44);
  assert.strictEqual(r.exitCode, 2);
  assert.strictEqual(r.stderr, 'H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)');
});

[['T36', 'S3', S44], ['T37', 'S4g3', S44], ['T38', 'S3', undefined]].forEach(([id, key, settings]) => {
  test(id + ' dor-signed-off gives the same result as definition-of-ready (' + key + ')', () => {
    resetAll();
    const f = fixtureFor(S[key]);
    const a = run(f, 'dor', 'definition-of-ready', settings);
    const b = run(f, 'dor', 'dor-signed-off', settings);
    assert.strictEqual(b.exitCode, a.exitCode);
    assert.strictEqual(b.stderr, a.stderr);
    assert.deepStrictEqual(b.checks, a.checks);
    assert.strictEqual(b.stdout.replace('dor-signed-off', 'definition-of-ready'), a.stdout);
    if (id === 'T36') assert.strictEqual(a.stderr, 'H2 FAIL: minimum 4 ACs required, found 3');
    if (id === 'T37') assert.strictEqual(a.stderr, 'H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)');
  });
});

// AC9: one row per case. Criteria rows use S4 under definition-complete; Given/When/Then rows use S5g4 under definition-of-ready.
const BAD_SETTINGS = [
  ['T39', 'acceptanceCriteriaMinimum', undefined, 3], ['T40', 'acceptanceCriteriaMinimum', undefined, 5],
  ['T41', 'acceptanceCriteriaMinimum', NaN, 3], ['T42', 'acceptanceCriteriaMinimum', NaN, 5],
  ['T43', 'acceptanceCriteriaMinimum', '4', 3], ['T44', 'acceptanceCriteriaMinimum', '4', 5],
  ['T45', 'givenWhenThenMinimum', undefined, 3], ['T46', 'givenWhenThenMinimum', undefined, 5],
  ['T47', 'givenWhenThenMinimum', NaN, 3], ['T48', 'givenWhenThenMinimum', NaN, 5],
  ['T49', 'givenWhenThenMinimum', '4', 3], ['T50', 'givenWhenThenMinimum', '4', 5],
];
BAD_SETTINGS.forEach(([id, key, value, floor]) => {
  test(id + ' ' + key + ' ' + String(value) + ' with platform floor ' + floor + ' becomes the floor', () => {
    withPlatform({ floors: floorsOf(floor, floor) }, () => {
      if (key === 'acceptanceCriteriaMinimum') {
        const r = run(fixtureFor(S.S4), 'story', 'definition-complete', { acceptanceCriteriaMinimum: value, givenWhenThenMinimum: 3 });
        if (floor === 3) assert.strictEqual(r.exitCode, 0);
        else assert.strictEqual(r.stderr, 'DEFINITION_COMPLETE FAIL: minimum 5 ACs required, found 4');
      } else {
        const r = run(fixtureFor(S.S5g4), 'dor', 'definition-of-ready', { acceptanceCriteriaMinimum: 3, givenWhenThenMinimum: value });
        if (floor === 3) assert.strictEqual(checkOf(r, 'H2').result, 'pass');
        else assert.strictEqual(r.stderr, 'H2 FAIL: fewer than 5 ACs in Given/When/Then format (found 4)');
      }
    });
  });
});
[['T51', {}], ['T52', null]].forEach(([id, settings]) => {
  test(id + ' whole settings ' + JSON.stringify(settings) + ' with platform floor 5 gives the floor', () => {
    withPlatform({ floors: floorsOf(5, 5) }, () => {
      const r = run(fixtureFor(S.S4), 'story', 'definition-complete', settings);
      assert.strictEqual(r.stderr, 'DEFINITION_COMPLETE FAIL: minimum 5 ACs required, found 4');
    });
  });
});

test('AC9 a value of 4 when the platform floor is 5 is raised to 5; a valid value above the floor is kept', () => {
  withPlatform({ floors: floorsOf(5, 5) }, () => {
    const r = run(fixtureFor(story(5, 5)), 'story', 'definition-complete', { acceptanceCriteriaMinimum: 4, givenWhenThenMinimum: 4 });
    assert.strictEqual(r.exitCode, 0);
    const r2 = run(fixtureFor(story(5, 5)), 'story', 'definition-complete', { acceptanceCriteriaMinimum: 6, givenWhenThenMinimum: 6 });
    assert.strictEqual(r2.stderr, 'DEFINITION_COMPLETE FAIL: minimum 6 ACs required, found 5');
    const r3 = run(fixtureFor(story(4, 4)), 'story', 'definition-complete', { acceptanceCriteriaMinimum: 4, givenWhenThenMinimum: 4 });
    assert.strictEqual(r3.stderr, 'DEFINITION_COMPLETE FAIL: minimum 5 ACs required, found 4');
  });
});

// AC10: settings change nothing for any other gate.
const BIG = { acceptanceCriteriaMinimum: 9, givenWhenThenMinimum: 9 };
const realFile = (...p) => path.join(ROOT, ...p);
const FEATURE = ['artefacts', '2026-12-14-gates-audit-configurable-checks'];
function otherGateCases() {
  const garbage = mkRoot();
  writeIn(garbage, 'artefacts/g/junk.md', 'nothing useful here\n');
  writeIn(garbage, 'artefacts/g/bad.json', '{"prUrl":"https://example.test/pull/1","verifyStatus":"failed"}');
  writeIn(garbage, 'artefacts/g/ok.json', '{"prUrl":"https://example.test/pull/1","verifyStatus":"passed"}');
  const feat = FEATURE.join('/');
  return {
    garbage,
    rows: [
      ['T53', 'discovery-approved', feat + '/discovery.md', ROOT],
      ['T54', 'discovery-approved', 'artefacts/g/junk.md', garbage],
      ['T55a', 'benefit-metric-active', feat + '/benefit-metric.md', ROOT],
      ['T55b', 'benefit-metric-active', 'artefacts/g/junk.md', garbage],
      ['T56a', 'test-plan-complete', feat + '/test-plans/gac-s10a1-test-plan.md', ROOT],
      ['T56b', 'test-plan-complete', 'artefacts/g/junk.md', garbage],
      ['T57a', 'definition-of-done', feat + '/dod/gac-s10a1-dod.md', ROOT],
      ['T57b', 'definition-of-done', 'artefacts/g/junk.md', garbage],
    ],
  };
}
{
  const { rows, garbage } = otherGateCases();
  rows.forEach(([id, gate, rel, root]) => {
    test(id + ' ' + gate + ' ' + rel + ' gives the same result with and without settings', () => {
      resetAll();
      const without = validator().validate(rel, gate, root);
      const withS = validator().validate(rel, gate, root, undefined, BIG);
      assert.deepStrictEqual(withS, without);
      assert.ok(Array.isArray(without.checks));
    });
  });
  const ctx = { featureFolder: FEATURE.join('/'), storyIds: ['gac-s10a1'] };
  [['T58', 'ok.json', undefined], ['T59', 'ok.json', ctx], ['T60', 'bad.json', undefined], ['T61', 'bad.json', ctx]].forEach(([id, file, context]) => {
    test(id + ' branch-complete ' + file + (context ? ' with a real context' : ' with no context') + ' is unchanged by settings', () => {
      resetAll();
      const rel = 'artefacts/g/' + file;
      const without = validator().validate(rel, 'branch-complete', garbage, context);
      const withS = validator().validate(rel, 'branch-complete', garbage, context, BIG);
      assert.deepStrictEqual(withS, without);
      if (file === 'bad.json') assert.strictEqual(without.exitCode, 13);
    });
  });
  test('T62 a settings object never becomes the context: context undefined and {} behave as before', () => {
    resetAll();
    [undefined, {}].forEach((context) => {
      const without = validator().validate('artefacts/g/ok.json', 'branch-complete', garbage, context);
      const withS = validator().validate('artefacts/g/ok.json', 'branch-complete', garbage, context, BIG);
      assert.deepStrictEqual(withS, without);
    });
    const noCtx = validator().validate('artefacts/g/ok.json', 'branch-complete', garbage, undefined, BIG);
    const emptyCtx = validator().validate('artefacts/g/ok.json', 'branch-complete', garbage, {}, BIG);
    assert.deepStrictEqual(noCtx, validator().validate('artefacts/g/ok.json', 'branch-complete', garbage));
    assert.deepStrictEqual(emptyCtx, validator().validate('artefacts/g/ok.json', 'branch-complete', garbage, {}));
  });
}

test('T63 default message, definition-complete: exact text', () => {
  resetAll();
  const r = run(fixtureFor(S.S2), 'story', 'definition-complete');
  assert.strictEqual(r.exitCode, 11);
  assert.strictEqual(r.stderr, 'DEFINITION_COMPLETE FAIL: minimum 3 ACs required, found 2');
});
test('T64 default message, H2 criteria count: exact text', () => {
  resetAll();
  const r = run(fixtureFor(S.S2), 'dor', 'definition-of-ready');
  assert.strictEqual(r.exitCode, 2);
  assert.strictEqual(r.stderr, 'H2 FAIL: minimum 3 ACs required, found 2');
});
test('T65 default message, H2 Given/When/Then: exact text', () => {
  resetAll();
  const r = run(fixtureFor(S.S3x2), 'dor', 'definition-of-ready');
  assert.strictEqual(r.exitCode, 2);
  assert.strictEqual(r.stderr, 'H2 FAIL: fewer than 3 ACs in Given/When/Then format (found 2)');
});

test('T66 no literal threshold of 3 remains in the three comparisons', () => {
  const text = readRepo('src', 'enforcement', 'cli-outer-loop.js');
  ['acCount < 3', 'acMarkers.length < 3', 'gwtCount < 3'].forEach((p) => assert.ok(!text.includes(p), p));
});

[['T67', 'no governance directory', null],
 ['T68', 'a weaker governance directory', { modes: stagesWith({ 'definition-of-ready': 'warn' }), floors: floorsOf(3, 3) }]].forEach(([id, label, tenant]) => {
  test(id + ' the platform floors apply when the tenant root has ' + label, () => {
    withPlatform({ floors: floorsOf(4, 4) }, () => {
      const f = fixtureFor(S.S3);
      if (tenant) {
        writeIn(f.root, 'governance/check-modes.json', JSON.stringify({ version: 1, stages: tenant.modes }));
        writeIn(f.root, 'governance/platform-floors.json', JSON.stringify(tenant.floors));
      }
      const r = run(f, 'story', 'definition-complete');
      assert.strictEqual(r.stderr, 'DEFINITION_COMPLETE FAIL: minimum 4 ACs required, found 3');
      assert.strictEqual(pf().loadPlatformFloors().platformModes['definition-of-ready'], 'block');
    });
  });
});

[['T71', S44, true], ['T72', { acceptanceCriteriaMinimum: 4, givenWhenThenMinimum: 3 }, true],
 ['T73', { acceptanceCriteriaMinimum: 3, givenWhenThenMinimum: 4 }, true],
 ['T74', { acceptanceCriteriaMinimum: 3, givenWhenThenMinimum: 3 }, false], ['T75', undefined, false]].forEach(([id, settings, fails]) => {
  test(id + ' header-less DoR with settings ' + JSON.stringify(settings) + (fails ? ' fails H2' : ' is skipped as today'), () => {
    resetAll();
    const r = run(fixtureFor(S.S3, false), 'dor', 'definition-of-ready', settings);
    if (fails) {
      assert.strictEqual(r.exitCode, 2);
      assert.strictEqual(r.stdout, '');
      assert.strictEqual(r.stderr, MSG_NO_HEADER);
      assert.strictEqual(checkOf(r, 'H1').result, 'pass');
      assert.strictEqual(checkOf(r, 'H2').result, 'fail');
      ['H3', 'H4', 'H5', 'H6', 'H7', 'H8', 'H8-ext', 'H9'].forEach((c) => assert.strictEqual(checkOf(r, c).result, 'not-run', c));
    } else {
      assert.strictEqual(r.exitCode, 0);
      ['H2', 'H3', 'H4', 'H5', 'H6', 'H7', 'H8', 'H8-ext', 'H9'].forEach((c) => assert.strictEqual(checkOf(r, c).result, 'not-run', c));
    }
  });
});

test('AC17 with a raised platform floor, settings at that floor still skip a header-less artefact; above it they fail', () => {
  withPlatform({ floors: floorsOf(4, 4) }, () => {
    const f = fixtureFor(S.S3, false);
    assert.strictEqual(run(f, 'dor', 'definition-of-ready', S44).exitCode, 0);
    assert.strictEqual(run(f, 'dor', 'definition-of-ready', { acceptanceCriteriaMinimum: 5, givenWhenThenMinimum: 4 }).stderr, MSG_NO_HEADER);
  });
});

// ── Task 8: the check list (T-IT5, IT6) ──────────────────────────────────────

console.log('\nTask 8: the check list');

test('IT5 the check list and the two named tests agree with the edited validator', () => {
  const r = spawnSync('node scripts/check-gate-list.js && node tests/check-cli-outer-loop.js', { cwd: ROOT, shell: true, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, (r.stdout || '') + (r.stderr || ''));
  assert.ok(/OK/.test(r.stdout));
});

test('IT6 the web note in the check list says 3 by default, raised by an organisation\'s rule file', () => {
  const text = readRepo('governance', 'check-list.json');
  assert.ok(text.includes("3 by default, raised by an organisation's rule file"));
});

// ── Task 9: the fixture, performance, audit, sibling suites ─────────────────

console.log('\nTask 9: the frozen fixture, sibling suites, performance, audit');

const HEX64 = /^[0-9a-f]{64}$/;
const fixture = () => JSON.parse(normText(fs.readFileSync(FIXTURE_PATH, 'utf8')));
const hashFileIn = (root, rel) => rules().hashRuleText(fs.readFileSync(path.join(root, ...rel.split('/'))));

// Replays every entry whose files still hash as recorded. Never regenerates, never skips.
function compareFixture(fx, root) {
  const out = { matching: 0, h2Failing: 0, mismatches: [] };
  fx.entries.forEach((e) => {
    const dorAbs = path.join(root, ...e.dorPath.split('/'));
    const storyAbs = path.join(root, ...e.storyPath.split('/'));
    if (!fs.existsSync(dorAbs) || !fs.existsSync(storyAbs)) return;
    if (hashFileIn(root, e.dorPath) !== e.dorSha256 || hashFileIn(root, e.storyPath) !== e.storySha256) return;
    const deps = e.dependencies || {};
    const depsMatch = Object.keys(deps).every((rel) => {
      const abs = path.join(root, ...rel.split('/'));
      return (fs.existsSync(abs) ? hashFileIn(root, rel) : 'absent') === deps[rel];
    });
    if (!depsMatch) return;
    out.matching += 1;
    if (e.dorVerdict.exitCode === 2) out.h2Failing += 1;
    const pick = (r) => ({ exitCode: r.exitCode, stderr: r.stderr, checks: r.checks });
    const dor = pick(validator().validate(e.dorPath, 'definition-of-ready', root));
    const dc = pick(validator().validate(e.storyPath, 'definition-complete', root));
    try { assert.deepStrictEqual(dor, e.dorVerdict); } catch (_) { out.mismatches.push(e.dorPath + ' (definition-of-ready)'); }
    try { assert.deepStrictEqual(dc, e.definitionCompleteVerdict); } catch (_) { out.mismatches.push(e.storyPath + ' (definition-complete)'); }
  });
  return out;
}
const floorsHold = (r) => r.matching >= 40 && r.h2Failing >= 5;

test('IT7 the frozen fixture is intact and well formed', () => {
  const fx = fixture();
  assert.ok(/^[0-9a-f]{12}$/.test(fx.oldRuleVersion), 'oldRuleVersion');
  assert.ok(fx.entries.length >= 40);
  fx.entries.forEach((e) => {
    ['dorPath', 'dorSha256', 'storyPath', 'storySha256', 'dorVerdict', 'definitionCompleteVerdict'].forEach((k) => assert.ok(k in e, k));
    assert.ok(HEX64.test(e.dorSha256) && HEX64.test(e.storySha256), e.dorPath);
    [e.dorVerdict, e.definitionCompleteVerdict].forEach((v) => {
      assert.ok(Number.isInteger(v.exitCode) && typeof v.stderr === 'string' && Array.isArray(v.checks), e.dorPath);
    });
  });
  assert.ok(fx.entries.filter((e) => e.dorVerdict.exitCode === 2).length >= 5);
});

test('IT8 every matching entry gives the old verdict on the new code, and the coverage floors hold', () => {
  resetAll();
  const r = compareFixture(fixture(), ROOT);
  assert.deepStrictEqual(r.mismatches, [], r.mismatches.slice(0, 5).join('; '));
  assert.ok(r.matching >= 40, 'only ' + r.matching + ' entries still match; regenerate the fixture in a reviewed pull request');
  assert.ok(r.h2Failing >= 5, 'only ' + r.h2Failing + ' matching entries fail H2');
  console.log('       (fixture: ' + r.matching + ' matching, ' + r.h2Failing + ' failing H2)');
});

test('IT9 the floors of 40 and 5 are themselves enforced, and a wrong verdict is reported', () => {
  resetAll();
  const fx = fixture();
  const ok = fx.entries.filter((e) => e.dorVerdict.exitCode !== 2);
  const bad = fx.entries.filter((e) => e.dorVerdict.exitCode === 2);
  const mk = (entries) => ({ entries });
  assert.strictEqual(floorsHold(compareFixture(mk(ok.slice(0, 34).concat(bad.slice(0, 5))), ROOT)), false, '39 matching');
  assert.strictEqual(floorsHold(compareFixture(mk(ok.slice(0, 36).concat(bad.slice(0, 4))), ROOT)), false, '4 failing H2');
  assert.strictEqual(floorsHold(compareFixture(mk(ok.slice(0, 35).concat(bad.slice(0, 5))), ROOT)), true, '40 and 5');
  const wrong = JSON.parse(JSON.stringify(ok[0]));
  wrong.dorVerdict.stderr = 'changed';
  assert.strictEqual(compareFixture(mk([wrong]), ROOT).mismatches.length, 1);
});

test('IT3 tests/check-gac-s4-web-check-results.js still passes', () => {
  const r = spawnSync(process.execPath, ['tests/check-gac-s4-web-check-results.js'], { cwd: ROOT, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, (r.stdout || '').slice(-600));
});
test('IT4 tests/check-gav-s1-gate-advance-validation.js still passes', () => {
  const r = spawnSync(process.execPath, ['tests/check-gav-s1-gate-advance-validation.js'], { cwd: ROOT, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, (r.stdout || '').slice(-600));
});

test('T79 the loader adds under 5 milliseconds per validator call', () => {
  const f = fixtureFor(S.S3);
  resetAll();
  pf().loadPlatformFloors();
  const N = 200;
  const time = (fn) => { const t = process.hrtime.bigint(); for (let i = 0; i < N; i += 1) fn(); return Number(process.hrtime.bigint() - t) / 1e6 / N; };
  const withLoader = time(() => run(f, 'story', 'definition-complete'));
  const base = time(() => run(f, 'story', 'discovery-approved'));
  assert.ok(withLoader - base < 5, 'added ' + (withLoader - base).toFixed(3) + ' ms per call');
  pf().resetPlatformCache();
  const t0 = process.hrtime.bigint();
  pf().loadPlatformFloors();
  assert.ok(Number(process.hrtime.bigint() - t0) / 1e6 < 5, 'uncached load');
  resetAll();
});

test('T81 the rule version differs from the one recorded in the frozen fixture', () => {
  assert.notStrictEqual(web().ruleVersion(), fixture().oldRuleVersion);
});

// ── Review follow-up: a returned result is a copy, and a leading byte order mark is tolerated ──

test('T82 loadPlatformFloors returns a copy: mutating a result changes neither the cache nor the next load', () => {
  withPlatform({}, () => {
    const fresh = JSON.parse(JSON.stringify(pf().loadPlatformFloors()));
    const first = pf().loadPlatformFloors();
    first.floors.acceptanceCriteriaMinimum = 99;
    delete first.floors.givenWhenThenMinimum;
    first.floors.extra = ['x'];
    first.platformModes.discovery = 'block';
    delete first.platformModes.definition;
    first.platformModes.added = { nested: [1] };
    first.notices.push({ kind: 'forged', text: 'x' });
    const second = pf().loadPlatformFloors();
    assert.deepStrictEqual(second, fresh);
    second.notices.push({ kind: 'forged' });
    assert.deepStrictEqual(pf().loadPlatformFloors(), fresh);
    pf().resetPlatformCache();
    assert.deepStrictEqual(pf().loadPlatformFloors(), fresh, 'equal to a fresh read from disk');
  });
  // a result with notices: the notices array and its entries are copies too
  withPlatform({ floors: '{not json' }, () => {
    const a = pf().loadPlatformFloors();
    a.notices[0].text = 'changed';
    a.notices.length = 0;
    assert.strictEqual(pf().loadPlatformFloors().notices[0].text, "the platform's own floors file could not be read; the last resort values 3, 3 and block are in force");
  });
});

test('T83 a floors file and a modes file that start with a byte order mark load normally; garbage before the JSON still fails closed', () => {
  const BOM = '﻿';
  withPlatform({ floors: BOM + JSON.stringify(floorsOf(5, 6)), modes: BOM + modesFile(stagesWith({ definition: 'block' })) }, () => {
    const r = pf().loadPlatformFloors();
    assert.deepStrictEqual(r.floors, floorsOf(5, 6));
    assert.deepStrictEqual(r.platformModes, stagesWith({ definition: 'block' }));
    assert.deepStrictEqual(r.notices, []);
  });
  withPlatform({ floors: 'x' + JSON.stringify(floorsOf(5, 6)), modes: 'x' + modesFile(stagesWith({ definition: 'warn' })) }, () => {
    const r = pf().loadPlatformFloors();
    assert.deepStrictEqual(r.floors, LAST);
    assert.deepStrictEqual(r.platformModes, ALL_BLOCK);
    assert.deepStrictEqual(notices(r).sort(), ['floors-unreadable', 'modes-unreadable']);
  });
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed > 0 ? 1 : 0);
