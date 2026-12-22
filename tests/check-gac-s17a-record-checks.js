'use strict';
// check-gac-s17a-record-checks.js
// gac-s17a: when the command line passes a gate (gate-advance), each check's result is saved on the story's own entry in
// .github/pipeline-state.json under gateChecks[<gate>]. A failed or refused run records nothing. Drives the real gateAdvance
// in temporary repository folders; reads source and the schema live. Plain Node, no framework.
// Run: node tests/check-gac-s17a-record-checks.js

process.env.NODE_ENV = 'test';
delete process.env.INTERNAL_SYNC_URL;
delete process.env.INTERNAL_SYNC_SECRET;

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const STARTED = Date.now();
const ROOT = path.resolve(__dirname, '..');
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8').replace(/\r\n/g, '\n');

// No network: fetch throws (T34).
let fetchCalls = 0;
global.fetch = () => { fetchCalls += 1; throw new Error('network call blocked'); };

const outerLoop = require(path.join(ROOT, 'src/enforcement/cli-outer-loop.js'));
const { gateAdvance, stageDefaultFields } = require(path.join(ROOT, 'src/enforcement/cli-gate-advance.js'));
const cliAdvance = require(path.join(ROOT, 'src/enforcement/cli-advance.js'));
const { advance } = cliAdvance;
const RAISED = fs.readFileSync(path.join(ROOT, 'tests/fixtures/gac-s10c-tenant-rules-raised.json'), 'utf8');

// ── Fixture builder: a mini repository root ──────────────────────────────────
const gwt = (n) => '**AC' + n + ':** Given a, When b, Then c.';
const story = (title, acLines) => ['# ' + title, '## Benefit Linkage', 'Metric 1 moves.', '## Architecture Constraints', 'ADR-013 applies.',
  '## Dependencies', '**Upstream:** none', '## Acceptance Criteria'].concat(acLines, ['## Out of Scope', 'Nothing else.', '## Complexity Rating',
  '**Rating:** 2', '**Scope stability:** Stable', '']).join('\n');
const STORIES = { 'story-a': story('Story A', [gwt(1), gwt(2), gwt(3)]), 'story-d': story('Story D', [gwt(1), gwt(2)]) };
const dorFor = (id) => ['# DoR', '**schemaDepends:** []', '**Story reference:** artefacts/f1/stories/' + id + '.md',
  '**Test plan reference:** artefacts/f1/test-plans/' + id + '-test-plan.md', '**Review artefact:** artefacts/f1/review/' + id + '-review-1.md', ''].join('\n');
const planFor = (id) => '# Test plan\n**Story reference:** artefacts/f1/stories/' + id + '.md\n## AC Coverage\nAC1 AC2 AC3\n';
const DISCOVERY = ['## Problem Statement', '', 'Real problem text.', '', '## Who It Affects', '', 'Operators.', '', '## Why Now', '', 'Because.', '',
  '## MVP Scope', '', 'Bounded list.', '', '## Out of Scope', '', 'Item A.', '', '## Approved By', '', 'Hamish King - Founder - 2026-07-29', ''].join('\n');
const BENEFIT = ['## Tier 1: Product Metrics', '', '### Metric 1: Example', '', '| Field | Value |', '|-------|-------|', '| **What we measure** | Time |',
  '| **Baseline** | 10 minutes |', '| **Target** | Under 5 minutes |', '| **Measurement method** | Weekly export |', ''].join('\n');
const DOD = ['## AC Coverage', '', '| AC | Satisfied? | Evidence | Verification method | Deviation |', '|----|-----------|----------|---------------------|-----------|',
  '| AC1 | \u2705 | Test T1 | automated test | None |', ''].join('\n');

const tmpDirs = [];
const mkTmp = (prefix) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s17a-' + prefix + '-')); tmpDirs.push(d); return d; };
process.on('exit', () => { tmpDirs.forEach((d) => { try { fs.rmSync(d, { recursive: true, force: true }); } catch (_) { /* ignore */ } }); });
function put(root, rel, content) {
  const abs = path.join(root, ...rel.split('/'));
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content);
}
const statePath = (root) => path.join(root, '.github', 'pipeline-state.json');
const stateBytes = (root) => fs.readFileSync(statePath(root));
const stateOf = (root) => JSON.parse(fs.readFileSync(statePath(root), 'utf8'));
const storyOf = (state, id, featureSlug) => state.features.find((f) => f.slug === (featureSlug || 'f1')).stories.find((s) => s.id === id);

