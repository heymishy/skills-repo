'use strict';
// check-gac-s22-state-integrity-gatechecks.js
// gac-s22: the pipeline state integrity script has a rule (C30) that refuses a gateChecks record that does not match its
// subschema. Every test builds its state in a temporary operating system folder, runs a COPY of the live script there, and
// reads the real state file and the schema only (their hashes are checked unchanged at the end). The state is written as JSON
// text so a gate name of __proto__ really becomes an own key. Plain Node, no framework.
// Run: node tests/check-gac-s22-state-integrity-gatechecks.js

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const STARTED = Date.now();
const ROOT = path.resolve(__dirname, '..');
const SCRIPT = path.join(ROOT, 'scripts', 'check-pipeline-state-integrity.js');
const REAL_STATE = path.join(ROOT, '.github', 'pipeline-state.json');
const SCHEMA = path.join(ROOT, '.github', 'pipeline-state.schema.json');
const readLF = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const listing = (d) => fs.readdirSync(path.join(ROOT, d)).sort().join('|');

const HASHES_BEFORE = { state: sha(REAL_STATE), schema: sha(SCHEMA), script: sha(SCRIPT) };
const LISTING_BEFORE = { tests: listing('tests'), scripts: listing('scripts') };

// ── Harness ──────────────────────────────────────────────────────────────────
const NONE = Symbol('no gateChecks');

function goodGate() {
  return {
    ranAt: '2026-12-22T04:24:29.238Z',
    ruleVersion: 'ba3cd16d0557',
    actor: 'Hamish',
    ruleFile: { source: 'working-copy', hash: 'abc123def456' },
    checks: [{ name: 'artefact exists', result: 'pass' }, { name: 'ac count', result: 'fail' }, { name: 'optional check', result: 'not-run' }],
  };
}
const gate = (fn) => { const g = goodGate(); fn(g); return { 'definition-of-done': g }; };
const entry = (v) => ({ 'definition-of-done': v });
const rep = (ch, n) => ch.repeat(n);

function flatStory(id, rec, extra) {
  const s = Object.assign({ id, name: 'Story ' + id }, extra || {});
  if (rec !== NONE) s.gateChecks = rec;
  return s;
}
function nestedStory(id, rec, extra) {
  const s = Object.assign({ id, slug: id, name: 'Story ' + id, stage: 'test-plan', health: 'green' }, extra || {});
  if (rec !== NONE) s.gateChecks = rec;
  return s;
}
function feature(slug, flat, nested) {
  return { slug, name: 'Feature ' + slug, stage: 'branch-complete', track: 'short', health: 'green',
    stories: flat, epics: nested.length ? [{ id: 'e1', name: 'Epic', stories: nested }] : [] };
}

