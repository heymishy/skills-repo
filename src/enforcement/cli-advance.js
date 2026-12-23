// cli-advance.js — skills advance: CI-facing pipeline-state write with typed exit codes
// Returns { exitCode, stdout, stderr }. No process.exit(). No subprocess calls.
// Called via require() from bin/skills — satisfies ADR-H7.1 (no child_process spawning).
'use strict';

var fs   = require('fs');
var path = require('path');
var archiveLookup = require('./state-archive-lookup');

// sarm-s2b: a command that changes the state file never acts on a feature that lives only in the archive file,
// and never adds a second copy of a story that is archived under a feature that is still active. The refusal
// writes nothing and never un-archives. The archive file is read only when the feature is missing from the
// active file, or the story is missing from an active feature.
function archivedRefusal(repoRoot, featureSlug, storyId) {
  var message = 'feature ' + featureSlug + ' is archived; its record lives in .github/pipeline-state-archive.json; restore it before changing it';
  try {
    var hit = archiveLookup.findFeature(repoRoot, featureSlug);
    if (!hit) { return null; }
    if (hit.archived) { return message; }
    if (storyId && !findStory(hit.feature, storyId) && archivedStoryUnder(repoRoot, hit.feature.slug, storyId)) { return message; }
  } catch (_) { /* an unreadable archive is a miss, never an error */ }
  return null;
}

function archivedStoryUnder(repoRoot, featureSlug, storyId) {
  var archive = JSON.parse(fs.readFileSync(path.join(repoRoot, '.github', 'pipeline-state-archive.json'), 'utf8'));
  var entries = (archive && Array.isArray(archive.features)) ? archive.features : [];
  return entries.some(function(entry) {
    if (!entry || entry.slug !== featureSlug) { return false; }
    var held = (Array.isArray(entry.completedStories) ? entry.completedStories : []).concat(Array.isArray(entry.stories) ? entry.stories : []);
    return held.some(function(s) { return s && (s.id === storyId || s.slug === storyId); });
  });
}

// Known enum fields and their valid values.
// Fields not listed here accept any string value.
var ENUM_FIELDS = {
  dorStatus:    ['not-started', 'in-progress', 'signed-off'],
  prStatus:     ['none', 'draft', 'open', 'merged'],
  reviewStatus: ['not-started', 'passed', 'has-findings'],
  health:       ['green', 'amber', 'red'],
  track:        ['short', 'standard', 'programme-workstream', 'library'],
};

// Known boolean fields — values must be 'true' or 'false' and are coerced to JS booleans.
var BOOLEAN_FIELDS = [
  'releaseReady',
  'layoutGapsAtMerge',
  'layoutGapsRiskAccepted',
  'gateChecksumVerified',
  'regulated',
  'stalenessFlag',
  'hasInfraTrack',
  'hasMigrationTrack',
];

// Path fields — always stored as strings; integer coercion is skipped (no numeric paths allowed).
var STRING_FIELDS = [
  'infraPlanPath',
  'migrationReviewPath',
];

var USAGE = 'Usage: skills advance <feature-slug> <story-id> <field>=<value>...';

/**
 * Find a story by id/slug within a feature — checks the flat `stories[]`
 * array first, then falls back to epic-nested `epics[].stories[]` (cdg.6/B2
 * epic-nested story bookkeeping). Shared by applyAdvance() below and by
 * cli-gate-advance.js's own journey-sync lookup (css-s4 code-quality finding
 * — this lookup must not be reimplemented a second time independently).
 *
 * @param {object} feature — pipeline-state feature object
 * @param {string} storyId — story id or slug to match
 * @returns {object|undefined} the matched story object, or undefined if not found in either location
 */
function findStory(feature, storyId) {
  var story = (feature.stories || []).find(function(s) {
    return s.id === storyId || s.slug === storyId;
  });
  if (!story) {
    var epics = feature.epics || [];
    for (var ei = 0; ei < epics.length; ei++) {
      var epicStories = epics[ei].stories || [];
      var found = epicStories.find(function(s) {
        return s.id === storyId || s.slug === storyId;
      });
      if (found) { story = found; break; }
    }
  }
  return story;
}

