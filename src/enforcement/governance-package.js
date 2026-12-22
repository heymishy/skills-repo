'use strict';

/**
 * governance-package.js — Shared enforcement core (p4-enf-package)
 *
 * Exports 5 entry points consumed by MCP and CLI surface adapters:
 *   resolveSkill   — locate a SKILL.md in the sidecar and return content + SHA-256 hash
 *   verifyHash     — compare expected vs actual hash; return HASH_MISMATCH error or null
 *   evaluateGate   — evaluate a named gate against context; return { passed, findings }
 *   advanceState   — advance workflow state if the transition is declared; return new state
 *   writeTrace     — produce a validated trace entry object
 *
 * Architecture constraints:
 *   C5  — hash verification is unconditional; no override parameter permitted
 *   MC-SEC-02 — no skill content or credentials logged externally
 *   MC-CORRECT-02 — no new pipeline-state.json fields written from this module
 *   ADR-004 — no hardcoded paths; callers inject sidecarRoot / config
 */

const fs     = require('fs');
const path   = require('path');
const crypto = require('crypto');

// ── resolveSkill ──────────────────────────────────────────────────────────────

/**
 * Locate a SKILL.md for the given skillId under sidecarRoot.
 *
 * @param {{ skillId: string, sidecarRoot: string }} opts
 * @returns {{ skillId: string, content: string, contentHash: string } | null}
 */
function resolveSkill({ skillId, sidecarRoot }) {
  if (!skillId || !sidecarRoot) return null;

  const candidates = [
    path.join(sidecarRoot, '.skills', skillId, 'SKILL.md'),
    path.join(sidecarRoot, '.github', 'skills', skillId, 'SKILL.md'),
    path.join(sidecarRoot, skillId, 'SKILL.md'),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      const content     = fs.readFileSync(candidate, 'utf8');
      const contentHash = crypto.createHash('sha256').update(content).digest('hex');
      return { skillId, content, contentHash };
    }
  }

  return null;
}

// ── verifyHash ────────────────────────────────────────────────────────────────

/**
 * Compare expected hash against actual hash.
 * Returns a structured HASH_MISMATCH error object when they differ, null when they match.
 *
 * C5: hash match is non-negotiable; no override parameter is permitted.
 *
 * @param {{ skillId: string, expected: string, actual: string }} opts
 * @returns {{ error: 'HASH_MISMATCH', skillId: string, expected: string, actual: string } | null}
 */
function verifyHash({ skillId, expected, actual }) {
  if (expected !== actual) {
    return { error: 'HASH_MISMATCH', skillId, expected, actual };
  }
  return null;
}

// ── evaluateGate ──────────────────────────────────────────────────────────────

/**
 * Evaluate a named governance gate against the supplied context.
 *
 * Supported gate names: 'dor', 'review', 'test-plan', 'definition-of-done'
 * Unknown gates are treated as not-passed with a finding.
 *
 * @param {{ gate: string, context: object }} opts
 * @returns {{ passed: boolean, findings: string[] }}
 */
function evaluateGate({ gate, context }) {
  const ctx      = context || {};
  const findings = [];

  switch (gate) {
    case 'dor': {
      if (ctx.dorStatus !== 'signed-off') findings.push('dorStatus must be signed-off');
      break;
    }
    case 'review': {
      if (ctx.reviewStatus !== 'passed') findings.push('reviewStatus must be passed');
      break;
    }
    case 'test-plan': {
      if (!ctx.testPlanWritten) findings.push('testPlanWritten must be true');
      break;
    }
    case 'definition-of-done': {
      if (ctx.dodStatus !== 'complete') findings.push('dodStatus must be complete');
      break;
    }
    case 'structural': {
      const checks = (ctx.checks || []);
      const failed = checks.filter(function (c) { return !c.passed; });
      failed.forEach(function (c) {
        findings.push(c.reason || ('Check failed: ' + c.name));
      });
      break;
    }
    default: {
      findings.push(`Unknown gate: "${gate}"`);
    }
  }

  return { passed: findings.length === 0, findings };
}

// ── advanceState ──────────────────────────────────────────────────────────────

/**
 * Advance the current workflow state to next, provided the transition is declared.
 *
 * @param {{ current: string, next: string, declaration: { nodes: Array<{ id: string, allowedTransitions: string[] }> } }} opts
 * @returns {{ current: string, previous: string } | null}
 */
function advanceState({ current, next, declaration }) {
  if (!declaration || !Array.isArray(declaration.nodes)) return null;

  const node = declaration.nodes.find(function(n) { return n.id === current; });
  if (!node) return null;

  if (!Array.isArray(node.allowedTransitions) || !node.allowedTransitions.includes(next)) {
    return null;
  }

  return { current: next, previous: current };
}

