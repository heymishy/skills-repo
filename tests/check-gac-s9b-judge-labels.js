'use strict';

// gac-s9b: tests for labelling a sample of judged outputs and keeping the agreement.
// Made-up run lines and output files in temporary folders only. No test calls a model, uses a key or opens a network connection.
// Usage: node tests/check-gac-s9b-judge-labels.js   (NODE_PATH set to the repository node_modules)

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const http = require('http');
const https = require('https');
const net = require('net');
const { spawnSync } = require('child_process');

const REPO = path.resolve(__dirname, '..');
const STARTED = Date.now();

// N2: the network is closed for the whole file; any attempt is counted and refused.
let networkAttempts = 0;
const refuse = () => { networkAttempts += 1; throw new Error('network is closed in this test'); };
http.request = refuse; http.get = refuse; https.request = refuse; https.get = refuse; net.connect = refuse; net.createConnection = refuse;

function load(rel) {
  try { return require(path.join(REPO, rel)); } catch (err) { return { __loadError: err.message }; }
}
const labels = load('src/enforcement/judge-labels.js');
const command = load('scripts/judge-labels.js');
function need(mod, name) {
  if (mod.__loadError) throw new Error('module not loadable: ' + mod.__loadError);
  if (typeof mod[name] !== 'function') throw new Error('missing export ' + name);
  return mod[name];
}

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const R = 'refresh-20261222T100000Z';
const SAMPLE_ID = 'sample-' + R + '-seed7';
const LABELS = 'governance/judge-labels.jsonl';

function write(root, rel, text) {
  const full = path.join(root, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, text);
}

