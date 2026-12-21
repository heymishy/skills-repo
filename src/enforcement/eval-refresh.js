'use strict';

// gac-s8a: the evaluation refresh engine. It decides what is run, keeps every run and every result in the append-only
// store (governance/eval-results.jsonl), works out the cost from the price table, and estimates a refresh before spending.
// It never calls a model, opens a network connection, reads the environment or sees a key: the model is reached only
// through one injectable adapter, the evaluation runner (CLAUDE.md D37). The default stub THROWS; the production wiring
// belongs to gac-s8b. Rules live in src/enforcement/ (ADR-013). Nothing under src/web-ui/ may require this module.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const store = require('./eval-store');
const { loadMapping, modelJudgedIds } = require('./eval-coverage');

const CONFIG_PATH = 'governance/eval-refresh-config.json';
const NOT_WIRED = 'Adapter not wired: evalRunner. Call setEvalRunner() with a real implementation before use.';
const notWired = () => { throw new Error(NOT_WIRED); };
const stubRunner = { preflight: notWired, classify: notWired, run: notWired };
let _runner = stubRunner;

function setEvalRunner(runner) { _runner = runner || stubRunner; }

const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const REFRESH_ID = /^refresh-\d{8}T\d{6}Z$/;
function safeName(value, label) {
  if (typeof value !== 'string' || !SAFE_NAME.test(value)) throw new Error(label + ' is not a safe name');
  return value;
}
function safeRefreshId(id) {
  if (typeof id !== 'string' || !REFRESH_ID.test(id)) throw new Error('refresh id is not a safe name (expected refresh-YYYYMMDDTHHMMSSZ)');
  return id;
}

function loadConfig(root) {
  let cfg;
  try { cfg = JSON.parse(fs.readFileSync(path.join(root, CONFIG_PATH), 'utf8').replace(/^﻿/, '')); } catch (err) { throw new Error(CONFIG_PATH + ' unreadable: ' + err.message); }
  if (typeof cfg.passMark !== 'number' || !Number.isInteger(cfg.trials) || cfg.trials < 1 || !cfg.judgeModel || !cfg.models || !cfg.prices) throw new Error(CONFIG_PATH + ' needs passMark, trials, judgeModel, models and prices');
  return cfg;
}

// Stops a refresh before any run when a model it would use has no price.
function checkPrices(cfg) {
  const models = Array.from(new Set(Object.values(cfg.models).concat([cfg.judgeModel])));
  models.forEach((m) => {
    const p = cfg.prices[m];
    if (!p || typeof p.inputPerM !== 'number' || typeof p.outputPerM !== 'number') throw new Error('No price for model ' + m + ' in ' + CONFIG_PATH + '; add it before any refresh');
  });
}

const costOf = (cfg, model, input, output) => {
  const p = cfg.prices[model];
  if (!p) throw new Error('No price for model ' + model + ' in ' + CONFIG_PATH);
  return (input * p.inputPerM + output * p.outputPerM) / 1e6;
};

// Which checks a refresh would run, and which it names as not run, with the reason. Calls only runner.classify.
async function buildPlan(opts) {
  const root = path.resolve(opts.root);
  const cfg = loadConfig(root);
  const mapping = new Map(loadMapping(root).entries.map((e) => [e.check, e]));
  const classified = new Map();
  const classify = async (skill, caseFile) => {
    const k = skill + '|' + caseFile;
    if (!classified.has(k)) classified.set(k, await _runner.classify({ skill, caseFile }));
    return classified.get(k);
  };
  const planned = [];
  const notRun = [];
  for (const id of modelJudgedIds(root)) {
    const e = mapping.get(id);
    const cases = (e && e.cases) || [];
    if (!e || e.status !== 'covered' || !cases.some((c) => c.role === 'must-fail')) {
      notRun.push({ check: id, reason: 'uncovered: ' + ((e && e.reason) || (e ? 'no case plants a failing input' : 'not in the mapping')) });
      continue;
    }
    if (!id.startsWith('rubric:')) {
      notRun.push({ check: id, reason: 'not a judge dimension: the judge gives no score for it, so it is never given a result' });
      continue;
    }
    const parts = id.split(':');
    const skill = safeName(parts[1], 'skill name');
    const key = parts.slice(2).join(':');
    const model = cfg.models[skill];
    if (!model) throw new Error('No model configured for skill ' + skill + ' in ' + CONFIG_PATH);
    const runnable = [];
    const reasons = [];
    for (const c of cases) {
      safeName(c.id, 'case id');
      const r = await classify(skill, c.file);
      if (r && r.runnable) runnable.push({ caseId: c.id, caseFile: c.file, role: c.role });
      else if (c.role === 'must-fail') reasons.push((r && r.reason) || 'cannot be run');
    }
    if (!runnable.some((c) => c.role === 'must-fail')) {
      notRun.push({ check: id, reason: 'no must-fail case can be run: ' + Array.from(new Set(reasons)).join('; ') });
      continue;
    }
    planned.push({ check: id, skill, key, model, casesMapped: cases.length, cases: runnable, files: cases.map((c) => c.file) });
  }
  const skills = {};
  planned.forEach((p) => {
    const s = skills[p.skill] || (skills[p.skill] = { skill: p.skill, model: p.model, cases: new Map(), checks: [] });
    s.checks.push(p);
    p.cases.forEach((c) => { if (!s.cases.has(c.caseFile)) s.cases.set(c.caseFile, { caseId: c.caseId, caseFile: c.caseFile }); });
  });
  return { config: cfg, planned, notRun, skills, skillNames: Object.keys(skills).sort() };
}

