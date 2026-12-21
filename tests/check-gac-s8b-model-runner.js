'use strict';

// gac-s8b: tests for the real model runner, the prompt helpers and the refresh command.
// Stated plainly: no test here calls a real model, makes a network connection or needs a real key. The transport is a
// made-up function; the only key is the made-up string below. https.request, http.request and net.connect are replaced
// by throwers for the whole file and their counters are read at the end. The single test of the real transport swaps
// https.request for a fake that emits a response without opening any connection, then restores the thrower.
// Usage: node tests/check-gac-s8b-model-runner.js   (NODE_PATH set to the repository node_modules)

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const https = require('https');
const net = require('net');
const { EventEmitter } = require('events');
const { spawnSync } = require('child_process');

const REPO = path.resolve(__dirname, '..');
const STARTED = Date.now();
const KEY = 'test-key-not-real-0001';

let networkAttempts = 0;
const refuse = () => { networkAttempts += 1; throw new Error('network is closed in this test'); };
http.request = refuse; http.get = refuse; https.request = refuse; https.get = refuse; net.connect = refuse; net.createConnection = refuse;

function load(rel) {
  const p = path.join(REPO, rel);
  try { delete require.cache[require.resolve(p)]; return require(p); } catch (err) { return { __loadError: err.message }; }
}
const prompts = load('src/enforcement/eval-prompts.js');
const runnerMod = load('src/enforcement/eval-model-runner.js');
const engine = load('src/enforcement/eval-refresh.js');
const command = load('scripts/refresh-evaluations.js');
function need(mod, name) {
  if (mod.__loadError) throw new Error('module not loadable: ' + mod.__loadError);
  if (typeof mod[name] !== 'function') throw new Error('missing export ' + name);
  return mod[name];
}

// ---- a small made-up repository root ----
function write(root, rel, text) {
  const full = path.join(root, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, text);
}
const RUBRIC = '# Rubric\n\n' + 'The graded dimensions are described here in some detail so that the rubric is long enough to be sent as a system prompt. '.repeat(6) + '\n\n';
function evalMd(promptBody) { return RUBRIC + '## Judge prompt\n\nUse this verbatim.\n\n```\n' + promptBody + '\n```\n\nafter\n'; }
const ALPHA_PROMPT = 'Evaluate case {CASE_ID}.\nContext: {CASE_CONTEXT}\nInput: {INPUT}\nOutput: {OUTPUT}\nCase again {CASE_ID}\nReturn JSON:\n{\n  "scores": {\n    "d1_thing": <0.0-1.0>,\n    "d2_other": <0.0-1.0 or "N/A">\n  },\n  "pass": <true>\n}';
const GAMMA_PROMPT = 'Evaluate {CASE_ID} against the story {STORY_CONTENT} and output {OUTPUT}\n{\n  "scores": {\n    "g1_x": <0.0-1.0>\n  }\n}';
const opCase = (id, input) => '# Case ' + id + '\n\n## Operator input\n\n> ' + input + '\n> second line of input\n\n## Expected behaviour\n\nThe expected behaviour of ' + id + '.\n\n## Known failure modes\n\nnone\n';
function entry(check, status, cases, reason) {
  const e = { check, status, cases: cases.map((c) => Object.assign({}, c, { check })) };
  if (reason) e.reason = reason;
  return e;
}
const mc = (skill, id, role, ext) => ({ id, check: '', kind: 'corpus', file: 'skills/' + skill + '/corpus/' + id + (ext || '.md'), role });
function makeRoot(o) {
  o = o || {};
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s8b-'));
  const ids = ['rubric:alpha:D1', 'rubric:alpha:D2', 'rubric:beta:D1', 'rubric:gamma:G1'];
  write(root, 'governance/check-list.json', JSON.stringify({ schemaVersion: 1, entries: ids.map((id) => ({ id, kind: 'model-judged' })) }));
  write(root, 'governance/eval-coverage.json', JSON.stringify({ schemaVersion: 1, entries: [
    entry('rubric:alpha:D1', 'covered', [mc('alpha', 'A1', 'must-fail'), mc('alpha', 'A2', 'must-fail')]),
    entry('rubric:alpha:D2', 'uncovered', [], 'no case plants this'),
    entry('rubric:beta:D1', 'covered', [mc('beta', 'B1', 'must-fail')]),
    entry('rubric:gamma:G1', 'covered', [mc('gamma', 'G1', 'must-fail')])
  ] }));
  write(root, 'governance/eval-refresh-config.json', JSON.stringify({
    schemaVersion: 1, passMark: 0.7, trials: 3, judgeModel: 'judge-m', models: { alpha: 'cand-m', beta: 'cand-m', gamma: 'cand-m' },
    prices: { 'cand-m': { inputPerM: 3, outputPerM: 15, verified: '2026-05-12' }, 'judge-m': { inputPerM: 1, outputPerM: 5, verified: '2026-05-12' } },
    assumedOutputTokens: 800, assumedJudgeOutputTokens: 200
  }));
  write(root, 'governance/eval-results.jsonl', '');
  write(root, 'skills/alpha/SKILL.md', 'ALPHA SKILL TEXT: do the thing.');
  write(root, 'skills/alpha/EVAL.md', evalMd(ALPHA_PROMPT));
  write(root, 'skills/alpha/corpus/A1.md', opCase('A1', 'Please build the thing for A1.'));
  write(root, 'skills/alpha/corpus/A2.md', opCase('A2', 'Please build the thing for A2.').replace(/\n/g, o.crlf ? '\r\n' : '\n'));
  write(root, 'skills/alpha/corpus/J1.json', '{"turns": []}');
  write(root, 'skills/beta/SKILL.md', 'BETA SKILL');
  write(root, 'skills/beta/EVAL.md', evalMd(ALPHA_PROMPT));
  write(root, 'skills/beta/corpus/B1.md', '# Case B1\n\n## Expected behaviour\n\nSomething.\n');
  write(root, 'skills/gamma/SKILL.md', 'GAMMA SKILL');
  write(root, 'skills/gamma/EVAL.md', evalMd(GAMMA_PROMPT));
  write(root, 'skills/gamma/corpus/G1.md', opCase('G1', 'Gamma input.'));
  return root;
}
const STORE = 'governance/eval-results.jsonl';
const storeText = (root) => fs.readFileSync(path.join(root, STORE), 'utf8');
const storeLines = (root) => storeText(root).split('\n').filter(Boolean).map((l) => JSON.parse(l));
function walk(dir, acc) {
  let names = [];
  try { names = fs.readdirSync(dir); } catch (_) { return acc; }
  names.forEach((n) => { const f = path.join(dir, n); if (fs.statSync(f).isDirectory()) walk(f, acc); else acc.push(f); });
  return acc;
}