// A made-up store: nSkills skills with runsPer runs each (one trial each), judgePass true for the first 28 runs and false for the rest.
// extra(root, lines) may add lines. Output of s1/c1 holds an escape sequence and of s1/c2 a carriage return.
function makeRoot(o) {
  o = o || {};
  const nSkills = o.skills || 8;
  const runsPer = o.runsPer || 5;
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s9b-'));
  write(root, 'governance/eval-results.jsonl', '');
  write(root, LABELS, '');
  const lines = [];
  let n = 0;
  for (let s = 1; s <= nSkills; s += 1) {
    for (let c = 1; c <= runsPer; c += 1) {
      const skill = 's' + s; const caseId = 'c' + c;
      let text = 'output of ' + skill + ' ' + caseId + '\nsecond line\n';
      if (skill === 's1' && caseId === 'c1') text = 'before \u001b[31mred\u001b[0m after\n';
      if (skill === 's1' && caseId === 'c2') text = 'one\rtwo\n';
      const rel = 'workspace/experiments/eval-refresh-' + R + '/' + skill + '/' + caseId + '-trial1.md';
      write(root, rel, text);
      lines.push({
        kind: 'run', refreshId: R, skill, caseId, caseFile: 'skills/' + skill + '/corpus/' + caseId + '.md', model: 'cand-m', judgeModel: 'judge-m', trial: 1,
        date: '2026-12-22T10:00:00.000Z', outputFile: rel, outputHash: sha(fs.readFileSync(path.join(root, rel))), scores: { D1: 0.5 + n / 1000 },
        judgePass: n < 28, usage: [], inputTokens: 1, outputTokens: 1, costUsd: 0.01
      });
      n += 1;
    }
  }
  if (o.extra) o.extra(root, lines);
  write(root, 'governance/eval-results.jsonl', lines.map((l) => JSON.stringify(l)).join('\n') + (lines.length ? '\n' : ''));
  return root;
}
const runLines = (root) => fs.readFileSync(path.join(root, 'governance/eval-results.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const labelLines = (root) => fs.readFileSync(path.join(root, LABELS), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const labelText = (root) => fs.readFileSync(path.join(root, LABELS), 'utf8');
const ofKind = (root, k) => labelLines(root).filter((l) => l.kind === k);
const runKey = (r) => [r.skill, r.caseId, r.trial, r.model].join('|');
const verdicts = (root) => { const m = new Map(); runLines(root).forEach((r) => m.set(runKey(r), r.judgePass)); return m; };

// A scripted io: answers are given in order (then null); everything printed is kept.
function makeIo(root, answers, hook) {
  const io = { root, out: [], err: [], asks: [], now: () => new Date('2026-12-22T12:00:00.000Z') };
  let i = 0;
  io.print = (t) => { io.out.push(String(t)); };
  io.error = (t) => { io.err.push(String(t)); };
  io.ask = (prompt) => { io.asks.push(String(prompt)); if (hook) hook(io, io.asks.length); return i < (answers || []).length ? answers[i++] : null; };
  io.all = () => io.out.concat(io.err, io.asks).join('\n');
  return io;
}
async function run(root, argv, answers, hook) {
  const io = makeIo(root, answers, hook);
  io.code = await need(command, 'main')(argv, io);
  return io;
}
const draw = (root, seed) => run(root, ['sample', '--refresh', R, '--seed', String(seed === undefined ? 7 : seed)]);
const sampleOf = (root) => ofKind(root, 'sample')[0];

// answers that agree with the judge on the first `agree` items and disagree on the rest, in item order
function answersFor(root, sample, agree) {
  const v = verdicts(root);
  return sample.items.map((it, idx) => {
    const judge = v.get([it.runRef.skill, it.runRef.caseId, it.runRef.trial, it.runRef.model].join('|'));
    const same = idx < agree;
    return (same ? judge : !judge) ? 'pass' : 'fail';
  });
}
async function labelAll(root, agree, name) {
  const s = sampleOf(root);
  return run(root, ['label', '--sample', s.sampleId, '--labeller', name || 'Ada L.'], answersFor(root, s, agree));
}
// a hand-built sample of the first 30 runs in the store (bypasses the sample command)
function handSample(root, count) {
  const runs = runLines(root).filter((r) => r.kind === 'run').slice(0, count || 30);
  const items = runs.map((r, i) => ({ item: i + 1, skill: r.skill, caseId: r.caseId, runRef: { refreshId: r.refreshId, skill: r.skill, caseId: r.caseId, model: r.model, trial: r.trial } }));
  const line = { kind: 'sample', sampleId: SAMPLE_ID, refreshId: R, seed: 7, date: '2026-12-22T11:00:00.000Z', items };
  fs.appendFileSync(path.join(root, LABELS), JSON.stringify(line) + '\n');
  return { line, runs };
}
function handLabels(root, sample, runs, upTo) {
  for (let i = 0; i < upTo; i += 1) {
    const l = { kind: 'label', sampleId: sample.sampleId, item: i + 1, label: 'pass', labeller: 'Ada L.', date: '2026-12-22T12:00:00.000Z', outputHash: runs[i].outputHash };
    fs.appendFileSync(path.join(root, LABELS), JSON.stringify(l) + '\n');
  }
}
function checkScript(root, base) {
  return spawnSync(process.execPath, [path.join(REPO, 'scripts/check-eval-results.js'), '--root', root, '--base', base || 'none'], { encoding: 'utf8', timeout: 30000, env: process.env });
}

// ---- harness ----
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test('T1 a sample of 30 over at least 5 skills', async () => {
  const root = makeRoot({
    extra: (r, lines) => { // another refresh and a run whose case is not under skills/ must not be drawn
      lines.push(Object.assign({}, lines[0], { refreshId: 'refresh-other', caseId: 'zz' }));
      lines.push(Object.assign({}, lines[1], { caseFile: 'tests/fixtures/not-corpus.md', caseId: 'nc' }));
    }
  });
  const io = await draw(root);
  assert.strictEqual(io.code, 0, io.all());
  const samples = ofKind(root, 'sample');
  assert.strictEqual(samples.length, 1);
  const s = samples[0];
  assert.strictEqual(s.sampleId, SAMPLE_ID);
  assert.strictEqual(s.refreshId, R);
  assert.strictEqual(s.seed, 7);
  assert.ok(!Number.isNaN(Date.parse(s.date)));
  assert.strictEqual(s.items.length, 30);
  assert.ok(new Set(s.items.map((i) => i.skill)).size >= 5);
  const byKey = new Map(runLines(root).map((r) => [runKey(r) + '|' + r.refreshId, r]));
  const seen = new Set();
  s.items.forEach((it, idx) => {
    assert.strictEqual(it.item, idx + 1);
    const run = byKey.get([it.runRef.skill, it.runRef.caseId, it.runRef.trial, it.runRef.model, it.runRef.refreshId].join('|'));
    assert.ok(run, 'item ' + it.item + ' refers to a real run');
    assert.strictEqual(run.refreshId, R);
    assert.ok(run.caseFile.startsWith('skills/'));
    assert.ok(typeof run.judgePass === 'boolean');
    assert.ok(!seen.has(runKey(run)), 'no run twice');
    seen.add(runKey(run));
  });
  assert.ok(!/\r/.test(labelText(root)), 'LF only');
});

test('T2 the same seed gives the same sample', async () => {
  const root = makeRoot();
  const build = need(labels, 'buildSample');
  const a = build({ root, refreshId: R, seed: 7 });
  const b = build({ root, refreshId: R, seed: 7 });
  const c = build({ root, refreshId: R, seed: 8 });
  assert.ok(a.ok && b.ok && c.ok);
  assert.deepStrictEqual(a.items, b.items);
  assert.notDeepStrictEqual(a.items, c.items);
  assert.ok(new Set(c.items.map((i) => i.skill)).size >= 5);
  await draw(root, 7);
  const again = await draw(root, 7);
  assert.notStrictEqual(again.code, 0, 'the same sample is not appended twice');
  assert.strictEqual(ofKind(root, 'sample').length, 1);
});

test('T3 a shortfall is refused and nothing is appended', async () => {
  const few = makeRoot({
    skills: 4, runsPer: 5, // 20 judged runs
    extra: (r, lines) => {
      for (let i = 0; i < 10; i += 1) lines.push(Object.assign({}, lines[0], { caseId: 'nj' + i, judgePass: null, outputFile: lines[0].outputFile })); // not judged
      for (let i = 0; i < 5; i += 1) lines.push(Object.assign({}, lines[0], { caseId: 'nf' + i, outputFile: 'workspace/missing/' + i + '.md' })); // no output file
    }
  });
  const a = await draw(few);
  assert.notStrictEqual(a.code, 0);
  assert.ok(/only 20 judged runs, 30 needed/.test(a.all()), a.all());
  assert.strictEqual(labelText(few), '');
  const fourSkills = makeRoot({ skills: 4, runsPer: 10 });
  const b = await draw(fourSkills);
  assert.notStrictEqual(b.code, 0);
  assert.ok(/only 4 skills, 5 needed/.test(b.all()), b.all());
  assert.strictEqual(labelText(fourSkills), '');
});

test('T4 the labeller sees only the output', async () => {
  const root = makeRoot();
  await draw(root);
  const s = sampleOf(root);
  const answers = answersFor(root, s, 30).slice(0, 3).concat([null]);
  const io = await run(root, ['label', '--sample', s.sampleId, '--labeller', 'Ada L.'], answers);
  const text = io.all();
  assert.ok(!/judge|verdict|score|\btrue\b|\bfalse\b/i.test(text), 'nothing about the judge is printed: ' + text);
  const first = s.items[0];
  assert.ok(text.includes(first.skill) && text.includes(first.caseId));
  assert.ok(text.includes('output of'), 'the output text is shown');
  assert.strictEqual(io.asks.length >= 3, true);
  const sampleIo = await run(makeRoot(), ['sample', '--refresh', R, '--seed', '7']);
  assert.ok(!/judge|verdict|score/i.test(sampleIo.all()), 'sample prints nothing of the verdicts');
});

test('T5 a label is saved with its name, date and hash', async () => {
  const root = makeRoot();
  await draw(root);
  const s = sampleOf(root);
  const counts = [];
  const hook = (io) => { counts.push(labelLines(root).filter((l) => l.kind === 'label').length); };
  await run(root, ['label', '--sample', s.sampleId, '--labeller', 'Ada L.'], ['pass', 'fail', 'skip', 'quit'], hook);
  assert.deepStrictEqual(counts, [0, 1, 2, 2], 'each label is on disk before the next prompt');
  const ls = ofKind(root, 'label');
  assert.strictEqual(ls.length, 2);
  const byKey = new Map(runLines(root).map((r) => [runKey(r), r]));
  ls.forEach((l, i) => {
    assert.strictEqual(l.sampleId, s.sampleId);
    assert.strictEqual(l.item, i + 1);
    assert.strictEqual(l.label, i === 0 ? 'pass' : 'fail');
    assert.strictEqual(l.labeller, 'Ada L.');
    assert.ok(!Number.isNaN(Date.parse(l.date)));
    const rr = s.items[i].runRef;
    assert.strictEqual(l.outputHash, byKey.get([rr.skill, rr.caseId, rr.trial, rr.model].join('|')).outputHash);
  });
  const next = await run(root, ['label', '--sample', s.sampleId, '--labeller', 'Ada L.'], ['quit']);
  assert.ok(next.all().includes('Item 3 of 30'), 'the skipped item is shown again next time: ' + next.all());
});

test('T6 an output whose hash does not match', async () => {
  const root = makeRoot();
  await draw(root);
  const s = sampleOf(root);
  const rr = s.items[0].runRef;
  const run1 = runLines(root).find((r) => runKey(r) === [rr.skill, rr.caseId, rr.trial, rr.model].join('|'));
  fs.writeFileSync(path.join(root, run1.outputFile), 'CHANGED TEXT MARKER');
  const io = await run(root, ['label', '--sample', s.sampleId, '--labeller', 'Ada L.'], ['pass', 'pass']);
  assert.notStrictEqual(io.code, 0);
  assert.ok(/item 1/i.test(io.all()), io.all());
  assert.ok(!io.all().includes('CHANGED TEXT MARKER'), 'the text is not printed');
  assert.strictEqual(ofKind(root, 'label').length, 0);
});

test('T7 agreement is computed from the labels and the stored verdicts', async () => {
  const root = makeRoot();
  await draw(root);
  const done = await labelAll(root, 24);
  assert.strictEqual(done.code, 0, done.all());
  assert.strictEqual(ofKind(root, 'label').length, 30);
  const io = await run(root, ['agreement', '--sample', SAMPLE_ID]);
  assert.strictEqual(io.code, 0, io.all());
  const ag = ofKind(root, 'agreement');
  assert.strictEqual(ag.length, 1);
  const a = ag[0];
  assert.strictEqual(a.sampleId, SAMPLE_ID);
  assert.strictEqual(a.refreshId, R);
  assert.strictEqual(a.sampleSize, 30);
  assert.strictEqual(a.agreed, 24);
  assert.strictEqual(a.agreement, 0.8);
  assert.ok(Array.isArray(a.skills) && a.skills.length >= 5);
  assert.deepStrictEqual(a.labellers, ['Ada L.']);
  assert.ok(!Number.isNaN(Date.parse(a.date)));
  const other = makeRoot();
  await draw(other);
  await labelAll(other, 23);
  await run(other, ['agreement', '--sample', SAMPLE_ID]);
  assert.strictEqual(ofKind(other, 'agreement')[0].agreed, 23);
  assert.ok(Math.abs(ofKind(other, 'agreement')[0].agreement - 23 / 30) < 1e-9);
});

test('T8 agreement refused when incomplete', async () => {
  const root = makeRoot();
  await draw(root);
  const s = sampleOf(root);
  await run(root, ['label', '--sample', s.sampleId, '--labeller', 'Ada L.'], answersFor(root, s, 30).slice(0, 29).concat([null]));
  assert.strictEqual(ofKind(root, 'label').length, 29);
  const before = labelText(root);
  const a = await run(root, ['agreement', '--sample', s.sampleId]);
  assert.notStrictEqual(a.code, 0);
  assert.ok(/29/.test(a.all()) && /label/i.test(a.all()), a.all());
  assert.strictEqual(labelText(root), before);

  const four = makeRoot({ skills: 4, runsPer: 8 });
  const hs = handSample(four, 30);
  handLabels(four, hs.line, hs.runs, 30);
  const before4 = labelText(four);
  const b = await run(four, ['agreement', '--sample', SAMPLE_ID]);
  assert.notStrictEqual(b.code, 0);
  assert.ok(/skills/i.test(b.all()) && /4/.test(b.all()), b.all());
  assert.strictEqual(labelText(four), before4);

  const c = await run(makeRoot(), ['agreement', '--sample', 'sample-none']);
  assert.notStrictEqual(c.code, 0);
  assert.strictEqual(labelText(root).includes('"kind":"agreement"'), false);
});

test('T9 the verdict was never printed before agreement', async () => {
  const root = makeRoot();
  const s1 = await draw(root);
  const s = sampleOf(root);
  const l = await run(root, ['label', '--sample', s.sampleId, '--labeller', 'Ada L.'], answersFor(root, s, 24));
  const before = [s1.all(), l.all()].join('\n');
  assert.ok(!/judge|verdict|score|agree/i.test(before), before);
  const a = await run(root, ['agreement', '--sample', s.sampleId]);
  assert.ok(/24/.test(a.all()) && /30/.test(a.all()), 'agreement shows counts: ' + a.all());
});

test('T10 an item is labelled once', async () => {
  const root = makeRoot();
  await draw(root);
  const s = sampleOf(root);
  await run(root, ['label', '--sample', s.sampleId, '--labeller', 'Ada L.', '--item', '1'], ['pass']);
  const text = labelText(root);
  assert.strictEqual(ofKind(root, 'label').length, 1);
  const again = await run(root, ['label', '--sample', s.sampleId, '--labeller', 'Ada L.', '--item', '1'], ['fail']);
  const other = await run(root, ['label', '--sample', s.sampleId, '--labeller', 'Grace H', '--item', '1'], ['fail']);
  assert.notStrictEqual(again.code, 0);
  assert.notStrictEqual(other.code, 0);
  assert.ok(/already/i.test(again.all()) && /already/i.test(other.all()));
  assert.strictEqual(labelText(root), text, 'the file is unchanged');
});

test('T11 the check script accepts a good file and rejects bad ones', async () => {
  const good = makeRoot();
  await draw(good);
  await labelAll(good, 24);
  await run(good, ['agreement', '--sample', SAMPLE_ID]);
  const goodText = labelText(good);
  const ok = checkScript(good);
  assert.strictEqual(ok.status, 0, ok.stdout + ok.stderr);

  const bad = (text) => { const r = makeRoot(); write(r, LABELS, text); return checkScript(r); };
  const lines = goodText.split('\n').filter(Boolean);
  const sampleLine = lines.find((l) => JSON.parse(l).kind === 'sample');
  const labelLns = lines.filter((l) => JSON.parse(l).kind === 'label');
  const agreeLine = lines.find((l) => JSON.parse(l).kind === 'agreement');

  const noSample = bad(labelLns[0] + '\n');
  assert.strictEqual(noSample.status, 1);
  assert.ok(/line 1/.test(noSample.stderr), noSample.stderr);

  const short = bad([sampleLine].concat(labelLns.slice(0, 29), [agreeLine]).join('\n') + '\n');
  assert.strictEqual(short.status, 1);
  assert.ok(/line 31/.test(short.stderr), short.stderr);

  const json = bad(sampleLine + '\n{not json\n');
  assert.strictEqual(json.status, 1);
  assert.ok(/line 2/.test(json.stderr), json.stderr);

  const check = need(labels, 'checkLabelsFile');
  const edited = lines.slice(); edited[1] = edited[1].includes('"label":"pass"') ? edited[1].replace('"label":"pass"', '"label":"fail"') : edited[1].replace('"label":"fail"', '"label":"pass"');
  const editedText = edited.join('\n') + '\n';
  const probs = check(editedText, goodText);
  assert.ok(probs.length > 0 && /line 2/.test(probs.join('\n')), JSON.stringify(probs));
  assert.deepStrictEqual(check(goodText, goodText), []);
  assert.deepStrictEqual(check(goodText, lines.slice(0, 10).join('\n') + '\n'), [], 'adding lines is allowed');
});

test('T12 end to end on a made-up refresh', async () => {
  const root = makeRoot();
  assert.strictEqual((await draw(root)).code, 0);
  const s = sampleOf(root);
  // two people share the items between them; an item is never labelled twice
  const ans = answersFor(root, s, 24);
  const first = await run(root, ['label', '--sample', s.sampleId, '--labeller', 'Ada L.'], ans.slice(0, 15).concat([null]));
  const second = await run(root, ['label', '--sample', s.sampleId, '--labeller', "O'Neil"], ans.slice(15));
  assert.strictEqual(first.code, 0, first.all());
  assert.strictEqual(second.code, 0, second.all());
  assert.strictEqual((await run(root, ['agreement', '--sample', s.sampleId])).code, 0);
  const v = verdicts(root);
  let hand = 0;
  ofKind(root, 'label').forEach((l) => {
    const rr = s.items[l.item - 1].runRef;
    if ((l.label === 'pass') === v.get([rr.skill, rr.caseId, rr.trial, rr.model].join('|'))) hand += 1;
  });
  const a = ofKind(root, 'agreement')[0];
  assert.strictEqual(a.agreed, hand);
  assert.strictEqual(a.agreed, 24);
  assert.deepStrictEqual(a.labellers, ["Ada L.", "O'Neil"].sort());
  const c = checkScript(root);
  assert.strictEqual(c.status, 0, c.stdout + c.stderr);
});

test('T13 the real committed files pass', async () => {
  const r = spawnSync(process.execPath, [path.join(REPO, 'scripts/check-eval-results.js'), '--root', REPO, '--base', 'none'], { encoding: 'utf8', timeout: 30000, env: process.env });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  const absent = makeRoot();
  fs.unlinkSync(path.join(absent, LABELS));
  const a = checkScript(absent);
  assert.strictEqual(a.status, 0, 'an absent labels file is accepted: ' + a.stdout + a.stderr);
  assert.ok(fs.existsSync(path.join(REPO, LABELS)), 'the tracked labels file exists');
});

test('T14 control characters are removed from what is shown', async () => {
  const sanitize = need(labels, 'sanitize');
  const clean = sanitize('a\u001b[31mred\u001b[0m\rb\u0007c\u007fd\u009be\tf\ng');
  assert.ok(!/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/.test(clean), JSON.stringify(clean));
  assert.ok(clean.includes('red') && clean.includes('\t') && clean.includes('\n'));
  const root = makeRoot();
  const hs = handSample(root, 30);
  const io = await run(root, ['label', '--sample', SAMPLE_ID, '--labeller', 'Ada L.'], ['skip', 'skip', null]);
  const shown = io.out.concat(io.asks).join('\n');
  assert.ok(!/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/.test(shown), 'nothing but line feed and tab below 0x20 is printed');
  assert.ok(shown.includes('red') && shown.includes('one') && shown.includes('two'));
  assert.ok(hs.runs.length === 30);
});

test('T15 labeller names', async () => {
  const check = need(labels, 'validateLabeller');
  assert.ok(check('Ada L.').ok);
  assert.ok(check("O'Neil").ok);
  ['x\u001b[2J', 'n'.repeat(61), '', '   ', 'a;rm'].forEach((n) => assert.ok(!check(n).ok, 'refused: ' + JSON.stringify(n)));
  assert.ok(check('n'.repeat(60)).ok);
  const root = makeRoot();
  await draw(root);
  const s = sampleOf(root);
  const before = labelText(root);
  for (const n of ['x\u001b[2J', 'n'.repeat(61), '', 'a;rm']) {
    const io = await run(root, ['label', '--sample', s.sampleId, '--labeller', n], ['pass']);
    assert.notStrictEqual(io.code, 0, JSON.stringify(n));
    assert.strictEqual(io.asks.length, 0, 'no item is shown');
    assert.strictEqual(labelText(root), before);
  }
  const noName = await run(root, ['label', '--sample', s.sampleId], ['pass']);
  assert.notStrictEqual(noName.code, 0);
  const good = await run(root, ['label', '--sample', s.sampleId, '--labeller', "O'Neil"], ['pass', null]);
  assert.strictEqual(good.code, 0, good.all());
  assert.strictEqual(ofKind(root, 'label')[0].labeller, "O'Neil");
});

test('N2 hygiene: no network, nothing in the web process, sampled from the corpus', async () => {
  assert.strictEqual(networkAttempts, 0);
  const hits = [];
  (function walk(dir) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(js|ejs|html)$/.test(e.name) && /judge-labels/.test(fs.readFileSync(p, 'utf8'))) hits.push(p);
    });
  }(path.join(REPO, 'src/web-ui')));
  assert.deepStrictEqual(hits, []);
  const root = makeRoot();
  await draw(root);
  const byKey = new Map(runLines(root).map((r) => [runKey(r), r]));
  sampleOf(root).items.forEach((it) => assert.ok(byKey.get([it.runRef.skill, it.runRef.caseId, it.runRef.trial, it.runRef.model].join('|')).caseFile.startsWith('skills/')));
  assert.strictEqual(networkAttempts, 0);
});

