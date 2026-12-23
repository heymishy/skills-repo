// cli-outer-loop.js — skills validate: artefact structural validation
// Implements H1-H9 DoR gate checks. Returns { exitCode, stdout, stderr }.
// Pure function — no process.exit(), no file writes, no network calls.

'use strict';

const fs   = require('fs');
const path = require('path');
const { findStory } = require('./cli-advance');
const stateLookup = require('./state-archive-lookup'); // sarm-s2a -- archived stories are named too
const { loadPlatformFloors, MIN_FLOOR, MAX_FLOOR } = require('./platform-floors');

// gav-s1: 'definition-of-ready' kept as a permanent alias of the canonical
// 'dor-signed-off' name (src/enforcement/gate-map.js) -- both route through
// the same, unchanged H1-H9 logic below. The other 6 canonical gate names
// each get their own dedicated validation function.
const SUPPORTED_GATES = [
  'definition-of-ready', 'dor-signed-off',
  'discovery-approved', 'benefit-metric-active', 'definition-complete',
  'test-plan-complete', 'branch-complete', 'definition-of-done',
];

// Exit code constants — first-failing category determines the exit code.
const EXIT = {
  OK: 0,
  H1: 1, H2: 2, H3: 3, H4: 4, H5: 5, H6: 6, H7_THROUGH_H9: 7, SYSTEM: 8,
  // gav-s1: new gate-specific exit codes, non-colliding with 0-8 above.
  DISCOVERY: 9, BENEFIT_METRIC: 10, DEFINITION_COMPLETE: 11,
  TEST_PLAN_COMPLETE: 12, BRANCH_COMPLETE: 13, DOD: 14,
};

// H1: embedded scan — matches artefacts/<feature-slug>/stories/<story-slug>.md
const STORY_REF_RE = /artefacts\/[^/\s\n]+\/stories\/([^/\s\n.]+)\.md/g;

// H2-H9: header-metadata extraction from DoR content
const STORY_REF_HEADER_RE    = /\*\*Story reference:\*\*\s+(\S+\.md)/;
const TESTPLAN_REF_HEADER_RE = /\*\*Test plan reference:\*\*\s+(\S+\.md)/;
const REVIEW_REF_HEADER_RE   = /\*\*Review artefact:\*\*\s+(\S+\.md)/;
// smt-s1 (2026-11-11): content-only short-track declaration -- validate()
// takes no feature/story params and cannot read pipeline-state.json's
// feature.track, so a short-track DoR must declare this in its own content
// for H7 (no review artefact required) to recognise it.
const TRACK_HEADER_RE        = /\*\*Track:\*\*\s+(\S+)/;