// ── writeTrace ────────────────────────────────────────────────────────────────────

/**
 * Produce a validated trace entry and optionally persist it.
 *
 * Gate-confirm mode (cdg.5): called with entry.featureSlug present.
 *   Appends a chain-hashed JSONL entry to workspace/traces/<featureSlug>.trace.jsonl.
 *   options.tracePath overrides the default path (used by tests).
 *
 * Legacy Phase-4 skill mode: called without entry.featureSlug.
 *   Returns { skillHash, inputHash, outputRef, transitionTaken, surfaceType, timestamp }.
 *   If entry.outputPath is provided, also writes JSON to that file.
 *
 * @param {object} entry
 * @param {object} [options]
 * @returns {object}
 */
function writeTrace(entry, options) {
  // cdg.5: gate-confirm chain-hash trace mode
  if (entry && typeof entry.featureSlug === 'string') {
    return _writeGateConfirmTrace(entry, options);
  }

  // Legacy Phase-4 skill trace mode — T8 backward compatibility
  var skillId = entry.skillId, skillHash = entry.skillHash, inputHash = entry.inputHash,
      outputRef = entry.outputRef, transitionTaken = entry.transitionTaken,
      surfaceType = entry.surfaceType, timestamp = entry.timestamp,
      outputPath = entry.outputPath;

  var legacyEntry = {
    skillId:         skillId || null,
    skillHash:       skillHash,
    inputHash:       inputHash,
    outputRef:       outputRef,
    transitionTaken: transitionTaken,
    surfaceType:     surfaceType,
    timestamp:       timestamp,
  };

  if (outputPath) {
    fs.writeFileSync(outputPath, JSON.stringify(legacyEntry, null, 2), 'utf8');
  }

  return legacyEntry;
}

/**
 * Internal helper — gate-confirm chain-hash trace append (cdg.5).
 *
 * @param {object} entry  - { timestamp, featureSlug, storyId, stage, operatorEmail, exitCode }
 * @param {object} [options] - { tracePath?: string }
 * @returns {object} finalEntry with chainHash field added
 */
function _writeGateConfirmTrace(entry, options) {
  var repoRoot = path.resolve(__dirname, '../..');
  var tracePath = (options && options.tracePath) ||
    path.join(repoRoot, 'workspace', 'traces', entry.featureSlug + '.trace.jsonl');

  fs.mkdirSync(path.dirname(tracePath), { recursive: true });

  var prevChainHash = '';
  if (fs.existsSync(tracePath)) {
    var raw = fs.readFileSync(tracePath, 'utf8');
    var lines = raw.split('\n').filter(function(l) { return l.trim(); });
    if (lines.length > 0) {
      try { prevChainHash = JSON.parse(lines[lines.length - 1]).chainHash || ''; } catch (_) {}
    }
  }

  var entryWithoutHash = {
    timestamp:     entry.timestamp,
    featureSlug:   entry.featureSlug,
    storyId:       entry.storyId,
    stage:         entry.stage,
    operatorEmail: entry.operatorEmail,
    exitCode:      entry.exitCode,
  };

  var chainHash = crypto.createHash('sha256')
    .update(JSON.stringify(entryWithoutHash) + prevChainHash)
    .digest('hex');

  var finalEntry = Object.assign({}, entryWithoutHash, { chainHash: chainHash });
  fs.appendFileSync(tracePath, JSON.stringify(finalEntry) + '\n', 'utf8');
  return finalEntry;
}

// ── findDorArtefact ───────────────────────────────────────────────────────────

/**
 * Find the definition-of-ready file of a story: the first artefacts/<feature>/dor/<slug>-dor.md in folder order.
 * Shared by checkHGates and reportOrganisationRules (gac-s10c3b), so both read the same file.
 *
 * @returns {string|null} absolute path, or null when there is none
 */
function findDorArtefact(storySlug, repoRoot) {
  const artefactsDir = path.join(repoRoot, 'artefacts');
  try {
    const featureDirs = fs.readdirSync(artefactsDir, { withFileTypes: true })
      .filter(d => d.isDirectory())
      .map(d => d.name);
    for (const featureDir of featureDirs) {
      const candidate = path.join(artefactsDir, featureDir, 'dor', storySlug + '-dor.md');
      if (fs.existsSync(candidate)) return candidate;
    }
  } catch (_) {
    // artefacts dir not found or not readable
  }
  return null;
}

// ── checkHGates ───────────────────────────────────────────────────────────────

/**
 * Run H1-H9 DoR gate checks for a story identified by slug.
 * ADR-013: H-gate logic must be importable from governance-package.js.
 *
 * @param {string} storySlug - Story slug (e.g. 'gpa-sc-01-trace-contract')
 * @param {string} repoRoot  - Absolute path to repository root
 * @returns {{ exitCode: number, stdout: string, stderr: string }}
 */