// ---- the stand-in transport: answers in exactly the shape the real endpoint returns ----
// { content: [{ type: 'text', text }], usage: { input_tokens, output_tokens } }
function makeTransport(o) {
  o = o || {};
  const t = { calls: [] };
  t.fn = async (req) => {
    t.calls.push(req);
    if (o.failOn && t.calls.length === o.failOn) throw new Error('connection reset, header was ' + KEY);
    const isJudge = String(req.body.system || '').startsWith('You are an expert evaluator');
    const user = req.body.messages[0].content;
    if (!isJudge) return { content: [{ type: 'text', text: 'ARTEFACT for: ' + user.split('\n')[0] }], usage: { input_tokens: 1000, output_tokens: 500 } };
    const id = (/Evaluate case (\w+)\./.exec(user) || [])[1];
    const text = o.judgeText ? o.judgeText(id) : 'Here is my verdict.\n' + JSON.stringify({ scores: { d1_thing: (o.d1 || { A1: 0.2, A2: 0.9 })[id], d2_other: 'N/A' }, pass: false }) + '\nThat is all {not json}.';
    return { content: [{ type: 'text', text }], usage: { input_tokens: 2000, output_tokens: 100 } };
  };
  return t;
}
const RUN_COST = 1000 * 3 / 1e6 + 500 * 15 / 1e6 + 2000 * 1 / 1e6 + 100 * 5 / 1e6; // 0.013
const near = (a, b) => Math.abs(a - b) <= 1e-9;

function newRunner(root, transport) {
  need(runnerMod, 'setTransport')(transport.fn);
  return need(runnerMod, 'createModelRunner')({ root, env: { ANTHROPIC_API_KEY: KEY } });
}
const runArgs = (id, extra) => Object.assign({ skill: 'alpha', caseId: id, caseFile: 'skills/alpha/corpus/' + id + '.md', model: 'm-test', judgeModel: 'judge-m', trial: 1 }, extra || {});