/**
 * Apply a pipeline-state advance mutation to an in-memory state object.
 * Pure function over `state` — no disk I/O. `advance()` below is the thin
 * file-based wrapper that reads/writes disk around this core (wsd-s1).
 *
 * @param {object}   state        — parsed pipeline-state.json object (mutated in place on success)
 * @param {string}   featureSlug  — pipeline-state feature slug
 * @param {string}   storyId      — story id or slug
 * @param {string[]} rawFields    — array of "field=value" strings
 * @returns {{ exitCode: number, stdout: string, stderr: string, state: object, storyWasCreated: boolean }}
 */
function applyAdvance(state, featureSlug, storyId, rawFields) {
  // ── Arg validation ────────────────────────────────────────────────────────
  if (!featureSlug || !storyId || !rawFields || rawFields.length === 0) {
    return { exitCode: 8, stdout: '', stderr: USAGE, state: state, storyWasCreated: false };
  }

  // ── Parse field=value pairs ───────────────────────────────────────────────
  var PROTO_BLOCKED = ['__proto__', 'constructor', 'prototype'];
  var stateUpdate = {};
  for (var i = 0; i < rawFields.length; i++) {
    var raw = rawFields[i];
    var eqIdx = raw.indexOf('=');
    if (eqIdx === -1) {
      return {
        exitCode: 8, stdout: '',
        stderr: 'Invalid argument \'' + raw + '\': expected field=value format. ' + USAGE,
        state: state, storyWasCreated: false,
      };
    }
    var field = raw.slice(0, eqIdx);
    var value = raw.slice(eqIdx + 1);

    // ── Prototype pollution guard (OWASP A03) ─────────────────────────────
    if (PROTO_BLOCKED.indexOf(field) !== -1) {
      return { exitCode: 8, stdout: '', stderr: 'Rejected field name \'' + field + '\': prototype pollution risk.', state: state, storyWasCreated: false };
    }
    // Validate dot-notation depth and segments
    if (field.indexOf('.') !== -1) {
      var parts = field.split('.');
      if (parts.length > 2) {
        return { exitCode: 8, stdout: '', stderr: 'Field \'' + field + '\': only single-level dot-notation (parent.child) is supported.', state: state, storyWasCreated: false };
      }
      for (var pi = 0; pi < parts.length; pi++) {
        if (PROTO_BLOCKED.indexOf(parts[pi]) !== -1) {
          return { exitCode: 8, stdout: '', stderr: 'Rejected field segment \'' + parts[pi] + '\': prototype pollution risk.', state: state, storyWasCreated: false };
        }
      }
    }

    // ── Boolean validation ─────────────────────────────────────────────────
    if (BOOLEAN_FIELDS.indexOf(field) !== -1) {
      if (value !== 'true' && value !== 'false') {
        return {
          exitCode: 8, stdout: '',
          stderr: 'Invalid value \'' + value + '\' for boolean field \'' + field + '\'. Accepted values: true, false',
          state: state, storyWasCreated: false,
        };
      }
    }

    stateUpdate[field] = value;
  }

  // ── Enum validation ───────────────────────────────────────────────────────
  var fields = Object.keys(stateUpdate);
  for (var j = 0; j < fields.length; j++) {
    var f = fields[j];
    var v = stateUpdate[f];
    var allowed = ENUM_FIELDS[f];
    if (allowed !== undefined && allowed.indexOf(v) === -1) {
      return {
        exitCode: 8, stdout: '',
        stderr: 'Invalid value \'' + v + '\' for field \'' + f + '\'. Allowed values: ' + allowed.join(', '),
        state: state, storyWasCreated: false,
      };
    }
  }

  if (!Array.isArray(state.features)) state.features = [];

  // ── Find feature — exit 8 if not found (do NOT create) ───────────────────
  var feature = state.features.find(function(feat) {
    return feat.slug === featureSlug || feat.id === featureSlug;
  });
  if (!feature) {
    return {
      exitCode: 8, stdout: '',
      stderr: 'Feature not found: \'' + featureSlug + '\'. Check pipeline-state.json.',
      state: state, storyWasCreated: false,
    };
  }

  // ── Split fields: feature-scoped (`feature.<field>`) vs story-scoped ──────
  // pcr-s1 (AC3/AC4): only a `feature.<field>` write is a genuine feature-level
  // milestone and bumps `feature.updatedAt`. Plain (story-scoped) fields never
  // touch `feature.updatedAt` — this is what makes two stories in the same
  // feature advancing concurrently produce zero conflict on that shared line.
  var allKeys = Object.keys(stateUpdate);
  var featureKeys = allKeys.filter(function(k) { return k.indexOf('feature.') === 0; });
  var storyKeys = allKeys.filter(function(k) { return k.indexOf('feature.') !== 0; });

  function coerce(key, val) {
    // Integer coercion: bare digit strings become numbers (skipped for STRING_FIELDS — path values stay as strings).
    if (/^\d+$/.test(val) && STRING_FIELDS.indexOf(key) === -1) { val = Number(val); }
    // Boolean coercion: fields in BOOLEAN_FIELDS are coerced from 'true'/'false' strings to booleans.
    // Values are already validated in the parsing loop — only 'true'/'false' can reach here.
    if (BOOLEAN_FIELDS.indexOf(key) !== -1) { val = (val === 'true'); }
    return val;
  }

  // ── Apply feature-scoped fields directly to the feature object ───────────
  if (featureKeys.length > 0) {
    featureKeys.forEach(function(key) {
      var fieldName = key.slice('feature.'.length);
      feature[fieldName] = coerce(key, stateUpdate[key]);
    });
    feature.updatedAt = new Date().toISOString();
  }

  // ── Find or create story entry — only when there are story-scoped fields ─
  // A pure feature-level milestone call (no story-scoped fields) must not
  // create a phantom story entry just because a storyId was passed.
  var story = null;
  var storyWasCreated = false;
  if (storyKeys.length > 0) {
    if (!Array.isArray(feature.stories)) feature.stories = [];
    story = findStory(feature, storyId);
    // Still not found — create a new flat entry. Creation itself stays
    // permitted (CLAUDE.md cdg.6 sanctions it for initial story creation) —
    // only the observability of that path changes below (acv-s1).
    if (!story) {
      story = { id: storyId };
      feature.stories.push(story);
      storyWasCreated = true;
    }

    // ── Apply story-scoped fields (with integer coercion and single-level dot-notation) ─
    storyKeys.forEach(function(key) {
      var val = coerce(key, stateUpdate[key]);
      // Dot-notation: parent.child → story[parent][child]
      if (key.indexOf('.') !== -1) {
        var segs = key.split('.');
        var parent = segs[0];
        var child  = segs[1];
        if (typeof story[parent] !== 'object' || story[parent] === null) {
          story[parent] = {};
        }
        story[parent][child] = val;
      } else {
        story[key] = val;
      }
    });

    // Story-scoped writes stamp the story's own updatedAt automatically —
    // this removes the need for every caller (SKILL.md instruction) to pass
    // it explicitly, and never touches feature.updatedAt. An explicitly
    // passed `updatedAt` field is respected as-is (existing callers/tests
    // may set a specific value on purpose) — auto-stamp only fills the gap
    // when the caller didn't provide one.
    if (storyKeys.indexOf('updatedAt') === -1) {
      story.updatedAt = new Date().toISOString();
    }
  }

  var fieldsStr = Object.keys(stateUpdate).map(function(k) { return k + '=' + stateUpdate[k]; }).join(' ');

  // acv-s1: a no-match storyId silently creating a new flat record read
  // identically to a real update ("Advanced: ..."), masking typos and
  // stale references. Creation stays allowed — only made loudly visible.
  if (storyWasCreated) {
    return {
      exitCode: 0,
      stdout: 'Created NEW story record: ' + featureSlug + '/' + storyId + ' — ' + fieldsStr,
      stderr: 'WARNING: no existing story matched id/slug "' + storyId + '" in feature "' +
        featureSlug + '" (checked flat and epic-nested stories) — a new story record was created instead of updating an existing one. If this was a typo, fix the story id/slug and re-run.',
      state: state, storyWasCreated: true,
    };
  }

  return {
    exitCode: 0,
    stdout: 'Advanced: ' + featureSlug + '/' + storyId + ' — ' + fieldsStr,
    stderr: '',
    state: state, storyWasCreated: false,
  };
}

