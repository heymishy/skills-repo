#!/usr/bin/env node
'use strict';

// gac-s1: fails when governance/check-list.json and the repository's files disagree.
// Usage: node scripts/check-gate-list.js [--root <dir>]
// All rules live in src/enforcement/check-list.js (ADR-013).

const path = require('path');
const { runCheck } = require('../src/enforcement/check-list');

const i = process.argv.indexOf('--root');
const root = path.resolve(i === -1 ? path.join(__dirname, '..') : process.argv[i + 1]);
const result = runCheck(root);

const audit = result.coverage;
if (audit && !audit.complete) {
  console.log('[check-gate-list] not yet audited (' + audit.unaudited.length + ' of ' + audit.skills + ' skills): ' + audit.unaudited.join(', '));
  console.log('[check-gate-list] the list is NOT complete: checks written only in the prose of those skills may be missing');
}
result.errors.forEach((message) => console.error('[check-gate-list] ' + message));
if (result.errors.length) {
  console.error('[check-gate-list] FAILED: ' + result.errors.length + ' problem(s)');
  process.exit(1);
}
console.log('[check-gate-list] OK: ' + result.entries.length + ' entries match the sources');