async function runMain(root, argv, env, transport, extra) {
  const out = []; const err = [];
  const code = await need(command, 'main')(argv, env, Object.assign({ root, transport: transport && transport.fn, out: (s) => out.push(String(s)), err: (s) => err.push(String(s)) }, extra || {}));
  return { code, out: out.join('\n'), err: err.join('\n'), all: out.join('\n') + '\n' + err.join('\n') };
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test('T1 the candidate request carries the system prompt, the input, the model and the key header', async () => {
  const root = makeRoot(); const t = makeTransport(); const runner = newRunner(root, t);
  await runner.run(runArgs('A1'));
  const c = t.calls[0];
  assert.strictEqual(c.method, 'POST');
  assert.ok(/\/v1\/messages$/.test(c.url), c.url);
  assert.strictEqual(c.headers['x-api-key'], KEY);
  assert.strictEqual(c.headers['anthropic-version'], '2023-06-01');
  assert.strictEqual(c.body.model, 'm-test');
  assert.strictEqual(c.body.system, 'ALPHA SKILL TEXT: do the thing.');
  assert.strictEqual(c.body.messages.length, 1);
  assert.strictEqual(c.body.messages[0].role, 'user');
  assert.strictEqual(c.body.messages[0].content, 'Please build the thing for A1.\nsecond line of input');
  assert.ok(Number.isInteger(c.body.max_tokens) && c.body.max_tokens > 0);
});

test('T2 the judge request is filled, and the runner returns scores, the pass and both calls tokens', async () => {
  const root = makeRoot(); const t = makeTransport(); const runner = newRunner(root, t);
  const out = await runner.run(runArgs('A1'));
  assert.strictEqual(t.calls.length, 2);
  const j = t.calls[1];
  assert.strictEqual(j.body.model, 'judge-m');
  assert.ok(j.body.system.startsWith('You are an expert evaluator'));
  const user = j.body.messages[0].content;
  assert.ok(!/\{[A-Z_]+\}/.test(user), 'a placeholder is left: ' + user);
  assert.ok(user.includes('Evaluate case A1.') && user.includes('Case again A1'), 'every case id is filled');
  assert.ok(user.includes('The expected behaviour of A1.'), 'case context');
  assert.ok(user.includes('Output: ARTEFACT for: Please build the thing for A1.'), 'the candidate output');
  assert.ok(user.includes('Input: Please build the thing for A1.\nsecond line of input'), 'the operator input fills {INPUT}');
  assert.strictEqual(out.output, 'ARTEFACT for: Please build the thing for A1.');
  assert.strictEqual(out.scores.D1, 0.2);
  assert.strictEqual(out.scores.D2, null, 'N/A is not a score');
  assert.strictEqual(out.judgePass, false);
  assert.deepStrictEqual(out.usage, [{ model: 'm-test', inputTokens: 1000, outputTokens: 500 }, { model: 'judge-m', inputTokens: 2000, outputTokens: 100 }]);
});

test('T3 the stand-in reply shape equals the shape the sweep script reads', () => {
  const sweep = fs.readFileSync(path.join(REPO, 'scripts/run-model-sweep.js'), 'utf8');
  assert.ok(/parsed\.content\b/.test(sweep) && /b\.text\b/.test(sweep), 'content and text');
  assert.ok(/parsed\.usage\?\.input_tokens/.test(sweep) && /parsed\.usage\?\.output_tokens/.test(sweep), 'usage names');
  const standIn = makeTransport().fn.toString();
  assert.ok(/content: \[\{ type: 'text', text/.test(standIn) && /usage: \{ input_tokens: 1000, output_tokens: 500 \}/.test(standIn), 'the stand-in uses the same field names');
});

test('T4 a case with no operator input, a non-Markdown case and a judge prompt with another placeholder are not runnable', async () => {
  const root = makeRoot(); const t = makeTransport(); const runner = newRunner(root, t);
  const c = (skill, file) => runner.classify({ skill, caseFile: 'skills/' + skill + '/corpus/' + file });
  const beta = await c('beta', 'B1.md'); const json = await c('alpha', 'J1.json'); const gamma = await c('gamma', 'G1.md'); const alpha = await c('alpha', 'A1.md');
  assert.strictEqual(beta.runnable, false); assert.ok(/no Operator input section/.test(beta.reason), beta.reason);
  assert.strictEqual(json.runnable, false); assert.ok(/not a Markdown case/.test(json.reason), json.reason);
  assert.strictEqual(gamma.runnable, false); assert.ok(/\{STORY_CONTENT\}/.test(gamma.reason), gamma.reason);
  assert.strictEqual(alpha.runnable, true);
  assert.strictEqual(t.calls.length, 0);
  const missing = await c('alpha', 'Z9.md');
  assert.strictEqual(missing.runnable, false); assert.ok(missing.reason.length > 0);
  const outside = await runner.classify({ skill: 'alpha', caseFile: '../../outside.md' });
  assert.strictEqual(outside.runnable, false); assert.ok(outside.reason.length > 0);
});

test('T5 classification is by content, not by skill name', async () => {
  const root = makeRoot(); const runner = newRunner(root, makeTransport());
  write(root, 'skills/beta/corpus/B1.md', opCase('B1', 'now has input'));
  const r = await runner.classify({ skill: 'beta', caseFile: 'skills/beta/corpus/B1.md' });
  assert.strictEqual(r.runnable, true);
  const names = ['discovery', 'definition', 'review', 'test-plan', 'definition-of-ready', 'implementation-plan', 'definition-of-done'];
  ['src/enforcement/eval-model-runner.js', 'src/enforcement/eval-prompts.js'].forEach((f) => {
    const text = fs.readFileSync(path.join(REPO, f), 'utf8');
    names.forEach((n) => assert.ok(!new RegExp('\\b' + n + '\\b', 'i').test(text), f + ' names a skill: ' + n));
  });
});

test('T6 a missing score is null, never 0', async () => {
  const root = makeRoot();
  const replies = {
    prose: () => 'I could not decide; no JSON here.',
    partial: () => '{"scores": {"d1_thing": 0.4}, "pass": true}',
    zero: () => '{"scores": {"d1_thing": 0, "d2_other": 0.5}}'
  };
  for (const k of Object.keys(replies)) {
    const t = makeTransport({ judgeText: replies[k] }); const runner = newRunner(root, t);
    const out = await runner.run(runArgs('A1'));
    if (k === 'prose') { assert.strictEqual(out.scores.D1, null); assert.strictEqual(out.scores.D2, null); assert.strictEqual(out.judgePass, null); }
    if (k === 'partial') { assert.strictEqual(out.scores.D1, 0.4); assert.strictEqual(out.scores.D2, null); assert.strictEqual(out.judgePass, true); }
    if (k === 'zero') { assert.strictEqual(out.scores.D1, 0); assert.strictEqual(out.scores.D2, 0.5); }
  }
});

test('T7 a missing key stops --run before any call', async () => {
  const root = makeRoot();
  for (const env of [{}, { ANTHROPIC_API_KEY: '' }]) {
    const t = makeTransport();
    const r = await runMain(root, ['--run'], env, t);
    assert.strictEqual(r.code, 1);
    assert.ok(r.all.includes('ANTHROPIC_API_KEY') && /secrets store/.test(r.all), r.all);
    assert.strictEqual(t.calls.length, 0);
    assert.strictEqual(storeText(root), '');
  }
});

test('T8 no flag prints the estimate with no key, no call and nothing appended', async () => {
  const root = makeRoot(); const t = makeTransport();
  const r = await runMain(root, [], {}, t);
  assert.strictEqual(r.code, 0);
  assert.ok(/estimate/i.test(r.out) && /6 runs/.test(r.out) && /tokens/.test(r.out) && /\$\d/.test(r.out) && /2026-05-12/.test(r.out), r.out);
  assert.strictEqual(t.calls.length, 0);
  assert.strictEqual(storeText(root), '');
  assert.ok(!fs.existsSync(path.join(root, 'workspace')));
});

test('T9 the wired command gives different, correct results for different cases', async () => {
  const run = async (d1) => {
    const root = makeRoot(); const t = makeTransport({ d1 });
    const r = await runMain(root, ['--run'], { ANTHROPIC_API_KEY: KEY }, t);
    assert.strictEqual(r.code, 0, r.all);
    return { root, r, t };
  };
  const first = await run({ A1: 0.2, A2: 0.9 });
  const lines = storeLines(first.root);
  const runs = lines.filter((l) => l.kind === 'run'); const results = lines.filter((l) => l.kind === 'result');
  assert.strictEqual(runs.length, 6); assert.strictEqual(first.t.calls.length, 12);
  assert.ok(runs.filter((x) => x.caseId === 'A1').every((x) => x.scores.D1 === 0.2));
  assert.ok(runs.filter((x) => x.caseId === 'A2').every((x) => x.scores.D1 === 0.9));
  assert.strictEqual(results.length, 1);
  assert.strictEqual(results[0].check, 'rubric:alpha:D1');
  assert.strictEqual(results[0].mustFailRuns, 6); assert.strictEqual(results[0].detected, 3); assert.strictEqual(results[0].detectionRate, 0.5);
  assert.ok(near(results[0].costUsd, 6 * RUN_COST), 'result cost ' + results[0].costUsd);
  const total = /Total cost: \$([0-9.]+)/.exec(first.r.out);
  assert.ok(total && near(parseFloat(total[1]), 6 * RUN_COST), first.r.out);
  assert.ok(/Elapsed: \d+ ms/.test(first.r.out), first.r.out);
  // the answer follows the case, not a fixed reply
  const swapped = await run({ A1: 0.9, A2: 0.2 });
  const sruns = storeLines(swapped.root).filter((l) => l.kind === 'run');
  assert.ok(sruns.filter((x) => x.caseId === 'A1').every((x) => x.scores.D1 === 0.9));
  assert.ok(sruns.filter((x) => x.caseId === 'A2').every((x) => x.scores.D1 === 0.2));
  const refreshed = storeLines(first.root).filter((l) => l.kind === 'refresh')[0];
  assert.ok(near(refreshed.totalCostUsd, 6 * RUN_COST));
});

test('T10 a failing call stops with a redacted message and names the run', async () => {
  const root = makeRoot(); const t = makeTransport({ failOn: 3 });
  const r = await runMain(root, ['--run'], { ANTHROPIC_API_KEY: KEY }, t);
  assert.strictEqual(r.code, 1);
  assert.ok(!r.all.includes(KEY), 'the key is printed');
  assert.ok(r.all.includes('[redacted]'), r.all);
  assert.ok(/alpha/.test(r.all) && /A1/.test(r.all) && /trial 2/.test(r.all), r.all);
  assert.ok(/--resume refresh-\d{8}T\d{6}Z/.test(r.all), r.all);
  assert.ok(!storeText(root).includes(KEY));
  assert.strictEqual(storeLines(root).filter((l) => l.kind === 'run').length, 1);
});

test('T11 resume finishes the refresh without repeating the kept runs', async () => {
  const root = makeRoot();
  const first = await runMain(root, ['--run'], { ANTHROPIC_API_KEY: KEY }, makeTransport({ failOn: 3 }));
  const id = /refresh-\d{8}T\d{6}Z/.exec(first.all)[0];
  const t = makeTransport();
  const r = await runMain(root, ['--run', '--resume', id], { ANTHROPIC_API_KEY: KEY }, t);
  assert.strictEqual(r.code, 0, r.all);
  assert.strictEqual(t.calls.length, 10, 'only the five runs not yet made, two calls each');
  const lines = storeLines(root);
  const keys = lines.filter((l) => l.kind === 'run').map((l) => l.skill + l.caseId + l.trial);
  assert.strictEqual(keys.length, 6); assert.strictEqual(new Set(keys).size, 6);
  assert.strictEqual(lines.filter((l) => l.kind === 'result').length, 1);
  assert.strictEqual(lines.filter((l) => l.kind === 'refresh').length, 1);
});

test('T12 the key is nowhere after a whole refresh, and no module holds a key-shaped literal', async () => {
  const root = makeRoot(); const t = makeTransport();
  const r = await runMain(root, ['--run'], { ANTHROPIC_API_KEY: KEY }, t);
  assert.strictEqual(r.code, 0);
  assert.ok(!r.all.includes(KEY));
  walk(root, []).forEach((f) => assert.ok(!fs.readFileSync(f, 'utf8').includes(KEY), f + ' holds the key'));
  const bad = await runMain(makeRoot(), ['--run'], { ANTHROPIC_API_KEY: KEY }, makeTransport({ failOn: 1 }));
  assert.ok(!bad.all.includes(KEY));
  ['src/enforcement/eval-prompts.js', 'src/enforcement/eval-model-runner.js', 'scripts/refresh-evaluations.js'].forEach((f) => {
    assert.ok(!/sk-[A-Za-z0-9_-]{10}/.test(fs.readFileSync(path.join(REPO, f), 'utf8')), f + ' has a key-shaped literal');
  });
});

test('T13 the new modules are not in the web process', () => {
  const files = walk(path.join(REPO, 'src/web-ui'), []).filter((f) => f.endsWith('.js'));
  files.forEach((f) => {
    const text = fs.readFileSync(f, 'utf8');
    assert.ok(!/require\([^)]*(eval-prompts|eval-model-runner|eval-refresh(?!-config)|refresh-evaluations)[^)]*\)/.test(text), f + ' requires a refresh module');
  });
  ['src/enforcement/eval-prompts.js', 'src/enforcement/eval-model-runner.js', 'scripts/refresh-evaluations.js'].forEach((f) => {
    assert.ok(!/require\([^)]*web-ui[^)]*\)/.test(fs.readFileSync(path.join(REPO, f), 'utf8')), f + ' requires web-ui');
  });
  const git = spawnSync('git', ['diff', '--name-only', 'origin/master...HEAD', '--', 'src/web-ui/server.js'], { cwd: REPO, encoding: 'utf8' });
  const dirty = spawnSync('git', ['diff', '--name-only', 'HEAD', '--', 'src/web-ui/server.js'], { cwd: REPO, encoding: 'utf8' });
  if (git.error || git.status !== 0 || dirty.status !== 0) console.log('note: git not available or no origin/master, server.js diff check skipped');
  else assert.strictEqual((git.stdout + dirty.stdout).trim(), '', 'server.js is edited');
});

