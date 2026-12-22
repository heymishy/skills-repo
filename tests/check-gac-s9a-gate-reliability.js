'use strict';

// gac-s9a: the gate panel shows each AI check's reliability from the evaluation store, and whether people have checked the judge.
// Plain Node script. Run: node tests/check-gac-s9a-gate-reliability.js
// Test data: a temporary repository root holding made-up governance files, made-up case files and a made-up EVAL.md, with an injected
// clock. The real check list gives the gate structure (the review AI gate). No model, no key, no network.

process.env.NODE_ENV = 'test';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.resolve(__dirname, '..');
const tests = [];
function test(name, fn) { tests.push({ name, fn }); }

const realList = () => JSON.parse(fs.readFileSync(path.join(root, 'governance/check-list.json'), 'utf8'));
const panel = () => require(path.join(root, 'src/web-ui/modules/gates-panel'));
const picture = () => require(path.join(root, 'src/web-ui/modules/gates-picture'));
const evidenceModule = () => require(path.join(root, 'src/web-ui/modules/gates-evidence'));
const store = () => require(path.join(root, 'src/enforcement/eval-store'));

const NOW = new Date('2026-12-22T12:00:00.000Z');
const clock = () => new Date(NOW.getTime());
const daysAgo = (n) => new Date(NOW.getTime() - n * 86400000).toISOString();
const MODEL = 'claude-haiku-4-5';
const JUDGE = 'claude-sonnet-4-6';
const REFRESH = 'refresh-20261212T100000Z';
const OTHER_REFRESH = 'refresh-20261001T100000Z';
const CASES = ['skills/review/corpus/c1.md', 'skills/review/corpus/c2.md'];
const EXISTING_NOT_MEASURED_TEXT = 'The check list records no evaluation for this gate, so no reliability figure is shown.';