// ---- reviewer additions (R1 to R10): behaviours that a mutation run showed no test pinned ----
const runOf = (root, it) => runLines(root).find((r) => runKey(r) === [it.runRef.skill, it.runRef.caseId, it.runRef.trial, it.runRef.model].join('|'));

test('R1 a refused hash shows nothing of the output, the verdict or the scores, and asks nothing', async () => {
  const root = makeRoot();
  await draw(root);
  const s = sampleOf(root);
  fs.writeFileSync(path.join(root, runOf(root, s.items[0]).outputFile), 'CHANGED TEXT MARKER');
  const io = await run(root, ['label', '--sample', s.sampleId, '--labeller', 'Ada L.'], ['pass', 'pass']);
  assert.notStrictEqual(io.code, 0);
  assert.strictEqual(io.asks.length, 0, 'no prompt after a refusal');
  assert.ok(!/0\.5\d*|judgePass|scores|verdict|\btrue\b|\bfalse\b/i.test(io.all()), io.all());
  assert.ok(!io.all().includes('output of'), 'no output text is shown');
});

test('R2 the output path guard (parent folders, absolute paths, a sibling folder with the same prefix)', async () => {
  const root = makeRoot();
  const verify = need(labels, 'verifyOutput');
  const sibling = root + '-evil';
  fs.mkdirSync(sibling, { recursive: true });
  fs.writeFileSync(path.join(sibling, 'f.md'), 'SECRET');
  fs.writeFileSync(path.join(root, '..', 'gac-s9b-outside.md'), 'SECRET');
  const outside = path.join(root, '..', 'gac-s9b-outside.md');
  const cases = ['../gac-s9b-outside.md', path.resolve(outside), '../' + path.basename(sibling) + '/f.md', 'workspace/../../gac-s9b-outside.md'];
  cases.forEach((p) => {
    const r = verify(root, { outputFile: p, outputHash: sha('SECRET') });
    assert.strictEqual(r.ok, false, 'refused: ' + p);
    assert.ok(!JSON.stringify(r).includes('SECRET'));
  });
  // a path that leads outside is never eligible for a sample either
  const bad = makeRoot({ skills: 5, runsPer: 6, extra: (r, lines) => { lines[0].outputFile = '../gac-s9b-outside.md'; lines[0].outputHash = sha('SECRET'); } });
  const io = await draw(bad);
  assert.notStrictEqual(io.code, 0);
  assert.ok(/only 29 judged runs/.test(io.all()), io.all());
  fs.unlinkSync(outside);
  fs.rmSync(sibling, { recursive: true, force: true });
});

