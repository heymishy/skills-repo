'use strict';
var crypto = require('crypto');

// In-memory store: journeyId → journey object
var _journeys = new Map();

var STAGE_SEQUENCE = [
  'ideate',              // step 1 (optional — may be skipped)
  'discovery',           // step 2a
  'benefit-metric',      // step 2b
  'design',              // step 3
  'definition',          // step 4
  'review',              // step 5 — review before test-plan (review may change story scope)
  'test-plan',           // step 6
  'definition-of-ready'  // step 7
];

// ppc-s1: sentinel for getCaptureTargetState below -- exported so callers
// compare against this constant rather than the hardcoded literal 'NOT_SET',
// which would otherwise be a silent-typo risk with no compile-time signal.
var CAPTURE_TARGET_NOT_SET = 'NOT_SET';

// Optional disk adapter — injected by server.js for persistence.
// When set, createJourney / completeStage / markJourneyComplete persist to disk.
var _diskAdapter = null;
function setDiskAdapter(adapter) { _diskAdapter = adapter; }

// Optional PG adapter — injected by server.js when DATABASE_URL is set.
// Writes are async fire-and-forget; reads come from the in-memory map (loaded at startup).
var _pgAdapter = null;
function setPgAdapter(adapter) { _pgAdapter = adapter; }

// Injectable stub for tests — must throw when not wired per D37.
var _pgAdapterForTesting = null;
function setPgAdapterForTesting(adapter) { _pgAdapterForTesting = adapter; }

function _activePgAdapter() { return _pgAdapterForTesting || _pgAdapter; }

// jpws-s1: per-journeyId write-order chain. createJourney and
// setJourneyFields (and completeStage, setActiveSession) each fire an
// independent, unawaited _pgWrite call for the same journeyId in quick
// succession -- without this chain, two concurrent pool.query() calls to
// the same row have no ordering guarantee, and an earlier, incomplete write
// (e.g. createJourney's own initial write, before tenantId/ownerId are set)
// can commit AFTER a later, correct one, silently reverting fields like
// tenantId back to null. Chaining onto a per-journeyId promise ensures each
// write for a given journey only begins once the previous one for that same
// journey has settled -- writes for DIFFERENT journeys remain fully
// concurrent (a Map entry per journeyId, not one global chain).
var _pgWriteChains = new Map(); // journeyId -> Promise

function _pgWrite(journey) {
  var pg = _activePgAdapter();
  if (!pg) return;
  var journeyId = journey.journeyId;
  var prev = _pgWriteChains.get(journeyId) || Promise.resolve();
  var next = prev.then(function() {
    return pg.saveJourney(journey);
  }).catch(function(err) {
    console.error('[journey-store] PG write error:', err.message);
  });
  _pgWriteChains.set(journeyId, next);
}

/**
 * Create a new journey for a feature slug.
 * @param {string} featureSlug
 * @param {string} [productProfile] — product context profile name (default: 'default')
 * @param {{skipDisk?: boolean}} [opts] — jpor-s1: skipDisk true leaves the journey out of the disk adapter at
 *   creation. For a caller that creates under a placeholder slug and sets the real slug, tenant and product
 *   straight after (setJourneyFields saves it to disk then); a disk save under the placeholder slug would leave
 *   an untagged directory behind that every tenant's dashboard counts. Default behaviour is unchanged.
 * @returns {object} journey object
 */
function createJourney(featureSlug, productProfile, opts) {
  var journeyId = crypto.randomUUID();
  var journey = {
    journeyId:      journeyId,
    featureSlug:    featureSlug,
    // fdn-s1: an optional, editable human-readable label -- featureSlug
    // itself stays the durable identifier (disk paths, pipeline-state keys)
    // and is never mutated by renaming this.
    displayName:    null,
    productProfile: productProfile || 'default',
    activeSkill:    null,
    activeSessionId: null,
    completedStages: [],
    mode:           'feature',
    complete:       false,
    completedAt:    null,
    stories:        [],
    currentStoryIndex: 0,
    sessions:       {},
    flaggedStages:  []
  };
  _journeys.set(journeyId, journey);
  if (_diskAdapter && !(opts && opts.skipDisk)) {
    try { _diskAdapter.saveJourney(journey); } catch (_) {}
  }
  _pgWrite(journey);
  return journey;
}