const decode = (s) => String(s).replace(/&#(39|x27);/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const textOf = (html) => decode(html.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));

// Makes the temporary repository. Options replace parts: results (array of objects or raw text), labels, config, mapping, skipStore, skipLabels.
function makeRoot(o) {
  const opts = o || {};
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s9a-'));
  const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
  w('skills/review/EVAL.md', '# Review rubric\nD1 and the rest\n');
  CASES.forEach((c, i) => w(c, '# Case ' + (i + 1) + '\nplants a defect\n'));
  w('governance/eval-refresh-config.json', JSON.stringify(opts.config || { schemaVersion: 1, passMark: 0.7, trials: 3, judgeModel: JUDGE, models: { review: MODEL } }));
  const cases = (ids) => ids.map((id, i) => ({ id, check: '', kind: 'corpus', file: CASES[i], role: i === 0 ? 'must-fail' : 'pass' }));
  const entry = (key, status) => ({ check: 'rubric:review:' + key, status, cases: status === 'covered' ? cases(['c1', 'c2']).map((c) => Object.assign(c, { check: 'rubric:review:' + key })) : [], reason: status === 'uncovered' ? 'no failing input' : undefined });
  w('governance/eval-coverage.json', JSON.stringify(opts.mapping || { schemaVersion: 1, entries: [entry('D1', 'covered'), entry('D2', 'covered'), entry('D3', 'covered'), entry('D4', 'uncovered'), entry('D5', 'covered')] }));
  if (!opts.skipStore) {
    const r = opts.results === undefined ? [] : opts.results;
    w('governance/eval-results.jsonl', Array.isArray(r) ? r.map((x) => JSON.stringify(x) + '\n').join('') : r);
  }
  if (!opts.skipLabels) {
    const l = opts.labels === undefined ? [] : opts.labels;
    w('governance/judge-labels.jsonl', Array.isArray(l) ? l.map((x) => JSON.stringify(x) + '\n').join('') : l);
  }
  return dir;
}

function result(dir, key, o) {
  const s = store();
  return Object.assign({
    kind: 'result', refreshId: REFRESH, check: 'rubric:review:' + key, skill: 'review', key, model: MODEL, judgeModel: JUDGE, date: daysAgo(10),
    passMark: 0.7, casesMapped: 2, casesRun: 2, runs: 6, mustFailRuns: 6, detected: 5, detectionRate: 5 / 6, passRuns: 3, falseAlarms: 1, falseAlarmRate: 1 / 3,
    notScored: 0, inputTokens: 100, outputTokens: 50, costUsd: 0.01, casesHash: s.casesHash(dir, CASES), ruleHash: s.ruleHash(dir, 'review'),
  }, o || {});
}
const refreshLine = (notRun) => ({ kind: 'refresh', refreshId: REFRESH, startedAt: daysAgo(10), finishedAt: daysAgo(10), elapsedMs: 5, totalCostUsd: 0.1, notRun: notRun || [] });
const agreement = (o) => Object.assign({ kind: 'agreement', sampleId: 's1', refreshId: REFRESH, sampleSize: 30, skills: ['a', 'b', 'c', 'd', 'e'], agreed: 24, agreement: 0.8, labellers: ['Ada L.'], date: '2026-12-20T09:00:00.000Z' }, o || {});

// Builds the panel data for the review AI gate against a temporary root.
function build(dir, extra) {
  const list = realList();
  return panel().buildPanel(Object.assign({ list, picture: picture().buildPicture(list), id: 'review-ai', repoRoot: dir, now: clock }, extra || {}));
}
const html = (data) => panel().renderPanel(data, { fileUrl: (f) => '/f?p=' + f, exists: () => true });
const reset = () => { const m = evidenceModule(); if (m._resetCache) m._resetCache(); };
function panelHtml(dir, extra) { reset(); return html(build(dir, extra)); }
function row(out, key) {
  const m = new RegExp('<tr[^>]*data-ev-row="rubric:review:' + key + '"[\\s\\S]*?</tr>').exec(out);
  return m ? m[0] : '';
}

// ── AC1, AC2: the figures and the judge words ────────────────────────────────

test('T1 AC1 a current result shows every stored figure', () => {
  const dir = makeRoot({});
  fs.writeFileSync(path.join(dir, 'governance/eval-results.jsonl'), [refreshLine(), result(dir, 'D1')].map((x) => JSON.stringify(x) + '\n').join(''));
  const out = panelHtml(dir);
  const t = textOf(row(out, 'D1'));
  assert.ok(t.includes('Current result'), t);
  assert.ok(t.includes('83% (5 of 6 runs)'), t);
  assert.ok(t.includes('33% (1 of 3 runs)'), 'the share of good inputs wrongly failed: ' + t);
  assert.ok(/0\.7/.test(t), 'pass mark');
  assert.ok(/\b6\b/.test(t), 'runs');
  assert.ok(t.includes(MODEL) && t.includes(JUDGE), 'model and judge model');
  assert.ok(t.includes(daysAgo(10)), 'date as stored');
  assert.strictEqual(build(dir).reliability.status, 'Measured');
});

test('T2 AC1 AC6 the stored rate is shown even when it disagrees with its own counts', () => {
  const dir = makeRoot({});
  fs.writeFileSync(path.join(dir, 'governance/eval-results.jsonl'), JSON.stringify(result(dir, 'D1', { detectionRate: 0.9 })) + '\n');
  const t = textOf(row(panelHtml(dir), 'D1'));
  assert.ok(t.includes('90% (5 of 6 runs)'), t);
  assert.ok(!t.includes('83%'), t);
});

test('T3 AC2 with no agreement record the judge figure says not checked against people', () => {
  const dir = makeRoot({});
  fs.writeFileSync(path.join(dir, 'governance/eval-results.jsonl'), JSON.stringify(result(dir, 'D1')) + '\n');
  const t = textOf(row(panelHtml(dir), 'D1'));
  assert.ok(t.includes('not checked against people'), t);
  assert.ok(t.includes("This is the judge's own score"), t);
});

test('T4 AC2 an agreement record for the same refresh is shown, one for another refresh is not', () => {
  const dir = makeRoot({});
  fs.writeFileSync(path.join(dir, 'governance/eval-results.jsonl'), JSON.stringify(result(dir, 'D1')) + '\n');
  fs.writeFileSync(path.join(dir, 'governance/judge-labels.jsonl'), [agreement({ refreshId: OTHER_REFRESH, sampleId: 's0', agreement: 0.5, agreed: 15, labellers: ['Other P.'] }), agreement()].map((x) => JSON.stringify(x) + '\n').join(''));
  const t = textOf(row(panelHtml(dir), 'D1'));
  assert.ok(t.includes('Checked against people: agreement 80% on 30 outputs from 5 skills, labelled by Ada L. on 2026-12-20'), t);
  assert.ok(!t.includes('not checked against people'), t);
  assert.ok(!t.includes('Other P.') && !t.includes('50%'), t);
  assert.ok(t.includes("This is the judge's own score"), t);
});

// ── AC3: currency and the headline ───────────────────────────────────────────

test('T5 AC3 older than 90 days is old, exactly 90 days is current', () => {
  const dir = makeRoot({});
  fs.writeFileSync(path.join(dir, 'governance/eval-results.jsonl'), [result(dir, 'D1', { date: daysAgo(90) }), result(dir, 'D2', { date: daysAgo(91) }), result(dir, 'D3', { date: daysAgo(100) })].map((x) => JSON.stringify(x) + '\n').join(''));
  const out = panelHtml(dir);
  assert.ok(textOf(row(out, 'D1')).includes('Current result'));
  const d2 = textOf(row(out, 'D2'));
  assert.ok(d2.includes('Old result, not current') && d2.includes('83% (5 of 6 runs)'), d2);
  assert.ok(textOf(row(out, 'D3')).includes('Old result, not current'));
});

test('T6 AC3 a changed model, case file or EVAL.md each make a result old on its own', () => {
  const variants = [
    ['model', (dir) => fs.writeFileSync(path.join(dir, 'governance/eval-refresh-config.json'), JSON.stringify({ schemaVersion: 1, passMark: 0.7, trials: 3, judgeModel: JUDGE, models: { review: 'claude-other-9' } })), 'Old result, not current'],
    ['case file', (dir) => fs.appendFileSync(path.join(dir, CASES[0]), 'edited\n'), 'Old result, not current'],
    ['EVAL.md', (dir) => fs.appendFileSync(path.join(dir, 'skills/review/EVAL.md'), 'edited\n'), 'Old result, not current'],
    ['nothing', () => {}, 'Current result'],
  ];
  variants.forEach(([name, change, expected]) => {
    const dir = makeRoot({});
    fs.writeFileSync(path.join(dir, 'governance/eval-results.jsonl'), JSON.stringify(result(dir, 'D1')) + '\n');
    change(dir);
    assert.ok(textOf(row(panelHtml(dir), 'D1')).includes(expected), name);
  });
});

test('T7 AC3 the gate headline is Measured, Uncovered or Not measured', () => {
  let dir = makeRoot({});
  fs.writeFileSync(path.join(dir, 'governance/eval-results.jsonl'), [result(dir, 'D1'), result(dir, 'D2', { date: daysAgo(200) })].map((x) => JSON.stringify(x) + '\n').join(''));
  reset();
  assert.strictEqual(build(dir).reliability.status, 'Measured');
  dir = makeRoot({});
  fs.writeFileSync(path.join(dir, 'governance/eval-results.jsonl'), [result(dir, 'D1', { date: daysAgo(200) })].map((x) => JSON.stringify(x) + '\n').join(''));
  reset();
  assert.strictEqual(build(dir).reliability.status, 'Uncovered');
  assert.ok(html(build(dir)).includes('>Uncovered<'), 'the status word is text');
});

// ── AC4: no result ───────────────────────────────────────────────────────────

test('T8 AC4 a criterion with no result reads exactly one of the three statements', () => {
  const dir = makeRoot({});
  fs.writeFileSync(path.join(dir, 'governance/eval-results.jsonl'), [refreshLine([{ check: 'rubric:review:D5', reason: 'no must-fail case can be run: needs a pull request' }]), result(dir, 'D1')].map((x) => JSON.stringify(x) + '\n').join(''));
  const out = panelHtml(dir);
  assert.ok(textOf(row(out, 'D3')).includes('Not run yet'));
  const d5 = textOf(row(out, 'D5'));
  assert.ok(d5.includes('Not run: no must-fail case can be run: needs a pull request'), d5);
  assert.ok(textOf(row(out, 'D4')).includes('Uncovered: no test case with a failing input'));
  ['D3', 'D4', 'D5'].forEach((k) => {
    const t = textOf(row(out, k));
    const hits = ['Not run yet', 'Not run: ', 'Uncovered: no test case'].filter((p) => t.includes(p));
    assert.strictEqual(hits.length, 1, k + ' ' + t);
  });
});

test('T9 AC4 an empty store, and no store at all, keep Not measured with the existing text and draw no table', () => {
  const dir = makeRoot({});
  [build(dir), build(dir, { evidence: null })].forEach((data) => {
    assert.strictEqual(data.reliability.status, 'Not measured');
    assert.strictEqual(data.reliability.text, EXISTING_NOT_MEASURED_TEXT);
    const out = html(data);
    assert.ok(out.indexOf('<table') === -1 && out.indexOf('<caption') === -1);
    assert.ok(out.indexOf('could not be read') === -1);
  });
  assert.strictEqual(html(build(dir)), html(build(dir, { evidence: null })), 'an empty store panel is the same as one with no evidence');
});

// ── AC5: bad input ───────────────────────────────────────────────────────────

const fakePool = () => ({ query: async () => ({ rows: [] }) });
async function call(url, deps) {
  const posthog = require(path.join(root, 'src/web-ui/modules/posthog-server'));
  const real = posthog.capture;
  posthog.capture = () => {};
  const res = { status: 0, headers: {}, body: '', writeHead(s, h) { this.status = s; this.headers = h || {}; }, end(b) { this.body = b || ''; } };
  const query = {};
  new URL(url, 'http://x').searchParams.forEach((v, k) => { query[k] = v; });
  try {
    await require(path.join(root, 'src/web-ui/routes/gates')).handleGetGates({ session: { accessToken: 't', login: 'alice', tenantId: 'tenant-a' }, url, query }, res, fakePool(), deps);
  } finally {
    posthog.capture = real;
  }
  return res;
}

test('T10 AC5 a missing store gives status 200, the could-not-be-read line and Not measured', async () => {
  const dir = makeRoot({ skipStore: true });
  reset();
  const res = await call('/gates?gate=review-ai', { repoRoot: dir, now: clock });
  assert.strictEqual(res.status, 200);
  const t = textOf(res.body);
  assert.ok(t.includes('The evaluation results could not be read'), 'notice');
  assert.ok(t.includes('Not measured'));
  assert.ok(res.body.indexOf('<table class="gp-ev') === -1 && res.body.indexOf('data-ev-row') === -1);
  const data = build(dir);
  assert.strictEqual(data.reliability.status, 'Not measured');
  assert.strictEqual(data.reliability.text, EXISTING_NOT_MEASURED_TEXT);
});

test('T11 AC5 bad lines are skipped and counted in one line', () => {
  const dir = makeRoot({});
  const good = JSON.stringify(result(dir, 'D1')) + '\n';
  const missingFields = JSON.stringify({ kind: 'result', check: 'rubric:review:D2' }) + '\n';
  fs.writeFileSync(path.join(dir, 'governance/eval-results.jsonl'), good + 'not json at all\n' + JSON.stringify({ kind: 'mystery' }) + '\n' + missingFields);
  const out = panelHtml(dir);
  assert.ok(textOf(row(out, 'D1')).includes('Current result'));
  assert.ok(textOf(out).includes('3 lines of the evaluation store could not be read'));
  assert.strictEqual((textOf(out).match(/lines of the evaluation store could not be read/g) || []).length, 1);
});

test('T12 AC5 markup is escaped and long values are cut at 200 characters', () => {
  const dir = makeRoot({});
  const evil = '<img src=x onerror=alert(1)>';
  fs.writeFileSync(path.join(dir, 'governance/eval-results.jsonl'), [refreshLine([{ check: 'rubric:review:D5', reason: 'r'.repeat(5000) }]), result(dir, 'D1', { model: evil, judgeModel: evil })].map((x) => JSON.stringify(x) + '\n').join(''));
  fs.writeFileSync(path.join(dir, 'governance/judge-labels.jsonl'), JSON.stringify(agreement({ labellers: ['<b onmouseover=x>Eve</b>'] })) + '\n');
  const out = panelHtml(dir);
  assert.ok(out.indexOf('<img') === -1 && out.indexOf('<b onmouseover') === -1, 'no raw markup');
  assert.ok(out.indexOf('&lt;img src=x onerror=alert(1)&gt;') !== -1);
  assert.ok(out.indexOf('&lt;b onmouseover=x&gt;Eve&lt;/b&gt;') !== -1);
  const d5 = textOf(row(out, 'D5'));
  assert.ok(d5.includes('r'.repeat(200) + '...') && !d5.includes('r'.repeat(201)), 'cut with a visible ...');
});

// ── AC6: nothing is run, nothing is recomputed, and it is quick ──────────────

test('T13 AC6 opening the panel makes no network call and opens no output file', () => {
  const dir = makeRoot({});
  fs.writeFileSync(path.join(dir, 'governance/eval-results.jsonl'), [refreshLine(), result(dir, 'D1')].map((x) => JSON.stringify(x) + '\n').join(''));
  const net = require('net'); const https = require('https'); const http = require('http');
  const saved = { c: net.connect, hr: https.request, r: http.request, rf: fs.readFileSync, ro: fs.openSync };
  const reads = [];
  const thrower = () => { throw new Error('network is not allowed'); };
  net.connect = thrower; https.request = thrower; http.request = thrower;
  fs.readFileSync = function (p) { reads.push(String(p)); return saved.rf.apply(fs, arguments); };
  fs.openSync = function (p) { reads.push(String(p)); return saved.ro.apply(fs, arguments); };
  try {
    reset();
    html(build(dir));
  } finally {
    net.connect = saved.c; https.request = saved.hr; http.request = saved.r; fs.readFileSync = saved.rf; fs.openSync = saved.ro;
  }
  assert.ok(reads.every((p) => p.indexOf(path.join('workspace', 'experiments', 'eval-refresh-')) === -1), 'no output file: ' + reads.join(', '));
  const norm = reads.map((p) => p.split(path.sep).join('/'));
  assert.ok(norm.some((p) => p.endsWith('governance/eval-results.jsonl')) && norm.some((p) => p.endsWith('governance/judge-labels.jsonl')));
});

test('T13b AC6 the web module requires the read-only store and never the engine, runner or labels module', () => {
  const src = fs.readFileSync(path.join(root, 'src/web-ui/modules/gates-evidence.js'), 'utf8');
  assert.ok(/enforcement\/eval-store/.test(src));
  ['eval-refresh', 'eval-model-runner', 'judge-labels', 'eval-prompts'].forEach((n) => assert.ok(!new RegExp("require\\([^)]*" + n).test(src), n));
});

test('T14 AC6 with 2,000 stored lines the panel data builds in under 200 milliseconds after the first call', () => {
  const dir = makeRoot({});
  const lines = [];
  for (let i = 0; i < 2000; i += 1) lines.push(JSON.stringify(result(dir, 'D' + (i % 6 + 1), { date: daysAgo(i % 80) })));
  fs.writeFileSync(path.join(dir, 'governance/eval-results.jsonl'), lines.join('\n') + '\n');
  reset();
  build(dir);
  let t0 = process.hrtime.bigint();
  build(dir, { id: 'review-ai' });
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  assert.ok(ms < 200, 'second build took ' + ms + ' ms');
  t0 = process.hrtime.bigint();
  build(dir, { id: 'definition-of-ready-ai' });
  assert.ok(Number(process.hrtime.bigint() - t0) / 1e6 < 200, 'a panel for another gate');
});

// ── AC9, AC10, integration ───────────────────────────────────────────────────

test('T17 AC9 a rule gate panel is the same with or without evidence, and old experiments still list', () => {
  const dir = makeRoot({});
  fs.writeFileSync(path.join(dir, 'governance/eval-results.jsonl'), [result(dir, 'D1')].map((x) => JSON.stringify(x) + '\n').join(''));
  reset();
  const withEv = html(build(dir, { id: 'definition-of-ready-rule' }));
  const without = html(build(dir, { id: 'definition-of-ready-rule', evidence: null }));
  assert.strictEqual(withEv, without);
  assert.ok(withEv.indexOf('<table') === -1);
  const exp = path.join(dir, 'exp', 'e1');
  fs.mkdirSync(exp, { recursive: true });
  fs.writeFileSync(path.join(exp, 'manifest.md'), '| experiment_id | EXP-1 |\n| status | complete |\n| skills_swept | /review |\n| models_compared | m1 |\n| created | 2026-05-01 |\n');
  const ai = html(build(dir, { experimentsDir: path.join(dir, 'exp') }));
  assert.ok(ai.includes('Old result, not current: EXP-1'), 'old experiment line is unchanged');
});

test('T18 AC10 the table has a caption, column headers, row headers and words for every status', () => {
  const dir = makeRoot({});
  fs.writeFileSync(path.join(dir, 'governance/eval-results.jsonl'), [refreshLine(), result(dir, 'D1'), result(dir, 'D2', { date: daysAgo(100) })].map((x) => JSON.stringify(x) + '\n').join(''));
  const out = panelHtml(dir);
  assert.strictEqual((out.match(/<table/g) || []).length, 1);
  assert.ok(/<caption>[^<]+<\/caption>/.test(out));
  assert.ok(/<th scope="col">/.test(out));
  assert.strictEqual((out.match(/<th scope="row">/g) || []).length, 6, 'one row header for each of the six criteria');
  ['D1', 'D2', 'D3', 'D4', 'D5', 'D6'].forEach((k) => {
    const t = textOf(row(out, k));
    assert.ok(/Current result|Old result, not current|Not run yet|Not run: |Uncovered: /.test(t), k + ' ' + t);
  });
});

test('T15 AC1 the real route with the real default reader shows the planted figures and throws nothing', async () => {
  const dir = makeRoot({});
  fs.writeFileSync(path.join(dir, 'governance/eval-results.jsonl'), [refreshLine(), result(dir, 'D1')].map((x) => JSON.stringify(x) + '\n').join(''));
  reset();
  const saved = process.env.NODE_ENV;
  delete process.env.NODE_ENV;
  let res;
  try {
    res = await call('/gates?gate=review-ai', { repoRoot: dir, now: clock });
  } finally {
    process.env.NODE_ENV = saved;
  }
  assert.strictEqual(res.status, 200);
  const t = textOf(res.body);
  assert.ok(t.includes('83% (5 of 6 runs)') && t.includes('Current result') && t.includes('Measured'), t.slice(0, 300));
});

test('T15b AC4 the real files in the repository are empty, so every gate still reads Not measured', async () => {
  reset();
  const list = realList();
  const pic = picture().buildPicture(list);
  panel().gateIds(pic).forEach((id) => {
    const data = panel().buildPanel({ list, picture: pic, id, repoRoot: root, now: clock });
    assert.strictEqual(data.reliability.status, 'Not measured', id);
    assert.strictEqual(data.reliability.text, EXISTING_NOT_MEASURED_TEXT, id);
    const out = html(data);
    assert.ok(out.indexOf('<table') === -1 && out.indexOf('could not be read') === -1, id);
  });
  const res = await call('/gates?gate=review-ai', {});
  assert.strictEqual(res.status, 200);
  assert.ok(textOf(res.body).includes('Not measured'));
});

// ── Reviewer additions (independent review, mutation survivors and findings) ─────────────────────────────

const jl = (items) => items.map((x) => JSON.stringify(x) + '\n').join('');
const putResults = (dir, items) => fs.writeFileSync(path.join(dir, 'governance/eval-results.jsonl'), jl(items));
const putLabels = (dir, items) => fs.writeFileSync(path.join(dir, 'governance/judge-labels.jsonl'), Array.isArray(items) ? jl(items) : items);

test('R1 AC3 a skill with no model in the configuration makes its result old; an unparseable date does too', () => {
  let dir = makeRoot({ config: { schemaVersion: 1, passMark: 0.7, trials: 3, judgeModel: JUDGE, models: {} } });
  putResults(dir, [result(dir, 'D1')]);
  assert.ok(textOf(row(panelHtml(dir), 'D1')).includes('Old result, not current'), 'no configured model');
  dir = makeRoot({});
  putResults(dir, [result(dir, 'D1', { date: 'not a date' })]);
  assert.ok(textOf(row(panelHtml(dir), 'D1')).includes('Old result, not current'), 'unparseable date');
});

test('R2 AC2 the agreement of the result\'s own refresh is shown whatever order the lines come in, the latest of two for one refresh wins', () => {
  const dir = makeRoot({});
  putResults(dir, [result(dir, 'D1')]);
  putLabels(dir, [agreement({ sampleId: 's1', labellers: ['Ada L.'] }), agreement({ sampleId: 's2', refreshId: OTHER_REFRESH, labellers: ['Other P.'], agreement: 0.5, agreed: 15 })]);
  let t = textOf(row(panelHtml(dir), 'D1'));
  assert.ok(t.includes('Ada L.') && !t.includes('Other P.'), t);
  putLabels(dir, [agreement({ sampleId: 's1', labellers: ['Early E.'] }), agreement({ sampleId: 's3', labellers: ['Late L.'], agreement: 0.9, agreed: 27 })]);
  t = textOf(row(panelHtml(dir), 'D1'));
  assert.ok(t.includes('Late L.') && t.includes('agreement 90%') && !t.includes('Early E.'), t);
});

test('R3 AC5 unreadable lines of the labels file are counted with those of the store', () => {
  const dir = makeRoot({});
  fs.writeFileSync(path.join(dir, 'governance/eval-results.jsonl'), 'not json\n' + JSON.stringify(result(dir, 'D1')) + '\n');
  putLabels(dir, 'garbage\n' + JSON.stringify({ kind: 'mystery' }) + '\n' + JSON.stringify({ kind: 'agreement', sampleId: 's1' }) + '\n' + JSON.stringify({ kind: 'sample', sampleId: 's1' }) + '\n');
  const t = textOf(panelHtml(dir));
  assert.ok(t.includes('4 lines of the evaluation store could not be read'), t.slice(0, 400));
});

test('R4 AC2 an agreement line that contradicts itself is skipped and counted, never shown as people having checked', () => {
  const dir = makeRoot({});
  putResults(dir, [result(dir, 'D1')]);
  [{ agreement: 0.99, agreed: 3 }, { agreement: 'high' }, { agreed: 31, agreement: 31 / 30 }, { sampleSize: 0 }, { labellers: [] }, { agreement: null }].forEach((bad) => {
    putLabels(dir, [agreement(bad)]);
    const out = panelHtml(dir);
    const t = textOf(row(out, 'D1'));
    assert.ok(t.includes('not checked against people') && !t.includes('Checked against people') && !t.includes('NaN'), JSON.stringify(bad) + ' ' + t);
    assert.ok(textOf(out).includes('1 line of the evaluation store could not be read'), JSON.stringify(bad));
  });
});

test('R5 AC3 the live fingerprints are kept per repository root, and a reset makes the next read see an edited file', () => {
  const a = makeRoot({});
  const b = makeRoot({});
  putResults(a, [result(a, 'D1')]);
  putResults(b, [result(b, 'D1')]);
  reset();
  assert.ok(textOf(row(html(build(a)), 'D1')).includes('Current result'));
  fs.appendFileSync(path.join(b, CASES[0]), 'edited\n');
  assert.ok(textOf(row(html(build(b)), 'D1')).includes('Old result, not current'), 'a second root is not answered from the first root\'s kept fingerprints');
  reset();
  fs.appendFileSync(path.join(a, CASES[0]), 'edited\n');
  assert.ok(textOf(row(html(build(a)), 'D1')).includes('Old result, not current'), 'after a reset an edited file is seen');
});

test('R6 AC4 the reason for not running comes from the latest refresh line only', () => {
  const dir = makeRoot({});
  const first = Object.assign(refreshLine([{ check: 'rubric:review:D5', reason: 'older reason' }]), { refreshId: OTHER_REFRESH });
  putResults(dir, [first, result(dir, 'D1'), refreshLine([])]);
  const t = textOf(row(panelHtml(dir), 'D5'));
  assert.ok(t.includes('Not run yet') && !t.includes('older reason'), t);
});

test('R7 AC1 rates are rounded to a whole percent, a null rate reads no runs, an agreement rounds the same way', () => {
  const dir = makeRoot({});
  putResults(dir, [result(dir, 'D1', { detectionRate: 0.856, falseAlarmRate: null })]);
  putLabels(dir, [agreement({ agreed: 23, agreement: 23 / 30 })]);
  let t = textOf(row(panelHtml(dir), 'D1'));
  assert.ok(t.includes('86% (5 of 6 runs)'), t);
  assert.ok(t.includes('no runs') && !t.includes('null'), t);
  assert.ok(t.includes('agreement 77%'), t);
});

test('R8 AC5 a byte order mark at the start of the configuration or the mapping is ignored', () => {
  const dir = makeRoot({});
  putResults(dir, [result(dir, 'D1')]);
  ['governance/eval-refresh-config.json', 'governance/eval-coverage.json'].forEach((f) => {
    const p = path.join(dir, f);
    fs.writeFileSync(p, '﻿' + fs.readFileSync(p, 'utf8'));
  });
  const t = textOf(row(panelHtml(dir), 'D1'));
  assert.ok(t.includes('Current result'), t);
  assert.ok(textOf(row(panelHtml(dir), 'D4')).includes('Uncovered: no test case with a failing input'));
});

test('R9 AC5 every stored value that is shown is escaped and bounded, whichever field it sits in', () => {
  const evil = '<i>' + 'x'.repeat(300);
  ['model', 'judgeModel', 'date', 'passMark', 'runs', 'detected', 'mustFailRuns', 'passRuns', 'falseAlarms'].forEach((field) => {
    const dir = makeRoot({});
    putResults(dir, [result(dir, 'D1', { [field]: evil })]);
    const out = panelHtml(dir);
    assert.ok(out.indexOf('<i>') === -1, field + ' is escaped');
    assert.ok(out.indexOf('&lt;i&gt;') !== -1, field + ' is shown as text');
    assert.ok(!/x{201}/.test(textOf(row(out, 'D1'))), field + ' is cut at 200 characters');
  });
  const dir = makeRoot({});
  putResults(dir, [result(dir, 'D1')]);
  putLabels(dir, [agreement({ labellers: ['<i>' + 'x'.repeat(300)], date: '<i>' + 'y'.repeat(300) })]);
  const out = panelHtml(dir);
  assert.ok(out.indexOf('<i>') === -1 && !/x{201}/.test(out) && !/y{201}/.test(out), 'labeller and date are escaped and cut');
});

test('R10 AC5 one unreadable line reads in the singular, shows no table, and the gate stays Not measured', () => {
  const dir = makeRoot({});
  fs.writeFileSync(path.join(dir, 'governance/eval-results.jsonl'), 'not json\n');
  const data = build(dir);
  assert.strictEqual(data.reliability.status, 'Not measured');
  assert.strictEqual(data.reliability.text, EXISTING_NOT_MEASURED_TEXT);
  const out = html(data);
  assert.ok(textOf(out).includes('1 line of the evaluation store could not be read') && !textOf(out).includes('1 lines'));
  assert.ok(out.indexOf('<table') === -1);
});

test('R11 AC3 the gate text counts the current criteria, and the Uncovered text says none is current', () => {
  let dir = makeRoot({});
  putResults(dir, [result(dir, 'D1'), result(dir, 'D2', { date: daysAgo(200) })]);
  reset();
  assert.strictEqual(build(dir).reliability.text, '1 of 6 criteria have a current result.');
  dir = makeRoot({});
  putResults(dir, [result(dir, 'D1', { date: daysAgo(200) })]);
  reset();
  assert.strictEqual(build(dir).reliability.text, 'This gate has results, but none is current, so it reads uncovered.');
});

test('R12 AC2 AC5 (owner decision 2026-12-22) a missing labels file means no agreements: the figures show and say not checked against people', () => {
  const dir = makeRoot({ skipLabels: true });
  putResults(dir, [result(dir, 'D1')]);
  const data = build(dir);
  assert.strictEqual(data.reliability.status, 'Measured');
  const out = html(data);
  const t = textOf(out);
  assert.ok(t.indexOf('could not be read') === -1, 'no unreadable notice');
  const d1 = textOf(row(out, 'D1'));
  assert.ok(d1.includes('Current result') && d1.includes('83% (5 of 6 runs)') && d1.includes('not checked against people'), d1);
});

test('R12b a missing labels file with an empty results file still reads Not measured with no notice, and a missing results file keeps the notice', () => {
  const empty = build(makeRoot({ skipLabels: true }));
  assert.strictEqual(empty.reliability.status, 'Not measured');
  assert.ok(html(empty).indexOf('could not be read') === -1);
  const gone = html(build(makeRoot({ skipStore: true })));
  assert.ok(textOf(gone).includes('The evaluation results could not be read'));
});

test('R13 AC5 the row name, id and status text are escaped even though they come from the check list', () => {
  const dir = makeRoot({});
  putResults(dir, [result(dir, 'D1')]);
  const data = build(dir);
  data.evidence = { unreadable: false, skipped: 0, rows: [{ id: '"><i>', name: '<b>name', status: '<u>status', why: '<u>why', result: null }] };
  const out = html(data);
  assert.ok(out.indexOf('<b>name') === -1 && out.indexOf('<u>') === -1 && out.indexOf('><i>') === -1, 'escaped');
  assert.ok(out.indexOf('&lt;b&gt;name') !== -1 && out.indexOf('&lt;u&gt;status') !== -1);
});

test('R14 AC5 an agreement line missing a field the panel shows is skipped and counted', () => {
  ['skills', 'date', 'refreshId', 'sampleId'].forEach((field) => {
    const dir = makeRoot({});
    putResults(dir, [result(dir, 'D1')]);
    const a = agreement();
    delete a[field];
    putLabels(dir, [a]);
    const out = panelHtml(dir);
    assert.ok(textOf(row(out, 'D1')).includes('not checked against people') && !textOf(out).includes('NaN'), field);
    assert.ok(textOf(out).includes('1 line of the evaluation store could not be read'), field);
  });
});

test('R15 AC5 a criterion name is cut at 200 characters', () => {
  const dir = makeRoot({});
  putResults(dir, [result(dir, 'D1')]);
  reset();
  const g = evidenceModule().gateEvidence(evidenceModule().loadEvidence({ root: dir, now: clock }), [{ id: 'rubric:review:D1', name: 'n'.repeat(300) }]);
  assert.ok(g.rows[0].name.length <= 203 && g.rows[0].name.endsWith('...'), g.rows[0].name.length);
});

(async () => {
  let failed = 0;
  for (const t of tests) {
    try { await t.fn(); console.log('  ok  ' + t.name); } catch (err) { failed++; console.log('  FAIL ' + t.name + '\n       ' + (err && err.message)); }
  }
  console.log('\n' + (tests.length - failed) + ' passed, ' + failed + ' failed, ' + tests.length + ' total');
  process.exit(failed ? 1 : 0);
})();
