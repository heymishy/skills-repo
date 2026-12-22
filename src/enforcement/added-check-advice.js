'use strict';

// gac-s18e: advisory lines for the checks an organisation has added, for the command line and the continuous integration report.
// ADR-013: the checks are judged only by evaluateAddedChecks (gac-s18b) and the entries come from the shared interpreter
// (gac-s18a, through working-copy-rules.js). Nothing here reimplements a check type, parses a rule file or changes a result: the
// lines only advise. Pure apart from reading the one artefact file: no network, nothing from a file is run, and every value that
// came from a file is shown with control characters as \uXXXX escapes on a line of at most 300 characters.

const fs = require('fs');
const path = require('path');
const addedChecks = require('./added-checks');
const workingCopyRules = require('./working-copy-rules');

const MAX_LINE = 300;
const DEFAULT_PREFIX = 'ADVISORY ';
const FAULT_BODY = 'org-check: the advisory lines could not be produced';
const BLOCKS_ON_WEB = ' (blocks on the web only)';
const NOT_JUDGED = 'Not judged: ';

// The web's own stage for each gate (STAGE_GATES in src/web-ui/modules/gate-check-results.js), with dor-signed-off as the
// alias of the definition of ready. A test keeps the two equal. A gate not listed has no stage and prints no line.
const GATE_STAGE = Object.freeze({
  'discovery-approved': 'discovery',
  'benefit-metric-active': 'benefit-metric',
  'definition-complete': 'definition',
  'test-plan-complete': 'test-plan',
  'definition-of-ready': 'definition-of-ready',
  'dor-signed-off': 'definition-of-ready',
});

function stageForGate(gateName) {
  return typeof gateName === 'string' && Object.prototype.hasOwnProperty.call(GATE_STAGE, gateName) ? GATE_STAGE[gateName] : null;
}

// Control characters and line separators become escapes (as the CI report's own oneLine does), so a value is one line.
function escapeText(text) {
  return String(text).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, (c) => '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4));
}

function fixedLine(prefix, suffix) {
  return prefix + FAULT_BODY + suffix;
}

// One line: fixed words, the escaped variable text cut so the whole line is at most 300 characters, and the tail kept whole.
function buildLine(prefix, id, label, variable, tail, suffix) {
  const head = prefix + escapeText(id) + ': ' + label;
  const end = tail + suffix;
  const room = Math.max(0, MAX_LINE - head.length - end.length);
  return head + escapeText(variable).slice(0, room) + end;
}

/**
 * The advisory lines for one stage. Calls the judge once, with every entry, and never throws: any fault gives one fixed line.
 * @param {{entries: object[], stage: string, artefactText?: string, artefactProblem?: string, prefix?: string, suffix?: string}} args
 *   artefactProblem, when given, is the reason the artefact could not be read; each entry is then reported as not judged.
 * @returns {string[]} the lines, in the file's order (empty when no entry names the stage)
 */
function adviceLines(args) {
  const prefix = args && typeof args.prefix === 'string' ? args.prefix : DEFAULT_PREFIX;
  const suffix = args && typeof args.suffix === 'string' ? args.suffix : '';
  try {
    const entries = Array.isArray(args.entries) ? args.entries : [];
    const mine = entries.filter((entry) => entry && entry.stage === args.stage);
    if (mine.length === 0) return [];
    if (typeof args.artefactProblem === 'string') {
      return mine.map((entry) => buildLine(prefix, addedChecks.buildOrgCheckId(entry.name), 'not judged: ', args.artefactProblem, '', suffix));
    }
    let text = args.artefactText;
    if (typeof text === 'string' && text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    const results = addedChecks.evaluateAddedChecks(text, args.stage, entries);
    return results.map((result) => {
      if (result.result === 'pass') return buildLine(prefix, result.id, 'pass', '', '', suffix);
      if (result.result === 'fail') {
        return buildLine(prefix, result.id, 'fail: ', result.detail === null || result.detail === undefined ? '' : result.detail,
          result.mode === 'block' ? BLOCKS_ON_WEB : '', suffix);
      }
      let reason = typeof result.detail === 'string' && result.detail !== '' ? result.detail : 'the check could not be judged';
      if (reason.indexOf(NOT_JUDGED) === 0) reason = reason.slice(NOT_JUDGED.length);
      return buildLine(prefix, result.id, 'not judged: ', reason, '', suffix);
    });
  } catch (_) {
    return [fixedLine(prefix, suffix)];
  }
}

// The artefact resolved as `validate` does: relative to the repository root, refused outside it. Null when outside.
function resolveWithinRoot(relOrAbsPath, repoRoot) {
  const resolved = path.isAbsolute(relOrAbsPath) ? path.resolve(relOrAbsPath) : path.resolve(repoRoot, relOrAbsPath);
  const rootWithSep = repoRoot.endsWith(path.sep) ? repoRoot : repoRoot + path.sep;
  return resolved.startsWith(rootWithSep) ? resolved : null;
}

/**
 * The lines the command line prints for a gate and an artefact, from the working copy rule file. Reads nothing when the gate has
 * no stage or no entry names the stage. Never throws; the caller never lets the lines change an exit code.
 * @returns {string[]}
 */
function adviceForCommand(args) {
  try {
    const stage = stageForGate(args && args.gateName);
    if (!stage || typeof args.artefactPath !== 'string' || args.artefactPath === '') return [];
    const entries = workingCopyRules.loadWorkingCopyAddedChecks(args.repoRoot);
    if (!entries.some((entry) => entry && entry.stage === stage)) return [];
    const abs = resolveWithinRoot(args.artefactPath, args.repoRoot);
    if (abs === null) return adviceLines({ entries, stage, artefactProblem: 'the path is outside the repository' });
    let artefactText;
    try {
      artefactText = fs.readFileSync(abs, 'utf8');
    } catch (_) {
      return adviceLines({ entries, stage, artefactProblem: 'the artefact could not be read' });
    }
    return adviceLines({ entries, stage, artefactText });
  } catch (_) {
    return [fixedLine(DEFAULT_PREFIX, '')];
  }
}

module.exports = { stageForGate, adviceLines, adviceForCommand, GATE_STAGE, FAULT_BODY };