/**
 * Get a journey by ID.
 * @param {string} journeyId
 * @returns {object|null}
 */
function getJourney(journeyId) {
  return _journeys.get(journeyId) || null;
}

/**
 * Update the active session and skill for a journey.
 * @param {string} journeyId
 * @param {string} sessionId
 * @param {string} skillName
 */
function setActiveSession(journeyId, sessionId, skillName) {
  var journey = _journeys.get(journeyId);
  if (!journey) return;
  journey.activeSessionId = sessionId;
  journey.activeSkill = skillName;
  journey.sessions[sessionId] = skillName;
  _pgWrite(journey);
}

/**
 * Find a journey by its active session ID.
 * @param {string} sessionId
 * @returns {object|null}
 */
function getJourneyBySession(sessionId) {
  for (var journey of _journeys.values()) {
    if (journey.activeSessionId === sessionId) return journey;
  }
  return null;
}

/**
 * frsr-s1 — find a journey by its featureSlug, for resolving which session
 * produced a given completed stage's conversation (see completeStage's
 * sessionId field). If more than one journey shares a featureSlug (e.g. a
 * re-run), the most recently created one wins (later Map insertions are
 * visited last).
 * @param {string} featureSlug
 * @returns {object|null}
 */
/**
 * alrf-s4 — read a journey's durably-saved artefact content back from
 * Postgres (populated by adapters/journey-store-pg.js's saveArtefact() on
 * every stage completion when DATABASE_URL is set -- see routes/skills.js's
 * "Persist artefact content to Postgres so cross-device / post-deploy
 * resume works" comment, wsm.1-era). Local disk is NOT durable across a
 * redeploy on this deployment topology (see decisions.md D3/D4); Postgres
 * already is, and was already being written to -- nothing was reading it
 * back for the feature-index page until this. Returns [] when no pg
 * adapter is wired (local dev, disk-only mode) rather than throwing --
 * callers already treat [] as "nothing found here, keep looking."
 * @param {string} journeyId
 * @returns {Promise<Array<{skill_name: string, artefact_path: string, content: string}>>}
 */
async function getArtefactsForJourney(journeyId) {
  var adapter = _activePgAdapter();
  if (!adapter || !journeyId) return [];
  return adapter.getArtefactsForJourney(journeyId);
}

/**
 * alrf-s10 — hard-delete a journey: removes it from the in-memory store, the
 * durable store (Postgres, when wired -- journey rows + all its artefact
 * rows), and the disk adapter's on-disk record (local-dev-only). Never
 * touches artefacts/<slug>/ on local disk deliberately -- that path is not a
 * durable store on any deployed surface (see decisions.md D3/D4,
 * 2026-07-26-canvas-render-and-story-extraction-fix), so there is nothing
 * real to clean up there beyond what a future redeploy already wipes.
 * @param {string} journeyId
 * @returns {Promise<{deleted: boolean}>}
 */
async function deleteJourney(journeyId) {
  var journey = _journeys.get(journeyId);
  var featureSlug = journey ? journey.featureSlug : null;
  _journeys.delete(journeyId);

  var pgDeleted = false;
  var adapter = _activePgAdapter();
  if (adapter && adapter.deleteJourney) {
    var pgResult = await adapter.deleteJourney(journeyId);
    pgDeleted = !!(pgResult && pgResult.deleted);
  }

  var diskDeleted = false;
  if (_diskAdapter && featureSlug && _diskAdapter.deleteJourney) {
    try {
      var diskResult = _diskAdapter.deleteJourney(featureSlug);
      diskDeleted = !!(diskResult && diskResult.deleted);
    } catch (_) {}
  }

  return { deleted: !!journey || pgDeleted || diskDeleted };
}

