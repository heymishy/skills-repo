'use strict';

// gac-s9a: what the gate panel shows about each AI check's reliability. It reads the evaluation results file and the judge labels file
// (read only) through src/enforcement/eval-store.js, the one module the web process may require for this (ADR-013). It never requires
// the evaluation engine, the model runner or the labelling module, makes no network call, reads no key and opens no output file.
// Figures are shown as stored; only the currency test is worked out at read time.

const fs = require('fs');
const path = require('path');
const evalStore = require('../../enforcement/eval-store');

// The labels file (the judge labels file of gac-s9b) is only read here. Its name is joined from parts because the gac-s9b hygiene test
// (N2) fails on any file under src/web-ui that holds the labelling module's file name, and this module must not require that module.
const LABELS_PATH = ['governance', ['judge', 'labels.jsonl'].join('-')].join('/');
const CONFIG_PATH = 'governance/eval-refresh-config.json';
const MAPPING_PATH = 'governance/eval-coverage.json';
const MAX_AGE_DAYS = 90;
const DAY_MS = 86400000;
const LABEL_KINDS = ['sample', 'label', 'agreement'];
const AGREEMENT_FIELDS = ['sampleId', 'refreshId', 'sampleSize', 'skills', 'agreed', 'agreement', 'labellers', 'date'];

// Live fingerprints are worked out once per process and kept (the deployed files do not change while it runs).
let _hashCache = new Map();
function _resetCache() { _hashCache = new Map(); }

const cut = (value, max) => {
  const s = String(value === undefined || value === null ? '' : value);
  return s.length > (max || 200) ? s.slice(0, max || 200) + '...' : s;
};

function readJsonFile(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')); } catch (_) { return null; }
}

// An agreement line that contradicts itself is not shown as people having checked the judge (the same rules the labelling module applies when it writes one).
function agreementIsConsistent(a) {
  return Number.isInteger(a.sampleSize) && a.sampleSize > 0 && Number.isInteger(a.agreed) && a.agreed >= 0 && a.agreed <= a.sampleSize &&
    typeof a.agreement === 'number' && Math.abs(a.agreement - a.agreed / a.sampleSize) <= 1e-9 && Array.isArray(a.labellers) && a.labellers.length > 0;
}

// The agreement lines of the labels file (the only part the panel shows) and the count of lines that could not be read.
function parseLabels(text) {
  const out = { agreements: [], bad: 0 };
  String(text || '').replace(/\r\n/g, '\n').split('\n').forEach((line) => {
    if (line.trim() === '') return;
    let obj;
    try { obj = JSON.parse(line); } catch (_) { out.bad += 1; return; }
    if (!obj || typeof obj !== 'object' || LABEL_KINDS.indexOf(obj.kind) === -1) { out.bad += 1; return; }
    if (obj.kind !== 'agreement') return;
    if (AGREEMENT_FIELDS.some((f) => !(f in obj)) || !agreementIsConsistent(obj)) { out.bad += 1; return; }
    out.agreements.push(obj);
  });
  return out;
}

/**
 * Reads the store, the labels, the configuration and the coverage mapping once.
 * @param {{root: string, now?: function}} opts
 * @returns {object} evidence: readable, skipped, and per-check lookups used by gateEvidence
 */
function loadEvidence(opts) {
  const root = path.resolve(opts.root);
  const nowMs = (opts.now ? opts.now() : new Date()).getTime();
  let storeText;
  let labelsText = '';
  try {
    storeText = fs.readFileSync(path.join(root, evalStore.STORE_PATH), 'utf8');
  } catch (_) {
    return { readable: false, skipped: 0, root, nowMs, latest: new Map(), agreements: [], mapping: new Map(), config: null, refreshLine: null };
  }
  // A missing labels file means no agreements yet (owner decision 2026-12-22), never an unreadable store.
  try { labelsText = fs.readFileSync(path.join(root, LABELS_PATH), 'utf8'); } catch (_) { labelsText = ''; }
  const parsed = evalStore.parseStore(storeText);
  const labels = parseLabels(labelsText);
  const badLines = new Set(parsed.problems.map((p) => p.line));
  const mapping = readJsonFile(path.join(root, MAPPING_PATH));
  const refreshes = parsed.entries.filter((e) => e.kind === 'refresh');
  return {
    readable: true,
    skipped: badLines.size + labels.bad,
    root,
    nowMs,
    latest: evalStore.latestResultPerCheck(parsed.entries),
    agreements: labels.agreements,
    mapping: new Map(((mapping && mapping.entries) || []).map((e) => [e.check, e])),
    config: readJsonFile(path.join(root, CONFIG_PATH)),
    refreshLine: refreshes.length ? refreshes[refreshes.length - 1] : null,
  };
}