test('T15 the default transport throws', async () => {
  const mod = load('src/enforcement/eval-model-runner.js');
  const root = makeRoot();
  const runner = need(mod, 'createModelRunner')({ root, env: { ANTHROPIC_API_KEY: KEY } });
  await assert.rejects(() => Promise.resolve().then(() => runner.run(runArgs('A1'))), /Adapter not wired: evalTransport/);
});

test('T16 the real repository cases are each classified once, with a reason when not runnable', async () => {
  const t = makeTransport(); const runner = newRunner(REPO, t);
  const mapping = JSON.parse(fs.readFileSync(path.join(REPO, 'governance/eval-coverage.json'), 'utf8'));
  const seen = new Map();
  mapping.entries.filter((e) => e.status === 'covered' && /^rubric:/.test(e.check)).forEach((e) => {
    e.cases.forEach((c) => seen.set(e.check.split(':')[1] + '|' + c.file, { skill: e.check.split(':')[1], caseFile: c.file }));
  });
  let runnable = 0; let notRunnable = 0;
  for (const v of seen.values()) {
    const r = await runner.classify(v);
    if (r.runnable) {
      runnable += 1;
      assert.ok(prompts.extractOperatorInput(fs.readFileSync(path.join(REPO, v.caseFile), 'utf8')).length > 0, v.caseFile + ' has no operator input');
    } else { notRunnable += 1; assert.ok(typeof r.reason === 'string' && r.reason.length > 0, v.caseFile + ' has no reason'); }
  }
  assert.strictEqual(runnable + notRunnable, seen.size);
  console.log('note: ' + runnable + ' runnable and ' + notRunnable + ' not runnable of ' + seen.size + ' case files cited by covered rubric checks');
  assert.strictEqual(t.calls.length, 0);
});