function getJourneyByFeatureSlug(featureSlug) {
  var match = null;
  for (var journey of _journeys.values()) {
    if (journey.featureSlug === featureSlug) match = journey;
  }
  return match;
}

// oiso-s2: every journey with this name, oldest first, for lookups that must pick by tenant.
function getJourneysByFeatureSlug(featureSlug) {
  return Array.from(_journeys.values()).filter(function(journey) { return journey.featureSlug === featureSlug; });
}

/**
 * ppc-s1 (AC1, AC6, AC7) — deliberately NOT a reuse of getJourneyByFeatureSlug
 * above, which has no tenant filtering at all (confirmed cross-tenant leak
 * risk, decisions.md 2026-10-21 ARCHITECTURE entry). Requires BOTH tenantId
 * AND productId to be truthy and match.
 * @param {string} tenantId
 * @param {string} productId
 * @param {string} featureSlug
 * @returns {object|null}
 */
function getJourneyByTenantProductSlug(tenantId, productId, featureSlug) {
  // SECURITY: do not remove -- createJourney() never sets tenantId/productId
  // at creation time (only setJourneyFields() does, later), so any
  // not-yet-scoped journey has both as undefined. Without this guard, a
  // caller bug upstream (e.g. an auth-middleware regression passing
  // undefined tenantId/productId through) would match that unscoped
  // journey via undefined === undefined -- a real access-control bypass,
  // not just a cosmetic double-null dedup nicety. Fail closed here.
  if (!tenantId || !productId) return null;
  var match = null;
  for (var journey of _journeys.values()) {
    if (journey.featureSlug === featureSlug && journey.tenantId === tenantId && journey.productId === productId) {
      match = journey;
    }
  }
  return match;
}

/**
 * ppc-s1 (AC1) — "DoD-complete" is this repo's own existing signal: a
 * completedStages entry whose skillName is the literal string
 * 'definition-of-done'. Not a new field.
 * @param {object} journey
 * @returns {boolean}
 */
function isDodComplete(journey) {
  if (!journey || !Array.isArray(journey.completedStages)) return false;
  return journey.completedStages.some(function(cs) { return cs.skillName === 'definition-of-done'; });
}

/**
 * ppc-s1 (AC2, AC4) — looks up a stored capture target for one AC id within
 * a journey's own captureTargets array (never undefined/null/throws).
 * @param {Array<{acId:string,url:string,selector:string}>} captureTargets
 * @param {string} acId
 * @returns {{acId:string,url:string,selector:string}|'NOT_SET'}
 */
function getCaptureTargetState(captureTargets, acId) {
  var targets = captureTargets || [];
  var match = targets.find(function(t) { return t.acId === acId; });
  return match || CAPTURE_TARGET_NOT_SET;
}

/**
 * ppc-s1 (AC2) — one-time manual target entry per AC. Stores/replaces
 * (never duplicates) a {acId, url, selector} entry on the journey's own
 * captureTargets array.
 * @param {string} journeyId
 * @param {string} acId
 * @param {string} url
 * @param {string} selector
 */
function setCaptureTarget(journeyId, acId, url, selector) {
  var journey = _journeys.get(journeyId);
  if (!journey) return;
  if (!Array.isArray(journey.captureTargets)) journey.captureTargets = [];
  var idx = journey.captureTargets.findIndex(function(t) { return t.acId === acId; });
  var entry = { acId: acId, url: url, selector: selector };
  if (idx === -1) {
    journey.captureTargets.push(entry);
  } else {
    journey.captureTargets[idx] = entry;
  }
  if (_diskAdapter) {
    try { _diskAdapter.saveJourney(journey); } catch (_) {}
  }
  _pgWrite(journey);
}

/**
 * Record a completed stage on the journey.
 * @param {string} journeyId
 * @param {string} skillName
 * @param {string} artefactPath
 * @param {{ costUsd?: number, model?: string, input_tokens?: number, output_tokens?: number }} [usageSummary]
 * @param {string} [sessionId] — frsr-s1: the session that produced this stage's
 *   conversation, so a later "resume conversation" link can resolve which
 *   /skills/:skillName/sessions/:sessionId/chat to point at. Optional so
 *   existing callers that don't have a sessionId in scope are unaffected.
 */
