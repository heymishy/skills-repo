'use strict';

// gac-s10c1b: the command line's reader for an organisation's rule file. It reads <repoRoot>/governance/tenant-rules.json (the
// working copy file of the checkout that holds the command), hands the bytes to the shared interpreter (gac-s10a1) with the
// platform floors (gac-s10a2) and says plainly what it judged. ADR-013: rules are interpreted only in the shared governance
// package; this module makes no network call and never prints the file's text, only its hash and a reason.
//
// Only the threshold gates read the file: definition-complete and the definition of ready gate (named dor-signed-off in
// gate-advance and definition-of-ready in `skills validate`). Every other gate is handed an inert object and never reads it.
//
// Streams: every line here is prepended to the validator's returned `stderr` string. Nothing is written with
// process.stderr.write, so stdout stays machine readable and tests assert on the return value.

const fs = require('fs');
const path = require('path');
const { interpretTenantRules } = require('./tenant-rules');
const { loadPlatformFloors } = require('./platform-floors');

const RULE_FILE = 'governance/tenant-rules.json';
const THRESHOLD_GATES = ['definition-complete', 'dor-signed-off', 'definition-of-ready'];
// The same code the validator uses for a refusal it cannot attribute to a single check (cli-outer-loop EXIT.SYSTEM).
const REFUSED_EXIT_CODE = 8;

const ADVISORY = 'Advisory: the command line judges your working copy file; the web judges the default branch file.';
const NO_FILE = 'No rule file in this working copy; the platform values apply. The web judges the default branch file.';
const judgedLine = (hash) => 'Organisation rules judged: working copy ' + RULE_FILE + ' hash ' + hash + '.';
const unreadableMessage = (cls) => 'Rule file ' + RULE_FILE + ' could not be read: ' + cls + '.';
const malformedMessage = (reason) => 'Rule file ' + RULE_FILE + ' is malformed and was not applied: ' + reason + '.';

// { state: 'none' } | { state: 'unreadable', cls } | { state: 'bytes', bytes }. The one read of the rule path.
function readRuleBytes(repoRoot) {
  const file = path.join(repoRoot, 'governance', 'tenant-rules.json');
  try {
    return { state: 'bytes', bytes: fs.readFileSync(file) };
  } catch (err) {
    if (err && err.code === 'ENOENT') return { state: 'none' };
    if (err && err.code === 'EISDIR') return { state: 'unreadable', cls: 'not-a-file' };
    try {
      if (fs.statSync(file).isDirectory()) return { state: 'unreadable', cls: 'not-a-file' };
    } catch (_) { /* fall through */ }
    return { state: 'unreadable', cls: 'read-failed' };
  }
}

// gac-s10c3b: the one place the bytes of a rule file are judged, whether they came from the working copy or from a base branch.
// Returns { state: 'malformed', reason, hash } | { state: 'valid', settings, hash, rejections } where rejections is the
// interpreter's own array (each { setting, given, floor, reason }, empty when none).
function judgeRuleBytes(bytes) {
  const platform = loadPlatformFloors();
  const interpreted = interpretTenantRules(bytes, platform.floors, platform.platformModes);
  if (interpreted.state === 'malformed' || !interpreted.settings) {
    const notice = (interpreted.notices || [])[0];
    return { state: 'malformed', reason: notice && notice.text ? notice.text : 'it could not be understood', hash: interpreted.hash };
  }
  return { state: 'valid', settings: interpreted.settings, hash: interpreted.hash, rejections: Array.isArray(interpreted.rejections) ? interpreted.rejections : [] };
}

// The working copy file's state: { state: 'none' } | { state: 'unreadable', cls } | { state: 'malformed', reason, hash } |
// { state: 'valid', settings, hash }.
function loadWorkingCopyRules(repoRoot) {
  const read = readRuleBytes(repoRoot);
  if (read.state !== 'bytes') return read;
  const judged = judgeRuleBytes(read.bytes);
  if (judged.state !== 'valid') return judged;
  return { state: 'valid', settings: judged.settings, hash: judged.hash };
}

// What the command line judges for this gate. Returns:
//   settings: the fifth parameter of validate (undefined when the platform values apply or the gate is not a threshold gate)
//   refusal:  a { exitCode, stdout, stderr } result when the file cannot be read or understood (fail closed), else null
//   decorate: prepends this gate's informational lines to a result's stderr string (identity for non-threshold gates)
function thresholdRules(gateName, repoRoot) {
  if (THRESHOLD_GATES.indexOf(gateName) === -1) {
    return { settings: undefined, refusal: null, decorate: (result) => result };
  }
  const decorateWith = (lines) => (result) => {
    const own = result && typeof result.stderr === 'string' && result.stderr ? [result.stderr] : [];
    return Object.assign({}, result, { stderr: lines.concat(own).join('\n') });
  };
  const refuse = (message) => ({
    settings: undefined,
    refusal: { exitCode: REFUSED_EXIT_CODE, stdout: '', stderr: [ADVISORY, message].join('\n') },
    decorate: (result) => result,
  });
  const rules = loadWorkingCopyRules(repoRoot);
  // gac-s17a: what the command judged, for the record of the gate's checks.
  if (rules.state === 'none') return { settings: undefined, refusal: null, ruleFile: { source: 'working-copy', hash: 'none' }, decorate: decorateWith([NO_FILE, ADVISORY]) };
  if (rules.state === 'unreadable') return refuse(unreadableMessage(rules.cls));
  if (rules.state === 'malformed') return refuse(malformedMessage(rules.reason));
  return { settings: rules.settings, refusal: null, ruleFile: { source: 'working-copy', hash: rules.hash }, decorate: decorateWith([judgedLine(rules.hash), ADVISORY]) };
}

// gac-s18e: the entries an organisation has added, as the shared interpreter (gac-s18a) returns them. Empty for a missing,
// unreadable, malformed or version 1 file; the command line never refuses because of them. New functions only: the functions
// above return exactly what they returned before.
function judgeAddedCheckBytes(bytes) {
  try {
    const platform = loadPlatformFloors();
    const interpreted = interpretTenantRules(bytes, platform.floors, platform.platformModes);
    if (interpreted.state === 'malformed' || !interpreted.settings) return [];
    return Array.isArray(interpreted.addedChecks) ? interpreted.addedChecks : [];
  } catch (_) {
    return [];
  }
}

function loadWorkingCopyAddedChecks(repoRoot) {
  const read = readRuleBytes(repoRoot);
  return read.state === 'bytes' ? judgeAddedCheckBytes(read.bytes) : [];
}

module.exports = { loadWorkingCopyAddedChecks, judgeAddedCheckBytes, loadWorkingCopyRules, judgeRuleBytes, thresholdRules, THRESHOLD_GATES, RULE_FILE, ADVISORY, NO_FILE, judgedLine, unreadableMessage, malformedMessage };
