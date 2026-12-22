#!/usr/bin/env node
'use strict';

// gac-s8a: validates governance/eval-results.jsonl and that earlier committed lines were never changed, removed or reordered.
// Usage: node scripts/check-eval-results.js [--root <dir>] [--base <git ref>|none]   (default base: origin/master)
// Also validates governance/judge-labels.jsonl (gac-s9b, src/enforcement/judge-labels.js). All rules live in src/enforcement/eval-store.js and judge-labels.js (ADR-013). Reads files and one git object only; no network, no credentials.

const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const store = require('../src/enforcement/eval-store');
const judgeLabels = require('../src/enforcement/judge-labels');

const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i === -1 ? fallback : process.argv[i + 1]; };
const root = path.resolve(arg('--root', path.join(__dirname, '..')));
const base = arg('--base', 'origin/master');
const errors = [];

let text = '';
try { text = fs.readFileSync(path.join(root, store.STORE_PATH), 'utf8'); } catch (err) { errors.push(store.STORE_PATH + ' unreadable: ' + err.message); }

const parsed = store.parseStore(text);
parsed.problems.forEach((p) => errors.push('line ' + p.line + ' ' + p.message));
if (parsed.partialTail) console.log('[check-eval-results] note: the last line has no line feed and is not valid JSON (a write that stopped part way); it is ignored when reading');
if (/\r/.test(text)) errors.push('the store must use LF line endings');

if (base !== 'none') {
  let baseText = null;
  try {
    baseText = execFileSync('git', ['show', base + ':' + store.STORE_PATH], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch (_) {
    console.log('[check-eval-results] note: ' + store.STORE_PATH + ' is not on ' + base + ' (or the ref cannot be read), so there is no earlier version to compare');
  }
  if (baseText !== null) {
    const r = store.isAppendOnly(baseText, text);
    if (!r.ok) errors.push(r.message + ' compared with ' + base);
  }
}

// gac-s9b: the labels file is checked the same way (an absent file is accepted: nothing labelled yet)
let labelsText = null;
try { labelsText = fs.readFileSync(path.join(root, judgeLabels.LABELS_PATH), 'utf8'); } catch (_) { /* none yet */ }
if (labelsText !== null) {
  let labelsBase = null;
  if (base !== 'none') {
    try {
      labelsBase = execFileSync('git', ['show', base + ':' + judgeLabels.LABELS_PATH], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    } catch (_) {
      console.log('[check-eval-results] note: ' + judgeLabels.LABELS_PATH + ' is not on ' + base + ' (or the ref cannot be read), so there is no earlier version to compare');
    }
  }
  judgeLabels.checkLabelsFile(labelsText, labelsBase).forEach((m) => errors.push(judgeLabels.LABELS_PATH + ': ' + m));
}

console.log('[check-eval-results] ' + parsed.entries.length + ' valid line(s)');
errors.forEach((m) => console.error('[check-eval-results] ' + m));
if (errors.length) {
  console.error('[check-eval-results] FAILED: ' + errors.length + ' problem(s)');
  process.exit(1);
}
console.log('[check-eval-results] OK');