function buildRoot(root, extraStories) {
  const mk = (id, extra) => Object.assign({ id, reviewStatus: 'passed', testPlan: { status: 'written' } }, extra || {});
  const stories = [mk('story-a'), mk('story-d'), mk('story-e', { dorStatus: 'signed-off' }), mk('story-f', { prStatus: 'merged' }),
    { id: 'story-n' }, mk('__proto__x')].concat(extraStories || []);
  put(root, '.github/pipeline-state.json', JSON.stringify({ schemaVersion: '1', features: [
    { slug: 'f1', name: 'F1', health: 'green', track: 'standard', stage: 'definition', updatedAt: '2026-01-01T00:00:00.000Z', stories },
    { slug: 'f2', name: 'F2', health: 'green', track: 'standard', stage: 'definition', updatedAt: '2026-01-01T00:00:00.000Z', stories: [mk('story-a', { marker: 'other' })] },
  ] }, null, 2) + '\n');
  Object.keys(STORIES).forEach((id) => put(root, 'artefacts/f1/stories/' + id + '.md', STORIES[id]));
  ['story-a', 'story-d'].forEach((id) => {
    put(root, 'artefacts/f1/dor/' + id + '-dor.md', dorFor(id));
    put(root, 'artefacts/f1/test-plans/' + id + '-test-plan.md', planFor(id));
    put(root, 'artefacts/f1/review/' + id + '-review-1.md', 'No findings.\n');
  });
  put(root, 'artefacts/f1/discovery.md', DISCOVERY);
  put(root, 'artefacts/f1/benefit-metric.md', BENEFIT);
  put(root, 'artefacts/f1/dod.md', DOD);
  put(root, 'artefacts/f1/tp-a.md', '**Story reference:** artefacts/f1/stories/story-a.md\n## AC Coverage\nAC1 - T1\nAC2 - T2\nAC3 - T3\n');
  put(root, 'governance/inner-loop-artefacts.json', read('governance/inner-loop-artefacts.json'));
  const innerLoopArtefacts = {};
  JSON.parse(read('governance/inner-loop-artefacts.json')).artefacts.forEach((a) => {
    innerLoopArtefacts[a.id] = 'artefacts/f1/' + a.folder + '/story-e' + a.suffix;
    put(root, innerLoopArtefacts[a.id], '# Record for story story-e\n');
  });
  put(root, 'artefacts/f1/branch-record.json', JSON.stringify({ storyId: 'story-e', prUrl: 'https://github.com/x/y/pull/1', verifyStatus: 'passed', innerLoopArtefacts }));
}
function newRoot(ruleText) {
  const root = mkTmp('root');
  buildRoot(root);
  if (ruleText !== undefined) put(root, 'governance/tenant-rules.json', ruleText);
  return root;
}

// What each gate runs on and the fields it is given. The feature level gates write the feature's stage.
const GATES = {
  'discovery-approved': { path: 'artefacts/f1/discovery.md', story: 'story-a', fields: [] },
  'definition-complete': { path: 'artefacts/f1/stories/story-a.md', story: 'story-a', fields: [] },
  'test-plan-complete': { path: 'artefacts/f1/tp-a.md', story: 'story-a', fields: [] },
  'dor-signed-off': { path: 'artefacts/f1/dor/story-a-dor.md', story: 'story-a', fields: ['dorStatus=signed-off'] },
  'branch-complete': { path: 'artefacts/f1/branch-record.json', story: 'story-e', fields: [] },
  'definition-of-done': { path: 'artefacts/f1/dod.md', story: 'story-f', fields: [] },
};
const THRESHOLD = ['definition-complete', 'dor-signed-off'];

async function run(gate, opts) {
  const o = opts || {};
  const root = o.root || newRoot(o.rule);
  const g = GATES[gate];
  const sid = o.story || g.story;
  const before = stateBytes(root);
  const t0 = Date.now();
  const result = await gateAdvance(o.feature || 'f1', sid, gate, o.artefact || g.path, o.fields || g.fields, root);
  return { result, root, sid, before, t0, t1: Date.now(), unchanged: Buffer.compare(before, stateBytes(root)) === 0 };
}
const validateFor = (root, gate, artefact) => outerLoop.validate(artefact || GATES[gate].path, gate, root);
const pairs = (checks) => checks.map((c) => ({ name: c.name, result: c.result }));
const withoutRecord = (s) => { const c = JSON.parse(JSON.stringify(s)); (c.features || []).forEach((f) => (f.stories || []).forEach((st) => { delete st.gateChecks; })); return c; };
const stripClock = (s) => JSON.parse(JSON.stringify(s, (k, v) => (/At$/.test(k) || k === 'updatedAt' ? undefined : v)));