const readLen = (root, rel) => fs.readFileSync(path.join(root, rel), 'utf8').length;

// What a refresh would cost, without any run, runner call other than classify, key or write.
async function estimateRefresh(opts) {
  const root = path.resolve(opts.root);
  const plan = await buildPlan({ root });
  const cfg = plan.config;
  checkPrices(cfg);
  let runs = 0; let inputTokens = 0; let outputTokens = 0; let costUsd = 0;
  plan.skillNames.forEach((name) => {
    const s = plan.skills[name];
    const fixed = readLen(root, 'skills/' + name + '/SKILL.md') + readLen(root, 'skills/' + name + '/EVAL.md');
    s.cases.forEach((c) => {
      const perCall = Math.ceil((fixed + readLen(root, c.caseFile)) / 4);
      const n = cfg.trials;
      runs += n;
      inputTokens += n * 2 * perCall;
      outputTokens += n * (cfg.assumedOutputTokens + cfg.assumedJudgeOutputTokens);
      costUsd += n * (costOf(cfg, s.model, perCall, cfg.assumedOutputTokens) + costOf(cfg, cfg.judgeModel, perCall, cfg.assumedJudgeOutputTokens));
    });
  });
  const verified = Array.from(new Set(Object.values(cfg.models).concat([cfg.judgeModel]).map((m) => cfg.prices[m].verified))).sort().join(', ');
  const text = 'ESTIMATE (nothing was run or spent): ' + runs + ' runs (' + cfg.trials + ' trials each), about ' + inputTokens + ' input tokens and ' + outputTokens + ' output tokens, about $' + costUsd.toFixed(4) + ' at the configured prices (verified ' + verified + '). ' + plan.planned.length + ' checks would be run; ' + plan.notRun.length + ' are not run.';
  return { estimate: true, runs, inputTokens, outputTokens, costUsd, pricesVerified: verified, planned: plan.planned.length, notRun: plan.notRun, text };
}

function appendLines(root, objs) {
  const file = path.join(root, store.STORE_PATH);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let prefix = '';
  try {
    const text = fs.readFileSync(file, 'utf8');
    if (text.length > 0 && !text.endsWith('\n')) prefix = '\n';
  } catch (_) { /* a new file */ }
  fs.appendFileSync(file, prefix + objs.map((o) => JSON.stringify(o) + '\n').join(''));
}

function saveOutput(root, refreshId, skill, caseId, trial, output) {
  const rel = 'workspace/experiments/eval-refresh-' + refreshId + '/' + skill + '/' + caseId + '-trial' + trial + '.md';
  const rootAbs = path.resolve(root);
  const abs = path.resolve(rootAbs, rel);
  if (!abs.startsWith(rootAbs + path.sep)) throw new Error('output path is outside the repository');
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, output);
  return { rel, hash: crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex') };
}

const round = (n, places) => Math.round(n * Math.pow(10, places)) / Math.pow(10, places);

function resultFor(root, cfg, id, model, date, planned, skillRuns, sharing) {
  const files = new Map(planned.cases.map((c) => [c.caseFile, c.role]));
  let runs = 0; let mustFailRuns = 0; let detected = 0; let passRuns = 0; let falseAlarms = 0; let notScored = 0;
  let inputTokens = 0; let outputTokens = 0; let costUsd = 0;
  skillRuns.forEach((r) => {
    if (!files.has(r.caseFile)) return;
    const share = 1 / sharing.get(r.caseFile);
    runs += 1; inputTokens += r.inputTokens * share; outputTokens += r.outputTokens * share; costUsd += r.costUsd * share;
    const score = r.scores ? r.scores[planned.key] : undefined;
    if (typeof score !== 'number') { notScored += 1; return; }
    if (files.get(r.caseFile) === 'must-fail') { mustFailRuns += 1; if (score < cfg.passMark) detected += 1; } else { passRuns += 1; if (score < cfg.passMark) falseAlarms += 1; }
  });
  return {
    kind: 'result', refreshId: id, check: planned.check, skill: planned.skill, key: planned.key, model, judgeModel: cfg.judgeModel, date,
    passMark: cfg.passMark, casesMapped: planned.casesMapped, casesRun: planned.cases.length, runs, mustFailRuns, detected,
    detectionRate: mustFailRuns ? detected / mustFailRuns : null, passRuns, falseAlarms, falseAlarmRate: passRuns ? falseAlarms / passRuns : null,
    notScored, inputTokens: round(inputTokens, 3), outputTokens: round(outputTokens, 3), costUsd,
    casesHash: store.casesHash(root, planned.files), ruleHash: store.ruleHash(root, planned.skill)
  };
}