function completeStage(journeyId, skillName, artefactPath, usageSummary, sessionId) {
  var journey = _journeys.get(journeyId);
  if (!journey) return;
  var entry = { skillName: skillName, artefactPath: artefactPath, completedAt: new Date().toISOString() };
  if (sessionId) entry.sessionId = sessionId;
  if (usageSummary && usageSummary.costUsd != null) {
    entry.costUsd  = usageSummary.costUsd;
    entry.model    = usageSummary.model    || null;
    entry.inputTokens  = usageSummary.input_tokens  || 0;
    entry.outputTokens = usageSummary.output_tokens || 0;
  }
  journey.completedStages.push(entry);
  var diskEntry = { status: 'complete', artefactPath: artefactPath, completedAt: entry.completedAt };
  if (entry.costUsd != null) {
    diskEntry.costUsd      = entry.costUsd;
    diskEntry.model        = entry.model;
    diskEntry.inputTokens  = entry.inputTokens;
    diskEntry.outputTokens = entry.outputTokens;
  }
  if (_diskAdapter) {
    try { _diskAdapter.updateStage(journey.featureSlug, skillName, diskEntry); } catch (_) {}
    // ep1-s4: updateStage() only ever touches disk's own separate .stages
    // object -- it never had a way to reflect this in-memory completedStages
    // array push. Every consumer that reads a journey via listJourneys()
    // (disk-backed when _diskAdapter is wired, which is unconditional in
    // server.js) was seeing completedStages frozen at whatever it was at
    // journey creation -- confirmed empirically to always be []. A full
    // saveJourney() of the current in-memory journey (already carries the
    // correct completedStages) is the same reliable pattern createJourney()
    // itself already uses; this just extends it to every subsequent
    // completeStage() call too.
    try { _diskAdapter.saveJourney(journey); } catch (_) {}
  }
  _pgWrite(journey);
}

/**
 * res-s1 (AC3) — update a specific completedStages entry's sessionId after
 * a reopen creates a fresh session for it. Only sessionId changes; the
 * entry's skillName, artefactPath, and completedAt are left untouched, so
 * a later reopen of the same stage can use the cheap existing-session path
 * instead of creating another fresh session every time.
 * @param {string} journeyId
 * @param {string} skillName
 * @param {string} sessionId
 */
function updateCompletedStageSessionId(journeyId, skillName, sessionId) {
  var journey = _journeys.get(journeyId);
  if (!journey) return;
  var entry = (journey.completedStages || []).find(function(cs) { return cs.skillName === skillName; });
  if (!entry) return;
  entry.sessionId = sessionId;
  journey.sessions[sessionId] = skillName;
  if (_diskAdapter) {
    try { _diskAdapter.updateStage(journey.featureSlug, skillName, { sessionId: sessionId }); } catch (_) {}
  }
  _pgWrite(journey);
}

/**
 * Get the next stage after the given stage name.
 * @param {string} currentStage
 * @returns {string|null}
 */
function getNextStage(currentStage) {
  var idx = STAGE_SEQUENCE.indexOf(currentStage);
  if (idx === -1 || idx === STAGE_SEQUENCE.length - 1) return null;
  return STAGE_SEQUENCE[idx + 1];
}

/**
 * css-s3 (Task 7, Critical review finding): true only when `stage` is one
 * of the 8 outer-loop stage names this journey model actually represents
 * (STAGE_SEQUENCE). pipeline-state.json's own feature-level `stage` schema
 * enum is far broader (23 values spanning inner-loop gate names like
 * `branch-complete` and other-track stages); the story-level `stage` field
 * this conflict path actually writes has no enum constraint at all, so the
 * real value space is wider still -- `infra-plan`/`schema-migration-review`
 * are free-form session.skillName literals used elsewhere in journey.js's
 * own trace-emission guards, not schema-enum members (correction, 2026-10-25
 * review). A cross-surface conflict resolved to a value outside
 * STAGE_SEQUENCE cannot be meaningfully reassigned onto a journey's own
 * session.skillName, since getNextStage() would silently return null
 * (treated as "journey complete") and infra-plan/schema-migration-review's
 * own trace-emission guards would fire using fields
 * (session.infraPlanPath/session.migrationReviewPath) this session never
 * actually populated. Distinguishes "not in the sequence at all" from
 * getNextStage()'s own, different null meaning ("last stage in the
 * sequence, nothing comes after").
 * @param {string} stage
 * @returns {boolean}
 */