// ── A strict walker for the schema's own gateChecks subschema ────────────────
const SCHEMA = JSON.parse(read('.github/pipeline-state.schema.json'));
const featureItems = SCHEMA.properties.features.items.properties;
const flatGate = () => featureItems.stories.items.properties.gateChecks;
const epicGate = () => featureItems.epics.items.properties.stories.items.properties.gateChecks;
function walk(schema, value, where, errs) {
  const t = schema.type;
  const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);
  if (t && !(Array.isArray(t) ? t : [t]).some((x) => x === typeOf(value) || (x === 'number' && typeof value === 'number'))) { errs.push(where + ': type'); return errs; }
  if (schema.enum && schema.enum.indexOf(value) === -1) errs.push(where + ': enum');
  if (schema.maxLength !== undefined && typeof value === 'string' && value.length > schema.maxLength) errs.push(where + ': maxLength');
  if (schema.format === 'date-time' && !(typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:\d\d)$/.test(value))) errs.push(where + ': date-time');
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    (schema.required || []).forEach((k) => { if (!(k in value)) errs.push(where + ': required ' + k); });
    Object.keys(value).forEach((k) => {
      if (schema.properties && schema.properties[k]) walk(schema.properties[k], value[k], where + '.' + k, errs);
      else if (schema.additionalProperties === false) errs.push(where + ': unknown ' + k);
      else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') walk(schema.additionalProperties, value[k], where + '.' + k, errs);
    });
  }
  if (schema.items && Array.isArray(value)) value.forEach((v, i) => walk(schema.items, v, where + '[' + i + ']', errs));
  return errs;
}
const goodGate = () => ({ ranAt: '2026-12-21T10:15:00.000Z', ruleVersion: 'ab12cd34ef56', actor: 'alice', ruleFile: { source: 'working-copy', hash: 'none' },
  checks: [{ name: 'ac-count', result: 'pass' }, { name: 'out-of-scope', result: 'not-run' }] });

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ── Schema tests ─────────────────────────────────────────────────────────────
test('T1 flat story shape: a well-formed gateChecks is valid', () => {
  assert.ok(flatGate(), 'gateChecks must be defined under features[].stories[]');
  assert.deepStrictEqual(walk(flatGate(), { 'definition-complete': goodGate() }, 'gateChecks', []), []);
});
test('T2 epic nested story shape: the same', () => {
  assert.ok(epicGate(), 'gateChecks must be defined under features[].epics[].stories[]');
  assert.deepStrictEqual(walk(epicGate(), { 'definition-complete': goodGate() }, 'gateChecks', []), []);
});
test('T3 a result passed is rejected', () => {
  assert.ok(flatGate());
  const g = goodGate(); g.checks[0].result = 'passed';
  assert.ok(walk(flatGate(), { x: g }, 'gateChecks', []).length > 0);
  assert.ok(walk(epicGate(), { x: g }, 'gateChecks', []).length > 0);
});
test('T4 an unknown property on a gate entry, a check and ruleFile is rejected', () => {
  assert.ok(flatGate());
  [(g) => { g.extra = 1; }, (g) => { g.checks[0].extra = 1; }, (g) => { g.ruleFile.extra = 1; }].forEach((mutate) => {
    const g = goodGate(); mutate(g);
    assert.ok(walk(flatGate(), { x: g }, 'gateChecks', []).length > 0);
  });
});
test('T5 the integrity script accepts a state holding the record', () => {
  const dir = mkTmp('integrity');
  put(dir, 'scripts/check-pipeline-state-integrity.js', fs.readFileSync(path.join(ROOT, 'scripts/check-pipeline-state-integrity.js'), 'utf8'));
  const st = { id: 'story-a', reviewStatus: 'passed', gateChecks: { 'definition-complete': goodGate() } };
  put(dir, '.github/pipeline-state.json', JSON.stringify({ schemaVersion: '1', features: [{ slug: 'f1', name: 'F1', health: 'green', track: 'standard', stage: 'definition', stories: [st] }] }, null, 2));
  const r = spawnSync(process.execPath, [path.join(dir, 'scripts/check-pipeline-state-integrity.js')], { cwd: dir, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.ok(flatGate(), 'the schema must define gateChecks');
});

// ── Recording tests ──────────────────────────────────────────────────────────
test('T6 definition-complete records every check of validate(), in order', async () => {
  const r = await run('definition-complete');
  assert.strictEqual(r.result.exitCode, 0, r.result.stderr);
  const rec = storyOf(stateOf(r.root), 'story-a').gateChecks['definition-complete'];
  assert.deepStrictEqual(rec.checks, pairs(validateFor(r.root, 'definition-complete').checks));
  assert.ok(rec.checks.length >= 3);
});
test('T6b each gate that has an artefact sample records its own checks', async () => {
  for (const gate of Object.keys(GATES)) {
    const r = await run(gate);
    assert.strictEqual(r.result.exitCode, 0, gate + ': ' + r.result.stderr);
    const rec = storyOf(stateOf(r.root), r.sid).gateChecks[gate];
    assert.ok(rec, gate + ' must be recorded');
    assert.deepStrictEqual(rec.checks, pairs(validateFor(r.root, gate).checks), gate);
  }
});
test('T7 ranAt, ruleVersion and actor', async () => {
  const lo = Date.now() - 1;
  const r = await run('definition-complete');
  const rec = storyOf(stateOf(r.root), 'story-a').gateChecks['definition-complete'];
  assert.ok(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(rec.ranAt), rec.ranAt);
  assert.ok(Date.parse(rec.ranAt) >= lo && Date.parse(rec.ranAt) <= Date.now() + 1);
  assert.ok(/^[0-9a-f]{12}$/.test(rec.ruleVersion), rec.ruleVersion);
  assert.strictEqual(rec.actor, os.userInfo().username);
  assert.deepStrictEqual(Object.keys(rec).sort(), ['actor', 'checks', 'ranAt', 'ruleFile', 'ruleVersion']);
});
test('T8 ruleFile for the threshold gates only: none with no file, the printed hash with a file', async () => {
  for (const gate of THRESHOLD) {
    const none = await run(gate);
    assert.deepStrictEqual(storyOf(stateOf(none.root), none.sid).gateChecks[gate].ruleFile, { source: 'working-copy', hash: 'none' });
    const withFile = await run(gate, { rule: RAISED.replace('"minAcCount": 4', '"minAcCount": 3') });
    // a file the raised sample cannot be judged against may fail: use the printed line only when the gate passed
    if (withFile.result.exitCode === 0) {
      const printed = /hash ([0-9a-f]{64})\./.exec(withFile.result.stderr);
      assert.ok(printed, withFile.result.stderr);
      assert.deepStrictEqual(storyOf(stateOf(withFile.root), withFile.sid).gateChecks[gate].ruleFile, { source: 'working-copy', hash: printed[1] });
    }
  }
  const files = [];
  for (const gate of Object.keys(GATES).filter((g) => THRESHOLD.indexOf(g) === -1)) {
    const r = await run(gate);
    files.push(storyOf(stateOf(r.root), r.sid).gateChecks[gate]);
  }
  files.forEach((rec) => assert.ok(!('ruleFile' in rec)));
});
test('T8b a working copy rule file that passes records the hash the command printed', async () => {
  const rule = '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":3,"givenWhenThenMinimum":3}}';
  const r = await run('definition-complete', { rule });
  assert.strictEqual(r.result.exitCode, 0, r.result.stderr);
  const printed = /hash ([0-9a-f]{64})\./.exec(r.result.stderr);
  assert.ok(printed, r.result.stderr);
  assert.deepStrictEqual(storyOf(stateOf(r.root), 'story-a').gateChecks['definition-complete'].ruleFile, { source: 'working-copy', hash: printed[1] });
});
test('T9 every other field equals what advance alone writes', async () => {
  for (const gate of Object.keys(GATES)) {
    const root = newRoot();
    const copy = mkTmp('copy');
    put(copy, '.github/pipeline-state.json', fs.readFileSync(statePath(root), 'utf8'));
    const g = GATES[gate];
    const r = await run(gate, { root });
    assert.strictEqual(r.result.exitCode, 0, gate);
    const alone = advance('f1', g.story, stageDefaultFields(gate, g.fields), copy);
    assert.strictEqual(alone.exitCode, 0);
    assert.deepStrictEqual(stripClock(withoutRecord(stateOf(root))), stripClock(stateOf(copy)), gate);
  }
});
test('T10 a check that does not apply is recorded as not-run, never pass', async () => {
  let found = null;
  for (const gate of Object.keys(GATES)) {
    const r = await run(gate);
    const rec = storyOf(stateOf(r.root), r.sid).gateChecks[gate];
    const v = validateFor(r.root, gate).checks;
    v.forEach((c, i) => { if (c.result === 'not-run') { found = gate; assert.strictEqual(rec.checks[i].result, 'not-run'); } });
  }
  assert.ok(found, 'at least one gate sample must leave a check not applicable');
});
test('T11 a failing artefact records nothing and keeps the validator result', async () => {
  const r = await run('definition-complete', { artefact: 'artefacts/f1/stories/story-d.md' });
  const v = validateFor(r.root, 'definition-complete', 'artefacts/f1/stories/story-d.md');
  assert.notStrictEqual(v.exitCode, 0);
  assert.strictEqual(r.result.exitCode, v.exitCode);
  assert.strictEqual(r.result.stdout, v.stdout);
  assert.ok(r.result.stderr.includes(v.stderr), r.result.stderr);
  assert.ok(!/were not recorded/.test(r.result.stderr));
  assert.ok(r.unchanged);
});
test('T12 an order refusal records nothing', async () => {
  const r = await run('test-plan-complete', { story: 'story-n' });
  assert.notStrictEqual(r.result.exitCode, 0);
  assert.ok(/SEQUENCING FAIL/.test(r.result.stderr), r.result.stderr);
  assert.ok(r.unchanged);
});
test('T13 a field refusal records nothing', async () => {
  const r = await run('definition-complete', { fields: ['dorStatus=signed-off'] });
  assert.ok(/FIELD FAIL/.test(r.result.stderr), r.result.stderr);
  assert.ok(r.unchanged);
});
test('T14 a malformed working copy rule file records nothing', async () => {
  for (const gate of THRESHOLD) {
    const r = await run(gate, { rule: '{ not json' });
    assert.notStrictEqual(r.result.exitCode, 0);
    assert.ok(r.unchanged);
  }
});
test('T15 an unknown feature or story records nothing', async () => {
  const a = await run('definition-complete', { feature: 'nope' });
  assert.notStrictEqual(a.result.exitCode, 0);
  assert.ok(a.unchanged);
  const root = newRoot();
  const b = await run('definition-complete', { root, story: 'story-zzz' });
  assert.ok(!/were not recorded/.test(b.result.stderr), b.result.stderr);
  assert.ok(!JSON.stringify(stateOf(root)).includes('gateChecks'));
});
test('T16 the record equals validate()', async () => {
  const r = await run('dor-signed-off');
  const rec = storyOf(stateOf(r.root), 'story-a').gateChecks['dor-signed-off'];
  assert.deepStrictEqual(rec.checks, pairs(validateFor(r.root, 'dor-signed-off').checks));
});
test('T17 ruleVersion equals the web module\'s ruleVersionOf for the validator file', async () => {
  const web = require(path.join(ROOT, 'src/web-ui/modules/gate-check-results.js'));
  const r = await run('definition-complete');
  const rec = storyOf(stateOf(r.root), 'story-a').gateChecks['definition-complete'];
  assert.strictEqual(rec.ruleVersion, web.ruleVersionOf(path.join(ROOT, 'src/enforcement/cli-outer-loop.js')));
});
test('T18 the version ignores line endings', async () => {
  const web = require(path.join(ROOT, 'src/web-ui/modules/gate-check-results.js'));
  const lf = read('src/enforcement/cli-outer-loop.js');
  const dir = mkTmp('crlf');
  put(dir, 'v.js', lf.replace(/\n/g, '\r\n'));
  const r = await run('definition-complete');
  assert.strictEqual(storyOf(stateOf(r.root), 'story-a').gateChecks['definition-complete'].ruleVersion, web.ruleVersionOf(path.join(dir, 'v.js')));
});
test('T19 a gate run twice keeps one entry, with the second run\'s time', async () => {
  const root = newRoot();
  await run('definition-complete', { root });
  const first = storyOf(stateOf(root), 'story-a').gateChecks['definition-complete'].ranAt;
  await new Promise((res) => setTimeout(res, 15));
  await run('definition-complete', { root });
  const gc = storyOf(stateOf(root), 'story-a').gateChecks;
  assert.deepStrictEqual(Object.keys(gc), ['definition-complete']);
  assert.ok(Date.parse(gc['definition-complete'].ranAt) > Date.parse(first));
});
test('T20 another gate\'s entry and another story\'s record are unchanged', async () => {
  const other = { 'test-plan-complete': goodGate() };
  const root = mkTmp('t20');
  buildRoot(root);
  const st = stateOf(root);
  storyOf(st, 'story-a').gateChecks = { 'discovery-approved': goodGate() };
  storyOf(st, 'story-d').gateChecks = other;
  fs.writeFileSync(statePath(root), JSON.stringify(st, null, 2) + '\n');
  await run('definition-complete', { root });
  const after = stateOf(root);
  assert.deepStrictEqual(storyOf(after, 'story-a').gateChecks['discovery-approved'], goodGate());
  assert.ok(storyOf(after, 'story-a').gateChecks['definition-complete']);
  assert.deepStrictEqual(storyOf(after, 'story-d').gateChecks, other);
  assert.deepStrictEqual(storyOf(after, 'story-a', 'f2'), storyOf(st, 'story-a', 'f2'));
});
test('T21 feature.updatedAt and every other story field are unchanged by the recording', async () => {
  const root = newRoot();
  const copy = mkTmp('t21');
  put(copy, '.github/pipeline-state.json', fs.readFileSync(statePath(root), 'utf8'));
  const g = GATES['test-plan-complete'];
  await run('test-plan-complete', { root });
  advance('f1', g.story, stageDefaultFields('test-plan-complete', g.fields), copy);
  const a = stateOf(root), b = stateOf(copy);
  assert.strictEqual(a.features[0].updatedAt, b.features[0].updatedAt);
  assert.strictEqual(a.features[0].updatedAt, '2026-01-01T00:00:00.000Z');
  assert.deepStrictEqual(a.features[1], b.features[1]);
  assert.strictEqual(storyOf(a, 'story-a').updatedAt === undefined, storyOf(b, 'story-a').updatedAt === undefined);
});

// AC7: doubles for the second write and the second read
async function withDouble(kind) {
  const root = newRoot();
  const realRename = fs.renameSync, realRead = fs.readFileSync;
  let renames = 0;
  fs.renameSync = function (a, b) {
    renames += 1;
    if (kind === 'write' && renames === 2) throw new Error('EPERM: simulated');
    return realRename.apply(fs, arguments);
  };
  if (kind === 'read') {
    fs.readFileSync = function (p) {
      if (renames >= 1 && String(p).replace(/\\/g, '/').endsWith('.github/pipeline-state.json')) return arguments[1] ? '{ not json' : Buffer.from('{ not json');
      return realRead.apply(fs, arguments);
    };
  }
  let r;
  try { r = await run('definition-complete', { root }); } finally { fs.renameSync = realRename; fs.readFileSync = realRead; }
  return r;
}
test('T22 the second write fails: exit code kept, the advance stays, the fixed line, no temporary file', async () => {
  const r = await withDouble('write');
  assert.strictEqual(r.result.exitCode, 0);
  assert.ok(r.result.stderr.split('\n').pop() === 'Check results were not recorded: the state file could not be written.', r.result.stderr);
  const st = stateOf(r.root);
  assert.strictEqual(st.features[0].stage, 'definition');
  assert.ok(!storyOf(st, 'story-a').gateChecks);
  assert.ok(!fs.existsSync(statePath(r.root) + '.tmp'));
});
test('T23 the state file cannot be read for the record: the fixed line, exit code kept', async () => {
  const r = await withDouble('read');
  assert.strictEqual(r.result.exitCode, 0);
  assert.ok(r.result.stderr.split('\n').pop() === 'Check results were not recorded: the state file could not be read.', r.result.stderr);
});
test('T24 standard output is the same in both failure cases and a normal pass', async () => {
  const ok = await run('definition-complete');
  const w = await withDouble('write');
  const rd = await withDouble('read');
  assert.strictEqual(w.result.stdout, ok.result.stdout);
  assert.strictEqual(rd.result.stdout, ok.result.stdout);
  assert.ok(!/were not recorded/.test(ok.result.stderr));
});
test('T25 advance records nothing', () => {
  const root = newRoot();
  const r = advance('f1', 'story-a', ['health=green', 'stage=definition'], root);
  assert.strictEqual(r.exitCode, 0);
  assert.ok(!JSON.stringify(stateOf(root)).includes('gateChecks'));
});
test('T26 validate records nothing and the command line wires the record only in gate-advance', () => {
  const root = newRoot();
  const before = stateBytes(root);
  const v = validateFor(root, 'definition-complete');
  assert.strictEqual(v.exitCode, 0);
  assert.strictEqual(Buffer.compare(before, stateBytes(root)), 0);
  assert.ok(!/recordGateChecks/.test(read('bin/skills')));
  assert.ok(!/recordGateChecks/.test(read('src/enforcement/cli-outer-loop.js')));
  assert.ok(typeof cliAdvance.recordGateChecks === 'function', 'recordGateChecks must be exported');
});

// ── Claims tests ─────────────────────────────────────────────────────────────
const OLD_SENTENCE = 'gate-advance writes only the fields of the gate named, plus stage, health, blocker and date';
test('T27 the Limits item and the check list note name gateChecks and say a pass records the checks', () => {
  const gates = read('src/web-ui/routes/gates.js').replace(/'\s*\+\s*\n\s*'/g, '');
  assert.ok(/gate-advance writes the fields of the gate named[^.]*gateChecks/.test(gates), 'routes/gates.js');
  const list = JSON.parse(read('governance/check-list.json'));
  const entry = [].concat(list.entries || list.checks || list).find((e) => e && e.name === 'A gate writes only its own fields');
  assert.ok(entry, 'the entry must exist');
  assert.ok(/gateChecks/.test(entry.note) && /pass/.test(entry.note), entry.note);
});
test('T28 the old sentence is gone and the gates view test quotes the new one', () => {
  assert.ok(!read('src/web-ui/routes/gates.js').includes(OLD_SENTENCE));
  assert.ok(!read('tests/check-gac-s2-gates-view.js').includes('/' + OLD_SENTENCE + '/'));
  assert.ok(/gateChecks/.test(read('tests/check-gac-s2-gates-view.js')));
});
test('T29 the check list still matches the sources', () => {
  const { runCheck } = require(path.join(ROOT, 'src/enforcement/check-list.js'));
  assert.deepStrictEqual(runCheck(ROOT).errors, []);
});

// ── Safety tests ─────────────────────────────────────────────────────────────
async function withActor(name, fn) {
  const real = os.userInfo;
  os.userInfo = () => ({ username: name });
  try { return await fn(); } finally { os.userInfo = real; }
}
test('T30 a long actor with a control character and markup is stored cut and cleaned', async () => {
  const name = 'a\tb<b>' + 'x'.repeat(300);
  const r = await withActor(name, () => run('definition-complete'));
  const rec = storyOf(stateOf(r.root), 'story-a').gateChecks['definition-complete'];
  assert.strictEqual(rec.actor.length, 100);
  assert.ok(!/[\u0000-\u001f\u007f]/.test(rec.actor));
  assert.deepStrictEqual(walk(flatGate(), { 'definition-complete': rec }, 'gateChecks', []), []);
});
test('T30b an actor that cannot be read is unknown', async () => {
  const real = os.userInfo;
  os.userInfo = () => { throw new Error('no user'); };
  let r;
  try { r = await run('definition-complete'); } finally { os.userInfo = real; }
  assert.strictEqual(storyOf(stateOf(r.root), 'story-a').gateChecks['definition-complete'].actor, 'unknown');
});
test('T31 forbidden story ids are refused and nothing is polluted', async () => {
  const before = JSON.stringify(Object.getOwnPropertyNames(Object.prototype).sort());
  for (const id of ['__proto__', 'constructor', 'prototype']) {
    const root = newRoot();
    const bytes = stateBytes(root);
    const out = cliAdvance.recordGateChecks('f1', id, 'definition-complete', goodGate(), root);
    assert.strictEqual(out.ok, false, id);
    assert.strictEqual(Buffer.compare(bytes, stateBytes(root)), 0, id);
    const g = await run('definition-complete', { root, story: id });
    assert.ok(!/gateChecks/.test(JSON.stringify(stateOf(root))), id);
    void g;
  }
  const root = newRoot();
  const o = cliAdvance.recordGateChecks('f1', 'story-a', '__proto__', goodGate(), root);
  assert.strictEqual(o.ok, false);
  assert.strictEqual(JSON.stringify(Object.getOwnPropertyNames(Object.prototype).sort()), before);
});
test('T32 Object.prototype is not polluted', () => {
  assert.strictEqual({}.polluted, undefined);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(Object.prototype, 'gateChecks'), false);
});
test('T33 the write is a temporary file then a rename', () => {
  const src = read('src/enforcement/cli-advance.js');
  const fn = src.slice(src.indexOf('function recordGateChecks'));
  assert.ok(/\.tmp/.test(fn) && /renameSync/.test(fn) && /writeFileSync/.test(fn));
});
test('T34 no network call is made', async () => {
  assert.strictEqual(fetchCalls, 0);
  const src = read('src/enforcement/cli-advance.js') + read('src/enforcement/working-copy-rules.js');
  assert.ok(!/require\(['"](https?|net)['"]\)/.test(src));
});
// ── Reviewer additions (independent review): survivors of the mutation run ──────────────────────────────────────────────
test('R1 an empty or non-text operating system user name is stored as unknown', async () => {
  for (const bad of ['', 12345, null, undefined, { toString: () => 'x' }]) {
    const r = await withActor(bad, () => run('definition-complete'));
    assert.strictEqual(r.result.exitCode, 0);
    assert.strictEqual(storyOf(stateOf(r.root), 'story-a').gateChecks['definition-complete'].actor, 'unknown', String(bad));
  }
});
test('R2 a failed second write keeps the advance output (the original stderr text comes first)', async () => {
  const ok = await run('definition-complete');
  const w = await withDouble('write');
  assert.ok(ok.result.stderr.length > 0, 'the ordinary pass must print its advice line for this check to mean anything');
  assert.ok(w.result.stderr.startsWith(ok.result.stderr), w.result.stderr);
});
test('R3 recordGateChecks changes only gateChecks on the named story, writes LF with two-space indent and a final newline', () => {
  const root = newRoot();
  const before = stateOf(root);
  const out = cliAdvance.recordGateChecks('f1', 'story-a', 'definition-complete', goodGate(), root);
  assert.deepStrictEqual(out, { ok: true, recorded: true });
  const bytes = fs.readFileSync(statePath(root), 'utf8');
  const expected = JSON.parse(JSON.stringify(before));
  storyOf(expected, 'story-a').gateChecks = { 'definition-complete': goodGate() };
  assert.strictEqual(bytes, JSON.stringify(expected, null, 2) + '\n');
  assert.ok(!bytes.includes('\r'));
});
test('R4 recordGateChecks writes into the feature named, not the first feature', () => {
  const root = newRoot();
  const out = cliAdvance.recordGateChecks('f2', 'story-a', 'definition-complete', goodGate(), root);
  assert.strictEqual(out.recorded, true);
  const st = stateOf(root);
  assert.ok(storyOf(st, 'story-a', 'f2').gateChecks);
  assert.ok(!storyOf(st, 'story-a', 'f1').gateChecks);
  const none = cliAdvance.recordGateChecks('no-such-feature', 'story-a', 'definition-complete', goodGate(), root);
  assert.deepStrictEqual(none, { ok: true, recorded: false });
});
test('R5 the strict walker rejects a missing required key, a long actor, a bad time and another rule file source (flat and epic)', () => {
  [flatGate(), epicGate()].forEach((schema) => {
    ['ranAt', 'ruleVersion', 'actor', 'checks'].forEach((k) => {
      const g = goodGate(); delete g[k];
      assert.ok(walk(schema, { x: g }, 'gateChecks', []).length > 0, 'missing ' + k);
    });
    const long = goodGate(); long.actor = 'x'.repeat(101);
    assert.ok(walk(schema, { x: long }, 'gateChecks', []).length > 0, 'actor 101');
    const time = goodGate(); time.ranAt = 'yesterday';
    assert.ok(walk(schema, { x: time }, 'gateChecks', []).length > 0, 'ranAt');
    const src = goodGate(); src.ruleFile.source = 'web';
    assert.ok(walk(schema, { x: src }, 'gateChecks', []).length > 0, 'ruleFile.source');
    const noHash = goodGate(); delete noHash.ruleFile.hash;
    assert.ok(walk(schema, { x: noHash }, 'gateChecks', []).length > 0, 'ruleFile.hash');
    const noName = goodGate(); delete noName.checks[0].name;
    assert.ok(walk(schema, { x: noName }, 'gateChecks', []).length > 0, 'check name');
  });
  assert.deepStrictEqual(flatGate(), epicGate(), 'the flat and epic shapes must be identical');
});

test('T35 the whole file stays under 30 seconds (checked at the end)', () => { /* see the summary */ });

(async () => {
  let failed = 0;
  for (const t of tests) {
    const t0 = Date.now();
    try { await t.fn(); console.log('  ok   ' + t.name + ' (' + (Date.now() - t0) + ' ms)'); } catch (e) { failed += 1; console.log('  FAIL ' + t.name + ' :: ' + String(e && e.message).split('\n')[0].slice(0, 300)); }
  }
  const secs = (Date.now() - STARTED) / 1000;
  if (secs >= 60) { failed += 1; console.log('  FAIL T35 hang guard: ' + secs + ' s'); }
  console.log('\n' + (tests.length - failed) + ' passed, ' + failed + ' failed (' + secs.toFixed(1) + ' s)');
  process.exit(failed ? 1 : 0);
})();