function summaryText(id, refresh, resultCount) {
  const lines = [
    'Refresh ' + id,
    'Total cost: $' + refresh.totalCostUsd.toFixed(6),
    'Elapsed: ' + refresh.elapsedMs + ' ms (' + (refresh.elapsedMs / 1000).toFixed(1) + ' s)',
    'Checks with a result: ' + resultCount,
    'Checks not run: ' + refresh.notRun.length
  ];
  refresh.notRun.forEach((n) => lines.push('  ' + n.check + ': ' + n.reason));
  return lines.join('\n');
}

// Runs a refresh (or resumes the one with the same id). Throws on the first failure; the runs kept so far stay on record.
async function refresh(opts) {
  const root = path.resolve(opts.root);
  const now = opts.now || (() => new Date());
  const started = now();
  const id = safeRefreshId(opts.refreshId === undefined ? 'refresh-' + started.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z') : opts.refreshId);
  await _runner.preflight();
  const cfg = loadConfig(root);
  checkPrices(cfg);
  const plan = await buildPlan({ root });
  const existing = store.readStore(root).entries.filter((e) => e.refreshId === id);
  const kept = new Map();
  existing.filter((e) => e.kind === 'run').forEach((e) => kept.set(e.skill + '|' + e.caseId + '|' + e.trial, e));
  const haveResult = new Set(existing.filter((e) => e.kind === 'result').map((e) => e.check));
  let runsMade = 0;

  for (const name of plan.skillNames) {
    const s = plan.skills[name];
    for (const c of s.cases.values()) {
      for (let trial = 1; trial <= cfg.trials; trial += 1) {
        const key = name + '|' + c.caseId + '|' + trial;
        if (kept.has(key)) continue;
        const out = await _runner.run({ skill: name, caseId: c.caseId, caseFile: c.caseFile, model: s.model, judgeModel: cfg.judgeModel, trial });
        runsMade += 1;
        const usage = Array.isArray(out.usage) ? out.usage : [];
        let input = 0; let output = 0; let cost = 0;
        usage.forEach((u) => { input += u.inputTokens; output += u.outputTokens; cost += costOf(cfg, u.model, u.inputTokens, u.outputTokens); });
        const saved = saveOutput(root, id, name, c.caseId, trial, String(out.output));
        const line = {
          kind: 'run', refreshId: id, skill: name, caseId: c.caseId, caseFile: c.caseFile, model: s.model, judgeModel: cfg.judgeModel, trial,
          date: now().toISOString(), outputFile: saved.rel, outputHash: saved.hash, scores: out.scores === undefined ? null : out.scores,
          judgePass: out.judgePass === undefined ? null : out.judgePass, usage, inputTokens: input, outputTokens: output, costUsd: cost
        };
        appendLines(root, [line]);
        kept.set(key, line);
      }
    }
    // all runnable runs of this skill are on record: add its results
    const skillRuns = Array.from(kept.values()).filter((r) => r.skill === name);
    const sharing = new Map();
    s.cases.forEach((c) => sharing.set(c.caseFile, s.checks.filter((p) => p.cases.some((x) => x.caseFile === c.caseFile)).length));
    const results = s.checks.filter((p) => !haveResult.has(p.check)).map((p) => resultFor(root, cfg, id, s.model, now().toISOString(), p, skillRuns, sharing));
    if (results.length) { appendLines(root, results); results.forEach((r) => haveResult.add(r.check)); }
  }

  const prior = existing.find((e) => e.kind === 'refresh');
  let line = prior;
  if (!prior) {
    const finished = now();
    const total = Array.from(kept.values()).reduce((a, r) => a + r.costUsd, 0);
    line = { kind: 'refresh', refreshId: id, startedAt: started.toISOString(), finishedAt: finished.toISOString(), elapsedMs: finished.getTime() - started.getTime(), totalCostUsd: total, notRun: plan.notRun };
    appendLines(root, [line]);
  }
  return { refreshId: id, summary: summaryText(id, line, haveResult.size), totalCostUsd: line.totalCostUsd, elapsedMs: line.elapsedMs, resultCount: haveResult.size, notRun: line.notRun, runsMade };
}

module.exports = { setEvalRunner, buildPlan, estimateRefresh, refresh, NOT_WIRED };