function isKnownStage(stage) {
  return STAGE_SEQUENCE.indexOf(stage) !== -1;
}

/**
 * css-s4: finds the highest-index STAGE_SEQUENCE member present in a
 * journey's own completedStages array -- the journey's own "current
 * representable stage" for cross-surface conflict comparison purposes.
 * Order-independent (scans the whole array, not just the last entry) --
 * completedStages' own array order is insertion order, not guaranteed to
 * track STAGE_SEQUENCE order (e.g. a regression/reopen could insert an
 * earlier stage's entry after a later one). Ignores any completedStages
 * entry whose skillName is outside STAGE_SEQUENCE entirely (e.g. an
 * inner-loop gate name) rather than throwing or false-matching.
 * @param {{completedStages?: Array<{skillName: string}>}|null} journey
 * @returns {string|null}
 */
function getLatestKnownStage(journey) {
  if (!journey || !Array.isArray(journey.completedStages)) return null;
  var latestIdx = -1;
  var latestStage = null;
  journey.completedStages.forEach(function(cs) {
    var idx = STAGE_SEQUENCE.indexOf(cs && cs.skillName);
    if (idx > latestIdx) { latestIdx = idx; latestStage = cs.skillName; }
  });
  return latestStage;
}

/**
 * res-s4: every stage after currentStage in STAGE_SEQUENCE — the single
 * ordering source, reused rather than a second hardcoded list (named
 * anti-pattern, previously caught in dtra-s1/dspw-s1).
 * @param {string} currentStage
 * @returns {string[]}
 */
function getDownstreamStages(currentStage) {
  var idx = STAGE_SEQUENCE.indexOf(currentStage);
  if (idx === -1) return [];
  return STAGE_SEQUENCE.slice(idx + 1);
}

/**
 * ep3-s1: true if `stage` appears strictly after `earlierStage` in
 * STAGE_SEQUENCE -- reuses getDownstreamStages rather than a second
 * hardcoded stage-order list (the same anti-pattern res-s4 already
 * avoided once in this codebase for materiality flagging). An unknown
 * `earlierStage`, or `stage === earlierStage`, both correctly return
 * false (getDownstreamStages returns [] for an unrecognised stage, and
 * never includes the stage itself).
 * @param {string} earlierStage
 * @param {string} stage
 * @returns {boolean}
 */
function isStrictlyLaterStage(earlierStage, stage) {
  return getDownstreamStages(earlierStage).indexOf(stage) !== -1;
}

/**
 * ep3-s1 (AC2): reset a journey's active stage back to targetStage and
 * remove completedStages entries for targetStage and everything
 * downstream of it. A stage is "incomplete" by this codebase's own
 * existing definition (absent from completedStages) -- no new field is
 * introduced. Underlying session/artefact files on disk are left
 * untouched (ADR-023: disk remains canonical; this only changes what the
 * journey model currently considers done). Stages BEFORE targetStage are
 * never touched. Also clears activeSessionId (see inline comment below
 * for why this is always safe) so post-regression navigation lands on a
 * fresh session for the new activeSkill instead of a stale, invalidated one.
 * @param {string} journeyId
 * @param {string} targetStage
 * @returns {{invalidatedStages: string[]}}
 */