// gav-s1: shared heading-body extractor for the 6 new gate validators below.
// Returns null if the heading itself is not found; returns '' (falsy) if the
// heading is found but its body is blank — callers distinguish "missing
// section" from "blank section" using this difference.
//
// stopRe controls where the body ends: defaults to "any #{1,3} heading",
// which is correct for sections with no nested subheadings (Problem
// Statement, Out of Scope, etc.). A section that legitimately contains its
// own ### subheadings (e.g. benefit-metric's "## Tier 1" containing
// "### Metric 1", "### Metric 2") must pass a stopRe that only matches a
// same-or-higher-level heading (## or #), not the nested ### markers —
// otherwise the body is truncated at the first subheading instead of
// including it.
function extractSectionBody(content, headingPattern, stopRe) {
  const re = new RegExp('^#{1,3}\\s+' + headingPattern + '\\s*$', 'im');
  const match = re.exec(content);
  if (!match) return null;
  const bodyStart = match.index + match[0].length;
  const nextHeadingMatch = (stopRe || /^#{1,3}\s+/m).exec(content.slice(bodyStart));
  const body = nextHeadingMatch
    ? content.slice(bodyStart, bodyStart + nextHeadingMatch.index)
    : content.slice(bodyStart);
  return body.trim();
}

// gav-s1: resolves a path relative to repoRoot and enforces the same OWASP
// A01 guard as the top-level check in validate() below. Returns null on
// traversal (caller returns EXIT.SYSTEM).
function resolveWithinRoot(relOrAbsPath, repoRoot) {
  const resolved = path.isAbsolute(relOrAbsPath)
    ? path.resolve(relOrAbsPath)
    : path.resolve(repoRoot, relOrAbsPath);
  const rootWithSep = repoRoot.endsWith(path.sep) ? repoRoot : repoRoot + path.sep;
  if (!resolved.startsWith(rootWithSep)) return null;
  return resolved;
}

// gac-s4: each validator also reports a result for every one of its checks, so the web interface can save them.
// A check's name is stable. The result is "pass", "fail" or "not-run": a check after the first failure, or one that
// does not apply to this artefact, is "not-run" and is never reported as passed. The verdict, exit code and
// messages are exactly what they were; mark() only says which check is running when a failure is returned.
const DISCOVERY_CHECKS = ['problem-statement', 'who-it-affects', 'why-now', 'mvp-scope', 'out-of-scope', 'approved-by'];
const BENEFIT_METRIC_CHECKS = ['tier-1-section', 'metric-subsections', 'metric-fields-populated'];
const DEFINITION_CHECKS = ['ac-count', 'out-of-scope', 'complexity-rating'];
const TEST_PLAN_CHECKS = ['story-reference', 'story-readable', 'ac-coverage'];
const BRANCH_COMPLETE_CHECKS = ['record-readable', 'pr-url', 'verify-status', 'inner-loop-artefacts'];
const DOD_CHECKS = ['ac-coverage-section', 'ac-rows-satisfied'];
const DOR_CHECKS = ['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'H7', 'H8', 'H8-ext', 'H9'];

function buildChecks(ids, failedId, notApplicable, detail) {
  const failedAt = failedId === null ? -1 : ids.indexOf(failedId);
  return ids.map((id, i) => {
    let result = 'pass';
    if (failedAt !== -1 && i > failedAt) result = 'not-run';
    else if (failedAt !== -1 && i === failedAt) result = 'fail';
    else if (notApplicable.has(id)) result = 'not-run';
    const check = { id, name: id, result };
    if (result === 'fail' && detail) check.detail = detail;
    return check;
  });
}

function withChecks(ids, run) {
  let current = ids[0];
  const notApplicable = new Set();
  const result = run((id) => { current = id; }, (id) => { notApplicable.add(id); });
  result.checks = buildChecks(ids, result.exitCode === 0 ? null : current, notApplicable, result.stderr || '');
  return result;
}

// ── gav-s1: discovery-approved (AC2) ─────────────────────────────────────────
function validateDiscoveryApproved(resolved) {
  return withChecks(DISCOVERY_CHECKS, (mark) => checkDiscoveryApproved(resolved, mark));
}

function checkDiscoveryApproved(resolved, mark) {
  let content;
  try {
    content = fs.readFileSync(resolved, 'utf8');
  } catch (_) {
    return { exitCode: EXIT.DISCOVERY, stdout: '', stderr: 'DISCOVERY FAIL: could not read artefact (file not found or unreadable)' };
  }

  const requiredSections = [
    ['Problem Statement', 'problem\\s+statement'],
    ['Who It Affects', 'who\\s+it\\s+affects'],
    ['Why Now', 'why\\s+now'],
    ['MVP Scope', 'mvp\\s+scope'],
    ['Out of Scope', 'out[\\s-]of[\\s-]?scope'],
  ];
  for (let i = 0; i < requiredSections.length; i++) {
    mark(DISCOVERY_CHECKS[i]);
    const label = requiredSections[i][0];
    const pattern = requiredSections[i][1];
    const body = extractSectionBody(content, pattern);
    if (body === null) {
      return { exitCode: EXIT.DISCOVERY, stdout: '', stderr: `DISCOVERY FAIL: discovery artefact has no "${label}" section` };
    }
    if (!body) {
      return { exitCode: EXIT.DISCOVERY, stdout: '', stderr: `DISCOVERY FAIL: "${label}" section body is blank` };
    }
  }

  mark('approved-by');
  const approvedBody = extractSectionBody(content, 'approved\\s+by');
  if (approvedBody === null) {
    return { exitCode: EXIT.DISCOVERY, stdout: '', stderr: 'DISCOVERY FAIL: discovery artefact has no "Approved By" section' };
  }
  if (!approvedBody) {
    return { exitCode: EXIT.DISCOVERY, stdout: '', stderr: '"Approved By" section body is blank — DISCOVERY FAIL' };
  }
  const placeholderRe = /^\[fill in\]$|^tbd$|^\[name\s*[-—]\s*role\s*[-—]\s*date\]$/i;
  if (placeholderRe.test(approvedBody.trim())) {
    return { exitCode: EXIT.DISCOVERY, stdout: '', stderr: 'DISCOVERY FAIL: "Approved By" contains a placeholder value, not a named individual' };
  }

  return { exitCode: EXIT.OK, stdout: 'validate OK: discovery-approved — 0 violations found', stderr: '' };
}

// ── gav-s1: benefit-metric-active (AC3) ──────────────────────────────────────
function validateBenefitMetricActive(resolved) {
  return withChecks(BENEFIT_METRIC_CHECKS, (mark) => checkBenefitMetricActive(resolved, mark));
}

function checkBenefitMetricActive(resolved, mark) {
  let content;
  try {
    content = fs.readFileSync(resolved, 'utf8');
  } catch (_) {
    return { exitCode: EXIT.BENEFIT_METRIC, stdout: '', stderr: 'BENEFIT_METRIC FAIL: could not read artefact (file not found or unreadable)' };
  }

  // Tier 1's body legitimately contains its own ### Metric N subsections, so
  // stop only at the next ## (or #) heading or a --- rule, never at ###.
  const tier1Body = extractSectionBody(
    content,
    'tier\\s*1\\s*:?\\s*product\\s+metrics[^\\n]*',
    /^##[^#]|^#[^#]|^---\s*$/m
  );
  if (tier1Body === null) {
    return { exitCode: EXIT.BENEFIT_METRIC, stdout: '', stderr: 'BENEFIT_METRIC FAIL: benefit-metric artefact has no "Tier 1: Product Metrics" section' };
  }

  mark('metric-subsections');
  const metricBlocks = tier1Body.split(/^###\s+/m).slice(1);
  if (metricBlocks.length === 0) {
    return { exitCode: EXIT.BENEFIT_METRIC, stdout: '', stderr: 'BENEFIT_METRIC FAIL: no Tier 1 metric subsections found' };
  }

  mark('metric-fields-populated');
  const requiredFields = ['What we measure', 'Baseline', 'Target', 'Measurement method'];
  const anyComplete = metricBlocks.some(function (block) {
    return requiredFields.every(function (field) {
      const re = new RegExp('\\*\\*' + field.replace(/ /g, '\\s+') + '\\*\\*\\s*\\|\\s*([^|\\n]+)');
      const m = re.exec(block);
      if (!m) return false;
      const value = m[1].trim();
      if (!value) return false;
      if (/^\[.*\]$/.test(value)) return false;
      return true;
    });
  });

  if (!anyComplete) {
    return { exitCode: EXIT.BENEFIT_METRIC, stdout: '', stderr: 'BENEFIT_METRIC FAIL: no Tier 1 metric has all required fields (What we measure, Baseline, Target, Measurement method) populated' };
  }

  return { exitCode: EXIT.OK, stdout: 'validate OK: benefit-metric-active — 0 violations found', stderr: '' };
}

// ── gav-s1: definition-complete (AC4) ────────────────────────────────────────
function validateDefinitionComplete(resolved, minimums) {
  return withChecks(DEFINITION_CHECKS, (mark) => checkDefinitionComplete(resolved, mark, minimums));
}

function checkDefinitionComplete(resolved, mark, minimums) {
  let content;
  try {
    content = fs.readFileSync(resolved, 'utf8');
  } catch (_) {
    return { exitCode: EXIT.DEFINITION_COMPLETE, stdout: '', stderr: 'DEFINITION_COMPLETE FAIL: could not read artefact (file not found or unreadable)' };
  }

  let acCount = 0;
  const acMarkerRe = /\*\*AC(\d+):\*\*/g;
  while (acMarkerRe.exec(content) !== null) acCount++;
  if (acCount < minimums.acceptanceCriteriaMinimum) {
    return { exitCode: EXIT.DEFINITION_COMPLETE, stdout: '', stderr: `DEFINITION_COMPLETE FAIL: minimum ${minimums.acceptanceCriteriaMinimum} ACs required, found ${acCount}` };
  }

  mark('out-of-scope');
  const oosBody = extractSectionBody(content, 'out[\\s-]of[\\s-]?scope');
  if (oosBody === null) {
    return { exitCode: EXIT.DEFINITION_COMPLETE, stdout: '', stderr: 'DEFINITION_COMPLETE FAIL: story has no "Out of Scope" section' };
  }
  if (!oosBody) {
    return { exitCode: EXIT.DEFINITION_COMPLETE, stdout: '', stderr: 'DEFINITION_COMPLETE FAIL: "Out of Scope" section body is blank' };
  }

  mark('complexity-rating');
  if (!/(?:complexity|rating)[^\n]*?(?::[*\s]*|is\s+)[1-3]\b/i.test(content)) {
    return { exitCode: EXIT.DEFINITION_COMPLETE, stdout: '', stderr: 'DEFINITION_COMPLETE FAIL: Complexity rating value must be 1, 2, or 3' };
  }

  return { exitCode: EXIT.OK, stdout: 'validate OK: definition-complete — 0 violations found', stderr: '' };
}

// ── gav-s1: test-plan-complete (AC5) — generalises the existing H3/H8
// coverage-check logic to run standalone against a test plan's own
// referenced story, without requiring a DoR wrapper artefact. ───────────────
function validateTestPlanComplete(resolved, repoRoot) {
  return withChecks(TEST_PLAN_CHECKS, (mark) => checkTestPlanComplete(resolved, repoRoot, mark));
}

function checkTestPlanComplete(resolved, repoRoot, mark) {
  let content;
  try {
    content = fs.readFileSync(resolved, 'utf8');
  } catch (_) {
    return { exitCode: EXIT.TEST_PLAN_COMPLETE, stdout: '', stderr: 'TEST_PLAN_COMPLETE FAIL: could not read artefact (file not found or unreadable)' };
  }

  const storyRefMatch = STORY_REF_HEADER_RE.exec(content);
  if (!storyRefMatch) {
    return { exitCode: EXIT.TEST_PLAN_COMPLETE, stdout: '', stderr: 'TEST_PLAN_COMPLETE FAIL: no story reference found in test plan (**Story reference:** <path>)' };
  }

  const absStory = resolveWithinRoot(storyRefMatch[1], repoRoot);
  if (!absStory) {
    return { exitCode: EXIT.SYSTEM, stdout: '', stderr: 'Error: story reference path resolves outside repository root. Path traversal prevented (OWASP A01).' };
  }

  mark('story-readable');
  let storyContent;
  try {
    storyContent = fs.readFileSync(absStory, 'utf8');
  } catch (_) {
    return { exitCode: EXIT.TEST_PLAN_COMPLETE, stdout: '', stderr: `TEST_PLAN_COMPLETE FAIL: referenced story not found at ${storyRefMatch[1]}` };
  }

  mark('ac-coverage');
  const acMarkerRe = /\*\*AC(\d+):\*\*/g;
  let m;
  while ((m = acMarkerRe.exec(storyContent)) !== null) {
    const acLabel = `AC${m[1]}`;
    if (!content.includes(acLabel)) {
      return { exitCode: EXIT.TEST_PLAN_COMPLETE, stdout: '', stderr: `TEST_PLAN_COMPLETE FAIL: ${acLabel} not covered in test plan` };
    }
  }

  return { exitCode: EXIT.OK, stdout: 'validate OK: test-plan-complete — 0 violations found', stderr: '' };
}

// ── gav-s1: branch-complete (AC6) — the artefact is a minimal, per-story JSON
// snapshot (prUrl, verifyStatus), not the full multi-feature pipeline-state.json.
// See artefacts/2026-07-18-gate-advance-validation/decisions.md (2026-07-29
// GAP entry) for why: validate()'s single-path signature has no feature/story
// parameter to index into the real pipeline-state.json with. ───────────────
// ── ils-s1: the inner loop artefacts. Which ones there are is data in
// INNER_LOOP_LIST; the record names a file for each, or a recorded skip. ──────
const INNER_LOOP_LIST = 'governance/inner-loop-artefacts.json';

// Contents and identity of a file the record names, or why it is refused.
// Backslashes are refused everywhere: Linux reads them as part of a file name.
function readRecordedFile(relPath, repoRoot) {
  if (typeof relPath !== 'string' || !relPath.trim()) return { problem: 'no file path is recorded' };
  if (relPath.includes('\\')) return { problem: `${relPath} has backslashes; write the path with forward slashes` };
  const root = path.resolve(repoRoot);
  const abs = path.resolve(root, relPath);
  const outside = { problem: `${relPath} is outside the repository` };
  if (!abs.startsWith(root + path.sep)) return outside;
  try {
    const real = fs.realpathSync(abs);
    const realRoot = fs.realpathSync(root);
    if (!real.startsWith(realRoot + path.sep)) return outside;
    const content = fs.readFileSync(real, 'utf8');
    if (!content.trim()) return { problem: `${relPath} is empty` };
    return { content, identity: fileIdentity(real), parts: path.relative(realRoot, real).split(path.sep) };
  } catch (_) {
    return { problem: `${relPath} is missing or unreadable` };
  }
}

// The same for two names of one file ("./", letter case, links).
function fileIdentity(filePath) {
  const stat = fs.statSync(filePath, { bigint: true });
  return stat.ino ? `${stat.dev}:${stat.ino}` : fs.realpathSync.native(filePath);
}

// True when content holds the story id itself, not a longer id that contains
// it: "s1" is not in "ils-s1", nor "ab-s1" in "ab-s1-e2e". "ab-s1.md" counts.
function namesStory(content, storyId) {
  const want = storyId.toLowerCase();
  return (content.match(/[A-Za-z0-9_.-]+/g) || [])
    .some((word) => word.replace(/^[_.-]+|[_.-]+$/g, '').replace(/\.md$/i, '').toLowerCase() === want);
}

// The story id, with the id and slug of each story in pipeline-state.json that
// the id names. Used by skills validate, which is not told the story.
function storyNames(storyId, repoRoot) {
  const names = [storyId];
  try {
    const state = JSON.parse(fs.readFileSync(path.join(repoRoot, '.github', 'pipeline-state.json'), 'utf8'));
    let found = false;
    (state.features || []).forEach((feature) => {
      const story = findStory(feature, storyId);
      if (story) { names.push(story.id, story.slug); found = true; }
    });
    if (!found) {
      // sarm-s2a: the story may be in the archive file (a feature moved out, or its finished stories)
      const hit = stateLookup.findStory(repoRoot, storyId);
      if (hit && hit.story) names.push(hit.story.id, hit.story.slug);
    }
  } catch (_) {
    // No readable state: only the record's own id names the story.
  }
  return names.filter(Boolean);
}

// The approver on the decisions line "Skip: <story-id> <artefact-id>, approved by <name>".
function skipApprover(content, storyId, artefactId) {
  let fence = null; // a line inside a fenced code block is an example, not a record
  for (const line of content.split(/\r?\n/)) {
    const mark = /^\s*(?:[-*]\s+)?(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (mark && mark[1].startsWith(fence) && !mark[2].trim()) fence = null;
      continue;
    }
    if (mark && !(mark[1][0] === '`' && mark[2].includes('`'))) {
      fence = mark[1];
      continue;
    }
    const m = /^\s*(?:[-*]\s+)?Skip:\s+(\S+)\s+([^\s,]+),\s*approved by\s+([^\s<[].*?)\s*$/.exec(line);
    if (m && m[1] === storyId && m[2] === artefactId) return m[3];
  }
  return null;
}

// Whether a skip is recorded: { approver } or { problem }.
function checkSkip(entry, artefact, storyId, repoRoot, context) {
  const file = readRecordedFile(entry.decisions, repoRoot);
  if (file.problem) return { problem: `skipped, but its decisions file is not usable: ${file.problem}` };
  if (path.basename(entry.decisions) !== 'decisions.md') return { problem: `skipped, but ${entry.decisions} is not a decisions.md file` };
  if (context && (file.parts[0] !== 'artefacts' || file.parts[1] !== context.featureFolder)) {
    return { problem: `skipped, but ${entry.decisions} is not in artefacts/${context.featureFolder}/` };
  }
  const approver = skipApprover(file.content, storyId, artefact.id);
  if (approver) return { approver };
  return { problem: `skipped, but ${entry.decisions} has no line "Skip: ${storyId} ${artefact.id}, approved by <name>"` };
}

// Why a recorded file does not stand for the artefact, or null. `used` maps the
// files already accounted for to what they are.
function fileProblem(relPath, artefact, names, repoRoot, used, context) {
  const file = readRecordedFile(relPath, repoRoot);
  if (file.problem) return file.problem;
  if (used.has(file.identity)) return `${relPath} is already ${used.get(file.identity)}`;
  used.set(file.identity, `the file for "${artefact.name}"`);
  const feature = context ? context.featureFolder : null;
  if (file.parts.length < 4 || file.parts[0] !== 'artefacts' || file.parts[2] !== artefact.folder || (feature && file.parts[1] !== feature)) {
    return `${relPath} is not in artefacts/${feature || '<feature>'}/${artefact.folder}/`;
  }
  // Other steps, and sibling stories, leave files in the same folders that name
  // this story too, so the file name itself must be this story's.
  const wanted = [...new Set(names.map((name) => name + artefact.suffix))];
  if (!wanted.includes(file.parts[file.parts.length - 1])) return `${relPath} is not named ${wanted.join(' or ')}`;
  return names.some((name) => namesStory(file.content, name)) ? null : `${relPath} does not name story ${names[0]}`;
}

function checkInnerLoopArtefacts(data, repoRoot, recordPath, context) {
  let list;
  try {
    list = JSON.parse(fs.readFileSync(path.join(repoRoot, INNER_LOOP_LIST), 'utf8').replace(/^\uFEFF/, '')).artefacts;
  } catch (_) {
    list = null;
  }
  if (!Array.isArray(list) || !list.length || !list.every((a) => a && a.id && a.name && a.folder && a.suffix)) {
    return { errors: [`could not read the list of inner loop artefacts (${INNER_LOOP_LIST})`], skips: [] };
  }
  const storyId = data.storyId;
  if (typeof storyId !== 'string' || !storyId.trim()) return { errors: ['the record has no storyId'], skips: [] };
  if (context && !context.storyIds.includes(storyId)) {
    return { errors: [`the record is for story "${storyId}", not the story being advanced (${context.storyIds[0]})`], skips: [] };
  }

  const names = context ? context.storyIds : storyNames(storyId, repoRoot);
  const recorded = data.innerLoopArtefacts || {};
  const used = new Map([[fileIdentity(recordPath), 'the record itself']]);
  const errors = [];
  const skips = [];
  list.forEach((artefact) => {
    const entry = recorded[artefact.id];
    let problem;
    if (entry && entry.skipped === true) {
      const skip = checkSkip(entry, artefact, storyId, repoRoot, context);
      problem = skip.problem;
      if (!problem) skips.push(`"${artefact.name}" skipped, approved by ${skip.approver}, recorded in ${entry.decisions}`);
    } else {
      problem = fileProblem(entry, artefact, names, repoRoot, used, context);
    }
    if (problem) errors.push(`inner loop artefact "${artefact.name}": ${problem}`);
  });
  return { errors, skips };
}

function validateBranchComplete(resolved, repoRoot, context) {
  return withChecks(BRANCH_COMPLETE_CHECKS, (mark) => checkBranchComplete(resolved, repoRoot, context, mark));
}

function checkBranchComplete(resolved, repoRoot, context, mark) {
  let raw;
  try {
    raw = fs.readFileSync(resolved, 'utf8');
  } catch (_) {
    return { exitCode: EXIT.BRANCH_COMPLETE, stdout: '', stderr: 'BRANCH_COMPLETE FAIL: could not read artefact (file not found or unreadable)' };
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch (_) {
    return { exitCode: EXIT.BRANCH_COMPLETE, stdout: '', stderr: 'BRANCH_COMPLETE FAIL: artefact is not valid JSON' };
  }

  mark('pr-url');
  if (!data || !data.prUrl) {
    return { exitCode: EXIT.BRANCH_COMPLETE, stdout: '', stderr: 'BRANCH_COMPLETE FAIL: prUrl is empty or missing' };
  }
  mark('verify-status');
  if (data.verifyStatus !== 'passed') {
    return { exitCode: EXIT.BRANCH_COMPLETE, stdout: '', stderr: `BRANCH_COMPLETE FAIL: verifyStatus is "${data.verifyStatus}", expected "passed"` };
  }

  mark('inner-loop-artefacts');
  const { errors, skips } = checkInnerLoopArtefacts(data, repoRoot, resolved, context);
  if (errors.length) {
    return { exitCode: EXIT.BRANCH_COMPLETE, stdout: '', stderr: errors.map((e) => `BRANCH_COMPLETE FAIL: ${e}`).join('\n') };
  }

  const stdout = ['validate OK: branch-complete — 0 violations found', ...skips.map((s) => `inner loop artefact ${s}`)];
  return { exitCode: EXIT.OK, stdout: stdout.join('\n'), stderr: '' };
}

// ── gav-s1: definition-of-done (AC7) ──────────────────────────────────────────
function validateDefinitionOfDone(resolved) {
  return withChecks(DOD_CHECKS, (mark) => checkDefinitionOfDone(resolved, mark));
}

function checkDefinitionOfDone(resolved, mark) {
  let content;
  try {
    content = fs.readFileSync(resolved, 'utf8');
  } catch (_) {
    return { exitCode: EXIT.DOD, stdout: '', stderr: 'DOD FAIL: could not read artefact (file not found or unreadable)' };
  }

  const acCoverageBody = extractSectionBody(content, 'ac\\s+coverage');
  if (acCoverageBody === null) {
    return { exitCode: EXIT.DOD, stdout: '', stderr: 'DOD FAIL: dod artefact has no "AC Coverage" section' };
  }

  mark('ac-rows-satisfied');
  const rowRe = /^\|\s*(AC\d+)\s*\|([^|]*)\|([^|]*)\|([^|]*)\|([^|]*)\|\s*$/gm;
  let m;
  let rowCount = 0;
  while ((m = rowRe.exec(acCoverageBody)) !== null) {
    const acLabel   = m[1];
    const status    = m[2].trim();
    const deviation = m[5].trim();
    rowCount++;

    const isCheck = status.indexOf('✅') !== -1;
    const isWarn  = status.indexOf('⚠️') !== -1 || status.indexOf('⚠') !== -1;
    const hasDeviationNote = !!deviation && !/^none$/i.test(deviation);

    if (isCheck) continue;
    if (isWarn && hasDeviationNote) continue;

    return { exitCode: EXIT.DOD, stdout: '', stderr: `DOD FAIL: ${acLabel} row is not satisfied (status="${status}") with no recorded deviation` };
  }

  if (rowCount === 0) {
    return { exitCode: EXIT.DOD, stdout: '', stderr: 'DOD FAIL: AC Coverage table has no AC rows' };
  }

  return { exitCode: EXIT.OK, stdout: 'validate OK: definition-of-done — 0 violations found', stderr: '' };
}

// gac-s10a2: the minimums the two threshold validators use. `settings` ({ acceptanceCriteriaMinimum, givenWhenThenMinimum })
// is optional. A value that is not an integer from MIN_FLOOR to MAX_FLOOR becomes the platform floor from the loader; a valid
// value below the floor is raised to it, so a direct caller cannot go below the platform. Validators take no modes.
function resolveMinimums(settings) {
  const floors = loadPlatformFloors().floors;
  const pick = (value, floor) => (Number.isInteger(value) && value >= MIN_FLOOR && value <= MAX_FLOOR ? Math.max(value, floor) : floor);
  const given = settings && typeof settings === 'object' ? settings : {};
  return {
    acceptanceCriteriaMinimum: pick(given.acceptanceCriteriaMinimum, floors.acceptanceCriteriaMinimum),
    givenWhenThenMinimum: pick(given.givenWhenThenMinimum, floors.givenWhenThenMinimum),
    floors,
  };
}

/**
 * Validate an artefact against a gate.
 *
 * @param {string} artefactPath - Path to the artefact (absolute or relative to repoRoot)
 * @param {string} gateName     - Gate to validate against (e.g. 'definition-of-ready')
 * @param {string} repoRoot     - Absolute path to the repository root
 * @returns {{ exitCode: number, stdout: string, stderr: string }}
 */
// context (ils-s1): from gate-advance only, the story and feature being advanced.
// settings (gac-s10a2): read only by definition-complete, definition-of-ready and dor-signed-off; every other gate ignores it.
function validate(artefactPath, gateName, repoRoot, context, settings) {
  // ── Path traversal guard (OWASP A01) ───────────────────────────────────────
  const resolved = path.isAbsolute(artefactPath)
    ? path.resolve(artefactPath)
    : path.resolve(repoRoot, artefactPath);

  const rootWithSep = repoRoot.endsWith(path.sep) ? repoRoot : repoRoot + path.sep;
  if (!resolved.startsWith(rootWithSep)) {
    return {
      exitCode: EXIT.SYSTEM,
      stdout: '',
      stderr: 'Error: artefact path resolves outside repository root. Path traversal prevented (OWASP A01).',
    };
  }

  // ── Gate validation ─────────────────────────────────────────────────────────
  if (!SUPPORTED_GATES.includes(gateName)) {
    return {
      exitCode: EXIT.SYSTEM,
      stdout: '',
      stderr: `UNSUPPORTED_GATE: '${gateName}' is not a recognised gate. Supported gates: ${SUPPORTED_GATES.join(', ')}`,
    };
  }

  // gav-s1: dispatch the 6 new canonical gate names to their own validators.
  // 'definition-of-ready' and 'dor-signed-off' both fall through unchanged to
  // the existing H1-H9 logic below (dor-signed-off is a permanent alias, not
  // a separate implementation).
  if (gateName === 'discovery-approved')    return validateDiscoveryApproved(resolved);
  if (gateName === 'benefit-metric-active') return validateBenefitMetricActive(resolved);
  if (gateName === 'definition-complete')   return validateDefinitionComplete(resolved, resolveMinimums(settings));
  if (gateName === 'test-plan-complete')    return validateTestPlanComplete(resolved, repoRoot);
  if (gateName === 'branch-complete')       return validateBranchComplete(resolved, repoRoot, context);
  if (gateName === 'definition-of-done')    return validateDefinitionOfDone(resolved);

  const minimums = resolveMinimums(settings);
  return withChecks(DOR_CHECKS, (mark, skip) => checkDefinitionOfReady(resolved, gateName, repoRoot, rootWithSep, mark, skip, minimums));
}

// gac-s4: the definition of ready checks H1 to H9, unchanged, now told which check is running.
function checkDefinitionOfReady(resolved, gateName, repoRoot, rootWithSep, mark, skip, minimums) {
  // ── H1: story artefact exists (embedded scan) ───────────────────────────────
  let content;
  try {
    content = fs.readFileSync(resolved, 'utf8');
  } catch (err) {
    return {
      exitCode: EXIT.H1,
      stdout: '',
      stderr: `H1 FAIL: could not read artefact (file not found or unreadable)`,
    };
  }

  let match;
  STORY_REF_RE.lastIndex = 0;
  while ((match = STORY_REF_RE.exec(content)) !== null) {
    const relStoryPath = match[0];
    const absStoryPath = path.join(repoRoot, relStoryPath);
    if (!fs.existsSync(absStoryPath)) {
      return {
        exitCode: EXIT.H1,
        stdout: '',
        stderr: `H1 FAIL: story artefact not found at ${relStoryPath} (slug: ${match[1]})`,
      };
    }
  }

  // ── H2-H9: header-metadata checks ──────────────────────────────────────────
  // If no header-format story reference exists, H2-H9 are not applicable.
  const storyHeaderMatch = STORY_REF_HEADER_RE.exec(content);
  if (!storyHeaderMatch) {
    // gac-s10a2 (owner decision, option b): with no header there is no story to count, so the organisation's minimum cannot be
    // checked. That fails only when the effective minimum is above the platform floor; at the floor the skip is unchanged.
    if (minimums.acceptanceCriteriaMinimum > minimums.floors.acceptanceCriteriaMinimum || minimums.givenWhenThenMinimum > minimums.floors.givenWhenThenMinimum) {
      mark('H2');
      return {
        exitCode: EXIT.H2,
        stdout: '',
        stderr: "H2 FAIL: the definition-of-ready artefact has no story reference header, so the organisation's minimum cannot be checked",
      };
    }
    DOR_CHECKS.slice(1).forEach(skip);
    return {
      exitCode: EXIT.OK,
      stdout: `validate OK: ${gateName} — 0 violations found`,
      stderr: '',
    };
  }

  const relStory = storyHeaderMatch[1];
  const absStory = path.resolve(repoRoot, relStory);
  if (!absStory.startsWith(rootWithSep)) {
    return {
      exitCode: EXIT.SYSTEM,
      stdout: '',
      stderr: 'Error: story header path resolves outside repository root. Path traversal prevented (OWASP A01).',
    };
  }

  let storyContent;
  try {
    storyContent = fs.readFileSync(absStory, 'utf8');
  } catch (_) {
    return {
      exitCode: EXIT.H1,
      stdout: '',
      stderr: `H1 FAIL: story artefact not found at ${relStory}`,
    };
  }

  // ── H2: AC count and Given/When/Then format ─────────────────────────────────
  {
    mark('H2');
    const acMarkers = [];
    const markerRe = /\*\*AC(\d+):\*\*/g;
    let m;
    while ((m = markerRe.exec(storyContent)) !== null) {
      acMarkers.push({ n: parseInt(m[1], 10), pos: m.index });
    }

    if (acMarkers.length < minimums.acceptanceCriteriaMinimum) {
      return {
        exitCode: EXIT.H2,
        stdout: '',
        stderr: `H2 FAIL: minimum ${minimums.acceptanceCriteriaMinimum} ACs required, found ${acMarkers.length}`,
      };
    }

    let gwtCount = 0;
    for (let i = 0; i < acMarkers.length; i++) {
      const start = acMarkers[i].pos;
      const end   = i + 1 < acMarkers.length ? acMarkers[i + 1].pos : storyContent.length;
      const block = storyContent.slice(start, end).toLowerCase();
      if (block.includes('given') && block.includes('when') && block.includes('then')) {
        gwtCount++;
      }
    }
    if (gwtCount < minimums.givenWhenThenMinimum) {
      return {
        exitCode: EXIT.H2,
        stdout: '',
        stderr: `H2 FAIL: fewer than ${minimums.givenWhenThenMinimum} ACs in Given/When/Then format (found ${gwtCount})`,
      };
    }
  }

  // ── H3: test plan existence and AC coverage ─────────────────────────────────
  let tpContent;
  {
    mark('H3');
    const tpHeaderMatch = TESTPLAN_REF_HEADER_RE.exec(content);
    if (!tpHeaderMatch) {
      return {
        exitCode: EXIT.H3,
        stdout: '',
        stderr: 'H3 FAIL: no test plan reference found in DoR (**Test plan reference:** <path>)',
      };
    }

    const relTp = tpHeaderMatch[1];
    const absTp = path.resolve(repoRoot, relTp);
    if (!absTp.startsWith(rootWithSep)) {
      return {
        exitCode: EXIT.SYSTEM,
        stdout: '',
        stderr: 'Error: test plan path resolves outside repository root. Path traversal prevented (OWASP A01).',
      };
    }
    if (!fs.existsSync(absTp)) {
      return {
        exitCode: EXIT.H3,
        stdout: '',
        stderr: `H3 FAIL: test plan not found at ${relTp}`,
      };
    }

    tpContent = fs.readFileSync(absTp, 'utf8');
    const acMarkerRe = /\*\*AC(\d+):\*\*/g;
    let m;
    while ((m = acMarkerRe.exec(storyContent)) !== null) {
      const acLabel = `AC${m[1]}`;
      if (!tpContent.includes(acLabel)) {
        return {
          exitCode: EXIT.H3,
          stdout: '',
          stderr: `H3 FAIL: ${acLabel} not covered in test plan`,
        };
      }
    }
  }

  // ── H4: Out-of-scope section ────────────────────────────────────────────────
  {
    mark('H4');
    const oosSectionRe = /^#{1,3}\s+out[\s-]of[\s-]?scope\s*$/im;
    const oosMatch = oosSectionRe.exec(storyContent);
    if (!oosMatch) {
      return {
        exitCode: EXIT.H4,
        stdout: '',
        stderr: 'H4 FAIL: story has no "Out of Scope" section',
      };
    }

    const bodyStart = oosMatch.index + oosMatch[0].length;
    const nextHeadingMatch = /^#{1,3}\s+/m.exec(storyContent.slice(bodyStart));
    const oosBody    = nextHeadingMatch
      ? storyContent.slice(bodyStart, bodyStart + nextHeadingMatch.index)
      : storyContent.slice(bodyStart);
    const oosTrimmed = oosBody.trim();

    if (!oosTrimmed) {
      return {
        exitCode: EXIT.H4,
        stdout: '',
        stderr: 'H4 FAIL: Out of Scope section body is blank',
      };
    }

    const oosLower = oosTrimmed.toLowerCase();
    if (oosLower === 'n/a' || oosLower === 'none' || oosLower === 'na') {
      return {
        exitCode: EXIT.H4,
        stdout: '',
        stderr: 'H4 FAIL: Out of Scope section is only "N/A" or "None" — populate with explicit constraints',
      };
    }
  }

  // ── H5: Benefit linkage ─────────────────────────────────────────────────────
  {
    mark('H5');
    const blSectionRe = /^#{1,3}\s+benefit[\s-]?linkage\s*$/im;
    const blMatch = blSectionRe.exec(storyContent);
    if (!blMatch) {
      return {
        exitCode: EXIT.H5,
        stdout: '',
        stderr: 'H5 FAIL: story has no "Benefit Linkage" section',
      };
    }

    const bodyStart = blMatch.index + blMatch[0].length;
    const nextHeadingMatch = /^#{1,3}\s+/m.exec(storyContent.slice(bodyStart));
    const blBody    = nextHeadingMatch
      ? storyContent.slice(bodyStart, bodyStart + nextHeadingMatch.index)
      : storyContent.slice(bodyStart);
    const blTrimmed = blBody.trim();

    if (!/M\d+|[Mm]etric/.test(blTrimmed)) {
      return {
        exitCode: EXIT.H5,
        stdout: '',
        stderr: 'H5 FAIL: Benefit Linkage section does not reference a named metric (M[0-9]+ or "Metric")',
      };
    }

    const blLower = blTrimmed.toLowerCase();
    const disqualifyingPhrases = ['technical dependency', 'unblocks', 'needed for'];
    const found = disqualifyingPhrases.find(phrase => blLower.includes(phrase));
    if (found) {
      return {
        exitCode: EXIT.H5,
        stdout: '',
        stderr: `H5 FAIL: Benefit Linkage section describes a technical dependency ("${found}")`,
      };
    }
  }

  // ── H6: Complexity rating ───────────────────────────────────────────────────
  {
    mark('H6');
    if (!/complexity/i.test(storyContent)) {
      return {
        exitCode: EXIT.H6,
        stdout: '',
        stderr: 'H6 FAIL: story has no Complexity Rating section or field',
      };
    }

    if (!/(?:complexity|rating)[^\n]*?(?::[*\s]*|is\s+)[1-3]\b/i.test(storyContent)) {
      return {
        exitCode: EXIT.H6,
        stdout: '',
        stderr: 'H6 FAIL: Complexity rating value must be 1, 2, or 3',
      };
    }

    if (!/scope\s+stability/i.test(storyContent)) {
      return {
        exitCode: EXIT.H6,
        stdout: '',
        stderr: 'H6 FAIL: Scope stability field is missing',
      };
    }
  }

  // ── H7: Review findings ─────────────────────────────────────────────────────
  let rvContent;
  {
    mark('H7');
    const rvHeaderMatch = REVIEW_REF_HEADER_RE.exec(content);
    let relRv = null;
    if (rvHeaderMatch) {
      relRv = rvHeaderMatch[1];
    } else {
      // Fallback: extract review filename from anywhere in DoR content and
      // resolve via the feature's review/ subdirectory
      const reviewFnMatch = /\b([a-zA-Z0-9.-]+-review-\d+\.md)\b/.exec(content);
      if (reviewFnMatch) {
        const featureDir = path.dirname(path.dirname(resolved));
        relRv = path.relative(repoRoot, path.join(featureDir, 'review', reviewFnMatch[1]));
      }
    }
    if (relRv === null) {
      // gstc2: short-track stories skip /review entirely by design (CLAUDE.md's
      // "/test-plan -> /definition-of-ready -> coding agent" path). A DoR that
      // explicitly declares **Track:** short is treated as having no review to
      // check -- H7 passes vacuously. This is opt-in (U26 confirms a DoR with
      // no Track marker and no review artefact still fails exactly as before)
      // and only covers the "no review ran" case -- if a review artefact IS
      // referenced, its content is still checked for HIGH findings regardless
      // of the Track marker (U28).
      const trackMatch = TRACK_HEADER_RE.exec(content);
      const isShortTrack = !!(trackMatch && trackMatch[1].toLowerCase() === 'short');
      if (isShortTrack) {
        skip('H7');
        rvContent = '';
      } else {
        return {
          exitCode: EXIT.H7_THROUGH_H9,
          stdout: '',
          stderr: 'H7 FAIL: no review artefact reference found in DoR (**Review artefact:** <path>)',
        };
      }
    } else {
      const absRv = path.resolve(repoRoot, relRv);
      if (!absRv.startsWith(rootWithSep)) {
        return {
          exitCode: EXIT.SYSTEM,
          stdout: '',
          stderr: 'Error: review artefact path resolves outside repository root. Path traversal prevented (OWASP A01).',
        };
      }
      if (!fs.existsSync(absRv)) {
        return {
          exitCode: EXIT.H7_THROUGH_H9,
          stdout: '',
          stderr: `H7 FAIL: review artefact not found at ${relRv}`,
        };
      }

      rvContent = fs.readFileSync(absRv, 'utf8');
      if (/\|\s*HIGH\b/i.test(rvContent)) {
        return {
          exitCode: EXIT.H7_THROUGH_H9,
          stdout: '',
          stderr: 'H7 FAIL: review artefact contains unresolved HIGH findings',
        };
      }
    }
  }

  // ── H8: Test plan completeness ──────────────────────────────────────────────
  {
    mark('H8');
    if (!/coverage/i.test(tpContent)) {
      return {
        exitCode: EXIT.H7_THROUGH_H9,
        stdout: '',
        stderr: 'H8 FAIL: test plan has no AC coverage section',
      };
    }

    const acMarkerRe = /\*\*AC(\d+):\*\*/g;
    let m;
    while ((m = acMarkerRe.exec(storyContent)) !== null) {
      const acLabel = `AC${m[1]}`;
      if (!tpContent.includes(acLabel)) {
        return {
          exitCode: EXIT.H7_THROUGH_H9,
          stdout: '',
          stderr: `H8 FAIL: ${acLabel} not in test plan coverage section`,
        };
      }
    }
  }

  // ── H8-ext: Schema dependency check ────────────────────────────────────────
  {
    mark('H8-ext');
    const depSectionRe = /^#{1,3}\s+dependencies\s*$/im;
    const depMatch = depSectionRe.exec(storyContent);
    if (!depMatch) skip('H8-ext');
    if (depMatch) {
      const bodyStart  = depMatch.index + depMatch[0].length;
      const nextHeading = /^#{1,3}\s+/m.exec(storyContent.slice(bodyStart));
      const depBody    = nextHeading
        ? storyContent.slice(bodyStart, bodyStart + nextHeading.index)
        : storyContent.slice(bodyStart);
      // Look for an explicit upstream line; fall back to full body
      const upstreamLineMatch = /\bupstream\b[^:\n]*:\s*([^\n]+)/i.exec(depBody);
      const depCheck = upstreamLineMatch
        ? upstreamLineMatch[1].replace(/^\*+\s*/, '').trim().toLowerCase()
        : depBody.trim().toLowerCase();
      const hasUpstreamDeps = depCheck && !depCheck.startsWith('none') && depCheck !== 'n/a';
      if (!hasUpstreamDeps) skip('H8-ext');

      if (hasUpstreamDeps && !/schemadepends/i.test(content)) {
        return {
          exitCode: EXIT.H7_THROUGH_H9,
          stdout: '',
          stderr: 'H8-ext FAIL: story has upstream dependencies but DoR has no schemaDepends: declaration',
        };
      }
    }
  }

  // ── H9: Architecture constraints ────────────────────────────────────────────
  {
    mark('H9');
    const archRe = /^#{1,3}\s+architecture\s+constraints/im;
    const archMatch = archRe.exec(storyContent);
    if (!archMatch) {
      return {
        exitCode: EXIT.H7_THROUGH_H9,
        stdout: '',
        stderr: 'H9 FAIL: story has no Architecture Constraints section',
      };
    }

    const bodyStart  = archMatch.index + archMatch[0].length;
    const nextHeading = /^#{1,3}\s+/m.exec(storyContent.slice(bodyStart));
    const archBody   = nextHeading
      ? storyContent.slice(bodyStart, bodyStart + nextHeading.index)
      : storyContent.slice(bodyStart);
    const archTrimmed = archBody.trim();

    if (!archTrimmed) {
      return {
        exitCode: EXIT.H7_THROUGH_H9,
        stdout: '',
        stderr: 'H9 FAIL: Architecture Constraints section is blank',
      };
    }

    if (!/ADR-\d+|guardrail|constraint/i.test(archTrimmed)) {
      return {
        exitCode: EXIT.H7_THROUGH_H9,
        stdout: '',
        stderr: 'H9 FAIL: Architecture Constraints section does not reference an ADR, guardrail, or named constraint',
      };
    }
  }

  // ── All checks passed ───────────────────────────────────────────────────────
  return {
    exitCode: EXIT.OK,
    stdout: `validate OK: ${gateName} — 0 violations found`,
    stderr: '',
  };
}

module.exports = { validate, _storyNames: storyNames };