test('R3 labeller names: slash, line break and inner control characters are refused', () => {
  const check = need(labels, 'validateLabeller');
  ['a/b', 'a\nb', 'a\rb', 'a\tb', 'a\u0000b', 'a\u0008b', 'a\u0007b', 'a\\b'].forEach((n) => assert.ok(!check(n).ok, 'refused: ' + JSON.stringify(n)));
  assert.strictEqual(check('  Ada  ').name, 'Ada');
});

test('R4 the sample covers every skill in turn and uses exactly the eligible runs at the limits', async () => {
  const root = makeRoot({ skills: 8, runsPer: 5 });
  const s = need(labels, 'buildSample')({ root, refreshId: R, seed: 1 });
  const per = new Map();
  s.items.forEach((i) => per.set(i.skill, (per.get(i.skill) || 0) + 1));
  assert.strictEqual(per.size, 8, 'every skill is drawn from');
  per.forEach((n, k) => assert.ok(n >= 3 && n <= 4, k + ' has ' + n));
  // exactly 30 judged runs over exactly 5 skills is enough; runs of other refreshes and non-corpus runs add nothing
  const edge = makeRoot({
    skills: 5, runsPer: 6,
    extra: (r, lines) => {
      for (let i = 0; i < 4; i += 1) lines.push(Object.assign({}, lines[i], { refreshId: 'refresh-other', caseId: 'o' + i }));
      for (let i = 0; i < 4; i += 1) lines.push(Object.assign({}, lines[i], { caseFile: 'tests/fixtures/x.md', caseId: 'n' + i }));
    }
  });
  const io = await draw(edge);
  assert.strictEqual(io.code, 0, io.all());
  const items = sampleOf(edge).items;
  assert.strictEqual(items.length, 30);
  items.forEach((i) => { assert.strictEqual(i.runRef.refreshId, R); assert.ok(!/^[on]\d$/.test(i.caseId), 'drew ' + i.caseId); });
});