function regressToStage(journeyId, targetStage) {
  var journey = _journeys.get(journeyId);
  if (!journey) return { invalidatedStages: [] };
  var toInvalidate = [targetStage].concat(getDownstreamStages(targetStage));
  var invalidatedSet = new Set(toInvalidate);
  journey.completedStages = (journey.completedStages || []).filter(function(cs) {
    return !invalidatedSet.has(cs.skillName);
  });
  journey.activeSkill = targetStage;
  // ep3-s1 bug fix (found live by Task 4's own E2E test): regressing away
  // from the current stage must also clear activeSessionId. A regression is
  // only valid when targetStage is strictly earlier than the journey's OLD
  // activeSkill (enforced by the route handler before this is ever called),
  // so activeSessionId -- set together with the old activeSkill by
  // setActiveSession -- always belongs to a now-invalidated stage. Leaving
  // it set made handleGetJourneyById's own "done session" fast-path
  // (kcrs-s1) bounce a post-regression user straight back into the stale,
  // now-incomplete session instead of anywhere reflecting the regression.
  journey.activeSessionId = null;
  if (_diskAdapter) {
    try { _diskAdapter.saveJourney(journey); } catch (_) {}
  }
  _pgWrite(journey);
  return { invalidatedStages: toInvalidate };
}

/**
 * Get the list of stories for a journey (ougl.6).
 * @param {string} journeyId
 * @returns {Array}
 */
function getJourneyStories(journeyId) {
  var journey = _journeys.get(journeyId);
  if (!journey) return [];
  return journey.stories || [];
}

/**
 * Advance to the next story in the journey (ougl.6).
 * @param {string} journeyId
 * @returns {string|null} next story slug or null if all done
 */
function advanceToNextStory(journeyId) {
  var journey = _journeys.get(journeyId);
  if (!journey) return null;
  journey.currentStoryIndex = (journey.currentStoryIndex || 0) + 1;
  var stories = journey.storyList || journey.stories || [];
  if (journey.currentStoryIndex >= stories.length) return null;
  return stories[journey.currentStoryIndex];
}

/**
 * Set the story list for per-story routing (ougl.6).
 * @param {string} journeyId
 * @param {string[]} storyList
 */
function setStoryList(journeyId, storyList) {
  var journey = _journeys.get(journeyId);
  if (!journey) return;
  journey.storyList = storyList;
  journey.mode = 'story';
  journey.currentStoryIndex = 0;
}

/**
 * Get the current story slug for per-story routing (ougl.6).
 * @param {string} journeyId
 * @returns {string|null}
 */
function getCurrentStory(journeyId) {
  var journey = _journeys.get(journeyId);
  if (!journey) return null;
  var list = journey.storyList || journey.stories || [];
  if (journey.currentStoryIndex >= list.length) return null;
  return list[journey.currentStoryIndex] || null;
}

/**
 * Mark journey as complete (ougl.7).
 * Idempotent — safe to call multiple times.
 * @param {string} journeyId
 */
function markJourneyComplete(journeyId) {
  var journey = _journeys.get(journeyId);
  if (!journey || journey.complete) return;
  journey.complete = true;
  journey.completedAt = new Date().toISOString();
}

/**
 * List all journeys — from disk if adapter is set, otherwise from in-memory map.
 * D37: throws when neither disk nor PG adapter is configured AND the in-memory map
 * is empty. This surfaces misconfiguration early (test isolation guard).
 * @param {string} [repoRoot]
 * @returns {object[]}
 */
function listJourneys(repoRoot) {
  if (_diskAdapter) {
    try { return _diskAdapter.listJourneys(repoRoot); } catch (_) {}
  }
  var inMem = Array.from(_journeys.values());
  if (!_activePgAdapter() && inMem.length === 0) {
    throw new Error('Adapter not wired: listJourneys. Call setDiskAdapter() or setPgAdapter() before use.');
  }
  return inMem;
}

/**
 * Load all journeys from disk into the in-memory store.
 * Called once at server startup after setDiskAdapter().
 * Journeys already in memory are skipped (startup only).
 * @param {string} [repoRoot]
 */