/**
 * Advance pipeline-state.json fields for a given feature/story.
 * Thin file-I/O wrapper around applyAdvance()'s in-memory mutation core (wsd-s1).
 *
 * @param {string}   featureSlug  — pipeline-state feature slug
 * @param {string}   storyId      — story id or slug
 * @param {string[]} rawFields    — array of "field=value" strings
 * @param {string}   repoRoot     — absolute path to repository root
 * @returns {{ exitCode: number, stdout: string, stderr: string }}
 */
function advance(featureSlug, storyId, rawFields, repoRoot) {
  // ── Path resolution + traversal guard (OWASP A01) ────────────────────────
  var statePath = path.resolve(repoRoot, '.github', 'pipeline-state.json');
  var rootWithSep = repoRoot.endsWith(path.sep) ? repoRoot : repoRoot + path.sep;
  if (!statePath.startsWith(rootWithSep)) {
    return { exitCode: 8, stdout: '', stderr: 'Error: path resolves outside repository root (OWASP A01)' };
  }

  // ── Read current state ────────────────────────────────────────────────────
  var state;
  try {
    state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
  } catch (err) {
    return { exitCode: 8, stdout: '', stderr: 'Failed to read pipeline-state.json: ' + err.message };
  }
  if (!Array.isArray(state.features)) state.features = [];

  var refusal = archivedRefusal(repoRoot, featureSlug, storyId);
  if (refusal) { return { exitCode: 8, stdout: '', stderr: refusal }; }

  var result = applyAdvance(state, featureSlug, storyId, rawFields);
  if (result.exitCode !== 0) {
    return { exitCode: result.exitCode, stdout: result.stdout, stderr: result.stderr };
  }

  // ── Atomic write (temp-file rename) ──────────────────────────────────────
  var tmpPath = statePath + '.tmp';
  try {
    fs.writeFileSync(tmpPath, JSON.stringify(result.state, null, 2) + '\n', 'utf8');
    fs.renameSync(tmpPath, statePath);
  } catch (err) {
    try { fs.unlinkSync(tmpPath); } catch (_) {}
    return { exitCode: 8, stdout: '', stderr: 'Failed to write pipeline-state.json: ' + err.message };
  }

  return { exitCode: result.exitCode, stdout: result.stdout, stderr: result.stderr };
}