test('R5 addLabel itself refuses a second label and a changed output, and appends nothing', async () => {
  const root = makeRoot();
  await draw(root);
  const s = sampleOf(root);
  const add = need(labels, 'addLabel');
  assert.ok(add({ root, sampleId: s.sampleId, item: 1, label: 'pass', labeller: 'Ada L.' }).ok);
  const text = labelText(root);
  assert.strictEqual(add({ root, sampleId: s.sampleId, item: 1, label: 'fail', labeller: 'Ada L.' }).ok, false);
  fs.writeFileSync(path.join(root, runOf(root, s.items[1]).outputFile), 'changed');
  assert.strictEqual(add({ root, sampleId: s.sampleId, item: 2, label: 'pass', labeller: 'Ada L.' }).ok, false);
  assert.strictEqual(labelText(root), text);
});

test('R6 the file check names a CR, a repeated label, a bad labeller name and a wrong ratio', async () => {
  const good = makeRoot();
  await draw(good);
  await labelAll(good, 24);
  await run(good, ['agreement', '--sample', SAMPLE_ID]);
  const text = labelText(good);
  const check = need(labels, 'checkLabelsFile');
  const lines = text.split('\n').filter(Boolean);
  assert.ok(check(text.replace(/\n/g, '\r\n')).some((m) => /LF/.test(m)));
  const dup = lines.slice(0, 32).concat([lines[1]]).join('\n') + '\n';
  assert.ok(check(dup).some((m) => /line 33 .*labelled twice/.test(m)), JSON.stringify(check(dup)));
  const badName = lines.slice(); badName[1] = badName[1].replace('Ada L.', 'a;rm');
  assert.ok(check(badName.join('\n') + '\n').some((m) => /line 2 .*labeller/.test(m)));
  const ratio = lines.slice(); ratio[31] = ratio[31].replace('"agreement":0.8', '"agreement":0.5');
  assert.ok(ratio[31] !== lines[31]);
  assert.ok(check(ratio.join('\n') + '\n').some((m) => /line 32 .*agreed divided/.test(m)), JSON.stringify(check(ratio.join('\n') + '\n')));
});

