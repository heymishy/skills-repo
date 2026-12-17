#!/usr/bin/env node
'use strict';

// gac-s7: fails when governance/eval-coverage.json cites a file or line that is gone, or leaves a model-judged check unaccounted for.
// Usage: node scripts/check-eval-coverage.js [--root <dir>]
// All rules live in src/enforcement/eval-coverage.js (ADR-013). Reads files only; no network, no credentials.

const path = require('path');
const fs = require('fs');
const { runCheck } = require('../src/enforcement/eval-coverage');
const { coverage } = require('../src/enforcement/check-list');

const i = process.argv.indexOf('--root');
const root = path.resolve(i === -1 ? path.join(__dirname, '..') : process.argv[i + 1]);
const result = runCheck(root);
const c = result.counts;

result.stale.forEach((s) => console.log('[check-eval-coverage] stale corpus path in ' + s.skill + ' rubric: states ' + s.stated + ', real folder is ' + s.real + (s.realExists ? '' : ' (also missing)')));
result.entries.filter((e) => e.status === 'uncovered').forEach((e) => console.log('[check-eval-coverage] uncovered ' + e.check + ': ' + e.reason));
console.log('[check-eval-coverage] "covered" means a case with an input the check must fail is on record in the corpus. It does not mean the check has been run against a model or has a current evaluation (not run against a model: that is gac-s8).');
try {
  const audit = coverage(root, JSON.parse(fs.readFileSync(path.join(root, 'governance/check-list.json'), 'utf8')));
  if (!audit.complete) console.log('[check-eval-coverage] the check list is NOT complete (' + audit.unaudited.length + ' of ' + audit.skills + ' skills not yet audited), so checks outside it are not counted here');
} catch (_) { /* the list's own check reports a malformed list */ }
console.log('[check-eval-coverage] covered ' + c.covered + ', uncovered ' + c.uncovered + ', neither ' + c.neither + ' (of ' + c.total + ' model-judged checks)');
console.log('[check-eval-coverage] covered = a corpus case with a failing-outcome input is on record, not that a model has been run or that it is current or passing');
result.errors.forEach((message) => console.error('[check-eval-coverage] ' + message));
if (result.errors.length || c.neither > 0) {
  console.error('[check-eval-coverage] FAILED: ' + result.errors.length + ' problem(s)');
  process.exit(1);
}
console.log('[check-eval-coverage] OK');