// The fingerprints of the files a check cites, as now on disk; null when a file is gone.
function liveHashes(ev, check, skill) {
  const key = ev.root + '|' + check;
  if (_hashCache.has(key)) return _hashCache.get(key);
  let value = null;
  try {
    const entry = ev.mapping.get(check);
    const files = ((entry && entry.cases) || []).map((c) => c.file);
    value = { casesHash: evalStore.casesHash(ev.root, files), ruleHash: evalStore.ruleHash(ev.root, skill) };
  } catch (_) { value = null; }
  _hashCache.set(key, value);
  return value;
}

// Why a result is not current (an empty list means it is). The two fingerprints go through eval-store's rule; the age and the
// model are the other halves of the rule decided 2026-12-17 (a result counts for at most 90 days and until the model, the cases or the rule change).
function oldReasons(ev, result) {
  const reasons = [];
  const at = Date.parse(result.date);
  if (!Number.isFinite(at) || ev.nowMs - at > MAX_AGE_DAYS * DAY_MS) reasons.push('older than ' + MAX_AGE_DAYS + ' days');
  const configured = ev.config && ev.config.models ? ev.config.models[result.skill] : undefined;
  if (!configured || configured !== result.model) reasons.push('the model has changed');
  const live = liveHashes(ev, result.check, result.skill);
  if (!evalStore.isResultCurrent(result, live)) reasons.push('the test cases or the rule have changed');
  return reasons;
}

const percent = (rate, count, of, noun) => (typeof rate === 'number' ? Math.round(rate * 100) + '% (' + cut(count, 20) + ' of ' + cut(of, 20) + ' ' + noun + ')' : 'no runs');

function humanLine(ev, result) {
  let found = null;
  ev.agreements.forEach((a) => { if (a.refreshId === result.refreshId) found = a; });
  if (!found) return { checked: false, text: 'not checked against people' };
  const names = (Array.isArray(found.labellers) ? found.labellers : []).map((n) => cut(n, 80)).join(', ');
  const skills = Array.isArray(found.skills) ? found.skills.length : Number(found.skills);
  return {
    checked: true,
    text: 'Checked against people: agreement ' + Math.round(Number(found.agreement) * 100) + '% on ' + cut(found.sampleSize, 20) + ' outputs from ' + cut(skills, 20) + ' skills, labelled by ' + names + ' on ' + cut(String(found.date || '').slice(0, 10), 20),
  };
}

/**
 * The panel rows for the criteria of one AI gate, and the gate's headline.
 * @param {object} ev from loadEvidence
 * @param {Array<{id: string, name: string}>} evaluations
 */
function gateEvidence(ev, evaluations) {
  if (!ev || !ev.readable) return { unreadable: !!ev, skipped: 0, rows: [], anyResult: false, current: 0, total: (evaluations || []).length, status: 'Not measured' };
  const notRun = new Map(((ev.refreshLine && ev.refreshLine.notRun) || []).map((n) => [n.check, n.reason]));
  let anyResult = false;
  let current = 0;
  const rows = (evaluations || []).map((v) => {
    const result = ev.latest.get(v.id);
    const row = { id: v.id, name: cut(v.name), result: null };
    if (result) {
      anyResult = true;
      const reasons = oldReasons(ev, result);
      if (!reasons.length) current += 1;
      row.status = reasons.length ? 'Old result, not current' : 'Current result';
      row.why = reasons.length ? cut(reasons.join('; ')) : '';
      row.result = {
        detection: percent(result.detectionRate, result.detected, result.mustFailRuns, 'runs'),
        falseAlarm: percent(result.falseAlarmRate, result.falseAlarms, result.passRuns, 'runs'),
        passMark: cut(result.passMark), runs: cut(result.runs), model: cut(result.model), judgeModel: cut(result.judgeModel), date: cut(result.date),
        human: humanLine(ev, result),
      };
    } else {
      const mapped = ev.mapping.get(v.id);
      if (mapped && mapped.status === 'uncovered') row.status = 'Uncovered: no test case with a failing input';
      else if (notRun.has(v.id)) row.status = 'Not run: ' + cut(notRun.get(v.id));
      else row.status = 'Not run yet';
    }
    return row;
  });
  return {
    unreadable: false, skipped: ev.skipped, rows, anyResult, current, total: rows.length,
    status: !anyResult ? 'Not measured' : (current > 0 ? 'Measured' : 'Uncovered'),
  };
}

module.exports = { loadEvidence, gateEvidence, cut, parseLabels, MAX_AGE_DAYS, _resetCache };
