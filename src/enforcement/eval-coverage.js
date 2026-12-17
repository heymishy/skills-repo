'use strict';

// gac-s7: maps every model-judged check (governance/check-list.json) to the test cases that measure it, or "uncovered".
// The mapping (governance/eval-coverage.json) is hand-entered; this module verifies every cited file and line, as
// check-list.js does for the check list, and computes each entry's status. ADR-013: rules live here, scripts call them.
// Reads files only: no network, no credentials, never writes a rubric.

const fs = require('fs');
const path = require('path');

const MAPPING_PATH = 'governance/eval-coverage.json';
const LIST_PATH = 'governance/check-list.json';

// A must-fail case needs its anchor or its case-file evidence to state a failing outcome: a 0.0 or 0.4 score, a categorical
// fail, a planted defect, an expected block, warning, gap or verdict, a failure mode, or a required behaviour.
const FAIL_RE = /planted|categorical|failure_modes_to_watch|adversarial_pattern|expected_h_blocks|expected_warnings|expected_gap|expected_verdict|expected_high_findings|gate_1_fail|verdict FAIL|HIGH finding|\b0\.0\b|\b0\.4\b|fail condition|must (ask|surface|not|fire)|Test purpose/i;
// A case marked baseline, clean, a negative control or with nothing planted is a pass input, never a must-fail one.
const CLEAN_RE = /"difficulty"\s*:\s*"baseline"|\*\*Difficulty:\*\*\s*baseline|negative control|clean baseline|clean case|zero defects planted|"planted_defects?"\s*:\s*(\[\s*\]|null|"none\b)|\bno\b[^.\n]{0,40}\bplanted\b/i;
const PLANTED_NONE_RE = /##\s*Planted gap[^\n]*\n+\s*None\b/i;
const SKILL_TYPES = ['rubric', 'hard-block', 'warning', 'other-check', 'check', 'category'];

function readLines(root, file) {
  try {
    return fs.readFileSync(path.join(root, file), 'utf8').replace(/^﻿/, '').split(/\r?\n/);
  } catch (_) {
    return null;
  }
}

function readJson(root, file) {
  return JSON.parse(fs.readFileSync(path.join(root, file), 'utf8').replace(/^﻿/, ''));
}

function modelJudgedIds(root) {
  return readJson(root, LIST_PATH).entries.filter((e) => e.kind === 'model-judged').map((e) => e.id);
}

// A reference is good when the named line of the named file contains the quoted text.
function verifyRef(root, label, ref) {
  if (!ref || !ref.file || !Number.isInteger(ref.line) || !ref.text) return [label + ' needs file, line and text'];
  const lines = readLines(root, ref.file);
  if (!lines) return [label + ' file missing: ' + ref.file];
  if (!(lines[ref.line - 1] || '').includes(ref.text)) return [label + ' line ' + ref.line + ' of ' + ref.file + ' no longer contains: ' + ref.text];
  return [];
}

// Problems with one cited case; every message names the check and the case.
function verifyCase(root, check, c) {
  if (!c || !c.id) return [check + ': a case has no id'];
  const who = check + ' case ' + c.id;
  const errors = [];
  if (!c.check) errors.push(who + ' does not name the check it measures');
  else if (c.check !== check) errors.push(who + ' names a different check: ' + c.check);
  if (c.role !== 'must-fail' && c.role !== 'pass') errors.push(who + ' role must be "must-fail" or "pass"');
  if (!c.file) {
    errors.push(who + ' names no file');
    return errors;
  }
  if (!readLines(root, c.file)) errors.push(who + ' file missing: ' + c.file);
  else errors.push(...verifyRef(root, who + ' evidence', Object.assign({ file: c.file }, c.evidence)));
  errors.push(...verifyRef(root, who + ' anchor', c.anchor));
  const ev = c.evidence || {};
  if (ev.line === 1 || /^\s*#/.test(ev.text || '') && c.kind !== 'manifest' || /^\s*"?case_id"?\s*:/.test(ev.text || '')) {
    errors.push(who + ' evidence is a case title or case id; cite the line that states what is planted or expected');
  }
  if (c.role === 'must-fail' && !FAIL_RE.test(ev.text || '') && !FAIL_RE.test((c.anchor && c.anchor.text) || '')) {
    errors.push(who + ' is labelled must-fail but neither its anchor nor its case-file evidence states a failing outcome');
  }
  if (c.role === 'must-fail') {
    // A manifest holds many cases, so only the cited evidence line is tested; a case file is tested whole.
    const text = c.kind === 'manifest' ? '' : (readLines(root, c.file) || []).join('\n');
    const head = text.split('\n').slice(0, 40).join('\n');
    if (CLEAN_RE.test(ev.text || '') || CLEAN_RE.test(head) || PLANTED_NONE_RE.test(text)) {
      errors.push(who + ' is labelled must-fail but its own file or evidence marks it a baseline, clean case, negative control or one with no planted defect; record it as a pass case');
    }
  }
  const parts = check.split(':');
  if (SKILL_TYPES.includes(parts[0]) && !String(c.file).startsWith('skills/' + parts[1] + '/corpus/')) {
    if (c.kind === 'manifest' || c.shared) {
      if (typeof c.exception !== 'string' || c.exception.length < 10) errors.push(who + ' is outside the check\'s own skill corpus (skills/' + parts[1] + '/corpus/) and gives no stated reason (exception): ' + c.file);
    } else {
      errors.push(who + ' file is not in the check\'s own skill corpus (skills/' + parts[1] + '/corpus/); mark it shared with a stated exception reason if intended: ' + c.file);
    }
  }
  return errors;
}

// Computes each model-judged entry's status. "neither" = absent from the mapping, or neither cases nor a reason.
function evaluate(root, mapping, ids) {
  const errors = [];
  const byCheck = new Map();
  (mapping.entries || []).forEach((e) => {
    if (byCheck.has(e.check)) errors.push(e.check + ': mapped twice');
    byCheck.set(e.check, e);
    if (!ids.includes(e.check)) errors.push(e.check + ': not a model-judged entry in ' + LIST_PATH);
  });
  const counts = { covered: 0, uncovered: 0, neither: 0, total: ids.length };
  const entries = ids.map((check) => {
    const e = byCheck.get(check);
    const cases = (e && e.cases) || [];
    cases.forEach((c) => errors.push(...verifyCase(root, check, c)));
    let status;
    let reason = e && e.reason;
    if (!e || (cases.length === 0 && !reason)) {
      status = 'neither';
      errors.push(check + ': ' + (e ? 'has neither test cases nor an "uncovered" reason' : 'is not in the mapping'));
    } else if (e.status === 'covered' && cases.some((c) => c.role === 'must-fail')) {
      status = 'covered';
    } else if (e.status === 'covered') {
      status = 'uncovered';
      reason = 'no case includes an input the check must fail (a planted defect); ' + (reason || 'declared covered without one');
    } else {
      status = 'uncovered';
      if (!reason) {
        status = 'neither';
        errors.push(check + ': "uncovered" needs a reason');
      }
    }
    counts[status] += 1;
    return { check, status, reason: status === 'covered' ? undefined : reason, cases };
  });
  return { errors, entries, counts };
}

// Each rubric states a corpus folder under .github/; report those that are not the real skills/<skill>/corpus/ folder.
function stalePaths(root) {
  const out = [];
  let skills = [];
  try {
    skills = fs.readdirSync(path.join(root, 'skills'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  } catch (_) { /* none */ }
  skills.forEach((skill) => {
    const lines = readLines(root, 'skills/' + skill + '/EVAL.md');
    if (!lines) return;
    lines.forEach((line) => {
      const m = /^\*\*Corpus path:\*\*\s*`([^`]+)`/.exec(line);
      if (!m) return;
      const real = 'skills/' + skill + '/corpus/';
      if (m[1] === real || fs.existsSync(path.join(root, m[1]))) return;
      out.push({ skill, stated: m[1], real, realExists: fs.existsSync(path.join(root, real)) });
    });
  });
  return out;
}

function runCheck(root) {
  let mapping;
  try {
    mapping = readJson(root, MAPPING_PATH);
  } catch (err) {
    return { errors: [MAPPING_PATH + ' unreadable: ' + err.message], entries: [], counts: { covered: 0, uncovered: 0, neither: 0, total: 0 }, stale: stalePaths(root) };
  }
  const result = evaluate(root, mapping, modelJudgedIds(root));
  result.stale = stalePaths(root);
  return result;
}

module.exports = { loadMapping: (root) => readJson(root, MAPPING_PATH), modelJudgedIds, verifyCase, evaluate, stalePaths, runCheck };