// Runs a COPY of the live script in a temporary folder on a state written as JSON text. Returns the parsed output.
function runIntegrity(features) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s22-'));
  try {
    fs.mkdirSync(path.join(dir, 'scripts'));
    fs.mkdirSync(path.join(dir, '.github'));
    const copy = path.join(dir, 'scripts', 'check-pipeline-state-integrity.js');
    fs.copyFileSync(SCRIPT, copy);
    const stateText = JSON.stringify({ features });
    fs.writeFileSync(path.join(dir, '.github', 'pipeline-state.json'), stateText);
    const r = spawnSync(process.execPath, [copy], { cwd: dir, encoding: 'utf8', timeout: 60000 });
    const lines = [];
    String(r.stderr || '').split('\n').forEach((l) => {
      const m = l.match(/^ {2}FAIL \[(C\d+)\]: (.*)$/);
      if (!m) return;
      const p = m[2].match(/^(\S+) \/ (\S+): (.*)$/);
      lines.push({ raw: l, code: m[1], slug: p ? p[1] : null, id: p ? p[2] : null, rest: p ? p[3] : m[2] });
    });
    return { status: r.status, stdout: String(r.stdout || ''), stderr: String(r.stderr || ''), lines, stateText };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
const c30 = (b, slug, id) => b.lines.filter((l) => l.code === 'C30' && l.slug === slug && (id == null || l.id === id));
const allC30 = (b) => b.lines.filter((l) => l.code === 'C30');

// Row batches: each row becomes one feature (row-<n>) holding a flat story flat-<n>, a nested story nested-<n> and a good
// flat sibling ok-<n>; one child process run per batch, each row its own named test.
const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
const BATCHES = {};
function addRow(key, n, desc, spec) {
  const rows = BATCHES[key] || (BATCHES[key] = { rows: [], run: null });
  const idx = rows.rows.length;
  rows.rows.push(spec);
  if (!spec.helper) test('T' + n + ' ' + desc, () => assertRow(getBatch(key), idx, spec));
}
function getBatch(key) {
  const b = BATCHES[key];
  if (!b.run) {
    const feats = b.rows.map((spec, i) => {
      const flatRec = 'flat' in spec ? spec.flat : spec.rec;
      const nestedRec = 'nested' in spec ? spec.nested : spec.rec;
      return feature('row-' + i, [flatStory('flat-' + i, flatRec, spec.extra), flatStory('ok-' + i, NONE)], [nestedStory('nested-' + i, nestedRec, spec.extra)]);
    });
    b.run = runIntegrity(feats);
    b.run.allGood = b.rows.every((r) => r.good);
  }
  return b.run;
}
function assertRow(b, i, spec) {
  const slug = 'row-' + i;
  assert.strictEqual(c30(b, slug, 'ok-' + i).length, 0, 'the well formed sibling is named');
  if (spec.good) {
    if (b.allGood) assert.strictEqual(b.status, 0, b.stderr.slice(0, 500));
    assert.strictEqual(c30(b, slug).length, 0, 'a C30 line for a well formed record: ' + JSON.stringify(c30(b, slug).map((l) => l.raw)));
    return;
  }
  assert.strictEqual(b.status, 1, 'exit status ' + b.status);
  const f = c30(b, slug, 'flat-' + i), n = c30(b, slug, 'nested-' + i);
  assert.ok(f.length >= 1 && f.length <= 9, 'flat story C30 lines: ' + f.length);
  assert.ok(n.length >= 1 && n.length <= 9, 'nested story C30 lines: ' + n.length);
  if (spec.one) { assert.strictEqual(f.length, 1); assert.strictEqual(n.length, 1); }
}

// ── Group A: valid records (AC1) ─────────────────────────────────────────────
const nine = {}; for (let i = 1; i <= 8; i++) nine['gate-' + i] = goodGate();
const boundary = {};
for (let i = 1; i <= 7; i++) boundary['gate-' + i] = goodGate();
boundary[rep('g', 64)] = (() => { const g = goodGate(); g.ruleVersion = rep('v', 64); g.actor = rep('a', 100); g.ruleFile.hash = rep('h', 128);
  g.checks = []; for (let i = 0; i < 50; i++) g.checks.push({ name: i === 0 ? rep('n', 100) : 'check ' + i, result: ['pass', 'fail', 'not-run'][i % 3] }); return g; })();
const fractions = {
  a: Object.assign(goodGate(), { ranAt: '2026-12-22T04:24:29Z' }),
  b: Object.assign(goodGate(), { ranAt: '2026-12-22T04:24:29.5+10:00' }),
  c: Object.assign(goodGate(), { ranAt: '2024-02-29T23:59:59.123456Z' }),
  d: Object.assign(goodGate(), { ranAt: '2026-12-22T00:00:00-05:30' }),
};
const noRuleFile = goodGate(); delete noRuleFile.ruleFile;
addRow('A', 1, 'no story has gateChecks (flat and nested): no C30', { rec: NONE, good: true });
addRow('A', 2, 'a story with other fields only: no C30', { rec: NONE, good: true, extra: { dodStatus: 'not-started', prStatus: 'none' } });
addRow('A', 3, 'well formed records, all result words, with and without ruleFile, flat and nested: no C30', { rec: { a: goodGate(), b: noRuleFile }, good: true });
addRow('A', 4, 'an empty gateChecks and an entry with an empty checks list: no C30', { flat: {}, nested: gate((g) => { g.checks = []; }), good: true });
addRow('A', 5, 'every value at its bound (8 entries, 64/64/100/128, 50 checks, 100 name, time forms): no C30', { flat: boundary, nested: Object.assign({}, fractions, { e: goodGate() }), good: true });
addRow('A', 0, 'eight entries (the record bound) accepted', { rec: nine, good: true, helper: true });
test('T6 the real checked-in state passes the live script (read only)', () => {
  const r = spawnSync(process.execPath, [SCRIPT], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
  assert.strictEqual(r.status, 0, String(r.stderr).slice(0, 800));
  assert.ok(!/C30/.test(String(r.stderr)));
});
test('T7 each gateChecks record on the real state passes alone in a temporary state', () => {
  const real = JSON.parse(fs.readFileSync(REAL_STATE, 'utf8'));
  const recs = [];
  (real.features || []).forEach((f) => {
    (f.stories || []).forEach((s) => { if (s && Object.prototype.hasOwnProperty.call(s, 'gateChecks')) recs.push(s.gateChecks); });
    (f.epics || []).forEach((e) => (e.stories || []).forEach((s) => { if (s && Object.prototype.hasOwnProperty.call(s, 'gateChecks')) recs.push(s.gateChecks); }));
  });
  if (!recs.length) { console.log('    note: the live state holds no gateChecks record; T7 has nothing to check'); return; }
  const b = runIntegrity([feature('real-copy', recs.map((r, i) => flatStory('rec-' + i, r)), recs.map((r, i) => nestedStory('nrec-' + i, r)))]);
  assert.strictEqual(b.status, 0, b.stderr.slice(0, 500));
  assert.strictEqual(allC30(b).length, 0);
});

// ── Group B: record and entry shape (AC2) ────────────────────────────────────
const nineEntries = {}; for (let i = 1; i <= 9; i++) nineEntries['gate-' + i] = goodGate();
const protoRec = JSON.parse('{"__proto__": ' + JSON.stringify(goodGate()) + '}');
addRow('B', 8, 'gateChecks null is refused', { rec: null });
addRow('B', 9, 'gateChecks text is refused', { rec: 'text' });
addRow('B', 10, 'gateChecks a list is refused', { rec: [] });
addRow('B', 11, 'gateChecks a number is refused', { rec: 5 });
addRow('B', 12, 'nine gate entries are refused with exactly one C30 line per story', { rec: nineEntries, one: true });
addRow('B', 13, 'gate name constructor is refused', { rec: { constructor: goodGate() } });
addRow('B', 14, 'gate name __proto__ (own key from JSON text) is refused', { rec: protoRec });
addRow('B', 15, 'gate name prototype is refused', { rec: { prototype: goodGate() } });
addRow('B', 16, 'an empty gate name is refused', { rec: { '': goodGate() } });
addRow('B', 17, 'a 65 character gate name is refused', { rec: { [rep('g', 65)]: goodGate() } });
addRow('B', 18, 'an entry null is refused', { rec: entry(null) });
addRow('B', 19, 'an entry text is refused', { rec: entry('text') });
addRow('B', 20, 'an entry a list is refused', { rec: entry([]) });
['ranAt', 'ruleVersion', 'actor', 'checks'].forEach((k, i) => addRow('B', 21 + i, 'an entry lacking ' + k + ' is refused', { rec: gate((g) => { delete g[k]; }) }));
addRow('B', 25, 'an entry with one extra key is refused', { rec: gate((g) => { g.extra = 1; }) });
const t14 = tests.find((t) => t.name.startsWith('T14 '));
const t14old = t14.fn;
t14.fn = () => {
  const b = getBatch('B');
  const idx = BATCHES.B.rows.findIndex((r) => r.rec === protoRec);
  const rec = JSON.parse(b.stateText).features[idx].stories[0].gateChecks;
  assert.ok(Object.prototype.hasOwnProperty.call(rec, '__proto__'), 'no own __proto__ key');
  assert.deepStrictEqual(Object.keys(rec), ['__proto__']);
  t14old();
};

// ── Group C: single wrong fields (AC3) ───────────────────────────────────────
const resultRow = (n, label, v) => addRow('C', n, 'result ' + label + ' is refused', { rec: gate((g) => { g.checks = [{ name: 'c', result: v }]; }) });
resultRow(26, 'passed', 'passed'); resultRow(27, 'Pass', 'Pass'); resultRow(28, 'empty', ''); resultRow(29, 'a number', 5); resultRow(30, 'null', null);
const fieldRow = (n, field, label, v) => addRow('C', n, field + ' ' + label + ' is refused', { rec: gate((g) => { g[field] = v; }) });
fieldRow(31, 'ranAt', 'yesterday', 'yesterday'); fieldRow(32, 'ranAt', '2026-12-22 (date only)', '2026-12-22'); fieldRow(33, 'ranAt', 'a number', 20261222);
fieldRow(34, 'ranAt', 'null', null); fieldRow(35, 'ranAt', 'with a space', '2026-12-22 04:24:29'); fieldRow(36, 'ranAt', 'month 13', '2026-13-01T00:00:00Z');
fieldRow(37, 'ranAt', '30 February', '2026-02-30T00:00:00Z'); fieldRow(38, 'ranAt', 'hour 24', '2026-12-22T24:00:00Z');
fieldRow(39, 'ruleVersion', 'a number', 5); fieldRow(40, 'ruleVersion', 'empty', ''); fieldRow(41, 'ruleVersion', '65 characters', rep('v', 65)); fieldRow(42, 'ruleVersion', 'null', null);
fieldRow(43, 'actor', 'a number', 5); fieldRow(44, 'actor', 'null', null); fieldRow(45, 'actor', '101 characters', rep('a', 101));
fieldRow(46, 'ruleFile', 'text', 'text'); fieldRow(47, 'ruleFile', 'lacking hash', { source: 'working-copy' });
fieldRow(48, 'ruleFile', 'with an extra key', { source: 'working-copy', hash: 'abc', extra: 1 });
fieldRow(49, 'ruleFile', 'with another source', { source: 'other', hash: 'abc' });
fieldRow(50, 'ruleFile', 'with a numeric hash', { source: 'working-copy', hash: 5 });
fieldRow(51, 'ruleFile', 'with a 129 character hash', { source: 'working-copy', hash: rep('h', 129) });

// ── Group D: checks (AC4) ────────────────────────────────────────────────────
const checksRow = (n, label, v) => addRow('D', n, 'checks ' + label + ' is refused', { rec: gate((g) => { g.checks = v; }) });
checksRow(52, 'text', 'text'); checksRow(53, 'an object', {}); checksRow(54, 'null', null);
checksRow(55, 'with 51 items', Array.from({ length: 51 }, (_, i) => ({ name: 'c' + i, result: 'pass' })));
checksRow(56, 'holding a null item', [null]); checksRow(57, 'holding a text item', ['x']);
checksRow(58, 'holding an item with an extra key', [{ name: 'c', result: 'pass', extra: 1 }]);
checksRow(59, 'holding an item lacking name', [{ result: 'pass' }]); checksRow(60, 'holding an item lacking result', [{ name: 'c' }]);
checksRow(61, 'holding a numeric name', [{ name: 5, result: 'pass' }]); checksRow(62, 'holding an empty name', [{ name: '', result: 'pass' }]);
checksRow(63, 'holding a 101 character name', [{ name: rep('n', 101), result: 'pass' }]);
// the plan numbers the item-lacking rows T59 and T60 and the name rows T61 to T63

// ── Group R: reviewer additions (calendar, clock and zone parts of ranAt, empty hash) ─────────────────────────────
const raRow = (n, label, v, good) => addRow('R', n, 'ranAt ' + label + (good ? ' is accepted' : ' is refused'), { rec: gate((g) => { g.ranAt = v; }), good: !!good });
raRow('R1', '2027-02-29 (not a leap year)', '2027-02-29T00:00:00Z');
raRow('R2', '1900-02-29 (century, not a leap year)', '1900-02-29T00:00:00Z');
raRow('R3', '2028-02-29 (leap year)', '2028-02-29T00:00:00Z', true);
raRow('R4', '2000-02-29 (divisible by 400, leap year)', '2000-02-29T00:00:00Z', true);
raRow('R5', '31 April', '2026-04-31T00:00:00Z');
raRow('R6', 'day 00', '2026-01-00T00:00:00Z');
raRow('R7', 'minute 60', '2026-12-22T23:60:00Z');
raRow('R8', 'second 60', '2026-12-22T23:59:60Z');
raRow('R9', 'with no Z or offset', '2026-12-22T04:24:29');
raRow('R10', 'with an offset hour of 24', '2026-12-22T04:24:29+24:00');
raRow('R11', 'with an offset minute of 60', '2026-12-22T04:24:29+10:60');
raRow('R12', 'with a trailing newline', '2026-12-22T04:24:29Z\n');
raRow('R13', 'with an offset such as -05:30', '2026-12-22T04:24:29-05:30', true);
raRow('R14', 'last second of a day', '2026-12-31T23:59:59Z', true);
addRow('R', 'R15', 'an empty ruleFile hash is refused', { rec: gate((g) => { g.ruleFile.hash = ''; }) });
addRow('R', 'R16', 'a ruleFile lacking source is refused', { rec: gate((g) => { g.ruleFile = { hash: 'abc' }; }) });

// ── Group E: both shapes (AC5) ───────────────────────────────────────────────
test('T64 only the nested story bad names the nested story; only the flat story bad names the flat story', () => {
  const bad = gate((g) => { g.checks = 'x'; });
  const b = runIntegrity([
    feature('only-nested', [flatStory('fl-a', gate(() => {}))], [nestedStory('ne-a', bad)]),
    feature('only-flat', [flatStory('fl-b', bad)], [nestedStory('ne-b', gate(() => {}))]),
  ]);
  assert.strictEqual(b.status, 1);
  assert.strictEqual(allC30(b).length, 2, JSON.stringify(allC30(b).map((l) => l.raw)));
  assert.strictEqual(c30(b, 'only-nested', 'ne-a').length, 1);
  assert.strictEqual(c30(b, 'only-flat', 'fl-b').length, 1);
});

// ── Group F: messages (AC6) ──────────────────────────────────────────────────
function scriptReasons() {
  const src = readLF(SCRIPT);
  const out = {};
  ['GATECHECKS_RECORD_REASONS', 'GATECHECKS_ENTRY_REASONS'].forEach((name) => {
    const m = src.match(new RegExp('const ' + name + ' = \\[([\\s\\S]*?)\\];'));
    assert.ok(m, name + ' not found in the script');
    out[name] = (m[1].match(/'([^'\n]*)'/g) || []).map((s) => s.slice(1, -1));
  });
  return out;
}
const MARK = (k) => 'MARKER-' + k + '-7';
addRow('M', 'm1', 'marker', { helper: true, rec: gate((g) => { g.checks = [{ name: 'c', result: MARK('RESULT') }]; }) });
addRow('M', 'm2', 'marker', { helper: true, rec: gate((g) => { g.ranAt = MARK('RANAT'); }) });
addRow('M', 'm3', 'marker', { helper: true, rec: gate((g) => { g.ruleVersion = MARK('RULEVER') + rep('x', 60); }) });
addRow('M', 'm4', 'marker', { helper: true, rec: gate((g) => { g.actor = MARK('ACTOR') + rep('x', 100); }) });
addRow('M', 'm5', 'marker', { helper: true, rec: gate((g) => { g.checks = [{ name: MARK('NAME') + rep('x', 100), result: 'pass' }]; }) });
addRow('M', 'm6', 'marker', { helper: true, rec: gate((g) => { g.ruleFile.hash = MARK('HASH') + rep('x', 130); }) });
addRow('M', 'm7', 'cut', { helper: true, rec: { [rep('n', 60)]: (() => { const g = goodGate(); g.actor = 5; return g; })() } });
addRow('M', 'm8', 'odd', { helper: true, rec: { ['a\tb\nc\u00e9d']: (() => { const g = goodGate(); g.actor = 5; return g; })() } });
const eight = {}; for (let i = 1; i <= 8; i++) eight['g' + i] = null;
addRow('M', 'm9', 'eight bad entries', { helper: true, rec: eight });
addRow('M', 'm10', 'a path in the actor', { helper: true, rec: gate((g) => { g.actor = 'C:\\secret\\folder\\file.txt' + rep('x', 100); }) });
test('T65 every C30 line has the fixed shape and a sentence from the script\'s own lists', () => {
  const r = scriptReasons();
  const rec = r.GATECHECKS_RECORD_REASONS, ent = r.GATECHECKS_ENTRY_REASONS;
  assert.ok(rec.length > 0 && ent.length > 0 && rec.length + ent.length <= 12, 'list sizes ' + rec.length + ' and ' + ent.length);
  const b = getBatch('M');
  const lines = allC30(b);
  assert.ok(lines.length >= 10);
  lines.forEach((l) => {
    assert.ok(/^ {2}FAIL \[C30\]: \S+ \/ \S+: gateChecks .+\.$/.test(l.raw), l.raw);
    const sentence = l.rest.replace(/^gateChecks /, '').replace(/\.$/, '');
    const ok = rec.includes(sentence) || ent.some((e) => new RegExp('^entry for gate "[ -~]{0,40}" ' + e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$').test(sentence));
    assert.ok(ok, 'not a fixed sentence: ' + l.raw);
  });
});
test('T66 planted marker text never appears in the output', () => {
  const b = getBatch('M');
  for (let i = 0; i < 6; i++) assert.ok(c30(b, 'row-' + i, 'flat-' + i).length >= 1, 'marker row ' + i + ' was not refused');
  assert.ok(!/MARKER-/.test(b.stdout + b.stderr), 'a marker is in the output');
});
test('T67 a long gate name is cut to 40 characters and odd characters show as ?', () => {
  const b = getBatch('M');
  const cut = c30(b, 'row-6', 'flat-6')[0].raw;
  assert.ok(cut.includes('"' + rep('n', 40) + '"'), cut);
  assert.ok(!cut.includes(rep('n', 41)));
  const odd = c30(b, 'row-7', 'flat-7')[0].raw;
  assert.ok(odd.includes('"a?b?c?d"'), odd);
});
test('T68 eight bad entries give eight C30 lines and nine entries give one', () => {
  const b = getBatch('M');
  assert.strictEqual(c30(b, 'row-8', 'flat-8').length, 8);
  assert.strictEqual(c30(b, 'row-8', 'nested-8').length, 8);
  const n = getBatch('B');
  const idx = BATCHES.B.rows.findIndex((r) => r.one);
  assert.strictEqual(c30(n, 'row-' + idx, 'flat-' + idx).length, 1);
});
test('T69 a path held in a value never reaches the output', () => {
  const b = getBatch('M');
  const l = c30(b, 'row-9', 'flat-9');
  assert.strictEqual(l.length, 1);
  assert.ok(!/secret|folder|file\.txt/.test(b.stdout + b.stderr));
  assert.ok(!/[{}\\]/.test(l[0].raw));
  assert.ok(!/ \/ .*\//.test(l[0].raw.replace(/ \/ /, ' - ')));
});

// ── Group G: severity (AC7) ──────────────────────────────────────────────────
test('T70 a bad gateChecks alone is a failure on the error stream', () => {
  const b = runIntegrity([feature('sev-a', [flatStory('s1', gate((g) => { g.checks = 'x'; }))], [])]);
  assert.strictEqual(b.status, 1);
  assert.strictEqual(allC30(b).length, 1);
  assert.ok(/1 failure\(s\)/.test(b.stderr));
  assert.ok(!/WARN \[C30\]/.test(b.stdout + b.stderr));
  assert.ok(!/FAIL \[C30\]/.test(b.stdout));
});
test('T71 a bad gateChecks and another violation are both reported', () => {
  const b = runIntegrity([feature('sev-b', [flatStory('s1', gate((g) => { g.checks = 'x'; }), { prStatus: 'not-started' })], [])]);
  assert.strictEqual(b.status, 1);
  assert.ok(b.lines.some((l) => l.code === 'C13'), 'C13 missing');
  assert.ok(b.lines.some((l) => l.code === 'C30'), 'C30 missing');
});
test('T72 the same state without gateChecks reports only the other violation', () => {
  const b = runIntegrity([feature('sev-c', [flatStory('s1', NONE, { prStatus: 'not-started' })], [])]);
  assert.strictEqual(b.status, 1);
  assert.deepStrictEqual(b.lines.map((l) => l.code), ['C13']);
});

// ── Group H: schema parity and script text (AC8) ─────────────────────────────
function schemaGateChecks() {
  const schema = JSON.parse(readLF(SCHEMA));
  const found = [];
  (function walk(node, key) {
    if (!node || typeof node !== 'object') return;
    if (key === 'gateChecks' && node.type === 'object') { found.push(node); return; }
    Object.keys(node).forEach((k) => walk(node[k], k));
  })(schema, '');
  return found;
}
test('T73 (control) the schema defines gateChecks identically in both story shapes, with the keys the rule is checked against', () => {
  const f = schemaGateChecks();
  assert.strictEqual(f.length, 2);
  assert.deepStrictEqual(f[0], f[1]);
  const e = f[0].additionalProperties;
  assert.deepStrictEqual(e.required.slice().sort(), ['actor', 'checks', 'ranAt', 'ruleVersion']);
  assert.deepStrictEqual(Object.keys(e.properties).sort(), ['actor', 'checks', 'ranAt', 'ruleFile', 'ruleVersion']);
  assert.deepStrictEqual(e.properties.checks.items.properties.result.enum, ['pass', 'fail', 'not-run']);
  assert.deepStrictEqual(e.properties.ruleFile.properties.source.enum, ['working-copy']);
  assert.strictEqual(e.properties.actor.maxLength, 100);
});
const SCH = (() => { try { return schemaGateChecks()[0].additionalProperties; } catch (e) { return null; } })();
const fromSchema = (fn) => { const g = goodGate(); fn(g, SCH); return { 'definition-of-done': g }; };
BATCHES.S = { rows: [], run: null };
(function () {
  const rows = BATCHES.S.rows;
  rows.push({ rec: fromSchema((g, s) => { g.actor = rep('a', s.properties.actor.maxLength); g.checks = s.properties.checks.items.properties.result.enum.map((v, i) => ({ name: 'c' + i, result: v })); g.ruleFile.source = s.properties.ruleFile.properties.source.enum[0]; }), good: true });
  rows.push({ rec: fromSchema((g, s) => { g.notInSchema = 'x'; }) });
  rows.push({ rec: fromSchema((g, s) => { g.checks = [{ name: 'c', result: 'not-in-enum' }]; }) });
  rows.push({ rec: fromSchema((g, s) => { g.actor = rep('a', s.properties.actor.maxLength + 1); }) });
  (SCH ? SCH.required : ['x']).forEach((k) => rows.push({ rec: fromSchema((g) => { delete g[k]; }) }));
})();
test('T74 schema built records: accepted, and refused when a key, enum value, length or required key is off (both shapes)', () => {
  assert.ok(SCH, 'schema subschema not found');
  const b = getBatch('S');
  BATCHES.S.rows.forEach((spec, i) => assertRow(b, i, spec));
});
test('T75 (guard) the schema parses as JSON after CRLF normalisation', () => { assert.ok(JSON.parse(readLF(SCHEMA)).properties); });
test('T76 the script header lists C30 as a failure', () => {
  const src = readLF(SCRIPT);
  const header = src.slice(0, src.indexOf("'use strict'"));
  assert.ok(/\bC30\b/.test(header), 'C30 not in the header');
  assert.ok(/C15-C30 are FAIL/.test(header), 'C15-C30 are FAIL not in the header');
});
test('T77 the script\'s own self-tests include C30 cases and pass', () => {
  const b = getBatch('A');
  const lines = b.stdout.split('\n');
  const c30Lines = lines.filter((l) => /C30/.test(l));
  assert.ok(c30Lines.length >= 12, 'only ' + c30Lines.length + ' self-test lines mention C30');
  assert.ok(!c30Lines.some((l) => l.indexOf('\u2717') >= 0), 'a C30 self-test failed');
  assert.ok(!lines.some((l) => l.indexOf('\u2717') >= 0));
  assert.ok(/self-tests passed/.test(b.stdout));
});

// ── Group I: hygiene (AC9) ───────────────────────────────────────────────────
test('T78 the real state, schema and script are unchanged, nothing was created, no git or origin comparison in this file', () => {
  assert.strictEqual(sha(REAL_STATE), HASHES_BEFORE.state);
  assert.strictEqual(sha(SCHEMA), HASHES_BEFORE.schema);
  assert.strictEqual(sha(SCRIPT), HASHES_BEFORE.script);
  assert.strictEqual(listing('tests'), LISTING_BEFORE.tests);
  assert.strictEqual(listing('scripts'), LISTING_BEFORE.scripts);
  const own = readLF(__filename);
  assert.ok(own.indexOf('origin' + '/master') < 0, 'compares with the remote branch');
  assert.ok(!/spawnSync\(\s*['"]git['"]/.test(own) && !/execSync\(\s*['"`]git /.test(own), 'runs git');
});

// ── Runner ───────────────────────────────────────────────────────────────────
let failed = 0;
tests.forEach((t) => {
  try { t.fn(); console.log('PASS ' + t.name); }
  catch (e) { failed += 1; console.log('FAIL ' + t.name + '\n     ' + String(e && e.message).split('\n')[0].slice(0, 300)); }
});
const secs = (Date.now() - STARTED) / 1000;
console.log('\n' + (tests.length - failed) + ' passed, ' + failed + ' failed (' + secs.toFixed(1) + ' s)');
process.exit(failed ? 1 : 0);