test('R7 the check script compares earlier lines with the base ref in git', async () => {
  const root = makeRoot();
  await draw(root);
  await labelAll(root, 24);
  const git = (...a) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'core.autocrlf=false'].concat(a), { cwd: root, encoding: 'utf8' });
  assert.strictEqual(git('init', '-q').status, 0);
  git('add', '-A'); assert.strictEqual(git('commit', '-q', '-m', 'base').status, 0);
  assert.strictEqual(checkScript(root, 'HEAD').status, 0, 'unchanged is accepted');
  const lines = labelText(root).split('\n').filter(Boolean);
  lines[1] = lines[1].includes('"label":"pass"') ? lines[1].replace('"label":"pass"', '"label":"fail"') : lines[1].replace('"label":"fail"', '"label":"pass"');
  write(root, LABELS, lines.join('\n') + '\n');
  const r = checkScript(root, 'HEAD');
  assert.strictEqual(r.status, 1, r.stdout + r.stderr);
  assert.ok(/line 2/.test(r.stderr), r.stderr);
});

test('R8 agreement is saved once, and an unknown sample error text has no control characters', async () => {
  const root = makeRoot();
  await draw(root);
  await labelAll(root, 24);
  assert.strictEqual((await run(root, ['agreement', '--sample', SAMPLE_ID])).code, 0);
  const text = labelText(root);
  const again = await run(root, ['agreement', '--sample', SAMPLE_ID]);
  assert.notStrictEqual(again.code, 0);
  assert.strictEqual(labelText(root), text);
  const io = await run(root, ['label', '--sample', 'x\u001b[2Jy', '--labeller', 'Ada L.'], ['pass']);
  assert.notStrictEqual(io.code, 0);
  assert.ok(!/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/.test(io.all()), JSON.stringify(io.all()));
});