/**
 * gac-s17a: save the results of the checks a passing gate ran on the story's own entry, as
 * story.gateChecks[gateName] (the newest run of each gate only). Written through the same read, guard and
 * temporary-file-then-rename steps as advance(); it changes nothing else: not updatedAt of the story, not the feature's.
 *
 * @param {string} featureSlug
 * @param {string} storyId
 * @param {string} gateName   the gate name as given to the command
 * @param {object} entry      { ranAt, ruleVersion, actor, ruleFile?, checks: [{ name, result }] }
 * @param {string} repoRoot
 * @returns {{ ok: boolean, recorded?: boolean, reason?: 'read'|'write'|'refused' }}
 */
function recordGateChecks(featureSlug, storyId, gateName, entry, repoRoot) {
  var PROTO_BLOCKED = ['__proto__', 'constructor', 'prototype'];
  if (!gateName || typeof gateName !== 'string' || PROTO_BLOCKED.indexOf(gateName) !== -1 ||
      !storyId || PROTO_BLOCKED.indexOf(storyId) !== -1 || !entry || typeof entry !== 'object') {
    return { ok: false, reason: 'refused' };
  }
  var statePath = path.resolve(repoRoot, '.github', 'pipeline-state.json');
  var rootWithSep = repoRoot.endsWith(path.sep) ? repoRoot : repoRoot + path.sep;
  if (!statePath.startsWith(rootWithSep)) { return { ok: false, reason: 'refused' }; }

  var state;
  try {
    state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
  } catch (_) {
    return { ok: false, reason: 'read' };
  }
  var feature = state && Array.isArray(state.features) && state.features.find(function(feat) {
    return feat.slug === featureSlug || feat.id === featureSlug;
  });
  var story = feature && findStory(feature, storyId);
  // Nothing to record on (a feature level gate for a story that has no entry): leave the file as it is.
  if (!story) { return { ok: true, recorded: false }; }
  if (typeof story.gateChecks !== 'object' || story.gateChecks === null || Array.isArray(story.gateChecks)) { story.gateChecks = {}; }
  story.gateChecks[gateName] = entry;

  var tmpPath = statePath + '.tmp';
  try {
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2) + '\n', 'utf8');
    fs.renameSync(tmpPath, statePath);
  } catch (_) {
    try { fs.unlinkSync(tmpPath); } catch (__) {}
    return { ok: false, reason: 'write' };
  }
  return { ok: true, recorded: true };
}

module.exports = { advance: advance, applyAdvance: applyAdvance, findStory: findStory, recordGateChecks: recordGateChecks, archivedRefusal: archivedRefusal };
