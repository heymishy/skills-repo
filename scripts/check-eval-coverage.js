#!/usr/bin/env node
'use strict';

// gac-s7: fails when governance/eval-coverage.json cites a file or line that is gone, or leaves a model-judged check unaccounted for.
// Usage: node scripts/check-eval-coverage.js [--root <dir>]
// All rules live in src/enforcement/eval-coverage.js (ADR-013). Reads files only; no network, no credentials.

const path = require('path');
const { runCheck } = require('../src/enforcement/eval-coverage');

const i = process.argv.indexOf('--root');
const root = path.resolve(i === -1 ? path.join(__dirname, '..') : process.argv[i + 1]);
const result = runCheck(root);
const c = result.counts;

result.stale.forEach((s) => console.log('[check-eval-coverage] stale corpus path in ' + s.skill + ' rubric: states ' + s.stated + ', real folder is ' + s.real + (s.realExists ? '' : ' (also missing)')));
result.entries.filter((e) => e.status === 'uncovered').forEach((e) => console.log('[check-eval-coverage] uncovered ' + e.check + ': ' + e.reason));
console.log('[check-eval-coverage] covered ' + c.covered + ', uncovered ' + c.uncovered + ', neither ' + c.neither + ' (of ' + c.total + ' model-judged checks)');
result.errors.forEach((message) => console.error('[check-eval-coverage] ' + message));
if (result.errors.length || c.neither > 0) {
  console.error('[check-eval-coverage] FAILED: ' + result.errors.length + ' problem(s)');
  process.exit(1);
}
console.log('[check-eval-coverage] OK');
