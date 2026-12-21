'use strict';

// gac-s8a: read-only side of the evaluation results store (governance/eval-results.jsonl).
// Parses and validates the lines, computes the two fingerprints, picks the latest result of a check, and holds the one
// rule for whether a result is current. It never writes, never opens a network connection and never reads a key, so the
// web process may require it (gac-s9a). The engine that appends is src/enforcement/eval-refresh.js (ADR-013).

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const STORE_PATH = 'governance/eval-results.jsonl';

const REQUIRED = {
  run: ['refreshId', 'skill', 'caseId', 'caseFile', 'model', 'judgeModel', 'trial', 'date', 'outputFile', 'outputHash', 'scores', 'judgePass', 'usage', 'inputTokens', 'outputTokens', 'costUsd'],
  result: ['refreshId', 'check', 'skill', 'key', 'model', 'judgeModel', 'date', 'passMark', 'casesMapped', 'casesRun', 'runs', 'mustFailRuns', 'detected', 'detectionRate', 'passRuns', 'falseAlarms', 'falseAlarmRate', 'notScored', 'inputTokens', 'outputTokens', 'costUsd', 'casesHash', 'ruleHash'],
  refresh: ['refreshId', 'startedAt', 'finishedAt', 'elapsedMs', 'totalCostUsd', 'notRun']
};

const toLf = (s) => String(s).replace(/\r\n/g, '\n');

// Problems with one parsed line (an object); an empty list means the line is valid.
function validateLine(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return ['is not a JSON object'];
  const required = REQUIRED[obj.kind];
  if (!required) return ['has an unknown kind: ' + JSON.stringify(obj.kind)];
  return required.filter((f) => !(f in obj) || obj[f] === undefined).map((f) => obj.kind + ' is missing ' + f);
}

// Parses the store text. entries holds the valid lines (with the line number as _line); problems names each bad line.
// A last line with no line feed that is not valid JSON is a write that stopped part way: it is ignored (partialTail).
function parseStore(text) {
  const out = { entries: [], problems: [], partialTail: false };
  const raw = toLf(text || '');
  if (raw === '') return out;
  const endsWithLf = raw.endsWith('\n');
  const lines = raw.split('\n');
  if (endsWithLf) lines.pop();
  lines.forEach((line, i) => {
    const n = i + 1;
    if (line.trim() === '') { out.problems.push({ line: n, message: 'is blank' }); return; }
    let obj;
    try {
      obj = JSON.parse(line);
    } catch (_) {
      if (i === lines.length - 1 && !endsWithLf) out.partialTail = true;
      else out.problems.push({ line: n, message: 'is not valid JSON' });
      return;
    }
    const bad = validateLine(obj);
    if (bad.length) bad.forEach((m) => out.problems.push({ line: n, message: m }));
    else out.entries.push(Object.assign({ _line: n }, obj));
  });
  return out;
}

function readStore(root) {
  let text = '';
  try { text = fs.readFileSync(path.join(root, STORE_PATH), 'utf8'); } catch (_) { /* no store yet */ }
  return parseStore(text);
}

// The latest result line of each check (later lines are later results).
function latestResultPerCheck(entries) {
  const map = new Map();
  (entries || []).forEach((e) => { if (e.kind === 'result') map.set(e.check, e); });
  return map;
}

function fileContent(root, rel) {
  return toLf(fs.readFileSync(path.join(root, rel), 'utf8').replace(/^﻿/, ''));
}

// SHA-256 of the files sorted by path, each as its path, a newline, then its content with CRLF turned into LF.
function casesHash(root, files) {
  const h = crypto.createHash('sha256');
  Array.from(new Set(files)).sort().forEach((f) => { h.update(f + '\n' + fileContent(root, f)); });
  return h.digest('hex');
}

// The same for the skill's own rubric file.
function ruleHash(root, skill) {
  const rel = 'skills/' + skill + '/EVAL.md';
  const h = crypto.createHash('sha256');
  try { h.update(rel + '\n' + fileContent(root, rel)); } catch (_) { h.update(rel + '\nmissing'); }
  return h.digest('hex');
}

// The one rule: a result is current when both fingerprints still match the files now on disk.
function isResultCurrent(result, current) {
  return !!result && !!current && result.casesHash === current.casesHash && result.ruleHash === current.ruleHash;
}

// An earlier line may never be edited, removed or reordered; lines may only be added at the end. Line endings are ignored.
function isAppendOnly(oldText, newText) {
  const split = (t) => { const l = toLf(t).split('\n'); if (l[l.length - 1] === '') l.pop(); return l; };
  const a = split(oldText);
  const b = split(newText);
  for (let i = 0; i < a.length; i += 1) {
    if (b[i] !== a[i]) return { ok: false, line: i + 1, message: 'line ' + (i + 1) + ' was ' + (i < b.length ? 'changed' : 'removed') + ' (the store is append-only)' };
  }
  return { ok: true };
}

module.exports = { STORE_PATH, REQUIRED, validateLine, parseStore, readStore, latestResultPerCheck, casesHash, ruleHash, isResultCurrent, isAppendOnly };
