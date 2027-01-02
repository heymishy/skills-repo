'use strict';
/**
 * skills.js — Route handlers for skill launcher endpoints (wuce.13)
 *
 * Routes:
 *   GET  /api/skills
 *   POST /api/skills/:name/sessions
 *   POST /api/skills/:name/sessions/:id/answers
 *
 * Auth: session.accessToken required (NOT_AUTHENTICATED → 401).
 * Licence: Copilot licence checked via validateLicence (NO_COPILOT_LICENCE → 403).
 * Security: path traversal blocked on skill names; answers sanitised before use.
 *
 * Handler naming convention mirrors the rest of web-ui/routes/:
 *   handleGetSkills, handlePostSession, handlePostAnswer
 */

const path   = require('path');
const fs     = require('fs');
const crypto = require('crypto');

const sessionStore = require('../../session-store');

var _productContextAdapter = require('../product-context-adapter'); // psh-s5 D37
var _standardsAdapter = require('../standards-adapter'); // psh-s10 D37

const { listAvailableSkills, validateSkillName } = require('../../adapters/skill-discovery');
const { extractQuestions, extractSections } = require('../../skill-content-adapter');
const { sanitiseAnswer }    = require('../../answer-sanitiser');
const { requireNonViewer } = require('../middleware/require-non-viewer');
const { validateLicence }   = require('../../adapters/copilot-licence');
const sessionManager        = require('../../modules/session-manager');
const { validateArtefactPath } = require('../../artefact-path-validator');
const { commitArtefact }       = require('../../scm-adapter');
const _journeyStore            = require('../modules/journey-store'); // ougl.4
const _csrf                    = require('../middleware/csrf'); // rcfc-s1 Task 2
const { extractSignalContext, formatSignalPriorArtefact } = require('../utils/signal-context'); // ep2-s2

var { createLogger: _createPinoLogger } = require('../logger');
var _pinoLogger = _createPinoLogger();
// sstr-s1 -- test seam: the default test-mode pino destination is a no-op
// sink (src/web-ui/logger.js), so tests asserting on emitted log events
// (e.g. sse_retry_succeeded) need to swap in a real logger writing to a
// capturable destination for the duration of one test.
function _setPinoLogger(logger) { _pinoLogger = logger; }

const MAX_ANSWER_LENGTH = 1000;

// AC5 — exact message returned to client when licence is absent
const NO_LICENCE_MSG = 'No active Copilot licence found for this account. Please visit https://github.com/features/copilot to activate.';

// In-memory store for active sessions (answer accumulator).
// Key: sessionId (UUID), value: { skillName, sessionPath, questions, answers }
// Scoped to process lifetime; orphaned sessions cleaned up by session-manager on restart.
const _sessionStore = new Map();

// npwe-s1 -- shared sidebar products summary, same helper products.js's own
// dashboard/product-view pages and journey.js's handleGetJourney already
// call (pan-s1). Required at top level: products.js does not require this
// module (skills.js) at its own top level (only lazily, inside function
// bodies, e.g. its `require('./skills')._getHtmlSessionsBulk` seam) so this
// does not introduce a circular require.
var _getProductsNavSummary = require('./products').getProductsNavSummary;

// npwe-s1 / D37 -- injectable Postgres pool for this module's own nav-
// products resolution. skills.js's 13 target render call sites had zero
// pool access before this story (confirmed by audit); rather than thread
// `pool` through server.js's 13 per-route dispatch call sites (a second
// file's signature change this story would otherwise leave unnamed), this
// mirrors mtrr-s1's export-data-source.js precedent: a module-level pool
// reference wired once at startup. Stub throws when unwired (D37 rule 1) --
// see decisions.md ARCH entry (npwe-s1) for why every call site below wraps
// this in try/catch rather than letting an unwired pool break the page
// render: skills.js has ~13 call sites and hundreds of pre-existing tests
// that render these pages with no pool wired at all, and Products-sidebar
// enrichment is additive/optional (matches pan-s1's own AC5 contract --
// renderProductsSection() already renders nothing when `products` is
// undefined).
let _npweDbPool = null;
function setDbPool(pool) { _npweDbPool = pool; }
function getDbPool() {
  if (!_npweDbPool) {
    throw new Error('Adapter not wired: database pool not wired. Call setDbPool() with a real Pool before use.');
  }
  return _npweDbPool;
}

/**
 * npwe-s1 -- shared nav-products context for skill-chat-session pages.
 * Calls getProductsNavSummary(pool, tenantId) exactly once (NFR: no N+1),
 * then resolves activeProductId from the session's linked journey -- reusing
 * _journeyStore.getJourney(journeyId).productId, the SAME field
 * products.js's handlePostProductFeature already writes via
 * setJourneyFields(journeyId, {..., productId}) and journey.js's own
 * `/journey` handler already reads (`journeys.filter(j => j.productId ==
 * null)`) -- no new Postgres query needed for this part, and no second
 * products-list data-fetch pattern invented (see decisions.md ARCH entry).
 * Degrades to `{}` (no sidebar rendered -- renderProductsSection() already
 * treats `products: undefined` as "render nothing", pan-s1 AC5) on an
 * unwired pool or any lookup failure -- this is read-only nav enrichment,
 * never allowed to break the underlying page render.
 * @param {object} req
 * @param {string} [sessionId] - resolves activeProductId via this session's
 *   linked journey (session.journeyId, the same field handleGetChatHtml/
 *   _renderChatPage already read for the stage navigator). Omit for pages
 *   with no session context (e.g. the Run a Skill list).
 * @returns {Promise<{products?: Array, activeProductId?: (string|null), noProductJourneyCount?: number}>}
 */
async function _getSkillsNavContext(req, sessionId) {
  try {
    var pool = getDbPool();
    var tenantId = req && req.session && req.session.tenantId;
    var navSummary = await _getProductsNavSummary(pool, tenantId);
    var activeProductId = null;
    if (sessionId) {
      var _navSession = _sessionStore.get(sessionId);
      var journeyId = _navSession ? _navSession.journeyId : null;
      if (journeyId) {
        var journey = _journeyStore.getJourney(journeyId);
        activeProductId = (journey && journey.productId != null) ? journey.productId : null;
      }
    }
    return {
      products: navSummary.products,
      activeProductId: activeProductId,
      noProductJourneyCount: navSummary.noProductJourneyCount
    };
  } catch (_) {
    return {};
  }
}

// wsm.1 — injectable disk session writer. Default stub throws so misconfiguration is visible.
// Wire in server.js startup via setSessionStore(require('./adapters/session-store')).
var _diskSessionWriter = {
  write: function() {
    throw new Error('Adapter not wired: sessionStore. Call setSessionStore() before use.');
  },
  read: function() { return null; },
  list: function() { return []; },
  loadSessions: function() {}
};
/**
 * Replace the disk session writer adapter (for testing and production wiring).
 * @param {{ write: function, read: function, list: function, loadSessions: function }} store
 */
function setSessionStore(store) { _diskSessionWriter = store; }

// Injectable Redis adapter for skill session persistence across Fly.io deploys.
// Wire via setSkillSessionRedisAdapter(require('./adapters/skill-session-redis')).
var _skillSessionRedis = null;
function setSkillSessionRedisAdapter(adapter) { _skillSessionRedis = adapter; }

/**
 * Read compact session data from Redis. Returns null if not found, absent adapter, or done.
 * The returned object has turns + runtime state but NO systemPrompt (stripped on write to save
 * space — system prompt is rebuilt via registerHtmlSession on restore).
 * @param {string} sessionId
 * @returns {Promise<object|null>}
 */
async function readSessionFromRedis(sessionId) {
  if (!_skillSessionRedis) return null;
  var data;
  try { data = await _skillSessionRedis.read(sessionId); } catch (_) { return null; }
  if (!data || data.done) return null;
  return data;
}

// wusl-s2: fields deliberately excluded from the Redis restore merge below.
// systemPrompt/contextFiles/precomputedStep1 are never actually present in
// redisData in real usage (skill-session-redis.js's own _sanitise() strips
// them before every write -- they're large and cheaply rebuilt fresh by
// registerHtmlSession instead of round-tripped), so excluding them here is
// belt-and-suspenders, not load-bearing. accessToken is excluded
// defensively -- it should never be present on a skill session at all.
var _REDIS_RESTORE_DENYLIST = ['accessToken', 'systemPrompt', 'contextFiles', 'precomputedStep1'];

/**
 * Merge ALL runtime state from Redis compact data onto an already-registered
 * session. Call after registerHtmlSession so the session has a fresh
 * systemPrompt, then call this to restore the conversation history and
 * every other piece of accumulated state (canvas markers, condition items,
 * story-map/section-confirmation progress, etc.).
 *
 * wusl-s2: previously copied only a hardcoded 8-field allowlist
 * (artefactContent/artefactPath/done/usage/_artefactBuffer/
 * _artefactInProgress/_slugBuffer/assumptionCards), silently dropping every
 * other stateful session field on restore -- canvasBlocks (ideate canvas),
 * conditionItems (conditions sidebar), dynamicQuestions/sectionDrafts/
 * pendingConfirmation/pendingSectionDraft/currentSectionIndex (definition
 * story-map flow), modelResponses, auditLog were all silently lost on a
 * restore even though the write side (skill-session-redis.js) already
 * persisted them correctly. This denylist-based approach restores
 * everything Redis actually has, so any future story's new session field
 * is restored automatically -- no allowlist to remember to update.
 *
 * @param {string} sessionId
 * @param {object} redisData
 * @returns {boolean} true if merge succeeded
 */
function mergeRedisSessionData(sessionId, redisData) {
  var session = _sessionStore.get(sessionId);
  if (!session || !redisData) return false;
  Object.keys(redisData).forEach(function(k) {
    if (_REDIS_RESTORE_DENYLIST.indexOf(k) !== -1) return;
    if (redisData[k] !== undefined) session[k] = redisData[k];
  });
  return true;
}

/**
 * wusl-s1 -- Look up a skill session, falling back to Redis on an in-memory
 * cache miss (e.g. a redeploy replaced the process since this session was
 * last written). Extracted from handleGetChatHtml's own inline logic (the
 * one place this restore sequence was already correctly built) so every
 * other handler that reads a skill session gets the same resilience,
 * instead of only the initial chat-page load.
 * @param {string} sessionId
 * @returns {Promise<object|null>}
 */
async function _getSessionOrRestore(sessionId) {
  var session = _sessionStore.get(sessionId);
  if (session) return session;
  var _redisData = await readSessionFromRedis(sessionId);
  if (!_redisData) return null;
  registerHtmlSession(sessionId, _redisData.sessionPath, _redisData.skillName, { featureSlug: _redisData.featureSlug });
  mergeRedisSessionData(sessionId, _redisData);
  // journeyId is not in mergeRedisSessionData's stateFields -- restore explicitly
  var _restored = _sessionStore.get(sessionId);
  if (_restored && _redisData.journeyId) _restored.journeyId = _redisData.journeyId;
  return _restored;
}

/**
 * Prune skill sessions from _sessionStore that have not been updated within SESSION_MAX_AGE_DAYS.
 * Call once at server startup (sets a recurring hourly interval).
 * Safe to call in tests — no-ops if _sessionStore is empty.
 */
function startSessionEviction() {
  var maxAgeMs = parseInt(process.env.SESSION_MAX_AGE_DAYS || '7', 10) * 86400000;
  setInterval(function() {
    var cutoff = Date.now() - maxAgeMs;
    var evicted = 0;
    _sessionStore.forEach(function(session, sid) {
      var updated = session.lastUpdated ? new Date(session.lastUpdated).getTime() : 0;
      if (updated && updated < cutoff) {
        _sessionStore.delete(sid);
        evicted++;
      }
    });
    if (evicted > 0) {
      console.info(JSON.stringify({ event: 'skill_sessions_evicted', count: evicted }));
    }
  }, 3600000); // hourly sweep
}

// Audit logger — replaced via setLogger() in tests and production bootstrap.
// Never log answer content (ADR-009).
let _logger = {
  info:  function(evt, data) { process.stdout.write('[skills-route] ' + evt + (data ? ' ' + JSON.stringify(data) : '') + '\n'); },
  warn:  function(msg)       { process.stderr.write('[skills-route] WARN ' + msg + '\n'); },
  error: function(msg)       { process.stderr.write('[skills-route] ERROR ' + msg + '\n'); }
};

function setLogger(logger) { _logger = logger; }

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Resolve the repository root used by listAvailableSkills. */
function _getRepoPath() {
  return process.env.CLAUDE_REPO_PATH || process.env.COPILOT_REPO_PATH || path.resolve(__dirname, '../../..');
}

// tht-s1: the root the artefact auto-save writes under (the artefact file, the metrics write and the commit's working
// directory all derive from it). SKILLS_ARTEFACT_SAVE_ROOT exists only so tests can point those writes at a temporary
// directory; it is deliberately separate from CLAUDE_REPO_PATH, which also decides where skills content is read from.
// Unset, it is exactly _getRepoPath().
function _artefactSaveRoot() {
  return process.env.SKILLS_ARTEFACT_SAVE_ROOT || _getRepoPath();
}

/**
 * Return questions for a named skill by reading its SKILL.md.
 * Returns [] when the skill or file cannot be found.
 */
function _getQuestionsForSkill(skillName) {
  var repoPath = _getRepoPath();
  var skills   = listAvailableSkills(repoPath);
  var skill    = skills.find(function(s) { return s.name === skillName; });
  if (!skill || !skill.path) { return []; }
  var relSkillPath = path.isAbsolute(skill.path) ? skill.path : path.join(repoPath, skill.path);
  var skillMdPath  = path.join(relSkillPath, 'SKILL.md');
  var content = fs.existsSync(skillMdPath)
    ? fs.readFileSync(skillMdPath, 'utf8')
    : '';
  return extractQuestions(content);
}

/**
 * Check whether a skill name is on the discovered allowlist.
 * Rejects names containing path-traversal characters.
 * @param {string} name
 * @returns {boolean}
 */
function _isAllowedSkillName(name) {
  if (!name || /[./\\%]/.test(name)) { return false; }
  var repoPath = _getRepoPath();
  var skills   = listAvailableSkills(repoPath);
  return validateSkillName(name, skills);
}

/**
 * Read the request body as a parsed JSON object.
 * Returns req.body when already present (test / middleware scenario).
 * @param {object} req
 * @returns {Promise<object|null>}
 */
function _readBody(req) {
  if (req.body !== undefined) { return Promise.resolve(req.body); }
  return new Promise(function(resolve) {
    var raw = '';
    req.on('data', function(chunk) { raw += chunk; });
    req.on('end', function() {
      try { resolve(JSON.parse(raw)); } catch (_) { resolve(null); }
    });
    req.on('error', function() { resolve(null); });
  });
}

// tvl-s1: limits for the two skill turn endpoints. The body cap bounds what is buffered; the answer cap is a safety
// bound (about 25000 tokens), not a product rule.
var TURN_MAX_BODY_BYTES   = 262144;
var TURN_MAX_ANSWER_CHARS = 100000;

/**
 * tvl-s1: read a turn request's JSON body with a size limit. Unlike _readBody it keeps "malformed" and "too large"
 * apart from "empty" so the caller can refuse them. Honours a pre-parsed req.body like _readBody does.
 * Resolves { body } on success, { invalid: true } for unparseable or unreadable input, { tooLarge: true } past the limit
 * (reading stops there: nothing more is buffered).
 */
function _readTurnBody(req) {
  if (req.body !== undefined) { return Promise.resolve({ body: req.body }); }
  return new Promise(function(resolve) {
    var chunks = [];
    var size = 0;
    var settled = false;
    function finish(result) { if (!settled) { settled = true; resolve(result); } }
    req.on('data', function(chunk) {
      if (settled) { return; }
      size += chunk.length;
      if (size > TURN_MAX_BODY_BYTES) {
        finish({ tooLarge: true });
        if (typeof req.pause === 'function') { req.pause(); }
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', function() {
      try { finish({ body: JSON.parse(Buffer.concat(chunks).toString('utf8')) }); } catch (_) { finish({ invalid: true }); }
    });
    req.on('error', function() { finish({ invalid: true }); });
  });
}

/**
 * tvl-s1: decide whether a turn request may reach the model. Returns null when it may, otherwise { status, error }.
 * Never throws. The skill in the URL must be the session's own skill; the body must be a JSON object whose answer is a
 * non-empty string (or the page's start signal __init__) of at most TURN_MAX_ANSWER_CHARS characters.
 */
function _validateTurnRequest(skillName, session, read) {
  try {
    if (session && typeof session.skillName === 'string' && session.skillName && session.skillName !== skillName) {
      return { status: 404, error: 'Session not found' };
    }
    if (!read || read.invalid) { return { status: 400, error: 'INVALID_BODY' }; }
    if (read.tooLarge) { return { status: 413, error: 'ANSWER_TOO_LARGE' }; }
    var body = read.body;
    if (body === null || typeof body !== 'object' || Array.isArray(body)) { return { status: 400, error: 'INVALID_BODY' }; }
    if (typeof body.answer !== 'string') { return { status: 400, error: 'INVALID_ANSWER' }; }
    if (body.answer.length > TURN_MAX_ANSWER_CHARS) { return { status: 413, error: 'ANSWER_TOO_LARGE' }; }
    if (body.answer !== '__init__' && body.answer.trim() === '') { return { status: 400, error: 'INVALID_ANSWER' }; }
    return null;
  } catch (_) {
    return { status: 400, error: 'INVALID_BODY' };
  }
}

/**
 * Send a JSON response.
 * @param {object} res
 * @param {number} status
 * @param {object} body
 */
function _json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

// ---------------------------------------------------------------------------
// Reusable auth / licence guards (return true if request should continue)
// ---------------------------------------------------------------------------

/**
 * Validate authentication. Returns false and writes 401 when not authenticated.
 */
function _checkAuth(req, res) {
  if (!req.session || !req.session.accessToken) {
    _json(res, 401, { error: 'NOT_AUTHENTICATED' });
    return false;
  }
  return true;
}

/**
 * Validate Copilot licence. Returns false and writes 403 when licence absent.
 * @returns {Promise<boolean>}
 */
async function _checkLicence(req, res) {
  var result = await validateLicence(req.session.accessToken);
  if (!result.valid) {
    _json(res, 403, { error: 'NO_COPILOT_LICENCE', message: NO_LICENCE_MSG });
    return false;
  }
  return true;
}

/**
 * Validate skill name: path-traversal characters → 400 INVALID_SKILL_NAME.
 * Unknown skill → 400 SKILL_NOT_FOUND.
 * Returns false and writes the error response when invalid.
 */
function _checkSkillName(name, res) {
  if (!name || /[./\\%]/.test(name)) {
    _json(res, 400, { error: 'INVALID_SKILL_NAME' });
    return false;
  }
  if (!_isAllowedSkillName(name)) {
    _json(res, 400, { error: 'SKILL_NOT_FOUND' });
    return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Route handlers (exported — wired into server.js routing block)
// ---------------------------------------------------------------------------

/**
 * GET /api/skills
 * Returns the list of available skills: [{ name, path }].
 * Requires: authenticated + valid Copilot licence.
 */
async function handleGetSkills(req, res) {
  if (!_checkAuth(req, res)) { return; }
  try {
    if (!await _checkLicence(req, res)) { return; }
    var repoPath = _getRepoPath();
    var skills   = listAvailableSkills(repoPath);
    _logger.info('skill_list_requested', { count: skills.length });
    _json(res, 200, { skills: skills });
  } catch (err) {
    _logger.error('handleGetSkills: ' + err.message);
    _json(res, 500, { error: 'Internal error' });
  }
}

/**
 * POST /api/skills/:name/sessions
 * Starts a skill session. Returns 201 with sessionId + first question.
 * Requires: authenticated + valid licence + skill name in allowlist.
 * @param {object} req - expects req.params.name
 */
async function handlePostSession(req, res) {
  if (!_checkAuth(req, res)) { return; }
  // vrne-s2 — viewer-role write-block gate (AC1)
  let _rnvOk = false;
  await requireNonViewer(req, res, () => { _rnvOk = true; });
  if (!_rnvOk) return;
  try {
    if (!await _checkLicence(req, res)) { return; }
    var name = req.params && req.params.name;
    if (!_checkSkillName(name, res)) { return; }

    var userId      = (req.session && req.session.userId) || 'anonymous';
    var sessionPath = sessionManager.createSession(userId);
    var sessionId   = path.basename(sessionPath);
    var questions   = _getQuestionsForSkill(name);

    _sessionStore.set(sessionId, {
      skillName:   name,
      sessionPath: sessionPath,
      questions:   questions,
      answers:     [],
      userId:      userId,
      ownerId:     req.session.login || null,
      tenantId:    req.session.tenantId || null
    });

    // Do NOT include raw SKILL.md content or CLI flags in the response (AC / T3.4).
    _logger.info('session_started', { skillName: name, sessionId: sessionId });
    _json(res, 201, {
      sessionId:      sessionId,
      question:       questions.length > 0 ? questions[0] : null,
      totalQuestions: questions.length
    });
  } catch (err) {
    _logger.error('handlePostSession: ' + err.message);
    _json(res, 500, { error: 'Internal error' });
  }
}

/**
 * POST /api/skills/:name/sessions/:id/answers
 * Submits an answer for the current question. Returns next question or complete flag.
 * Answer is sanitised BEFORE storage; raw content is never forwarded or logged (T4.6).
 * @param {object} req - expects req.params.name, req.params.id, req.body.answer
 */
async function handlePostAnswer(req, res) {
  if (!_checkAuth(req, res)) { return; }
  // vrne-s2 — viewer-role write-block gate (AC2)
  let _rnvOk = false;
  await requireNonViewer(req, res, () => { _rnvOk = true; });
  if (!_rnvOk) return;
  try {
    if (!await _checkLicence(req, res)) { return; }
    var name = req.params && req.params.name;
    if (!_checkSkillName(name, res)) { return; }

    var sessionId = req.params && req.params.id;
    var body      = await _readBody(req);
    var raw       = (body && body.answer != null) ? String(body.answer) : '';

    if (raw.length > MAX_ANSWER_LENGTH) {
      _json(res, 400, { error: 'ANSWER_TOO_LONG', maxLength: MAX_ANSWER_LENGTH });
      return;
    }

    // Sanitise BEFORE any use — raw content is never forwarded or logged.
    var clean = sanitiseAnswer(raw);

    var state = await _getSessionOrRestore(sessionId);
    if (!state) {
      _json(res, 404, { error: 'SESSION_NOT_FOUND' });
      return;
    }

    state.answers.push(clean);

    var nextIndex    = state.answers.length;
    var nextQuestion = nextIndex < state.questions.length ? state.questions[nextIndex] : null;
    var complete     = nextQuestion === null;

    // Log event only — never log the answer content itself (audit requirement T4.6).
    _logger.info('answer_recorded', { sessionId: sessionId, answerIndex: nextIndex - 1 });

    _json(res, 200, { nextQuestion: nextQuestion, complete: complete });
  } catch (err) {
    _logger.error('handlePostAnswer: ' + err.message);
    _json(res, 500, { error: 'Internal error' });
  }
}

/**
 * GET /api/skills/:name/sessions/:id/state
 * Returns current session state: status, currentQuestion, partialArtefact.
 * Requires: authenticated + session ownership.
 */
async function handleGetSessionState(req, res) {
  if (!_checkAuth(req, res)) { return; }
  try {
    var id      = req.params && req.params.id;
    var session = await _getSessionOrRestore(id);
    if (!session) {
      _json(res, 404, { error: 'SESSION_NOT_FOUND' });
      return;
    }
    var reqUserId = req.session && req.session.userId;
    if (session.userId !== reqUserId) {
      _json(res, 403, { error: 'SESSION_FORBIDDEN' });
      return;
    }
    var answerCount      = session.answers ? session.answers.length : 0;
    var currentQuestion  = session.questions && session.questions[answerCount] || null;
    var status           = answerCount >= (session.questions ? session.questions.length : 0) ? 'complete' : 'active';
    _json(res, 200, {
      status:           status,
      currentQuestion:  currentQuestion,
      partialArtefact:  session.partialArtefact || null
    });
  } catch (err) {
    _logger.error('handleGetSessionState: ' + err.message);
    _json(res, 500, { error: 'Internal error' });
  }
}

/**
 * POST /api/skills/:name/sessions/:id/commit
 * Commits the completed session artefact to the repository.
 * Returns 201 { sha, htmlUrl } on success.
 * Returns 400 SESSION_NOT_COMPLETE if session not yet complete.
 * Returns 403 if session belongs to different user.
 * Returns 401 if not authenticated.
 * Returns 409 ARTEFACT_CONFLICT with message from AC4.
 */
async function handleCommitArtefact(req, res) {
  if (!_checkAuth(req, res)) { return; }
  // vrne-s2 — viewer-role write-block gate (AC3)
  let _rnvOk = false;
  await requireNonViewer(req, res, () => { _rnvOk = true; });
  if (!_rnvOk) return;
  try {
    var id      = req.params && req.params.id;
    var session = await _getSessionOrRestore(id);
    if (!session) {
      _json(res, 404, { error: 'SESSION_NOT_FOUND' });
      return;
    }
    var reqUserId = req.session && req.session.userId;
    if (session.userId !== reqUserId) {
      _json(res, 403, { error: 'SESSION_FORBIDDEN' });
      return;
    }
    // Check session is complete (all questions answered)
    var isComplete = session.questions && session.answers &&
      session.answers.length >= session.questions.length;
    if (!isComplete) {
      _json(res, 400, { error: 'SESSION_NOT_COMPLETE' });
      return;
    }
    // Derive artefact path from session (not from client body — server-derived)
    var skillName    = session.skillName;
    var today        = new Date().toISOString().slice(0, 10);
    var artefactPath = 'artefacts/' + today + '-' + skillName + '/session-' + id + '-output.md';
    // Build content from answers
    var content = '# ' + skillName + ' session output\n\n' +
      session.answers.map(function(a, i) {
        return '## Q' + (i + 1) + '\n\n' + (a.answer || a) + '\n';
      }).join('\n');
    var commitMessage = 'artefact: commit /' + skillName + ' session output [' + id + ']';
    var token    = req.session.accessToken;
    var identity = { name: reqUserId || 'anonymous', email: (reqUserId || 'anonymous') + '@users.noreply.github.com' };

    try {
      var result = await commitArtefact(artefactPath, content, commitMessage, token, identity);
      _logger.info('artefact_committed', { sessionId: id, artefactPath: artefactPath });
      _json(res, 201, { sha: result.sha, htmlUrl: result.htmlUrl });
    } catch (commitErr) {
      if (commitErr.status === 409) {
        _json(res, 409, {
          error:               'ARTEFACT_CONFLICT',
          message:             'Artefact has already been committed. To overwrite, load the current version first.',
          existingArtefactUrl: commitErr.htmlUrl || null
        });
        return;
      }
      throw commitErr;
    }
  } catch (err) {
    _logger.error('handleCommitArtefact: ' + err.message);
    _json(res, 500, { error: 'Internal error' });
  }
}

/**
 * GET /api/skills/:name/sessions/:id/resume
 * Returns durable session state for resuming a session.
 * Returns 410 Gone when session is expired (SESSION_EXPIRED).
 * Returns 403 when session belongs to different user.
 * Returns 404 when session not found.
 */
async function handleResumeSession(req, res) {
  if (!_checkAuth(req, res)) { return; }
  try {
    var id      = req.params && req.params.id;
    var userId  = req.session && req.session.userId;
    var session;
    try {
      session = await sessionStore.getDurableSession(id, userId);
    } catch (err) {
      if (err.code === 'SESSION_NOT_FOUND') {
        _json(res, 404, { error: 'SESSION_NOT_FOUND' });
        return;
      }
      if (err.code === 'SESSION_FORBIDDEN') {
        _json(res, 403, { error: 'SESSION_FORBIDDEN' });
        return;
      }
      if (err.code === 'SESSION_EXPIRED') {
        _json(res, 410, { error: 'SESSION_EXPIRED', message: 'Session expired' });
        return;
      }
      throw err;
    }
    _json(res, 200, {
      sessionId:       session.sessionId,
      skillName:       session.skillName,
      questionIndex:   session.questionIndex,
      answers:         session.answers,
      partialArtefact: session.partialArtefact,
      complete:        session.complete
    });
  } catch (err) {
    _logger.error('handleResumeSession: ' + err.message);
    _json(res, 500, { error: 'Internal error' });
  }
}

// ---------------------------------------------------------------------------
// HTML route handlers — wuce.23 skill launcher landing
// ---------------------------------------------------------------------------

const { renderShell, escHtml }   = require('../utils/html-shell');
const { renderCommitPreview, renderCommitResult, renderAlreadyCommitted } = require('../views/commit-view');
const { renderChat: _renderChatView } = require('../views/chat-view');
const { renderSkillLauncher }    = require('../skill-launcher'); // ep1-s3 (2026-09-28-weeb-ui-learnings-and-improvements)
const skillsAdapter              = require('../adapters/skills');

// Pricing table — direct API rates per million tokens (Anthropic + common OpenAI models).
// Cache read/write rates follow Anthropic's standard cache pricing (10% / 125% of input rate).
// Update when Anthropic or OpenAI publish rate changes.
const _SKILL_PRICING = {
  'claude-sonnet-4-6': { inputPerM: 3.00,  outputPerM: 15.00, cacheReadPerM: 0.30,  cacheWritePerM: 3.75 },
  'claude-haiku-4-5':  { inputPerM: 1.00,  outputPerM: 5.00,  cacheReadPerM: 0.10,  cacheWritePerM: 1.25 },
  'claude-opus-4-8':   { inputPerM: 5.00,  outputPerM: 25.00, cacheReadPerM: 0.50,  cacheWritePerM: 6.25 },
  'claude-fable-5':    { inputPerM: 10.00, outputPerM: 50.00, cacheReadPerM: 1.00,  cacheWritePerM: 12.50 },
  'gpt-4o':            { inputPerM: 2.50,  outputPerM: 10.00, cacheReadPerM: 1.25,  cacheWritePerM: 0 },
  'gpt-4o-mini':       { inputPerM: 0.15,  outputPerM: 0.60,  cacheReadPerM: 0.075, cacheWritePerM: 0 },
  'gpt-5':             { inputPerM: 5.00,  outputPerM: 30.00, cacheReadPerM: 0.625, cacheWritePerM: 0 },
  'gpt-5-mini':        { inputPerM: 0.125, outputPerM: 1.00,  cacheReadPerM: 0,     cacheWritePerM: 0 },
};

/**
 * Compute USD cost from accumulated usage. Returns null when model is unknown.
 * @param {{ model: string, input_tokens: number, output_tokens: number, cache_read_tokens: number, cache_creation_tokens: number }} usage
 * @returns {number|null}
 */
function _computeCostUsd(usage) {
  if (!usage || !usage.model) return null;
  var p = _SKILL_PRICING[usage.model];
  if (!p) return null;
  var cost = (usage.input_tokens           || 0) / 1e6 * p.inputPerM
           + (usage.output_tokens          || 0) / 1e6 * p.outputPerM
           + (usage.cache_read_tokens      || 0) / 1e6 * p.cacheReadPerM
           + (usage.cache_creation_tokens  || 0) / 1e6 * p.cacheWritePerM;
  return Math.round(cost * 100000) / 100000; // 5 decimal places → $0.00001 resolution
}

/**
 * ltd-s1: PostHog $ai_generation properties for a given stop_reason — always
 * includes the plain `stop_reason` field; additionally flags $ai_is_error/
 * $ai_error only when the turn was truncated by the provider's max_tokens
 * ceiling, so a real truncation is visible in PostHog's own error surface
 * instead of only in production logs.
 * @param {string|null} stopReason
 * @returns {object}
 */
function _truncationCaptureProps(stopReason) {
  var props = { stop_reason: stopReason || null };
  if (stopReason === 'max_tokens') {
    props.$ai_is_error = true;
    props.$ai_error    = 'max_tokens - response truncated';
  }
  return props;
}

// psrc-s1: per-skill model routing centralized in config/model-routing.js --
// previously duplicated here and in the streaming turn handler below, with
// nothing enforcing they stayed in sync. HAIKU_BLOCKED_SKILLS is re-exported
// from there so existing references below keep working unchanged.
const _modelRouting = require('../config/model-routing');
const HAIKU_BLOCKED_SKILLS = _modelRouting.HAIKU_BLOCKED_SKILLS;

function _isHaikuModel(modelId) {
  return !!(modelId && modelId.indexOf('haiku') !== -1);
}

// Mirror the per-skill model routing from the turn handler so the chat-view label
// shows the model that will actually be used, not the global default.
function getModelForSkill(skillName) {
  return _modelRouting.getModelForSkill(skillName);
}

/**
 * Minimal markdown-to-HTML converter for model response rendering (wuce.26).
 * Handles headings, bold, italic, inline code, fenced code blocks, lists, and HRs.
 * All text content is HTML-escaped before conversion to prevent XSS from model output.
 * No external dependencies.
 * @param {string} md
 * @returns {string} safe HTML
 */
function simpleMarkdownToHtml(md) {
  var lines = String(md).split('\n');
  var out = [];
  var inCode = false;
  var inList = false;
  var listTag = 'ul';

  function inlineMarkdown(text) {
    var s = escHtml(text);
    s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*(.+?)\*/g, '<em>$1</em>');
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    return s;
  }
  function closeList() {
    if (inList) { out.push('</' + listTag + '>'); inList = false; }
  }

  for (var i = 0; i < lines.length; i++) {
    var line = lines[i];
    if (/^```/.test(line.trim())) {
      if (inCode) { out.push('</code></pre>'); inCode = false; }
      else { closeList(); out.push('<pre><code>'); inCode = true; }
      continue;
    }
    if (inCode) { out.push(escHtml(line)); continue; }
    if (inList && !/^[-*+\d]\s/.test(line) && line.trim() !== '') { closeList(); }
    if (/^---+\s*$/.test(line.trim())) { closeList(); out.push('<hr>'); continue; }
    var hm = line.match(/^(#{1,3})\s+(.+)/);
    if (hm) { closeList(); var lvl = hm[1].length; out.push('<h' + lvl + '>' + inlineMarkdown(hm[2]) + '</h' + lvl + '>'); continue; }
    var ulm = line.match(/^[-*+]\s+(.*)/);
    if (ulm) { if (!inList) { out.push('<ul>'); inList = true; listTag = 'ul'; } out.push('<li>' + inlineMarkdown(ulm[1]) + '</li>'); continue; }
    var olm = line.match(/^\d+\.\s+(.*)/);
    if (olm) { if (!inList) { out.push('<ol>'); inList = true; listTag = 'ol'; } out.push('<li>' + inlineMarkdown(olm[1]) + '</li>'); continue; }
    if (line.trim() === '') { out.push(''); continue; }
    out.push('<p>' + inlineMarkdown(line) + '</p>');
  }
  if (inList) out.push('</' + listTag + '>');
  if (inCode) out.push('</code></pre>');
  return out.join('\n');
}

// ---------------------------------------------------------------------------
// Assumption card helpers — iwu.3 (ADR-018 marker format)
// ---------------------------------------------------------------------------

/**
 * Parse a single ---ASSUMPTION-JSON: {...}--- marker from text.
 * Returns the parsed payload object, or null if no valid marker is found.
 * @param {string} text
 * @returns {{ id: string, text: string, type: string, risk: string, knowness: string }|null}
 */
function parseAssumptionMarker(text) {
  var MARKER_RE = /---ASSUMPTION-JSON:\s*(\{[\s\S]*?\})\s*---/;
  var match = String(text).match(MARKER_RE);
  if (!match) { return null; }
  try {
    return JSON.parse(match[1]);
  } catch (_) {
    return null;
  }
}

/**
 * Build an assumption card HTML fragment.
 * All payload fields are XSS-escaped. Card includes data-card-id and data-state attributes.
 * @param {{ id?: string, text?: string, type?: string, risk?: string, knowness?: string }} payload
 * @param {string} cardId — 8-char hex cardId derived from sha256(sessionId + emittedText)
 * @returns {string} HTML
 */
function buildAssumptionCardHtml(payload, cardId) {
  var safeCardId  = escHtml(String(cardId  || ''));
  var safeText    = escHtml(String(payload && payload.text     || ''));
  var safeType    = escHtml(String(payload && payload.type     || ''));
  var safeRisk    = escHtml(String(payload && payload.risk     || ''));
  var safeKnowness = escHtml(String(payload && payload.knowness || ''));
  return [
    '<div class="assumption-card" data-card-id="' + safeCardId + '" data-state="default">',
    '  <div class="assumption-card-text">' + safeText + '</div>',
    '  <div class="assumption-card-meta">',
    '    <span class="assumption-type">Type: ' + safeType + '</span>',
    '    <span class="assumption-risk">Risk: ' + safeRisk + '</span>',
    '    <span class="assumption-knowness">Knowness: ' + safeKnowness + '</span>',
    '  </div>',
    '  <div class="assumption-card-actions">',
    '    <button class="btn-confirm" type="button" aria-label="Confirm assumption">Confirm</button>',
    '    <button class="btn-flag"    type="button" aria-label="Flag assumption">Flag</button>',
    '  </div>',
    '</div>'
  ].join('\n');
}

/**
 * inc2.1: Parse a single ---CONDITION-JSON: {...}--- marker from text.
 * Validates type against allowlist; normalises source to 'model' if absent/invalid.
 * Returns parsed payload or null on any parse/validation failure.
 * @param {string} text
 * @returns {{ id: string, text: string, type: string, source: string }|null}
 */
function parseConditionMarker(text) {
  var MARKER_RE = /---CONDITION-JSON:\s*(\{[\s\S]*?\})\s*---/;
  var match = String(text).match(MARKER_RE);
  if (!match) { return null; }
  var TYPE_ALLOW   = ['constraint', 'dependency', 'outcome'];
  var SOURCE_ALLOW = ['operator', 'model'];
  try {
    var parsed = JSON.parse(match[1]);
    if (TYPE_ALLOW.indexOf(String(parsed.type || '')) === -1) { return null; }
    if (SOURCE_ALLOW.indexOf(String(parsed.source || '')) === -1) { parsed.source = 'model'; }
    return parsed;
  } catch (_) {
    return null;
  }
}

// s1: the diagnostic's `detail` field embeds attacker/model-controlled text
// (e.g. a disallowed `type` value) verbatim. JSON.stringify does not escape
// `<`/`>`/`&`, so without this the raw characters would reach the SSE payload
// unescaped (NFR-Security, diagnosticTextIsEscapedBeforeSsePayload).
function _escSseDiagnosticText(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function parseCanvasBlockDiagnostic(text) {
  var MARKER_RE = /---CANVAS-JSON:\s*(\{[\s\S]*?\})\s*---/;
  // csd-s1 introduced 'data-model' as the first of the `diagram`
  // content-block family. csd-s2 completes the family (ADR-026 -- shared
  // dispatch, no parallel path). csd-s6 adds 'drift-signal' (see
  // src/modules/drift-comparator.js) the same way. 'sequence' is added by
  // S5, the same way (see this file's renderCanvasBlock dispatch and the
  // live appendCanvasBlock isDiagramBlock gate, both below).
  var TYPE_ALLOW = ['cluster-tree', 'table', 'text', 'data-model', 'system-architecture', 'program-design', 'drift-signal', 'sequence'];
  var match = String(text).match(MARKER_RE);
  if (!match) {
    return { ok: false, reason: 'invalid-json', detail: 'No CANVAS-JSON marker body found in the given text' };
  }
  var parsed;
  try {
    parsed = JSON.parse(match[1]);
  } catch (parseErr) {
    return { ok: false, reason: 'invalid-json', detail: 'JSON parse error: ' + parseErr.message };
  }
  var type = String(parsed.type || '');
  if (TYPE_ALLOW.indexOf(type) === -1) {
    return { ok: false, reason: 'disallowed-type', detail: 'Disallowed type "' + type + '" — allowed types: ' + TYPE_ALLOW.join(', ') };
  }
  return { ok: true, block: parsed };
}

function parseCanvasBlock(text) {
  var result = parseCanvasBlockDiagnostic(text);
  return result.ok ? result.block : null;
}

/**
 * drh-s1 -- scan a durable turns array (session.turns shape, {role, content})
 * for every CANVAS-JSON marker across every turn's raw content and parse each
 * one via parseCanvasBlock's existing type-allowlist/validation. Turns are
 * saved with unstripped fullText (see the assistant-turn push sites in this
 * file), so markers emitted during a live /ideate, /design, or /definition
 * session are genuinely present here to recover -- this is what lets a
 * resumed/historical stage view re-render diagrams the live page already
 * shows, without inventing new persisted state.
 * @param {Array<{role: string, content: string}>} turns
 * @returns {Array<object>} parsed canvas blocks, in the order they appeared
 */
function extractCanvasBlocksFromTurns(turns) {
  // Literal-delimiter scan (start marker, then the next literal "---"),
  // matching the exact same convention as the live-streaming scanner in
  // handlePostTurnStreamHtml -- NOT a JSON-brace-counting regex. A brace-
  // counting approach lets one malformed marker (missing a closing brace)
  // swallow a subsequent, otherwise-valid marker via regex backtracking
  // across the boundary between them; this scan instead treats each
  // "---CANVAS-JSON: ... ---" span independently by construction, so a
  // malformed marker only ever corrupts itself (AC3).
  var CANVAS_START = '---CANVAS-JSON:';
  var CANVAS_END = '---';
  var blocks = [];
  (turns || []).forEach(function(t) {
    var text = String((t && t.content) || '');
    var searchFrom = 0;
    while (true) {
      var startIdx = text.indexOf(CANVAS_START, searchFrom);
      if (startIdx === -1) { break; }
      var endIdx = text.indexOf(CANVAS_END, startIdx + CANVAS_START.length);
      if (endIdx === -1) { break; }
      var markerFull = text.slice(startIdx, endIdx + CANVAS_END.length);
      var parsed = parseCanvasBlock(markerFull);
      if (parsed) { blocks.push(parsed); }
      searchFrom = endIdx + CANVAS_END.length;
    }
  });
  return blocks;
}

// csd-s1/csd-s2 (ADR-026): the ONE shared client-side rendering
// implementation for every canvas-block type (cluster-tree/table/text/
// data-model/system-architecture/program-design/drift-signal) -- no
// per-type or per-caller parallel rendering path. Both the interactive
// live-session script (built inline further below, in the big scriptHtml
// array) and drh-s1's read-only history script splice this SAME array of
// source lines into their own IIFE, rather than each defining their own
// copy -- check-csd-s2-canvas-diagram-rendering.js enforces this (ADR-026
// compliance: buildDiagramBodyHtml must be defined exactly once across the
// whole file's script-building code, called from exactly the 3
// diagram-type branches -- 4 occurrences total, not 8).
var _CANVAS_RENDER_FN_LINES = [
  '  function buildDiagramBodyHtml(diagramLabel, content) {',
  '    var mermaidSrc = String(content.mermaid || content.source || "");',
  '    var diagId = "cv-diagram-" + Math.random().toString(36).slice(2, 10);',
  '    return \'<div class="cv-diagram-wrap">\' +',
  '      \'<div class="cv-diagram-type-label">\' + escHtmlClient(diagramLabel) + "</div>" +',
  '      \'<div class="mermaid" id="\' + diagId + \'" data-diagram-label="\' + diagramLabel + \'" role="img" aria-label="\' + diagramLabel + \' diagram">\' + escHtmlClient(mermaidSrc) + \'</div>\' +',
  '      \'<details class="cv-diagram-alt"><summary>View diagram source (text alternative)</summary><pre class="cv-diagram-src">\' + escHtmlClient(mermaidSrc) + \'</pre></details>\' +',
  '    "</div>";',
  '  }',
  '  function markDiagramRenderError(node, reason) {',
  '    var label = node.getAttribute("data-diagram-label") || "Diagram";',
  '    var reasonText = "";',
  '    if (reason) {',
  '      var rawMsg = (reason && reason.message) ? String(reason.message) : String(reason);',
  '      reasonText = rawMsg.split("\\n")[0];',
  '      try { console.error("[canvas-diagram-render-error] " + label + ": " + rawMsg); } catch (e) {}',
  '    }',
  '    node.classList.add("cv-diagram-error");',
  '    node.setAttribute("aria-label", label + " diagram failed to render");',
  '    var reasonHtml = reasonText ? (" " + escHtmlClient(reasonText)) : "";',
  '    node.innerHTML = \'<div class="cv-diagram-error-box" role="alert">\' + escHtmlClient(label) + " diagram failed to render" + reasonHtml + "</div>";',
  '  }',
  '  function renderCanvasBlock(block) {',
  '    var type = block.type || "";',
  '    var title = escHtmlClient(block.title || "");',
  '    var content = block.content || {};',
  '    var bodyHtml = "";',
  '    if (type === "cluster-tree") {',
  '      var clusters = content.clusters || [];',
  '      var items = clusters.map(function(c, i) {',
  '        var isLast = i === clusters.length - 1;',
  '        var name = escHtmlClient(String(c && c.name ? c.name : c));',
  '        var children = (c && c.children) || [];',
  '        var childHtml = "";',
  '        if (children.length) {',
  '          childHtml = \'<ul class="cv-tree-sub">\' + children.map(function(ch, j) {',
  '            return \'<li class="cv-tree-item\' + (j === children.length-1 ? \' cv-tree-item--last\' : \'\') + \'"><span class="cv-tree-node-box">\' + escHtmlClient(String(ch)) + \'</span></li>\';',
  '          }).join("") + "</ul>";',
  '        }',
  '        return \'<li class="cv-tree-item\' + (isLast ? \' cv-tree-item--last\' : \'\') + \'">\' +',
  '          \'<span class="cv-tree-node-box">\' + name + \'</span>\' + childHtml + \'</li>\';',
  '      }).join("");',
  '      bodyHtml = \'<div class="cv-tree-wrap"><div class="cv-tree-root-node">\' + title + \'</div><ul class="cv-tree-list">\' + items + "</ul></div>";',
  '    } else if (type === "table") {',
  '      var headers = (content.headers || []).map(function(h) { return "<th>" + escHtmlClient(String(h)) + "</th>"; }).join("");',
  '      var rows = (content.rows || []).map(function(row) {',
  '        var cells = (Array.isArray(row) ? row : Object.values(row)).map(function(c) { return "<td>" + escHtmlClient(String(c)) + "</td>"; }).join("");',
  '        return "<tr>" + cells + "</tr>";',
  '      }).join("");',
  '      bodyHtml = \'<table class="cv-table"><thead><tr>\' + headers + "</tr></thead><tbody>" + rows + "</tbody></table>";',
  '    } else if (type === "text") {',
  '      var paras = (content.paragraphs || [String(content.text || "")]).map(function(p) { return "<p>" + escHtmlClient(String(p)) + "</p>"; }).join("");',
  '      bodyHtml = \'<div class="cv-text">\' + paras + "</div>";',
  '    } else if (type === "data-model") {',
  '      bodyHtml = buildDiagramBodyHtml("Data Model", content);',
  '    } else if (type === "system-architecture") {',
  '      bodyHtml = buildDiagramBodyHtml("System Architecture", content);',
  '    } else if (type === "program-design") {',
  '      bodyHtml = buildDiagramBodyHtml("Program Design", content);',
  '    } else if (type === "sequence") {',
  '      bodyHtml = buildDiagramBodyHtml("Sequence", content);',
  '    } else if (type === "drift-signal") {',
  '      var driftItems = content.items || [];',
  '      var driftItemsHtml = driftItems.map(function(it) {',
  '        var isDiverged = it.status === "DIVERGED";',
  '        var statusClass = isDiverged ? "cv-drift-diverged" : "cv-drift-matched";',
  '        var icon = isDiverged ? "\\u26A0" : "\\u2713";',
  '        var diffs = it.differences || [];',
  '        var diffsHtml = diffs.length ? (\'<ul class="cv-drift-diffs">\' + diffs.map(function(d) {',
  '          return "<li>" + escHtmlClient(String(d)) + "</li>";',
  '        }).join("") + "</ul>") : "";',
  '        return \'<div class="cv-drift-item \' + statusClass + \'" data-diagram-type="\' + escHtmlClient(String(it.diagramType || "")) + \'" data-drift-status="\' + escHtmlClient(String(it.status || "")) + \'">\' +',
  '          \'<span class="cv-drift-icon" aria-hidden="true">\' + icon + "</span>" +',
  '          \'<span class="cv-drift-type-label">\' + escHtmlClient(String(it.diagramLabel || it.diagramType || "")) + "</span>" +',
  '          \'<span class="cv-drift-status-label">\' + escHtmlClient(String(it.label || it.status || "")) + "</span>" +',
  '          diffsHtml +',
  '        "</div>";',
  '      }).join("");',
  '      bodyHtml = \'<div class="cv-drift-wrap">\' + driftItemsHtml + "</div>";',
  '    }',
  '    var typeTag = \'<span class="canvas-type-tag">\' + escHtmlClient(type) + "</span>";',
  '    return \'<div class="canvas-block" data-block-type="\' + escHtmlClient(type) + \'"><div class="canvas-block-head">\' + typeTag + \' <span class="canvas-block-title">\' + title + \'</span></div><div class="canvas-block-body">\' + bodyHtml + "</div></div>";',
  '  }'
];

/**
 * drh-s1 -- a self-contained, read-only-safe <script> that renders a fixed
 * set of already-known canvas blocks (recovered from durable turn history
 * by extractCanvasBlocksFromTurns) into #canvas-panel and triggers
 * mermaid.run() once on load. Shares the SAME buildDiagramBodyHtml/
 * markDiagramRenderError/renderCanvasBlock implementation as the
 * interactive live-session script, via the single _CANVAS_RENDER_FN_LINES
 * array (ADR-026: no parallel rendering path) -- only the driver around it
 * is separate and narrower: no SSE pump, no lens navigation, no
 * confirm/flag affordances, just "append these already-known blocks once
 * on load," since this view has none of the live/incremental concerns the
 * interactive script's own appendCanvasBlock (with its lens-pip
 * highlighting side effect) was built for.
 * Renders the exact same diagram-type family (cluster-tree/table/text/
 * data-model/system-architecture/program-design/drift-signal) with the
 * exact same CSS classes/markup shape as the live page, so the existing
 * chat-view.js <style> block (always present, not readOnly-gated) styles
 * it identically.
 * @param {Array<object>} blocks - parsed canvas blocks (parseCanvasBlock shape)
 * @returns {string} a complete <script>...</script> string, or '' if blocks is empty
 */
function buildReadOnlyCanvasScript(blocks) {
  if (!Array.isArray(blocks) || !blocks.length) { return ''; }
  var safeBlocks = JSON.stringify(blocks)
    .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
  var lines = [
    '<script>',
    '(function() {',
    '  var BLOCKS = ' + safeBlocks + ';',
    '  function escHtmlClient(s) {',
    '    return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");',
    '  }'
  ].concat(_CANVAS_RENDER_FN_LINES).concat([
    '  var container = document.getElementById("canvas-panel");',
    '  if (container) {',
    '    var p = container.querySelector("p.cv-empty"); if (p) p.remove();',
    '    BLOCKS.forEach(function(block) {',
    '      var wrapper = document.createElement("div");',
    '      wrapper.innerHTML = renderCanvasBlock(block);',
    '      var appendedEl = wrapper.firstChild || wrapper;',
    '      container.appendChild(appendedEl);',
    '    });',
    '  }',
    '  if (window.mermaid && typeof window.mermaid.initialize === "function") {',
    '    window.mermaid.initialize({ startOnLoad: false, securityLevel: "strict" });',
    '  }',
    '  if (window.mermaid && typeof window.mermaid.run === "function" && container) {',
    '    var mermaidNodes = container.querySelectorAll(".mermaid");',
    '    Array.prototype.forEach.call(mermaidNodes, function(node) {',
    '      try {',
    '        var runResult = window.mermaid.run({ nodes: [node] });',
    '        if (runResult && typeof runResult.catch === "function") {',
    '          runResult.catch(function(err) { markDiagramRenderError(node, err); });',
    '        }',
    '      } catch (e) {',
    '        markDiagramRenderError(node, e);',
    '      }',
    '    });',
    '  }',
    '})();',
    '</script>'
  ]);
  return lines.join('');
}

/**
 * Derive an 8-character hex cardId from sessionId + emittedText (SHA-256, first 8 hex chars).
 * @param {string} sessionId
 * @param {string} markerText — the full marker text (used for uniqueness per card)
 * @returns {string}
 */
function _deriveCardId(sessionId, markerText) {
  return crypto.createHash('sha256')
    .update(String(sessionId) + String(markerText))
    .digest('hex')
    .slice(0, 8);
}

// Injectable adapters for testing — default to production adapter functions.
let _listSkills    = skillsAdapter.listSkills;
let _createSession = skillsAdapter.createSession;

// Audit logger for HTML skill routes — injectable via setSkillsAuditLogger().
let _htmlAuditLogger = function(data) {
  process.stdout.write('[skills-html] audit ' + JSON.stringify(Object.assign({ timestamp: new Date().toISOString() }, data)) + '\n');
};

/**
 * Replace the listSkills adapter (for testing).
 * @param {function(string): Promise<Array<{name:string,description:string}>>} fn
 */
function setListSkills(fn) { _listSkills = fn; }

/**
 * Replace the createSession adapter (for testing).
 * @param {function(string, string): Promise<{id:string}>} fn
 */
function setCreateSession(fn) { _createSession = fn; }

/**
 * Replace the HTML audit logger (for testing).
 * @param {function(object): void} fn
 */
function setSkillsAuditLogger(fn) { _htmlAuditLogger = fn; }

/**
 * Render the skills list HTML using renderShell.
 * @param {Array<{name:string,description:string}>} skills
 * @param {object} user
 * @param {object} [navContext] - npwe-s1: products/activeProductId/noProductJourneyCount, see _getSkillsNavContext
 * @param {string} [csrfToken] - rcfc-s1 Task 2: embedded in the per-skill "Start" form
 * @returns {string}
 */
function _renderSkillsList(skills, user, navContext, csrfToken) {
  navContext = navContext || {};
  const items = skills.map(function(skill) {
    const safeName = escHtml(skill.name || '');
    const safeDesc = escHtml(skill.description || '');
    return [
      '<div class="sw-card" style="display:flex;align-items:flex-start;justify-content:space-between;gap:16px">',
      '  <div>',
      '    <div style="font-weight:600;font-size:15px;margin-bottom:4px">' + safeName + '</div>',
      '    <div style="font-size:13px;color:var(--muted)">' + safeDesc + '</div>',
      '  </div>',
      '  <form method="POST" action="/api/skills/' + safeName + '/sessions" style="flex-shrink:0">',
      '    ' + _csrf.csrfField(csrfToken),
      '    <button type="submit" class="sw-btn sw-btn--primary">Start</button>',
      '  </form>',
      '</div>'
    ].join('\n');
  }).join('\n');

  const body = skills.length === 0
    ? '<div class="sw-empty"><div class="sw-empty-icon">❖</div><h1>No skills available</h1><p>No SKILL.md files were found in the repository.</p></div>'
    : '<p class="sw-section-title">Available skills</p><div style="display:flex;flex-direction:column;gap:12px">' + items + '</div>';

  return renderShell({
    title: 'Run a Skill', bodyContent: body, user: user, active: 'skills',
    products: navContext.products, activeProductId: navContext.activeProductId, noProductJourneyCount: navContext.noProductJourneyCount
  });
}

/**
 * GET /skills
 * HTML skill launcher landing page.
 * Unauthenticated → 302 /auth/github.
 * AC1, AC2, AC5, AC6 (wuce.23)
 */
async function handleGetSkillsHtml(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  // npwe-s1: this page has no session/journey context (it's the skill
  // launcher, not tied to any one journey) -- resolved once, used in both
  // the success and error branches below.
  const _nav = await _getSkillsNavContext(req, null);
  try {
    const token  = req.session.accessToken;
    const user   = { login: req.session.login || '' };
    const skills = await _listSkills(token);

    _htmlAuditLogger({
      userId:    req.session.userId,
      route:     '/skills',
      timestamp: new Date().toISOString()
    });

    // ep1-s3: redesigned launcher -- 5 primary CTAs + collapsible advanced
    // section, replacing the old flat _renderSkillsList output.
    // _renderSkillsList itself is left in place, unused -- not deleted,
    // since removing it is unrequested cleanup beyond this story's own scope.
    const html = renderShell({
      title: 'Run a Skill',
      bodyContent: renderSkillLauncher(skills, await _csrf.generateCsrfToken(req)),
      user: user, active: 'skills',
      products: _nav.products, activeProductId: _nav.activeProductId, noProductJourneyCount: _nav.noProductJourneyCount
    });
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  } catch (err) {
    _logger.error('handleGetSkillsHtml: ' + err.message);
    const html = renderShell({
      title:       'Error',
      bodyContent: '<p>An error occurred loading skills.</p>',
      user:        { login: (req.session && req.session.login) || '' },
      active:      'skills',
      products: _nav.products, activeProductId: _nav.activeProductId, noProductJourneyCount: _nav.noProductJourneyCount
    });
    res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  }
}

/**
 * POST /api/skills/:name/sessions (HTML form submission)
 * Creates a session via the skills adapter and redirects 303 to the session URL.
 * Unauthenticated → 302 /auth/github.
 * Adapter error → HTML error page via renderShell.
 * AC3, AC4, AC5 (wuce.23)
 */
async function handlePostSkillSessionHtml(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  const csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  const skillName = (req.params && req.params.name) || '';
  try {
    const token = req.session.accessToken;
    // ep2-s2: when ep2-s1's signal CTA form submits signal-context hidden
    // fields, seed the new session with that content as a single named
    // priorArtefacts entry (ADR-023). Absent fields -> undefined priorArtefacts
    // -> byte-identical to ep1-s3's own pre-ep2-s2 behaviour (AC5).
    const signalContext = extractSignalContext(req.body);
    let priorArtefacts;
    if (signalContext) {
      if (!_isAllowedSkillName(skillName)) {
        throw new Error('Unknown skill: ' + skillName);
      }
      priorArtefacts = [formatSignalPriorArtefact(signalContext)];
    }
    const session = await _createSession(skillName, token, priorArtefacts);
    const id      = session && session.id;
    // oiso-s1: a launcher session has no journey, so it carries its own owner and tenant.
    const _created = _sessionStore.get(id);
    if (_created) { _created.ownerId = req.session.login || null; _created.tenantId = req.session.tenantId || null; }
    res.writeHead(303, { Location: '/skills/' + encodeURIComponent(skillName) + '/sessions/' + encodeURIComponent(id) + '/chat' });
    res.end();
  } catch (err) {
    _logger.error('handlePostSkillSessionHtml: ' + err.message);
    // npwe-s1: session creation failed, so there's no sessionId to resolve a
    // journey/product from -- same "no session context" case as the skills list.
    const _nav = await _getSkillsNavContext(req, null);
    const html = renderShell({
      title:       'Error',
      bodyContent: '<p>Could not start skill session: ' + escHtml(err.message) + '</p>',
      user:        { login: (req.session && req.session.login) || '' },
      active:      'skills',
      products: _nav.products, activeProductId: _nav.activeProductId, noProductJourneyCount: _nav.noProductJourneyCount
    });
    res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  }
}

// ---------------------------------------------------------------------------
// HTML route handlers — wuce.24 guided question form
// ---------------------------------------------------------------------------

// wuce.24 injectable adapters
let _getNextQuestion    = skillsAdapter.getNextQuestion;
let _submitAnswer       = skillsAdapter.submitAnswer;

// Audit logger for question route — injectable via setQuestionAuditLogger().
let _questionAuditLogger = function(data) {
  process.stdout.write('[skills-html] question-audit ' + JSON.stringify(data) + '\n');
};

/**
 * Replace the getNextQuestion adapter (for testing).
 * @param {function(string, string, string): Promise<object|null>} fn
 */
function setGetNextQuestion(fn) { _getNextQuestion = fn; }

/**
 * Replace the submitAnswer adapter (for testing).
 * @param {function(string, string, string, string): Promise<{nextUrl:string}>} fn
 */
function setSubmitAnswer(fn) { _submitAnswer = fn; }

/**
 * Replace the question audit logger (for testing).
 * @param {function(object): void} fn
 */
function setQuestionAuditLogger(fn) { _questionAuditLogger = fn; }

/**
 * Read the raw body string from a request.
 * @param {object} req
 * @returns {Promise<string>}
 */
function _readRawBody(req) {
  return new Promise(function(resolve) {
    var raw = '';
    req.on('data', function(chunk) { raw += String(chunk); });
    req.on('end', function() { resolve(raw); });
    req.on('error', function() { resolve(''); });
  });
}

/**
 * Parse a URL-encoded form body string into a plain object.
 * @param {string} raw
 * @returns {object}
 */
function _parseFormBody(raw) {
  const params = {};
  if (!raw) { return params; }
  raw.split('&').forEach(function(pair) {
    var eq = pair.indexOf('=');
    if (eq === -1) { return; }
    var k = pair.slice(0, eq);
    var v = pair.slice(eq + 1);
    try {
      params[decodeURIComponent(k.replace(/\+/g, ' '))] = decodeURIComponent(v.replace(/\+/g, ' '));
    } catch (_) {
      params[k] = v;
    }
  });
  return params;
}

/**
 * GET /skills/:name/sessions/:id/next
 * Renders the question form for the current step of a skill session.
 * Unauthenticated → 302 /auth/github.
 * Unknown session (adapter throws 404) → 404 HTML error page via renderShell.
 * AC1–AC7 (wuce.24)
 */
async function handleGetQuestionHtml(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  const skillName = (req.params && req.params.name) || '';
  const sessionId = (req.params && req.params.id)   || '';
  const token     = req.session.accessToken;
  const user      = { login: req.session.login || '' };
  const _nav      = await _getSkillsNavContext(req, sessionId); // npwe-s1

  let result;
  try {
    result = await _getNextQuestion(skillName, sessionId, token);
  } catch (err) {
    const status = err.status || 500;
    const html = renderShell({
      title:       status === 404 ? 'Session not found' : 'Error',
      bodyContent: '<p>' + escHtml(err.message || 'An error occurred') + '</p>',
      user,
      active: 'skills',
      products: _nav.products, activeProductId: _nav.activeProductId, noProductJourneyCount: _nav.noProductJourneyCount
    });
    res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }

  // Terminal state — no more questions
  if (!result) {
    res.writeHead(303, { Location: '/skills/' + encodeURIComponent(skillName) + '/sessions/' + encodeURIComponent(sessionId) + '/commit-preview' });
    res.end();
    return;
  }

  _questionAuditLogger({
    userId:    req.session.userId,
    route:     '/skills/:name/sessions/:id/next',
    skillName: skillName,
    sessionId: sessionId,
    timestamp: new Date().toISOString()
  });

  const questionText = result.question || '';
  const qi           = result.questionIndex || 1;
  const tq           = result.totalQuestions || 1;
  const priorQA      = result.priorQA || [];

  // Render prior Q&A as a conversation transcript above the current question
  const lastModelResponse = priorQA.length > 0 ? priorQA[priorQA.length - 1].modelResponse : null;

  const modelResponseHtml = (lastModelResponse != null)
    ? '<section class="model-response" style="background:#f0f6ff;border-left:4px solid #005fcc;border-radius:0 4px 4px 0;padding:0.75rem 1rem;margin-bottom:1.25rem">' +
      '<p style="margin:0 0 0.5rem;font-size:0.85rem;color:#005fcc"><strong>Copilot insight on your last answer:</strong></p>' +
      '<div style="font-size:0.95rem">' + simpleMarkdownToHtml(lastModelResponse) + '</div>' +
      '</section>\n'
    : '';

  const priorHtml = priorQA.length > 0
    ? '<section class="prior-qa">' +
      priorQA.map(function(pair, i) {
        return '<div class="qa-pair">' +
          '<p class="qa-question"><strong>Q' + (i + 1) + ':</strong> ' + escHtml(pair.question) + '</p>' +
          '<p class="qa-answer"><strong>Your answer:</strong> ' + escHtml(pair.answer) + '</p>' +
          '</div>';
      }).join('\n') +
      '</section><hr>\n'
    : '';

  const bodyContent = [
    '<p class="question-progress">Question ' + qi + ' of ' + tq + '</p>',
    '<form method="POST" action="/api/skills/' + escHtml(skillName) + '/sessions/' + escHtml(sessionId) + '/answer">',
    '<label for="answer"><strong>' + escHtml(questionText) + '</strong></label>',
    '<textarea name="answer" id="answer" rows="4" style="width:100%;margin-top:0.5em"></textarea>',
    '<button type="submit">Submit answer</button>',
    '</form>',
    modelResponseHtml ? '<hr>' + modelResponseHtml : '',
    priorHtml
  ].join('\n');

  const html = renderShell({
    title: 'Question ' + qi + ' of ' + tq, bodyContent: bodyContent, user: user, active: 'skills',
    products: _nav.products, activeProductId: _nav.activeProductId, noProductJourneyCount: _nav.noProductJourneyCount
  });
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

/**
 * POST /api/skills/:name/sessions/:id/answer
 * Submits an answer and redirects 303 to the URL returned by the adapter.
 * Unauthenticated → 302 /auth/github.
 * Unknown session (adapter throws) → HTML error page via renderShell.
 * AC3, AC4, AC5 (wuce.24)
 */
async function handlePostAnswerHtml(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  const skillName = (req.params && req.params.name) || '';
  const sessionId = (req.params && req.params.id)   || '';
  const token     = req.session.accessToken;
  const user      = { login: req.session.login || '' };

  var rawBody = '';
  try { rawBody = await _readRawBody(req); } catch (_) { rawBody = ''; }
  const formBody = _parseFormBody(rawBody);
  const answer   = formBody.answer || '';

  let result;
  try {
    result = await _submitAnswer(skillName, sessionId, answer, token);
  } catch (err) {
    const status = err.status || 500;
    const _nav = await _getSkillsNavContext(req, sessionId); // npwe-s1
    const html = renderShell({
      title:       'Error',
      bodyContent: '<p>' + escHtml(err.message || 'An error occurred') + '</p>',
      user,
      active: 'skills',
      products: _nav.products, activeProductId: _nav.activeProductId, noProductJourneyCount: _nav.noProductJourneyCount
    });
    res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }

  res.writeHead(303, { Location: result.nextUrl });
  res.end();
}

// ---------------------------------------------------------------------------
// HTML route handlers — wuce.25 session commit result
// ---------------------------------------------------------------------------

// wuce.25 injectable adapters
let _getCommitPreview = skillsAdapter.getCommitPreview;
let _commitSession    = skillsAdapter.commitSession;
let _getCommitResult  = skillsAdapter.getCommitResult;

// wuce.26 — injectable skill-turn executor (calls Copilot API per answer)
let _skillTurnExecutor = skillsAdapter.skillTurnExecutor;

/**
 * Replace the skillTurnExecutor adapter (for testing).
 * @param {function(string, Array, string, string): Promise<string>} fn
 */
function setSkillTurnExecutorAdapter(fn) { _skillTurnExecutor = fn; }

// mfc.3 — injectable streaming skill-turn executor
let _skillTurnExecutorStream = function defaultSkillTurnExecutorStream() {
  return Promise.reject(new Error('Adapter not wired: skillTurnExecutorStream. Call setSkillTurnExecutorStreamAdapter() with a real implementation before use.'));
};

/**
 * Replace the skillTurnExecutorStream adapter (for testing).
 * @param {function(string, Array, string, string, function): Promise<string>} fn
 */
function setSkillTurnExecutorStreamAdapter(fn) { _skillTurnExecutorStream = fn; }

// stis-s1: D37 injectable adapter for the artefact-completion git commit step.
// Default implementation performs the real `git add`/`git commit` exactly as
// before (production behaviour unchanged — AC2). This is a deliberate,
// documented exception to the D37 "stub must throw" rule: this adapter's
// whole purpose is to fail silently and safely when git is unavailable
// (Fly.io containers) — see story AC2 (artefacts/2026-07-12-skill-turn-test-isolation).
// Tests inject a stub via setSkillTurnGitCommitAdapter() so no test run ever
// spawns a real git process (AC1).
let _skillTurnGitCommit = function defaultSkillTurnGitCommit(artefactPath, commitMessage, repoRoot) {
  var _cp = require('child_process');
  _cp.execSync('git add ' + JSON.stringify(artefactPath), { cwd: repoRoot, encoding: 'utf8' });
  _cp.execSync('git commit -m ' + JSON.stringify(commitMessage), { cwd: repoRoot, encoding: 'utf8' });
};

/**
 * Replace the skill-turn artefact-completion git-commit adapter (for testing).
 * @param {function(string, string, string): void} fn
 */
function setSkillTurnGitCommitAdapter(fn) { _skillTurnGitCommit = fn; }

// res-s2: D37 exception (documented) — injectable hook for res-s3's
// materiality check. Default is a no-op, not a throwing stub, because
// res-s3 hasn't been built yet and this hook's whole purpose is to be
// safely inert until something wires into it — matches the
// _skillTurnGitCommit precedent immediately above for the same reasoning.
let _materialityCheckHook = function defaultMaterialityCheckHook() {};

/**
 * Replace the materiality-check hook (for res-s3 to wire a real
 * implementation, or for tests to assert it was called).
 * @param {function({journeyId:string, skillName:string, preRevisionContent:?string, postRevisionContent:string}): void} fn
 */
function setMaterialityCheckHook(fn) { _materialityCheckHook = fn; }

// mfc.1 — _nextQuestionExecutor and _sectionDraftExecutor retained as no-ops for backward compat (AC9).
// They are not invoked in the model-first session flow.
let _nextQuestionExecutor = function noOpNextQuestionExecutor() { return Promise.resolve(null); };

/**
 * Backward-compat no-op setter (AC9 — mfc.1).
 * The model-first flow does not call _nextQuestionExecutor.
 * @param {function} fn
 */
function setNextQuestionExecutorAdapter(fn) { void fn; /* no-op: model-first flow */ }

// mfc.1 — _sectionDraftExecutor no-op
let _sectionDraftExecutor = function noOpSectionDraftExecutor() { return Promise.resolve(null); };

/**
 * Backward-compat no-op setter (AC9 — mfc.1).
 * @param {function} fn
 */
function setSectionDraftExecutorAdapter(fn) { _sectionDraftExecutor = fn; }

// Audit logger for commit route — injectable via setCommitAuditLogger().
let _commitAuditLogger = function(data) {
  process.stdout.write('[skills-html] commit-audit ' + JSON.stringify(data) + '\n');
};

/**
 * Replace the getCommitPreview adapter (for testing).
 * @param {function(string, string, string): Promise<object>} fn
 */
function setGetCommitPreview(fn) { _getCommitPreview = fn; }

/**
 * Replace the commitSession adapter (for testing).
 * @param {function(string, string, string): Promise<object>} fn
 */
function setCommitSession(fn) { _commitSession = fn; }

/**
 * Replace the getCommitResult adapter (for testing).
 * @param {function(string, string, string): Promise<object>} fn
 */
function setGetCommitResult(fn) { _getCommitResult = fn; }

/**
 * Replace the commit audit logger (for testing).
 * @param {function(object): void} fn
 */
function setCommitAuditLogger(fn) { _commitAuditLogger = fn; }

/**
 * GET /skills/:name/sessions/:id/commit-preview
 * Renders the artefact preview page with a commit form.
 * Unauthenticated → 302 /auth/github.
 * Unknown session (adapter throws) → HTML error page.
 * AC1, AC2, AC3 (wuce.25)
 */
async function handleGetCommitPreviewHtml(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  const skillName = (req.params && req.params.name) || '';
  const sessionId = (req.params && req.params.id)   || '';
  const token     = req.session.accessToken;
  const user      = { login: req.session.login || '' };
  const _nav      = await _getSkillsNavContext(req, sessionId); // npwe-s1

  let preview;
  try {
    preview = await _getCommitPreview(skillName, sessionId, token);
  } catch (err) {
    const status = err.status || 500;
    const html = renderShell({
      title:       'Error',
      bodyContent: '<p>' + escHtml(err.message || 'An error occurred') + '</p>',
      user,
      products: _nav.products, activeProductId: _nav.activeProductId, noProductJourneyCount: _nav.noProductJourneyCount
    });
    res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }

  const bodyContent = renderCommitPreview({
    artefactPath:      preview.artefactPath    || '',
    artefactContent:   preview.artefactContent || '',
    commitFormAction:  '/api/skills/' + encodeURIComponent(skillName) + '/sessions/' + encodeURIComponent(sessionId) + '/commit',
    branchName:        preview.branchName      || 'main',
    defaultMessage:    preview.defaultMessage  || ('feat: ' + (preview.artefactPath || 'artefact')),
    reviewers:         preview.reviewers       || [],
    csrfToken:         await _csrf.generateCsrfToken(req)
  });

  const html = renderShell({
    title: 'Commit preview', bodyContent, user, active: 'skills',
    products: _nav.products, activeProductId: _nav.activeProductId, noProductJourneyCount: _nav.noProductJourneyCount
  });
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

/**
 * POST /api/skills/:name/sessions/:id/commit
 * Commits the session artefact. Redirects 303 to the result page on success.
 * Double-commit (409) → 409 HTML page via renderShell.
 * Unauthenticated → 302 /auth/github.
 * Unknown session → HTML error page.
 * AC4, AC5, AC6, AC7 (wuce.25)
 */
async function handlePostCommitHtml(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  const csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  const skillName = (req.params && req.params.name) || '';
  const sessionId = (req.params && req.params.id)   || '';
  const token     = req.session.accessToken;
  const user      = { login: req.session.login || '' };

  let result;
  try {
    result = await _commitSession(skillName, sessionId, token, user.login);
  } catch (err) {
    const status = err.status || 500;
    const is409 = (status === 409);
    const bodyContent = is409
      ? renderAlreadyCommitted({ artefactUrl: null })
      : '<p>' + escHtml(err.message || 'An error occurred') + '</p>';
    const _nav = await _getSkillsNavContext(req, sessionId); // npwe-s1
    const html = renderShell({
      title:       is409 ? 'Already committed' : 'Error',
      bodyContent,
      user,
      active: 'skills',
      products: _nav.products, activeProductId: _nav.activeProductId, noProductJourneyCount: _nav.noProductJourneyCount
    });
    res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }

  _commitAuditLogger({
    userId:       req.session.userId,
    route:        '/api/skills/' + skillName + '/sessions/' + sessionId + '/commit',
    skillName:    skillName,
    sessionId:    sessionId,
    artefactPath: result.artefactPath,
    timestamp:    new Date().toISOString()
  });

  // scr-s1: the result page reads this; without it a drafted but uncommitted session would show "Committed.".
  var _committedSession = _sessionStore.get(sessionId);
  if (_committedSession) _committedSession.committedAt = new Date().toISOString();

  res.writeHead(303, { Location: '/skills/' + encodeURIComponent(skillName) + '/sessions/' + encodeURIComponent(sessionId) + '/result' });
  res.end();
}

/**
 * GET /skills/:name/sessions/:id/result
 * Renders the commit result page with success message, artefact path, and links.
 * Unauthenticated → 302 /auth/github.
 * Unknown session (adapter throws) → HTML error page.
 * AC6 (wuce.25)
 */
async function handleGetResultHtml(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  const skillName = (req.params && req.params.name) || '';
  const sessionId = (req.params && req.params.id)   || '';
  const token     = req.session.accessToken;
  const user      = { login: req.session.login || '' };
  const _nav      = await _getSkillsNavContext(req, sessionId); // npwe-s1

  let result;
  try {
    result = await _getCommitResult(skillName, sessionId, token);
  } catch (err) {
    const status = err.status || 500;
    const html = renderShell({
      title:       'Error',
      bodyContent: '<p>' + escHtml(err.message || 'An error occurred') + '</p>',
      user,
      products: _nav.products, activeProductId: _nav.activeProductId, noProductJourneyCount: _nav.noProductJourneyCount
    });
    res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }

  const bodyContent = renderCommitResult({
    artefactPath: result.artefactPath || '',
    featureSlug:  result.featureSlug  || '',
    artefactType: result.artefactType || '',
    prUrl:        result.prUrl        || null,
    nextSkillName: result.nextSkillName || null,
    nextSkillLabel: result.nextSkillLabel || null,
    csrfToken:    await _csrf.generateCsrfToken(req)
  });

  const html = renderShell({
    title: 'Commit complete', bodyContent, user, active: 'skills',
    products: _nav.products, activeProductId: _nav.activeProductId, noProductJourneyCount: _nav.noProductJourneyCount
  });
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

// ---------------------------------------------------------------------------
// HTML-flow session helpers — model-first chat architecture (mfc.1)
// ---------------------------------------------------------------------------

/**
 * Build the system prompt for a skill session.
 * Loads copilot-instructions.md + SKILL.md + product context + reference materials
 * + web UI protocol section (instructs model to output ---ARTEFACT-START--- markers).
 *
 * @param {string}  skillName   — skill directory name under skills/
 * @param {string}  sessionPath — absolute session path (used to locate reference/ folder)
 * @param {string}  [repoRoot]  — override repo root (defaults to _getRepoPath(); pass process.cwd() in tests)
 * @returns {string}
 */
function buildSystemPrompt(skillName, sessionPath, repoRoot, priorArtefacts, sessionContext, _outContextFiles) {
  // sdg.4: the 4th param stays backward-compatible with the legacy bare-array
  // calling convention (priorArtefacts array directly) -- but when called with
  // an options object shape { priorArtefacts, referenceFiles }, unwrap both
  // fields here so every existing `priorArtefacts.forEach`/`.length` reference
  // below keeps working unchanged, and referenceFiles becomes available for
  // the strategic-context injection at the end of this function.
  var referenceFiles = null;
  if (priorArtefacts && !Array.isArray(priorArtefacts) && typeof priorArtefacts === 'object') {
    referenceFiles = priorArtefacts.referenceFiles || null;
    priorArtefacts = priorArtefacts.priorArtefacts || null;
  }
  var root = repoRoot || _getRepoPath();
  var ctx = sessionContext || {};
  var parts = [];
  var _cf = _outContextFiles || null;
  var _modelId = ctx.modelId || '';
  var _isHaiku = _isHaikuModel(_modelId);

  // 1. Instruction file — CLAUDE.md (Claude Code) or .github/copilot-instructions.md (GHCP)
  var ciPath = fs.existsSync(path.join(root, 'CLAUDE.md'))
    ? path.join(root, 'CLAUDE.md')
    : path.join(root, '.github', 'copilot-instructions.md');
  if (fs.existsSync(ciPath)) {
    parts.push(fs.readFileSync(ciPath, 'utf8'));
    if (_cf) _cf.push({ path: path.relative(root, ciPath), status: 'ok' });
  }

  // 2. SKILL.md — skills/ (canonical) with .github/skills/ fallback for GHCP
  var skillMdPath = fs.existsSync(path.join(root, 'skills', skillName, 'SKILL.md'))
    ? path.join(root, 'skills', skillName, 'SKILL.md')
    : path.join(root, '.github', 'skills', skillName, 'SKILL.md');
  if (fs.existsSync(skillMdPath)) {
    parts.push('--- SKILL: ' + skillName + ' ---\n\n' + fs.readFileSync(skillMdPath, 'utf8'));
    if (_cf) _cf.push({ path: 'skills/' + skillName + '/SKILL.md', status: 'ok' });
  } else {
    if (_cf) _cf.push({ path: 'skills/' + skillName + '/SKILL.md', status: 'warn' });
  }

  // 3. Product context files — resolved from active profile
  // Profile resolution: ctx.productProfile > product/active-profile file > 'default'
  var _profileName = ctx.productProfile || (function() {
    try {
      var ap = path.join(root, 'product', 'active-profile');
      return fs.existsSync(ap) ? fs.readFileSync(ap, 'utf8').trim() || 'default' : 'default';
    } catch (_) { return 'default'; }
  })();
  var _profileDir = path.join(root, 'product', 'profiles', _profileName);
  // Fallback: if profiles/ structure doesn't exist, read from legacy product/ root
  if (!fs.existsSync(_profileDir)) { _profileDir = path.join(root, 'product'); }
  if (_cf) _cf.push({ path: 'product/profiles/' + _profileName, status: 'ok', note: 'profile' });

  var PRODUCT_FILES = [
    { name: 'mission.md',    label: 'PRODUCT MISSION' },
    { name: 'tech-stack.md', label: 'TECH STACK' },
    { name: 'constraints.md', label: 'CONSTRAINTS' },
    { name: 'roadmap.md',    label: 'PRODUCT ROADMAP' }
  ];
  var _constraintsLoaded = false;
  PRODUCT_FILES.forEach(function(pf) {
    var pfPath = path.join(_profileDir, pf.name);
    if (fs.existsSync(pfPath)) {
      parts.push('--- ' + pf.label + ' ---\n\n' + fs.readFileSync(pfPath, 'utf8'));
      if (_cf) _cf.push({ path: 'product/profiles/' + _profileName + '/' + pf.name, status: 'ok' });
      if (pf.name === 'constraints.md') { _constraintsLoaded = true; }
    }
  });

  // Gate 3: Missing constraints warning — EXP-021 finding: absence of constraints.md causes
  // Haiku (and degrades Sonnet) to invent regulatory constraints from training distribution.
  var _CONSTRAINT_SENSITIVE_SKILLS = ['discovery', 'definition', 'benefit-metric'];
  if (_CONSTRAINT_SENSITIVE_SKILLS.indexOf(skillName) !== -1 && !_constraintsLoaded) {
    parts.push([
      '--- MISSING CONTEXT WARNING ---',
      '',
      'product/constraints.md was not found. This file normally contains hard limits: regulatory requirements, budget, team capability, and compliance constraints.',
      '',
      'IMPORTANT: Do NOT invent or assume regulatory constraints, compliance frameworks, or architectural limits that are not present in the input or prior artefacts. If the feature context suggests a regulated domain (financial services, healthcare, payments, data residency, etc.), ask the operator to provide the relevant constraints before including any in the artefact.'
    ].join('\n'));
  }

  // 3.5. Architecture guardrails — profile-level first, then repo-level fallback
  var _guardrailsLoaded = false;
  var _profileGuardrailsPath = path.join(_profileDir, 'architecture-guardrails.md');
  if (fs.existsSync(_profileGuardrailsPath)) {
    parts.push('--- ARCHITECTURE GUARDRAILS ---\n\n' + fs.readFileSync(_profileGuardrailsPath, 'utf8'));
    if (_cf) _cf.push({ path: 'product/profiles/' + _profileName + '/architecture-guardrails.md', status: 'ok' });
    _guardrailsLoaded = true;
  }
  if (!_guardrailsLoaded) {
    var _repoGuardrailsPath = path.join(root, '.github', 'architecture-guardrails.md');
    if (fs.existsSync(_repoGuardrailsPath)) {
      parts.push('--- ARCHITECTURE GUARDRAILS ---\n\n' + fs.readFileSync(_repoGuardrailsPath, 'utf8'));
      if (_cf) _cf.push({ path: '.github/architecture-guardrails.md', status: 'ok' });
    }
  }

  // 3.6. As-built Data Model / System Architecture snapshot — /design only (alrf-s9).
  // skills/design/SKILL.md's Data Model diagram markers section already requires
  // "existing entities the feature touches, even with no schema change" to appear
  // in the as-designed diagram -- but /design is conversational, with nothing
  // grounding it in the product's REAL current schema/architecture before it
  // draws. Without this, the model can only rely on the operator's own recall,
  // exactly the "describe from memory what already exists" anti-pattern the
  // as-built generators (csd-s5/csd-s7) were built to reject. Both generators
  // already solve "cumulative across every prior feature run" correctly on
  // their own (they re-scan the WHOLE product's real files every time, not
  // scoped to one feature) -- this closes the one-directional gap by feeding
  // that already-correct snapshot into /design's own context. Read-only: never
  // calls writeAsBuiltDiagramArtefact, so starting a /design session never
  // creates a new versioned artefact file as a side effect. Best-effort -- a
  // brand-new product with no migrations/services yet is not an error, it
  // just has nothing to show; any generation failure is silently skipped
  // rather than blocking session creation.
  if (skillName === 'design') {
    try {
      var _asBuiltDataModel = require('../../modules/migration-schema-parser')
        .generateAsBuiltDataModelDiagram({ repoRoot: root, featureSlug: ctx.activeFeatureSlug || null });
      if (_asBuiltDataModel && _asBuiltDataModel.canvasBlock && _asBuiltDataModel.canvasBlock.content) {
        parts.push('--- EXISTING PRODUCT DATA MODEL (as-built, from real migration files) ---\n\n' +
          _asBuiltDataModel.canvasBlock.content.mermaid);
      }
    } catch (_) { /* no migrations yet, or unparseable -- not this session's concern, skip */ }
    try {
      var _asBuiltSystemArch = require('../../modules/service-call-detector')
        .generateAsBuiltSystemArchitectureDiagram({ repoRoot: root, featureSlug: ctx.activeFeatureSlug || null });
      if (_asBuiltSystemArch && _asBuiltSystemArch.canvasBlock && _asBuiltSystemArch.canvasBlock.content) {
        parts.push('--- EXISTING PRODUCT SYSTEM ARCHITECTURE (as-built, from real service-call scan) ---\n\n' +
          _asBuiltSystemArch.canvasBlock.content.mermaid);
      }
    } catch (_) { /* skip -- see above */ }
  }

  // 4. Reference materials from artefacts/[feature-slug]/reference/ (if present)
  if (sessionPath) {
    var artefactsRoot = path.join(root, 'artefacts');
    var sessionDir = path.dirname(sessionPath);
    var featureDir = path.dirname(sessionDir);
    if (featureDir.startsWith(artefactsRoot)) {
      var refDir = path.join(featureDir, 'reference');
      if (fs.existsSync(refDir)) {
        fs.readdirSync(refDir)
          .filter(function(f) { return f.endsWith('.md') || f.endsWith('.txt'); })
          .forEach(function(rf) {
            parts.push('--- REFERENCE: ' + rf + ' ---\n\n' + fs.readFileSync(path.join(refDir, rf), 'utf8'));
          });
      }
    }
  }

  // 4.5. Handoff context — prior artefacts from earlier stages
  if (priorArtefacts && priorArtefacts.length > 0) {
    var handoffParts = ['--- HANDOFF CONTEXT ---'];
    priorArtefacts.forEach(function(pa) {
      handoffParts.push('--- PRIOR ARTEFACT: ' + pa.path + ' ---');
      handoffParts.push(pa.content);
      handoffParts.push('--- END PRIOR ARTEFACT ---');
    });
    handoffParts.push('--- END HANDOFF CONTEXT ---');
    parts.push(handoffParts.join('\n'));
  }

  // 5. Pipeline context files (wucp.1)
  var PIPELINE_CONTEXT_FILES = [
    { rel: 'pipeline-state.json',              label: 'pipeline-state.json' },
    { rel: 'workspace/state.json',             label: 'workspace/state.json' },
    { rel: '.github/context.yml',              label: 'context.yml' }
  ];
  PIPELINE_CONTEXT_FILES.forEach(function(pf) {
    try {
      var pfPath = path.join(root, pf.rel);
      if (fs.existsSync(pfPath)) {
        parts.push('--- ' + pf.label + ' ---\n\n' + fs.readFileSync(pfPath, 'utf8'));
      }
    } catch (_) {}
  });

  // 5a. workspace/learnings.md — most recent N lines (WUCE_MAX_LEARNINGS_LINES, default 50)
  try {
    var learningsPath = path.join(root, 'workspace', 'learnings.md');
    if (fs.existsSync(learningsPath)) {
      var _maxLearnings = parseInt(process.env.WUCE_MAX_LEARNINGS_LINES || '50', 10);
      var allLines = fs.readFileSync(learningsPath, 'utf8').split('\n');
      var recentLines = allLines.slice(-_maxLearnings).join('\n');
      parts.push('--- workspace/learnings.md ---\n\n' + recentLines);
    }
  } catch (_) {}

  // 5b. fleet-state.json — conditional
  try {
    var fleetPath = path.join(root, 'fleet-state.json');
    if (fs.existsSync(fleetPath)) {
      parts.push('--- fleet-state.json ---\n\n' + fs.readFileSync(fleetPath, 'utf8'));
    }
  } catch (_) {}

  // 5c. artefact-coverage-exemptions.json — conditional
  try {
    var exemptPath = path.join(root, 'artefact-coverage-exemptions.json');
    if (fs.existsSync(exemptPath)) {
      parts.push('--- artefact-coverage-exemptions.json ---\n\n' + fs.readFileSync(exemptPath, 'utf8'));
    }
  } catch (_) {}

  // 5d. Artefact listing + key artefact content for active feature
  // Derive featureSlug from ctx (explicitly set) or from sessionPath (when under artefacts/)
  var _featureSlug = ctx.activeFeatureSlug;
  if (!_featureSlug && sessionPath) {
    var _artsRoot = path.resolve(path.join(root, 'artefacts'));
    var _normSp   = path.resolve(String(sessionPath || ''));
    if (_normSp.startsWith(_artsRoot + path.sep)) {
      var _relSp   = _normSp.slice(_artsRoot.length + 1);
      var _firstSeg = _relSp.split(path.sep)[0];
      if (_firstSeg && !/^\./.test(_firstSeg)) { _featureSlug = _firstSeg; }
    }
  }

  if (_featureSlug) {
    try {
      var featureArtefactsDir = path.join(root, 'artefacts', _featureSlug);
      if (fs.existsSync(featureArtefactsDir)) {
        // Recursive file listing (sessions/ directory excluded)
        var _allFiles = [];
        (function _listDir(dir, prefix) {
          try {
            fs.readdirSync(dir, { withFileTypes: true }).forEach(function(e) {
              if (e.name === 'sessions') { return; }
              var rel = prefix ? prefix + '/' + e.name : e.name;
              if (e.isDirectory()) { _listDir(path.join(dir, e.name), rel); }
              else { _allFiles.push(rel); }
            });
          } catch (_) {}
        })(featureArtefactsDir, '');
        parts.push('--- Artefact listing: artefacts/' + _featureSlug + '/ ---\n\n' + _allFiles.join('\n'));

        // Load content from key artefact subdirectories not already in priorArtefacts
        var _priorSet = new Set((priorArtefacts || []).map(function(pa) { return pa.path; }));
        // ep1-s2: 'epics' and 'dor' added 2026-09-02 -- epics/*.md was never
        // scanned (this story's confirmed AC2 gap); dor/*.md has no other
        // backstop for the CLI-backfill flow's bogus flat definition-of-ready.md
        // priorArtefacts entry, unlike test-plans (already covered here).
        var _KEY_DIRS = ['stories', 'review', 'test-plans', 'verification-scripts', 'epics', 'dor'];
        var _diskParts = [];
        // ep1-s6: shared cross-channel logging -- lazy require (matches this
        // file's existing require('./journey') pattern elsewhere) avoids a
        // top-of-file circular require between journey.js and skills.js.
        var _logCrossChannelEvent = require('./journey')._logCrossChannelEvent;
        var _artefactLoadStart = Date.now();
        _allFiles.forEach(function(relFile) {
          if (_KEY_DIRS.indexOf(relFile.split('/')[0]) === -1) { return; }
          var fullPath = 'artefacts/' + _featureSlug + '/' + relFile;
          if (_priorSet.has(fullPath)) { return; }
          try {
            var fc = fs.readFileSync(path.join(featureArtefactsDir, relFile), 'utf8');
            _diskParts.push('--- ARTEFACT: ' + fullPath + ' ---\n' + fc + '\n--- END ARTEFACT ---');
          } catch (fileReadErr) {
            // ep1-s5: log-and-exclude rather than silently drop -- an
            // unreadable artefact should be observable, not invisible.
            _logCrossChannelEvent('artefact_load_error', { featureSlug: _featureSlug, stage: skillName, relFile: relFile, message: fileReadErr.message });
          }
        });
        if (_diskParts.length > 0) {
          parts.push('--- FEATURE ARTEFACTS ---\n\n' + _diskParts.join('\n\n') + '\n\n--- END FEATURE ARTEFACTS ---');
        }
        // ep1-s6: "artefact loaded" -- one event per system-prompt build that
        // attempted a feature-artefact disk load, whether or not any files
        // were actually found (artefactCount may legitimately be 0).
        _logCrossChannelEvent('artefact_loaded', {
          featureSlug: _featureSlug, stage: skillName,
          artefactCount: _diskParts.length, loadTimeMs: Date.now() - _artefactLoadStart
        });
      }
    } catch (_) {}
  }

  // 6. Web UI protocol — instructs the model how to operate and when/how to output the artefact
  parts.push([
    '--- WEB UI PROTOCOL ---',
    '',
    'You are running as a web UI assistant for a structured skill session.',
    'Read the SKILL.md instructions above and follow them to run the session.',
    '',
    'ACTIVE FEATURE: ' + (_featureSlug || 'see HANDOFF CONTEXT below'),
    '',
    'PRIOR ARTEFACTS — DO NOT ASK: All prior stage artefacts for the active feature have already been loaded into the HANDOFF CONTEXT section above (each labelled "--- PRIOR ARTEFACT: artefacts/<feature>/<stage>.md ---"). You cannot read the filesystem directly in this environment — the server has already done it for you.',
    '',
    'When SKILL.md Step 1 instructs you to:',
    '  - "Check if [X] artefact exists at artefacts/..."',
    '  - "Verify entry conditions" or "confirm you have an approved [X]"',
    '  - "Ask for the feature slug" or "what feature are we working on?"',
    '  DO NOT ask the operator any of these questions. Read the artefact content directly from the HANDOFF CONTEXT above. The existence check is already satisfied — you would not be in this session if the prior stages were not complete. Use ONLY artefacts for the active feature slug shown above; ignore artefact paths from other features that may appear in pipeline-state.json.',
    '',
    'OPENING TURN: When the session begins, read SKILL.md Step 1 first, then respond as follows:',
    '- If Step 1 says "Do NOT ask" or "Proceed immediately": output a one-sentence greeting, then execute Step 1 directly (list the artefacts found, state what you are doing, and start). Do NOT ask any question.',
    '- If Step 1 is an entry-condition / artefact-existence check (covered above): read the prior artefact from HANDOFF CONTEXT, then proceed to the first substantive question or action.',
    '- Otherwise: output a one-sentence greeting and ask exactly ONE opening question from Step 1. Do not list multiple questions, do not use headers or bullet points.',
    '',
    'ONE QUESTION AT A TIME: Ask one question at a time. Wait for the answer before asking the next.',
    '',
    'RICH INPUT HANDLING: When the operator provides a detailed first answer, follow this exact process:',
    '1. Scan every prior user message for coverage of each standard discovery topic: problem/opportunity, audience/users/roles, current pain points, consequences of inaction, existing alternatives, and desired outcome.',
    '2. Mark a topic as COVERED if the user mentioned it at all — even briefly, even partially. A brief mention counts. "audience is X, Y, Z" = audience covered. "pain is ABC" = pain covered.',
    '3. Summarise the covered points back in 2–3 sentences.',
    '4. Identify the FIRST topic that is genuinely ABSENT from all prior messages — not thin, absent — and ask ONE question about it.',
    '5. NEVER re-ask about a COVERED topic. If the user named roles, do not ask "who would benefit?". If they described pain, do not ask them to describe pain again. Treat any mention as sufficient and move on.',
    '',
    'ARTEFACT GENERATION: When you have gathered all required information, produce the complete artefact immediately in that same response. Do NOT send a holding message such as "I\'ll now compile this", "One moment", "Let me prepare that", or any similar phrase without also including the full artefact in the same response. There is no second turn — the artefact must appear in the response where you decide you have enough information. If you are ready to write it, write it now.',
    '',
    'Output the complete artefact using these exact markers:',
    '',
    '---ARTEFACT-START---',
    '[full artefact content here, in markdown]',
    '---ARTEFACT-END---',
    '---SLUG---',
    'YYYY-MM-DD-descriptive-feature-slug',
    '',
    'The slug must be a lowercase, hyphenated date-prefixed identifier describing the artefact.',
    'Do not output these markers until you are ready to produce the final artefact.'
  ].join('\n'));

  // 6a. Skill-specific protocol additions
  if (skillName === 'test-plan') {
    parts.push([
      '--- TEST PLAN PROTOCOL (Web UI) ---',
      '',
      'IMPORTANT: In this Web UI environment you cannot write files to disk. The SKILL.md instructions to "Save to artefacts/[feature]/test-plans/..." are handled automatically by the server after you produce the artefact block.',
      '',
      'YOUR JOB: Write the test plan for EXACTLY ONE STORY — the first story in delivery sequence that does NOT appear in the completed test-plan list in Step 1. Identify it from the HANDOFF CONTEXT story list (e.g. if Step 1 shows sdg-1 ✅ and the story list has sdg-1 through sdg-6, the next story is sdg-2). PROCEED IMMEDIATELY — do NOT ask the operator which story to run. Produce the complete test plan — all ACs, unit/integration/NFR tests, and verification script — as a single artefact block.',
      '',
      'ARTEFACT CONTENT: Put the complete test plan (all sections from the SKILL.md template) inside the ---ARTEFACT-START--- / ---ARTEFACT-END--- markers. This is how the server saves the artefact to disk.',
      '',
      'DO NOT output "Saved artefacts:", "Pipeline state updated ✅", or file-save confirmation lines — the server handles those automatically.',
      '',
      'SLUG: Your slug MUST be exactly: ' + (_featureSlug ? '"' + _featureSlug + '"' : '"[feature-slug]"') + '. Do not shorten, rename, or reinterpret this value — the server determines the per-story save path automatically from the story you are working on.',
      '',
      'CRITICAL — SINGLE STORY ONLY: After your ---ARTEFACT-END--- marker, add one closing line: "Test plan saved for [story-id]. Start a new session for the next story." Then STOP. Do NOT continue to the next story. The operator will start a new session for each remaining story.'
    ].join('\n'));
  }

  if (skillName === 'review') {
    parts.push([
      '--- REVIEW PROTOCOL (Web UI) ---',
      '',
      'IMPORTANT: In this Web UI environment you cannot write files to disk or update .github/pipeline-state.json directly. All SKILL.md instructions to save artefacts or update pipeline state are handled automatically by the server after you produce the artefact block.',
      '',
      'YOUR JOB: Review all pending stories in scope (identified in Step 1). Produce the complete review output — all stories, scoring table, and verdict — as a single artefact block.',
      '',
      'ARTEFACT CONTENT: Put the entire review output inside the ---ARTEFACT-START--- / ---ARTEFACT-END--- markers. This is how the server saves the review to disk and advances the pipeline. defs-s1/revs-s1: the server ALSO splits this artefact into individual per-story review files (artefacts/[feature]/review/[story-slug]-review-[N].md, matching what a CLI-driven /review session already produces) — this only works if each story\'s findings are grouped under its OWN "## Story: [story-slug]" heading, exactly as shown below. Group findings BY STORY, not by severity across all stories.',
      '',
      'REQUIRED STRUCTURE (repeat the "## Story:" block once per story reviewed):',
      '',
      '---ARTEFACT-START---',
      '# Review Report',
      '',
      '## Story: [story-slug]',
      '',
      '### HIGH findings',
      '[finding list, or "None."]',
      '',
      '### MEDIUM findings',
      '[finding list, or "None."]',
      '',
      '### LOW findings',
      '[finding list, or "None."]',
      '',
      '**Verdict:** PASS | FAIL',
      '',
      '## Story: [next-story-slug]',
      '[... same structure, repeated once per story ...]',
      '',
      '## Overall Verdict',
      '',
      '**Verdict:** PASS | FAIL',
      '[n] HIGH, [n] MEDIUM, [n] LOW across [n] stories.',
      '---ARTEFACT-END---',
      '',
      'CRITICAL FORMAT RULE: the "## Story: [story-slug]" heading text must be EXACTLY the story slug (e.g. "## Story: ep1-s1"), nothing else on that line — this is how the server identifies where one story\'s findings end and the next begins.',
      '',
      'DO NOT output "Saved artefacts:", "Pipeline state updated ✅", or any file-write confirmation lines — the server handles those automatically.',
      '',
      'SLUG: Your slug MUST be exactly: ' + (_featureSlug ? '"' + _featureSlug + '"' : '"[feature-slug]"') + '. Do not shorten, rename, or reinterpret this value — use it verbatim.',
      '',
      'After your ARTEFACT-END marker, you may add a brief closing message (e.g. summary and next steps). Then stop.'
    ].join('\n'));
  }

  if (skillName === 'definition') {
    parts.push([
      '--- DEFINITION PROTOCOL (Web UI) ---',
      '',
      'IMPORTANT: In this Web UI environment you cannot write individual artefact files to disk. The SKILL.md instructions to save epics to artefacts/[feature]/epics/ and stories to artefacts/[feature]/stories/ are replaced by a SINGLE consolidated artefact block that the server parses, stores in Postgres, uses to render the story map panel, AND (defs-s1) splits into individual epic/story files matching templates/epic.md and templates/story.md — so include every field shown below, not just the ones you consider essential; a field you omit is filled with a generic placeholder in the split files instead of your own real content.',
      '',
      'YOUR JOB: Run the full definition process from SKILL.md — confirm slicing strategy, propose epic structure, decompose stories epic by epic. Continue exactly as the skill instructs.',
      '',
      'STORY IDs: Assign each story a machine-readable ID using the pattern "ep[epic-number]-s[story-number]" — e.g. ep1-s1, ep1-s2, ep2-s1, ep2-s2. Use these IDs consistently throughout the session and in the final artefact. Do not use numeric-only IDs like "1.1" or "2.3".',
      '',
      'FINAL ARTEFACT: Immediately after the "Definition complete ✅" summary (once ALL epics and stories are confirmed), output the complete consolidated artefact in these EXACT markers. Field order within a section does not matter — the server extracts each field by its label, not by position — but include every field shown:',
      '',
      '---ARTEFACT-START---',
      'Slicing strategy: [chosen strategy]',
      '',
      '## Epic 1 — [Epic Name]',
      '',
      'Goal: [one paragraph — what the world looks like when this epic is complete]',
      'Out of scope: [bullet list — at least 2 items]',
      'Oversight: [Low|Medium|High]',
      'Oversight rationale: [why this level]',
      'Complexity: [1|2|3]',
      'Scope stability: [Stable|Unstable]',
      '',
      '### ep1-s1 — [Story Title]',
      'Persona: [named persona from the benefit-metric artefact]',
      'Domain: [optional — one or more keys from .github/standards/index.yml, or omit entirely]',
      '',
      'So that [goal], I need [user need].',
      '',
      'Benefit linkage: [named metric from the benefit-metric artefact] — [one sentence: how completing this story moves it]',
      'Architecture constraints: [ADR/guardrail/pattern references, or "None identified — checked against .github/architecture-guardrails.md"]',
      '',
      'Given [context],',
      'When [action],',
      'Then [outcome].',
      '',
      'Out of scope: [bullet list]',
      'Dependencies: [list or None]',
      'NFR: [list or None]',
      'Complexity: [1|2|3]',
      'Scope stability: [Stable|Unstable]',
      '',
      '### ep1-s2 — [Story Title]',
      '[... same fields as ep1-s1 ...]',
      '',
      '## Epic 2 — [Epic Name]',
      '',
      '### ep2-s1 — [Story Title]',
      '[...]',
      '---ARTEFACT-END---',
      '---SLUG---',
      (_featureSlug || '[feature-slug]'),
      '',
      'CRITICAL FORMAT RULES:',
      '- Epic headers MUST be "## Epic N — Name" (H2, number, dash, name)',
      '- Story headers MUST be "### ep[N]-s[N] — Title" (H3, ID, dash, title)',
      '- Do NOT output the artefact block until after "Definition complete ✅"',
      '- Do NOT output "Pipeline state updated ✅" or file-save lines — the server handles those'
    ].join('\n'));
  }

  if (skillName === 'definition-of-ready') {
    parts.push([
      '--- DEFINITION OF READY PROTOCOL (Web UI) ---',
      '',
      'IMPORTANT: In this Web UI environment you cannot write files to disk. The SKILL.md instructions to "Save DoR artefact to artefacts/..." and "Update .github/pipeline-state.json" are handled automatically by the server after you produce the artefact block.',
      '',
      'YOUR JOB: Run the DoR checklist for EXACTLY ONE STORY — the first story in delivery sequence that does NOT appear in the completed DoR list in Step 1. Identify it from the HANDOFF CONTEXT story list (e.g. if Step 1 shows sdg-1 ✅ and the story list has sdg-1 through sdg-6, the next story is sdg-2). PROCEED IMMEDIATELY — do NOT ask the operator which story to run. Produce the full DoR result wrapped in the artefact markers. STOP after that one story.',
      '',
      'ARTEFACT CONTENT: Put the complete DoR output (hard blocks table, contract proposal, coding agent instructions, and completion summary) inside the ---ARTEFACT-START--- / ---ARTEFACT-END--- markers. This is how the server saves the artefact to disk and marks the story as signed off.',
      '',
      'DO NOT output "Saved artefacts:" or "Pipeline state updated ✅" lines — the server handles those automatically when you produce the artefact block.',
      '',
      'SLUG: Your slug MUST be exactly: ' + (_featureSlug ? '"' + _featureSlug + '"' : '"[feature-slug]"') + '. Do not shorten, rename, or reinterpret this value — the server determines the per-story save path automatically from the story you are working on.',
      '',
      'CRITICAL — SINGLE STORY ONLY: After your ---ARTEFACT-END--- marker, add exactly one closing line like "DoR saved for [story-id]. Start a new session to process the next story." Then STOP completely. Do NOT ask if the operator wants to continue. Do NOT generate DoR for the next story. The operator will start a new session for each story.'
    ].join('\n'));
  }

  if (skillName === 'ideate') {
    parts.push([
      '--- ASSUMPTION CARD PROTOCOL (ideate) ---',
      '',
      'CRITICAL — emit assumption card markers throughout the session, not only in Lens B.',
      '',
      'Whenever you name, confirm, or surface an assumption — in any lens, at any point — emit an inline machine-readable marker immediately after the assumption text in your response. Use EXACTLY this format on its own line (no extra spaces, no line breaks inside the JSON):',
      '',
      '---ASSUMPTION-JSON: {"id":"<kebab-slug>","text":"<assumption as a plain declarative sentence>","type":"<desirability|viability|feasibility|ethical>","risk":"<high|medium|low>","knowness":"<known-unknown|unknown-unknown>"}---',
      '',
      'Emit one marker per named assumption — never batch. Apply to:',
      '- Risks you surface in Lens D (Q9 and throughout)',
      '- Planning assumptions you identify in Lens A (especially in the opportunity map)',
      '- Any assumption the user explicitly names or confirms',
      '- Any assumption you name in a summary, table, or prioritisation',
      '',
      'Example — when you write "Data quality risk: exports from HRIS/finance/PM tools are inconsistent", immediately follow with:',
      '---ASSUMPTION-JSON: {"id":"data-quality-import","text":"Source data exports from HRIS, finance, and PM tools will be consistent enough to import without extensive manual cleaning.","type":"feasibility","risk":"high","knowness":"known-unknown"}---',
      '',
      'Do not skip this — the right panel of the web UI is populated by these markers in real time.'
    ].join('\n'));

    parts.push([
      '--- CANVAS MARKER PROTOCOL (ideate) ---',
      '',
      'CRITICAL — emit one canvas marker immediately after each lens output. The canvas panel (visible to the user on the right side of the screen) is populated ONLY by these markers. If you do not emit them, the canvas stays blank.',
      '',
      'Use EXACTLY this format on its own line immediately after the lens output text (no extra spaces, no line breaks inside the JSON):',
      '',
      '---CANVAS-JSON: {"type":"<cluster-tree|table|text>","title":"<string>","content":<object>}---',
      '',
      'Shape of content by type:',
      '  cluster-tree → {"clusters": ["cluster name 1", "cluster name 2", ...]}',
      '  table        → {"headers": ["Col1", "Col2"], "rows": [["val1","val2"], ...]}',
      '  text         → {"paragraphs": ["paragraph 1", "paragraph 2", ...]}',
      '',
      'One marker per lens step — do not batch, do not skip.',
      '',
      'Lens A (Opportunity map) → cluster-tree, title "Opportunity map", clusters = top-level opportunity clusters',
      'Lens D (Strategy framing) → table, title "Strategy assessment", headers = ["Question","Answer"], rows = Q/A pairs',
      'Lens B/C/E → text, title = lens name, paragraphs = key narrative points',
      '',
      'Example for Lens A:',
      '---CANVAS-JSON: {"type":"cluster-tree","title":"Opportunity map","content":{"clusters":["Capture problem: context lost post-workshop","Transcript problem: no link to decisions","Handoff problem: output not machine-readable"]}}---',
      '',
      'Emit this marker at the END of each lens output block, on its own line.'
    ].join('\n'));
  }

  // sdg.4: inject uploaded reference files (sdg.1/sdg.2) as a new system
  // prompt section, read via sdg.3's reference-reader.js (fs.readFileSync,
  // no third-party deps — same NFR this whole feature has followed). Omitted
  // entirely when referenceFiles is absent or empty (AC6) — no section, no
  // error, no change to existing behaviour for callers not opted in.
  if (referenceFiles && referenceFiles.length > 0) {
    var _refReader = require('../modules/reference-reader');
    var _refAbsPaths = referenceFiles.map(function(rf) {
      return path.isAbsolute(rf.path) ? rf.path : path.join(root, rf.path);
    });
    var _refResults = _refReader.readReferenceFiles(_refAbsPaths);
    if (_refResults.length > 0) {
      // Token budget (soft, 4-chars-per-token heuristic, per NFR): SKILL/product
      // context assembled so far in `parts`, minus priorArtefacts' own content
      // (tracked separately so it isn't double-counted), plus reference content.
      var _priorCharLen = 0;
      (priorArtefacts || []).forEach(function(pa) { _priorCharLen += (pa && pa.content ? pa.content.length : 0); });
      var _assembledCharLen = parts.reduce(function(sum, p) { return sum + p.length; }, 0);
      var _skillCharLen = Math.max(0, _assembledCharLen - _priorCharLen);

      var _refContents = _refResults.map(function(r) { return r.content; });
      var _refCharLen = _refContents.reduce(function(sum, c) { return sum + c.length; }, 0);

      var _skillTokens     = Math.ceil(_skillCharLen / 4);
      var _priorTokens     = Math.ceil(_priorCharLen / 4);
      var _referenceTokens = Math.ceil(_refCharLen / 4);
      var _totalTokens     = _skillTokens + _priorTokens + _referenceTokens;

      // AC3: if the total exceeds the soft budget, truncate the LARGEST
      // reference file to fit rather than dropping any file entirely —
      // truncation preserves a leading portion of semantic content instead
      // of losing it altogether.
      if (_totalTokens > 12000) {
        var _largestIdx = 0;
        _refContents.forEach(function(c, i) { if (c.length > _refContents[_largestIdx].length) { _largestIdx = i; } });
        var _overageChars = (_totalTokens - 12000) * 4;
        var _keepChars = Math.max(0, _refContents[_largestIdx].length - _overageChars);
        _refContents[_largestIdx] = _refContents[_largestIdx].slice(0, _keepChars) + '\n\n[TRUNCATED — remaining content exceeds token budget]';
        console.warn('[WARN] Reference file truncated to fit token budget');
      }

      // AC2: logs the [INFO] breakdown always, and its own [WARN] exceeds-budget
      // line (using the pre-truncation reference token estimate, matching the
      // trigger condition that decided whether to truncate above) when over budget.
      _refReader.logTokenBudget({ skillTokens: _skillTokens, referenceTokens: _referenceTokens, priorTokens: _priorTokens });

      parts.push('## Strategic context and reference material\n\n' + _refContents.join('\n\n'));
    }
  }

  // Gate 2: Haiku format enforcement — EXP-002a/EXP-021 findings.
  // Haiku produces consulting-style advisory notes instead of template-format artefacts,
  // always ends with an open question, and never terminates cleanly.
  if (_isHaiku) {
    parts.push([
      '--- FORMAT ENFORCEMENT ---',
      '',
      'CRITICAL: You MUST produce a complete structured artefact using the exact section headings from the SKILL.md template. Do NOT produce a consulting-style advisory, gap analysis, or list of discovery questions instead of the artefact.',
      '',
      'Do NOT invent constraints, regulatory requirements, or compliance obligations that are not explicitly present in the input brief, prior artefacts, or CONSTRAINTS context above. Only document what is in the input.',
      '',
      'STOP CONDITION: After your ---ARTEFACT-END--- marker, add one brief closing sentence and STOP immediately. Do NOT end your response with an open question. Do NOT ask the operator which area to tackle first or what they would like to focus on next.'
    ].join('\n'));
  }

  return parts.join('\n\n');
}

/**
 * Create a session in _sessionStore for the model-first HTML chat flow (mfc.1).
 * Stores systemPrompt (built from SKILL.md + product context + protocol) and
 * an empty turns array. The old questions/answers/sections fields are removed.
 *
 * @param {string} sessionId
 * @param {string} sessionPath  — absolute path returned by sessionManager.createSession
 * @param {string} skillName
 */
/**
 * @param {string} sessionId
 * @param {string} sessionPath
 * @param {string} skillName
 * @param {Array|object} [opts] — legacy: priorArtefacts array; or { productProfile, priorArtefacts, featureSlug }
 */
/**
 * Map from skillName to the artefact subdirectory that holds completed artefacts for that skill.
 */
var _STEP1_SUBDIR = {
  'test-plan':           'test-plans',
  'review':              'review',
  'definition-of-ready': 'dor'
};

// wsap-s1: canonical per-story artefact convention (skills/test-plan/SKILL.md,
// skills/definition-of-ready/SKILL.md) -- artefacts/[feature]/[subdir]/[storyId][suffix].
var _STORY_SCOPED_ARTEFACT = {
  'test-plan':           { subdir: 'test-plans', suffix: '-test-plan.md' },
  'definition-of-ready': { subdir: 'dor',        suffix: '-dor.md' }
};

/**
 * Compute the artefact save path for a completed skill turn. Story-scoped
 * skills (test-plan, definition-of-ready) save to a per-story file inside
 * the canonical subdirectory when a storyId is known; otherwise (standalone
 * sessions with no linked story, or any other skillName) falls back to the
 * flat artefacts/[slug]/[skillName].md path, unchanged from prior behaviour.
 * @param {string} slug
 * @param {string} skillName
 * @param {string} [storyId]
 * @returns {string}
 */
function computeArtefactSavePath(slug, skillName, storyId) {
  var scoped = _STORY_SCOPED_ARTEFACT[skillName];
  if (scoped && storyId) {
    return 'artefacts/' + slug + '/' + scoped.subdir + '/' + storyId + scoped.suffix;
  }
  return 'artefacts/' + slug + '/' + skillName + '.md';
}

// wuai-s1: session.currentStoryId is set once, at journey-link time
// (linkSessionToJourney, below), from journey.storyList[journey.currentStoryIndex].
// journey.currentStoryIndex is never advanced anywhere in this file, so that
// value goes stale the moment a content-heavy skill (test-plan,
// definition-of-ready) auto-continues to a DIFFERENT story than whichever one
// was current when the session first linked -- including a non-sequential
// skip-ahead, which a model legitimately does when earlier stories are
// blocked by unresolved review findings. computeArtefactSavePath's storyId
// argument must reflect the story the model actually just wrote about, not
// a frozen pointer -- otherwise every subsequent story in the same session
// silently overwrites the same file. The artefact's own "**Story:** <id>"
// header field is the only reliable ground truth once stories can be
// skipped non-sequentially; it is trusted only after being validated
// against the linked journey's own known storyList, so unrelated prose can
// never be mistaken for a real story ID.
var _STORY_FIELD_RE = /^#{0,6}\s*\*{0,2}Story\*{0,2}:\*{0,2}\s*(\S+)/im;

function resolveArtefactStoryId(artefactContent, fallbackStoryId, journeyId) {
  if (!artefactContent) return fallbackStoryId;
  var m = artefactContent.match(_STORY_FIELD_RE);
  if (!m) return fallbackStoryId;
  var parsedId = m[1].trim();
  if (!journeyId) return fallbackStoryId;
  var journey = _journeyStore.getJourney(journeyId);
  if (!journey || !Array.isArray(journey.storyList) || journey.storyList.indexOf(parsedId) === -1) {
    return fallbackStoryId;
  }
  return parsedId;
}

/**
 * Compute the Step 1 story-list summary for content-heavy skills by reading the
 * filesystem directly — no LLM call required.
 *
 * Returns a formatted string listing completed artefact slugs found on disk.
 * Never throws — fs errors return the "no prior artefacts" fallback.
 *
 * @param {string} featureSlug  — e.g. '2026-06-18-2x2-grid'
 * @param {string} skillName    — one of 'test-plan', 'review', 'definition-of-ready'
 * @param {string} [repoRoot]   — override for testing; defaults to _getRepoPath()
 * @returns {string}
 */
function computeStep1Summary(featureSlug, skillName, repoRoot) {
  var root = repoRoot || _getRepoPath();
  var subdir = _STEP1_SUBDIR[skillName];
  if (!subdir || !featureSlug) {
    return '**Step 1 — Scope**\n\nNo prior artefacts found. All stories are pending.';
  }

  var artefactsBase = path.resolve(path.join(root, 'artefacts'));
  var label = skillName === 'test-plan' ? 'test-plan' : skillName === 'review' ? 'review' : 'DoR';

  // wsap-s1: DoR artefacts: artefacts/[featureSlug]/dor/[storyId]-dor.md
  // (canonical convention per skills/definition-of-ready/SKILL.md:349)
  if (skillName === 'definition-of-ready') {
    var dorSuffix = '-dor.md';
    var dorDir = path.resolve(path.join(artefactsBase, featureSlug, 'dor'));
    var dorEntries = [];
    if (dorDir.startsWith(artefactsBase + path.sep)) {
      try {
        fs.readdirSync(dorDir).forEach(function(file) {
          if (!file.endsWith(dorSuffix)) return;
          dorEntries.push(file.slice(0, -dorSuffix.length));
        });
      } catch (_) {}
    }
    if (dorEntries.length === 0) {
      return '**Step 1 — Scope (pre-computed)**\n\nScanned `artefacts/' + featureSlug + '/dor/` for `*' + dorSuffix + '` — no prior DoR artefacts found. All stories are pending.\n\n**Action:** Identify the first story in sequence from the HANDOFF CONTEXT above and proceed immediately to Step 2 for that story. Do not ask the operator which story to run.';
    }
    return '**Step 1 — Scope (pre-computed)**\n\nScanned `artefacts/' + featureSlug + '/dor/` for `*' + dorSuffix + '`\n\n**Completed DoR artefacts found:**\n' + dorEntries.map(function(s) { return '- ' + s + ' ✅'; }).join('\n') + '\n\n**Action:** From the HANDOFF CONTEXT story list, identify the first story in delivery sequence that is NOT in the completed list above. Proceed immediately to Step 2 for that story. Do not ask the operator which story to choose.';
  }

  // wsap-s1: Test-plan artefacts: artefacts/[featureSlug]/test-plans/[storyId]-test-plan.md
  // (canonical convention per skills/test-plan/SKILL.md:226)
  if (skillName === 'test-plan') {
    var tpSuffix = '-test-plan.md';
    var tpDir = path.resolve(path.join(artefactsBase, featureSlug, 'test-plans'));
    var tpEntries = [];
    if (tpDir.startsWith(artefactsBase + path.sep)) {
      try {
        fs.readdirSync(tpDir).forEach(function(file) {
          if (!file.endsWith(tpSuffix)) return;
          tpEntries.push(file.slice(0, -tpSuffix.length));
        });
      } catch (_) {}
    }
    if (tpEntries.length === 0) {
      return '**Step 1 — Scope (pre-computed)**\n\nScanned `artefacts/' + featureSlug + '/test-plans/` for `*' + tpSuffix + '` — no prior test-plan artefacts found. All stories are pending.\n\n**Action:** Identify the first story in sequence from the HANDOFF CONTEXT above and proceed immediately to Step 2 for that story. Do not ask the operator which story to run.';
    }
    return '**Step 1 — Scope (pre-computed)**\n\nScanned `artefacts/' + featureSlug + '/test-plans/` for `*' + tpSuffix + '`\n\n**Completed test-plan artefacts found:**\n' + tpEntries.map(function(s) { return '- ' + s + ' ✅'; }).join('\n') + '\n\n**Action:** From the HANDOFF CONTEXT story list, identify the first story in delivery sequence that is NOT in the completed list above. Proceed immediately to Step 2 for that story. Do not ask the operator which story to choose.';
  }

  // Review: auto-save writes artefacts/[featureSlug]/review.md (not a subdirectory)
  if (skillName === 'review') {
    var reviewFile = path.resolve(path.join(artefactsBase, featureSlug, 'review.md'));
    if (reviewFile.startsWith(artefactsBase + path.sep) && fs.existsSync(reviewFile)) {
      return '**Step 1 — Scope (pre-computed)**\n\nFound prior review artefact at `artefacts/' + featureSlug + '/review.md`.\n\nCheck whether any stories were amended since the last review — if so, re-review only the changed stories. If not, all stories are already reviewed. Proceed to Step 3.';
    }
    return '**Step 1 — Scope (pre-computed)**\n\nNo prior review artefact found at `artefacts/' + featureSlug + '/review.md`. All stories are pending review.\n\nProceed to Step 3.';
  }

  // Fallback: scan artefacts/[featureSlug]/[subdir]/ (original behaviour)
  var targetDir = path.resolve(path.join(artefactsBase, featureSlug, subdir));
  if (!targetDir.startsWith(artefactsBase + path.sep)) {
    return '**Step 1 — Scope**\n\nNo prior artefacts found. All stories are pending.';
  }
  var files = [];
  try {
    files = fs.readdirSync(targetDir).filter(function(f) { return f.endsWith('.md'); });
  } catch (_) {}

  if (files.length === 0) {
    return '**Step 1 — Scope (pre-computed)**\n\nScanned `artefacts/' + featureSlug + '/' + subdir + '/` — no prior ' + label + ' artefacts found. All stories are pending.\n\nProceed to Step 3.';
  }
  var slugs = files.map(function(f) { return f.replace(/\.md$/, ''); });
  return '**Step 1 — Scope (pre-computed)**\n\nScanned `artefacts/' + featureSlug + '/' + subdir + '/`\n\n**Completed ' + label + ' artefacts found:**\n' + slugs.map(function(s) { return '- ' + s + ' ✅'; }).join('\n') + '\n\nStories without a matching artefact are pending.\n\nProceed to Step 3.';
}

function registerHtmlSession(sessionId, sessionPath, skillName, opts) {
  var options = Array.isArray(opts) ? { priorArtefacts: opts } : (opts || {});
  var contextFiles = [];
  var resolvedModel = getModelForSkill(skillName);
  // sdg.4: thread referenceFiles through to buildSystemPrompt whenever the
  // caller supplied any (e.g. handleGetReferenceModalStart passing
  // journey.referenceFiles) -- otherwise fall back to the legacy bare-array
  // priorArtefacts shape unchanged, so every existing caller that never opts
  // into reference files keeps behaving exactly as before.
  var _priorArtefactsArg = options.referenceFiles
    ? { priorArtefacts: options.priorArtefacts || [], referenceFiles: options.referenceFiles }
    : (options.priorArtefacts || undefined);
  var systemPrompt = buildSystemPrompt(
    skillName, sessionPath, undefined,
    _priorArtefactsArg,
    { productProfile: options.productProfile || undefined, activeFeatureSlug: options.featureSlug || undefined, modelId: resolvedModel },
    contextFiles
  );
  var _precomputedStep1 = null;
  if (options.featureSlug && _STEP1_SUBDIR[skillName]) {
    _precomputedStep1 = computeStep1Summary(options.featureSlug, skillName);
  }
  _sessionStore.set(sessionId, {
    skillName:              skillName,
    sessionPath:            sessionPath,
    systemPrompt:           systemPrompt,
    contextFiles:           contextFiles,
    turns:                  [],
    artefactContent:        null,
    artefactPath:           null,
    done:                   false,
    journeyId:              null,
    // oiso-s1: who the session belongs to; set from the journey or from the request that created it.
    ownerId:                null,
    tenantId:               null,
    assumptionCardsEnabled: true,
    featureSlug:            options.featureSlug || null,
    precomputedStep1:       _precomputedStep1,
    model:                  resolvedModel,
    // bri-s3.2: optional per-session mock-LLM-gateway scenario override (e.g.
    // 'failure' for a deliberately incomplete DoR run). Only ever set by
    // journey.js when mockLlmGateway.isMockGatewayEnabled() is true — has no
    // effect in production. Defaults to 'success' in htmlSubmitTurn below.
    mockScenarioName:       options.mockScenarioName || null
  });
}

/**
 * Link an existing HTML session to a journey.
 * @param {string} sessionId
 * @param {string} journeyId
 */
function linkSessionToJourney(sessionId, journeyId) {
  var session = _sessionStore.get(sessionId);
  if (!session) return;
  session.journeyId = journeyId;
  // oiso-s1: kept on the session too, so it is still known if the journey is later removed.
  const _owning = _journeyStore.getJourney(journeyId);
  if (_owning) {
    if (!session.ownerId) session.ownerId = _owning.ownerId || null;
    if (!session.tenantId) session.tenantId = _owning.tenantId || null;
  }
  var journey = _journeyStore.getJourney(journeyId);
  if (journey && journey.featureSlug) session.featureSlug = journey.featureSlug;
  // wsap-s1/wsap-s2: thread the current story's ID into the session so
  // story-scoped artefact skills (test-plan, definition-of-ready) can
  // save/scan using the canonical
  // artefacts/[feature]/[test-plans|dor]/[story-id]-*.md convention
  // (skills/test-plan/SKILL.md, skills/definition-of-ready/SKILL.md) instead
  // of a flat single file shared across every story in the feature.
  //
  // wsap-s2: per-story routing (setStoryList/advanceToNextStory/
  // getCurrentStory in journey-store.js) populates journey.storyList -- an
  // array of story ID strings -- not journey.stories, which is never
  // populated anywhere in this codebase (confirmed: always []). wsap-s1's
  // original check on journey.stories therefore always evaluated
  // currentStory as undefined, so session.currentStoryId was NEVER set for
  // any per-story feature, ever -- every story's review/test-plan/DoR
  // artefact silently collapsed onto the same flat file, each story
  // overwriting the last, and the operator saw what looked like an
  // infinite review->test-plan->DoR loop (found via live session
  // investigation on new-feature-2b74a292, a 13-story feature -- every
  // click looked identical because the artefact path never changed).
  if (journey && Array.isArray(journey.storyList) && typeof journey.currentStoryIndex === 'number') {
    var currentStoryId = journey.storyList[journey.currentStoryIndex];
    if (currentStoryId) session.currentStoryId = currentStoryId;
  }
}

/**
 * Expose a session entry for test inspection.
 * @param {string} sessionId
 * @returns {object|undefined}
 */
function _getHtmlSession(sessionId) {
  return _sessionStore.get(sessionId);
}

/**
 * Directly set a session entry (test helper — bypasses buildSystemPrompt file I/O).
 * @param {string} sessionId
 * @param {object} data
 */
function _setHtmlSession(sessionId, data) {
  _sessionStore.set(sessionId, data);
}

/**
 * dsh-s4 -- delete exactly one entry from _sessionStore by key. Used by the
 * staging-safe POST /test/evict-skill-session endpoint (server.js) to
 * simulate "this session is gone from the current process's memory" (the
 * real post-restart condition) without an actual restart. Never touches
 * Redis or Postgres -- in-memory eviction only.
 * @param {string} sessionId
 * @returns {boolean} true if the key existed and was deleted, false otherwise
 */
function _evictHtmlSession(sessionId) {
  return _sessionStore.delete(sessionId);
}

/**
 * List all entries in the session store — used by pmf.3 orientation wizard Step 3.
 * @returns {Array<{sessionId: string, session: object}>}
 */
function _listHtmlSessions() {
  var result = [];
  _sessionStore.forEach(function(session, id) {
    result.push({ sessionId: id, session: session });
  });
  return result;
}

/**
 * s1.1 -- bulk session-store read: given a list of session IDs, returns a
 * map of sessionId -> session object using a SINGLE pass over the session
 * store, regardless of how many IDs are requested. Exists so kanban board
 * rendering (which needs advance-readiness for every card on the board at
 * once) never performs one _getHtmlSession() call per card -- the N+1 risk
 * explicitly called out in s1.1's DoR contract (AC3).
 * @param {string[]} sessionIds
 * @returns {object} map of sessionId -> session (only ids that were found)
 */
function _getHtmlSessionsBulk(sessionIds) {
  var idSet = new Set(sessionIds || []);
  var result = {};
  if (idSet.size === 0) return result;
  _sessionStore.forEach(function(session, id) {
    if (idSet.has(id)) result[id] = session;
  });
  return result;
}

/**
 * Process one user turn in the model-first chat flow.
 * Appends user turn, calls _skillTurnExecutor once, parses artefact signal, appends assistant turn.
 *
 * @param {string} skillName
 * @param {string} sessionId
 * @param {string} rawAnswer
 * @param {string} [token]
 * @param {string} [tenantId] — s6.1: threaded through to the executor's meta so the
 *   Anthropic prompt-cache scope comment (Decision 8) is tenant-differentiated
 * @returns {Promise<{done:boolean, response:string, artefactContent?:string}|null>}
 */
async function htmlSubmitTurn(skillName, sessionId, rawAnswer, token, tenantId) {
  var session = await _getSessionOrRestore(sessionId);
  if (!session) { return null; }

  // sdrg-s1: same no-op guard as the streaming handler -- __init__ against an
  // already-done session must not call the executor or mutate turns/artefact
  // state. See the matching comment in handlePostTurnStreamHtml for the full
  // rationale (a done session with an empty/unrestored turns array is
  // otherwise indistinguishable from a genuinely fresh one).
  if (rawAnswer === '__init__' && session.done) {
    return { done: true, response: '', artefactContent: session.artefactContent, usage: null };
  }

  var userContent = sanitiseAnswer(rawAnswer);
  // Snapshot history BEFORE appending the new user turn (so executor receives it as history)
  var historySnapshot = session.turns.slice();
  session.turns.push({ role: 'user', content: userContent });

  var response = '';
  var _turnUsageNS = null;
  try {
    // bri-s3.2: route this turn through S3.1's mock LLM gateway when it is
    // enabled (NODE_ENV=test or MOCK_LLM_GATEWAY=true). meta.stage tells the
    // executor which fixture family to use; meta.scenarioName lets a session
    // opt into a non-success fixture (e.g. AC4's deliberately incomplete DoR
    // run) via session.mockScenarioName, set only by journey.js in test mode.
    // When the gateway is disabled this is a no-op — the executor ignores
    // meta entirely and calls the real provider exactly as before.
    // s6.1: tenantId/sessionId activate Decision 8's prompt-cache scoping guard —
    // omitted (tenantId undefined) leaves pre-s6.1 behaviour unchanged.
    var _turnMeta = { stage: skillName, scenarioName: session.mockScenarioName || 'success', tenantId: tenantId || null, sessionId: sessionId };
    var _execResult = await _skillTurnExecutor(
      session.systemPrompt,
      historySnapshot,
      userContent,
      token || '',
      _turnMeta
    );
    // Handle both string (legacy/copilot) and { text, usage } (anthropic) shapes
    if (typeof _execResult === 'string') {
      response = _execResult;
    } else if (_execResult && typeof _execResult.text === 'string') {
      response = _execResult.text;
      _turnUsageNS = _execResult.usage || null;
    } else {
      response = String(_execResult || '');
    }
  } catch (err) {
    _logger.warn('htmlSubmitTurn executor error: ' + (err && err.message ? err.message : 'unknown'));
    response = '';
  }

  var artefactMatch = response.match(/---ARTEFACT-START---\s*([\s\S]+?)\s*---ARTEFACT-END---/);
  var slugMatch     = response.match(/---SLUG---\s*\n?([\w-]+)/);

  if (artefactMatch) {
    session.artefactContent = artefactMatch[1].trim();
    // alrf-s8: same fix as the streaming turn handler below -- a journey-linked
    // session's real featureSlug must always win over the response's own
    // ---SLUG--- marker (see that comment for the full rationale).
    var slug = session.featureSlug || (slugMatch ? slugMatch[1].trim() : new Date().toISOString().slice(0, 10) + '-' + skillName);
    session.artefactPath = computeArtefactSavePath(slug, session.skillName, resolveArtefactStoryId(session.artefactContent, session.currentStoryId, session.journeyId));
    session.done = true;
    // ntpg-s1: durably persist this stage's conversation turns, mirroring
    // handlePostTurnStreamHtml's own dsh-s1 write exactly -- dsh-s1's AC1 was
    // written generically ("a skill session reaches done"), not scoped to
    // the streaming path only, but the write was only ever wired into the
    // streaming handler. Any journey advanced via this non-streaming JSON
    // API path (a common pattern for automation-driven journey completion)
    // silently never got its turns saved, which silently disabled dsh-s3's
    // chat-split read-only view and drh-s1's history-diagram rendering for
    // those journeys with no error surfaced anywhere. Non-fatal, same as
    // the streaming handler's own write -- a failure here must never block
    // the rest of the completion flow.
    if (session.journeyId && process.env.DATABASE_URL) {
      var _ntpgJourney = _journeyStore.getJourney(session.journeyId);
      require('../adapters/session-turns-pg').writeSessionTurns({
        journeyId: session.journeyId,
        tenantId: _ntpgJourney ? _ntpgJourney.tenantId : null,
        skillName: session.skillName,
        turns: session.turns.concat([{ role: 'assistant', content: response }])
      }).catch(function(e) {
        console.warn(JSON.stringify({ event: 'session_turns_pg_save_failed', sessionId: sessionId, error: e.message }));
      });
    }
  }

  session.turns.push({ role: 'assistant', content: response });

  // wsm.1: persist session to disk after mutation (non-fatal — write failure must not break the turn)
  try {
    _diskSessionWriter.write(sessionId, session);
  } catch (writeErr) {
    console.error(JSON.stringify({
      event: 'session_write_error',
      sessionId: sessionId,
      error: writeErr && writeErr.message ? writeErr.message : String(writeErr)
    }));
  }

  if (session.done) {
    return { done: true, response: response, artefactContent: session.artefactContent, usage: _turnUsageNS };
  }
  return { done: false, response: response, usage: _turnUsageNS };
}

/**
 * Build the #context-manifest section HTML for the /ideate session shell.
 * @param {Array<{path:string,status:string}|string>} files
 * @returns {string}
 */
function buildContextManifestHtml(files) {
  var list = files || [];
  var items = list.map(function(f) {
    var p = (typeof f === 'string') ? f : f.path;
    var status = (typeof f === 'string') ? 'ok' : (f.status || 'ok');
    var basename = path.basename(p);
    var safeBasename = escHtml(basename);
    if (status === 'warn') {
      return '<span class="chip-warn" aria-label="' + safeBasename + ' \u2014 missing">' +
        safeBasename + ' <span aria-hidden="true" style="font-size:11px">\u26a0</span>' +
        ' <span style="font-size:10px">missing</span></span>';
    }
    return '<span class="chip-ok" aria-label="' + safeBasename + ' \u2014 loaded">' +
      safeBasename + ' <span aria-hidden="true" style="font-size:11px">\u2713</span>' +
      ' <span style="font-size:10px">loaded</span></span>';
  });
  var inner = items.length > 0
    ? items.join('\n    ')
    : '<span id="context-manifest-empty" style="font-size:12px;color:var(--muted)">no context loaded</span>';

  // wnl-s1: collapsed-by-default summary -- the always-expanded chip-per-file
  // list previously occupied permanent vertical space on every session page
  // load. The summary line lets an operator confirm context loaded correctly
  // at a glance without needing to expand the (unchanged) per-file detail below.
  var total = list.length;
  var missing = list.filter(function(f) {
    var status = (typeof f === 'string') ? 'ok' : (f.status || 'ok');
    return status === 'warn';
  }).length;
  var loadedCount = total - missing;
  var summaryText;
  if (total === 0) {
    summaryText = 'No context loaded';
  } else if (missing > 0) {
    summaryText = 'Context loaded (' + loadedCount + ' of ' + total + ' file' + (total === 1 ? '' : 's') + ') \u26a0';
  } else {
    summaryText = 'Context loaded (' + total + ' file' + (total === 1 ? '' : 's') + ') \u2713';
  }

  return '<details id="context-manifest" aria-label="Loaded context files"' +
    ' style="padding:6px 16px;border-bottom:1px solid var(--line);background:var(--bg)">' +
    '\n  <summary style="cursor:pointer;font-size:12px;list-style:none">' + escHtml(summaryText) + '</summary>' +
    '\n  <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:6px">' +
    '\n    ' + inner + '\n  </div>' +
    '\n</details>';
}

// ── dic.2: parsePhaseModel injectable adapter (D37) ───────────────────────
let _parsePhaseModel = function() {
  throw new Error('Adapter not wired: parsePhaseModel. Call setParsePhaseModel() with a real implementation before use.');
};
function setParsePhaseModel(fn) { _parsePhaseModel = fn; }

function defaultParsePhaseModel(content) {
  if (!content) return [{ name: 'Phase 1 (current)', isCurrent: true }];
  var idx = content.indexOf('## Phases');
  if (idx === -1) return [{ name: 'Phase 1 (current)', isCurrent: true }];
  var after = content.slice(idx + '## Phases'.length);
  var endIdx = after.search(/\n##/);
  var section = endIdx === -1 ? after : after.slice(0, endIdx);
  var items = section.split('\n')
    .map(function(l) { return l.replace(/^[\s\-\*]+/, '').trim(); })
    .filter(Boolean);
  if (!items.length) return [{ name: 'Phase 1 (current)', isCurrent: true }];
  return items.map(function(name, i) { return { name: name, isCurrent: i === 0 }; });
}
// Production wiring (D37 separate task)
setParsePhaseModel(defaultParsePhaseModel);

// ── dic.1+2: Definition canvas server-side renderer ───────────────────────
// Pure function — mirrors client-side renderDefinitionMap in the inline script.
// Exported for unit testing. Uses server-side escHtml (inline uses escHtmlClient).
function _renderDefinitionMapHtml(p, phaseModel) {
  if (!p || !p.epicCount) return '<div class="dm-empty">Generating definition… epics will appear here.</div>';
  var phases = phaseModel && phaseModel.length ? phaseModel : [{ name: 'Phase 1 (current)', isCurrent: true }];
  var badge = p.slicing ? '<span class="dm-badge">' + escHtml(p.slicing) + '</span>' : '';
  var epicHeaders = p.epics.map(function(epic, ei) {
    var cntBadge = epic.stories.length ? '<span class="dm-epic-count">' + epic.stories.length + (epic.stories.length === 1 ? ' story' : ' stories') + '</span>' : '';
    return '<th class="dm-epic-th">' +
      '<button class="dm-epic-hd" onclick="window.dmOpenEpic(' + ei + ')" title="View epic details">' +
        '<span class="dm-epic-tag">E' + escHtml(epic.num) + '</span>' +
        '<span class="dm-epic-name">' + escHtml(epic.name) + '</span>' +
        cntBadge +
        '<span style="font-size:9px;color:var(--muted);margin-left:auto;flex-shrink:0">&#x2197;</span>' +
      '</button></th>';
  }).join('');
  var phaseRows = phases.map(function(phase, pi) {
    var phaseId = 'phase-' + (pi + 1);
    var isCurrent = !!phase.isCurrent;
    var trClass = 'phase-row' + (isCurrent ? '' : ' phase-row--locked');
    var cells = p.epics.map(function(epic, ei) {
      var epicId = 'epic-' + epic.num;
      var cellContent;
      if (isCurrent) {
        var cards = epic.stories.map(function(s, si) {
          var cls = s.cx >= 3 ? 'dm-cx--h' : s.cx === 2 ? 'dm-cx--m' : 'dm-cx--l';
          var cardId = epicId + '_' + s.id;
          return '<div class="dm-card story-card card--inherited" draggable="true"' +
            ' data-card-id="' + escHtml(cardId) + '" data-origin="model"' +
            ' data-epic-id="' + escHtml(epicId) + '" data-phase-id="' + phaseId + '"' +
            ' data-ei="' + ei + '" data-si="' + si + '" tabindex="0" role="button">' +
            '<div class="dm-card-hd"><span class="card-tag card-tag--model">model</span>' +
            '<span class="dm-card-id">' + escHtml(s.id) + '</span></div>' +
            '<span class="dm-card-title">' + escHtml(s.title) + '</span>' +
            (s.cx ? '<span class="dm-cx ' + cls + '">C:' + s.cx + '</span>' : '') +
            '</div>';
        }).join('');
        var addBtn = '<button class="add-story-btn" data-epic-id="' + escHtml(epicId) + '" data-phase-id="' + phaseId + '" data-epic-name="' + escHtml(epic.name) + '" aria-label="Add story to ' + escHtml(epic.name) + '" tabindex="0">+</button>';
        cellContent = '<div class="dm-cards" data-epic-id="' + escHtml(epicId) + '" data-phase-id="' + phaseId + '">' + (cards || '') + addBtn + '</div>';
      } else {
        cellContent = '<div class="dm-cards" data-epic-id="' + escHtml(epicId) + '" data-phase-id="' + phaseId + '">' +
          '<div class="phase-lock-label" role="note">Not yet defined — awaits Phase ' + (pi + 1) + '’s Definition pass</div>' +
          '</div>';
      }
      return '<td class="dm-cell">' + cellContent + '</td>';
    }).join('');
    return '<tr class="' + trClass + '" data-phase-current="' + (isCurrent ? 'true' : 'false') + '">' +
      '<td class="dm-phase-lbl">' + escHtml(phase.name) + '</td>' +
      cells + '</tr>';
  }).join('');
  return '<div class="dm-canvas">' +
    '<div class="dm-hdr">' +
      '<span class="dm-count">' + p.epicCount + (p.epicCount === 1 ? ' epic' : ' epics') + ' \xB7 ' + p.storyCount + (p.storyCount === 1 ? ' story' : ' stories') + '</span>' +
      badge +
      '<button id="dm-apply-btn" class="dm-apply-btn" disabled>Apply changes (0 pending)</button>' +
    '</div>' +
    '<div class="dm-table-wrap"><table class="dm-table"><thead>' +
      '<tr class="dm-epic-row"><th class="dm-phase-th"></th>' + epicHeaders + '</tr>' +
    '</thead><tbody>' + phaseRows + '</tbody></table></div>' +
  '</div>';
}

// ── dic.5: applyCanvasEdits injectable adapter (D37) ─────────────────────────
let _applyCanvasEdits = function() {
  throw new Error('Adapter not wired: applyCanvasEdits. Call setApplyCanvasEdits() with a real implementation before use.');
};
function setApplyCanvasEdits(fn) { _applyCanvasEdits = fn; }

function buildCanvasAuditEntry(opts) {
  return {
    type: 'canvas-edit',
    action: opts.action,
    subject: { epicId: opts.epicId, storyId: opts.storyId || null },
    value: opts.action === 'reorder' ? { newIndex: opts.newIndex } : { title: opts.title },
    origin: 'canvas',
    sessionId: opts.sessionId,
    timestamp: new Date().toISOString()
  };
}

function writeAuditEntry(session, entry) {
  if (!session.auditLog) session.auditLog = [];
  session.auditLog.push(entry);
}

// cac-s1: applying canvas edits to the definition artefact. Story blocks are
// moved or inserted as whole lines, never regenerated from parsed fields, so
// text the story map does not read survives. The three formats and the epic
// numbering mirror parseDefinitionArtefact() in the chat page script.

/** Index of the first line after `from` that matches `re`, or the line count. */
function _nextLine(lines, from, re) {
  for (let i = from + 1; i < lines.length; i++) { if (re.test(lines[i])) return i; }
  return lines.length;
}

/** Drops trailing blank lines and `---` separators from a block's end index. */
function _trimEnd(lines, start, end) {
  while (end > start + 1 && /^\s*(---)?\s*$/.test(lines[end - 1])) end--;
  return end;
}

function _slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** @returns {{format:string, epics:Array<object>}} epics in story map order, each with its story blocks */
function _readStoryBlocks(lines) {
  const md = lines.join('\n');
  const block = function(id, start, stopRe) {
    return { id: id, start: start, end: _trimEnd(lines, start, _nextLine(lines, start, stopRe)) };
  };

  if (/^# Epic \d+/m.test(md) || /^# Story [a-z][a-z0-9.-]*\.\d+/im.test(md)) {
    const epics = [];
    lines.forEach(function(line, i) {
      if (!/^# Epic \d+/.test(line)) return;
      const end = _nextLine(lines, i, /^# /);
      const epic = { num: String(epics.length + 1), start: i, end: end, ids: [], listEnd: -1, stories: [] };
      let inList = false;
      for (let j = i + 1; j < end; j++) {
        if (/^## /.test(lines[j])) { inList = /^## Stories in this epic/.test(lines[j]); if (inList) epic.listEnd = j + 1; continue; }
        const m = inList && lines[j].match(/[-*]?\s*([a-z][a-z0-9.-]*\.\d+)/i);
        if (m) { epic.ids.push(m[1].toLowerCase()); epic.listEnd = j + 1; }
      }
      epics.push(epic);
    });
    lines.forEach(function(line, i) {
      const m = line.match(/^# Story ([a-z][a-z0-9.-]*\.\d+)\s*[—-]\s*.+$/i);
      if (!m || !epics.length) return;
      const id = m[1].toLowerCase();
      const owner = epics.find(function(e) { return e.ids.indexOf(id) !== -1; }) || epics[epics.length - 1];
      owner.stories.push(block(id, i, /^# /));
    });
    return { format: 'C', epics: epics };
  }

  if (/\n## [a-z][a-z0-9.-]*\.\d+\s*[—-]/i.test(md)) {
    const order = [];
    const addSlug = function(slug) { if (slug && order.indexOf(slug) === -1) order.push(slug); };
    const table = md.match(/## Epic structure([\s\S]*?)(?=\n## [^E]|\n## E(?!pic)|$)/);
    if (table) {
      table[1].split('\n').forEach(function(row) {
        const cols = row.split('|').map(function(c) { return c.trim(); }).filter(Boolean);
        if (cols.length >= 2 && /^Epic \d+/.test(cols[0]) && !/^[-:]+$/.test(cols[1])) addSlug(cols[1]);
      });
    }
    lines.forEach(function(line) {
      const m = line.match(/^## Epic (\d+.*)$/);
      if (m) addSlug(_slugify(m[1].replace(/^\d+[:\-—\s]+/, '')));
    });
    const bySlug = {};
    lines.forEach(function(line, i) {
      const m = line.match(/^## ([a-z][a-z0-9.-]*\.\d+)\s*[—-]\s*.+$/i);
      if (!m) return;
      const b = block(m[1], i, /^##? /);
      const em = lines.slice(i, b.end).join('\n').match(/\*\*Epic:\*\*\s*([a-z][a-z0-9-]*)/i);
      const slug = em ? em[1] : 'uncategorised';
      (bySlug[slug] = bySlug[slug] || []).push(b);
    });
    Object.keys(bySlug).forEach(addSlug);
    return { format: 'B', epics: order.map(function(slug, i) {
      return { num: String(i + 1), slug: slug, stories: bySlug[slug] || [] };
    }) };
  }

  const epics = [];
  lines.forEach(function(line, i) {
    const m = line.match(/^## Epic (\d+)/);
    if (!m) return;
    const end = _nextLine(lines, i, /^##? /);
    const stories = [];
    for (let j = i + 1; j < end; j++) {
      if (!/^### /.test(lines[j])) continue;
      const id = lines[j].slice(4).match(/^([a-z][a-z0-9.-]*)/i);
      stories.push(block(id ? id[1] : 'S' + (stories.length + 1), j, /^#{1,3} /));
    }
    epics.push({ num: m[1], start: i, end: end, stories: stories });
  });
  return { format: 'A', epics: epics };
}

/** Next free story id, keeping the shape of the epic's last story id. */
function _newStoryId(doc, epic) {
  const used = new Set();
  doc.epics.forEach(function(e) { e.stories.forEach(function(s) { used.add(s.id.toLowerCase()); }); });
  const last = epic.stories.length ? epic.stories[epic.stories.length - 1].id : '';
  const m = last.match(/^(.*?)(\d+)$/);
  const prefix = m ? m[1] : 'op' + epic.num + '.';
  let n = m ? Number(m[2]) + 1 : 1;
  while (used.has((prefix + n).toLowerCase())) n++;
  return prefix + n;
}

function _addStory(lines, edit) {
  const doc = _readStoryBlocks(lines);
  const epic = doc.epics.find(function(e) { return 'epic-' + e.num === edit.epicId; });
  if (!epic) throw new Error('Unknown epic: the story could not be added.');
  // Untrusted input: one line only, so a title cannot create headings.
  const title = String(edit.title || '').replace(/\s+/g, ' ').trim();
  if (!title) throw new Error('A new story needs a title.');
  const id = _newStoryId(doc, epic);
  const last = epic.stories[epic.stories.length - 1];
  let block;
  let at;
  if (doc.format === 'A') {
    block = ['### ' + id + ' — ' + title];
    at = last ? last.end : _trimEnd(lines, epic.start, epic.end);
  } else if (doc.format === 'B') {
    block = ['## ' + id + ' — ' + title, '**Epic:** ' + epic.slug];
    at = last ? last.end : _trimEnd(lines, 0, lines.length);
  } else {
    block = ['# Story ' + id + ' — ' + title];
    at = last ? last.end : _trimEnd(lines, 0, lines.length);
  }
  lines.splice.apply(lines, [at, 0, ''].concat(block));
  if (doc.format === 'C') {
    // Every epic's list sits above the story blocks, so these indexes still hold.
    if (epic.listEnd !== -1) lines.splice(epic.listEnd, 0, '- ' + id);
    else lines.splice(_trimEnd(lines, epic.start, _nextLine(lines, epic.start, /^# /)), 0, '', '## Stories in this epic', '- ' + id);
  }
  return id;
}

function _reorderStory(lines, edit, addedIds) {
  const doc = _readStoryBlocks(lines);
  const epic = doc.epics.find(function(e) { return 'epic-' + e.num === edit.epicId; });
  const cardId = String(edit.cardId || '');
  const wanted = (addedIds.get(cardId) || cardId.slice(cardId.indexOf('_') + 1)).toLowerCase();
  const from = epic ? epic.stories.findIndex(function(s) { return s.id.toLowerCase() === wanted; }) : -1;
  if (from === -1) throw new Error('Unknown story or epic: the new order could not be saved.');
  const to = edit.newIndex;
  if (!Number.isInteger(to) || to < 0 || to >= epic.stories.length) throw new Error('Invalid position for story.');
  const texts = epic.stories.map(function(s) { return lines.slice(s.start, s.end); });
  texts.splice(to, 0, texts.splice(from, 1)[0]);
  // Write back into the same slots, last first so earlier indexes stay valid.
  for (let i = epic.stories.length - 1; i >= 0; i--) {
    const slot = epic.stories[i];
    lines.splice.apply(lines, [slot.start, slot.end - slot.start].concat(texts[i]));
  }
}

/**
 * @param {string} content - definition artefact markdown
 * @param {{pendingReorder:Array, pendingAdds:Array}} changes
 * @returns {string} the changed markdown; throws if any change cannot be applied
 */
function applyCanvasChangesToMarkdown(content, changes) {
  const eol = content.indexOf('\r\n') !== -1 ? '\r\n' : '\n';
  const lines = content.split(/\r?\n/);
  const addedIds = new Map();
  changes.pendingAdds.forEach(function(a) { addedIds.set(a.cardId, _addStory(lines, a)); });
  changes.pendingReorder.forEach(function(r) { _reorderStory(lines, r, addedIds); });
  return lines.join(eol);
}

async function realApplyCanvasEdits(session, changes) {
  const fs = require('fs');
  const pathMod = require('path');
  const artefactPath = session.artefactPath;
  const edits = {
    pendingReorder: (changes && changes.pendingReorder) || [],
    pendingAdds: (changes && changes.pendingAdds) || []
  };
  const hasEdits = edits.pendingReorder.length + edits.pendingAdds.length > 0;
  if (!artefactPath) {
    if (hasEdits) throw new Error('There is no saved artefact to change yet.');
    return { artefactPath: null, updatedAt: new Date().toISOString(), artefactContent: session.artefactContent || '' };
  }
  // Same root as the auto-save that wrote the artefact.
  const absPath = pathMod.resolve(_artefactSaveRoot(), artefactPath);
  const current = fs.existsSync(absPath) ? fs.readFileSync(absPath, 'utf8') : (session.artefactContent || '');
  const next = hasEdits ? applyCanvasChangesToMarkdown(current, edits) : current;
  fs.mkdirSync(pathMod.dirname(absPath), { recursive: true });
  fs.writeFileSync(absPath, next, 'utf8');
  const diskContent = fs.readFileSync(absPath, 'utf8');
  session.artefactContent = diskContent;
  return { artefactPath: artefactPath, updatedAt: new Date().toISOString(), artefactContent: diskContent };
}
setApplyCanvasEdits(realApplyCanvasEdits);

async function handlePostCanvasEditHtml(req, res) {
  if (!req.session || !req.session.accessToken) {
    _json(res, 401, { error: 'Not authenticated' });
    return;
  }
  const skillName = (req.params && req.params.name) || '';
  const sessionId = (req.params && req.params.id) || '';
  const session = await _getSessionOrRestore(sessionId);
  if (!session) {
    _json(res, 404, { error: 'Session not found' });
    return;
  }

  // Race condition guard
  if (session.streamActive) {
    _json(res, 409, { error: 'A model turn is in progress — apply changes after the turn completes.' });
    return;
  }

  // Body validation
  const body = await _readBody(req);
  if (!body
    || !Object.prototype.hasOwnProperty.call(body, 'pendingReorder')
    || !Object.prototype.hasOwnProperty.call(body, 'pendingAdds')) {
    _json(res, 400, { error: 'Request body must contain pendingReorder and pendingAdds.' });
    return;
  }
  const allowedKeys = ['pendingReorder', 'pendingAdds'];
  for (const k of Object.keys(body)) {
    if (!allowedKeys.includes(k)) {
      _json(res, 400, { error: 'Unrecognised field in request body: ' + k });
      return;
    }
  }
  if (!Array.isArray(body.pendingReorder) || !Array.isArray(body.pendingAdds)) {
    _json(res, 400, { error: 'pendingReorder and pendingAdds must be arrays.' });
    return;
  }

  // Phase guard: verify phaseId is the current phase for each edit
  const phaseModel = session.phaseModel || [{ name: 'Phase 1 (current)', isCurrent: true }];
  const currentPhaseIds = new Set();
  phaseModel.forEach(function(ph, i) { if (ph.isCurrent) currentPhaseIds.add('phase-' + (i + 1)); });
  const allEdits = body.pendingReorder.concat(body.pendingAdds);
  for (const edit of allEdits) {
    if (edit.phaseId && !currentPhaseIds.has(edit.phaseId)) {
      _json(res, 400, { error: 'Canvas edit targets a non-current phase row.' });
      return;
    }
  }

  // Path traversal guard
  const path = require('path');
  const repoRoot = path.resolve(__dirname, '../../..');
  const artefactPath = session.artefactPath;
  if (artefactPath) {
    const resolved = path.resolve(artefactPath);
    if (!resolved.startsWith(repoRoot + path.sep)) {
      _json(res, 400, { error: 'Invalid artefact path.' });
      return;
    }
  }

  // Apply edits via injectable adapter
  let result;
  try {
    result = await _applyCanvasEdits(session, body, req.session.accessToken);
  } catch (err) {
    _json(res, 500, { error: 'Apply failed: ' + err.message });
    return;
  }

  // Write one audit entry per change record
  for (const r of body.pendingReorder) {
    const parts = (r.cardId || '').split('_');
    const storyId = parts.length > 1 ? parts.slice(1).join('_') : null;
    writeAuditEntry(session, buildCanvasAuditEntry({
      action: 'reorder', epicId: r.epicId, storyId: storyId,
      newIndex: r.newIndex, sessionId: sessionId
    }));
  }
  for (const a of body.pendingAdds) {
    writeAuditEntry(session, buildCanvasAuditEntry({
      action: 'add', epicId: a.epicId, storyId: null,
      title: a.title, sessionId: sessionId
    }));
  }

  _json(res, 200, Object.assign({ ok: true }, result || {}));
}

/**
 * lsbm-s1: Shared builder for the "1a /clarify" / "1b /estimate" (discovery)
 * or "4a /estimate" (definition) sub-step affordance -- the markup and
 * click-handler script shown alongside the plain "Continue ->" gate-confirm
 * button once a journey-linked stage's last turn completes. Extracted
 * (mechanically, byte-for-byte) from the full-render path below (ougl.4's
 * `if (session.done && session.journeyId)` block) so the exact same output
 * can also be embedded unconditionally at page load (see SUBSTEP_HTML/
 * SUBSTEP_JS in _renderChatPage's unconditional script section) and injected
 * live by showCommitLink() when a stage completes via the streaming
 * response, not only on a full page reload. Pure function of its two
 * arguments -- no other side effects.
 * @param {string} skillName
 * @param {string} journeyId
 * @returns {{html: string, js: string}} js is the raw script body (no
 *   surrounding <script>/</script> tags -- callers add those where needed).
 *   Both are '' for any skillName with no sub-step affordance.
 */
function buildJourneySubStepAffordance(skillName, journeyId) {
  var html = '';
  var js = '';
  if (skillName === 'discovery') {
    var rawJourneyId = journeyId;
    html = [
      '<div class="sw-gate-substeps">',
      '<span class="sw-gate-substep-lbl">Before proceeding:</span>',
      '<a href="#" class="sw-gate-substep-btn sw-gate-substep-btn--rec" id="sw-clarify-btn" onclick="swLaunchClarify(event)" title="Resolve open assumptions before benefit-metric">',
      '1a&#160; /clarify <span style="opacity:0.6;font-size:11px">(resolve assumptions)</span></a>',
      '<button type="button" class="sw-gate-substep-btn" onclick="swToggleEstimate()" id="sw-estimate-btn" title="Log a rough time forecast for calibration">',
      '1b&#160; /estimate <span style="opacity:0.6;font-size:11px">(time forecast)</span></button>',
      '</div>',
      '<div id="sw-estimate-panel" style="display:none">',
      '<form id="sw-estimate-form" class="sw-est-form">',
      '<div class="sw-est-field"><label>Focus hours</label><input name="focusHours" type="number" min="1" max="200" placeholder="4" required></div>',
      '<div class="sw-est-field"><label>Complexity 1–5</label><input name="complexity" type="number" min="1" max="5" placeholder="2" required></div>',
      '<div class="sw-est-field"><label>Scope stability</label><select name="scopeStability"><option>Stable</option><option>Likely stable</option><option>Uncertain</option><option>Volatile</option></select></div>',
      '<div class="sw-est-field"><label>Notes</label><input name="notes" type="text" style="width:180px" placeholder="Context or assumptions…"></div>',
      '<div class="sw-est-field"><label>&nbsp;</label><button type="submit" class="sw-gate-substep-btn sw-gate-substep-btn--rec">Log estimate</button></div>',
      '</form>',
      '</div>'
    ].join('');
    js = [
      '(function(){',
      '  function swLaunchClarify(e){',
      '    e.preventDefault();',
      '    var btn=document.getElementById("sw-clarify-btn");',
      '    if(btn){btn.innerHTML="Opening /clarify…";btn.style.opacity="0.7";}',
      '    fetch("/api/journey/' + escHtml(rawJourneyId) + '/side-trip/clarify",{method:"POST"})',
      '      .then(function(r){return r.json();})',
      '      .then(function(d){if(d.sideTripSessionId)window.location.href="/skills/clarify/sessions/"+d.sideTripSessionId+"/chat";})',
      '      .catch(function(){if(btn){btn.innerHTML="1a /clarify (error — retry)";btn.style.opacity="1";}});',
      '  }',
      '  window.swLaunchClarify=swLaunchClarify;',
      '  window.swToggleEstimate=function(){',
      '    var p=document.getElementById("sw-estimate-panel");',
      '    if(p)p.style.display=p.style.display==="none"?"block":"none";',
      '  };',
      '  var ef=document.getElementById("sw-estimate-form");',
      '  if(ef)ef.addEventListener("submit",function(evt){',
      '    evt.preventDefault();',
      '    var data={};new FormData(ef).forEach(function(v,k){data[k]=v;});',
      '    fetch("/api/journey/' + escHtml(rawJourneyId) + '/estimate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)})',
      '      .then(function(r){',
      '        var btn=document.getElementById("sw-estimate-btn");',
      '        document.getElementById("sw-estimate-panel").style.display="none";',
      '        if(r.ok){if(btn)btn.innerHTML="1b&#160; /estimate <span style=\\"opacity:0.6;font-size:11px\\">(&#x2713; logged)</span>";}',
      '        else{if(btn)btn.innerHTML="1b&#160; /estimate <span style=\\"color:red;font-size:11px\\">(error)</span>";}',
      '      });',
      '  });',
      '})();'
    ].join('');
  } else if (skillName === 'definition') {
    var rawJourneyIdDef = journeyId;
    html = [
      '<div class="sw-gate-substeps">',
      '<span class="sw-gate-substep-lbl">Optional:</span>',
      '<button type="button" class="sw-gate-substep-btn" onclick="swToggleEstimate()" id="sw-estimate-btn" title="Refine your time estimate (E2)">',
      '4a&#160; /estimate <span style="opacity:0.6;font-size:11px">(E2 — refine forecast)</span></button>',
      '</div>',
      '<div id="sw-estimate-panel" style="display:none">',
      '<form id="sw-estimate-form" class="sw-est-form">',
      '<div class="sw-est-field"><label>Focus hours</label><input name="focusHours" type="number" min="1" max="200" placeholder="4" required></div>',
      '<div class="sw-est-field"><label>Complexity 1–5</label><input name="complexity" type="number" min="1" max="5" placeholder="2" required></div>',
      '<div class="sw-est-field"><label>Scope stability</label><select name="scopeStability"><option>Stable</option><option>Likely stable</option><option>Uncertain</option><option>Volatile</option></select></div>',
      '<div class="sw-est-field"><label>Notes</label><input name="notes" type="text" style="width:180px" placeholder="Context or assumptions…"></div>',
      '<div class="sw-est-field"><label>&nbsp;</label><button type="submit" class="sw-gate-substep-btn sw-gate-substep-btn--rec">Log estimate</button></div>',
      '</form>',
      '</div>'
    ].join('');
    js = [
      '(function(){',
      '  window.swToggleEstimate=function(){',
      '    var p=document.getElementById("sw-estimate-panel");',
      '    if(p)p.style.display=p.style.display==="none"?"block":"none";',
      '  };',
      '  var ef=document.getElementById("sw-estimate-form");',
      '  if(ef)ef.addEventListener("submit",function(evt){',
      '    evt.preventDefault();',
      '    var data={pass:"E2"};new FormData(ef).forEach(function(v,k){data[k]=v;});',
      '    fetch("/api/journey/' + escHtml(rawJourneyIdDef) + '/estimate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)})',
      '      .then(function(r){',
      '        var btn=document.getElementById("sw-estimate-btn");',
      '        document.getElementById("sw-estimate-panel").style.display="none";',
      '        if(r.ok){if(btn)btn.innerHTML="4a&#160; /estimate <span style=\\"opacity:0.6;font-size:11px\\">(&#x2713; logged)</span>";}',
      '        else{if(btn)btn.innerHTML="4a&#160; /estimate <span style=\\"color:red;font-size:11px\\">(error)</span>";}',
      '      });',
      '  });',
      '})();'
    ].join('');
  }
  return { html: html, js: js };
}

/**
 * Render the single-page chat UI HTML.
 * @param {string} skillName
 * @param {string} sessionId
 * @param {object} session
 * @returns {string}
 */
function _renderChatPage(skillName, sessionId, session, backUrl, navContext, csrfToken) {
  navContext = navContext || {};
  var encodedSkill = encodeURIComponent(skillName);
  var encodedId    = encodeURIComponent(sessionId);
  var turnUrl      = '/api/skills/' + encodedSkill + '/sessions/' + encodedId + '/turn';
  // kcrs-s1 (AC4) -- only rendered when a safe ?from= board-return value was
  // passed through (kanban-card-originated resume); absent for every other
  // way this page is reached (direct nav, "Continue" from the journey list
  // with no board context, etc.), matching S3.4's own opt-in back-link.
  var backLinkHtml = backUrl
    ? '<p class="sw-chat-back"><a href="' + escHtml(backUrl) + '">&larr; Back to board</a></p>'
    : '';

  // Build priorQA pairs from the turns array (mfc.1 structure).
  // Each pair: one assistant turn followed by one user turn.
  var turns = session.turns || [];
  var priorQA = [];
  var currentQuestion = '';

  for (var i = 0; i < turns.length; i++) {
    var t = turns[i];
    if (t.role === 'assistant') {
      var nextTurn = turns[i + 1];
      if (nextTurn && nextTurn.role === 'user') {
        priorQA.push({ question: t.content, answer: nextTurn.content, modelResponse: '' });
        i++; // skip the user turn we just consumed
      } else {
        // Last assistant turn not yet answered — this is the current question
        currentQuestion = t.content;
      }
    } else if (t.role === 'user') {
      // User turn without a preceding assistant turn — render answer with empty question
      priorQA.push({ question: '', answer: t.content, modelResponse: '' });
    }
  }

  var isIdeate = skillName === 'ideate';

  // csd-s3/csd-s4 (found post-DoD, see decisions.md): /design and /definition
  // now emit CANVAS-JSON diagram markers too, not just /ideate's own lens
  // output. This flag gates the (now non-ideate-exclusive) canvas-hydration
  // and mermaid-asset-loading logic below -- chat-view.js's artefact-pane
  // branch gained its own #canvas-panel element to match.
  var supportsCanvas = isIdeate || skillName === 'design' || skillName === 'definition';

  // For ideate: pass draftSections to populate the canvas panel on initial load.
  // For non-ideate: the artefact panel is populated via a JS init block below.
  var draftSections = [];
  if (isIdeate && session.done && session.artefactContent) {
    draftSections = [{ title: 'Artefact', body: session.artefactContent, state: 'drafted' }];
  }

  // Artefact init script for non-ideate sessions that already have artefactContent on load
  var artefactInitScript = '';
  if (!isIdeate && session.artefactContent) {
    var safeArtefact = JSON.stringify(session.artefactContent)
      .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
    artefactInitScript = '<script>window.__SW_INITIAL_ARTEFACT__=' + safeArtefact + ';</script>';
  }

  // a4 (ideate canvas resume hydration fix): the ideate canvas's .canvas-block
  // elements (rendered by the inline script's renderCanvasBlock/appendCanvasBlock
  // functions) are otherwise only ever created reactively, in response to live
  // SSE `canvasBlock` events during an in-progress turn (see handlePostTurnStreamHtml
  // below). A page reload/session-resume is not a live SSE stream, so without this
  // init script the canvas silently renders empty on resume even though
  // mergeRedisSessionData() has already correctly restored session.canvasBlocks
  // from Redis (proven by tests/check-a4-session-store-state.js) -- the restored
  // data was simply never being read here to seed the initial HTML. Mirrors the
  // existing __SW_INITIAL_ARTEFACT__ pattern above.
  var canvasBlocksInitScript = '';
  if (supportsCanvas && Array.isArray(session.canvasBlocks) && session.canvasBlocks.length) {
    var safeCanvasBlocks = JSON.stringify(session.canvasBlocks)
      .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
    canvasBlocksInitScript = '<script>window.__SW_INITIAL_CANVAS_BLOCKS__=' + safeCanvasBlocks + ';</script>';
  }

  // rapp-s1 (resume assumption/condition panels): session.assumptionCards and
  // session.conditionItems are objects keyed by id (set during live streaming --
  // see handlePostTurnStreamHtml's assumption/condition marker scan below) and
  // ARE already correctly restored on resume by mergeRedisSessionData (it's
  // denylist-based, restores everything except accessToken/systemPrompt/
  // contextFiles/precomputedStep1). But exactly like canvasBlocks before the a4
  // fix above, that restored data was never being read here to seed the initial
  // HTML -- the CONDITIONS/ASSUMPTIONS panels are otherwise only ever populated
  // reactively via live SSE assumptionCard/conditionItem events, so a page
  // reload/session-resume silently rendered them empty even with real markers
  // present in the resumed conversation text. Mirrors canvasBlocksInitScript
  // above exactly, converting the id-keyed objects to arrays for the client's
  // appendAssumptionCard/appendConditionItem functions (same shape live SSE
  // events already pass them).
  var assumptionCardsInitScript = '';
  if (isIdeate && session.assumptionCards && Object.keys(session.assumptionCards).length) {
    var safeAssumptionCards = JSON.stringify(Object.values(session.assumptionCards))
      .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
    assumptionCardsInitScript = '<script>window.__SW_INITIAL_ASSUMPTION_CARDS__=' + safeAssumptionCards + ';</script>';
  }
  var conditionItemsInitScript = '';
  if (isIdeate && session.conditionItems && Object.keys(session.conditionItems).length) {
    var safeConditionItems = JSON.stringify(Object.values(session.conditionItems))
      .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
    conditionItemsInitScript = '<script>window.__SW_INITIAL_CONDITION_ITEMS__=' + safeConditionItems + ';</script>';
  }

  // csd-s1/csd-s3/csd-s4: mermaid client bundle — loaded on any page whose
  // skill can emit a diagram content-block (/ideate, /design, /definition).
  // Loaded via a plain <script src> (ADR-027: ordinary application code, no
  // bundler) so renderCanvasBlock's diagram branches (in `script` below)
  // can call window.mermaid.run() once the browser has fetched and
  // executed it.
  var mermaidAssetScript = supportsCanvas ? '<script src="/vendor/mermaid.min.js"></script>' : '';

  // dic.2: Phase model init script for definition sessions
  var phaseModelInitScript = '';
  if (skillName === 'definition') {
    var _phaseModelForInit = session.phaseModel || [{ name: 'Phase 1 (current)', isCurrent: true }];
    var safePhaseModel = JSON.stringify(_phaseModelForInit)
      .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
    phaseModelInitScript = '<script>window.__SW_PHASE_MODEL__=' + safePhaseModel + ';<\/script>';
  }

  var commitUrl = '/skills/' + encodedSkill + '/sessions/' + encodedId + '/commit-preview';

  // lsbm-s1: build the /clarify + /estimate sub-step affordance unconditionally
  // (like GATE_CONFIRM_URL/NEXT_STAGE_LABEL below), not only inside the
  // session.done-gated full-render branch further down. This lets a live SSE
  // "done" event (showCommitLink(), below) inject the exact same markup/
  // behaviour without requiring a page reload. Empty for any session with no
  // linked journey or any skillName with no sub-step affordance.
  var _substepAff = session.journeyId ? buildJourneySubStepAffordance(skillName, session.journeyId) : { html: '', js: '' };

  // Inline script — DOM-update chat (no page reload).
  // Messages are appended directly; draft panel updates live when artefact arrives.
  var script = [
    '<script>',
    '(function(){',
    // ccb-s1 (issue #1148): the hidden "continue" turns in sendTurn were unbounded. These two page-level values bound
    // them: the number of hidden continues since the operator last sent a message, and the previous turn's text (a
    // continue that returns the same text as the turn before it is going nowhere).
    '  var _contChain = 0;',
    '  var _lastTurnText = null;',
    '  var form    = document.getElementById("chat-form");',
    '  var thread  = document.getElementById("chat-messages");',
    '  if(!form || !thread) return;',
    '  var TURN_URL   = "' + escHtml(turnUrl) + '";',
    '  var STREAM_URL = TURN_URL + "-stream";',
    '  var IS_IDEATE      = ' + (isIdeate ? 'true' : 'false') + ';',
    '  var SUPPORTS_CANVAS = ' + (supportsCanvas ? 'true' : 'false') + ';',
    '  var IS_DEFINITION  = ' + (skillName === 'definition' ? 'true' : 'false') + ';',
    // sdrg-s1: server-authoritative "is this session already complete" flag.
    // The auto-fire-on-load check below previously relied solely on the DOM
    // (thread.children.length === 0) to decide "is this fresh" -- which is
    // wrong whenever a done session renders zero messages (empty/unrestored
    // turns array). This flag lets the client refuse to auto-fire regardless
    // of what got rendered into #chat-messages.
    '  var SESSION_DONE   = ' + (session.done ? 'true' : 'false') + ';',
    // Pre-compute gate-confirm URL server-side — avoids embedding /api/journey/ literal when no journey
    '  var GATE_CONFIRM_URL = "' + (session.journeyId ? escHtml('/api/journey/' + session.journeyId + '/gate-confirm') : '') + '";',
    '  var NEXT_STAGE_LABEL = "' + escHtml(session.journeyId ? ('Continue to ' + (_journeyStore.getNextStage(skillName) || 'next stage') + ' →') : '') + '";',
    // sccf-s1: the gate-confirm form showCommitLink() injects live (below)
    // needs its own _csrf field, same as the server-rendered ougl.4 branch
    // (jgcc-s1) -- without this, every session that completes its stage
    // during the initial streaming turn (not a page reload) submits an
    // empty _csrf value and 403s unconditionally.
    '  var CSRF_TOKEN = "' + escHtml(csrfToken || '') + '";',
    // lsbm-s1: sub-step affordance markup + its click-handler script,
    // available unconditionally so showCommitLink() (below) can inject it
    // live. SUBSTEP_JS is executed once immediately below (defines
    // swLaunchClarify/swToggleEstimate and makes a first, harmless wiring
    // attempt against #sw-estimate-form, which does not exist in the DOM yet
    // at this point for a live/in-progress session -- SUBSTEP_JS is stored
    // as a string too so showCommitLink() can re-run it after SUBSTEP_HTML
    // is injected, at which point the wiring attempt succeeds).
    '  var SUBSTEP_HTML = ' + JSON.stringify(_substepAff.html)
      .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026') + ';',
    '  var SUBSTEP_JS = ' + JSON.stringify(_substepAff.js)
      .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026') + ';',
    _substepAff.js,
    '  var CANVAS_EDIT_URL  = IS_DEFINITION ? (TURN_URL.replace("/turn", "/canvas-edit")) : "";',
    '  var submitBtn  = form.querySelector("button[type=\'submit\']");',
    '',
    '  function scrollToBottom() {',
    '    thread.scrollTop = thread.scrollHeight;',
    '  }',
    '  // Scroll to bottom on initial load so latest message is visible.',
    '  scrollToBottom();',
    '  // Auto-fire initial turn client-side when chat is empty (non-blocking, via SSE).',
    '  // sendTurn is defined below — defer slightly so the function is ready.',
    '  // sdrg-s1: never auto-fire for an already-done session, even if the',
    '  // server happened to render zero messages (SESSION_DONE is the source',
    '  // of truth here, not the DOM child count).',
    '  if(!SESSION_DONE && thread.children.length === 0) { setTimeout(function(){ sendTurn("__init__"); }, 0); }',
    '',
    '  function escHtmlClient(s) {',
    '    return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");',
    '  }',
    '  function lightMd(text) {',
    '    function ilm(s){s=s.replace(/\\*\\*(.+?)\\*\\*/g,"<strong>$1</strong>");s=s.replace(/`([^`]+)`/g,"<code>$1</code>");s=s.replace(/(^|[^*])\\*([^*]+?)\\*/g,"$1<em>$2</em>");return s;}',
    '    function flushLmTable(rows){if(!rows.length)return"";var h=\'<table class="lm-table">\';',
    '    for(var ri=0;ri<rows.length;ri++){var r=rows[ri];if(/^\\|[-: |]+\\|$/.test(r.trim()))continue;',
    '    var cells=r.split("|").slice(1,-1);var tag=ri===0?"th":"td";',
    '    h+="<tr>"+cells.map(function(c){return"<"+tag+">"+ilm(c.trim())+"</"+tag+">";}).join("")+"</tr>";}',
    '    return h+"</table>";}',
    '    var lines=escHtmlClient(text).split("\\n");',
    '    var out=[];var inTable=false;var tableBuf=[];var inList=false;',
    '    for(var i=0;i<lines.length;i++){',
    '      var line=lines[i];',
    '      if(line.startsWith("|")){if(!inTable){inTable=true;tableBuf=[];}tableBuf.push(line);continue;}',
    '      else if(inTable){out.push(flushLmTable(tableBuf));tableBuf=[];inTable=false;}',
    '      if(inList&&!/^[-*] /.test(line.trim())){out.push("</ul>");inList=false;}',
    '      var trim=line.trim();',
    '      if(!trim){out.push("<br>");continue;}',
    '      if(trim==="---"||trim==="***"){out.push(\'<hr class="lm-hr">\');continue;}',
    '      var hm=trim.match(/^(#{1,3}) (.+)/);',
    '      if(hm){var lv=hm[1].length;out.push("<h"+lv+\' class="lm-h"+lv+">\'+ ilm(hm[2])+"</h"+lv+">");continue;}',
    '      if(/^[-*] /.test(trim)){if(!inList){out.push(\'<ul class="lm-ul">\');inList=true;}out.push("<li>"+ilm(trim.slice(2))+"</li>");continue;}',
    '      out.push("<span>"+ilm(line)+"</span><br>");',
    '    }',
    '    if(inTable)out.push(flushLmTable(tableBuf));if(inList)out.push("</ul>");',
    '    return out.join("");',
    '  }',
    '',
    '  function appendBubble(role, html) {',
    '    var d = document.createElement("div");',
    '    if(role === "user") {',
    '      d.className = "sw-chat-msg msg--user";',
    '      d.innerHTML = \'<div class="sw-avatar">M</div><div class="sw-chat-body"><div class="sw-chat-from">You</div><div class="sw-chat-text">\' + html + \'</div></div>\';',
    '    } else {',
    '      d.className = "sw-chat-msg sw-chat-msg--assistant msg--assistant";',
    '      d.innerHTML = \'<div class="sw-avatar sw-avatar--assistant">\u2736</div><div class="sw-chat-body"><div class="sw-chat-from">Skill</div><div class="sw-chat-text">\' + html + \'</div></div>\';',
    '    }',
    '    thread.appendChild(d);',
    '    scrollToBottom();',
    '    return d;',
    '  }',
    '',
    '  function stripArtefactBlock(text) {',
    '    // Remove complete artefact blocks (START...END)',
    '    var s = text.replace(/---ARTEFACT-START---[\\s\\S]*?---ARTEFACT-END---/g, "");',
    '    // Strip unclosed artefact blocks (START but no END — truncated mid-response)',
    '    s = s.replace(/---ARTEFACT-START---[\\s\\S]*$/g, "");',
    '    // Continuation turns have END but no START — everything before END is artefact',
    '    // content; keep only the post-END conversational summary.',
    '    if(s.indexOf("---ARTEFACT-START---")===-1 && s.indexOf("---ARTEFACT-END---")!==-1){',
    '      s = s.slice(s.indexOf("---ARTEFACT-END---")+"---ARTEFACT-END---".length);',
    '    }',
    '    // Remove slug line: ---SLUG---\\n<slug-value>',
    '    s = s.replace(/---SLUG---\\n[^\\n]*\\n?/g, "");',
    '    s = s.replace(/\\n{3,}/g, "\\n\\n").trim();',
    '    return s;',
    '  }',
    '',
    '  // ── Artefact markdown renderer (non-ideate right panel) ─────────────────',
    '  function inlineMd(s){',
    '    s=s.replace(/\\*\\*(.+?)\\*\\*/g,"<strong>$1</strong>");',
    '    s=s.replace(/`([^`]+)`/g,\'<code class="ad-code">$1</code>\');',
    '    return s;',
    '  }',
    '  function flushAdTable(rows){',
    '    if(!rows.length)return"";',
    '    var h="<table class=\\"ad-table\\">";',
    '    for(var ri=0;ri<rows.length;ri++){',
    '      var r=rows[ri];',
    '      if(/^\\|[-: |]+\\|$/.test(r.trim()))continue;',
    '      var cells=r.split("|").slice(1,-1);',
    '      var tag=ri===0?"th":"td";',
    '      h+="<tr>"+cells.map(function(c){return"<"+tag+">"+inlineMd(c.trim())+"</"+tag+">";}).join("")+"</tr>";',
    '    }',
    '    return h+"</table>";',
    '  }',
    '  function renderArtefactMd(raw){',
    '    var lines=escHtmlClient(raw).split("\\n");',
    '    var out=[];var inCode=false;var codeBuf=[];var inTable=false;var tableBuf=[];var inList=false;',
    '    for(var i=0;i<lines.length;i++){',
    '      var line=lines[i];',
    '      if(line.startsWith("```")){',
    '        if(inCode){out.push("<pre class=\\"ad-pre\\"><code>"+codeBuf.join("\\n")+"</code></pre>");codeBuf=[];inCode=false;}',
    '        else{if(inList){out.push("</ul>");inList=false;}if(inTable){out.push(flushAdTable(tableBuf));tableBuf=[];inTable=false;}inCode=true;}',
    '        continue;',
    '      }',
    '      if(inCode){codeBuf.push(line);continue;}',
    '      if(line.startsWith("|")){if(!inTable){inTable=true;tableBuf=[];}tableBuf.push(line);continue;}',
    '      else if(inTable){out.push(flushAdTable(tableBuf));tableBuf=[];inTable=false;}',
    '      if(inList&&!line.startsWith("- ")&&!line.startsWith("* ")){out.push("</ul>");inList=false;}',
    '      var trim=line.trim();',
    '      if(!trim){out.push("<div style=\\"height:5px\\"></div>");continue;}',
    '      if(trim==="---"){out.push("<hr class=\\"ad-hr\\">");continue;}',
    '      var hm=trim.match(/^(#{1,3}) (.+)/);',
    '      if(hm){var hlv=hm[1].length;out.push("<h"+hlv+" class=\\"ad-h"+hlv+"\\">"+inlineMd(hm[2])+"</h"+hlv+">");continue;}',
    '      if(trim.startsWith("- ")||trim.startsWith("* ")){if(!inList){out.push("<ul class=\\"ad-ul\\">");inList=true;}out.push("<li>"+inlineMd(trim.slice(2))+"</li>");continue;}',
    '      out.push("<p class=\\"ad-p\\">"+inlineMd(line)+"</p>");',
    '    }',
    '    if(inList)out.push("</ul>");if(inTable)out.push(flushAdTable(tableBuf));if(inCode)out.push("<pre class=\\"ad-pre\\"><code>"+codeBuf.join("\\n")+"</code></pre>");',
    '    return out.join("");',
    '  }',
    '  // ── Definition: story map parser ─────────────────────────────────────────',
    '  function parseDefinitionArtefact(md) {',
    '    var r = { slicing: "", epics: [], epicCount: 0, storyCount: 0 };',
    '    var sm = md.match(/^Slicing strategy:\\s*(.+)$/m);',
    '    if (!sm) sm = md.match(/\\*\\*Slicing strategy:\\*\\*\\s*(.+)$/m);',
    '    if (sm) r.slicing = sm[1].trim();',
    '    // Format C: H1 epic headers "# Epic N: Name" + H1 story headers "# Story id — Title"',
    '    // (produced by Haiku when the skill uses H1 headings for major sections)',
    '    var _hasH1Epics = /^# Epic \\d+/m.test(md);',
    '    var _hasH1Stories = /^# Story [a-z][a-z0-9.-]*\\.\\d+/im.test(md);',
    '    if (_hasH1Epics || _hasH1Stories) {',
    '      // Parse epic blocks to get name + story ID list',
    '      var _epicMap = {}, _epicOrder2 = [];',
    '      md.split(/^(?=# Epic \\d+)/m).slice(1).forEach(function(eb, idx) {',
    '        var fl = eb.split("\\n")[0];',
    '        var nM = fl.match(/^# Epic \\d+[:\\-—\\s]+(.+)$/) || fl.match(/^# Epic \\d+(.*)$/);',
    '        var slug2 = (nM && nM[1] ? nM[1].trim().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"") : ("epic-"+(idx+1))) || ("epic-"+(idx+1));',
    '        var name2 = nM && nM[1] ? nM[1].trim() : ("Epic "+(idx+1));',
    '        var storyIds = [];',
    '        var listM = eb.match(/## Stories in this epic([\\s\\S]*?)(?=\\n## |\\n# |$)/);',
    '        if (listM) {',
    '          listM[1].split("\\n").forEach(function(line) {',
    '            var idM2 = line.match(/[\\-\\*]?\\s*([a-z][a-z0-9.-]*\\.\\d+)/i);',
    '            if (idM2) storyIds.push(idM2[1].toLowerCase());',
    '          });',
    '        }',
    '        _epicMap[slug2] = { num: String(idx+1), name: name2, storyIds: storyIds, stories: [], raw: eb };',
    '        _epicOrder2.push(slug2);',
    '      });',
    '      // Parse H1 story blocks',
    '      md.split(/^(?=# Story [a-z][a-z0-9.-]*\\.\\d+)/im).slice(1).forEach(function(sb) {',
    '        var sfl = sb.split("\\n")[0];',
    '        var sM2 = sfl.match(/^# Story ([a-z][a-z0-9.-]*\\.\\d+)\\s*[—\\-]\\s*(.+)$/i);',
    '        if (!sM2) return;',
    '        var stId = sM2[1].toLowerCase(), stTitle = sM2[2].trim();',
    '        var cxM2 = sb.match(/Complexity:\\s*(\\d)/);',
    '        var entry = { id: stId, title: stTitle, cx: cxM2 ? parseInt(cxM2[1],10) : 0, raw: sb };',
    '        // Find which epic claims this story',
    '        var placed = false;',
    '        _epicOrder2.forEach(function(eSlug) {',
    '          if (_epicMap[eSlug].storyIds.indexOf(stId) !== -1) {',
    '            _epicMap[eSlug].stories.push(entry); placed = true;',
    '          }',
    '        });',
    '        if (!placed) {',
    '          // Fallback: attach to last epic or create uncategorised',
    '          var lastSlug = _epicOrder2[_epicOrder2.length - 1] || "uncategorised";',
    '          if (!_epicMap[lastSlug]) { _epicMap[lastSlug] = { num: "?", name: "Uncategorised", storyIds: [], stories: [] }; _epicOrder2.push(lastSlug); }',
    '          _epicMap[lastSlug].stories.push(entry);',
    '        }',
    '      });',
    '      _epicOrder2.forEach(function(slug) {',
    '        var ep = _epicMap[slug];',
    '        r.epics.push({ num: ep.num, name: ep.name, stories: ep.stories, raw: ep.raw || "" });',
    '        r.storyCount += ep.stories.length;',
    '      });',
    '      r.epicCount = r.epics.length;',
    '      return r;',
    '    }',
    '    // Format B: flat "## story.id — Title" with "**Epic:** slug" inside each story',
    '    // Detection: any H2 header that looks like a story ID (letters.digits)',
    '    var _hasFlatStories = /\\n## [a-z][a-z0-9.-]*\\.\\d+\\s*[—\\-]/i.test(md);',
    '    if (_hasFlatStories) {',
    '      // Extract epic name/order from the Epic structure table',
    '      var _epicNames = {}, _epicOrder = [];',
    '      var _tblM = md.match(/## Epic structure([\\s\\S]*?)(?=\\n## [^E]|\\n## E(?!pic)|$)/);',
    '      if (_tblM) {',
    '        _tblM[1].split("\\n").forEach(function(tl) {',
    '          var cols = tl.split("|").map(function(c){return c.trim();}).filter(Boolean);',
    '          if (cols.length >= 2 && /^Epic \\d+/.test(cols[0]) && cols[1] && !/^[-:]+$/.test(cols[1])) {',
    '            var epSlug = cols[1];',
    '            var epName = cols[0].replace(/^Epic \\d+[:\\-—]\\s*/,"").trim();',
    '            if (!_epicNames[epSlug]) { _epicNames[epSlug] = epName; _epicOrder.push(epSlug); }',
    '          }',
    '        });',
    '      }',
    '      // Also check for ## Epic N: Name headers (mixed format)',
    '      md.split(/\\n## Epic /).slice(1).forEach(function(eb) {',
    '        var efl = eb.split("\\n")[0];',
    '        if (!/^\\d/.test(efl)) return;',
    '        var nM = efl.match(/—\\s*(.+)$/) || efl.match(/[-]\\s*(.+)$/) || efl.match(/:\\s*(.+)$/);',
    '        var epSlug2 = efl.replace(/^\\d+[:\\-—\\s]+/,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");',
    '        var numM2 = efl.match(/^(\\d+)/);',
    '        if (nM && numM2 && !_epicNames[epSlug2]) { _epicNames[epSlug2] = nM[1].trim(); _epicOrder.push(epSlug2); }',
    '      });',
    '      // Parse flat story sections',
    '      var _storiesByEpic = {};',
    '      md.split(/\\n## /).slice(1).forEach(function(sblk) {',
    '        var sfl = sblk.split("\\n")[0].trim();',
    '        var sM = sfl.match(/^([a-z][a-z0-9.-]*\\.\\d+)\\s*[—\\-]\\s*(.+)$/i);',
    '        if (!sM) return;',
    '        var _cx = sblk.match(/Complexity:\\s*(\\d)/);',
    '        var _epM = sblk.match(/\\*\\*Epic:\\*\\*\\s*([a-z][a-z0-9-]*)/i);',
    '        var _epSlug = _epM ? _epM[1] : "uncategorised";',
    '        if (!_storiesByEpic[_epSlug]) _storiesByEpic[_epSlug] = [];',
    '        _storiesByEpic[_epSlug].push({ id: sM[1], title: sM[2].trim(), cx: _cx ? parseInt(_cx[1],10) : 0, raw: sblk });',
    '      });',
    '      // Build epics in order',
    '      var _allSlugs = _epicOrder.slice();',
    '      Object.keys(_storiesByEpic).forEach(function(s){ if(_allSlugs.indexOf(s)===-1) _allSlugs.push(s); });',
    '      _allSlugs.forEach(function(slug, idx) {',
    '        var sts = _storiesByEpic[slug] || [];',
    '        r.epics.push({ num: String(idx+1), name: _epicNames[slug] || slug, stories: sts });',
    '        r.storyCount += sts.length;',
    '      });',
    '    } else {',
    '      // Format A: ## Epic N: Name sections with ### story-id subsections',
    '      var eblocks = md.split(/\\n## Epic /);',
    '      for (var _ei = 1; _ei < eblocks.length; _ei++) {',
    '        var eb = eblocks[_ei];',
    '        var fl = eb.split("\\n")[0];',
    '        if (!/^\\d/.test(fl)) continue;',
    '        var numM = fl.match(/^(\\d+)/);',
    '        var nM = fl.match(/—\\s*(.+)$/);',
    '        if (!nM) nM = fl.match(/[-]\\s*(.+)$/);',
    '        if (!nM) nM = fl.match(/:\\s*(.+)$/);',
    '        var stories = [];',
    '        var sblocks = eb.split(/\\n### /);',
    '        for (var _si = 1; _si < sblocks.length; _si++) {',
    '          var sb = sblocks[_si];',
    '          var sl = sb.split("\\n")[0];',
    '          var idM = sl.match(/^([a-z][a-z0-9.-]*)/i);',
    '          var tM = sl.match(/—\\s*(.+)$/);',
    '          if (!tM) tM = sl.match(/\\s[-]\\s(.+)$/);',
    '          var cxM = sb.match(/Complexity:\\s*(\\d)/);',
    '          stories.push({ id: idM ? idM[1] : ("S" + _si), title: tM ? tM[1].trim() : sl.trim(), cx: cxM ? parseInt(cxM[1],10) : 0, raw: sb });',
    '        }',
    '        r.epics.push({ num: numM ? numM[1] : String(_ei), name: nM ? nM[1].trim() : fl.trim(), stories: stories, raw: eb });',
    '        r.storyCount += stories.length;',
    '      }',
    '    }',
    '    r.epicCount = r.epics.length;',
    '    return r;',
    '  }',
    '  function renderDefinitionMap(p, phaseModel) {',
    '    if (!p || !p.epicCount) return \'<div class="dm-empty">Generating definition… epics will appear here.</div>\';',
    '    var phases = (phaseModel && phaseModel.length) ? phaseModel : [{ name: "Phase 1 (current)", isCurrent: true }];',
    '    var badge = p.slicing ? \'<span class="dm-badge">\' + escHtmlClient(p.slicing) + \'</span>\' : "";',
    '    var epicHeaders = p.epics.map(function(epic, ei) {',
    '      var cntBadge = epic.stories.length ? \'<span class="dm-epic-count">\' + epic.stories.length + (epic.stories.length === 1 ? " story" : " stories") + \'</span>\' : "";',
    '      return \'<th class="dm-epic-th">\' +',
    '        \'<button class="dm-epic-hd" onclick="window.dmOpenEpic(\' + ei + \')" title="View epic details">\' +',
    '          \'<span class="dm-epic-tag">E\' + escHtmlClient(epic.num) + \'</span>\' +',
    '          \'<span class="dm-epic-name">\' + escHtmlClient(epic.name) + \'</span>\' +',
    '          cntBadge +',
    '          \'<span style="font-size:9px;color:var(--muted);margin-left:auto;flex-shrink:0">&#x2197;</span>\' +',
    '        \'</button></th>\';',
    '    }).join("");',
    '    var phaseRows = phases.map(function(phase, pi) {',
    '      var phaseId = "phase-" + (pi + 1);',
    '      var isCurrent = !!phase.isCurrent;',
    '      var trClass = "phase-row" + (isCurrent ? "" : " phase-row--locked");',
    '      var cells = p.epics.map(function(epic, ei) {',
    '        var epicId = "epic-" + epic.num;',
    '        var cellContent;',
    '        if (isCurrent) {',
    '          var cards = epic.stories.map(function(s, si) {',
    '            var cls = s.cx >= 3 ? "dm-cx--h" : s.cx === 2 ? "dm-cx--m" : "dm-cx--l";',
    '            var cardId = epicId + "_" + s.id;',
    '            return \'<div class="dm-card story-card card--inherited" draggable="true"\' +',
    '              \' data-card-id="\' + escHtmlClient(cardId) + \'" data-origin="model"\' +',
    '              \' data-epic-id="\' + escHtmlClient(epicId) + \'" data-phase-id="\' + phaseId + \'"\' +',
    '              \' data-ei="\' + ei + \'" data-si="\' + si + \'" tabindex="0" role="button">\' +',
    '              \'<div class="dm-card-hd"><span class="card-tag card-tag--model">model</span>\' +',
    '              \'<span class="dm-card-id">\' + escHtmlClient(s.id) + \'</span></div>\' +',
    '              \'<span class="dm-card-title">\' + escHtmlClient(s.title) + \'</span>\' +',
    '              (s.cx ? \'<span class="dm-cx \' + cls + \'">C:\' + s.cx + \'</span>\' : "") +',
    '            \'</div>\';',
    '          }).join("");',
    '          var addBtn = \'<button class="add-story-btn" data-epic-id="\' + escHtmlClient(epicId) + \'" data-phase-id="\' + phaseId + \'" data-epic-name="\' + escHtmlClient(epic.name) + \'" aria-label="Add story to \' + escHtmlClient(epic.name) + \'" tabindex="0">+</button>\';',
    '          cellContent = \'<div class="dm-cards" data-epic-id="\' + escHtmlClient(epicId) + \'" data-phase-id="\' + phaseId + \'">\' + (cards || "") + addBtn + \'</div>\';',
    '        } else {',
    '          cellContent = \'<div class="dm-cards" data-epic-id="\' + escHtmlClient(epicId) + \'" data-phase-id="\' + phaseId + \'">\' +',
    '            \'<div class="phase-lock-label" role="note">Not yet defined — awaits Phase \' + (pi + 1) + \'’s Definition pass</div>\' +',
    '          \'</div>\';',
    '        }',
    '        return \'<td class="dm-cell">\' + cellContent + \'</td>\';',
    '      }).join("");',
    '      return \'<tr class="\' + trClass + \'" data-phase-current="\' + (isCurrent ? "true" : "false") + \'">\' +',
    '        \'<td class="dm-phase-lbl">\' + escHtmlClient(phase.name) + \'</td>\' +',
    '        cells + \'</tr>\';',
    '    }).join("");',
    '    return \'<div class="dm-canvas">\' +',
    '      \'<div class="dm-hdr">\' +',
    '        \'<span class="dm-count">\' + p.epicCount + (p.epicCount === 1 ? " epic" : " epics") + \' \xB7 \' + p.storyCount + (p.storyCount === 1 ? " story" : " stories") + \'</span>\' +',
    '        badge +',
    '        \'<button id="dm-apply-btn" class="dm-apply-btn" disabled>Apply changes (0 pending)</button>\' +',
    '      \'</div>\' +',
    '      \'<div class="dm-table-wrap"><table class="dm-table"><thead>\' +',
    '        \'<tr class="dm-epic-row"><th class="dm-phase-th"></th>\' + epicHeaders + \'</tr>\' +',
    '      \'</thead><tbody>\' + phaseRows + \'</tbody></table></div>\' +',
    '    \'</div>\';',
    '  }',
    '',
    '  // ── dic.1: Canvas interactivity state ────────────────────────────────────',
    '  var _canvasState = { pendingReorder: [], pendingAdds: [] };',
    '  var _touchState  = { selectedCardId: null, selectedCardEl: null };',
    '',
    '  function _updatePendingCount() {',
    '    var btn = document.getElementById("dm-apply-btn");',
    '    if (!btn) return;',
    '    var n = _canvasState.pendingReorder.length + _canvasState.pendingAdds.length;',
    '    btn.textContent = "Apply changes (" + n + " pending)";',
    '    btn.disabled = n === 0;',
    '  }',
    '',
    '  function initCanvasInteractivity() {',
    '    var _ap = document.getElementById("artefact-panel");',
    '    if (!_ap) return;',
    '    var _dragCardId = null;',
    '    var _dragEpicId = null;',
    '',
    '    // ── Drag start ──────────────────────────────────────────────────────────',
    '    _ap.addEventListener("dragstart", function(e) {',
    '      var card = e.target && e.target.closest && e.target.closest("[data-card-id]");',
    '      if (!card) return;',
    '      _dragCardId = card.getAttribute("data-card-id");',
    '      _dragEpicId = card.getAttribute("data-epic-id");',
    '      e.dataTransfer.setData("text/plain", _dragCardId);',
    '      e.dataTransfer.effectAllowed = "move";',
    '    });',
    '',
    '    // ── Dragover — column + phase guard ─────────────────────────────────────',
    '    _ap.addEventListener("dragover", function(e) {',
    '      var target = e.target && e.target.closest && e.target.closest("[data-card-id]");',
    '      if (!target) target = e.target && e.target.closest && e.target.closest(".dm-cards");',
    '      if (!target) return;',
    '      var targetEpicId = target.getAttribute("data-epic-id");',
    '      if (!targetEpicId) {',
    '        var cardsEl = target.closest(".dm-cards");',
    '        targetEpicId = cardsEl ? cardsEl.getAttribute("data-epic-id") : null;',
    '      }',
    '      if (!targetEpicId || targetEpicId !== _dragEpicId) return;',
    '      // dic.2 phase guard — check data-phase-current on closest row',
    '      var phaseRow = target.closest("[data-phase-current]");',
    '      if (phaseRow && phaseRow.getAttribute("data-phase-current") !== "true") return;',
    '      e.preventDefault();',
    '      e.dataTransfer.dropEffect = "move";',
    '    });',
    '',
    '    // ── Drop — reorder + record pendingReorder ────────────────────────────────',
    '    _ap.addEventListener("drop", function(e) {',
    '      e.preventDefault();',
    '      if (!_dragCardId) return;',
    '      var target = e.target && e.target.closest && e.target.closest("[data-card-id]");',
    '      if (!target) return;',
    '      if (target.getAttribute("data-card-id") === _dragCardId) { _dragCardId = null; _dragEpicId = null; return; }',
    '      if (target.getAttribute("data-epic-id") !== _dragEpicId) { _dragCardId = null; _dragEpicId = null; return; }',
    '      var draggedEl = _ap.querySelector("[data-card-id=\\"" + _dragCardId + "\\"]");',
    '      if (!draggedEl || !target.parentNode) { _dragCardId = null; _dragEpicId = null; return; }',
    '      target.parentNode.insertBefore(draggedEl, target);',
    '      var cards = Array.prototype.slice.call(target.parentNode.querySelectorAll("[data-card-id]"));',
    '      var newIdx = cards.indexOf(draggedEl);',
    '      _canvasState.pendingReorder.push({ cardId: _dragCardId, epicId: _dragEpicId, phaseId: draggedEl.getAttribute("data-phase-id") || "phase-1", newIndex: newIdx });',
    '      _updatePendingCount();',
    '      _dragCardId = null; _dragEpicId = null;',
    '    });',
    '',
    '    // ── dic.4: Touch tap-to-select / tap-to-place ─────────────────────────────',
    '    function _handleCardTouchStart(e) {',
    '      var card = e.target && e.target.closest && e.target.closest("[data-card-id]");',
    '      if (!card) return;',
    '      e.stopPropagation();',
    '      if (_touchState.selectedCardEl === card) {',
    '        card.classList.remove("card--touch-selected");',
    '        card.setAttribute("aria-selected", "false");',
    '        _touchState.selectedCardId = null; _touchState.selectedCardEl = null;',
    '        return;',
    '      }',
    '      if (_touchState.selectedCardEl) {',
    '        _touchState.selectedCardEl.classList.remove("card--touch-selected");',
    '        _touchState.selectedCardEl.setAttribute("aria-selected", "false");',
    '      }',
    '      card.classList.add("card--touch-selected");',
    '      card.setAttribute("aria-selected", "true");',
    '      _touchState.selectedCardId = card.getAttribute("data-card-id");',
    '      _touchState.selectedCardEl = card;',
    '    }',
    '    function _handleCellPlacement(e) {',
    '      if (!_touchState.selectedCardId || !_touchState.selectedCardEl) return;',
    '      var cell = e.target && e.target.closest && e.target.closest(".dm-cards");',
    '      if (!cell) return;',
    '      var selectedCard = _touchState.selectedCardEl;',
    '      if (cell.getAttribute("data-epic-id") !== selectedCard.getAttribute("data-epic-id")) return;',
    '      var phaseRow = cell.closest("[data-phase-current]");',
    '      if (!phaseRow || phaseRow.getAttribute("data-phase-current") !== "true") return;',
    '      var targetCard = e.target && e.target.closest && e.target.closest("[data-card-id]");',
    '      var anchor = (targetCard && targetCard !== selectedCard) ? targetCard : (cell.querySelector(".add-story-btn") || null);',
    '      cell.insertBefore(selectedCard, anchor);',
    '      var newIdx = Array.prototype.slice.call(cell.querySelectorAll("[data-card-id]")).indexOf(selectedCard);',
    '      _canvasState.pendingReorder.push({ cardId: _touchState.selectedCardId, epicId: selectedCard.getAttribute("data-epic-id"), phaseId: selectedCard.getAttribute("data-phase-id") || "phase-1", newIndex: newIdx });',
    '      _updatePendingCount();',
    '      selectedCard.classList.remove("card--touch-selected");',
    '      selectedCard.setAttribute("aria-selected", "false");',
    '      _touchState.selectedCardId = null; _touchState.selectedCardEl = null;',
    '    }',
    '    _ap.addEventListener("touchstart", _handleCardTouchStart);',
    '    _ap.addEventListener("touchend", _handleCellPlacement);',
    '',
    '    // ── dic.3: Add-story inline input ─────────────────────────────────────────',
    '    function _showAddInput(btn) {',
    '      var epicId   = btn.getAttribute("data-epic-id");',
    '      var phaseId  = btn.getAttribute("data-phase-id");',
    '      var parent   = btn.parentNode;',
    '      var input    = document.createElement("input");',
    '      input.type        = "text";',
    '      input.className   = "add-story-input";',
    '      input.placeholder = "Story title…";',
    '      input.setAttribute("aria-label", "New story title for " + epicId);',
    '      parent.replaceChild(input, btn);',
    '      input.focus();',
    '      function _commit() {',
    '        var title = input.value.trim();',
    '        if (!title) { _dismiss(); return; }',
    '        var cardId = epicId + "_op_" + Date.now();',
    '        var card   = document.createElement("div");',
    '        card.className = "dm-card story-card card--new";',
    '        card.setAttribute("draggable", "true");',
    '        card.setAttribute("data-card-id", cardId);',
    '        card.setAttribute("data-origin", "operator");',
    '        card.setAttribute("data-epic-id", epicId);',
    '        card.setAttribute("data-phase-id", phaseId);',
    '        card.setAttribute("tabindex", "0");',
    '        card.setAttribute("role", "button");',
    '        card.innerHTML = \'<div class="dm-card-hd"><span class="card-tag card-tag--new">new</span></div>\' +',
    '          \'<span class="dm-card-title">\' + escHtml(title) + \'</span>\';',
    '        if (input.parentNode) parent.replaceChild(card, input);',
    '        parent.appendChild(btn);',
    '        _canvasState.pendingAdds.push({ cardId: cardId, epicId: epicId, phaseId: phaseId, title: title });',
    '        _updatePendingCount();',
    '      }',
    '      function _dismiss() {',
    '        if (input.parentNode) parent.replaceChild(btn, input);',
    '      }',
    '      input.addEventListener("keydown", function(e) {',
    '        if (e.key === "Enter")  { e.preventDefault(); _commit(); }',
    '        else if (e.key === "Escape") { _dismiss(); }',
    '      });',
    '      input.addEventListener("blur", function() {',
    '        if (!input.value.trim()) { _dismiss(); }',
    '      });',
    '    }',
    '',
    '    // ── Epic rename guard + Add-story click + Touch placement click ──────────',
    '    _ap.addEventListener("click", function(e) {',
    '      _handleCellPlacement(e);',
    '      var addBtn = e.target && e.target.classList && e.target.classList.contains("add-story-btn") ? e.target : null;',
    '      if (addBtn) { _showAddInput(addBtn); return; }',
    '      var hd = e.target && e.target.closest && e.target.closest(".dm-epic-hd");',
    '      if (!hd) return;',
    '      if (hd.querySelector(".epic-rename-tooltip")) return;',
    '      var tip = document.createElement("div");',
    '      tip.className = "epic-rename-tooltip";',
    '      tip.setAttribute("role", "alert");',
    '      tip.textContent = "Epic names are set by the Definition skill — return to the chat to rename.";',
    '      hd.appendChild(tip);',
    '      setTimeout(function() { if (tip.parentNode) tip.parentNode.removeChild(tip); }, 3000);',
    '    });',
    '',
    '    // ── Keyboard reorder (ArrowUp / ArrowDown) + add-story (Space/Enter) ──────',
    '    _ap.addEventListener("keydown", function(e) {',
    '      if ((e.key === " " || e.key === "Enter") && e.target && e.target.classList && e.target.classList.contains("add-story-btn")) {',
    '        e.preventDefault(); _showAddInput(e.target); return;',
    '      }',
    '      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;',
    '      var card = e.target && e.target.closest && e.target.closest("[data-card-id]");',
    '      if (!card) return;',
    '      e.preventDefault();',
    '      var parent = card.parentNode;',
    '      var siblings = Array.prototype.slice.call(parent.querySelectorAll("[data-card-id]"));',
    '      var idx = siblings.indexOf(card);',
    '      if (e.key === "ArrowUp" && idx > 0) {',
    '        parent.insertBefore(card, siblings[idx - 1]);',
    '      } else if (e.key === "ArrowDown" && idx < siblings.length - 1) {',
    '        parent.insertBefore(card, siblings[idx + 2] || null);',
    '      } else {',
    '        return;',
    '      }',
    '      card.focus();',
    '      var updated = Array.prototype.slice.call(parent.querySelectorAll("[data-card-id]"));',
    '      _canvasState.pendingReorder.push({ cardId: card.getAttribute("data-card-id"), epicId: card.getAttribute("data-epic-id"), phaseId: card.getAttribute("data-phase-id") || "phase-1", newIndex: updated.indexOf(card) });',
    '      _updatePendingCount();',
    '    });',
    '  }',
    '',
    '  // ── dic.1: escHtml alias for operator content (more complete than escHtmlClient) ──',
    '  function escHtml(s) {',
    '    return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/\'/g,"&#039;");',
    '  }',
    '',
    '  // ─────────────────────────────────────────────────────────────────────────',
    '  function updateDraftPanel(artefactContent) {',
    '    if(IS_IDEATE){',
    '      var panel = document.getElementById("canvas-panel");',
    '      if(!panel) return;',
    '      panel.innerHTML = \'<div style="font-size:12px;color:var(--muted);margin-bottom:4px;text-transform:uppercase;letter-spacing:0.4px;font-weight:500">Draft</div>\'',
    '        + \'<div class="sw-draft-section"><div class="sw-draft-head"><h2>Artefact</h2></div>\'',
    '        + \'<div class="sw-draft-body" style="white-space:pre-wrap;font-family:var(--mono);font-size:13px">\' + escHtmlClient(artefactContent) + \'</div></div>\';',
    '    } else {',
    '      var ap = document.getElementById("artefact-panel");',
    '      if(!ap) return;',
    '      if (IS_DEFINITION) {',
    '        window.dmParsed = parseDefinitionArtefact(artefactContent);',
    '        _canvasState = { pendingReorder: [], pendingAdds: [] };',
    '        ap.innerHTML = renderDefinitionMap(window.dmParsed, window.dmPhaseModel);',
    '      } else {',
    '        ap.innerHTML = renderArtefactMd(artefactContent);',
    '      }',
    '    }',
    '  }',
    '  // ── Definition: story modal ───────────────────────────────────────────────',
    '  window.dmParsed = null;',
    '  window.dmOpenStory = function(ei, si) {',
    '    var p = window.dmParsed;',
    '    if (!p || !p.epics[ei] || !p.epics[ei].stories[si]) return;',
    '    var s = p.epics[ei].stories[si];',
    '    var modal = document.getElementById("dm-modal");',
    '    if (!modal) {',
    '      modal = document.createElement("div");',
    '      modal.id = "dm-modal";',
    '      modal.className = "dm-modal";',
    '      modal.innerHTML =',
    '        \'<div class="dm-mo" onclick="dmCloseModal()"></div>\' +',
    '        \'<div class="dm-mb">\' +',
    '          \'<div class="dm-mh">\' +',
    '            \'<div id="dm-mt" class="dm-mt"></div>\' +',
    '            \'<button onclick="dmCloseModal()" class="dm-mx" title="Close">✕</button>\' +',
    '          \'</div>\' +',
    '          \'<div id="dm-body" class="dm-mbd"></div>\' +',
    '        \'</div>\';',
    '      document.body.appendChild(modal);',
    '      document.addEventListener("keydown", function(ev) {',
    '        if (ev.key === "Escape") window.dmCloseModal();',
    '      });',
    '    }',
    '    document.getElementById("dm-mt").textContent = s.id + " — " + s.title;',
    '    document.getElementById("dm-body").innerHTML = renderArtefactMd("### " + s.id + " — " + s.title + "\\n" + s.raw);',
    '    modal.style.display = "flex";',
    '  };',
    '  window.dmOpenEpic = function(ei) {',
    '    var p = window.dmParsed;',
    '    if (!p || !p.epics[ei]) return;',
    '    var epic = p.epics[ei];',
    '    var modal = document.getElementById("dm-modal");',
    '    if (!modal) {',
    '      modal = document.createElement("div");',
    '      modal.id = "dm-modal";',
    '      modal.className = "dm-modal";',
    '      modal.innerHTML =',
    '        \'<div class="dm-mo" onclick="dmCloseModal()"></div>\' +',
    '        \'<div class="dm-mb">\' +',
    '          \'<div class="dm-mh">\' +',
    '            \'<div id="dm-mt" class="dm-mt"></div>\' +',
    '            \'<button onclick="dmCloseModal()" class="dm-mx" title="Close">✕</button>\' +',
    '          \'</div>\' +',
    '          \'<div id="dm-body" class="dm-mbd"></div>\' +',
    '        \'</div>\';',
    '      document.body.appendChild(modal);',
    '      document.addEventListener("keydown", function(ev) { if (ev.key === "Escape") window.dmCloseModal(); });',
    '    }',
    '    document.getElementById("dm-mt").textContent = "E" + epic.num + " — " + epic.name;',
    '    var storyList = epic.stories.map(function(s) { return "- **" + s.id + "** — " + s.title; }).join("\\n");',
    '    var body = epic.raw ? renderArtefactMd(epic.raw) : (storyList ? renderArtefactMd(storyList) : "<p>No epic details available.</p>");',
    '    document.getElementById("dm-body").innerHTML = body;',
    '    modal.style.display = "flex";',
    '  };',
    '  window.dmCloseModal = function() {',
    '    var m = document.getElementById("dm-modal");',
    '    if (m) m.style.display = "none";',
    '  };',
    '',
    '  var _commitLinkShown = false;',
    '  function showCommitLink() {',
    '    if (_commitLinkShown) return;',
    '    _commitLinkShown = true;',
    '    var foot = form.closest(".sw-chat-pane") && form.closest(".sw-chat-pane").querySelector(".sw-chat-foot");',
    '    if(!foot) return;',
    // lsbm-s1: live injection of the /clarify + /estimate sub-step affordance
    // -- inject SUBSTEP_HTML before the plain "Continue" form below (matching
    // the full-render path's visual order), then explicitly (re-)attach the
    // estimate form's submit listener by re-executing SUBSTEP_JS: the form
    // (#sw-estimate-form) did not exist in the DOM when SUBSTEP_JS first ran
    // at page load, so that earlier wiring attempt was a no-op -- it succeeds
    // now that the element has just been inserted.
    '    if (SUBSTEP_HTML) {',
    '      foot.insertAdjacentHTML("beforeend", SUBSTEP_HTML);',
    '      if (SUBSTEP_JS) {',
    '        try {',
    '          var _substepScript = document.createElement("script");',
    '          _substepScript.textContent = SUBSTEP_JS;',
    '          document.body.appendChild(_substepScript);',
    '        } catch (e) { /* non-fatal: plain Continue button still renders below */ }',
    '      }',
    '    }',
    '    var wrap = document.createElement("div");',
    '    wrap.style.cssText = "padding:10px 12px 2px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;position:sticky;bottom:0;background:var(--bg);border-top:1px solid var(--line);z-index:500";',
    '    if(GATE_CONFIRM_URL) {',
    '      wrap.innerHTML = \'<span style="font-size:12px;color:var(--muted)">Artefact saved \u2713</span>\'',
    '        + \'<form method="POST" action="\' + GATE_CONFIRM_URL + \'" style="margin:0">\'',
    '        + \'<input type="hidden" name="_csrf" value="\' + CSRF_TOKEN + \'">\'',
    '        + \'<button type="submit" class="sw-btn sw-btn--primary" style="font-size:14px">\' + (NEXT_STAGE_LABEL || "Continue \u2192") + \'</button></form>\';',
    '    } else {',
    '      wrap.innerHTML = \'<span style="font-size:14px;color:green;font-weight:600">Artefact saved \u2713</span>\';',
    '    }',
    '    foot.appendChild(wrap);',
    '  }',
    '',
    '  function sendTurn(answer, _isContinuation, _attemptId, _isRetry, _inFlightRetryCount) {',
    '    if(!_isContinuation) { _contChain = 0; _lastTurnText = null; }',
    '    if(submitBtn) submitBtn.disabled = true;',
    '    // Always show thinking dots — continuation turns still take time and need user feedback.',
    '    var thinkingDiv = appendBubble("assistant", \'<span class="sw-thinking"><span class="sw-dot"></span><span class="sw-dot"></span><span class="sw-dot"></span></span>\');',
    '    var streamText    = "";',
    '    var streamDiv    = null;',
    '    var partialDraft = "";',
    '    var reasoningEl  = null;',
    '    var reasoningLen = 0;',
    '    var _continuationPending = false;',
    // srar-s1: a stable attemptId per logical turn (reused across this
    // function's own one auto-retry) lets the server tell a reconnect
    // apart from a genuinely new turn, so a dropped connection (e.g. a
    // Fly auto-suspend mid-request) can be safely retried without ever
    // double-running the turn server-side.
    '    var _attId = _attemptId || ((window.crypto && crypto.randomUUID) ? crypto.randomUUID() : (Date.now() + "-" + Math.random().toString(36).slice(2)));',
    '    fetch(STREAM_URL, {',
    '      method: "POST",',
    '      headers: {"Content-Type": "application/json"},',
    '      body: JSON.stringify({answer: answer, attemptId: _attId})',
    '    }).then(function(r) {',
    '      if(!r.ok || !r.body) throw new Error("Stream failed");',
    '      var ct = r.headers.get("content-type") || "";',
    '      if(ct.indexOf("text/event-stream") === -1) throw new Error("session-expired");',
    '      streamDiv = appendBubble("assistant", "");',
    '      if(_isContinuation) { streamDiv.style.display = "none"; }',
    '      var textNode = _isContinuation ? null : streamDiv.querySelector(".sw-chat-text");',
    '      var reader   = r.body.getReader();',
    '      var decoder  = new TextDecoder();',
    '      var buf      = "";',
    '      function pump() {',
    '        return reader.read().then(function(result) {',
    '          if(result.done) {',
    '            if(thinkingDiv) { thinkingDiv.remove(); thinkingDiv = null; }',
    '            if(!_continuationPending && submitBtn) submitBtn.disabled = false;',
    '            return;',
    '          }',
    '          buf += decoder.decode(result.value, {stream: true});',
    '          var lines = buf.split("\\n");',
    '          buf = lines.pop();',
    '          lines.forEach(function(line) {',
    '            if(!line.startsWith("data: ")) return;',
    '            var payload = line.slice(6).trim();',
    '            try {',
    '              var evt = JSON.parse(payload);',
    '              if(evt.reasoningChunk) {',
    // tpux-s1: a continuation turn's own stream bubble is hidden (see
    // streamDiv.style.display = "none" above) -- removing the one visible
    // progress signal the instant content starts arriving left the screen
    // completely blank for the remainder of a potentially 30-170s turn.
    // Keep the dots up for continuation turns; the unconditional cleanup at
    // result.done / evt.error still removes them when the turn finishes.
    '                if(thinkingDiv && !_isContinuation) { thinkingDiv.remove(); thinkingDiv = null; }',
    '                // Continuation turns are invisible — skip the reasoning block too.',
    '                if(!reasoningEl && !_isContinuation) {',
    '                  reasoningEl = document.createElement("details");',
    '                  reasoningEl.className = "sw-reasoning-block";',
    '                  reasoningEl.open = true;',
    '                  var rSum = document.createElement("summary");',
    '                  rSum.className = "sw-reasoning-summary";',
    '                  rSum.textContent = "Thinking…";',
    '                  var rBody = document.createElement("div");',
    '                  rBody.className = "sw-reasoning-body";',
    '                  reasoningEl.appendChild(rSum);',
    '                  reasoningEl.appendChild(rBody);',
    '                  thread.insertBefore(reasoningEl, streamDiv);',
    '                  scrollToBottom();',
    '                }',
    '                reasoningLen += evt.reasoningChunk.length;',
    '                var rb = reasoningEl.querySelector(".sw-reasoning-body");',
    '                if(rb) { rb.textContent += evt.reasoningChunk; rb.scrollTop = rb.scrollHeight; }',
    '                scrollToBottom();',
    '              }',
    '              if(evt.chunk) {',
    // tpux-s1: see the reasoningChunk handler's own comment above.
    '                if(thinkingDiv && !_isContinuation) { thinkingDiv.remove(); thinkingDiv = null; }',
    '                if(reasoningEl) {',
    '                  var rs = reasoningEl.querySelector("summary");',
    '                  if(rs) rs.textContent = "Thought (" + Math.round(reasoningLen/4) + " tokens)";',
    '                  reasoningEl.open = false;',
    '                  reasoningEl = null;',
    '                }',
    '                streamText += evt.chunk;',
    '                if(textNode) textNode.innerHTML = lightMd(stripArtefactBlock(streamText));',
    '                scrollToBottom();',
    '              }',
    '              if(evt.draftChunk) {',
    // tpux-s1: see the reasoningChunk handler's own comment above.
    '                if(thinkingDiv && !_isContinuation) { thinkingDiv.remove(); thinkingDiv = null; }',
    '                partialDraft += evt.draftChunk;',
    '                updateDraftPanel(partialDraft);',
    '              }',
    '              if(evt.assumptionCard) {',
    '                appendAssumptionCard(evt.assumptionCard);',
    '              }',
    '              if(evt.conditionItem) {',
    '                appendConditionItem(evt.conditionItem);',
    '              }',
    '              if(evt.canvasBlock) {',
    '                appendCanvasBlock(evt.canvasBlock);',
    '              }',
    '              if(evt.canvasDiagnostic) {',
    '                console.warn("[canvas-diagnostic] " + evt.canvasDiagnostic.reason + ": " + evt.canvasDiagnostic.detail + (evt.canvasDiagnostic.terminal ? " (terminal -- no further retry)" : ""));',
    '              }',
    '              if(evt.done !== undefined) {',
    // srar-s1: a duplicate/retried request that landed on an already-
    // completed attempt gets told to resume rather than replayed stream
    // content — reload so the existing session-restore path renders the
    // full, correct state (including anything, like canvas blocks, that a
    // partial re-stream would otherwise miss).
    '                if(evt.resumed) { window.location.reload(); return; }',
    '                if(evt.artefactContent) { partialDraft = ""; updateDraftPanel(evt.artefactContent); }',
    '                if(evt.done) {',
    '                  // For continuation turns: surface the post-artefact summary (verdict,',
    '                  // questions) that was stripped from the hidden bubble during streaming.',
    '                  if(_isContinuation && streamText) {',
    '                    var _postText = stripArtefactBlock(streamText).trim();',
    '                    if(_postText) { appendBubble("assistant", lightMd(_postText)); }',
    '                  }',
    '                  showCommitLink();',
    // ltd-s1: evt.truncated is the authoritative real-stop_reason signal from the
    // server; the "no literal ?" check below stays as a fallback heuristic for
    // other incomplete-turn cases it still needs to catch on its own.
    '                } else if(!IS_IDEATE && streamText && (evt.truncated || streamText.indexOf("?") === -1)) {',
    '                  // a10b32a3\'s auto-continue-when-no-"?" nudge exists for artefact-',
    '                  // generating skills (discovery/definition/etc.) whose system prompt',
    '                  // guarantees every turn ends in either an ARTEFACT block or a literal',
    '                  // question -- see buildSystemPrompt\'s "ARTEFACT GENERATION" instruction.',
    '                  // /ideate has neither guarantee: it is a standalone, conversational,',
    '                  // per-turn exchange that never emits ARTEFACT-START/END and can end a',
    '                  // turn with a suggestion/statement instead of a literal "?". Applying',
    '                  // this heuristic to ideate fired an unbounded chain of hidden "continue"',
    '                  // turns against the same static turn content, duplicating canvas blocks',
    '                  // without limit and leaving the input disabled indefinitely (icv-s1).',
    '                  // ccb-s1 (#1148): bound the chain. At most 2 hidden continues for a reply that was only',
    '                  // missing a question, 5 for a truncated one (long artefacts legitimately need several), and',
    '                  // none when a continue returned the same text as the turn before it. Past the bound the',
    '                  // last reply is shown, the input comes back and one line tells the operator why.',
    '                  var _contCap  = evt.truncated ? 5 : 2;',
    '                  var _contSame = (_lastTurnText !== null && streamText === _lastTurnText);',
    '                  _lastTurnText = streamText;',
    '                  if(_contChain >= _contCap || _contSame) {',
    '                    if(_isContinuation) {',
    '                      var _lastShown = stripArtefactBlock(streamText).trim();',
    '                      if(_lastShown) { appendBubble("assistant", lightMd(_lastShown)); }',
    '                    }',
    '                    appendBubble("assistant", "<em>Stopped asking the model to continue automatically. Reply below, or send a message to carry on.</em>");',
    '                    if(submitBtn) submitBtn.disabled = false;',
    '                  } else {',
    '                    _contChain++;',
    '                    _continuationPending = true;',
    '                    setTimeout(function(){ _continuationPending = false; sendTurn("continue", true); }, 100);',
    '                  }',
    '                } else {',
    '                  // done=false with question: re-enable input.',
    '                  // For hidden continuation turns, surface any visible text first.',
    '                  if(_isContinuation && streamText) {',
    '                    var _postQ = stripArtefactBlock(streamText).trim();',
    '                    if(_postQ) { appendBubble("assistant", lightMd(_postQ)); }',
    '                  }',
    '                  if(submitBtn) submitBtn.disabled = false;',
    '                }',
    '              }',
    '              if(evt.materialitySuggestion) {',
    '                var ms = evt.materialitySuggestion;',
    '                var msLabel = ms.classification === "material" ? "Material change" : "Minor change";',
    '                var msBubble = appendBubble("assistant",',
    '                  "<strong>" + escHtmlClient(msLabel) + ":</strong> " + escHtmlClient(ms.rationale || "") +',
    '                  \'<div class="materiality-actions">\' +',
    '                    \'<button class="btn-flag-downstream" type="button" aria-label="Flag downstream stages">Flag downstream stages</button> \' +',
    '                    \'<button class="btn-leave-as-is" type="button" aria-label="Leave as-is">Leave as-is</button>\' +',
    '                  \'</div>\');',
    '                attachMaterialityHandlers(msBubble, ms.suggestionId);',
    '              }',
    '              if(evt.lensComplete) {',
    '                handleLensComplete();',
    '              }',
    '              if(evt.error) {',
    // tpux-s1: the in-flight guard (tsdg-s1) legitimately fires whenever a
    // retry lands while the original attempt is still genuinely running --
    // most often this very function's own single network-retry below,
    // reusing the same attemptId. The old behaviour treated this exactly
    // like a real error: dead-end red text, submit re-enabled, and the
    // only way to see the real (successful) outcome was a manual refresh.
    // Quietly retry instead, reusing the same attemptId, for up to the
    // server\'s own 60s staleness window (12 x 5000ms) -- once the real
    // attempt completes, the very next retry lands on the existing
    // evt.resumed branch above and reloads. Past that window, reload
    // anyway rather than leaving a message the operator has to act on.',
    '                if(evt.inFlight) {',
    '                  if(thinkingDiv) { thinkingDiv.remove(); thinkingDiv = null; }',
    '                  if(streamDiv)   { streamDiv.remove();   streamDiv = null; }',
    '                  if((_inFlightRetryCount || 0) < 12) {',
    '                    setTimeout(function(){ sendTurn(answer, _isContinuation, _attId, _isRetry, (_inFlightRetryCount || 0) + 1); }, 5000);',
    '                  } else {',
    '                    window.location.reload();',
    '                  }',
    '                  return;',
    '                }',
    '                if(thinkingDiv) { thinkingDiv.remove(); thinkingDiv = null; }',
    '                if(streamDiv)   { streamDiv.remove();   streamDiv = null; }',
    '                if(reasoningEl) {',
    '                  var rs2 = reasoningEl.querySelector("summary");',
    '                  if(rs2) rs2.textContent = "Thinking interrupted";',
    '                  reasoningEl = null;',
    '                }',
    '                appendBubble("assistant", \'<em style="color:var(--error,red)">\' + escHtmlClient(evt.error || "Error") + \'</em>\');',
    '                if(submitBtn) submitBtn.disabled = false;',
    '              }',
    '            } catch(_) {}',
    '          });',
    '          return pump();',
    '        });',
    '      }',
    '      return pump();',
    '    }).catch(function(err) {',
    '      if(thinkingDiv) { thinkingDiv.remove(); thinkingDiv = null; }',
    '      if(streamDiv) { streamDiv.remove(); streamDiv = null; }',
    '      var expired = err && err.message === "session-expired";',
    // srar-s1: one automatic reconnect attempt, reusing the same attemptId,
    // for any non-auth failure — covers a Fly auto-suspend mid-request drop
    // without risking an infinite retry loop or retrying a dead auth session.
    '      if(!expired && !_isRetry) {',
    '        setTimeout(function(){ sendTurn(answer, _isContinuation, _attId, true, (_inFlightRetryCount || 0) + 1); }, 2000);',
    '        return;',
    '      }',
    // tpux-s2: a network-level failure (this .catch() block -- the fetch
    // itself could not reach the server) that outlasts srar-s1's single
    // 2s-delayed retry used to dead-end here immediately, even though the
    // turn frequently finishes successfully server-side within a longer
    // window (confirmed live, 2026-10-07: llm_complete + artefact_auto_saved
    // both logged ~44s after a client disconnect the single retry never
    // recovered from). Keep retrying quietly, reusing the same cap/cadence
    // tpux-s1 already established for the sibling evt.inFlight case --
    // unlike that case, do NOT auto-reload on exhaustion: reaching here at
    // all means the server was never confirmed reachable, so forcing a
    // reload could replace today's in-app error with a dead browser
    // connection page instead. Fall through to the unchanged message below.
    '      if(!expired && (_inFlightRetryCount || 0) < 12) {',
    '        setTimeout(function(){ sendTurn(answer, _isContinuation, _attId, true, (_inFlightRetryCount || 0) + 1); }, 5000);',
    '        return;',
    '      }',
    '      var msg = expired',
    '        ? \'Session expired — <a href="/auth/github" style="color:inherit;font-weight:600;text-decoration:underline">sign in again</a>\'',
    '        : "Error — please try again.";',
    '      appendBubble("assistant", \'<em style="color:var(--error,red)">\' + msg + \'</em>\');',
    '      if(submitBtn) submitBtn.disabled = false;',
    '    });',
    '  }',
    '',
    '  // iwu.4 — assumption card confirm/flag',
    '  var SKILL_NAME_ENC = "' + encodeURIComponent(skillName) + '";',
    '  var SESSION_ID_ENC = "' + encodeURIComponent(sessionId) + '";',
    '  function assumptionConfirmUrl(cardId) {',
    '    return "/api/skills/" + SKILL_NAME_ENC + "/sessions/" + SESSION_ID_ENC + "/assumption/" + encodeURIComponent(cardId) + "/confirm";',
    '  }',
    '  function materialityActionUrl() {',
    '    return "/api/skills/" + SKILL_NAME_ENC + "/sessions/" + SESSION_ID_ENC + "/materiality-action";',
    '  }',
    '  function attachMaterialityHandlers(bubbleEl, suggestionId) {',
    '    var flagBtn  = bubbleEl.querySelector(".btn-flag-downstream");',
    '    var leaveBtn = bubbleEl.querySelector(".btn-leave-as-is");',
    '    function clearMaterialityStatus(actionsDiv) {',
    '      var stale = actionsDiv.querySelectorAll(".materiality-error, .materiality-confirmed");',
    '      for(var i=0;i<stale.length;i++) stale[i].remove();',
    '    }',
    '    function doAction(action) {',
    '      fetch(materialityActionUrl(), {',
    '        method: "POST",',
    '        headers: {"Content-Type": "application/json"},',
    '        body: JSON.stringify({action: action, suggestionId: suggestionId})',
    '      }).then(function(r) {',
    '        if(!r.ok) throw new Error("Request failed: " + r.status);',
    '        return r.json();',
    '      }).then(function(data) {',
    '        if(flagBtn)  flagBtn.disabled  = true;',
    '        if(leaveBtn) leaveBtn.disabled = true;',
    '        var actionsDiv = bubbleEl.querySelector(".materiality-actions");',
    '        if(actionsDiv) {',
    '          clearMaterialityStatus(actionsDiv);',
    '          actionsDiv.insertAdjacentHTML("beforeend", \'<span class="materiality-confirmed">Recorded.</span>\');',
    '        }',
    '        // N1 fix: update THIS page\'s own step-nav strip in place -- the',
    '        // operator is looking at it right now (F1\'s rationale), so it',
    '        // must reflect the flag immediately, not just on next reload.',
    '        if(data && Array.isArray(data.flaggedStages)) {',
    '          data.flaggedStages.forEach(function(stageId) {',
    '            var li = document.querySelector(\'.sn-steps li[data-stage-id="\' + stageId + \'"]\');',
    '            if(li && li.className.indexOf("sn-step--flagged") === -1) {',
    '              li.className += " sn-step--flagged";',
    '              li.insertAdjacentHTML("beforeend", \'<span class="sn-flag-marker">\\u2691 May need review</span>\');',
    '            }',
    '          });',
    '        }',
    '      }).catch(function() {',
    '        var actionsDiv = bubbleEl.querySelector(".materiality-actions");',
    '        if(actionsDiv) {',
    '          clearMaterialityStatus(actionsDiv);',
    '          actionsDiv.insertAdjacentHTML("beforeend", \'<span class="materiality-error">Could not record — please try again.</span>\');',
    '        }',
    '      });',
    '    }',
    '    if(flagBtn)  flagBtn.addEventListener("click",  function(){ doAction("flag"); });',
    '    if(leaveBtn) leaveBtn.addEventListener("click", function(){ doAction("leave-as-is"); });',
    '  }',
    '  function attachCardHandlers(cardEl) {',
    '    var confirmBtn = cardEl.querySelector(".btn-confirm");',
    '    var flagBtn    = cardEl.querySelector(".btn-flag");',
    '    function doAction(action) {',
    '      var cardId = cardEl.getAttribute("data-card-id");',
    '      fetch(assumptionConfirmUrl(cardId), {',
    '        method: "POST",',
    '        headers: {"Content-Type": "application/json"},',
    '        body: JSON.stringify({action: action})',
    '      }).then(function(r) {',
    '        if(!r.ok) throw new Error("Request failed: " + r.status);',
    '        return r.json();',
    '      }).then(function(data) {',
    '        cardEl.setAttribute("data-state", data.state);',
    '        if(confirmBtn) {',
    '          confirmBtn.setAttribute("aria-label", data.state === "confirmed" ? "Confirmed" : "Confirm assumption");',
    '          confirmBtn.className = data.state === "confirmed" ? "btn-confirm btn-confirmed-state" : "btn-confirm";',
    '        }',
    '        if(flagBtn) {',
    '          flagBtn.setAttribute("aria-label", data.state === "flagged" ? "Flagged" : "Flag assumption");',
    '          flagBtn.className = data.state === "flagged" ? "btn-flag btn-flagged-state" : "btn-flag";',
    '        }',
    '        updateAssumptionBadges();',
    '        var existingErr = cardEl.querySelector(".card-error");',
    '        if(existingErr) existingErr.remove();',
    '      }).catch(function(err) {',
    '        var existingErr = cardEl.querySelector(".card-error");',
    '        if(existingErr) existingErr.remove();',
    '        var errDiv = document.createElement("div");',
    '        errDiv.className = "card-error";',
    '        errDiv.style.cssText = "font-size:12px;color:var(--error,red);margin-top:4px";',
    '        errDiv.textContent = "Could not update — please try again.";',
    '        cardEl.appendChild(errDiv);',
    '      });',
    '    }',
    '    if(confirmBtn) confirmBtn.addEventListener("click", function(){ doAction("confirm"); });',
    '    if(flagBtn)    flagBtn.addEventListener("click",    function(){ doAction("flag"); });',
    '  }',
    '  function updateAssumptionBadges() {',
    '    var cards = document.querySelectorAll("#assumption-cards .assumption-card");',
    '    var unconf = 0; var conf = 0;',
    '    for(var i=0;i<cards.length;i++) {',
    '      var st = cards[i].getAttribute("data-state");',
    '      if(st === "confirmed") conf++; else unconf++;',
    '    }',
    '    var bU = document.getElementById("ac-badge-unconf");',
    '    var bC = document.getElementById("ac-badge-conf");',
    '    if(bU) { bU.textContent = unconf + " unconfirmed"; bU.style.display = unconf > 0 ? "" : "none"; }',
    '    if(bC) { bC.textContent = conf + " confirmed";    bC.style.display = conf > 0 ? "" : "none"; }',
    '  }',
    '  function appendAssumptionCard(card) {',
    '    var container = document.getElementById("assumption-cards");',
    '    if(!container) return;',
    '    var placeholder = container.querySelector("p");',
    '    if(placeholder) placeholder.remove();',
    '    var cardEl = document.createElement("div");',
    '    cardEl.className = "assumption-card";',
    '    cardEl.setAttribute("data-card-id", card.cardId || "");',
    '    cardEl.setAttribute("data-state", "default");',
    '    var typeKey = (card.type || "").toLowerCase().replace(/[^a-z]/g,"");',
    '    var typeClass = ["desirability","viability","feasibility","ethical"].indexOf(typeKey) >= 0 ? typeKey : "ethical";',
    '    var riskKey   = (card.risk || "").toLowerCase().replace(/[^a-z]/g,"");',
    '    var riskClass = riskKey === "high" ? "high" : riskKey === "medium" ? "medium" : "low";',
    '    cardEl.innerHTML =',
    '      \'<div class="assumption-card-meta">\' +',
    '        \'<span class="ac-type-tag ac-type-\' + typeClass + \'">\' + escHtmlClient(card.type || "unknown") + \'</span>\' +',
    '        \'<span class="ac-risk-dot ac-risk-\' + riskClass + \'" title="Risk: \' + escHtmlClient(card.risk || "") + \'"></span>\' +',
    '      \'</div>\' +',
    '      \'<div class="assumption-card-text">\' + escHtmlClient(card.text || "") + \'</div>\' +',
    '      \'<div class="assumption-card-actions">\' +',
    '        \'<button class="btn-confirm" type="button" aria-label="Confirm assumption">Confirm</button> \' +',
    '        \'<button class="btn-flag"    type="button" aria-label="Flag assumption">Flag</button>\' +',
    '      \'</div>\';',
    '    attachCardHandlers(cardEl);',
    '    container.appendChild(cardEl);',
    '    updateAssumptionBadges();',
    '  }',
    '  // inc2.1 — condition item append',
    '  function appendConditionItem(item) {',
    '    var container = document.getElementById("condition-items");',
    '    if(!container) return;',
    '    var placeholder = container.querySelector("p");',
    '    if(placeholder) placeholder.remove();',
    '    var typeKey = (item.type || "").toLowerCase().replace(/[^a-z]/g,"");',
    '    var typeClass = ["constraint","dependency","outcome"].indexOf(typeKey) >= 0 ? typeKey : "constraint";',
    '    var cardEl = document.createElement("div");',
    '    cardEl.className = "condition-card";',
    '    cardEl.innerHTML =',
    '      \'<div class="condition-card-meta">\' +',
    '        \'<span class="ci-type-tag ci-type-\' + typeClass + \'">\' + escHtmlClient(item.type || "constraint") + \'</span>\' +',
    '        \'<span class="ci-source">\' + escHtmlClient(item.source || "model") + \'</span>\' +',
    '      \'</div>\' +',
    '      \'<div class="condition-card-text">\' + escHtmlClient(item.text || "") + \'</div>\';',
    '    container.appendChild(cardEl);',
    '  }',
    '  // inc4 — canvas block renderer + append (inside IIFE so escHtmlClient is in scope)',
    // csd-s2: ONE shared body-builder for the whole `diagram` content-block
    // family (data-model, system-architecture, program-design) -- ADR-026
    // forbids a parallel rendering path per diagram type, so all three call
    // this single helper rather than each duplicating the mermaid-wrap markup.
    // Mermaid syntax is placed as the .mermaid element's own text content --
    // this is mermaid's documented convention for what mermaid.run() looks
    // for and replaces with rendered SVG once the client bundle has loaded
    // (see appendCanvasBlock below). A collapsed <details> text alternative
    // keeps the raw source available to screen readers (NFR: accessibility /
    // MC-SEC-01's sibling accessibility requirement) even before/without JS.
    // A visible ".cv-diagram-type-label" (AC1) names the diagram type in
    // human-readable form ("Data Model" / "System Architecture" /
    // "Program Design") so the three types are distinguishable at a glance,
    // not just via the generic uppercase canvas-type-tag.
    // drh-s1: buildDiagramBodyHtml/markDiagramRenderError/renderCanvasBlock
    // now live in the single shared _CANVAS_RENDER_FN_LINES array (defined
    // near parseCanvasBlock, above) so the read-only stage-history script
    // (buildReadOnlyCanvasScript) can splice the exact same implementation
    // in without a parallel copy -- ADR-026 (checked by
    // check-csd-s2-canvas-diagram-rendering.js's "shared dispatch, no
    // parallel path" assertion) applies across files/callers, not just
    // across the three diagram types within one script.
    _CANVAS_RENDER_FN_LINES.join('\n'),
    '  function appendCanvasBlock(block) {',
    '    var container = document.getElementById("canvas-panel");',
    '    if (!container) return;',
    '    var p = container.querySelector("p.cv-empty"); if (p) p.remove();',
    '    var wrapper = document.createElement("div");',
    '    wrapper.innerHTML = renderCanvasBlock(block);',
    '    var appendedEl = wrapper.firstChild || wrapper;',
    '    container.appendChild(appendedEl);',
    // csd-s1/csd-s2 (MC-SEC-01): render mermaid diagram content client-side
    // only through mermaid's own securityLevel:"strict" configuration (set
    // once, below) -- never via raw innerHTML of unsanitised diagram text.
    // csd-s2 extends this guard to all three diagram types and runs
    // mermaid.run() per-node (rather than batched across every .mermaid node
    // in the block) so that one malformed diagram's render failure is caught
    // and shown as its own labelled error box (AC2) without ever blocking or
    // masking a sibling diagram's successful render.
    '    var isDiagramBlock = block && (block.type === "data-model" || block.type === "system-architecture" || block.type === "program-design" || block.type === "sequence");',
    '    if (isDiagramBlock && window.mermaid && typeof window.mermaid.run === "function" && appendedEl.querySelectorAll) {',
    '      var mermaidNodes = appendedEl.querySelectorAll(".mermaid");',
    '      Array.prototype.forEach.call(mermaidNodes, function(node) {',
    '        try {',
    '          var runResult = window.mermaid.run({ nodes: [node] });',
    '          if (runResult && typeof runResult.catch === "function") {',
    '            runResult.catch(function(err) { markDiagramRenderError(node, err); });',
    '          }',
    '        } catch (e) {',
    '          markDiagramRenderError(node, e);',
    '        }',
    '      });',
    '    }',
    '    var pip = document.querySelector(".cv-pip[data-lens=\\"" + (block._lens || "") + "\\"]");',
    '    if (pip) pip.classList.add("active");',
    '  }',
    // csd-s1 (MC-SEC-01, NFR-security): configure mermaid's security level
    // explicitly once per page, before any diagram content is ever rendered.
    // "strict" is mermaid\'s own documented safe default -- it escapes raw
    // HTML in diagram text/labels and disables click-triggered script
    // bindings, so diagram content (effectively agent/skill-authored text
    // rendered client-side) can never inject markup or scripts, matching
    // this repo\'s "no user-supplied content in innerHTML without
    // sanitisation" mandatory constraint. Guarded by window.mermaid so pages
    // that never load /vendor/mermaid.min.js (every skill except ideate) are
    // unaffected.
    '  if (window.mermaid && typeof window.mermaid.initialize === "function") {',
    '    window.mermaid.initialize({ startOnLoad: false, securityLevel: "strict" });',
    '  }',
    '  // Section collapse/expand (expose as globals for onclick attrs)',
    '  window.swToggleSection = function(contentId, btn) {',
    '    var el = document.getElementById(contentId);',
    '    if (!el) return;',
    '    var hidden = el.style.display === "none";',
    '    el.style.display = hidden ? "" : "none";',
    '    if (btn) btn.textContent = hidden ? "▾" : "▸";',
    '  };',
    // cdpl-s1: this file's own window.swExpandCanvas definition (previously
    // here) is REMOVED, not just left alongside the new one. It was a
    // second, independent fullscreen mechanism (hiding the Conditions/
    // Assumptions sibling panels rather than truly maximising the canvas)
    // that silently overrode chat-view.js's own inline <script> definition
    // of window.swExpandCanvas at runtime, because this script block loads
    // after chat-view.js's inline script on the page -- confirmed via a
    // real-browser repro: chat-view.js's version ran and returned
    // correctly, but this later assignment then clobbered
    // window.swExpandCanvas, so the real DOM never gained the .canvas-fs
    // class the click was supposed to produce. The DoR's own root-cause
    // note ("never defined anywhere in this file", referring only to
    // chat-view.js) was scoped correctly to that file but did not discover
    // this second, cross-file definition -- the architecture constraint
    // ("not a second separate implementation") applies here too, so this
    // duplicate is deleted rather than kept. chat-view.js's
    // swToggleCanvasFs()/swExpandCanvas() (the shared classList.toggle
    // mechanism) is now the single definition.
    '  // iwu.5 — nudge bar on lensComplete',
    '  function countUnconfirmedCards() {',
    '    var cards = document.querySelectorAll("#assumption-cards .assumption-card");',
    '    var count = 0;',
    '    for(var i=0;i<cards.length;i++) {',
    '      if(cards[i].getAttribute("data-state") !== "confirmed") count++;',
    '    }',
    '    return count;',
    '  }',
    '  function showNudgeBar(n) {',
    '    var bar = document.getElementById("nudge-bar");',
    '    if(!bar) {',
    '      bar = document.createElement("div");',
    '      bar.id = "nudge-bar";',
    '      bar.setAttribute("role", "alert");',
    '      bar.style.cssText = "padding:8px 16px;background:#FFFBEB;border-top:2px solid #F59E0B;font-size:13px;color:#92400E;display:flex;align-items:center;justify-content:space-between;flex-shrink:0";',
    '      var msg = document.createElement("span");',
    '      msg.id = "nudge-bar-msg";',
    '      var reviewBtn = document.createElement("button");',
    '      reviewBtn.type = "button";',
    '      reviewBtn.id = "nudge-bar-review";',
    '      reviewBtn.textContent = "Review now";',
    '      reviewBtn.style.cssText = "margin-left:12px;font-size:12px;padding:2px 9px;border-radius:4px;border:1px solid #F59E0B;background:transparent;color:#92400E;cursor:pointer;font-weight:500";',
    '      reviewBtn.addEventListener("click", function() {',
    '        var first = document.querySelector(\'#assumption-cards .assumption-card[data-state]:not([data-state="confirmed"])\');',
    '        if(first) {',
    '          first.scrollIntoView({behavior:"smooth",block:"nearest"});',
    '          var chatInput = form ? form.querySelector("textarea[name=answer]") : null;',
    '          if(document.activeElement !== chatInput) { first.focus(); }',
    '        }',
    '        dismissNudgeBar();',
    '      });',
    '      bar.appendChild(msg);',
    '      bar.appendChild(reviewBtn);',
    '      var container = document.getElementById("assumption-cards");',
    '      if(container) container.insertAdjacentElement("beforebegin", bar);',
    '    }',
    '    var msgEl = document.getElementById("nudge-bar-msg");',
    '    if(msgEl) msgEl.textContent = n + " assumption card(s) unreviewed.";',
    '    bar.style.display = "";',
    '  }',
    '  function dismissNudgeBar() {',
    '    var bar = document.getElementById("nudge-bar");',
    '    if(bar) bar.style.display = "none";',
    '  }',
    '  function handleLensComplete() {',
    '    var n = countUnconfirmedCards();',
    '    if(n > 0) { showNudgeBar(n); }',
    '    var lbl = document.getElementById("ac-draft-label");',
    '    if(lbl) { lbl.textContent = "lens complete"; lbl.style.background="#DCFCE7"; lbl.style.color="#166534"; lbl.style.borderColor="#6EE7B7"; }',
    '  }',
    '  function checkAutoDismissNudgeBar() {',
    '    var n = countUnconfirmedCards();',
    '    if(n === 0) { dismissNudgeBar(); }',
    '  }',
    '  document.addEventListener("click", function(e) {',
    '    if(e.target && e.target.classList && e.target.classList.contains("btn-confirm")) {',
    '      setTimeout(checkAutoDismissNudgeBar, 100);',
    '    }',
    '  });',
    '',
    '  form.addEventListener("submit", function(e){',
    '    e.preventDefault();',
    '    var ta = form.querySelector("textarea[name=answer]");',
    '    var answer = ta ? ta.value.trim() : "";',
    '    if(!answer) return;',
    '    appendBubble("user", lightMd(answer));',
    '    if(ta) ta.value = "";',
    '    sendTurn(answer);',
    '  });',
    '  // rapp-s1: "Wrap up ideation" quick action -- submits a canned',
    '  // ready-to-finish reply through the same sendTurn() path a typed',
    '  // reply uses, so the operator has an explicit, discoverable way to',
    '  // signal readiness instead of having to intuit it from the model\'s',
    '  // own conversational phrasing.',
    '  var wrapIdeationBtn = document.getElementById("sw-wrap-ideation-btn");',
    '  if(wrapIdeationBtn) {',
    '    wrapIdeationBtn.addEventListener("click", function(){',
    '      wrapIdeationBtn.style.display = "none";',
    '      var msg = "Yes, please write up the ideation artefact now.";',
    '      appendBubble("user", lightMd(msg));',
    '      sendTurn(msg);',
    '    });',
    '  }',
    '  // Initialize artefact panel from server-rendered session (non-ideate, done on page load)',
    '  if(!IS_IDEATE && typeof __SW_INITIAL_ARTEFACT__ !== "undefined" && __SW_INITIAL_ARTEFACT__) {',
    '    updateDraftPanel(__SW_INITIAL_ARTEFACT__);',
    '  }',
    '  // a4 (ideate canvas resume hydration fix): rehydrate the ideate canvas from',
    '  // restored session.canvasBlocks on page load/session-resume, since these',
    '  // .canvas-block elements are otherwise only ever created reactively via live',
    '  // SSE canvasBlock events and would render empty on a cold reload.',
    '  if(SUPPORTS_CANVAS && typeof __SW_INITIAL_CANVAS_BLOCKS__ !== "undefined" && __SW_INITIAL_CANVAS_BLOCKS__ && __SW_INITIAL_CANVAS_BLOCKS__.length) {',
    '    __SW_INITIAL_CANVAS_BLOCKS__.forEach(function(block) { appendCanvasBlock(block); });',
    '  }',
    '  // rapp-s1 (resume assumption/condition panels): same rehydration pattern',
    '  // as the canvas block above -- these cards are otherwise only ever',
    '  // created reactively via live SSE assumptionCard/conditionItem events.',
    '  if(IS_IDEATE && typeof __SW_INITIAL_ASSUMPTION_CARDS__ !== "undefined" && __SW_INITIAL_ASSUMPTION_CARDS__ && __SW_INITIAL_ASSUMPTION_CARDS__.length) {',
    '    __SW_INITIAL_ASSUMPTION_CARDS__.forEach(function(card) { appendAssumptionCard(card); });',
    '  }',
    '  if(IS_IDEATE && typeof __SW_INITIAL_CONDITION_ITEMS__ !== "undefined" && __SW_INITIAL_CONDITION_ITEMS__ && __SW_INITIAL_CONDITION_ITEMS__.length) {',
    '    __SW_INITIAL_CONDITION_ITEMS__.forEach(function(item) { appendConditionItem(item); });',
    '  }',
    '  // dic.5: Apply-changes dispatch ─────────────────────────────────────────',
    '  function applyChanges() {',
    '    var btn = document.getElementById("dm-apply-btn");',
    '    var total = _canvasState.pendingReorder.length + _canvasState.pendingAdds.length;',
    '    if (!btn || total === 0 || !CANVAS_EDIT_URL) return;',
    '    btn.disabled = true;',
    '    btn.textContent = "Applying…";',
    '    var _payload = { pendingReorder: _canvasState.pendingReorder.slice(), pendingAdds: _canvasState.pendingAdds.slice() };',
    '    fetch(CANVAS_EDIT_URL, {',
    '      method: "POST",',
    '      headers: { "Content-Type": "application/json" },',
    '      body: JSON.stringify(_payload)',
    '    }).then(function(resp) {',
    '      return resp.json().then(function(data) { return { status: resp.status, data: data }; });',
    '    }).then(function(result) {',
    '      var errEl = document.getElementById("dm-apply-err");',
    '      if (result.status === 409) {',
    '        if (!errEl) { errEl = document.createElement("div"); errEl.id = "dm-apply-err"; errEl.className = "dm-apply-error"; if (btn.parentNode) btn.parentNode.appendChild(errEl); }',
    '        errEl.textContent = result.data.error || "A model turn is in progress.";',
    '        btn.disabled = false; btn.textContent = "Apply changes (" + total + " pending)"; return;',
    '      }',
    '      if (!result.data.ok) {',
    '        if (!errEl) { errEl = document.createElement("div"); errEl.id = "dm-apply-err"; errEl.className = "dm-apply-error"; if (btn.parentNode) btn.parentNode.appendChild(errEl); }',
    '        errEl.textContent = result.data.error || "Apply failed.";',
    '        btn.disabled = false; btn.textContent = "Apply changes (" + total + " pending)"; return;',
    '      }',
    '      _canvasState.pendingReorder = []; _canvasState.pendingAdds = [];',
    '      if (errEl) errEl.textContent = "";',
    '      _updatePendingCount();',
    '      if (result.data.artefactContent) { updateDraftPanel(result.data.artefactContent); }',
    '      btn.disabled = false;',
    '    }).catch(function() {',
    '      var errEl = document.getElementById("dm-apply-err");',
    '      if (!errEl) { errEl = document.createElement("div"); errEl.id = "dm-apply-err"; errEl.className = "dm-apply-error"; if (btn.parentNode) btn.parentNode.appendChild(errEl); }',
    '      errEl.textContent = "Apply failed — please retry.";',
    '      btn.disabled = false; btn.textContent = "Apply changes (" + total + " pending)";',
    '    });',
    '  }',
    '  // Definition: delegate story-card clicks + initialise canvas interactivity',
    '  if (IS_DEFINITION) {',
    '    window.dmPhaseModel = (typeof __SW_PHASE_MODEL__ !== "undefined" && __SW_PHASE_MODEL__) ? __SW_PHASE_MODEL__ : [{ name: "Phase 1 (current)", isCurrent: true }];',
    '    var _dmAp = document.getElementById("artefact-panel");',
    '    if (_dmAp) {',
    '      _dmAp.addEventListener("click", function(e) {',
    // cac-s1: delegated, because every redraw replaces the Apply button.
    '        if (e.target && e.target.closest && e.target.closest("#dm-apply-btn")) { applyChanges(); return; }',
    '        var btn = e.target && e.target.closest ? e.target.closest(".dm-card") : null;',
    '        if (!btn) return;',
    '        var ei = parseInt(btn.getAttribute("data-ei") || "0", 10);',
    '        var si = parseInt(btn.getAttribute("data-si") || "0", 10);',
    '        if (window.dmOpenStory) window.dmOpenStory(ei, si);',
    '      });',
    '      initCanvasInteractivity();',
    '    }',
    '  }',
    '})();',
    '</script>'
  ].join('\n');

  // Journey stage navigator strip
  var navigatorHtml = '';
  if (session.journeyId) {
    var _navJourney = _journeyStore.getJourney(session.journeyId);
    if (_navJourney) {
      var _NAV_STAGES = [
        { id: 'ideate',              num: '1',   label: 'Idea',       optional: true,  subStep: false },
        { id: 'discovery',           num: '2',   label: 'Discovery',  optional: false, subStep: false },
        { id: 'clarify',             num: '◦',   label: 'Clarify',    optional: true,  subStep: true  },
        { id: 'estimate',            num: '◦',   label: 'Estimate',   optional: true,  subStep: true  },
        { id: 'benefit-metric',      num: '2b',  label: 'Benefits',   optional: false, subStep: false },
        { id: 'design',              num: '3',   label: 'Design',     optional: false, subStep: false },
        { id: 'definition',          num: '4',   label: 'Definition', optional: false, subStep: false },
        { id: 'review',              num: '5',   label: 'Review',     optional: false, subStep: false },
        { id: 'test-plan',           num: '6',   label: 'Test Plan',  optional: false, subStep: false },
        { id: 'definition-of-ready', num: '7',   label: 'Ready',      optional: false, subStep: false }
      ];
      var _doneSet = new Set((_navJourney.completedStages || []).map(function(s) { return s.skillName; }));
      var _flaggedSet = new Set(_navJourney.flaggedStages || []);
      var _costMap = {};
      (_navJourney.completedStages || []).forEach(function(s) { if (s.costUsd != null) { _costMap[s.skillName] = s.costUsd; } });
      var _activeSkill = _navJourney.activeSkill;
      var _featureDisplaySlug = escHtml(_navJourney.featureSlug || '');
      var _navJourneyId = escHtml(session.journeyId);
      var _stepsHtml = _NAV_STAGES.map(function(s) {
        // Sub-steps (clarify, estimate) use journey flags rather than completedStages
        var isDone, isActive;
        if (s.id === 'clarify') {
          isDone = !!_navJourney.clarifyDone;
          isActive = _navJourney.sideTripSessionId && _navJourney.activeSkill === 'discovery';
        } else if (s.id === 'estimate') {
          isDone = !!_navJourney.estimateDone;
          isActive = false;
        } else {
          isDone = _doneSet.has(s.id);
          isActive = s.id === _activeSkill;
        }
        // res-s4 (AC1): flag marker on the chat page's own step-nav strip --
        // a THIRD render site distinct from journey.js's two (final-review
        // finding F1). Sub-steps (clarify/estimate) are never members of
        // STAGE_SEQUENCE, so _flaggedSet never matches them; isFlagged is
        // still gated on !s.subStep for clarity, matching costLabel's guard.
        var isFlagged = !s.subStep && _flaggedSet.has(s.id);
        var cls = s.subStep
          ? 'sn-step--sub ' + (isDone ? 'sn-step--sub-done' : 'sn-step--sub-pending')
          : (isDone ? 'sn-step--done' : isActive ? 'sn-step--active' : 'sn-step--pending') + (isFlagged ? ' sn-step--flagged' : '');
        var icon = isDone ? '✓' : (isActive ? '▶' : '◦');
        var costLabel = (!s.subStep && isDone && _costMap[s.id] != null) ? ' · $' + _costMap[s.id].toFixed(3) : '';
        var flagMarker = isFlagged ? '<span class="sn-flag-marker">⚑ May need review</span>' : '';
        var inner = (s.subStep
          ? '<span class="sn-sub-label">' + escHtml(s.label) + '</span><span class="sn-icon" aria-hidden="true">' + icon + '</span>'
          : '<span class="sn-num">' + escHtml(s.num) + '</span><span class="sn-label">' + escHtml(s.label) + '</span><span class="sn-icon" aria-hidden="true">' + icon + '</span>' + flagMarker);
        // res-s4 (N1 fix): data-stage-id lets the materiality flag handler
        // update this <li> in place after a flag action, without a full page
        // reload -- the operator is on THIS page when they click the button
        // (F1's own rationale), so the marker must appear here immediately,
        // not just on the next fresh render.
        var stageIdAttr = ' data-stage-id="' + escHtml(s.id) + '"';
        if (!s.subStep && isDone) {
          var titleAttr = 'View ' + escHtml(s.label) + ' artefact' + (costLabel ? ' (' + costLabel.trim() + ')' : '');
          return '<li class="sn-step ' + cls + '"' + stageIdAttr + '><a href="/journey/' + _navJourneyId + '/stage/' + encodeURIComponent(s.id) + '" class="sn-step-link" title="' + titleAttr + '">' + inner + (costLabel ? '<span class="sn-cost">' + escHtml(costLabel) + '</span>' : '') + '</a></li>';
        }
        return '<li class="sn-step ' + cls + '"' + stageIdAttr + '>' + inner + '</li>';
      }).join('');
      navigatorHtml = [
        '<style>',
        '.sn-bar{display:flex;align-items:center;padding:0 16px;border-bottom:1px solid var(--line);background:var(--surface);overflow-x:auto;gap:0;flex-shrink:0}',
        '.sn-feature{font-size:11px;font-weight:600;color:var(--muted);padding:0 12px 0 4px;border-right:1px solid var(--line);white-space:nowrap;margin-right:4px}',
        '.sn-steps{display:flex;list-style:none;margin:0;padding:0;gap:0}',
        '.sn-step{display:flex;align-items:center;gap:5px;padding:0;font-size:12px;white-space:nowrap;border-right:1px solid var(--line);color:var(--muted)}',
        '.sn-step:last-child{border-right:none}',
        '.sn-step>span{padding:7px 11px}',
        '.sn-step-link{display:flex;align-items:center;gap:5px;padding:7px 11px;color:inherit;text-decoration:none;width:100%}',
        '.sn-step-link:hover{background:var(--line-2)}',
        '.sn-num{font-weight:700;font-size:10px;opacity:0.6}',
        '.sn-icon{font-size:9px}',
        '.sn-step--done{color:var(--ink);opacity:0.75}',
        '.sn-step--done .sn-icon{color:var(--success)}',
        '.sn-step--active{background:var(--accent-soft);color:var(--ink);font-weight:600}',
        '.sn-step--active .sn-icon{color:var(--accent)}',
        '.sn-step--pending{opacity:0.4}',
        '.sn-cost{font-size:9px;font-family:monospace;opacity:0.65;margin-left:1px}',
        '.sn-step--sub{border-right:none;padding:0 2px}',
        '.sn-step--sub-done{opacity:0.6}',
        '.sn-step--sub-pending{opacity:0.3}',
        '.sn-sub-label{font-size:10px;padding:7px 5px;color:var(--muted)}',
        '.sn-step--sub .sn-icon{font-size:8px;padding:7px 3px 7px 0;color:var(--muted)}',
        '.sn-ref-link{margin-left:auto;flex-shrink:0;font-size:11px;color:var(--muted);text-decoration:none;padding:0 12px;white-space:nowrap;border-left:1px solid var(--line)}',
        '.sn-ref-link:hover{color:var(--accent);background:var(--line)}',
        '</style>',
        '<nav class="sn-bar" aria-label="Journey stages">',
          '<span class="sn-feature">' + _featureDisplaySlug + '</span>',
          '<ul class="sn-steps">' + _stepsHtml + '</ul>' + require('../modules/work-status').statusLink(session.journeyId),
          '<a href="/journey/' + escHtml(session.journeyId) + '/reference" class="sn-ref-link" title="Reference docs for this feature">📁 Ref docs</a>',
        '</nav>'
      ].join('');
    }
  }

  var bodyContent = backLinkHtml + navigatorHtml + artefactInitScript + phaseModelInitScript + canvasBlocksInitScript + assumptionCardsInitScript + conditionItemsInitScript + mermaidAssetScript + _renderChatView({
    skillName:         skillName,
    skillLabel:        skillName,
    isIdeate:          isIdeate,
    done:              !!session.done,
    featureSlug:       session.featureSlug || '',
    sessionId:         sessionId,
    questionIndex:     priorQA.length + 1,
    totalQuestions:    Math.max(priorQA.length + (currentQuestion ? 1 : 0), 1),
    currentQuestion:   currentQuestion,
    priorQA:           priorQA,
    draftSections:     draftSections,
    pendingConfirmation: false,
    userInitial:       'M',
    modelLabel:        getModelForSkill(skillName),
    contextManifestHtml: buildContextManifestHtml(session.contextFiles || [])
  }) + script;

  // ougl.4 — journey-aware gate-confirm button (with sub-step affordances)
  if (session.done && session.journeyId) {
    var safeJourneyId = escHtml(session.journeyId);
    var journeyPanel;
    if (skillName === 'definition-of-ready') {
      // dsa-s4: text color was hardcoded #fff. In dark mode background:
      // var(--ink) resolves to a near-white color, so a fixed white
      // (#fff) text would be nearly invisible. color:var(--bg) mirrors
      // html-shell.js's own .sw-btn--primary rule (`background:var(--ink);
      // color:var(--bg)`, ~line 683) -- the same "dark bar" button pattern
      // used elsewhere in this app -- so this button now stays legible in
      // both themes instead of only in light mode.
      journeyPanel = '<div class="sw-journey-gate" style="padding:16px;margin-top:12px">' +
        '<a href="/journey/' + safeJourneyId + '/complete" ' +
        'style="display:inline-block;font-size:14px;font-weight:600;color:var(--bg);background:var(--ink);padding:8px 18px;border-radius:6px;text-decoration:none">' +
        'View journey complete &#x2192;</a></div>';
    } else {
      var nextStage = _journeyStore.getNextStage(skillName) || 'next stage';

      // lsbm-s1: sub-step affordances for stages that have side trips --
      // markup/behaviour now built by the shared buildJourneySubStepAffordance,
      // reusing the same _substepAff computed unconditionally earlier in this
      // function (see SUBSTEP_HTML/SUBSTEP_JS above) rather than calling it
      // again -- journeyId is guaranteed truthy here (this branch only runs
      // when session.journeyId is set), so the two calls would always
      // produce identical output. This is a mechanical extraction only --
      // subStepHtml and subStepJs below are byte-identical to what was
      // previously inlined.
      var subStepHtml = _substepAff.html;
      var subStepJs = _substepAff.js ? ('<script>' + _substepAff.js + '</script>') : '';

      journeyPanel = subStepHtml +
        '<div class="sw-journey-gate" style="padding:16px;margin-top:' + (subStepHtml ? '0' : '12px') + ';display:flex;align-items:center;gap:12px;position:sticky;bottom:0;background:var(--bg);border-top:1px solid var(--line);z-index:500">' +
        '<form method="POST" action="/api/journey/' + safeJourneyId + '/gate-confirm" style="margin:0">' +
        _csrf.csrfField(csrfToken) +
        '<button type="submit" class="sw-btn sw-btn--primary">Continue to ' + escHtml(nextStage) + ' &#x2192;</button>' +
        '</form>' +
        // ep2-s3 — Sign Off: records an approval decisions.md entry, then
        // chains into the existing gate-confirm form above to advance the
        // stage. See approval-modal.js and decisions.md (2026-09-18).
        '<button type="button" id="sign-off-btn" data-journey-id="' + safeJourneyId + '" data-csrf-token="' + escHtml(csrfToken) + '" class="sw-btn sw-btn--secondary">Sign Off</button>' +
        '<span style="font-size:12px;color:var(--muted)">Artefact saved — advance to next stage</span>' +
        '</div>' +
        '<div id="sign-off-modal" style="display:none;position:fixed;top:20%;left:50%;transform:translateX(-50%);background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:20px;z-index:1000;min-width:320px">' +
          '<h3>Approve ' + escHtml(skillName) + '</h3>' +
          '<label for="sign-off-reason">Reason for approval</label>' +
          '<input type="text" id="sign-off-reason" placeholder="Reason for approval..." style="width:100%;margin:8px 0" maxlength="500">' +
          '<div id="sign-off-error" style="color:var(--danger);font-size:13px;margin-bottom:8px"></div>' +
          '<button type="button" id="sign-off-approve-btn" class="sw-btn sw-btn--primary">Approve</button>' +
          '<button type="button" id="sign-off-cancel-btn" class="sw-btn">Cancel</button>' +
        '</div>' +
        '<script src="/public/approval-modal.js"></script>' + subStepJs;
    }
    bodyContent = bodyContent + journeyPanel;
  }

  return renderShell({
    title: 'Skill session — ' + escHtml(skillName), bodyContent: bodyContent, user: { login: '' }, active: 'skills',
    products: navContext.products, activeProductId: navContext.activeProductId, noProductJourneyCount: navContext.noProductJourneyCount
  });
}

/**
 * GET /skills/:name/sessions/:id/chat
 * Renders the single-page chat UI. Fires the initial model turn if turns is empty.
 * @param {object} req
 * @param {object} res
 */
async function handleGetChatHtml(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var skillName = (req.params && req.params.name) || '';
  var sessionId = (req.params && req.params.id) || '';
  var session = await _getSessionOrRestore(sessionId);

  if (!session) {
    var notFoundHtml = renderShell({ title: 'Not Found', bodyContent: '<p>Session not found.</p>', user: { login: '' } });
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(notFoundHtml);
    return;
  }
  // a4 (NFR-Security): ownership guard so a resumed session is only reachable
  // by the same authenticated user who created it (ADR-025 tenant/ownership
  // scoping). Mirrors the exact check already established on the POST turn
  // endpoint (handlePostTurnHtml, above) -- server-side session login only,
  // never trusting client-supplied ownerId. Previously this GET route (the
  // one a user's browser reloads/reopens to resume a session) had no
  // ownership check at all: any authenticated user could view any other
  // tenant's /ideate (or any skill's) session content just by knowing/
  // guessing the session ID in the URL. When no linked journey is found
  // (e.g. a session created outside the journey flow), this check is a
  // no-op, matching handlePostTurnHtml's existing permissive fallback.
  if (session.journeyId) {
    var _linkedJourneyForChat = _journeyStore.getJourney(session.journeyId);
    if (_linkedJourneyForChat && _linkedJourneyForChat.ownerId && _linkedJourneyForChat.ownerId !== (req.session && req.session.login)) {
      var forbiddenHtml = renderShell({ title: 'Not Found', bodyContent: '<p>Session not found.</p>', user: { login: req.session.login || '' } });
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(forbiddenHtml);
      return;
    }
  }
  // kcrs-s1 (AC4) -- when a kanban-card-originated resume passes a safe
  // ?from= board-return value through, render a "Back to board" link here.
  // Lazy require (matches journey.js's own existing pattern for requiring
  // skills.js) avoids a circular top-level dependency between these two
  // route modules.
  var _rawFrom = (req.query && req.query.from) || '';
  var _isSafeBoardBackLink = require('./journey')._isSafeBoardBackLink;
  var backUrl = _isSafeBoardBackLink(_rawFrom) ? _rawFrom : '';

  // npwe-s1 -- resolved via the session we already have in hand (session.journeyId).
  var _nav = await _getSkillsNavContext(req, sessionId);
  // jgcc-s1 -- the in-chat gate-confirm form (ougl.4) needs this to actually
  // pass csrfGuard; previously omitted entirely, causing an unconditional
  // 403 on every "Continue to next stage" click.
  var _csrfToken = await _csrf.generateCsrfToken(req);
  // Initial turn is fired client-side via SSE to avoid blocking page render on LLM call
  var html = _renderChatPage(skillName, sessionId, session, backUrl, _nav, _csrfToken);
  // Initialize PostHog on chat pages so $pageview fires and users are identified here too.
  // Without this, the entire active session is invisible to PostHog.
  var _phKey = process.env.POSTHOG_KEY || '';
  if (_phKey) {
    var _phLogin  = req.session.login  ? String(req.session.login).replace(/['"<>]/g, '')  : 'anonymous';
    var _phTenant = req.session.tenantId ? String(req.session.tenantId).replace(/['"<>]/g, '') : '';
    var _phJid    = session.journeyId   ? String(session.journeyId).replace(/['"<>]/g, '')   : '';
    var _phSkill  = String(skillName).replace(/['"<>]/g, '');
    var _phSnippet = '<script async src="https://us-assets.i.posthog.com/static/array.js"></script>' +
      '<script>' +
      '!function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){' +
      'function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]);t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}' +
      '(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,' +
      'p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",' +
      '(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);' +
      'var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},' +
      'u.people.toString=function(){return u.toString(1)+" (stub)"},o="capture identify alias people.set people.set_once set_config register register_once unregister opt_out_capturing has_opted_out_capturing opt_in_capturing reset isFeatureEnabled onFeatureFlags getFeatureFlag getFeatureFlagPayload reloadFeatureFlags group resetGroups setPersonProperties get_distinct_id getGroups get_session_id get_session_replay_url startSessionRecording stopSessionRecording".split(" "),' +
      'n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||(window.posthog=[]));' +
      'posthog.init("' + _phKey + '",{api_host:"https://us.i.posthog.com",person_profiles:"always"});' +
      'posthog.identify("' + _phLogin + '",{tenant_id:"' + _phTenant + '"});' +
      'posthog.capture("skill_session_view",{skill_name:"' + _phSkill + '",journey_id:"' + _phJid + '"});' +
      '</script>';
    html = html.replace('</body>', _phSnippet + '</body>');
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

/**
 * POST /api/skills/:name/sessions/:id/turn
 * Accepts a user answer, calls htmlSubmitTurn, returns JSON {done, response, artefactContent?}.
 * @param {object} req
 * @param {object} res
 */
async function handlePostTurnHtml(req, res) {
  if (!req.session || !req.session.accessToken) {
    _json(res, 401, { error: 'Not authenticated' });
    return;
  }
  var skillName = (req.params && req.params.name) || '';
  var sessionId = (req.params && req.params.id) || '';
  var session = await _getSessionOrRestore(sessionId);

  // tvl-s1: refuse a malformed, empty or oversized body, or the wrong skill in the URL, before the journey lock is taken,
  // credits are touched or the model is called. An unknown session keeps its existing 404.
  if (!session) {
    _json(res, 404, { error: 'Session not found' });
    return;
  }
  var _turnRead = await _readTurnBody(req);
  var _turnBad = _validateTurnRequest(skillName, session, _turnRead);
  if (_turnBad) {
    _logger.warn('turn rejected: ' + _turnBad.error);
    _json(res, _turnBad.status, { error: _turnBad.error });
    return;
  }
  req.body = _turnRead.body;  // the later _readBody(req) returns this instead of reading the consumed stream

  // wsm.2: journey ownership + concurrent turn protection
  var _linkedJourney = null;
  if (session && session.journeyId) {
    var _jStore = require('../modules/journey-store');
    _linkedJourney = _jStore.getJourney(session.journeyId);
    if (_linkedJourney) {
      // Ownership check — server-side session login only (T3, T8 — body.ownerId is ignored)
      if (_linkedJourney.ownerId && _linkedJourney.ownerId !== (req.session && req.session.login)) {
        _json(res, 403, { error: 'FORBIDDEN' });
        return;
      }
      // Concurrent turn guard (T6)
      if (_linkedJourney.turnInProgress) {
        _json(res, 409, { error: 'Turn already in progress' });
        return;
      }
      _linkedJourney.turnInProgress = true;
    }
  }

  var body = await _readBody(req);
  var answer = (body && typeof body.answer === 'string') ? body.answer : '';
  var _nonStreamStart = Date.now();
  var result;
  try {
    result = await htmlSubmitTurn(skillName, sessionId, answer, req.session.accessToken, req.session.tenantId);
  } finally {
    if (_linkedJourney) {
      _linkedJourney.turnInProgress = false;
      _linkedJourney.lastActivityAt = Date.now();
    }
  }
  if (!result) {
    _json(res, 404, { error: 'Session not found' });
    return;
  }
  // crd-s1: the credit was reserved before the turn; keep it only if the model answered
  if (req.creditReservation && result.response) req.creditReservation.used = true;
  // Track operator turns (skip __init__ auto-fire)
  var _answer = (typeof answer === 'string') ? answer : '';
  if (_answer !== '__init__' && session) {
    var _phTurn = require('../modules/posthog-server');
    _phTurn.capture(req.session.login || sessionId, 'skill_turn', {
      skillName:    skillName,
      journeyId:    session.journeyId || null,
      featureSlug:  (_linkedJourney && _linkedJourney.featureSlug) || null,
      turnIndex:    Math.floor(session.turns.length / 2),
      done:         !!(result && result.done),
      tenantId:     req.session.tenantId || null,
      $ai_trace_id: session.journeyId || sessionId
    });
    // pla-s2: emit $ai_generation for non-streaming Anthropic turns
    try {
      var _nsUsage = result && result.usage;
      var _phNs = require('../modules/posthog-server');
      var _nsProps = Object.assign({
        $ai_trace_id:                 session.journeyId || sessionId,
        $ai_span_id:                  require('crypto').randomUUID(),
        $ai_session_id:               (req.session.login || sessionId) + '-' + (session.journeyId || sessionId),
        $ai_model:                    (_nsUsage && _nsUsage.model) || 'claude-sonnet-4-6',
        $ai_provider:                 'anthropic',
        $ai_input_tokens:             (_nsUsage && _nsUsage.input_tokens)             || 0,
        $ai_output_tokens:            (_nsUsage && _nsUsage.output_tokens)            || 0,
        $ai_cache_read_input_tokens:  (_nsUsage && _nsUsage.cache_read_tokens)        || 0,
        $ai_cache_creation_input_tokens: (_nsUsage && _nsUsage.cache_creation_tokens) || 0,
        $ai_latency:                  (Date.now() - _nonStreamStart) / 1000,
        $ai_stream:                   false,
        $ai_total_cost_usd:           _computeCostUsd(_nsUsage || {}),
        role:                         req.session.role || 'user'
      }, _truncationCaptureProps(_nsUsage && _nsUsage.stop_reason));
      _phNs.capture(req.session.login || sessionId, '$ai_generation', _nsProps, { company: req.session.tenantId });
    } catch (_phNsErr) { /* fire-and-forget: PostHog failure must not break the turn */ }
  }
  _json(res, 200, result);
}

/**
 * POST /api/skills/:name/sessions/:id/turn-stream
 * Streaming variant: sends SSE chunks as the model generates text.
 * Each SSE event is `data: {"chunk":"..."}\n\n`.
 * Final event: `data: {"done":bool, "artefactContent":"..."}\n\n`.
 * iwu.3: also emits `data: {"assumptionCard":{...}}\n\n` for each ADR-018 marker found.
 */
async function handlePostTurnStreamHtml(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(401, { 'Content-Type': 'text/plain' });
    res.end('Not authenticated');
    return;
  }
  var sessionId = (req.params && req.params.id) || '';
  var correlationId = crypto.randomUUID();
  var turnId = crypto.randomUUID();
  var _turnLog = _pinoLogger.child({ correlationId: correlationId, sessionId: sessionId, turnId: turnId });
  var session = await _getSessionOrRestore(sessionId);
  if (!session) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Session not found');
    return;
  }
  // tvl-s1: same refusals as the non-streaming endpoint, answered as JSON before any SSE headers are sent.
  var _streamRead = await _readTurnBody(req);
  var _streamBad = _validateTurnRequest((req.params && req.params.name) || '', session, _streamRead);
  if (_streamBad) {
    _logger.warn('turn-stream rejected: ' + _streamBad.error);
    _json(res, _streamBad.status, { error: _streamBad.error });
    return;
  }
  var body = _streamRead.body;
  var rawAnswer = body.answer;

  res.writeHead(200, {
    'Content-Type':      'text/event-stream',
    'Cache-Control':     'no-cache',
    'Connection':        'keep-alive',
    // sch-s1: defensive anti-buffering hint for any intermediary (reverse
    // proxy, gateway) that honours it -- costs nothing if unneeded, protects
    // against unknown buffering layers in the chain.
    'X-Accel-Buffering': 'no'
  });
  _turnLog.info({ event: 'sse_open' }, 'SSE stream opened');

  // ssdo-s1: if the connection closes before this handler itself ever called
  // res.end() for this turn, log it -- otherwise a client/network-level
  // disconnect leaves zero server-side trace beyond the sse_open line above.
  // Guarded: many existing tests drive this handler against a minimal mock
  // res object with no .on() method -- a real http.ServerResponse always has one.
  if (typeof res.on === 'function') {
    res.on('close', function() {
      if (!res.writableEnded) {
        try { _turnLog.warn({ event: 'sse_client_disconnect' }, 'SSE connection closed before the response completed'); } catch (_) {}
      }
    });
  }

  // SSE keepalive — send a comment every 5s so browsers/proxies don't drop the connection
  // during long model responses where no chunks are emitted for extended periods.
  // sch-s1: shortened from 15s -- real production disconnects observed at
  // 5.1s-51.8s (no single fixed timeout fits), so sending real bytes more
  // often reduces the idle-looking window regardless of the exact cause.
  var _keepaliveInterval = setInterval(function() {
    try { res.write(':\n\n'); } catch (_) {}
  }, 5000);

  // srar-s1: idempotent reconnect guard. Fly's auto_stop_machines='suspend'
  // can freeze a genuinely in-flight request mid-turn and later resume it in
  // the same process, even after the client's own connection has already
  // died and the browser has retried. A duplicate request carrying the same
  // attemptId as an already-'complete' attempt is short-circuited here --
  // before the LLM is called, before credits are deducted, before the
  // turn/artefact pipeline runs -- so a client-side retry can never double
  // any of that. A duplicate against a still-'in-flight' attempt (within a
  // 60s staleness window) is told to wait rather than starting a second
  // concurrent LLM call for this session; older than that, the original
  // attempt almost certainly errored or crashed without reaching a success
  // marker, so the retry proceeds as a fresh attempt instead of locking up
  // forever. No attemptId in the request body (older/other callers) skips
  // this guard entirely.
  var _attemptId = (body && typeof body.attemptId === 'string' && body.attemptId) ? body.attemptId : null;
  if (_attemptId && session._lastAttempt && session._lastAttempt.attemptId === _attemptId && session._lastAttempt.status === 'complete') {
    res.write('data: ' + JSON.stringify({ done: true, resumed: true }) + '\n\n');
    clearInterval(_keepaliveInterval);
    res.end();
    return;
  }
  // tsdg-s1: broadened in-flight guard -- block ANY new turn request (not
  // just one sharing the identical attemptId) from starting a second
  // concurrent LLM call whenever this session already has a non-stale
  // in-flight attempt. The attemptId-match-only guard this replaces let a
  // genuinely different attemptId -- e.g. a manual resubmit after the
  // client's own single auto-retry (which reuses the SAME attemptId,
  // see srar-s1 above) already failed -- sail straight past it and start a
  // second, fully independent LLM call while the first was still running.
  // Confirmed live (2026-10-07, /review on an 18-artefact feature): two
  // independent ~100s generations ran concurrently for one logical turn,
  // both billed, the tenant's credit balance debited twice, and the second
  // generation's output silently overwrote the first's already-saved
  // artefact via artefact_auto_amended.
  if (session._lastAttempt && session._lastAttempt.status === 'in-flight' && (Date.now() - session._lastAttempt.startedAt) < 60000) {
    // tpux-s1: inFlight lets the client tell this apart from a genuine
    // error -- it quietly retries (reusing the same attemptId) instead of
    // showing a dead-end message, since the original attempt is almost
    // certainly still running and will complete successfully.
    res.write('data: ' + JSON.stringify({ error: 'This turn is still processing — please wait a moment and try again.', inFlight: true }) + '\n\n');
    clearInterval(_keepaliveInterval);
    res.end();
    return;
  }
  // stale in-flight (>=60s), or no in-flight entry at all -- fall through
  // and treat this request as a fresh attempt.
  if (_attemptId) {
    session._lastAttempt = { attemptId: _attemptId, status: 'in-flight', startedAt: Date.now() };
  }

  // sdrg-s1: __init__ arriving for a session that is ALREADY done (artefact
  // already produced) must be a true no-op -- not just "skip the model call
  // silently" but "return the session's real existing state and touch
  // nothing." Without this guard, a session seeded (or restored) with
  // done:true but an empty turns array -- a canned/mock fixture, or any
  // resume path that fails to restore turns while done/artefactContent
  // restore fine -- looks indistinguishable from a genuinely fresh session
  // to the checks below (session.turns.length === 0), so a client's
  // auto-fire-on-load (or a direct API call) would re-run the opening
  // prompt against an already-completed session and could re-trigger the
  // artefact-extraction logic that sets session.done/artefactContent again.
  // Found live: viewing (GET only) a done session's chat page silently
  // flipped its kanban card from "no artefacts yet" to "1 artefact."
  if (rawAnswer === '__init__' && session.done) {
    res.write('data: ' + JSON.stringify({ done: true, artefactContent: session.artefactContent }) + '\n\n');
    clearInterval(_keepaliveInterval);
    res.end();
    return;
  }

  // ssp.1: If __init__ arrives and the session has a pre-computed Step 1 summary,
  // stream it directly without a model call. This eliminates the thinking-overflow
  // failure mode on GHCP where extended thinking exhausts the token budget before
  // any text output is produced.
  if (rawAnswer === '__init__' && session.precomputedStep1 && session.turns.length === 0) {
    var _step1Text = session.precomputedStep1;
    res.write('data: ' + JSON.stringify({ chunk: _step1Text }) + '\n\n');
    session.turns.push({ role: 'assistant', content: _step1Text });
    clearInterval(_keepaliveInterval);
    // ssp.1 fix: emit done:false so the client auto-continues without showing the "Continue to next
    // stage" commit link. done:true here would fire showCommitLink() before the skill session is
    // complete, causing gate-confirm to return 400 "Session not complete yet".
    res.write('data: ' + JSON.stringify({ done: false }) + '\n\n');
    if (_attemptId) { session._lastAttempt = { attemptId: _attemptId, status: 'complete', startedAt: Date.now() }; }
    res.end();
    return;
  }

  // __init__ is a special sentinel from the client's auto-initial-turn.
  // Use the standard opening prompt and do NOT push a user turn to history
  // (so session state matches the old server-side initial-turn behaviour).
  var _isInitialTurn = rawAnswer === '__init__' && session.turns.length === 0;
  var _initPrompt = 'Begin the session. Greet the operator with one short welcoming sentence and ask your single opening question only. Do not list multiple questions.';
  if (_isInitialTurn && session.skillName === 'definition' && session.journeyId) {
    var _defJourney = _journeyStore.getJourney(session.journeyId);
    var _defAlreadyDone = _defJourney && (_defJourney.completedStages || []).some(function(s) { return s.skillName === 'definition'; });
    if (_defAlreadyDone) {
      _initPrompt = 'Begin the session. The definition artefact for this feature has already been completed — it is included in the system prompt above. Greet the operator, briefly confirm which feature was defined and how many stories exist, then ask what they would like to do: review the stories, revise a story, or proceed to the next pipeline stage. One question only.';
    } else {
      _initPrompt = 'Begin the session. The feature has already been selected by the operator — do not ask which feature to work on. Present what you found (Step 1 summary) and ask if ready to decompose into epics and stories. One question only.';
    }
  } else if (_isInitialTurn && session.skillName === 'review') {
    _initPrompt = 'Begin the session. Run SKILL.md Step 1 only: check which stories already have a completed review artefact on disk, then list the stories still pending review. Do NOT ask the operator which stories to review — proceed to review ALL pending stories automatically, starting with the first one. If all stories are already reviewed, say so and stop. Keep your response to the story status list and then begin reviewing the first pending story immediately.';
  } else if (_isInitialTurn && ['test-plan', 'definition-of-ready'].indexOf(session.skillName) !== -1) {
    _initPrompt = 'Begin the session. Run SKILL.md Step 1 only: check which stories already have completed artefacts on disk, then list the stories still pending. If all are done, say so and stop. Otherwise list pending stories and then ask ONLY the Step 3 test data strategy question. Do NOT write any test plans, verification scripts, or test content in this turn — wait for the answer to Step 3 first. Keep your response to the story list plus the single Step 3 question. Nothing more.';
  }
  var userContent = _isInitialTurn ? _initPrompt : sanitiseAnswer(rawAnswer);
  var historySnapshot = session.turns.slice();
  // Cap history on every turn — the system prompt holds all context, so older turns
  // just add tokens without improving response quality.
  var _maxHistoryTurns = parseInt(process.env.WUCE_MAX_HISTORY_TURNS || '12', 10);
  if (historySnapshot.length > _maxHistoryTurns) {
    historySnapshot = historySnapshot.slice(-_maxHistoryTurns);
  }
  if (!_isInitialTurn) {
    session.turns.push({ role: 'user', content: userContent });
  }

  var _chunkCount   = 0;
  var _reasoningCount = 0;
  // iwu.3: assumption marker buffer — accumulates text to detect cross-chunk markers
  var _assumptionBuf = '';
  var _ASSMP_START   = '---ASSUMPTION-JSON:';
  var _ASSMP_END     = '---';
  var _ASSMP_STRIP_RE = /---ASSUMPTION-JSON:[\s\S]*?---/g;
  // inc2.1: condition marker buffer
  var _conditionBuf  = '';
  var _COND_START    = '---CONDITION-JSON:';
  var _COND_END      = '---';
  var _COND_STRIP_RE = /---CONDITION-JSON:[\s\S]*?---/g;
  // inc4: canvas block buffer
  var _canvasBuf    = '';
  var _CANVAS_START = '---CANVAS-JSON:';
  var _CANVAS_END   = '---';
  // Display buffer — strips markers from chat bubble display, handles cross-chunk markers
  // by holding back text from the marker start until the closing --- arrives.
  var _displayBuf = '';
  var _DISPLAY_STRIP_RE   = /---(?:ASSUMPTION|CONDITION|CANVAS)-JSON:[\s\S]*?---/g;
  var _DISPLAY_PARTIAL_RE = /---(?:ASSUMPTION|CONDITION|CANVAS)-JSON:/;

  var fullText = '';
  var _sseRetried = false;
  for (;;) {
  try {
    var _artefactAccum  = '';
    var _inArtefactMode = session._artefactInProgress === true;
    var _DRAFT_START = '---ARTEFACT-START---';
    var _DRAFT_END   = '---ARTEFACT-END---';
    var _llmStart = Date.now();
    var _ttfbMs = null;
    var _turnUsage = null;

    // Build per-turn options: model routing, max_tokens, thinking control.
    // noThinking=true disables extended thinking for all Web UI skill turns.
    // EXP-045 (definition) + EXP-042 (discovery): thinking is net negative across all tested skills.
    // Re-enable per-skill via WUCE_ENABLE_THINKING=1 only when eval evidence supports it.
    var _turnOptions = { noThinking: true };
    if (_isInitialTurn) {
      // Content-heavy skills run Step 1 + session recovery + first story on the init turn,
      // so don't cap max_tokens — they need the full model budget.
      // All other skills produce a short greeting + one question: apply the cap.
      var _contentHeavyInitSkills = ['test-plan', 'review', 'definition-of-ready'];
      if (_contentHeavyInitSkills.indexOf(session.skillName) === -1) {
        _turnOptions.maxTokens = parseInt(process.env.WUCE_INIT_MAX_TOKENS || '1024', 10);
      }
    }
    // Per-skill model routing — backed by eval programme (workspace/experiments/EXPERIMENTS-SUMMARY.md)
    // EXP-021: Haiku 0/22 passes on /discovery S-series → Sonnet only for discovery
    // EXP-006/007R/004/016/037/038: Haiku FDR=1.00 / TCF=1.00 / GF=1.00 on all gate skills at 4× lower cost
    // EXP-045: thinking degrades /definition C2 propagation; EXP-042: thinking degrades /discovery
    // EXP-044: no Haiku/Sonnet gap on /ideate in current eval (eval gap noted in scorecard)
    // discovery + ideate require Sonnet; all other pipeline skills default to Haiku
    // noThinking=true is already set above for all turns.
    // psrc-s1: centralized in config/model-routing.js (per-skill override support,
    // eliminates the duplication that used to exist between this block and
    // getModelForSkill() above). WUCE_FAST_MODEL's blanket override is applied
    // inside the module too, gated by the same rawAnswer/_artefactInProgress
    // guard this block always had (mid-artefact continuation turns don't
    // switch model mid-generation).
    var _allowBlanketOverride = (rawAnswer !== 'continue' && session._artefactInProgress !== true);
    _turnOptions.model = _modelRouting.getModelForSkill(session.skillName, process.env, { allowBlanketOverride: _allowBlanketOverride });
    // s6.1: activate Decision 8 — thread tenantId/sessionId so the streaming path's
    // Anthropic prompt-cache scope comment is tenant-differentiated in production,
    // matching the non-streaming path (htmlSubmitTurn, above).
    _turnOptions.tenantId = (req.session && req.session.tenantId) || null;
    _turnOptions.sessionId = sessionId;
    // srmw-s1: wire {stage, scenarioName} into the executor options exactly as
    // htmlSubmitTurn's _turnMeta already does (see _turnMeta above), so
    // MOCK_LLM_GATEWAY=true genuinely takes effect for the real chat UI's
    // streaming turn endpoint — previously the ONLY endpoint the actual browser
    // chat UI calls never wired these fields, so every real turn fell through
    // to the real model regardless of the flag. Omitting these when the mock
    // gateway is disabled is a no-op — skillTurnExecutorStream() only routes to
    // the mock gateway when options.stage is truthy AND isMockGatewayEnabled().
    _turnOptions.stage = session.skillName;
    _turnOptions.scenarioName = session.mockScenarioName || 'success';

    var _llmResult = await _skillTurnExecutorStream(
      session.systemPrompt,
      historySnapshot,
      userContent,
      req.session.accessToken,
      function onChunk(chunk) {
        _chunkCount++;
        // Display buffer: accumulate, strip complete markers, hold back partial markers.
        // This handles markers that span multiple streaming chunks.
        _displayBuf += chunk;
        var _dispClean = _displayBuf.replace(_DISPLAY_STRIP_RE, '');
        // Find the earliest position to hold back from. Three cases:
        //   1. Complete prefix already in buffer (e.g. '---ASSUMPTION-JSON: {' open, no closing --- yet)
        //   2. '---' at tail of clean text, with suffix being a prefix of a marker body
        //      (e.g. buffer ends with '---ASSUMP' or just '---')
        //   3. Trailing '-' or '--' that could be the start of '---'
        var _partialIdx = (function _findPartialStart(s) {
          var full = s.search(_DISPLAY_PARTIAL_RE);
          if (full !== -1) return full;
          var lt = s.lastIndexOf('---');
          if (lt !== -1) {
            var after = s.slice(lt + 3);
            if ('ASSUMPTION-JSON:'.indexOf(after) === 0 || 'CONDITION-JSON:'.indexOf(after) === 0 || 'CANVAS-JSON:'.indexOf(after) === 0) {
              return lt;
            }
          }
          var dm = s.match(/-{1,2}$/);
          if (dm) { return dm.index; }
          return -1;
        }(_dispClean));
        var _safeDisplay;
        if (_partialIdx === -1) {
          _safeDisplay = _dispClean;
          _displayBuf  = '';
        } else {
          _safeDisplay = _dispClean.slice(0, _partialIdx);
          _displayBuf  = _dispClean.slice(_partialIdx);
        }
        if (_safeDisplay) {
          res.write('data: ' + JSON.stringify({ chunk: _safeDisplay }) + '\n\n');
        }

        // iwu.3: scan for assumption markers in the accumulated buffer
        _assumptionBuf += chunk;
        var _scanBuf = _assumptionBuf;
        var _cleanBuf = '';
        var _startIdx;
        while ((_startIdx = _scanBuf.indexOf(_ASSMP_START)) !== -1) {
          // Possible marker found — look for closing ---
          var _afterStart = _scanBuf.indexOf(_ASSMP_END, _startIdx + _ASSMP_START.length);
          if (_afterStart === -1) { break; } // incomplete marker — wait for more chunks
          // Extract full marker including both ---
          var _markerFull = _scanBuf.slice(_startIdx, _afterStart + _ASSMP_END.length);
          _cleanBuf += _scanBuf.slice(0, _startIdx);
          _scanBuf = _scanBuf.slice(_afterStart + _ASSMP_END.length);
          // Parse and emit if feature flag is enabled
          if (session.assumptionCardsEnabled !== false) {
            var _jsonStr = _markerFull.slice(_ASSMP_START.length).trim();
            if (_jsonStr.endsWith(_ASSMP_END)) {
              _jsonStr = _jsonStr.slice(0, -_ASSMP_END.length).trim();
            }
            try {
              var _payload = JSON.parse(_jsonStr);
              var _cardId  = _deriveCardId(sessionId, _markerFull);
              if (!session.assumptionCards) { session.assumptionCards = {}; }
              session.assumptionCards[_cardId] = Object.assign({}, _payload, { cardId: _cardId, state: 'default' });
              res.write('data: ' + JSON.stringify({
                assumptionCard: {
                  id:       _payload.id       || '',
                  text:     _payload.text     || '',
                  type:     _payload.type     || '',
                  risk:     _payload.risk     || '',
                  knowness: _payload.knowness || '',
                  cardId:   _cardId
                }
              }) + '\n\n');
            } catch (_parseErr) {
              // Malformed JSON inside marker — strip silently, no SSE event
            }
          }
        }
        _assumptionBuf = _cleanBuf + _scanBuf;

        // inc2.1: scan for condition markers — same buffer pattern as assumption markers
        _conditionBuf += chunk;
        var _cScanBuf = _conditionBuf;
        var _cCleanBuf = '';
        var _cStartIdx;
        while ((_cStartIdx = _cScanBuf.indexOf(_COND_START)) !== -1) {
          var _cAfterEnd = _cScanBuf.indexOf(_COND_END, _cStartIdx + _COND_START.length);
          if (_cAfterEnd === -1) { break; }
          var _cMarkerFull = _cScanBuf.slice(_cStartIdx, _cAfterEnd + _COND_END.length);
          _cCleanBuf += _cScanBuf.slice(0, _cStartIdx);
          _cScanBuf = _cScanBuf.slice(_cAfterEnd + _COND_END.length);
          var _cParsed = parseConditionMarker(_cMarkerFull);
          if (_cParsed) {
            if (!session.conditionItems) { session.conditionItems = {}; }
            session.conditionItems[_cParsed.id] = _cParsed;
            res.write('data: ' + JSON.stringify({ conditionItem: {
              id:     _cParsed.id     || '',
              text:   _cParsed.text   || '',
              type:   _cParsed.type   || '',
              source: _cParsed.source || 'model'
            } }) + '\n\n');
          }
        }
        _conditionBuf = _cCleanBuf + _cScanBuf;

        // inc4: scan for canvas block markers
        _canvasBuf += chunk;
        var _cvScanBuf  = _canvasBuf;
        var _cvCleanBuf = '';
        var _cvStartIdx;
        while ((_cvStartIdx = _cvScanBuf.indexOf(_CANVAS_START)) !== -1) {
          var _cvAfterEnd   = _cvScanBuf.indexOf(_CANVAS_END, _cvStartIdx + _CANVAS_START.length);
          if (_cvAfterEnd === -1) { break; }
          var _cvMarkerFull = _cvScanBuf.slice(_cvStartIdx, _cvAfterEnd + _CANVAS_END.length);
          _cvCleanBuf += _cvScanBuf.slice(0, _cvStartIdx);
          _cvScanBuf   = _cvScanBuf.slice(_cvAfterEnd + _CANVAS_END.length);
          var _cvDiag = parseCanvasBlockDiagnostic(_cvMarkerFull);
          if (_cvDiag.ok) {
            if (session._canvasFailureState) {
              var _cvOkIdentity = (session.skillName || '') + '::' + (_cvDiag.block.title || '');
              delete session._canvasFailureState[_cvOkIdentity];
            }
            if (!session.canvasBlocks) { session.canvasBlocks = []; }
            session.canvasBlocks.push(_cvDiag.block);
            res.write('data: ' + JSON.stringify({ canvasBlock: {
              type:    _cvDiag.block.type    || '',
              title:   _cvDiag.block.title   || '',
              content: _cvDiag.block.content || {}
            } }) + '\n\n');
          } else {
            // S1 (AC1, AC2): a malformed marker no longer vanishes silently --
            // a structured diagnostic (reason + detail) is emitted via SSE and
            // logged, instead of the loop simply continuing with no signal.
            // S1 (AC3, AC4): track one bounded retry per diagram identity.
            // Keyed on skillName+title since a malformed marker's own `type`
            // may legitimately differ between the failed attempt and its
            // correction (e.g. a typo'd type value) -- title is the stable
            // identity the operator/model both understand as "the same diagram".
            if (!session._canvasFailureState) { session._canvasFailureState = {}; }
            var _cvIdentityMatch = _cvMarkerFull.match(/"title"\s*:\s*"([^"]*)"/);
            var _cvIdentity = (session.skillName || '') + '::' + (_cvIdentityMatch ? _cvIdentityMatch[1] : '');
            var _cvAlreadyFailed = !!session._canvasFailureState[_cvIdentity];
            session._canvasFailureState[_cvIdentity] = true;

            try {
              _logger.info('canvas_marker_diagnostic', { reason: _cvDiag.reason, detail: _cvDiag.detail, terminal: _cvAlreadyFailed });
            } catch (_diagLogErr) { /* logging must never break the stream */ }
            res.write('data: ' + JSON.stringify({ canvasDiagnostic: {
              reason: _cvDiag.reason,
              detail: _escSseDiagnosticText(_cvDiag.detail),
              terminal: _cvAlreadyFailed
            } }) + '\n\n');
          }
        }
        _canvasBuf = _cvCleanBuf + _cvScanBuf;

        _artefactAccum += chunk;
        if (!_inArtefactMode) {
          var startIdx = _artefactAccum.indexOf(_DRAFT_START);
          if (startIdx !== -1) {
            _inArtefactMode = true;
            var afterStart = _artefactAccum.slice(startIdx + _DRAFT_START.length).replace(/^\r?\n/, '');
            var endIdx = afterStart.indexOf(_DRAFT_END);
            var draftText = endIdx !== -1 ? afterStart.slice(0, endIdx) : afterStart;
            var cleanDraftText = draftText.replace(_COND_STRIP_RE, '');
            if (cleanDraftText) {
              res.write('data: ' + JSON.stringify({ draftChunk: cleanDraftText }) + '\n\n');
            }
            if (endIdx === -1) {
              // Artefact opened but not closed — persist state for continuation turns
              session._artefactInProgress = true;
              session._artefactBuffer = afterStart;
            }
          }
        } else {
          var endIdx2 = chunk.indexOf(_DRAFT_END);
          var draftChunk2 = endIdx2 !== -1 ? chunk.slice(0, endIdx2) : chunk;
          // Only emit draftChunk while artefact is still open
          if (_inArtefactMode) {
            var cleanDraftChunk2 = draftChunk2.replace(_COND_STRIP_RE, '');
            if (cleanDraftChunk2) {
              res.write('data: ' + JSON.stringify({ draftChunk: cleanDraftChunk2 }) + '\n\n');
            }
          }
          // Accumulate cross-turn artefact content
          if (session._artefactInProgress) {
            session._artefactBuffer = (session._artefactBuffer || '') + draftChunk2;
            if (endIdx2 !== -1) {
              session._artefactInProgress = false;
              _inArtefactMode = false;
            }
          }
        }
      },
      function onThinkingChunk(chunk) {
        _reasoningCount++;
        res.write('data: ' + JSON.stringify({ reasoningChunk: chunk }) + '\n\n');
      },
      function onFirstChunk(ms) { _ttfbMs = ms; },
      _turnOptions
    );
    fullText    = typeof _llmResult === 'string' ? _llmResult : (_llmResult && _llmResult.text ? _llmResult.text : '');
    _turnUsage  = (typeof _llmResult === 'object' && _llmResult && _llmResult.usage) ? _llmResult.usage : null;
  // Flush any remaining display buffer content (e.g. text after last marker was held back)
  if (_displayBuf) {
    var _finalDisplay = _displayBuf.replace(_DISPLAY_STRIP_RE, '');
    if (_finalDisplay && !_DISPLAY_PARTIAL_RE.test(_finalDisplay)) {
      res.write('data: ' + JSON.stringify({ chunk: _finalDisplay }) + '\n\n');
    }
    _displayBuf = '';
  }
  var _llmDuration = Date.now() - _llmStart;
  var _markerCounts = {
    assumption: (fullText.match(/---ASSUMPTION-JSON:/g) || []).length,
    condition:  (fullText.match(/---CONDITION-JSON:/g)  || []).length,
    canvas:     (fullText.match(/---CANVAS-JSON:/g)     || []).length
  };
  var _tu = _turnUsage || {};

  // Accumulate token usage on the session so gate-confirm can compute stage-level cost.
  if (_turnUsage && _turnUsage.model) {
    if (!session.usage) {
      session.usage = { model: _turnUsage.model, input_tokens: 0, output_tokens: 0, cache_read_tokens: 0, cache_creation_tokens: 0 };
    }
    session.usage.input_tokens          += _turnUsage.input_tokens           || 0;
    session.usage.output_tokens         += _turnUsage.output_tokens          || 0;
    session.usage.cache_read_tokens     += _turnUsage.cache_read_tokens      || 0;
    session.usage.cache_creation_tokens += _turnUsage.cache_creation_tokens  || 0;
  }

  var _turnType = _isInitialTurn ? 'init' : (rawAnswer === 'continue' ? 'continue' : 'operator');
  _turnLog.info({
    event:                'llm_complete',
    llm_duration_ms:      _llmDuration,
    ttfb_ms:              _ttfbMs,
    reasoning_chunks:     _reasoningCount,
    markers:              _markerCounts,
    turn_type:            _turnType,
    model:                _tu.model || null,
    no_thinking:          (_turnOptions.noThinking === true),
    max_tokens_requested: _turnOptions.maxTokens || null,
    input_tokens:         _tu.input_tokens  || null,
    output_tokens:        _tu.output_tokens || null,
    cache_read_tokens:    _tu.cache_read_tokens    || null,
    cache_creation_tokens: _tu.cache_creation_tokens || null,
    stop_reason:          _tu.stop_reason || null
  }, 'LLM call complete');
  if (_sseRetried) {
    _turnLog.info({ event: 'sse_retry_succeeded' }, 'Retry succeeded');
  }
  break;
  } catch (err) {
    if (!_sseRetried && _ttfbMs === null) {
      _sseRetried = true;
      _turnLog.warn({ event: 'sse_retry_attempt', error_message: (err && err.message) ? err.message : 'unknown' }, 'Retrying LLM call after pre-first-chunk failure');
      continue;
    }
    clearInterval(_keepaliveInterval);
    if (_sseRetried) {
      _turnLog.info({ event: 'sse_retry_exhausted' }, 'Retry also failed');
    }
    _turnLog.error({ event: 'sse_error', error_message: (err && err.message) ? err.message : 'unknown' }, 'SSE stream error');
    var _danglingIdx = session.turns.length - 1;
    if (_danglingIdx >= 0 && session.turns[_danglingIdx].role === 'user') { session.turns.pop(); }
    res.write('data: ' + JSON.stringify({ error: 'Model error — please try again.' }) + '\n\n');
    res.end();
    return;
  }
  }
  clearInterval(_keepaliveInterval);
  _turnLog.info({ event: 'sse_close', chunk_count: _chunkCount }, 'SSE stream closed');

  // Guard: if the LLM returned no content at all, surface it as a retriable error.
  // Don't push an empty assistant turn — it corrupts history and makes future turns worse.
  if (!fullText && _chunkCount === 0) {
    _turnLog.warn({ event: 'empty_llm_response', llm_duration_ms: _llmDuration }, 'LLM returned empty response — not storing turn');
    session.turns.pop(); // remove the user turn we already pushed
    res.write('data: ' + JSON.stringify({ error: 'No response received — please try again.' }) + '\n\n');
    res.end();
    return;
  }

  // crd-s1: the credit was reserved before the stream opened; a response was produced, so keep it. Runs whether or
  // not the browser is still connected.
  if (req.creditReservation) req.creditReservation.used = true;

  var artefactMatch = fullText.match(/---ARTEFACT-START---\s*([\s\S]+?)\s*---ARTEFACT-END---/);
  var slugMatch     = fullText.match(/---SLUG---\s*\n?([\w-]+)/);
  // Persist slug across turns — store when found, retrieve on the final artefact turn
  if (slugMatch && session._artefactInProgress) {
    session._slugBuffer = slugMatch[1].trim();
  }
  if (!slugMatch && session._slugBuffer) {
    slugMatch = [null, session._slugBuffer];
  }
  var done = !!artefactMatch;
  var _artefactText = artefactMatch ? artefactMatch[1].trim() : null;
  // Multi-turn artefact: buffer was accumulated across turns, ARTEFACT-END found this turn
  if (!done && session._artefactBuffer !== undefined && session._artefactInProgress === false) {
    done = true;
    _artefactText = session._artefactBuffer.trim();
    session._artefactBuffer = undefined;
    session._slugBuffer = undefined;
  }

  if (done && _artefactText) {
    session.artefactContent = _artefactText;
    var skillName = (req.params && req.params.name) || '';
    // alrf-s8: a journey-linked session already has a real, meaningful
    // featureSlug assigned at journey-creation time (linkSessionToJourney,
    // above) -- that must always win over whatever slug the model's own
    // ---SLUG--- marker announces. Previously the marker always won, which
    // was invisible with a real model (which has no reason to invent a
    // different slug than the one it's told) but became a real, active bug
    // under MOCK_LLM_GATEWAY=true: every fixture hardcodes the same
    // ---SLUG---, so every real feature's artefacts collapsed onto the
    // fixture's slug instead of the feature's own. The marker remains
    // authoritative only for sessions with no journey (standalone /skills
    // or CLI usage), where session.featureSlug is never set and the model
    // deciding the slug is the intended, only mechanism.
    var slug = session.featureSlug || (slugMatch ? slugMatch[1].trim() : new Date().toISOString().slice(0, 10) + '-' + skillName);
    session.artefactPath = computeArtefactSavePath(slug, (session.skillName || skillName), resolveArtefactStoryId(session.artefactContent, session.currentStoryId, session.journeyId));
    session.done = true;

    // Auto-save artefact to disk
    var _autoRepoRoot = _artefactSaveRoot();
    var _resolvedRepoRoot = path.resolve(_autoRepoRoot);
    var _autoAbsPath = path.resolve(path.join(_autoRepoRoot, session.artefactPath));

    // res-s2: path traversal guard (CLAUDE.md mandatory rule) — session.artefactPath
    // is derived from session-stored featureSlug/skillName, which counts as a
    // "session-stored slug" under that rule. This is a streaming SSE response,
    // not a request/response endpoint, so the SSE-appropriate equivalent of an
    // HTTP 400 rejection is an error event + ending the stream (headers/status
    // are already committed by this point in an SSE response).
    if (!_autoAbsPath.startsWith(_resolvedRepoRoot + path.sep)) {
      // Security: never log the raw artefactPath value in production (CLAUDE.md path-traversal guard rule).
      console.warn(JSON.stringify({ event: 'artefact_path_traversal_rejected', sessionId: sessionId }));
      res.write('data: ' + JSON.stringify({ error: 'Could not save your revision — invalid artefact path.' }) + '\n\n');
      res.end();
      return;
    }

    var _isAmendment = fs.existsSync(_autoAbsPath);
    // res-s2 (AC5): capture the pre-revision content into memory BEFORE the
    // write executes — this is the only point at which "before" content is
    // still readable from disk. Handed forward to the materiality-check hook
    // in Task 2 (this task only captures it; Task 2 consumes it).
    var _preRevisionContent = null;
    if (_isAmendment) {
      try { _preRevisionContent = fs.readFileSync(_autoAbsPath, 'utf8'); } catch (_) {}
    }
    try {
      fs.mkdirSync(path.dirname(_autoAbsPath), { recursive: true });
      fs.writeFileSync(_autoAbsPath, session.artefactContent, 'utf8');
      console.info(JSON.stringify({ event: _isAmendment ? 'artefact_auto_amended' : 'artefact_auto_saved', sessionId: sessionId, artefactPath: session.artefactPath, journeyId: session.journeyId || null, timestamp: new Date().toISOString() }));
    } catch (_autoErr) {
      // res-s2 (AC4): surface the failure to the operator instead of only
      // logging it — the pre-fix behaviour silently swallowed this.
      console.warn(JSON.stringify({ event: 'artefact_disk_save_failed', sessionId: sessionId, error: _autoErr.message }));
      res.write('data: ' + JSON.stringify({ error: 'Could not save your revision — please try again.' }) + '\n\n');
      res.end();
      return;
    }
    // Git commit (best-effort — git is not installed in Fly.io containers; failure is not an
    // error). Routed through the D37 adapter (stis-s1) so tests can stub it — see
    // setSkillTurnGitCommitAdapter above.
    try {
      var _commitMsg = _isAmendment
        ? 'feat: ' + (session.skillName || skillName) + ' artefact (amended)'
        : 'feat: ' + (session.skillName || skillName) + ' artefact';
      _skillTurnGitCommit(session.artefactPath, _commitMsg, _autoRepoRoot);
    } catch (_gitErr) { /* git unavailable in production — disk write above is the durable record */ }
    // sdg.6: post-completion metrics hook, /ideate and /discovery only. Disk
    // write above precedes this (ougl disk canonicity) -- read the artefact
    // back from disk rather than trusting session.artefactContent directly.
    if ((session.skillName === 'ideate' || session.skillName === 'discovery') && session.journeyId) {
      try {
        var _strategyMetricsAuto = require('../modules/strategy-metrics');
        var _diskArtefactContentAuto = fs.readFileSync(_autoAbsPath, 'utf8');
        var _autoJourney = _journeyStore.getJourney(session.journeyId);
        var _autoRefFiles = (_autoJourney && _autoJourney.referenceFiles) || [];
        var _autoCalloutResult = _strategyMetricsAuto.detectCalloutMarkers(_diskArtefactContentAuto);
        _strategyMetricsAuto.recordMetrics(path.join(_autoRepoRoot, 'workspace'), {
          featureSlug:        (_autoJourney && _autoJourney.featureSlug) || slug,
          stage:              session.skillName,
          hasReferenceFiles:  _autoRefFiles.length > 0,
          referenceFileCount: _autoRefFiles.length,
          referenceFileNames: _autoRefFiles.map(function(rf) { return path.basename(rf.path); }),
          calloutCount:       _autoCalloutResult.count,
          totalSections:      _strategyMetricsAuto.countSections(_diskArtefactContentAuto)
        });
      } catch (_autoMetricsErr) {
        console.error('[strategy-metrics] recordMetrics failed:', _autoMetricsErr.message);
      }
    }
    // Mark stage complete in journey so resume can load it as a prior artefact
    if (session.journeyId && !session._stageDone) {
      // res-s2 (AC1/AC3): a reopened session revising an already-completed
      // stage must NOT push a second completedStages entry — completeStage()
      // unconditionally pushes, which would violate "no entry added" for a
      // revision. Only the stage's first-ever completion calls completeStage();
      // an existing entry means this is a revision, handled via the
      // materiality-check hook instead (AC5). Computed here, before
      // session._stageDone is set below, so the dcuf-s1 block immediately
      // following can also use it to scope itself to first-completion only.
      var _revisionJourney = _journeyStore.getJourney(session.journeyId);
      // wsap-s3: match on (skillName, artefactPath), not skillName alone.
      // completedStages entries carry no storyId field, but session.artefactPath
      // is already story-scoped (wsap-s2, computeArtefactSavePath) for
      // story-scoped skills (test-plan, definition-of-ready) -- matching by
      // skillName alone meant story 2's first-ever completion of "test-plan"
      // found story 1's PRE-EXISTING "test-plan" completedStages entry and
      // was incorrectly treated as a revision, silently skipping the GitHub
      // commit below for every story after the first in a feature. Found via
      // live end-to-end verification driving a real 2-story feature through
      // the full outer loop in production.
      var _existingStageEntry = _revisionJourney && (_revisionJourney.completedStages || []).find(function(cs) { return cs.skillName === session.skillName && cs.artefactPath === session.artefactPath; });

      // dcuf-s1: das-s1's GitHub-commit dual-write (ownerRepoForFeature +
      // commitArtefact), moved here from journey.js's handlePostGateConfirm,
      // where it was unreachable in practice -- gate-confirm's own
      // `if (!session._stageDone)` guard always saw _stageDone already true,
      // because THIS block sets it a few lines below for every real,
      // live-chat-driven stage completion. This is the actual point a stage
      // first completes in real usage; the commit must happen here.
      // Scoped to first-completion only, matching das-s1's own AC4
      // (repo-less/unresolved proceeds unchanged) and its explicit
      // out-of-scope exclusion of revisions/edits.
      if (!_existingStageEntry) {
        var _dasOwnerRepo = null;
        try {
          _dasOwnerRepo = await require('../adapters/export-data-source').ownerRepoForFeature(session.featureSlug || slug, req.session.accessToken);
        } catch (_dasResolveErr) {
          _dasOwnerRepo = null; // das-s1 AC4: no connected repo / unresolved -- proceed unchanged
        }
        if (_dasOwnerRepo) {
          try {
            var _dasDiskContent = fs.readFileSync(_autoAbsPath, 'utf8'); // ADR-023 disk canonicity
            await require('../adapters/artefact-commit-writer').commitArtefact(
              session.artefactPath, _dasDiskContent, req.session.accessToken, _dasOwnerRepo.owner, _dasOwnerRepo.repo
            );
          } catch (_dasCommitErr) {
            // das-s1 AC2: the stage is NOT marked complete -- session._stageDone
            // stays unset so a retry re-attempts the commit -- and the operator
            // sees a clear, actionable error rather than a silently "completed"
            // stage with no durable backing.
            res.write('data: ' + JSON.stringify({ error: 'Could not commit this stage\'s artefact to the connected repository — please try again.' }) + '\n\n');
            clearInterval(_keepaliveInterval);
            res.end();
            return;
          }
        }

        // defs-s1/revs-s1: additionally split this stage's consolidated
        // artefact into individual files matching the CLI's own convention
        // (artefacts/[feature]/epics|stories/[slug].md for definition,
        // artefacts/[feature]/review/[slug]-review-[N].md for review) -- so
        // a feature defined/reviewed through the web UI produces the same
        // on-disk shape a CLI-driven session already does, surfaceable
        // identically from either channel. Purely additive: the flat file
        // above remains the canonical source for stage-completion/Postgres/
        // story-map-panel purposes, unchanged. Best-effort -- a parse or
        // write/commit failure here is logged and does not block the stage
        // from completing, since the flat file already provides a durable,
        // complete record.
        try {
          var _splitRepoRootResolved = path.resolve(_autoRepoRoot);
          if (session.skillName === 'definition') {
            var _defSplit = require('../utils/definition-artefact-splitter').splitDefinitionArtefact(session.artefactContent, slug);
            var _defFiles = _defSplit.epics.map(function(e) { return { path: 'artefacts/' + slug + '/epics/' + e.slug + '.md', content: e.content }; })
              .concat(_defSplit.stories.map(function(s) { return { path: 'artefacts/' + slug + '/stories/' + s.slug + '.md', content: s.content }; }));
            for (var _di = 0; _di < _defFiles.length; _di++) {
              var _df = _defFiles[_di];
              var _dfAbsPath = path.resolve(path.join(_autoRepoRoot, _df.path));
              if (!_dfAbsPath.startsWith(_splitRepoRootResolved + path.sep)) continue; // res-s2 path traversal guard
              fs.mkdirSync(path.dirname(_dfAbsPath), { recursive: true });
              fs.writeFileSync(_dfAbsPath, _df.content, 'utf8');
              if (_dasOwnerRepo) {
                try {
                  await require('../adapters/artefact-commit-writer').commitArtefact(_df.path, _df.content, req.session.accessToken, _dasOwnerRepo.owner, _dasOwnerRepo.repo);
                } catch (_splitCommitErr) {
                  console.warn(JSON.stringify({ event: 'split_artefact_commit_failed', path: _df.path, error: _splitCommitErr.message }));
                }
              }
            }
          } else if (session.skillName === 'review') {
            var _reviewSplitter = require('../utils/review-artefact-splitter');
            var _revSplit = _reviewSplitter.splitReviewArtefact(session.artefactContent, function(storySlug) {
              var _reviewDir = path.resolve(path.join(_autoRepoRoot, 'artefacts', slug, 'review'));
              var _existingCount = 0;
              try {
                _existingCount = fs.readdirSync(_reviewDir).filter(function(f) { return f.indexOf(storySlug + '-review-') === 0; }).length;
              } catch (_) {}
              return _existingCount + 1;
            });
            for (var _ri = 0; _ri < _revSplit.length; _ri++) {
              var _rf = _revSplit[_ri];
              var _rfPath = 'artefacts/' + slug + '/review/' + _rf.storySlug + '-review-' + _rf.runNumber + '.md';
              var _rfAbsPath = path.resolve(path.join(_autoRepoRoot, _rfPath));
              if (!_rfAbsPath.startsWith(_splitRepoRootResolved + path.sep)) continue;
              fs.mkdirSync(path.dirname(_rfAbsPath), { recursive: true });
              fs.writeFileSync(_rfAbsPath, _rf.content, 'utf8');
              if (_dasOwnerRepo) {
                try {
                  await require('../adapters/artefact-commit-writer').commitArtefact(_rfPath, _rf.content, req.session.accessToken, _dasOwnerRepo.owner, _dasOwnerRepo.repo);
                } catch (_splitCommitErr) {
                  console.warn(JSON.stringify({ event: 'split_artefact_commit_failed', path: _rfPath, error: _splitCommitErr.message }));
                }
              }
            }
            // rsc-s1: deterministic completeness check -- compare what the
            // splitter actually recovered against the feature's own known
            // story list, rather than trusting the model emitted a
            // "## Story: [slug]" marker for every story with no verification
            // at all. Best-effort, non-blocking: logs only, never throws,
            // never affects stage completion (matches the split loop above's
            // own established non-blocking design intent).
            var _revJourneyForCoverage = _journeyStore.getJourney(session.journeyId);
            var _knownStoryList = _revJourneyForCoverage && _revJourneyForCoverage.storyList;
            if (Array.isArray(_knownStoryList) && _knownStoryList.length > 0) {
              var _missingStorySlugs = _reviewSplitter.computeReviewSplitCoverageGaps(_revSplit, _knownStoryList);
              if (_missingStorySlugs.length > 0) {
                console.warn(JSON.stringify({
                  event: 'review_split_incomplete',
                  featureSlug: slug,
                  journeyId: session.journeyId,
                  missingStorySlugs: _missingStorySlugs,
                  foundStorySlugs: _revSplit.map(function(r) { return r.storySlug; })
                }));
              }
            }
          }
        } catch (_splitErr) {
          console.warn(JSON.stringify({ event: 'artefact_split_failed', skillName: session.skillName, error: _splitErr.message }));
        }
      }

      session._stageDone = true;

      var _materialitySuggestion = null;
      if (!_existingStageEntry) {
        try { _journeyStore.completeStage(session.journeyId, session.skillName, session.artefactPath, null, sessionId); } catch (_) {}
      } else {
        try {
          // res-s3: await the hook and keep its result so it can be forwarded
          // as an SSE event before the final `done` write (AC1) — the D37
          // default no-op hook returns undefined, so _materialitySuggestion
          // stays null and no event is emitted when unwired.
          // res-s3 Task 5 (ADR-023 fix): read the post-revision content back
          // from disk rather than trusting session.artefactContent directly —
          // matches this same function's existing disk-canonicity pattern
          // (see the strategy-metrics block above, _diskArtefactContentAuto).
          _materialitySuggestion = await _materialityCheckHook({
            journeyId: session.journeyId,
            skillName: session.skillName,
            preRevisionContent: _preRevisionContent,
            postRevisionContent: fs.readFileSync(_autoAbsPath, 'utf8')
          });
        } catch (_matErr) {
          console.warn(JSON.stringify({ event: 'materiality_check_hook_failed', sessionId: sessionId, error: _matErr.message, journeyId: session.journeyId || null, timestamp: new Date().toISOString() }));
        }
      }

      // Persist artefact content to Postgres so cross-device / post-deploy resume works.
      // (completeStage only writes the artefact path; content must be saved separately.)
      // res-s2: runs on both first-completion and revision paths — Postgres
      // is a persistence layer for artefact content, not a completion-event
      // record, so a revision's new content must overwrite it there too.
      if (process.env.DATABASE_URL && session.artefactContent) {
        require('../adapters/journey-store-pg').saveArtefact(
          session.journeyId, session.skillName, session.artefactPath, session.artefactContent
        ).catch(function(e) {
          console.warn(JSON.stringify({ event: 'artefact_pg_save_failed', sessionId: sessionId, error: e.message }));
        });
      }
      // dsh-s1: durably persist this stage's conversation turns — separate
      // from the artefact-content save above, so the conversation survives a
      // restart even though it's stored in a different table (session_turns,
      // not artefacts). Non-fatal: a failure here must never block the rest
      // of the completion flow (artefact save, Redis delete, response).
      if (process.env.DATABASE_URL) {
        var _turnsJourney = _journeyStore.getJourney(session.journeyId);
        // AC1 fix: session.turns doesn't yet include the completing assistant
        // turn at this point in the flow (it's pushed below, after this
        // block) — append it explicitly so the persisted row is complete.
        var _finalTurns = (session.turns || []).concat([{ role: 'assistant', content: fullText }]);
        require('../adapters/session-turns-pg').writeSessionTurns({
          journeyId: session.journeyId,
          tenantId: _turnsJourney ? _turnsJourney.tenantId : null,
          skillName: session.skillName,
          turns: _finalTurns
        }).catch(function(e) {
          console.warn(JSON.stringify({ event: 'session_turns_pg_save_failed', sessionId: sessionId, error: e.message }));
        });
      }
    }
  }

  session.turns.push({ role: 'assistant', content: fullText });

  // Track operator turns (skip __init__ auto-fire and precomputed step1 path)
  // fire-and-forget: PostHog failure must not block SSE stream
  try {
    if (!_isInitialTurn) {
      var _phStream = require('../modules/posthog-server');
      _phStream.capture(req.session.login || sessionId, 'skill_turn', {
        skillName:    session.skillName || (req.params && req.params.name) || '',
        journeyId:    session.journeyId || null,
        featureSlug:  session.featureSlug || null,
        turnIndex:    Math.floor(session.turns.length / 2),
        done:         done,
        tenantId:     req.session.tenantId || null,
        $ai_trace_id: session.journeyId || sessionId
      });
    }
    // pla-s2: emit $ai_generation for every streaming Anthropic turn (including init turns)
    var _tu2 = _turnUsage || {};
    var _phGen = require('../modules/posthog-server');
    var _genProps = Object.assign({
      $ai_trace_id:                 session.journeyId || sessionId,
      $ai_span_id:                  require('crypto').randomUUID(),
      $ai_session_id:               (req.session.login || sessionId) + '-' + (session.journeyId || sessionId),
      $ai_model:                    _tu2.model || 'claude-sonnet-4-6',
      $ai_provider:                 'anthropic',
      $ai_input_tokens:             _tu2.input_tokens             || 0,
      $ai_output_tokens:            _tu2.output_tokens            || 0,
      $ai_cache_read_input_tokens:  _tu2.cache_read_tokens        || 0,
      $ai_cache_creation_input_tokens: _tu2.cache_creation_tokens || 0,
      $ai_latency:                  (Date.now() - _llmStart) / 1000,
      $ai_time_to_first_token:      (_ttfbMs !== null ? _ttfbMs : 0) / 1000,
      $ai_stream:                   true,
      $ai_total_cost_usd:           _computeCostUsd(_tu2),
      role:                         req.session.role || 'user'
    }, _truncationCaptureProps(_tu2.stop_reason));
    _phGen.capture(req.session.login || sessionId, '$ai_generation', _genProps, { company: req.session.tenantId });
  } catch (_phErr) { /* fire-and-forget: PostHog failure must not block SSE stream */ }

  // Stamp lastUpdated for in-process eviction (startSessionEviction uses this field)
  session.lastUpdated = new Date().toISOString();

  // wsm.1: persist session to disk after mutation (non-fatal — write failure must not break the turn)
  try {
    _diskSessionWriter.write(sessionId, session);
  } catch (_writeErr) {
    console.error(JSON.stringify({ event: 'session_write_error', sessionId: sessionId, error: _writeErr && _writeErr.message ? _writeErr.message : String(_writeErr) }));
  }
  // Fire-and-forget Redis write (compact — strips systemPrompt, see skill-session-redis.js)
  if (_skillSessionRedis) {
    if (done) {
      // Session complete — delete from Redis to reclaim space (artefact is in Postgres/disk)
      _skillSessionRedis.del(sessionId).catch(function(_delErr) {
        console.warn(JSON.stringify({ event: 'skill_session_redis_del_failed', sessionId: sessionId, error: _delErr && _delErr.message ? _delErr.message : String(_delErr) }));
      });
    } else {
      _skillSessionRedis.write(sessionId, session).catch(function(_redisErr) {
        console.warn(JSON.stringify({ event: 'skill_session_redis_write_failed', sessionId: sessionId, error: _redisErr && _redisErr.message ? _redisErr.message : String(_redisErr) }));
      });
    }
  }

  // res-s3 (AC1): present the materiality suggestion in the same turn's
  // response, before the final done event.
  if (_materialitySuggestion && _materialitySuggestion.classification) {
    res.write('data: ' + JSON.stringify({ materialitySuggestion: _materialitySuggestion }) + '\n\n');
  }

  res.write('data: ' + JSON.stringify({
    done: done,
    artefactContent: done ? session.artefactContent : undefined,
    // ltd-s1: authoritative truncation signal (real stop_reason) for the client's
    // auto-continue logic, alongside its existing "no literal ?" heuristic.
    truncated: _tu.stop_reason === 'max_tokens'
  }) + '\n\n');

  // iwu.5: emit lensComplete event when artefact is produced
  if (done) {
    res.write('data: ' + JSON.stringify({ lensComplete: true }) + '\n\n');
  }

  // srar-s1: mark this attempt complete only once the turn has genuinely
  // finished -- a duplicate request with this same attemptId from here on
  // short-circuits at the guard above instead of re-running anything.
  if (_attemptId) { session._lastAttempt = { attemptId: _attemptId, status: 'complete', startedAt: Date.now() }; }

  res.end();
}

/**
 * Return the next question for an HTML-flow session, or null when all answered.
 * @param {string} skillName
 * @param {string} sessionId
 * @returns {{question:string, questionIndex:number, totalQuestions:number}|null}
 */
function htmlGetNextQuestion(skillName, sessionId) {
  var session = _sessionStore.get(sessionId);
  if (!session) { return null; }
  var idx = session.answers.length;
  if (idx >= session.questions.length) { return null; }
  var priorQA = session.questions.slice(0, idx).map(function(q, i) {
    return {
      question:      q.text || String(q),
      answer:        session.answers[i] || '',
      modelResponse: (session.modelResponses && session.modelResponses[i] !== undefined)
        ? session.modelResponses[i]
        : null
    };
  });
  // dsq.1: serve dynamic question if available (generated after prior answer), fall back to static
  var staticText  = session.questions[idx].text || String(session.questions[idx]);
  var dynamicText = (session.dynamicQuestions && idx > 0 && session.dynamicQuestions[idx - 1] &&
    typeof session.dynamicQuestions[idx - 1] === 'string' &&
    session.dynamicQuestions[idx - 1].trim().length > 0)
    ? session.dynamicQuestions[idx - 1]
    : null;
  var questionText = dynamicText || staticText;
  return {
    question:       questionText,
    questionIndex:  idx + 1,
    totalQuestions: session.questions.length,
    priorQA:        priorQA
  };
}

/**
 * Record a sanitised answer for an HTML-flow session.
 * Calls the skill-turn executor to generate a model response for the answer.
 * Returns the next URL (either the next question or commit-preview).
 * @param {string} skillName
 * @param {string} sessionId
 * @param {string} rawAnswer
 * @param {string} [token]  — GitHub access token (required for executor call)
 * @returns {Promise<{nextUrl:string}|null>}  null when session not found
 */
async function htmlRecordAnswer(skillName, sessionId, rawAnswer, token) {
  var session = await _getSessionOrRestore(sessionId);
  if (!session) { return null; }

  // dsq.2: if a section draft is pending confirmation, handle the confirm/edit before normal processing
  if (session.pendingConfirmation) {
    if (!session.sectionDrafts) { session.sectionDrafts = []; }
    var trimmedConfirmAnswer = rawAnswer.trim();
    if (trimmedConfirmAnswer.startsWith('edit:')) {
      session.sectionDrafts[session.currentSectionIndex] = trimmedConfirmAnswer.slice('edit:'.length);
    } else {
      // 'confirm' or any other answer → accept the pending draft
      session.sectionDrafts[session.currentSectionIndex] = session.pendingSectionDraft;
    }
    session.pendingConfirmation = false;
    session.pendingSectionDraft = null;
    var donePending = session.answers.length >= session.questions.length;
    var nextUrlConfirm = donePending
      ? '/skills/' + encodeURIComponent(skillName) + '/sessions/' + encodeURIComponent(sessionId) + '/commit-preview'
      : '/skills/' + encodeURIComponent(skillName) + '/sessions/' + encodeURIComponent(sessionId) + '/next';
    return { nextUrl: nextUrlConfirm };
  }

  var answerIndex = session.answers.length;
  session.answers.push(sanitiseAnswer(rawAnswer));

  // Build priorQA for context (all answers before the current one)
  var priorQA = session.questions.slice(0, answerIndex).map(function(q, i) {
    return {
      question:      q.text || String(q),
      answer:        session.answers[i] || '',
      modelResponse: (session.modelResponses && session.modelResponses[i] !== undefined)
        ? session.modelResponses[i]
        : null
    };
  });

  // Build role-framed system prompt: prepend coaching instructions so the model
  // knows to comment on answers rather than execute the full skill.
  var EXECUTOR_ROLE_FRAMING =
    'You are an expert analyst running a structured pipeline skill session.\n' +
    'After each answer, respond with 2–3 sentences that:\n' +
    '- Make a specific observation about what the operator\'s answer reveals (not a generic acknowledgment)\n' +
    '- Surface any tension, assumption, or gap implied by the answer in the context of the skill instructions below\n' +
    '- Give a concrete prompt or consideration that will sharpen the operator\'s thinking for the next question\n\n' +
    'Be direct and incisive. Never start with \'Acknowledged\', \'Great\', or any filler. Do not describe yourself or your role.\n\n' +
    '--- SKILL INSTRUCTIONS ---\n\n';

  var NEXT_Q_ROLE_FRAMING =
    'You are a skilled interviewer running a structured discovery session.\n' +
    'Based on the conversation so far and the skill instructions, generate a single follow-up question.\n' +
    'The question must:\n' +
    '- Build directly on what the operator has shared\n' +
    '- Probe a gap, assumption, or constraint not yet addressed\n' +
    '- Be concise and specific to their context\n\n' +
    'Output ONLY the question text. No preamble, no explanation, no numbering.\n\n' +
    '--- SKILL INSTRUCTIONS ---\n\n';

  // Include the question that was just answered so the model has full context.
  var _currentQ = session.questions[answerIndex];
  var _currentQText = _currentQ ? (_currentQ.text || String(_currentQ)) : '';
  var _answerWithContext = _currentQText
    ? 'Q: ' + _currentQText + '\n\nA: ' + session.answers[answerIndex]
    : session.answers[answerIndex];

  // Call the skill-turn executor; on any error, record null (AC2)
  var modelResponse = null;
  try {
    modelResponse = await _skillTurnExecutor(
      EXECUTOR_ROLE_FRAMING + (session.skillContent || ''),
      priorQA,
      _answerWithContext,
      token || ''
    );
  } catch (_err) {
    // Log error message only — never log the token
    _logger.warn('skillTurnExecutor error (AC2 null path): ' + (_err && _err.message ? _err.message : 'unknown'));
    modelResponse = null;
  }
  if (!session.modelResponses) { session.modelResponses = []; }
  session.modelResponses[answerIndex] = modelResponse;

  // dsq.1 — call next-question executor to generate a dynamic follow-up question.
  // Stored at dynamicQuestions[answerIndex] so htmlGetNextQuestion can serve it at idx answerIndex+1.
  var NEXT_Q_INSTRUCTION = 'Given the skill instructions and the conversation so far, what is the single best next question to ask the operator?';
  var dynamicNextQ = null;
  try {
    var nqHistory = session.questions.slice(0, answerIndex).map(function(q, i) {
      return {
        question:      q.text || String(q),
        answer:        session.answers[i] || '',
        modelResponse: session.modelResponses[i] !== undefined ? session.modelResponses[i] : null
      };
    });
    nqHistory.push({ question: _currentQText, answer: session.answers[answerIndex], modelResponse: null });
    dynamicNextQ = await _nextQuestionExecutor(
      NEXT_Q_ROLE_FRAMING + (session.skillContent || ''),
      nqHistory,
      NEXT_Q_INSTRUCTION,
      token || ''
    );
  } catch (_nqErr) {
    _logger.warn('nextQuestionExecutor error (fallback to static): ' + (_nqErr && _nqErr.message ? _nqErr.message : 'unknown'));
    dynamicNextQ = null;
  }
  if (!session.dynamicQuestions) { session.dynamicQuestions = []; }
  if (dynamicNextQ && typeof dynamicNextQ === 'string' && dynamicNextQ.trim().length > 0) {
    session.dynamicQuestions[answerIndex] = dynamicNextQ;
  }

  // dsq.2: detect section boundary — if the answered question is the last in a named section,
  // call _sectionDraftExecutor to synthesise a draft and put the session in pending confirmation.
  if (session.sections && session.sections.length > 0) {
    var answeredQ = session.questions[answerIndex];
    for (var _si = 0; _si < session.sections.length; _si++) {
      var _sec = session.sections[_si];
      if (!_sec.heading) { continue; } // AC7: skip flat/unnamed sections
      var _secQs = _sec.questions;
      if (!_secQs || _secQs.length === 0) { continue; }
      var _lastSecQ = _secQs[_secQs.length - 1];
      // Match by object identity (T3.1 shares same objects) or by id (defensive fallback)
      if (_lastSecQ === answeredQ || (_lastSecQ && answeredQ && _lastSecQ.id && _lastSecQ.id === answeredQ.id)) {
        // Collect all Q&A pairs for this section
        var _secQaPairs = _secQs.map(function(q) {
          var globalIdx = session.questions.indexOf(q);
          if (globalIdx === -1) {
            for (var x = 0; x < session.questions.length; x++) {
              if (session.questions[x] && q && session.questions[x].id === q.id) { globalIdx = x; break; }
            }
          }
          return { question: q.text || String(q), answer: session.answers[globalIdx] || '' };
        });
        var _secInstruction = 'Synthesise the operator\'s answers into a concise draft of the ' + _sec.heading + ' section for the artefact.';
        var _draftText = null;
        try {
          _draftText = await _sectionDraftExecutor(_sec.heading, _secQaPairs, _secInstruction, token || '');
        } catch (_draftErr) {
          // AC5: silent fallback — log only, do not propagate
          _logger.warn('sectionDraftExecutor error (fallback): ' + (_draftErr && _draftErr.message ? _draftErr.message : 'unknown'));
          _draftText = null;
        }
        if (_draftText && typeof _draftText === 'string' && _draftText.trim().length > 0) {
          session.pendingConfirmation = true;
          session.pendingSectionDraft = _draftText;
          session.currentSectionIndex = _si;
          var doneDraft = session.answers.length >= session.questions.length;
          var nextUrlDraft = doneDraft
            ? '/skills/' + encodeURIComponent(skillName) + '/sessions/' + encodeURIComponent(sessionId) + '/commit-preview'
            : '/skills/' + encodeURIComponent(skillName) + '/sessions/' + encodeURIComponent(sessionId) + '/next';
          return { nextUrl: nextUrlDraft, pendingDraft: true, draftText: _draftText };
        }
        break; // Only one section boundary can be crossed per answer
      }
    }
  }

  var done = session.answers.length >= session.questions.length;
  var nextUrl = done
    ? '/skills/' + encodeURIComponent(skillName) + '/sessions/' + encodeURIComponent(sessionId) + '/complete'
    : '/skills/' + encodeURIComponent(skillName) + '/sessions/' + encodeURIComponent(sessionId) + '/next';
  return { nextUrl: nextUrl };
}

/**
 * Render the "Draft complete" interstitial page.
 * In the model-first flow, session.done is set when the model outputs the artefact signal.
 * @param {string} skillName
 * @param {string} sessionId
 * @returns {string} HTML
 */
/**
 * @param {string} skillName
 * @param {string} sessionId
 * @param {object} [navContext] - npwe-s1: pre-resolved products/activeProductId/
 *   noProductJourneyCount (see _getSkillsNavContext). This function stays
 *   synchronous -- deliberately unlike every other npwe-s1 call site --
 *   because check-wusl-s1-session-redis-fallback.js's AC4 asserts it (and
 *   htmlGetNextQuestion/htmlGetPreview) "remain synchronous", and dozens of
 *   pre-existing callers (check-dsq3-post-session-clarify-gate.js etc.) use
 *   its return value directly as a string, with no `await`. The caller
 *   (server.js) resolves navContext itself via _getSkillsNavContext(req,
 *   sessionId) before calling this -- omitted entirely, exactly as before,
 *   by every pre-existing 2-arg caller.
 * @returns {string}
 */
function htmlGetCompletePage(skillName, sessionId, navContext) {
  navContext = navContext || {};
  var session = _sessionStore.get(sessionId);
  var isDone = session ? session.done : false;
  var commitPreviewUrl = '/skills/' + encodeURIComponent(skillName) + '/sessions/' + encodeURIComponent(sessionId) + '/commit-preview';
  var bodyContent =
    '<h2>Draft complete</h2>' +
    '<p>Skill: <strong>' + escHtml(skillName) + '</strong></p>' +
    (isDone ? '<p>Artefact is ready.</p>' : '<p>Session in progress.</p>') +
    '<p><a href="' + escHtml(commitPreviewUrl) + '">Commit artefact</a></p>' +
    '<p style="margin-top:1rem"><a href="/skills/clarify">Run /clarify first</a></p>';
  return renderShell({
    title: 'Draft complete', bodyContent: bodyContent, user: { login: '' },
    products: navContext.products, activeProductId: navContext.activeProductId, noProductJourneyCount: navContext.noProductJourneyCount
  });
}

/**
 * Return the model-produced artefact content and path for an HTML-flow session.
 * mfc.1 — reads session.artefactContent / session.artefactPath set by htmlSubmitTurn.
 * @param {string} skillName
 * @param {string} sessionId
 * @returns {{artefactContent:string, artefactPath:string}}
 */
function htmlGetPreview(skillName, sessionId) {
  var session = _sessionStore.get(sessionId);
  if (!session) { return { artefactContent: '', artefactPath: '' }; }
  return {
    artefactContent: session.artefactContent || '',
    artefactPath:    session.artefactPath    || ''
  };
}

/**
 * cpv-s1: the preview data for the commit page and the commit itself, refusing when there is nothing to commit.
 * Unlike htmlGetPreview (kept as is, existing tests pin its empty-string answer), an unknown session, one with no drafted
 * artefact, or one belonging to a different skill than the URL is a 404, so no commit form is shown and no GitHub request
 * is made with an empty path. Restore-aware, like the other session routes.
 * @param {string} skillName
 * @param {string} sessionId
 * @returns {Promise<{artefactContent:string, artefactPath:string}>}
 */
async function htmlGetCommitPreviewChecked(skillName, sessionId) {
  var session = typeof sessionId === 'string' && sessionId ? await _getSessionOrRestore(sessionId) : null;
  if (!session || !session.artefactPath || !session.artefactContent || (session.skillName && session.skillName !== skillName)) {
    var err = new Error('Nothing to commit for this session');
    err.status = 404;
    throw err;
  }
  return { artefactContent: session.artefactContent, artefactPath: session.artefactPath };
}

/**
 * scr-s1: the data for the "Committed." result page, derived from the session the commit used.
 * featureSlug is the path segment after artefacts/, artefactType the rest of the path without .md
 * (the shape /artefact/:slug/:type links use). Unknown, uncommitted or pathless sessions are a 404.
 * @param {string} skillName
 * @param {string} sessionId
 * @returns {Promise<{artefactPath:string, featureSlug:string, artefactType:string}>}
 */
async function htmlGetCommitResult(skillName, sessionId) {
  var session = await _getSessionOrRestore(sessionId);
  var p = session && session.committedAt && typeof session.artefactPath === 'string' ? session.artefactPath : '';
  var m = /^artefacts\/([^\/]+)\/(.+)\.md$/.exec(p);
  if (!m) {
    var err = new Error('Commit result not found');
    err.status = 404;
    throw err;
  }
  return { artefactPath: p, featureSlug: m[1], artefactType: m[2] };
}

/**
 * Commit the artefact for an HTML-flow session to GitHub.
 * @param {string} skillName
 * @param {string} sessionId
 * @param {string} token  — GitHub access token
 * @param {{login:string, email:string}} identity
 * @returns {Promise<{artefactPath:string}>}
 */
async function htmlCommitSession(skillName, sessionId, token, identity) {
  var preview = await htmlGetCommitPreviewChecked(skillName, sessionId); // cpv-s1: 404 before any GitHub request
  var commitMsg = 'feat: add ' + skillName + ' session artefact';
  await commitArtefact(preview.artefactPath, preview.artefactContent, commitMsg, token, identity);
  return { artefactPath: preview.artefactPath };
}

/**
 * POST /api/skills/:name/sessions/:id/assumption/:cardId/confirm
 * Confirms or flags an assumption card in the session.
 * Returns 200 { cardId, state } on success.
 * Returns 400 if cardId format is invalid (path traversal guard) or action is invalid.
 * Returns 401 if not authenticated.
 * Returns 404 if session not found, or cardId not in session.assumptionCards.
 * SECURITY: error response bodies must not contain session state fields.
 */
async function handlePostAssumptionConfirm(req, res) {
  if (!req.session || !req.session.accessToken) {
    _json(res, 401, { error: 'Not authenticated' });
    return;
  }

  var cardId    = (req.params && req.params.cardId) || '';
  var sessionId = (req.params && req.params.id)     || '';

  // cardId path traversal / format guard (MANDATORY — OWASP)
  if (!/^[0-9a-f]{8}$/.test(cardId)) {
    _json(res, 400, { error: 'INVALID_CARD_ID' });
    return;
  }

  var session = await _getSessionOrRestore(sessionId);
  if (!session) {
    _json(res, 404, { error: 'SESSION_NOT_FOUND' });
    return;
  }

  var cards = session.assumptionCards;
  if (!cards || !cards[cardId]) {
    _json(res, 404, { error: 'CARD_NOT_FOUND' });
    return;
  }

  var body   = await _readBody(req);
  var action = body && body.action;
  if (action !== 'confirm' && action !== 'flag') {
    _json(res, 400, { error: 'INVALID_ACTION' });
    return;
  }

  cards[cardId].state = action === 'confirm' ? 'confirmed' : 'flagged';

  _json(res, 200, { cardId: cardId, state: cards[cardId].state });
}

/**
 * res-s4: record the operator's response to a materiality suggestion —
 * "flag" applies a visible marker to every downstream stage (AC1), or
 * "leave-as-is" applies nothing (AC2). Either way the choice is logged
 * paired with the original suggestionId so an acceptance rate can be
 * computed later (AC3). Follows handlePostAssumptionConfirm's exact shape.
 */
async function handlePostMaterialityAction(req, res) {
  if (!req.session || !req.session.accessToken) {
    _json(res, 401, { error: 'Not authenticated' });
    return;
  }

  var sessionId = (req.params && req.params.id) || '';
  var session = await _getSessionOrRestore(sessionId);
  if (!session) {
    _json(res, 404, { error: 'SESSION_NOT_FOUND' });
    return;
  }

  var body = await _readBody(req);
  var action = body && body.action;
  var suggestionId = body && body.suggestionId;
  if (action !== 'flag' && action !== 'leave-as-is') {
    _json(res, 400, { error: 'INVALID_ACTION' });
    return;
  }

  var _posthog = require('../modules/posthog-server');
  var journeyId = session.journeyId;
  var journey = journeyId ? _journeyStore.getJourney(journeyId) : null;
  var downstream = journey ? _journeyStore.getDownstreamStages(session.skillName) : [];
  var now = new Date().toISOString();

  if (action === 'flag' && journey) {
    // res-s4 (AC1/AC4 final-review finding O1): union with any existing
    // flags rather than replacing wholesale -- a second flag action from a
    // LATER stage must not silently discard an earlier stage's still-
    // unresolved flags (AC4's only sanctioned way for a flag to disappear
    // is the operator reopening and resolving that specific stage).
    var _unionedFlags = Array.from(new Set((journey.flaggedStages || []).concat(downstream)));
    _journeyStore.setJourneyFields(journeyId, { flaggedStages: _unionedFlags });
    downstream.forEach(function(stageName) {
      try {
        _posthog.capture(req.session.login || journey.ownerId || journeyId, 'materiality_flag_set', {
          journeyId: journeyId, stageName: stageName, timestamp: now
        }, { company: req.session.tenantId || journey.tenantId });
      } catch (_phFlagErr) { /* fire-and-forget: PostHog failure must not fail an already-applied flag */ }
    });
  }

  if (journey) {
    try {
      _posthog.capture(req.session.login || journey.ownerId || journeyId, 'materiality_operator_choice_recorded', {
        journeyId: journeyId, skillName: session.skillName, suggestionId: suggestionId || null, operatorAction: action
      }, { company: req.session.tenantId || journey.tenantId });
    } catch (_phChoiceErr) { /* fire-and-forget: PostHog failure must not fail an already-recorded choice */ }
  }

  _json(res, 200, { action: action, flaggedStages: journey ? (journey.flaggedStages || []) : [] });
}

// psh-s5 — inject product context sections into the skill system prompt
// psh-s10 — also inject active standards section after product context
async function buildSystemPromptWithProductContext(opts) {
  var productId = opts && opts.productId;
  var orgId = opts && opts.orgId;
  var skillContent = (opts && opts.skillContent) || '';
  var parts = [];

  if (productId) {
    var ctx = await _productContextAdapter.getProductContext(productId);
    if (ctx) {
      if (ctx.mission)                parts.push('## Product Context — Mission\n\n' + ctx.mission);
      if (ctx.techStack)              parts.push('## Product Context — Tech Stack\n\n' + ctx.techStack);
      if (ctx.constraints)            parts.push('## Product Context — Constraints\n\n' + ctx.constraints);
      if (ctx.roadmap)                parts.push('## Product Context — Roadmap\n\n' + ctx.roadmap);
      if (ctx.architectureGuardrails) parts.push('## Product Context — Architecture Guardrails\n\n' + ctx.architectureGuardrails);
    }

    // Standards section (after product context, before SKILL content)
    var standards = await _standardsAdapter.getActiveStandards(productId, orgId);
    if (standards && standards.length > 0) {
      var stdLines = standards.map(function(s) {
        return '### ' + s.name + '\n\n' + s.content;
      });
      parts.push('## Standards and Patterns\n\n' + stdLines.join('\n\n'));
    }
  }

  if (skillContent) parts.push(skillContent);

  return parts.join('\n\n');
}

/**
 * sub-s1: POST /api/skills/:name/sessions/:id/answer is retired. It was the legacy question-flow form post; its adapter
 * (submitAnswer) was never wired, so every request answered 500 and opened a production issue (#1121). Wiring it would have
 * created a paid-model path without the credits, owner, lock and body checks the /turn endpoints have, and its only caller
 * is the chat page's no-JavaScript fallback form, which never worked. So the route table answers this 410 page instead of
 * calling handlePostAnswerHtml (which, with its adapter and tests, is left as it was). No session lookup, no model call,
 * no credit change. Never throws.
 */
async function handleAnswerRetiredHtml(req, res) {
  try {
    var dec = function(v) { try { return decodeURIComponent(String(v == null ? '' : v)); } catch (_) { return String(v == null ? '' : v); } };
    var name = dec(req && req.params && req.params.name);
    var id = dec(req && req.params && req.params.id);
    var chatUrl = '/skills/' + encodeURIComponent(name) + '/sessions/' + encodeURIComponent(id) + '/chat';
    var html = renderShell({
      title: 'Form retired',
      bodyContent: '<h2>This form has been retired</h2>' +
        '<p>Answers are now sent from the chat page, which needs JavaScript to work. Nothing was submitted.</p>' +
        '<p><a href="' + escHtml(chatUrl) + '">Back to the chat page</a> (' + escHtml(name) + ' session ' + escHtml(id) + ')</p>',
      user: { login: (req && req.session && req.session.login) || '' }
    });
    res.writeHead(410, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  } catch (_) {
    try { res.writeHead(410, { 'Content-Type': 'text/plain' }); res.end('This form has been retired.'); } catch (__) { /* socket already closed */ }
  }
}

module.exports = {
  handleAnswerRetiredHtml,
  handleGetSkills, handlePostSession, handlePostAnswer, handleGetSessionState,
  handleCommitArtefact, handleResumeSession, setLogger, NO_LICENCE_MSG,
  // wuce.23 HTML handlers
  handleGetSkillsHtml, handlePostSkillSessionHtml,
  setListSkills, setCreateSession, setSkillsAuditLogger,
  // wuce.24 HTML handlers (kept for backward compat routing)
  handleGetQuestionHtml, handlePostAnswerHtml,
  setGetNextQuestion, setSubmitAnswer, setQuestionAuditLogger,
  // wuce.25 HTML handlers
  handleGetCommitPreviewHtml, handlePostCommitHtml, handleGetResultHtml,
  setGetCommitPreview, setCommitSession, setGetCommitResult, setCommitAuditLogger,
  // HTML-flow session helpers
  _artefactSaveRoot, registerHtmlSession, htmlGetNextQuestion, htmlGetPreview, htmlGetCommitPreviewChecked, htmlCommitSession, htmlGetCommitResult,
  // mfc.1 — chat architecture handlers
  handleGetChatHtml, handlePostTurnHtml,
  htmlSubmitTurn, buildSystemPrompt,
  // wuce.26 — test helpers + skill-turn executor adapter setter
  _getHtmlSession, _setHtmlSession, _listHtmlSessions, _getHtmlSessionsBulk, setSkillTurnExecutorAdapter,
  // oiso-s1 — the router's access gate looks sessions up the way the handlers do
  _getSessionOrRestore,
  // tvl-s1 — test seams for the turn body validation
  _readTurnBody, _validateTurnRequest,
  // ep2-s2 — test inspection seam for the skill-existence check used by the
  // signal-seeded POST path's AC4 validation.
  _isAllowedSkillName,
  // dsh-s4 — in-memory-only session eviction test helper (POST /test/evict-skill-session)
  _evictHtmlSession,
  // wsm.1 — disk session writer injectable
  setSessionStore,
  // wsm.2 — Redis skill session injectable, compact read/merge, eviction
  setSkillSessionRedisAdapter, readSessionFromRedis, mergeRedisSessionData, startSessionEviction,
  // sstr-s1 — pino logger test seam (real logger + capturable destination)
  _setPinoLogger,
  // ougl.2 — journey session link
  linkSessionToJourney,
  // mfc.3 — streaming turn handler + adapter setter
  handlePostTurnStreamHtml, setSkillTurnExecutorStreamAdapter,
  // stis-s1 — artefact-completion git-commit adapter setter
  setSkillTurnGitCommitAdapter,
  // res-s2 — materiality-check hook setter
  setMaterialityCheckHook,
  // dsq.1/dsq.2 — backward-compat no-op setters (AC9 — mfc.1)
  setNextQuestionExecutorAdapter,
  setSectionDraftExecutorAdapter,
  // dsq.3 — complete page
  htmlGetCompletePage,
  // iwu.1 — context manifest builder (exported for testing)
  buildContextManifestHtml,
  // iwu.3 — assumption card helpers
  parseAssumptionMarker,
  buildAssumptionCardHtml,
  // inc2.1 — condition marker parser
  parseConditionMarker,
  // inc4 — canvas output panel
  parseCanvasBlock,
  // s1 — richer failure-shape diagnostic underlying parseCanvasBlock
  parseCanvasBlockDiagnostic,
  // drh-s1 — recover diagram blocks from durable turn history for the
  // read-only stage-history view, and render them without the interactive
  // script's SSE/lens/confirm machinery
  extractCanvasBlocksFromTurns, buildReadOnlyCanvasScript,
  // iwu.4 — confirm/flag endpoint
  handlePostAssumptionConfirm,
  handlePostMaterialityAction,
  // ssp.1 — server-side Step 1 pre-computation (exported for testing)
  computeStep1Summary,
  // cost tracking — compute USD cost from accumulated session.usage
  computeCostUsd: _computeCostUsd,
  // model routing + system prompt (exported for gate testing)
  getModelForSkill,
  buildSystemPrompt,
  HAIKU_BLOCKED_SKILLS,
  // dic.1 — definition canvas server-side renderer (exported for testing)
  _renderDefinitionMapHtml,
  // dic.2 — phase model adapter (exported for testing)
  setParsePhaseModel, defaultParsePhaseModel,
  // dic.5 — canvas-edit dispatch (exported for testing)
  handlePostCanvasEditHtml, setApplyCanvasEdits, realApplyCanvasEdits,
  buildCanvasAuditEntry, writeAuditEntry,
  // psh-s5 — product context injection
  buildSystemPromptWithProductContext,
  // npwe-s1 — D37 Postgres pool for Products-sidebar nav enrichment + the
  // shared nav-context resolver (server.js calls this directly for
  // htmlGetCompletePage, which stays synchronous -- see its own doc comment)
  setDbPool, getDbPool, _getSkillsNavContext
};