test('R1 bad arguments exit 2 and a default run needs nothing wired', async () => {
  const root = makeRoot(); const t = makeTransport();
  for (const argv of [['--bogus'], ['--resume', 'refresh-20261222T100000Z'], ['--run', '--resume'], ['--run', '--resume', '../x']]) {
    const r = await runMain(root, argv, { ANTHROPIC_API_KEY: KEY }, t);
    assert.strictEqual(r.code, 2, argv.join(' ') + ' gave ' + r.code + ' ' + r.all);
  }
  assert.strictEqual(t.calls.length, 0); assert.strictEqual(storeText(root), '');
});

test('R2 the prompt helpers: first balanced JSON, placeholders, CRLF and dollar signs', () => {
  assert.strictEqual(need(prompts, 'extractFirstJson')('pre {"a": "}{", "b": {"c": 1}} post {x}'), '{"a": "}{", "b": {"c": 1}}');
  assert.strictEqual(need(prompts, 'extractFirstJson')('none'), null);
  assert.deepStrictEqual(need(prompts, 'findPlaceholders')('a {CASE_ID} b {OUTPUT} {CASE_ID} {STORY_CONTENT} {not_one} {\n"x": 1}').sort(), ['{CASE_ID}', '{OUTPUT}', '{STORY_CONTENT}']);
  const filled = need(prompts, 'fillJudgePrompt')('{CASE_ID}|{OUTPUT}|{INPUT}|{CASE_CONTEXT}', { caseId: 'X', output: 'cost $& and {INPUT}', input: 'in', caseContext: 'ctx' });
  assert.strictEqual(filled, 'X|cost $& and {INPUT}|in|ctx');
  assert.strictEqual(prompts.extractOperatorInput('## Operator input\r\n\r\n> one\r\n> two\r\n\r\n## Next\r\n'), 'one\ntwo');
});