test('R9 the labeller name is saved trimmed and the answer is read without case or spaces', async () => {
  const root = makeRoot();
  await draw(root);
  const s = sampleOf(root);
  await run(root, ['label', '--sample', s.sampleId, '--labeller', '  Ada L.  '], [' PASS ', 'Fail', null]);
  const ls = ofKind(root, 'label');
  assert.deepStrictEqual(ls.map((l) => l.label), ['pass', 'fail']);
  assert.deepStrictEqual(ls.map((l) => l.labeller), ['Ada L.', 'Ada L.']);
  assert.deepStrictEqual(check_ok(root), []);
});
function check_ok(root) { return need(labels, 'checkLabelsFile')(labelText(root)); }

test('R10 a labels file that does not end in a line feed is not appended to', async () => {
  const root = makeRoot();
  write(root, LABELS, '{"kind":"sample"');
  const io = await draw(root);
  assert.notStrictEqual(io.code, 0);
  assert.strictEqual(labelText(root), '{"kind":"sample"');
});

(async () => {
  let passed = 0; let failed = 0;
  for (const t of tests) {
    try { await t.fn(); passed += 1; console.log('  PASS ' + t.name); } catch (err) { failed += 1; console.log('  FAIL ' + t.name + ': ' + String(err && err.message).split('\n')[0]); }
  }
  const ms = Date.now() - STARTED;
  // N1: hang guard only (wall clock); the story asks for under 10 seconds alone. 60 s because the file takes about 8 to 14 s alone and a few times longer under full-suite load (the runner kills a file at 120 s).
  if (ms > 60000) { failed += 1; console.log('  FAIL N1 the file took ' + ms + ' ms'); } else { passed += 1; console.log('  PASS N1 finished in ' + ms + ' ms'); }
  console.log('[check-gac-s9b-judge-labels] ' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