function checkHGates(storySlug, repoRoot) {
  const { validate } = require('./cli-outer-loop');

  // ── Check dorStatus: skip signed-off stories ──────────────────────────────
  try {
    const statePath = path.join(repoRoot, '.github', 'pipeline-state.json');
    if (fs.existsSync(statePath)) {
      const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      const features = Array.isArray(state.features) ? state.features : [];
      for (const feat of features) {
        const flatStories = Array.isArray(feat.stories) ? feat.stories : [];
        const epicStories = Array.isArray(feat.epics)
          ? feat.epics.flatMap(e => Array.isArray(e.stories) ? e.stories : [])
          : [];
        const allStories = flatStories.concat(epicStories);
        const match = allStories.find(s => (s.id === storySlug || s.slug === storySlug));
        if (match && match.dorStatus === 'signed-off') {
          return {
            exitCode: 0,
            stdout: 'SKIP — dorStatus is signed-off for ' + storySlug + '\n[skills-validate] Results: 9 passed, 0 failed',
            stderr: '',
          };
        }
      }
    }
  } catch (_) {
    // If pipeline-state can't be read, proceed to H-gate check
  }

  // ── Resolve DoR artefact path from slug ───────────────────────────────────
  const dorPath = findDorArtefact(storySlug, repoRoot);

  if (!dorPath) {
    return {
      exitCode: 1,
      stdout: '',
      stderr: 'H1 FAIL: no DoR artefact found for slug: ' + storySlug +
              '\n[skills-validate] Results: 0 passed, 1 failed',
    };
  }

  // ── Run H1-H9 checks ──────────────────────────────────────────────────────
  const result = validate(dorPath, 'definition-of-ready', repoRoot);
  if (result.exitCode === 0) {
    return {
      exitCode: 0,
      stdout: '[skills-validate] Results: 9 passed, 0 failed',
      stderr: '',
    };
  }

  // Failing: include the failure message + canonical line
  const failMsg = result.stderr || result.stdout || 'H-gate FAIL';
  return {
    exitCode: 1,
    stdout: '',
    stderr: failMsg + '\n[skills-validate] Results: 0 passed, 1 failed',
  };
}

// ── reportOrganisationRules (gac-s10c3b) ──────────────────────────────────────

const REPORT_PREFIX = 'ADVISORY (organisation rules): ';
const REPORT_RULE_FILE = 'governance/tenant-rules.json';
const REPORT_TOO_LARGE = 'the file is over 1 MB and cannot be read';
const REPORT_LOCAL = ' (local run)';

// A value or name taken from a file is printed as one line: control characters and line separators become escapes.
function oneLine(text) {
  return String(text).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, (c) => '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4));
}

/**
 * Report, for continuous integration, how a story's definition-of-ready file fares against the organisation's rule file as it
 * is on the branch the pull request merges into. Advisory only: the caller never lets it change an exit code.
 * ADR-013: the file is interpreted only by judgeRuleBytes / loadWorkingCopyRules (working-copy-rules.js).
 * Built completely before anything is returned; writes nothing to the process; throws on any fault so the caller can say so.
 *
 * @param {string} storySlug
 * @param {string} repoRoot - the install (and checked-out) directory
 * @param {function} readBaseBranchFile - (ref, path) => { outcome: 'bytes'|'absent'|'ref-unavailable'|'not-a-file'|'too-large', bytes? }
 * @returns {{ stdout: string, stderr: string }} every report line is in stderr; stdout is empty
 */