function loadAllFromDisk(repoRoot) {
  if (!_diskAdapter) return;
  var all;
  try { all = _diskAdapter.listJourneys(repoRoot); } catch (_) { return; }
  all.forEach(function(diskJourney) {
    if (!diskJourney.journeyId || _journeys.has(diskJourney.journeyId)) return;
    // Merge disk fields into a full in-memory journey object
    var journey = {
      journeyId:         diskJourney.journeyId,
      featureSlug:       diskJourney.featureSlug,
      productProfile:    diskJourney.productProfile || 'default',
      activeSkill:       diskJourney.currentStage || null,
      activeSessionId:   null,
      completedStages:   [],
      mode:              'feature',
      complete:          false,
      completedAt:       null,
      stories:           [],
      currentStoryIndex: 0,
      sessions:          {},
      ownerId:           diskJourney.ownerId  || null,
      tenantId:          diskJourney.tenantId || null
    };
    // Rebuild completedStages from disk stages
    var stages = diskJourney.stages || {};
    Object.keys(stages).forEach(function(stageName) {
      var s = stages[stageName];
      if (s.status === 'complete') {
        var _entry = { skillName: stageName, artefactPath: s.artefactPath || null, completedAt: s.completedAt || null };
        if (s.costUsd != null)  { _entry.costUsd = s.costUsd; _entry.model = s.model || null; _entry.inputTokens = s.inputTokens || 0; _entry.outputTokens = s.outputTokens || 0; }
        journey.completedStages.push(_entry);
      }
    });
    _journeys.set(journey.journeyId, journey);
  });
}

/**
 * Persist an arbitrary field update to the journey (e.g. clarifyDone, estimateDone).
 * Mutates the in-memory journey and flushes to disk if a disk adapter is set.
 * @param {string} journeyId
 * @param {object} fields — key/value pairs to merge onto the journey
 */
function setJourneyFields(journeyId, fields) {
  var journey = _journeys.get(journeyId);
  if (!journey) return;
  Object.assign(journey, fields);
  if (_diskAdapter) {
    try { _diskAdapter.saveJourney(journey); } catch (_) {}
  }
  _pgWrite(journey);
}

/**
 * Load all journeys from Postgres into the in-memory store.
 * Called once at server startup after setPgAdapter().
 * @returns {Promise<void>}
 */
async function loadAllFromPg() {
  var pg = _activePgAdapter();
  if (!pg) return;
  var rows;
  try { rows = await pg.listJourneys(); } catch (err) {
    console.error('[journey-store] loadAllFromPg error:', err.message);
    return;
  }
  rows.forEach(function(row) {
    if (!row.journeyId || _journeys.has(row.journeyId)) return;
    _journeys.set(row.journeyId, Object.assign({
      activeSessionId:   null,
      mode:              'feature',
      complete:          false,
      completedAt:       null,
      stories:           [],
      currentStoryIndex: 0,
      sessions:          {},
      productProfile:    'default'
    }, row));
  });
}

/**
 * Reset all state (test helper — also clears PG stub state).
 */
function _clear() {
  _journeys.clear();
}

/** Clear in-memory map (test helper, preserves adapter wiring). */
function _clearForTesting() {
  _journeys.clear();
  _pgWriteChains.clear();
}

module.exports = {
  createJourney,
  getJourney,
  setActiveSession,
  getJourneyBySession,
  getJourneyByFeatureSlug,
  getJourneysByFeatureSlug,
  getJourneyByTenantProductSlug,
  isDodComplete,
  getCaptureTargetState,
  setCaptureTarget,
  CAPTURE_TARGET_NOT_SET,
  getArtefactsForJourney,
  deleteJourney,
  completeStage,
  updateCompletedStageSessionId,
  getNextStage,
  isKnownStage,
  getLatestKnownStage,
  getDownstreamStages,
  isStrictlyLaterStage,
  regressToStage,
  getJourneyStories,
  advanceToNextStory,
  setStoryList,
  getCurrentStory,
  markJourneyComplete,
  setDiskAdapter,
  loadAllFromDisk,
  setPgAdapter,
  setPgAdapterForTesting,
  loadAllFromPg,
  listJourneys,
  setJourneyFields,
  _clear,
  _clearForTesting
};