test('R3 the real transport posts the request and redacts the key from its errors (a fake at the https layer, no connection)', async () => {
  const transport = need(runnerMod, 'httpsTransport');
  const original = https.request;
  let seen; let sent = '';
  const respond = (status, body) => {
    https.request = (options, cb) => {
      seen = options;
      const req = new EventEmitter();
      req.setTimeout = () => req; req.write = (b) => { sent += b; }; req.destroy = () => {};
      req.end = () => { const res = new EventEmitter(); res.statusCode = status; res.setEncoding = () => {}; cb(res); res.emit('data', body); res.emit('end'); };
      return req;
    };
  };
  try {
    const reqObj = { method: 'POST', url: 'https://api.anthropic.com/v1/messages', headers: { 'x-api-key': KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: { model: 'm', max_tokens: 5, messages: [{ role: 'user', content: 'hi' }] } };
    respond(200, JSON.stringify({ content: [{ type: 'text', text: 'ok' }], usage: { input_tokens: 1, output_tokens: 2 } }));
    const got = await transport(reqObj);
    assert.strictEqual(got.content[0].text, 'ok');
    assert.strictEqual(seen.hostname, 'api.anthropic.com'); assert.strictEqual(seen.path, '/v1/messages'); assert.strictEqual(seen.method, 'POST');
    assert.strictEqual(seen.headers['x-api-key'], KEY);
    assert.strictEqual(JSON.parse(sent).model, 'm');
    respond(500, 'server said ' + KEY);
    await assert.rejects(() => transport(reqObj), (e) => /API error 500/.test(e.message) && !e.message.includes(KEY));
  } finally { https.request = original; }
});

test('N2 the sweep still fills the judge prompt with the three lines the copied helpers match', () => {
  const sweep = fs.readFileSync(path.join(REPO, 'scripts/run-model-sweep.js'), 'utf8');
  ['.replace(\'{CASE_ID}\'', '.replace(\'{CASE_CONTEXT}\'', '.replace(\'{OUTPUT}\''].forEach((s) => assert.ok(sweep.includes(s), 'the sweep no longer has ' + s + ': the copied prompt helpers in src/enforcement/eval-prompts.js need a look'));
  ['function extractOperatorInput', 'function extractJudgeContext', 'function extractJudgePrompt', 'function extractJudgeRubric', 'function extractFirstJson'].forEach((s) => assert.ok(sweep.includes(s), 'the sweep lost ' + s));
});

// ---- reviewer additions (independent review of gac-s8b): each kills a mutation that survived the builder's tests ----
function fakeHttps(status, body) {
  const f = { options: null, sent: '', timeout: null, timeoutCb: null, destroyed: null };
  https.request = (options, cb) => {
    f.options = options;
    const req = new EventEmitter();
    req.setTimeout = (ms, fn) => { f.timeout = ms; f.timeoutCb = fn; return req; };
    req.write = (b) => { f.sent += b; };
    req.destroy = (e) => { f.destroyed = e || true; };
    req.end = () => { const res = new EventEmitter(); res.statusCode = status; res.setEncoding = () => {}; cb(res); res.emit('data', body); res.emit('end'); };
    return req;
  };
  return f;
}
const HTTPS_REQ = { method: 'POST', url: 'https://api.anthropic.com/v1/messages', headers: { 'x-api-key': KEY, 'content-type': 'application/json' }, body: { model: 'm', max_tokens: 5, messages: [{ role: 'user', content: 'hi' }] } };

test('V1 redaction covers every occurrence and every position of the key', () => {
  const redact = need(runnerMod, 'redact');
  assert.strictEqual(redact(KEY + ' a ' + KEY + ' b ' + KEY, KEY), '[redacted] a [redacted] b [redacted]');
  assert.strictEqual(redact('x' + KEY + 'y', KEY), 'x[redacted]y');
  assert.strictEqual(redact('nothing here', KEY), 'nothing here');
  assert.strictEqual(redact('no key set', ''), 'no key set');
  assert.strictEqual(redact('no key set', undefined), 'no key set');
});

test('V2 a failing run is redacted by the runner itself, carries no cause and no key-bearing property, and is not retried', async () => {
  const root = makeRoot();
  const t = { calls: [], fn: async (req) => { t.calls.push(req); const e = new Error('first ' + KEY + ' then ' + KEY); e.cause = new Error('nested ' + KEY); e.headers = req.headers; throw e; } };
  const runner = newRunner(root, t);
  let caught = null;
  try { await runner.run(runArgs('A1')); } catch (e) { caught = e; }
  assert.ok(caught, 'the run should fail');
  assert.ok(!caught.message.includes(KEY) && caught.message.includes('[redacted]'), caught.message);
  assert.ok(/^run failed \(skill alpha, case A1, trial 1\)/.test(caught.message), caught.message);
  assert.strictEqual(caught.cause, undefined, 'a cause would carry the original error');
  assert.deepStrictEqual(Object.getOwnPropertyNames(caught).sort(), ['message', 'stack']);
  assert.ok(!require('util').inspect(caught, { depth: 6 }).includes(KEY), 'the key shows when the error is printed whole');
  assert.ok(!JSON.stringify(caught, Object.getOwnPropertyNames(caught)).includes(KEY));
  assert.strictEqual(t.calls.length, 1, 'a failed call is never repeated');
});

test('V3 the runner stops before any call when it has no key, even if run is called directly', async () => {
  const root = makeRoot(); const t = makeTransport();
  need(runnerMod, 'setTransport')(t.fn);
  const runner = need(runnerMod, 'createModelRunner')({ root, env: {} });
  assert.throws(() => runner.preflight(), /ANTHROPIC_API_KEY is not set: put the model key in that environment variable from your secrets store/);
  await assert.rejects(() => runner.run(runArgs('A1')), /ANTHROPIC_API_KEY is not set/);
  assert.strictEqual(t.calls.length, 0);
  assert.ok(!/process\.env/.test(fs.readFileSync(path.join(REPO, 'src/enforcement/eval-model-runner.js'), 'utf8')), 'the runner must take the key only from the environment object it is handed');
});

test('V4 the request goes to the one fixed address, and the content blocks of a reply are joined', async () => {
  const root = makeRoot();
  const t = makeTransport();
  const base = t.fn;
  t.fn = async (req) => { const r = await base(req); if (t.calls.length === 1) r.content = [{ type: 'text', text: 'part one ' }, { type: 'text', text: 'part two' }]; return r; };
  const runner = newRunner(root, t);
  const out = await runner.run(runArgs('A1'));
  assert.strictEqual(t.calls[0].url, 'https://api.anthropic.com/v1/messages');
  assert.strictEqual(t.calls[1].url, 'https://api.anthropic.com/v1/messages');
  assert.strictEqual(out.output, 'part one part two');
});

test('V5 the real transport: a timeout is set and destroys the request, bad statuses and bad JSON are errors, errors are redacted', async () => {
  const transport = need(runnerMod, 'httpsTransport');
  const original = https.request;
  try {
    let f = fakeHttps(200, JSON.stringify({ content: [], usage: {} }));
    await transport(HTTPS_REQ);
    assert.ok(Number.isInteger(f.timeout) && f.timeout >= 1000 && f.timeout <= 900000, 'timeout ' + f.timeout);
    assert.strictEqual(typeof f.timeoutCb, 'function');
    f.timeoutCb();
    assert.ok(f.destroyed, 'the timeout callback must destroy the request');
    assert.strictEqual(f.options.hostname, 'api.anthropic.com');
    assert.ok(!('rejectUnauthorized' in f.options) && !('agent' in f.options), 'TLS defaults only');
    assert.strictEqual(f.options.headers['content-length'], Buffer.byteLength(f.sent));
    for (const code of [201, 204, 301, 302, 400, 401, 429, 500, 529]) {
      fakeHttps(code, '{"content":[],"usage":{}}');
      await assert.rejects(() => transport(HTTPS_REQ), /API error/, 'status ' + code + ' must be an error');
    }
    fakeHttps(200, 'this is not json ' + KEY);
    await assert.rejects(() => transport(HTTPS_REQ), (e) => /not JSON/.test(e.message) && !e.message.includes(KEY));
    fakeHttps(200, '');
    await assert.rejects(() => transport(HTTPS_REQ), /not JSON/);
    fakeHttps(500, KEY + ' and ' + KEY);
    await assert.rejects(() => transport(HTTPS_REQ), (e) => !e.message.includes(KEY) && (e.message.match(/\[redacted\]/g) || []).length === 2);
    // a connection error is redacted too
    https.request = (options, cb) => { const req = new EventEmitter(); req.setTimeout = () => req; req.write = () => {}; req.destroy = () => {}; req.end = () => { req.emit('error', new Error('socket hang up ' + KEY)); }; return req; };
    await assert.rejects(() => transport(HTTPS_REQ), (e) => /socket hang up/.test(e.message) && !e.message.includes(KEY) && e.cause === undefined);
  } finally { https.request = original; }
  assert.strictEqual(https.request, refuse);
});

test('V6 a judge pass that is not true or false is null, and a case or skill outside the repository is refused', async () => {
  const root = makeRoot();
  const t = makeTransport({ judgeText: () => '{"scores": {"d1_thing": 0.5}, "pass": "yes"}' });
  const runner = newRunner(root, t);
  assert.strictEqual((await runner.run(runArgs('A1'))).judgePass, null);
  // a readable case file just outside the root is not runnable, and a skill name that climbs out is refused with no call
  const outside = root + '-outside';
  write(outside, 'c.md', opCase('Q', 'outside input'));
  const rel = '../' + path.basename(outside) + '/c.md';
  const c = await runner.classify({ skill: 'alpha', caseFile: rel });
  assert.strictEqual(c.runnable, false); assert.ok(c.reason.length > 0);
  const t2 = makeTransport(); const r2 = newRunner(root, t2);
  await assert.rejects(() => r2.run(runArgs('A1', { caseFile: rel })), /cannot be read/);
  write(root, 'SKILL.md', 'ROOT SKILL'); write(root, 'EVAL.md', evalMd(ALPHA_PROMPT));
  await assert.rejects(() => r2.run(runArgs('A1', { skill: '..' })), /not a safe name/);
  assert.strictEqual(t2.calls.length, 0);
});

test('V7 resume uses the refresh id it is given, and an error from outside the runner is redacted by the command', async () => {
  const root = makeRoot();
  const first = await runMain(root, ['--run'], { ANTHROPIC_API_KEY: KEY }, makeTransport({ failOn: 3 }), { now: () => new Date('2031-01-01T00:00:00Z') });
  const id = /refresh-\d{8}T\d{6}Z/.exec(first.all)[0];
  assert.strictEqual(id, 'refresh-20310101T000000Z');
  const r = await runMain(root, ['--run', '--resume', id], { ANTHROPIC_API_KEY: KEY }, makeTransport(), { now: () => new Date('2032-02-02T00:00:00Z') });
  assert.strictEqual(r.code, 0, r.all);
  const refreshed = storeLines(root).filter((l) => l.kind === 'refresh');
  assert.strictEqual(refreshed.length, 1);
  assert.strictEqual(refreshed[0].refreshId, id, 'the resumed refresh keeps its own id');
  // an engine error that names the key (a skill called like the key has no configured model) is redacted by the command
  const bad = makeRoot();
  const ids = ['rubric:alpha:D1', 'rubric:' + KEY + ':D1'];
  write(bad, 'governance/check-list.json', JSON.stringify({ schemaVersion: 1, entries: ids.map((x) => ({ id: x, kind: 'model-judged' })) }));
  const cov = JSON.parse(fs.readFileSync(path.join(bad, 'governance/eval-coverage.json'), 'utf8'));
  cov.entries = [entry(ids[0], 'covered', [mc('alpha', 'A1', 'must-fail')]), entry(ids[1], 'covered', [mc(KEY, 'K1', 'must-fail')])];
  write(bad, 'governance/eval-coverage.json', JSON.stringify(cov));
  const t = makeTransport();
  const e = await runMain(bad, ['--run'], { ANTHROPIC_API_KEY: KEY }, t);
  assert.strictEqual(e.code, 1);
  assert.ok(!e.all.includes(KEY), e.all);
  assert.ok(e.all.includes('[redacted]'), e.all);
  assert.strictEqual(t.calls.length, 0);
});

test('S1 the real transport caps the response size: an oversize body fails, is bounded and redacted, stops reading; a body under the cap works', async () => {
  const transport = need(runnerMod, 'httpsTransport');
  const cap = runnerMod.MAX_RESPONSE_BYTES;
  assert.ok(Number.isInteger(cap) && cap > 0 && cap <= 8 * 1024 * 1024, 'a named cap of a few megabytes');
  const original = https.request;
  const chunk = 256 * 1024; let emitted = 0; let destroyed = 0;
  const fake = (bodyFn) => {
    https.request = (options, cb) => {
      const req = new EventEmitter();
      req.setTimeout = () => req; req.write = () => {}; req.destroy = () => { destroyed += 1; };
      req.end = () => { const res = new EventEmitter(); res.statusCode = 200; res.setEncoding = () => {}; res.destroy = () => { destroyed += 1; }; cb(res); bodyFn(res, () => destroyed > 0); };
      return req;
    };
  };
  const reqObj = { method: 'POST', url: 'https://api.anthropic.com/v1/messages', headers: { 'x-api-key': KEY }, body: {} };
  try {
    fake((res, stopped) => { for (let i = 0; i < 400 && !stopped(); i += 1) { emitted += 1; res.emit('data', (i === 0 ? KEY : '') + 'x'.repeat(chunk)); } res.emit('end'); });
    await assert.rejects(() => transport(reqObj), (e) => /too large/.test(e.message) && !e.message.includes(KEY) && e.message.length < 300);
    assert.ok(destroyed >= 1, 'the request was destroyed');
    assert.ok(emitted * chunk <= cap + 2 * chunk, 'reading stopped soon after the cap: ' + emitted + ' chunks');
    destroyed = 0;
    const small = JSON.stringify({ content: [{ type: 'text', text: 'y'.repeat(chunk) }], usage: { input_tokens: 1, output_tokens: 1 } });
    fake((res) => { res.emit('data', small.slice(0, 1000)); res.emit('data', small.slice(1000)); res.emit('end'); });
    const got = await transport(reqObj);
    assert.strictEqual(got.content[0].text.length, chunk);
    assert.strictEqual(destroyed, 0);
  } finally { https.request = original; }
});

test('T14 zero requests, and N1 the file finishes well inside the runner limit', () => {
  assert.strictEqual(networkAttempts, 0, 'a network call was attempted');
  assert.strictEqual(https.request, refuse);
  // Story target: under 10 seconds alone; this assertion only catches a hang (the runner kills a file at 120 s).
  assert.ok(Date.now() - STARTED < 60000, 'took ' + (Date.now() - STARTED) + ' ms');
});

(async () => {
  let failed = 0;
  for (const t of tests) {
    try { await t.fn(); console.log('PASS ' + t.name); } catch (err) { failed += 1; console.log('FAIL ' + t.name + ' :: ' + String(err.message).split('\n')[0]); }
  }
  console.log('\n' + (tests.length - failed) + ' passed, ' + failed + ' failed of ' + tests.length + ' in ' + (Date.now() - STARTED) + ' ms');
  process.exit(failed ? 1 : 0);
})();