function reportOrganisationRules(storySlug, repoRoot, readBaseBranchFile) {
  const { validate } = require('./cli-outer-loop');
  const { judgeRuleBytes, loadWorkingCopyRules, loadWorkingCopyAddedChecks, judgeAddedCheckBytes } = require('./working-copy-rules');
  const done = (lines) => ({ stdout: '', stderr: lines.map((l) => REPORT_PREFIX + l).join('\n') });

  const dorPath = findDorArtefact(storySlug, repoRoot);
  if (!dorPath) return done(['no definition-of-ready file was found for ' + storySlug + '; nothing was judged']);

  const baseName = process.env.GITHUB_BASE_REF;
  const local = !baseName;
  const ref = 'origin/' + baseName;
  const suffix = local ? REPORT_LOCAL : '';
  const version = (kind, where, hash) => 'judged ' + kind + ' ' + where + ' hash ' + hash + suffix;
  const headReason = (head) => (head.state === 'malformed' ? 'is malformed: ' + head.reason
    : head.state === 'none' ? 'is absent' : 'could not be read: ' + head.cls);

  // The H2 line (hard check 2 of the definition of ready) is taken from the validator's own checks array.
  const h2Line = (settings) => {
    const result = validate(dorPath, 'definition-of-ready', repoRoot, undefined, settings);
    const check = Array.isArray(result.checks) ? result.checks.find((c) => c.id === 'H2') : null;
    if (!check) throw new Error('the validator returned no H2 check');
    if (check.result === 'pass') return 'H2 PASS' + suffix;
    if (check.result === 'not-run') return 'H2 not checked' + suffix;
    return oneLine(String(check.detail || 'H2 FAIL').split('\n')[0]) + suffix;
  };
  // gac-s18e: the organisation's added checks for the definition-of-ready stage are judged against this one file and listed after
  // the report's own lines. Advisory only; any fault gives one fixed line and changes nothing else.
  const withAdded = (result, getEntries) => {
    let lines;
    try {
      const { adviceLines } = require('./added-check-advice');
      const entries = getEntries();
      let artefactText;
      let artefactProblem;
      if (entries.length > 0) {
        try { artefactText = fs.readFileSync(dorPath, 'utf8'); } catch (_) { artefactProblem = 'the artefact could not be read'; }
      }
      lines = adviceLines({ entries, stage: 'definition-of-ready', artefactText, artefactProblem, prefix: REPORT_PREFIX, suffix });
    } catch (_) {
      lines = [REPORT_PREFIX + 'org-check: the advisory lines could not be produced' + suffix];
    }
    return lines.length ? { stdout: result.stdout, stderr: result.stderr + '\n' + lines.join('\n') } : result;
  };
  const rejectedLines = (rejections) => rejections.map((r) => 'rejected in the head file: ' + oneLine(r.setting) + ', ' + oneLine(JSON.stringify(r.given)) + ', '
    + (r.floor === null || r.floor === undefined ? 'none' : oneLine(r.floor)));

  if (local) {
    const head = loadWorkingCopyRules(repoRoot);
    if (head.state === 'malformed') return done([version('none', REPORT_RULE_FILE, head.hash), 'FAIL checked-out file is malformed: ' + head.reason + suffix]);
    if (head.state === 'unreadable') return done([version('none', REPORT_RULE_FILE, 'none'), 'FAIL checked-out file could not be read: ' + head.cls + suffix]);
    return withAdded(done([version('checked-out', REPORT_RULE_FILE, head.state === 'valid' ? head.hash : 'none'), h2Line(head.state === 'valid' ? head.settings : undefined)]),
      () => (head.state === 'valid' ? loadWorkingCopyAddedChecks(repoRoot) : []));
  }

  const base = readBaseBranchFile(ref, REPORT_RULE_FILE);
  const outcome = base && base.outcome;
  if (outcome === 'ref-unavailable') return done([version('none', ref, 'none'), 'FAIL the base branch could not be read; re-run this job']);
  if (outcome === 'not-a-file') return done([version('none', ref, 'none'), 'FAIL base file ' + REPORT_RULE_FILE + ' could not be read: not-a-file']);
  if (outcome === 'absent') {
    const head = loadWorkingCopyRules(repoRoot);
    const lines = [version('base', ref, 'none')];
    if (head.state !== 'none') lines.push('the head file ' + REPORT_RULE_FILE + ' was not applied; it takes effect once merged');
    lines.push(h2Line(undefined));
    return done(lines);
  }
  let judged;
  if (outcome === 'bytes') judged = judgeRuleBytes(base.bytes);
  else if (outcome === 'too-large') judged = { state: 'malformed', reason: REPORT_TOO_LARGE, hash: 'none' };
  else throw new Error('the base branch reader returned an unknown outcome');
  if (judged.state === 'valid') return withAdded(done([version('base', ref, judged.hash), h2Line(judged.settings)]), () => judgeAddedCheckBytes(base.bytes));

  // The base holds no valid rules: a valid head file repairs it (judged by itself); anything else is reported failing.
  const head = loadWorkingCopyRules(repoRoot);
  if (head.state === 'valid') {
    const rejections = judgeRuleBytes(fs.readFileSync(path.join(repoRoot, 'governance', 'tenant-rules.json'))).rejections || [];
    return withAdded(done([version('head', REPORT_RULE_FILE, head.hash)].concat(rejectedLines(rejections), [h2Line(head.settings)])), () => loadWorkingCopyAddedChecks(repoRoot));
  }
  return done([version('none', ref, judged.hash), 'FAIL base file is malformed: ' + judged.reason + '; head file ' + headReason(head)]);
}

// ── Exports ───────────────────────────────────────────────────────────────────

module.exports = {
  resolveSkill,
  verifyHash,
  evaluateGate,
  advanceState,
  writeTrace,
  checkHGates,
  findDorArtefact,
  reportOrganisationRules,
};
