'use strict';
var path = require('path');
var crypto = require('crypto');
var os = require('os');
var fs = require('fs'); var _stateLookup = require('../../enforcement/state-archive-lookup'); // sarm-s2a: archived features resolve by slug (same line as fs: governance entries cite line numbers below)
var { renderShell, escHtml } = require('../utils/html-shell');
var { requireJourneyAccess, asHttpResponse, POLICY } = require('../middleware/journey-access');
var { renderChat } = require('../views/chat-view'); // dsh-s3
var { isOperator } = require('../modules/platform-operator'); // pas-s1
var _csrf = require('../middleware/csrf'); // d2 -- impersonation exit banner CSRF token
var _gateChecks = require('../modules/gate-check-results'); // gac-s4
var { updateJourneyReferenceFiles } = require('../modules/journey-state-persistence');
var _flagBootstrap = require('../modules/flag-bootstrap'); // bri-s1.3
var _getProductsNavSummary = require('./products').getProductsNavSummary; // pan-s1 -- shared sidebar products summary
var _renderShellWithNav = require('./products').renderShellWithNav; // pncg-s1 -- shared Products-nav render wrapper
// sob-s2: reuses sob-s1's deriveSessionOrigin unchanged. Safe to hoist to a
// normal top-level require -- unlike products.js's own inline-require case
// for the identical situation (products.js requires features.js which in
// turn requires products.js -- a genuine cycle), features.js does not
// require journey.js anywhere, and journey.js already top-level-requires
// products.js above with no cycle back through journey.js either (confirmed
// by reading both files' require lists directly).
var deriveSessionOrigin = require('./features.js').deriveSessionOrigin;
var sessionOriginBadgeMeta = require('./features.js').sessionOriginBadgeMeta;

// Injectable adapters — defaults wire to real implementations
var _journeyStore = require('../modules/journey-store');
var _presenceStore = require('../modules/presence-store'); // ep2-s1
var _featureCollaboratorStore = require('../modules/feature-collaborator-store'); // ep2-s1
var _stageVisibility = require('../modules/stage-visibility'); // ep2-s2
var _registerHtmlSession = null;
var _linkSessionToJourney = null;
var _getHtmlSessionFn = null;
var _listHtmlSessionsFn = null;
var _readSessionFromRedisFn = null;
var _mergeRedisSessionDataFn = null;
var _repoRoot = null;
var _repoRootAdapter = require('../adapters/repo-root');
var _repoFreshness = require('../adapters/repo-freshness'); // rclr-s1
// dsh-s3: injectable so tests can stub the durable-turns read without a real
// Postgres pool wired up; defaults to the real dsh-s2 read function.
var _getTurnsForStageFn = require('../adapters/session-turns-pg').getTurnsForStage;
function setGetTurnsForStage(fn) { _getTurnsForStageFn = fn; }

function getRegisterHtmlSession() {
  if (_registerHtmlSession) return _registerHtmlSession;
  return require('./skills').registerHtmlSession;
}

function getLinkSessionToJourney() {
  if (_linkSessionToJourney) return _linkSessionToJourney;
  return require('./skills').linkSessionToJourney;
}

function getGetHtmlSession() {
  if (_getHtmlSessionFn) return _getHtmlSessionFn;
  return require('./skills')._getHtmlSession;
}

function getReadSessionFromRedis() {
  if (_readSessionFromRedisFn) return _readSessionFromRedisFn;
  return require('./skills').readSessionFromRedis;
}

function getMergeRedisSessionData() {
  if (_mergeRedisSessionDataFn) return _mergeRedisSessionDataFn;
  return require('./skills').mergeRedisSessionData;
}

function getRepoRoot(req) {
  return _repoRootAdapter.getRepoRoot(req || { session: {} });
}

// ctpl-s1 (AC1, AC2, AC3): only the platform's own self-hosted tenant may
// see pipeline-state.json features merged from getRepoRoot()'s content --
// getRepoRoot() has no real per-tenant repo clone to resolve to today (no
// WUCE_TENANT_ROOT_BASE configured on any known deployment), so for every
// OTHER tenant, getRepoRoot()'s content is never genuinely theirs. Reuses
// the exact identity check registerSelfAsProduct (server.js, pr-s1) already
// uses for "is this the self-hosted tenant" -- not a new concept.
// Fail-closed: both sides must be non-empty AND equal; '' === '' must never
// be treated as a match.
function _isPlatformSelfTenant(req) {
  var tenantId = req && req.session && req.session.tenantId;
  var platformTenantId = process.env.PLATFORM_TENANT_ID;
  return !!tenantId && !!platformTenantId && tenantId === platformTenantId;
}

// owle.6: injectable pipeline-state writer
var _pipelineStateWriter = function() {
  throw new Error('Adapter not wired: pipelineStateWriter. Call setPipelineStateWriter() before use.');
};
function setPipelineStateWriter(fn) { _pipelineStateWriter = fn; }

// cdg.4: injectable validate adapter — gate-confirm DoR enforcement (D37)
var _validate = function() {
  throw new Error('Adapter not wired: validate. Call setValidate() before use.');
};
function setValidate(fn) { _validate = fn; }

// cdg.5: injectable writeTrace adapter -- gate-confirm chain-hash trace emission (D37)
var _writeTrace = function() {
  throw new Error('Adapter not wired: writeTrace. Call setWriteTrace() before use.');
};
function setWriteTrace(fn) { _writeTrace = fn; }

// Adapter setters (used by tests)
function setRegisterHtmlSession(fn) { _registerHtmlSession = fn; }
function setLinkSessionToJourney(fn) { _linkSessionToJourney = fn; }
function setJourneyStoreModule(mod) { _journeyStore = mod; }
function setGetHtmlSession(fn) { _getHtmlSessionFn = fn; }
function setListHtmlSessions(fn) { _listHtmlSessionsFn = fn; }
function setReadSessionFromRedis(fn) { _readSessionFromRedisFn = fn; }
function setMergeRedisSessionData(fn) { _mergeRedisSessionDataFn = fn; }
function setRepoRoot(root) { _repoRoot = root; _repoRootAdapter.setRepoRoot(root); }

// ep2-s4 Task 5: injectable Postgres pool for feature_edits attribution
// recording (AC3). A plain value setter (not a throw-on-unwired adapter,
// a deliberate D37 exception) because the save handler already treats
// feature_edits as a best-effort audit trail -- see the try/catch around
// recordEdit() below -- so an unwired pool degrades to "no audit row
// written" rather than a hard error. This is NOT the same shape as this
// file's other required-pool dependencies (feature-collaborator-store's
// getFeatureCollaborators() calls pool.query() unguarded and would throw
// on a missing pool; presence-store.js has no pool dependency at all) --
// feature_edits recording is uniquely non-critical among this file's own
// DB writes, which is the actual justification for the exception.
var _featureEditsPool = null;
function setFeatureEditsPool(pool) { _featureEditsPool = pool; }
var { getTenantLocalDateString } = require('../modules/person-locale'); // fstf-s1

// ---------------------------------------------------------------------------
// Journey home helpers
// ---------------------------------------------------------------------------

var _journeyDisk  = require('../../modules/journey-disk');
var _tenantPlan   = require('../modules/tenant-plan');
var _posthog      = require('../modules/posthog-server');
var _mockLlmGateway = require('../modules/mock-llm-gateway'); // bri-s3.2
var _gatePanel = require('../modules/gates-panel'); // gac-s3 -- gate ids for the link from a failed gate result
var _tenantRules = require('../modules/tenant-rules'); // gac-s10b1c1 -- the organisation's rule file, read once per confirmation

/**
 * bri-s3.2: resolve the mock-gateway scenarioName for a newly created stage
 * session. Returns 'failure' only when this journey was created with an
 * explicit e2eForceFailStage matching stageName AND the mock gateway is
 * active (NODE_ENV=test or MOCK_LLM_GATEWAY=true) — never affects production,
 * and never affects any other stage in the same journey (AC4 requires the
 * failure to be isolated to one deliberately incomplete stage). Returns
 * undefined otherwise, which htmlSubmitTurn treats as its 'success' default.
 *
 * mgss-s1: journey.e2eMockScenario, when set, generalizes this beyond the
 * single-stage 'failure' case -- it applies to every stage of the journey
 * that actually HAS a fixture for it (any fixture name, not just 'failure'),
 * and takes priority over e2eForceFailStage when both happen to be set. This
 * lets an operator manually verifying ACs against a real deployment trigger
 * a scenario like 'diagram-showcase' across an entire journey (e.g. design
 * AND definition), not just force one named stage to fail.
 *
 * msps-s1: a stage that has NO fixture for the requested e2eMockScenario
 * (e.g. 'discovery' has no diagram-showcase.json -- only ideate/design/
 * definition do) falls through to the normal 'success' default instead of
 * letting getMockResponse throw "No fixture found" -- confirmed live via
 * Chrome: applying the override unconditionally broke the very first stage
 * of any normal outer-loop journey, before it could ever reach a stage that
 * genuinely has the requested fixture.
 * @param {object} journey
 * @param {string} stageName
 * @returns {string|undefined}
 */
function _mockScenarioForStage(journey, stageName) {
  if (!_mockLlmGateway.isMockGatewayEnabled()) return undefined;
  if (journey && journey.e2eMockScenario && _mockLlmGateway.hasFixture(stageName, journey.e2eMockScenario)) {
    return journey.e2eMockScenario;
  }
  if (journey && journey.e2eForceFailStage === stageName) return 'failure';
  return undefined;
}

var STAGE_META = [
  { id: 'ideate',              num: 1,    label: 'Idea',       optional: true },
  { id: 'discovery',           num: 2,    label: 'Discovery',  optional: false },
  { id: 'benefit-metric',      num: '2b', label: 'Benefits',   optional: false },
  { id: 'design',              num: 3,    label: 'Design',     optional: false },
  { id: 'definition',          num: 4,    label: 'Definition', optional: false },
  { id: 'review',              num: 5,    label: 'Review',     optional: false },
  { id: 'test-plan',           num: 6,    label: 'Test Plan',  optional: false },
  { id: 'definition-of-ready', num: 7,    label: 'Ready',      optional: false }
];

function _listProfiles(repoRoot) {
  var profilesDir = path.join(repoRoot, 'product', 'profiles');
  if (!fs.existsSync(profilesDir)) return ['default'];
  try {
    return fs.readdirSync(profilesDir).filter(function(d) {
      try { return fs.statSync(path.join(profilesDir, d)).isDirectory(); } catch (_) { return false; }
    });
  } catch (_) { return ['default']; }
}

function _getActiveProfile(repoRoot) {
  try {
    var ap = path.join(repoRoot, 'product', 'active-profile');
    if (fs.existsSync(ap)) return fs.readFileSync(ap, 'utf8').trim() || 'default';
  } catch (_) {}
  return 'default';
}

function _slugify(str) {
  return String(str).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
}

function _featureDisplayName(slug) {
  var name = slug.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/-/g, ' ');
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function _readFormBody(req) {
  return new Promise(function(resolve) {
    if (req.body !== undefined) { resolve(req.body); return; }
    var raw = '';
    req.on('data', function(c) { raw += c; });
    req.on('end', function() {
      try {
        var params = new URLSearchParams(raw);
        var obj = {};
        params.forEach(function(v, k) { obj[k] = v; });
        resolve(obj);
      } catch (_) { resolve({}); }
    });
    req.on('error', function() { resolve({}); });
  });
}

function _renderJourneyHome(data) {
  var profiles     = data.profiles || ['default'];
  var activeProfile = data.activeProfile || 'default';
  var journeys     = data.journeys || [];
  var showNewForm  = data.showNewForm;
  // mgss-s1: hidden, E2E/operator-only override -- carries a ?mockScenario=
  // query-param value through this page's own POST submission without any
  // visible form control (see _mockScenarioForStage's own comment).
  var mockScenarioField = data.mockScenario
    ? '<input type="hidden" name="e2eMockScenario" value="' + escHtml(data.mockScenario) + '">'
    : '';

  function stageLabel(stageId) {
    var m = STAGE_META.find(function(s) { return s.id === stageId; });
    return m ? m.num + '. ' + m.label : stageId;
  }

  // ep1-s4: done-stage dots become keyboard-accessible links to the new
  // confirm-back interstitial; everything else stays a plain, non-clickable
  // span (future stages must never be jumpable-to directly).
  //
  // ep1-s4 bug fix: this function previously read `stages[s.id].status` from
  // a `.stages` object that journey-disk.js's saveJourney()/updateStage()
  // never reliably populates (saveJourney writes the in-memory journey-store
  // shape verbatim, which has no `.stages` field at all -- only
  // `completedStages`, an array; updateStage's own `journey.stages[stageName]
  // = {}` mutation then throws on that missing field and is silently
  // swallowed by its caller's try/catch). The dots were consequently never
  // interactive for any journey created through the normal createJourney()/
  // completeStage() API path -- confirmed via this story's own E2E spec.
  // sn-bar (handleGetJourneyStageView, this same file) already reads the
  // reliable field correctly (`journey.completedStages`, an array) -- this
  // fix brings progressDots() onto that same, already-proven-correct pattern
  // instead of inventing a new one. Not in scope to fix journey-disk.js's
  // own `.stages` shape itself; this only stops relying on it.
  function progressDots(completedStages, activeSkill, journeyId) {
    var doneSet = new Set((completedStages || []).map(function(cs) { return cs.skillName; }));
    return STAGE_META.map(function(s) {
      var isDone = doneSet.has(s.id);
      var isActive = !isDone && s.id === activeSkill;
      var cls = isDone ? 'jh-dot--done' : isActive ? 'jh-dot--active' : s.optional ? 'jh-dot--optional' : '';
      if (isDone && journeyId) {
        var backUrl = '/journey/' + encodeURIComponent(journeyId) + '/stage/' + encodeURIComponent(s.id) + '/confirm-back';
        return '<a href="' + escHtml(backUrl) + '" class="jh-dot ' + cls + ' jh-dot--nav" data-stage-nav aria-label="Move back to ' + escHtml(s.label) + '" title="' + escHtml(s.label) + '"></a>';
      }
      return '<span class="jh-dot ' + cls + '" title="' + escHtml(s.label) + '"></span>';
    }).join('');
  }

  var cards = journeys.map(function(j) {
    var resumeUrl = '/journey/' + encodeURIComponent(j.featureSlug || '') + '/resume';
    // sob-s2: reuses sob-s1's deriveSessionOrigin unchanged. hasJourney is
    // true only when j actually carries a real completedStages array --
    // synthesized entries from _mergeStateFeaturesIntoJourneyList never do
    // (see decisions.md, 2026-09-08, for why this must be an explicit
    // Array.isArray check, not an empty-array fallback).
    var _sobOrigin = deriveSessionOrigin({
      hasJourney: Array.isArray(j.completedStages),
      completedStages: j.completedStages || []
    });
    var _sobMeta = sessionOriginBadgeMeta(_sobOrigin);
    var sessionOriginHtml = _sobMeta
      ? '<span data-sob-session-origin="' + _sobOrigin + '" class="sw-pill sw-pill--nodot sw-pill--neutral" title="' + escHtml(_sobMeta.label) + '" aria-label="' + escHtml(_sobMeta.label) + '">' + _sobMeta.glyph + '</span>'
      : '';
    return [
      '<div class="jh-card">',
        '<div class="jh-card__main">',
          '<div class="jh-card__name">' + escHtml(_featureDisplayName(j.featureSlug || '')) + '</div>',
          '<div class="jh-card__meta">',
            '<span class="jh-stage-badge">' + escHtml(stageLabel(j.currentStage || '')) + '</span>',
            '<span class="jh-card__profile">◈ ' + escHtml(j.productProfile || 'default') + '</span>',
            '<span class="jh-card__date">' + escHtml((j.createdAt ? new Date(j.createdAt).toISOString() : '').slice(0, 10)) + '</span>',
            sessionOriginHtml,
          '</div>',
          '<div class="jh-progress" role="group" aria-label="Journey stages — earlier stages open a Move back confirmation">' + progressDots(j.completedStages, j.activeSkill, j.journeyId) + '</div>',
        '</div>',
        '<a href="' + escHtml(resumeUrl) + '" class="jh-continue">Continue →</a>',
      '</div>'
    ].join('');
  }).join('');

  var profileOpts = profiles.map(function(p) {
    return '<option value="' + escHtml(p) + '"' + (p === activeProfile ? ' selected' : '') + '>' + escHtml(p) + '</option>';
  }).join('');

  var profileField = profiles.length > 1
    ? '<div class="jh-form-row"><label class="jh-label" for="jh-profile">Product context</label>' +
      '<select id="jh-profile" class="jh-select" name="profileName">' + profileOpts + '</select></div>'
    : '<input type="hidden" name="profileName" value="' + escHtml(activeProfile) + '">';

  return [
    '<style>',
    '.jh-home{max-width:820px}',
    '.jh-hdr{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:28px}',
    '.jh-title{font-size:22px;font-weight:700;margin:0 0 4px}',
    '.jh-sub{color:var(--muted);font-size:14px;margin:0}',
    '.jh-hdr-right{display:flex;align-items:center;gap:12px;flex-shrink:0}',
    '.jh-profile-pill{font-size:12px;color:var(--muted);background:var(--line);padding:4px 10px;border-radius:20px}',
    '.jh-section{margin-bottom:28px}',
    '.jh-section h2{font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:0 0 12px}',
    '.jh-empty{color:var(--muted);font-size:14px;padding:16px 0}',
    '.jh-card{display:flex;align-items:center;justify-content:space-between;border:1px solid var(--line);border-radius:8px;padding:14px 16px;margin-bottom:10px;background:var(--surface);gap:16px}',
    '.jh-card__main{flex:1;min-width:0}',
    '.jh-card__name{font-weight:600;font-size:14px;margin-bottom:5px}',
    '.jh-card__meta{display:flex;align-items:center;gap:10px;margin-bottom:8px;font-size:12px;color:var(--muted)}',
    '.jh-stage-badge{background:var(--accent-soft,#eaf1fb);color:var(--accent-ink,#0969da);padding:2px 8px;border-radius:20px;font-size:11px;font-weight:600}',
    '.jh-progress{display:flex;gap:5px;align-items:center}',
    '.jh-dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--line-2,#ddd)}',
    '.jh-dot--done{background:#2da44e}',
    '.jh-dot--active{background:var(--accent,#0969da)}',
    '.jh-dot--optional{opacity:.4}',
    '.jh-dot--nav{cursor:pointer;padding:0;border:none;display:inline-block}',
    '.jh-dot--nav:focus{outline:2px solid var(--accent,#0969da);outline-offset:2px}',
    '.jh-continue{flex-shrink:0;font-size:13px;color:var(--accent,#0969da);font-weight:600;text-decoration:none;padding:6px 14px;border:1px solid var(--line);border-radius:6px;white-space:nowrap}',
    '.jh-continue:hover{background:var(--line)}',
    '.jh-new-section{border-top:1px solid var(--line);padding-top:24px}',
    '.jh-form{max-width:480px}',
    '.jh-form-row{margin-bottom:18px}',
    '.jh-label{display:block;font-size:13px;font-weight:600;margin-bottom:6px}',
    '.jh-input{width:100%;box-sizing:border-box;padding:8px 12px;border:1px solid var(--line);border-radius:6px;font-size:14px;background:var(--bg);color:var(--ink)}',
    '.jh-input:focus{outline:2px solid var(--accent,#0969da);border-color:transparent}',
    '.jh-select{padding:8px 12px;border:1px solid var(--line);border-radius:6px;font-size:14px;background:var(--bg);color:var(--ink)}',
    '.jh-radio-label{display:flex;align-items:baseline;gap:8px;font-size:13px;margin-bottom:8px;cursor:pointer;line-height:1.5}',
    '.jh-submit{margin-top:4px}',
    '</style>',
    '<div class="sw-page-content jh-home">',
      '<div class="jh-hdr">',
        '<div>',
          '<h1 class="jh-title">Journeys</h1>',
          '<p class="jh-sub">Guide a feature from idea to ready.</p>',
        '</div>',
        '<div class="jh-hdr-right">',
          '<span class="jh-profile-pill">◈ ' + escHtml(activeProfile) + '</span>',
          '<a href="/journey?new=1#jh-new" class="sw-btn sw-btn--primary">+ New feature</a>',
        '</div>',
      '</div>',
      '<section class="jh-section">',
        '<h2>' + (journeys.length > 0 ? 'Features (' + journeys.length + ')' : 'Features') + '</h2>',
        journeys.length > 0 ? cards : '<p class="jh-empty">No features yet — start one below.</p>',
      '</section>',
      '<section class="jh-new-section" id="jh-new"' + (showNewForm ? ' style="background:var(--accent-soft,#eaf1fb);padding:20px;border-radius:8px;margin-top:4px"' : '') + '>',
        '<h2>Start a new feature</h2>',
        '<form method="POST" action="/api/journey" class="jh-form">',
          _csrf.csrfField(data.csrfToken),
          '<div class="jh-form-row">',
            '<label class="jh-label" for="jh-fname">Feature name</label>',
            '<input id="jh-fname" class="jh-input" name="featureName" type="text" placeholder="e.g. Impact matrix tool" required' + (showNewForm ? ' autofocus' : '') + '>',
          '</div>',
          '<div class="jh-form-row">',
            '<label class="jh-label">Where are you starting from?</label>',
            '<label class="jh-radio-label"><input type="radio" name="startSkill" value="ideate"> Rough idea — explore the opportunity space first</label>',
            '<label class="jh-radio-label"><input type="radio" name="startSkill" value="discovery" checked> Formed idea — jump straight to discovery</label>',
          '</div>',
          profileField,
          mockScenarioField,
          '<button type="submit" class="sw-btn sw-btn--primary jh-submit">Start journey →</button>',
        '</form>',
      '</section>',
    '</div>',
    // ep1-s4: arrow-key navigation between stage-nav dots within one card's
    // progress row; Enter activates the focused dot (native <a> semantics
    // already handle Enter — this only adds the arrow-key focus move).
    '<script>(function(){',
      'document.addEventListener("keydown", function(e){',
        'if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;',
        'var active = document.activeElement;',
        'if (!active || !active.hasAttribute("data-stage-nav")) return;',
        'var group = active.closest(".jh-progress");',
        'if (!group) return;',
        'var navs = Array.prototype.slice.call(group.querySelectorAll("[data-stage-nav]"));',
        'var idx = navs.indexOf(active);',
        'if (idx === -1) return;',
        'var nextIdx = e.key === "ArrowRight" ? idx + 1 : idx - 1;',
        'if (nextIdx < 0 || nextIdx >= navs.length) return;',
        'e.preventDefault();',
        'navs[nextIdx].focus();',
      '});',
    '})()<\/script>'
  ].join('');
}

/**
 * GET /journey — journey home screen: list features, start new.
 */
async function handleGetJourney(req, res, _next, pool) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var _gjId = req.params && req.params.journeyId;
  if (_gjId) {
    var _gjJourney = _journeyStore.getJourney(_gjId);
    try { requireJourneyAccess(_gjJourney, req.session, POLICY.TENANT); }
    catch (err) {
      res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderShell({ title: 'Not found', bodyContent: '<p>Not found.</p>', user: { login: req.session.login || '' } }));
      return;
    }
  }
  var login      = req.session.login || '';
  var repoRoot   = getRepoRoot(req);
  var profiles   = _listProfiles(repoRoot);
  var activeProfile = _getActiveProfile(repoRoot);
  var journeys   = [];
  try { journeys = _journeyStore.listJourneys ? _journeyStore.listJourneys(repoRoot) : []; } catch (_) {}
  // Filter to current tenant when tenantId is set (all sessions after s0.2 deploy).
  // Migration grace: pre-s0.1 journeys have no tenantId on disk — include those whose
  // ownerId matches the current login (or no ownerId at all, for solo-mode history).
  // jlfc-s1: the grace clause below is time-bound to journeys created BEFORE
  // real tenancy support existed (commit 2c0fb7ca, 2026-06-29 -- this exact
  // filter's own introduction). A tenant-less journey created after that
  // point reflects a creation-path defect (e.g. a session that never
  // established a tenantId, such as automated test/CI activity), not
  // genuine pre-tenancy history, and must not be granted grace visibility
  // just because its ownerId happens to match the current user.
  var _tid   = req.session.tenantId;
  var _login = req.session.login;
  var _TENANCY_ROLLOUT_CUTOFF_MS = Date.parse('2026-06-29T00:00:00Z');
  if (_tid) {
    journeys = journeys.filter(function(j) {
      if (j.tenantId === _tid) return true;
      var _createdMs = j.createdAt ? Date.parse(j.createdAt) : NaN;
      var _isPreTenancyLegacy = j.tenantId == null && (isNaN(_createdMs) || _createdMs < _TENANCY_ROLLOUT_CUTOFF_MS);
      if (_isPreTenancyLegacy && (j.ownerId == null || j.ownerId === _login)) return true;
      return false;
    });
  }
  // pan-s1 (AC4): /journey is now the "no product" bucket -- products get
  // their own journeys list via their own page (/products/:id). Journeys
  // without a product remain a fully supported, non-error case (e.g.
  // solo/personal-project use), not disallowed by this filter.
  journeys = journeys.filter(function(j) { return j.productId == null; });
  if (_isPlatformSelfTenant(req)) {
    journeys = _mergeStateFeaturesIntoJourneyListFn(journeys, repoRoot); // ep1-s1
  }
  journeys.sort(function(a, b) { return (b.createdAt ? new Date(b.createdAt).toISOString() : '').localeCompare(a.createdAt ? new Date(a.createdAt).toISOString() : ''); });
  var showNewForm = !!(req.query && req.query.new === '1');
  // mgss-s1: optional ?mockScenario=<name> query param, threaded through as a
  // hidden form field (see _renderJourneyHome's own comment).
  var mockScenario = (req.query && typeof req.query.mockScenario === 'string') ? req.query.mockScenario.trim() : '';
  var body = _renderJourneyHome({ profiles: profiles, activeProfile: activeProfile, journeys: journeys, showNewForm: showNewForm, mockScenario: mockScenario, csrfToken: await _csrf.generateCsrfToken(req) });
  // d2: this page previously never computed/passed isAdmin at all (defaulted
  // to false even for a genuine, non-impersonating admin) -- wired here using
  // the same check as dashboard.js/settings.js (pas-s1: isOperator) so the
  // Admin credits nav entry and the impersonation banner (AC1/AC2/AC3) are
  // consistent across this page too, not just the two pages b2 originally wired.
  var isAdmin = isOperator(req.session); // pas-s1: gates the platform menu entries
  var imp = req.session.impersonation;
  var impersonation = (imp && imp.active && imp.target)
    ? { active: true, targetLogin: imp.target.login, targetTenantId: imp.target.tenantId, csrfToken: await _csrf.generateCsrfToken(req) }
    : null;
  // pan-s1: sidebar Products section, populated via the shared helper when a
  // pool is available (production wiring). Test callers that invoke this
  // handler without a pool (the vast majority of this file's existing test
  // coverage) skip this entirely -- no await is reached on that path, so the
  // handler still completes synchronously for them, matching prior behaviour.
  var navProducts, noProductJourneyCount;
  if (pool) {
    var navSummary = await _getProductsNavSummary(pool, _tid);
    navProducts = navSummary.products;
    noProductJourneyCount = navSummary.noProductJourneyCount;
  }
  var html = renderShell({
    title: 'Journeys',
    active: 'journey',
    bodyContent: body,
    user: { login: login },
    isAdmin: isAdmin,
    impersonation: impersonation,
    products: navProducts,
    activeProductId: null,
    noProductJourneyCount: noProductJourneyCount
  });
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

/**
 * POST /api/journey — create journey and start first skill session.
 * Form fields: featureName, startSkill (ideate|discovery), profileName
 */
async function handlePostJourney(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  try {
    var body        = await _readFormBody(req);
    var featureName = (body.featureName || '').trim();
    var startSkill  = body.startSkill === 'ideate' ? 'ideate' : 'discovery';
    var profileName = (body.profileName || '').trim() || _getActiveProfile(getRepoRoot(req));
    // bri-s3.2 AC4: optional test-only override so an E2E spec can force one
    // named stage in this journey to resolve via the mock gateway's 'failure'
    // fixture instead of 'success'. Only takes effect when the mock gateway
    // is enabled (NODE_ENV=test or MOCK_LLM_GATEWAY=true) — ignored otherwise,
    // so this field has zero effect in production.
    var e2eForceFailStage = (_mockLlmGateway.isMockGatewayEnabled() && body.e2eForceFailStage)
      ? String(body.e2eForceFailStage).trim()
      : null;
    // mgss-s1: journey-wide mock-gateway scenario override (see
    // _mockScenarioForStage's own comment) -- same gating as e2eForceFailStage.
    var e2eMockScenario = (_mockLlmGateway.isMockGatewayEnabled() && body.e2eMockScenario)
      ? String(body.e2eMockScenario).trim()
      : null;

    if (!featureName) {
      res.writeHead(303, { Location: '/journey?new=1#jh-new' });
      res.end();
      return;
    }

    // fstf-s1: operator's own saved timezone (si-s2's people.timezone),
    // falling back to UTC (today's prior behaviour) when unset/unresolvable
    // -- see modules/person-locale.js for why this is a plain fail-open
    // lookup, not a D37 adapter.
    var today       = await getTenantLocalDateString(_featureEditsPool, req.session.tenantId);
    var featureSlug = today + '-' + _slugify(featureName);
    var repoRoot    = getRepoRoot(req);

    // s2.1: pre-flight billing gate — check per-tenant journey cap before creation
    var _gateTenantId = req.session.tenantId;
    if (_gateTenantId) {
      var _allForCap  = [];
      try { _allForCap = _journeyStore.listJourneys ? _journeyStore.listJourneys(repoRoot) : []; } catch (_) {}
      var _tenantCount = _allForCap.filter(function(j) { return j.tenantId === _gateTenantId; }).length;
      var _capResult   = await _tenantPlan.checkJourneyCap(_gateTenantId, _tenantCount, repoRoot);
      if (!_capResult.allowed) {
        console.error('[journey-store] Journey limit reached for tenant ' + _gateTenantId + ' (cap=' + _capResult.cap + ')');
        res.writeHead(402, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(renderShell({
          title: 'Journey limit reached',
          bodyContent: '<div class="sw-page-content"><h1>Journey limit reached</h1><p>You have reached the maximum of ' + _capResult.cap + ' journey' + (_capResult.cap === 1 ? '' : 's') + ' for your account. This limit is tied to your plan, not your credits balance &mdash; contact the operator to increase it.</p><a href="/journey">Back to journeys</a></div>',
          user: { login: req.session.login || '' }
        }));
        return;
      }
    }

    // Create journey in memory + disk; persist ownerId + tenantId immediately so
    // they survive a server restart (setJourneyFields triggers the disk adapter write).
    var created = _journeyStore.createJourney(featureSlug, profileName);
    var journeyId = created.journeyId;
    _journeyStore.setJourneyFields(journeyId, {
      ownerId:  req.session.login    || null,
      tenantId: req.session.tenantId || null,
      e2eForceFailStage: e2eForceFailStage,
      e2eMockScenario: e2eMockScenario
    });
    _posthog.capture(req.session.login || journeyId, 'journey_created', {
      featureSlug:    featureSlug,
      productProfile: profileName,
      startSkill:     startSkill,
      tenantId:       req.session.tenantId || null
    }, { company: req.session.tenantId });
    // pla-s2: identify user and company group on journey creation
    if (req.session.login) {
      _posthog.identify(req.session.login, {
        $set: { login: req.session.login, tenantId: req.session.tenantId, role: req.session.role || 'user' }
      });
      _posthog.groupIdentify('company', req.session.tenantId, { name: req.session.tenantId });
    }

    // sdg.1: new-product selection → show strategy grounding modal before starting first skill
    if (body.newProduct === '1') {
      _journeyStore.setJourneyFields(journeyId, { pendingStartSkill: startSkill });
      res.writeHead(303, { Location: '/journey/' + encodeURIComponent(journeyId) + '/reference-modal' });
      res.end();
      return;
    }

    // Session path under artefacts so reference/ folder is discovered by buildSystemPrompt
    var sid         = crypto.randomUUID();
    var sessionPath = path.join(repoRoot, 'artefacts', featureSlug, 'sessions', sid);

    getRegisterHtmlSession()(sid, sessionPath, startSkill, {
      productProfile: profileName,
      featureSlug:    featureSlug,
      mockScenarioName: _mockScenarioForStage({ e2eForceFailStage: e2eForceFailStage, e2eMockScenario: e2eMockScenario }, startSkill)
    });
    getLinkSessionToJourney()(sid, journeyId);
    if (_journeyStore.setActiveSession) {
      _journeyStore.setActiveSession(journeyId, sid, startSkill);
    }
    // Mark stage active on disk
    try { _journeyDisk.updateStage(featureSlug, startSkill, { status: 'active', sessionId: sid }, repoRoot); } catch (_) {}

    res.writeHead(303, { Location: '/skills/' + encodeURIComponent(startSkill) + '/sessions/' + sid + '/chat' });
    res.end();
  } catch (err) {
    var errBody = [
      '<div class="sw-page-content">',
      '<h1>Error starting journey</h1>',
      '<p>' + escHtml(err.message || 'An unexpected error occurred.') + '</p>',
      '<a href="/journey">Try again</a>',
      '</div>'
    ].join('');
    res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Error', bodyContent: errBody }));
  }
}

/**
 * alrf-s10 — DELETE /api/journey/:journeyId: hard-delete a journey (and all
 * its artefact rows) entirely. Requested by the operator specifically to
 * clean up stale/corrupted staging data (e.g. features whose artefacts were
 * mis-recorded under the mock-fixture-feature slug before alrf-s8's fix).
 * Tenant-scoped: a journey belonging to a different tenant, or a journey
 * that doesn't exist at all, both return 404 -- never 403 -- matching the
 * existing FORBIDDEN-vs-NOT_FOUND policy used elsewhere in this codebase
 * (routes/products.js's handleDeleteProduct), so a cross-tenant probe can't
 * distinguish "not yours" from "doesn't exist." Hard delete, wuce-side data
 * only -- never a GitHub API call, never touches a connected repo.
 * @param {object} req
 * @param {object} res
 */
async function handleDeleteJourney(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'NOT_AUTHENTICATED' }));
    return;
  }
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;

  var journeyId = req.params && req.params.journeyId;
  var journey = journeyId ? _journeyStore.getJourney(journeyId) : null;
  var tenantId = req.session.tenantId;
  if (!journey || (journey.tenantId && journey.tenantId !== tenantId)) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'not found' }));
    return;
  }

  var result = await _journeyStore.deleteJourney(journeyId);

  console.info(JSON.stringify({
    event: 'journey_deleted',
    journeyId: journeyId,
    featureSlug: journey.featureSlug || null,
    tenantId: tenantId || null,
    deletedBy: req.session.login || null,
    timestamp: new Date().toISOString()
  }));

  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ deleted: !!(result && result.deleted) }));
}

// ---------------------------------------------------------------------------
// Step 5 — Artefact review panel
// ---------------------------------------------------------------------------

/**
 * Minimal markdown → safe HTML renderer for artefact review.
 * Processes line-by-line; escapes content before applying markdown patterns.
 * @param {string} text
 * @returns {string}
 */
function _renderMarkdown(text) {
  if (!text) return '';
  var lines = text.split('\n');
  var out = [];
  var inCode = false;
  var inList = false;
  var listTag = 'ul';

  function closeList() {
    if (inList) { out.push('</' + listTag + '>'); inList = false; }
  }

  for (var i = 0; i < lines.length; i++) {
    var raw = lines[i];

    if (/^```/.test(raw)) {
      if (inCode) {
        out.push('</code></pre>');
        inCode = false;
      } else {
        closeList();
        out.push('<pre class="sr-pre"><code>');
        inCode = true;
      }
      continue;
    }
    if (inCode) { out.push(escHtml(raw)); continue; }

    var l = escHtml(raw);
    l = l.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    l = l.replace(/\*([^*\s][^*]*[^*\s]|[^*\s])\*/g, '<em>$1</em>');
    l = l.replace(/`([^`]+)`/g, '<code class="sr-code">$1</code>');

    if (/^### /.test(l)) { closeList(); out.push('<h3 class="sr-h3">' + l.slice(4) + '</h3>'); continue; }
    if (/^## /.test(l))  { closeList(); out.push('<h2 class="sr-h2">' + l.slice(3) + '</h2>'); continue; }
    if (/^# /.test(l))   { closeList(); out.push('<h1 class="sr-h1">' + l.slice(2) + '</h1>'); continue; }

    if (/^---+$/.test(raw) || /^\*\*\*+$/.test(raw)) { closeList(); out.push('<hr class="sr-hr">'); continue; }

    if (/^- /.test(l)) {
      if (!inList || listTag !== 'ul') { closeList(); out.push('<ul class="sr-list">'); inList = true; listTag = 'ul'; }
      out.push('<li>' + l.slice(2) + '</li>');
      continue;
    }
    if (/^\d+\. /.test(l)) {
      if (!inList || listTag !== 'ol') { closeList(); out.push('<ol class="sr-list">'); inList = true; listTag = 'ol'; }
      out.push('<li>' + l.replace(/^\d+\. /, '') + '</li>');
      continue;
    }

    if (l.trim() === '') { closeList(); out.push(''); continue; }

    closeList();
    out.push('<p class="sr-p">' + l + '</p>');
  }
  closeList();
  if (inCode) out.push('</code></pre>');
  return out.join('\n');
}

/**
 * GET /journey/:journeyId/stage-review
 * Shows the completed artefact from the active session for review before gate-confirm.
 */
async function handleGetStageReview(req, res, pool) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  if (!journey) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Not Found', bodyContent: '<div class="sw-page-content"><p>Journey not found.</p><a href="/journey">Back to journeys</a></div>', user: { login: req.session.login || '' } }));
    return;
  }

  var session = getGetHtmlSession()(journey.activeSessionId);
  if (!session) {
    // aslr-s1: genuinely missing -- route through the existing resume
    // endpoint for full recovery (Redis restore or a fresh session).
    res.writeHead(302, { Location: '/journey/' + encodeURIComponent(journey.featureSlug) + '/resume' });
    res.end();
    return;
  }
  if (!session.done || !session.artefactContent) {
    // adsr-s1: exists but not ready for review yet -- link directly to it.
    // Do NOT route through /resume here: handleGetJourneyResume always
    // starts a FRESH session for a done predecessor, which would be wrong
    // for this "not done yet" case anyway, and even for a done-but-no-
    // artefact edge case would needlessly discard a session that already
    // exists and is perfectly safe to view directly (kcrs-s1 precedent).
    res.writeHead(302, { Location: '/skills/' + encodeURIComponent(session.skillName || journey.activeSkill || 'discovery') + '/sessions/' + encodeURIComponent(journey.activeSessionId) + '/chat' });
    res.end();
    return;
  }

  var skillName  = session.skillName || journey.activeSkill || '';
  var stageMeta  = STAGE_META.find(function(s) { return s.id === skillName; });
  var stageLabel = stageMeta ? (stageMeta.num + '. ' + stageMeta.label) : skillName;
  var nextStage  = _journeyStore.getNextStage(skillName);
  var nextMeta   = nextStage ? STAGE_META.find(function(s) { return s.id === nextStage; }) : null;
  var nextLabel  = nextMeta ? (nextMeta.num + '. ' + nextMeta.label) : (nextStage || 'complete');

  // Stage navigator strip
  var _doneSet = new Set((journey.completedStages || []).map(function(s) { return s.skillName; }));
  var _flaggedSet = new Set(journey.flaggedStages || []);
  var _stepsHtml = STAGE_META.map(function(s) {
    var isDone = _doneSet.has(s.id);
    var isActive = s.id === skillName;
    var isFlagged = _flaggedSet.has(s.id);
    var cls = (isDone ? 'sn-step--done' : isActive ? 'sn-step--active' : 'sn-step--pending') + (isFlagged ? ' sn-step--flagged' : '');
    var icon = isDone ? '●' : isActive ? '▶' : '○';
    return '<li class="sn-step ' + cls + '">' +
      '<span class="sn-num">' + escHtml(String(s.num)) + '</span>' +
      '<span class="sn-label">' + escHtml(s.label) + '</span>' +
      '<span class="sn-icon" aria-hidden="true">' + icon + '</span>' +
      (isFlagged ? '<span class="sn-flag-marker">⚑ May need review</span>' : '') +
      '</li>';
  }).join('');
  var navigatorHtml = [
    '<style>',
    '.sn-bar{display:flex;align-items:center;padding:0 16px;border-bottom:1px solid var(--line);background:var(--surface);overflow-x:auto;gap:0}',
    '.sn-feature{font-size:11px;font-weight:600;color:var(--muted);padding:0 12px 0 4px;border-right:1px solid var(--line);white-space:nowrap;margin-right:4px}',
    '.sn-steps{display:flex;list-style:none;margin:0;padding:0;gap:0}',
    '.sn-step{display:flex;align-items:center;gap:5px;padding:7px 11px;font-size:12px;white-space:nowrap;border-right:1px solid var(--line);color:var(--muted)}',
    '.sn-step:last-child{border-right:none}',
    '.sn-num{font-weight:700;font-size:10px;opacity:0.6}',
    '.sn-icon{font-size:9px}',
    '.sn-step--done{color:var(--ink);opacity:0.75}',
    '.sn-step--done .sn-icon{color:#2da44e}',
    '.sn-step--active{background:var(--accent-soft,#eaf1fb);color:var(--ink);font-weight:600}',
    '.sn-step--active .sn-icon{color:var(--accent,#0969da)}',
    '.sn-step--pending{opacity:0.4}',
    '</style>',
    '<nav class="sn-bar" aria-label="Journey stages">',
      '<span class="sn-feature">' + escHtml(journey.featureSlug || '') + '</span>',
      '<ul class="sn-steps">' + _stepsHtml + '</ul>' + require('../modules/work-status').statusLink(journeyId),
    '</nav>'
  ].join('');

  var artefactHtml  = _renderMarkdown(session.artefactContent);
  var featureName   = escHtml((journey.featureSlug || '').replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/-/g, ' '));
  var safeJourneyId = escHtml(journeyId);
  var chatUrl = '/skills/' + encodeURIComponent(skillName) + '/sessions/' + encodeURIComponent(journey.activeSessionId || '') + '/chat';

  var body = [
    '<style>',
    '.sr-page{max-width:740px;margin:0 auto;padding:24px 24px 120px}',
    '.sr-eyebrow{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:0 0 6px}',
    '.sr-title{font-size:20px;font-weight:700;margin:0 0 4px}',
    '.sr-sub{font-size:13px;color:var(--muted);margin:0 0 24px}',
    '.sr-paper{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:32px 36px;margin-bottom:24px;line-height:1.7;overflow-wrap:break-word}',
    '.sr-h1{font-size:20px;font-weight:700;margin:1.4em 0 0.5em;border-bottom:1px solid var(--line);padding-bottom:6px}',
    '.sr-h1:first-child,.sr-paper>:first-child{margin-top:0}',
    '.sr-h2{font-size:16px;font-weight:600;margin:1.2em 0 0.4em}',
    '.sr-h3{font-size:14px;font-weight:600;margin:1em 0 0.3em;color:var(--ink)}',
    '.sr-p{margin:0.6em 0;font-size:14px;color:var(--ink)}',
    '.sr-list{margin:0.4em 0 0.4em 1.4em;padding:0;font-size:14px}',
    '.sr-list li{margin-bottom:0.3em}',
    '.sr-hr{border:none;border-top:1px solid var(--line);margin:1.2em 0}',
    '.sr-pre{background:var(--line-2,#f6f8fa);border:1px solid var(--line);border-radius:6px;padding:14px 16px;overflow-x:auto;margin:0.8em 0;font-size:12px;line-height:1.5;font-family:var(--mono)}',
    '.sr-code{background:var(--line-2,#f6f8fa);border:1px solid var(--line);border-radius:3px;padding:1px 5px;font-size:12px;font-family:var(--mono)}',
    '.sr-confirm-bar{position:fixed;bottom:0;left:0;right:0;background:var(--bg);border-top:1px solid var(--line);padding:14px 24px;display:flex;align-items:center;gap:14px;z-index:100;box-shadow:0 -2px 8px rgba(0,0,0,.06)}',
    '.sr-confirm-hint{font-size:13px;color:var(--muted);flex:1;min-width:0}',
    '</style>',
    navigatorHtml,
    '<div class="sr-page">',
      '<p class="sr-eyebrow">' + escHtml(stageLabel) + ' — artefact review</p>',
      '<h1 class="sr-title">' + featureName + '</h1>',
      '<p class="sr-sub">Review the artefact below, then confirm to advance to <strong>' + escHtml(nextLabel) + '</strong>. Or go back to continue the conversation.</p>',
      '<article class="sr-paper">',
        artefactHtml,
      '</article>',
    '</div>',
    '<div class="sr-confirm-bar">',
      '<a href="' + escHtml(chatUrl) + '" class="sw-btn" style="border:1px solid var(--line);flex-shrink:0">← Back to session</a>',
      '<span class="sr-confirm-hint">Confirming saves this artefact and opens the next stage.</span>',
      '<form method="POST" action="/api/journey/' + safeJourneyId + '/gate-confirm" style="margin:0;flex-shrink:0">',
        _csrf.csrfField(await _csrf.generateCsrfToken(req)),
        '<button type="submit" class="sw-btn sw-btn--primary">Confirm &amp; continue to ' + escHtml(nextLabel) + ' &#x2192;</button>',
      '</form>',
    '</div>'
  ].join('');

  var html = await _renderShellWithNav(pool, req.session.tenantId, { title: 'Review: ' + stageLabel, bodyContent: body, user: { login: req.session.login || '' }, active: 'journey' });
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

/**
 * GET /journey/:journeyId/stage/:stageName — read-only view of a completed stage artefact.
 * Supports ?edit=true to switch to inline edit mode.
 * POST /api/journey/:journeyId/stage/:stageName/artefact — save edited artefact content to disk.
 */
async function handleGetJourneyStageView(req, res, pool) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var stageName = req.params && req.params.stageName;
  var journey = _journeyStore.getJourney(journeyId);
  try { requireJourneyAccess(journey, req.session, POLICY.TENANT); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Not Found', bodyContent: '<div class="sw-page-content"><p>Not found.</p><a href="/journey">Back</a></div>', user: { login: req.session.login || '' } }));
    return;
  }

  // Find the completed stage entry in store
  var storeStage = (journey.completedStages || []).find(function(s) { return s.skillName === stageName; });
  var repoRoot = getRepoRoot(req);

  // Extract cost/model — prefer in-memory, fall back to disk (populated after server restart)
  var _stageCostUsd = (storeStage && storeStage.costUsd != null) ? storeStage.costUsd : null;
  var _stageModel   = (storeStage && storeStage.model) ? storeStage.model : null;
  if (_stageCostUsd == null) {
    var _djCost = null;
    try { _djCost = _journeyDisk.loadJourney(journey.featureSlug, repoRoot); } catch (_) {}
    if (_djCost && _djCost.stages && _djCost.stages[stageName]) {
      _stageCostUsd = _djCost.stages[stageName].costUsd != null ? _djCost.stages[stageName].costUsd : null;
      _stageModel   = _djCost.stages[stageName].model || null;
    }
  }
  var _stageModelShort = _stageModel ? _stageModel.replace(/^claude-/, '').replace(/-\d{4}-\d{2}-\d{2}$/, '') : null;

  // Resolve artefact path: prefer store, fall back to disk journey
  var artefactRelPath = (storeStage && storeStage.artefactPath) || null;
  if (!artefactRelPath) {
    var dj = null;
    try { dj = _journeyDisk.loadJourney(journey.featureSlug, repoRoot); } catch (_) {}
    if (dj && dj.stages && dj.stages[stageName]) {
      artefactRelPath = dj.stages[stageName].artefactPath || null;
    }
  }

  if (!artefactRelPath) {
    // Stage exists but has no artefact yet — redirect to current chat.
    // adsr-s1: link directly to the active session if it still exists in
    // memory (done or not) -- only fall through to /resume when it doesn't
    // exist at all, matching kcrs-s1's precedent in handleGetJourneyById.
    var _noArtefactSession = journey.activeSessionId ? getGetHtmlSession()(journey.activeSessionId) : null;
    var _noArtefactLocation = _noArtefactSession
      ? '/skills/' + encodeURIComponent(_noArtefactSession.skillName || journey.activeSkill || 'discovery') + '/sessions/' + encodeURIComponent(journey.activeSessionId) + '/chat'
      : '/journey/' + encodeURIComponent(journey.featureSlug) + '/resume';
    res.writeHead(302, { Location: _noArtefactLocation });
    res.end();
    return;
  }

  var artefactContent = '';
  var artefactAbsPath = path.resolve(path.join(repoRoot, artefactRelPath));
  try { artefactContent = fs.readFileSync(artefactAbsPath, 'utf8'); } catch (_) {}

  // jspf-s1: Postgres fallback, checked before the git-fallback below.
  // Postgres is faster (no external API call) and needs no connected repo,
  // so checking it first is strictly better than the old disk -> git order.
  // Only consulted when disk already came back empty (disk stays
  // authoritative when it has content); the git-fallback below only runs
  // if this also comes back empty.
  if (!artefactContent) {
    artefactContent = await resolveArtefactFromDiskOrPg(repoRoot, artefactRelPath, journeyId, stageName);
  }

  // das-s1 (AC3/AC5): git-fallback when the local file is missing (e.g.
  // post-redeploy on a SaaS deployment with no persistent volume) -- fetches
  // the same content from the product's connected repo instead of showing
  // "No artefact content found." A repo-less product (ExportNotFoundError --
  // no linked product, or no repo connected) falls through unchanged to
  // today's existing default message below (no regression for that case).
  // When a repo IS connected but the git fetch also fails, _dasFetchFailed
  // drives a distinct, honest "could not be retrieved" message (AC5) rather
  // than the generic default -- so operators can tell "never had a repo"
  // apart from "this specific fetch failed."
  //
  // anvf-s1: a 404 from fetchArtefact (ArtefactNotFoundError) means the
  // artefact genuinely does not exist yet -- e.g. a brand-new feature with
  // no stage ever completed -- which is expected, not a failure. Only a
  // real problem (ArtefactFetchError -- network error or non-404 API
  // response) should set _dasFetchFailed. Checked by class (instanceof),
  // never by message text, so this can't be fooled by an unrelated error
  // that happens to mention "not found".
  var _dasFetchFailed = false;
  if (!artefactContent) {
    try {
      var _dasOwnerRepo = await require('../adapters/export-data-source').ownerRepoForFeature(journey.featureSlug, req.session.accessToken);
      try {
        artefactContent = await require('../adapters/artefact-fetcher').fetchArtefact(journey.featureSlug, stageName, req.session.accessToken, _dasOwnerRepo);
      } catch (_dasFetchErr) {
        if (!(_dasFetchErr instanceof require('../adapters/artefact-fetcher').ArtefactNotFoundError)) {
          _dasFetchFailed = true;
        }
      }
    } catch (_dasResolveErr) {
      // No connected repo (or no linked product) -- leave artefactContent
      // empty; falls through to the existing default message untouched.
    }
  }
  var _dasArtefactMissingMessage = _dasFetchFailed
    ? 'Artefact content could not be retrieved from local storage or the connected repository.'
    : 'No artefact content found.';

  // Parse ?edit from URL
  var url = req.url || '';
  var isEdit = url.indexOf('edit=true') !== -1 || (req.query && req.query.edit === 'true');

  // dsh-s3 (AC1/AC2): fetch this stage's durable conversation turns, via
  // dsh-s2's shared tenant-scoped read function. Skipped entirely in edit
  // mode -- AC3's existing inline edit flow never needs them, so skipping
  // keeps that path at today's exact latency (no added ~200ms read).
  var _dshTurns = null;
  if (!isEdit) {
    try { _dshTurns = await _getTurnsForStageFn(journeyId, stageName, req.session); }
    catch (_) { _dshTurns = null; }
  }
  // AC1 fires only when turns are a genuinely non-empty array and we are not
  // editing; AC2 (null, or an empty array -- e.g. a stage completed before
  // this feature shipped) and the isEdit case both fall through unchanged
  // to today's existing artefact-only rendering below.
  var _useChatSplit = !isEdit && Array.isArray(_dshTurns) && _dshTurns.length > 0;

  // drh-s1: recover any diagrams the live session generated (emitted as
  // ---CANVAS-JSON:...--- markers during the conversation itself, saved
  // unstripped in durable turn content) so they render here too, not just
  // on the live chat page. #canvas-panel already exists unconditionally in
  // this view's artefact-pane layout (chat-view.js's non-ideate branch,
  // which every stage -- including a renamed 'ideate-history' -- routes
  // through); the gap was purely that nothing loaded mermaid.js or
  // populated it for this read-only view.
  var _drhSkills = require('./skills');
  var _historyCanvasBlocks = _useChatSplit ? _drhSkills.extractCanvasBlocksFromTurns(_dshTurns) : [];
  var _historyDiagramScriptsHtml = _historyCanvasBlocks.length
    ? '<script src="/vendor/mermaid.min.js"></script>' + _drhSkills.buildReadOnlyCanvasScript(_historyCanvasBlocks)
    : '';

  var stageMeta = STAGE_META.find(function(s) { return s.id === stageName; });
  var stageLabel = stageMeta ? (stageMeta.num + '. ' + stageMeta.label) : stageName;
  var safeJourneyId = escHtml(journeyId);
  var featureName = escHtml((journey.featureSlug || '').replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/-/g, ' '));

  // Navigator bar — done stages are clickable, active stage links back to chat
  var _doneSet = new Set((journey.completedStages || []).map(function(s) { return s.skillName; }));
  var _flaggedSet = new Set(journey.flaggedStages || []);
  var _activeSkill = journey.activeSkill;
  var _activeSid = journey.activeSessionId || '';
  var _stepsHtml = STAGE_META.map(function(s) {
    var isDone = _doneSet.has(s.id);
    var isActive = s.id === _activeSkill;
    var isViewing = s.id === stageName;
    var isFlagged = _flaggedSet.has(s.id);
    var cls = (isViewing ? 'sn-step--viewing' : isDone ? 'sn-step--done' : isActive ? 'sn-step--active' : 'sn-step--pending') + (isFlagged ? ' sn-step--flagged' : '');
    var icon = isDone || isViewing ? '●' : isActive ? '▶' : '○';
    var inner = '<span class="sn-num">' + escHtml(String(s.num)) + '</span>' +
      '<span class="sn-label">' + escHtml(s.label) + '</span>' +
      '<span class="sn-icon" aria-hidden="true">' + icon + '</span>' +
      // res-s4 (AC1, Accessibility NFR): text label, not colour alone.
      (isFlagged ? '<span class="sn-flag-marker">⚑ May need review</span>' : '');
    if (isDone) {
      // res-s1: link directly to a live session when one exists for this
      // specific completed stage (any stage, not just the active one, and
      // including the stage currently being statically viewed here -- so
      // that stage's own step-nav item offers a way into the live
      // conversation too, not just other stages' entries); otherwise link
      // to the reopen route, which creates a fresh session with this
      // stage's own artefact injected as priorArtefacts.
      var _doneStageEntry = (journey.completedStages || []).find(function(cs) { return cs.skillName === s.id; });
      var _doneStageSession = _doneStageEntry && _doneStageEntry.sessionId ? getGetHtmlSession()(_doneStageEntry.sessionId) : null;
      var _doneStageHref = _doneStageSession
        ? '/skills/' + encodeURIComponent(_doneStageSession.skillName || s.id) + '/sessions/' + encodeURIComponent(_doneStageEntry.sessionId) + '/chat'
        : '/journey/' + safeJourneyId + '/stage/' + encodeURIComponent(s.id) + '/reopen';
      return '<li class="sn-step ' + cls + '"><a href="' + _doneStageHref + '" class="sn-step-link">' + inner + '</a></li>';
    }
    if (isActive) {
      // aslr-s1 / adsr-s1: if the active session still exists in memory
      // (done or not), link directly to it -- safe and idempotent, and
      // critically avoids handleGetJourneyResume's own deliberate contract
      // of always starting a FRESH session for a done predecessor (see its
      // comment above, and kcrs-s1's identical precedent in
      // handleGetJourneyById below). Only fall through to /resume when the
      // session doesn't exist in memory at all -- that's the real dead-end
      // aslr-s1 fixed, and /resume's fresh-session/Redis-restore fallback is
      // exactly right for that case.
      var _activeSession = _activeSid ? getGetHtmlSession()(_activeSid) : null;
      var _activeHref = _activeSession
        ? '/skills/' + encodeURIComponent(_activeSession.skillName || _activeSkill) + '/sessions/' + encodeURIComponent(_activeSid) + '/chat'
        : '/journey/' + encodeURIComponent(journey.featureSlug) + '/resume';
      return '<li class="sn-step ' + cls + '"><a href="' + _activeHref + '" class="sn-step-link">' + inner + '</a></li>';
    }
    return '<li class="sn-step ' + cls + '">' + inner + '</li>';
  }).join('');

  var navigatorHtml = [
    '<style>',
    '.sn-bar{display:flex;align-items:center;padding:0 16px;border-bottom:1px solid var(--line);background:var(--surface);overflow-x:auto;gap:0;flex-shrink:0}',
    '.sn-feature{font-size:11px;font-weight:600;color:var(--muted);padding:0 12px 0 4px;border-right:1px solid var(--line);white-space:nowrap;margin-right:4px}',
    '.sn-steps{display:flex;list-style:none;margin:0;padding:0;gap:0}',
    '.sn-step{display:flex;align-items:center;gap:5px;padding:0;font-size:12px;white-space:nowrap;border-right:1px solid var(--line);color:var(--muted)}',
    '.sn-step:last-child{border-right:none}',
    '.sn-step-link{display:flex;align-items:center;gap:5px;padding:7px 11px;color:inherit;text-decoration:none;width:100%}',
    '.sn-step-link:hover{background:var(--line-2,#f6f8fa)}',
    '.sn-step>span{padding:7px 11px}',
    '.sn-num{font-weight:700;font-size:10px;opacity:0.6}',
    '.sn-icon{font-size:9px}',
    '.sn-step--done{color:var(--ink);opacity:0.75}',
    '.sn-step--done .sn-icon{color:#2da44e}',
    '.sn-step--viewing{color:var(--ink);font-weight:600;background:var(--line-2,#f6f8fa)}',
    '.sn-step--viewing .sn-icon{color:#2da44e}',
    '.sn-step--active{background:var(--accent-soft,#eaf1fb);color:var(--ink);font-weight:600}',
    '.sn-step--active .sn-step-link{font-weight:600}',
    '.sn-step--active .sn-icon{color:var(--accent,#0969da)}',
    '.sn-step--pending{opacity:0.4}',
    '</style>',
    '<nav class="sn-bar" aria-label="Journey stages">',
      '<a href="/journey" class="sn-feature" style="text-decoration:none;color:var(--muted)">' + escHtml(journey.featureSlug || '') + '</a>',
      '<ul class="sn-steps">' + _stepsHtml + '</ul>' + require('../modules/work-status').statusLink(journeyId),
    '</nav>'
  ].join('');

  var artefactHtml  = _renderMarkdown(artefactContent);
  var saveUrl = '/api/journey/' + safeJourneyId + '/stage/' + encodeURIComponent(stageName) + '/artefact';
  // aslr-s1 / adsr-s1: same existence-check-first pattern as the isActive
  // step-nav branch above -- link directly to the active session if it still
  // exists in memory (done or not), only falling through to /resume when it
  // doesn't exist at all.
  var _currentChatSession = _activeSid ? getGetHtmlSession()(_activeSid) : null;
  var currentChatUrl = _currentChatSession
    ? '/skills/' + encodeURIComponent(_currentChatSession.skillName || _activeSkill) + '/sessions/' + encodeURIComponent(_activeSid) + '/chat'
    : (_activeSid ? '/journey/' + encodeURIComponent(journey.featureSlug) + '/resume' : '/journey');

  var body;
  if (_useChatSplit) {
    // AC1 (dsh-s3): historical chat-left / artefact-right split view.
    // Reuses the exact turns->priorQA pairing convention from
    // routes/skills.js's _renderChatPage (lines ~2380-2395): consume
    // assistant+user pairs together; a lone user turn (no preceding
    // assistant) falls back to an empty-question answer. rht-s1: a
    // trailing assistant turn with no following reply is NOT dropped --
    // this route is only ever reached for an already-completed stage (see
    // the !artefactRelPath redirect above), so a lone trailing assistant
    // turn is the skill's genuine final recorded message, not a "still
    // awaiting an answer" state. readOnly:true (passed to renderChat
    // below) already fully suppresses any interactive "type your answer"
    // affordance regardless of turn content, so displaying this turn's
    // content here is safe and shows the real historical record instead
    // of silently discarding it. Placed in `question` (not `answer`) so
    // chat-view.js's renderChat attributes it to the Skill avatar, not
    // "You" -- putting assistant content in `answer` would misattribute
    // the skill's own message to the operator.
    var _priorQA = [];
    for (var _dshI = 0; _dshI < _dshTurns.length; _dshI++) {
      var _dshTurn = _dshTurns[_dshI];
      if (_dshTurn.role === 'assistant') {
        var _dshNext = _dshTurns[_dshI + 1];
        if (_dshNext && _dshNext.role === 'user') {
          _priorQA.push({ question: _dshTurn.content, answer: _dshNext.content, modelResponse: '' });
          _dshI++;
        } else {
          _priorQA.push({ question: _dshTurn.content, answer: '', modelResponse: '' });
        }
      } else if (_dshTurn.role === 'user') {
        _priorQA.push({ question: '', answer: _dshTurn.content, modelResponse: '' });
      }
    }

    // renderChat's non-ideate right pane never reads an artefact field on
    // its own -- on the live chat page it's populated client-side via an
    // SSE pump this read-only view has no equivalent of. Pass the same
    // pre-rendered artefactHtml the artefact-only view already computes
    // below so the right pane shows real content, not the "will appear
    // here" placeholder (see chat-view.js's data.artefactContent doc).
    // A completed 'ideate' stage is deliberately NOT passed through as
    // skillName: renderChat's right pane branches to a 3-panel
    // Conditions/Assumptions/Canvas layout when skillName === 'ideate',
    // which needs live lens/assumption state this durable-turns view does
    // not have -- renaming forces the single-artefact-pane branch this
    // story's AC1 actually asks for.
    var _chatBodyHtml = renderChat({
      skillName: stageName === 'ideate' ? 'ideate-history' : stageName,
      skillLabel: stageMeta ? stageMeta.label : stageName,
      featureSlug: journey.featureSlug || '',
      sessionId: '',
      questionIndex: _priorQA.length,
      totalQuestions: _priorQA.length,
      currentQuestion: '',
      priorQA: _priorQA,
      draftSections: [],
      pendingConfirmation: false,
      readOnly: true,
      userInitial: (req.session.login || 'M').charAt(0).toUpperCase(),
      modelLabel: _stageModelShort || null,
      artefactContent: artefactHtml || '<p style="margin:0;font-size:12px;color:var(--muted);padding:16px 20px">' + escHtml(_dasArtefactMissingMessage) + '</p>'
    });

    body = [
      '<style>',
      '.sv-split-wrap{padding:16px 16px 24px}',
      '.sv-split-eyebrow{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:0 0 6px}',
      '.sv-split-title{font-size:18px;font-weight:700;margin:0}',
      '</style>',
      navigatorHtml,
      '<div class="sv-split-wrap">',
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px">',
          '<div>',
            '<p class="sv-split-eyebrow">' + escHtml(stageLabel) + ' — historical conversation</p>',
            '<h1 class="sv-split-title">' + featureName + '</h1>',
          '</div>',
          '<div style="display:flex;gap:8px;flex-shrink:0">',
            '<a href="' + escHtml(currentChatUrl) + '" class="sw-btn" style="border:1px solid var(--line);font-size:13px">← Current stage</a>',
            '<a href="/journey/' + safeJourneyId + '/stage/' + encodeURIComponent(stageName) + '?edit=true" class="sw-btn sw-btn--primary" style="font-size:13px">Edit artefact</a>',
          '</div>',
        '</div>',
        _chatBodyHtml,
      '</div>',
      _historyDiagramScriptsHtml
    ].join('');
  } else {
  var mainPanel;
  if (isEdit) {
    mainPanel = [
      '<form method="POST" action="' + escHtml(saveUrl) + '" style="margin:0">',
        '<textarea name="content" class="sv-textarea" style="width:100%;box-sizing:border-box;min-height:420px;padding:24px;border:none;outline:none;font-family:var(--mono);font-size:13px;line-height:1.65;resize:vertical;background:var(--surface);color:var(--ink)">' + escHtml(artefactContent) + '</textarea>',
        '<div class="sv-edit-bar" style="display:flex;align-items:center;gap:10px;padding:10px 14px;border-top:1px solid var(--line);background:var(--surface)">',
          '<button type="submit" class="sw-btn sw-btn--primary" style="font-size:13px">Save changes</button>',
          '<a href="/journey/' + safeJourneyId + '/stage/' + encodeURIComponent(stageName) + '" class="sw-btn" style="font-size:13px;border:1px solid var(--line)">Cancel</a>',
          '<span style="font-size:12px;color:var(--muted);margin-left:auto">' + escHtml(artefactRelPath) + '</span>',
        '</div>',
      '</form>',
      '<script src="/public/artefact-edit-merge.js"></script>'
    ].join('');
  } else if (stageName === 'definition') {
    var _svArtJson = JSON.stringify(artefactContent).replace(/<\/script/gi, '<\\/script');
    mainPanel = [
      '<style>',
      '.dm-canvas{padding:12px 16px}',
      '.dm-hdr{display:flex;align-items:center;gap:8px;margin-bottom:14px;flex-wrap:wrap}',
      '.dm-count{font-size:11px;color:var(--muted);font-weight:500}',
      '.dm-badge{background:var(--accent-soft,#eaf1fb);color:var(--accent-ink,#1d4ed8);font-size:10px;font-weight:600;padding:2px 9px;border-radius:10px;text-transform:uppercase;letter-spacing:0.4px}',
      '.dm-epic{margin-bottom:20px}',
      '.dm-epic-hd{display:flex;align-items:center;gap:7px;padding:5px 0;border-bottom:2px solid var(--accent,#2563eb);margin-bottom:10px;width:100%;background:none;border-left:none;border-right:none;border-top:none;font-family:inherit;cursor:pointer;text-align:left}',
      '.dm-epic-hd:hover .dm-epic-name{text-decoration:underline}',
      '.dm-epic-tag{font-size:10px;font-weight:700;background:var(--accent,#2563eb);color:#fff;border-radius:4px;padding:1px 7px;flex-shrink:0}',
      '.dm-epic-name{font-size:12px;font-weight:600;color:var(--ink);flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.dm-epic-count{font-size:10px;color:var(--muted);flex-shrink:0;background:var(--line-2);padding:1px 6px;border-radius:10px;white-space:nowrap}',
      '.dm-cards{display:flex;flex-wrap:wrap;gap:6px}',
      '.dm-card{cursor:pointer;border:1px solid var(--line);border-radius:8px;padding:8px 10px;background:var(--surface);text-align:left;min-width:96px;max-width:144px;display:flex;flex-direction:column;gap:3px;font-family:inherit;line-height:1;transition:border-color 0.15s,box-shadow 0.15s}',
      '.dm-card:hover{border-color:var(--accent,#2563eb);box-shadow:0 2px 7px rgba(0,0,0,.09)}',
      '.dm-card-id{font-size:9px;font-weight:700;font-family:var(--mono);color:var(--muted);text-transform:uppercase;letter-spacing:0.3px}',
      '.dm-card-title{font-size:11px;font-weight:500;color:var(--ink);line-height:1.35;margin:2px 0}',
      '.dm-cx{font-size:9px;font-weight:600;margin-top:2px}',
      '.dm-cx--l{color:#2da44e}.dm-cx--m{color:#ca8a04}.dm-cx--h{color:#dc2626}',
      '.dm-empty{padding:24px 16px;font-size:13px;color:var(--muted);font-style:italic}',
      '.dm-modal{display:none;position:fixed;top:0;left:0;right:0;bottom:0;z-index:10000;align-items:center;justify-content:center}',
      '.dm-mo{position:absolute;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.4)}',
      '.dm-mb{position:relative;background:var(--bg);border-radius:12px;width:700px;max-width:95vw;max-height:88vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,.28)}',
      '.dm-mh{display:flex;align-items:flex-start;justify-content:space-between;padding:16px 20px;border-bottom:1px solid var(--line);flex-shrink:0;gap:12px}',
      '.dm-mt{font-size:14px;font-weight:600;color:var(--ink);line-height:1.4}',
      '.dm-mx{border:none;background:none;cursor:pointer;font-size:16px;color:var(--muted);padding:2px 6px;border-radius:4px;line-height:1;flex-shrink:0;font-family:inherit}',
      '.dm-mx:hover{color:var(--ink);background:var(--line)}',
      '.dm-mbd{overflow-y:auto;padding:20px 24px}',
      '.ad-h1{font-size:18px;font-weight:700;margin:1.2em 0 0.4em;border-bottom:1px solid var(--line);padding-bottom:4px}',
      '.ad-h2{font-size:15px;font-weight:600;margin:1em 0 0.35em}',
      '.ad-h3{font-size:13px;font-weight:600;margin:0.8em 0 0.3em}',
      '.ad-p{margin:0.5em 0;font-size:13px;color:var(--ink);line-height:1.6}',
      '.ad-ul{margin:0.4em 0 0.4em 1.2em;padding:0;font-size:13px}',
      '.ad-ul li{margin-bottom:0.25em}',
      '.ad-pre{background:var(--line-2,#f6f8fa);border:1px solid var(--line);border-radius:6px;padding:12px;overflow-x:auto;font-size:12px;line-height:1.5;font-family:var(--mono);margin:0.6em 0}',
      '.ad-code{background:var(--line-2,#f6f8fa);border:1px solid var(--line);border-radius:3px;padding:1px 4px;font-size:12px;font-family:var(--mono)}',
      '.ad-hr{border:none;border-top:1px solid var(--line);margin:1em 0}',
      '.ad-table{border-collapse:collapse;width:100%;font-size:13px;margin:0.6em 0}',
      '.ad-table th,.ad-table td{border:1px solid var(--line);padding:6px 10px;text-align:left}',
      '.ad-table th{background:var(--line-2,#f6f8fa);font-weight:600}',
      '</style>',
      '<div style="background:var(--surface);border:1px solid var(--line);border-radius:10px;overflow:hidden;margin-bottom:24px">',
        '<div id="sv-dm-canvas" style="padding:4px 0"></div>',
      '</div>',
      '<script>',
      '(function(){',
      'var __art=' + _svArtJson + ';',
      'function escHtmlClient(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}',
      'function inlineMd(s){s=s.replace(/\\*\\*(.+?)\\*\\*/g,"<strong>$1</strong>");s=s.replace(/`([^`]+)`/g,\'<code class="ad-code">$1</code>\');return s;}',
      'function flushAdTable(rows){if(!rows.length)return"";var h=\'<table class="ad-table">\';for(var ri=0;ri<rows.length;ri++){var r=rows[ri];if(/^\\|[-: |]+\\|$/.test(r.trim()))continue;var cells=r.split("|").slice(1,-1);var tag=ri===0?"th":"td";h+="<tr>"+cells.map(function(c){return"<"+tag+">"+inlineMd(c.trim())+"</"+tag+">";}).join("")+"</tr>";}return h+"</table>";}',
      'function renderArtefactMd(raw){',
      '  var lines=escHtmlClient(raw).split("\\n");',
      '  var out=[];var inCode=false;var codeBuf=[];var inTable=false;var tableBuf=[];var inList=false;',
      '  for(var i=0;i<lines.length;i++){',
      '    var line=lines[i];',
      '    if(line.startsWith("```")){',
      '      if(inCode){out.push(\'<pre class="ad-pre"><code>\'+codeBuf.join("\\n")+"</code></pre>");codeBuf=[];inCode=false;}',
      '      else{if(inList){out.push("</ul>");inList=false;}if(inTable){out.push(flushAdTable(tableBuf));tableBuf=[];inTable=false;}inCode=true;}',
      '      continue;',
      '    }',
      '    if(inCode){codeBuf.push(line);continue;}',
      '    if(line.startsWith("|")){if(!inTable){inTable=true;tableBuf=[];}tableBuf.push(line);continue;}',
      '    else if(inTable){out.push(flushAdTable(tableBuf));tableBuf=[];inTable=false;}',
      '    if(inList&&!line.startsWith("- ")&&!line.startsWith("* ")){out.push("</ul>");inList=false;}',
      '    var trim=line.trim();',
      '    if(!trim){out.push(\'<div style="height:5px"></div>\');continue;}',
      '    if(trim==="---"){out.push(\'<hr class="ad-hr">\');continue;}',
      '    var hm=trim.match(/^(#{1,3}) (.+)/);',
      '    if(hm){var hlv=hm[1].length;out.push("<h"+hlv+\' class="ad-h\'+hlv+\'">\'+inlineMd(hm[2])+"</h"+hlv+">");continue;}',
      '    if(trim.startsWith("- ")||trim.startsWith("* ")){if(!inList){out.push(\'<ul class="ad-ul">\');inList=true;}out.push("<li>"+inlineMd(trim.slice(2))+"</li>");continue;}',
      '    out.push(\'<p class="ad-p">\'+inlineMd(line)+"</p>");',
      '  }',
      '  if(inList)out.push("</ul>");if(inTable)out.push(flushAdTable(tableBuf));if(inCode)out.push(\'<pre class="ad-pre"><code>\'+codeBuf.join("\\n")+"</code></pre>");',
      '  return out.join("");',
      '}',
      'function parseDefinitionArtefact(md){',
      '  var r={slicing:"",epics:[],epicCount:0,storyCount:0};',
      '  var sm=md.match(/^Slicing strategy:\\s*(.+)$/m);',
      '  if(!sm)sm=md.match(/\\*\\*Slicing strategy:\\*\\*\\s*(.+)$/m);',
      '  if(sm)r.slicing=sm[1].trim();',
      '  // Format C: H1 epic headers "# Epic N: Name" + H1 story headers "# Story id — Title"',
      '  var _hasH1Epics=/^# Epic \\d+/m.test(md);',
      '  var _hasH1Stories=/^# Story [a-z][a-z0-9.-]*\\.\\d+/im.test(md);',
      '  if(_hasH1Epics||_hasH1Stories){',
      '    var _epicMap={},_epicOrder2=[];',
      '    md.split(/^(?=# Epic \\d+)/m).slice(1).forEach(function(eb,idx){',
      '      var fl=eb.split("\\n")[0];',
      '      var nM=fl.match(/^# Epic \\d+[:\\-—\\s]+(.+)$/)||fl.match(/^# Epic \\d+(.*)$/);',
      '      var slug2=(nM&&nM[1]?nM[1].trim().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""):("epic-"+(idx+1)))||("epic-"+(idx+1));',
      '      var name2=nM&&nM[1]?nM[1].trim():("Epic "+(idx+1));',
      '      var storyIds=[];',
      '      var listM=eb.match(/## Stories in this epic([\\s\\S]*?)(?=\\n## |\\n# |$)/);',
      '      if(listM){listM[1].split("\\n").forEach(function(line){var idM2=line.match(/[\\-\\*]?\\s*([a-z][a-z0-9.-]*\\.\\d+)/i);if(idM2)storyIds.push(idM2[1].toLowerCase());});}',
      '      _epicMap[slug2]={num:String(idx+1),name:name2,storyIds:storyIds,stories:[],raw:eb};',
      '      _epicOrder2.push(slug2);',
      '    });',
      '    md.split(/^(?=# Story [a-z][a-z0-9.-]*\\.\\d+)/im).slice(1).forEach(function(sb){',
      '      var sfl=sb.split("\\n")[0];',
      '      var sM2=sfl.match(/^# Story ([a-z][a-z0-9.-]*\\.\\d+)\\s*[—\\-]\\s*(.+)$/i);',
      '      if(!sM2)return;',
      '      var stId=sM2[1].toLowerCase(),stTitle=sM2[2].trim();',
      '      var cxM2=sb.match(/Complexity:\\s*(\\d)/);',
      '      var entry={id:stId,title:stTitle,cx:cxM2?parseInt(cxM2[1],10):0,raw:sb};',
      '      var placed=false;',
      '      _epicOrder2.forEach(function(eSlug){if(_epicMap[eSlug].storyIds.indexOf(stId)!==-1){_epicMap[eSlug].stories.push(entry);placed=true;}});',
      '      if(!placed){var lastSlug=_epicOrder2[_epicOrder2.length-1]||"uncategorised";if(!_epicMap[lastSlug]){_epicMap[lastSlug]={num:"?",name:"Uncategorised",storyIds:[],stories:[]};_epicOrder2.push(lastSlug);}_epicMap[lastSlug].stories.push(entry);}',
      '    });',
      '    _epicOrder2.forEach(function(slug){var ep=_epicMap[slug];r.epics.push({num:ep.num,name:ep.name,stories:ep.stories,raw:ep.raw||""});r.storyCount+=ep.stories.length;});',
      '    r.epicCount=r.epics.length;return r;',
      '  }',
      '  var _hasFlatStories=/\\n## [a-z][a-z0-9.-]*\\.\\d+\\s*[—\\-]/i.test(md);',
      '  if(_hasFlatStories){',
      '    var _epicNames={},_epicOrder=[];',
      '    var _tblM=md.match(/## Epic structure([\\s\\S]*?)(?=\\n## [^E]|\\n## E(?!pic)|$)/);',
      '    if(_tblM){',
      '      _tblM[1].split("\\n").forEach(function(tl){',
      '        var cols=tl.split("|").map(function(c){return c.trim();}).filter(Boolean);',
      '        if(cols.length>=2&&/^Epic \\d+/.test(cols[0])&&cols[1]&&!/^[-:]+$/.test(cols[1])){',
      '          var epSlug=cols[1];',
      '          var epName=cols[0].replace(/^Epic \\d+[:\\-—]\\s*/,"").trim();',
      '          if(!_epicNames[epSlug]){_epicNames[epSlug]=epName;_epicOrder.push(epSlug);}',
      '        }',
      '      });',
      '    }',
      '    md.split(/\\n## Epic /).slice(1).forEach(function(eb){',
      '      var efl=eb.split("\\n")[0];',
      '      if(!/^\\d/.test(efl))return;',
      '      var nM=efl.match(/—\\s*(.+)$/)||efl.match(/[-]\\s*(.+)$/)||efl.match(/:\\s*(.+)$/);',
      '      var epSlug2=efl.replace(/^\\d+[:\\-—\\s]+/,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");',
      '      var numM2=efl.match(/^(\\d+)/);',
      '      if(nM&&numM2&&!_epicNames[epSlug2]){_epicNames[epSlug2]=nM[1].trim();_epicOrder.push(epSlug2);}',
      '    });',
      '    var _storiesByEpic={};',
      '    md.split(/\\n## /).slice(1).forEach(function(sblk){',
      '      var sfl=sblk.split("\\n")[0].trim();',
      '      var sM=sfl.match(/^([a-z][a-z0-9.-]*\\.\\d+)\\s*[—\\-]\\s*(.+)$/i);',
      '      if(!sM)return;',
      '      var _cx=sblk.match(/Complexity:\\s*(\\d)/);',
      '      var _epM=sblk.match(/\\*\\*Epic:\\*\\*\\s*([a-z][a-z0-9-]*)/i);',
      '      var _epSlug=_epM?_epM[1]:"uncategorised";',
      '      if(!_storiesByEpic[_epSlug])_storiesByEpic[_epSlug]=[];',
      '      _storiesByEpic[_epSlug].push({id:sM[1],title:sM[2].trim(),cx:_cx?parseInt(_cx[1],10):0,raw:sblk});',
      '    });',
      '    var _allSlugs=_epicOrder.slice();',
      '    Object.keys(_storiesByEpic).forEach(function(s){if(_allSlugs.indexOf(s)===-1)_allSlugs.push(s);});',
      '    _allSlugs.forEach(function(slug,idx){',
      '      var sts=_storiesByEpic[slug]||[];',
      '      r.epics.push({num:String(idx+1),name:_epicNames[slug]||slug,stories:sts});',
      '      r.storyCount+=sts.length;',
      '    });',
      '  } else {',
      '    var eblocks=md.split(/\\n## Epic /);',
      '    for(var _ei=1;_ei<eblocks.length;_ei++){',
      '      var eb=eblocks[_ei];var fl=eb.split("\\n")[0];',
      '      if(!/^\\d/.test(fl))continue;',
      '      var numM=fl.match(/^(\\d+)/);',
      '      var nM=fl.match(/—\\s*(.+)$/);',
      '      if(!nM)nM=fl.match(/[-]\\s*(.+)$/);',
      '      if(!nM)nM=fl.match(/:\\s*(.+)$/);',
      '      var stories=[];var sblocks=eb.split(/\\n### /);',
      '      for(var _si=1;_si<sblocks.length;_si++){',
      '        var sb=sblocks[_si];var sl=sb.split("\\n")[0];',
      '        var idM=sl.match(/^([a-z][a-z0-9.-]*)/i);',
      '        var tM=sl.match(/—\\s*(.+)$/);if(!tM)tM=sl.match(/\\s[-]\\s(.+)$/);',
      '        var cxM=sb.match(/Complexity:\\s*(\\d)/);',
      '        stories.push({id:idM?idM[1]:"S"+_si,title:tM?tM[1].trim():sl.trim(),cx:cxM?parseInt(cxM[1],10):0,raw:sb});',
      '      }',
      '      r.epics.push({num:numM?numM[1]:String(_ei),name:nM?nM[1].trim():fl.trim(),stories:stories,raw:eb});',
      '      r.storyCount+=stories.length;',
      '    }',
      '  }',
      '  r.epicCount=r.epics.length;return r;',
      '}',
      'function renderDefinitionMap(p){',
      '  if(!p||!p.epicCount)return \'<div class="dm-empty">No stories found in artefact.</div>\';',
      '  var badge=p.slicing?\'<span class="dm-badge">\'+escHtmlClient(p.slicing)+\'</span>\':"";',
      '  var epicsHtml=p.epics.map(function(epic,ei){',
      '    var cards=epic.stories.map(function(s,si){',
      '      var cls=s.cx>=3?"dm-cx--h":s.cx===2?"dm-cx--m":"dm-cx--l";',
      '      return \'<button class="dm-card" data-ei="\'+ei+\'" data-si="\'+si+\'">\'+',
      '        \'<span class="dm-card-id">\'+escHtmlClient(s.id)+\'</span>\'+',
      '        \'<span class="dm-card-title">\'+escHtmlClient(s.title)+\'</span>\'+',
      '        (s.cx?\'<span class="dm-cx \'+cls+\'">C:\'+s.cx+"</span>":"")+"</button>";',
      '    }).join("");',
      '    var cntBadge=epic.stories.length?\'<span class="dm-epic-count">\'+epic.stories.length+(epic.stories.length===1?" story":" stories")+"</span>":"";',
      '    return \'<div class="dm-epic"><button class="dm-epic-hd" onclick="window.dmOpenEpic(\'+ei+\')" title="View epic details">\'+',
      '      \'<span class="dm-epic-tag">E\'+escHtmlClient(epic.num)+\'</span>\'+',
      '      \'<span class="dm-epic-name">\'+escHtmlClient(epic.name)+\'</span>\'+',
      '      cntBadge+\'<span style="font-size:9px;color:var(--muted);margin-left:auto;flex-shrink:0">&#x2197;</span>\'+',
      '      \'</button><div class="dm-cards">\'+',
      '      (cards||\'<span style="font-size:11px;color:var(--muted);padding:4px 0">No stories</span>\')+',
      '      \'</div></div>\';',
      '  }).join("");',
      '  return \'<div class="dm-canvas"><div class="dm-hdr"><span class="dm-count">\'+',
      '    p.epicCount+(p.epicCount===1?" epic":" epics")+" \xB7 "+p.storyCount+(p.storyCount===1?" story":" stories")+',
      '    \'</span>\'+badge+\'</div>\'+epicsHtml+\'</div>\';',
      '}',
      'window.dmParsed=null;',
      'window.dmOpenStory=function(ei,si){',
      '  var p=window.dmParsed;',
      '  if(!p||!p.epics[ei]||!p.epics[ei].stories[si])return;',
      '  var s=p.epics[ei].stories[si];',
      '  var modal=document.getElementById("dm-modal");',
      '  if(!modal){',
      '    modal=document.createElement("div");',
      '    modal.id="dm-modal";modal.className="dm-modal";',
      '    modal.innerHTML=',
      '      \'<div class="dm-mo" onclick="dmCloseModal()"></div>\'+',
      '      \'<div class="dm-mb"><div class="dm-mh">\'+',
      '        \'<div id="dm-mt" class="dm-mt"></div>\'+',
      '        \'<button onclick="dmCloseModal()" class="dm-mx" title="Close">✕</button>\'+',
      '      \'</div><div id="dm-body" class="dm-mbd"></div></div>\';',
      '    document.body.appendChild(modal);',
      '    document.addEventListener("keydown",function(ev){if(ev.key==="Escape")window.dmCloseModal();});',
      '  }',
      '  document.getElementById("dm-mt").textContent=s.id+" — "+s.title;',
      '  document.getElementById("dm-body").innerHTML=renderArtefactMd("### "+s.id+" — "+s.title+"\\n"+s.raw);',
      '  modal.style.display="flex";',
      '};',
      'window.dmOpenEpic=function(ei){',
      '  var p=window.dmParsed;if(!p||!p.epics[ei])return;',
      '  var epic=p.epics[ei];',
      '  var modal=document.getElementById("dm-modal");',
      '  if(!modal){modal=document.createElement("div");modal.id="dm-modal";modal.className="dm-modal";',
      '    modal.innerHTML=\'<div class="dm-mo" onclick="dmCloseModal()"></div><div class="dm-mb"><div class="dm-mh"><div id="dm-mt" class="dm-mt"></div><button onclick="dmCloseModal()" class="dm-mx" title="Close">✕</button></div><div id="dm-body" class="dm-mbd"></div></div>\';',
      '    document.body.appendChild(modal);',
      '    document.addEventListener("keydown",function(ev){if(ev.key==="Escape")window.dmCloseModal();});',
      '  }',
      '  document.getElementById("dm-mt").textContent="E"+epic.num+" — "+epic.name;',
      '  var storyList=epic.stories.map(function(s){return"- **"+s.id+"** — "+s.title;}).join("\\n");',
      '  var body=epic.raw?renderArtefactMd(epic.raw):(storyList?renderArtefactMd(storyList):"<p>No epic details available.</p>");',
      '  document.getElementById("dm-body").innerHTML=body;',
      '  modal.style.display="flex";',
      '};',
      'window.dmCloseModal=function(){var m=document.getElementById("dm-modal");if(m)m.style.display="none";};',
      'document.addEventListener("DOMContentLoaded",function(){',
      '  window.dmParsed=parseDefinitionArtefact(__art);',
      '  var canvas=document.getElementById("sv-dm-canvas");',
      '  if(canvas){',
      '    canvas.innerHTML=renderDefinitionMap(window.dmParsed);',
      '    canvas.addEventListener("click",function(e){',
      '      var card=e.target&&e.target.closest?e.target.closest(".dm-card"):null;',
      '      if(card)window.dmOpenStory(parseInt(card.dataset.ei,10),parseInt(card.dataset.si,10));',
      '    });',
      '  }',
      '});',
      '})();',
      '</script>'
    ].join('\n');
  } else {
    mainPanel = [
      '<article class="sr-paper">',
        artefactHtml || '<p class="sr-p" style="color:var(--muted)">' + escHtml(_dasArtefactMissingMessage) + '</p>',
      '</article>'
    ].join('');
  }

  body = [
    '<style>',
    '.sv-page{max-width:740px;margin:0 auto;padding:24px 24px 100px}',
    '.sv-eyebrow{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:0 0 6px}',
    '.sv-title{font-size:20px;font-weight:700;margin:0 0 4px}',
    '.sv-sub{font-size:13px;color:var(--muted);margin:0 0 24px}',
    '.sr-paper{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:32px 36px;margin-bottom:24px;line-height:1.7;overflow-wrap:break-word}',
    '.sr-h1{font-size:20px;font-weight:700;margin:1.4em 0 0.5em;border-bottom:1px solid var(--line);padding-bottom:6px}',
    '.sr-h1:first-child,.sr-paper>:first-child{margin-top:0}',
    '.sr-h2{font-size:16px;font-weight:600;margin:1.2em 0 0.4em}',
    '.sr-h3{font-size:14px;font-weight:600;margin:1em 0 0.3em;color:var(--ink)}',
    '.sr-p{margin:0.6em 0;font-size:14px;color:var(--ink)}',
    '.sr-list{margin:0.4em 0 0.4em 1.4em;padding:0;font-size:14px}',
    '.sr-list li{margin-bottom:0.3em}',
    '.sr-hr{border:none;border-top:1px solid var(--line);margin:1.2em 0}',
    '.sr-pre{background:var(--line-2,#f6f8fa);border:1px solid var(--line);border-radius:6px;padding:14px 16px;overflow-x:auto;margin:0.8em 0;font-size:12px;line-height:1.5;font-family:var(--mono)}',
    '.sr-code{background:var(--line-2,#f6f8fa);border:1px solid var(--line);border-radius:3px;padding:1px 5px;font-size:12px;font-family:var(--mono)}',
    '.sv-action-bar{position:fixed;bottom:0;left:0;right:0;background:var(--bg);border-top:1px solid var(--line);padding:12px 24px;display:flex;align-items:center;gap:12px;z-index:100;box-shadow:0 -2px 8px rgba(0,0,0,.06)}',
    '.sv-action-hint{font-size:13px;color:var(--muted);flex:1;min-width:0}',
    '.sv-cost-meta{display:flex;align-items:center;gap:8px;margin:2px 0 20px}',
    '.sv-cost-badge{background:#f0fdf4;color:#166534;border:1px solid #bbf7d0;font-size:11px;font-weight:700;padding:2px 8px;border-radius:6px;font-family:var(--mono)}',
    '.sv-cost-model{font-size:11px;color:var(--muted);font-family:var(--mono)}',
    '</style>',
    navigatorHtml,
    '<div class="sv-page">',
      '<p class="sv-eyebrow">' + escHtml(stageLabel) + ' — artefact</p>',
      '<h1 class="sv-title">' + featureName + '</h1>',
      (_stageCostUsd != null ? '<p class="sv-cost-meta"><span class="sv-cost-badge">$' + _stageCostUsd.toFixed(4) + '</span>' + (_stageModelShort ? '<span class="sv-cost-model">' + escHtml(_stageModelShort) + '</span>' : '') + '</p>' : ''),
      '<p class="sv-sub">Viewing completed stage document. ' + (isEdit ? 'Edit below and save.' : 'Click <strong>Edit</strong> to make changes.') + '</p>',
      // ppc-s10 (AC3, AC4): link to this feature's Playback Evidence page when
      // one is reachable -- only when a product is connected (playback-evidence.js's
      // own AC7 tenant-isolation gate would otherwise 403/404 a dead link), and
      // only on the DoD stage view, where an operator is most likely to want it.
      (stageName === 'definition-of-done' && journey.productId)
        ? '<p class="sv-sub"><a href="/products/' + encodeURIComponent(journey.productId) + '/playback-evidence/' + encodeURIComponent(journey.featureSlug) + '">Playback evidence</a></p>'
        : '',
      mainPanel,
    '</div>',
    !isEdit ? [
      '<div class="sv-action-bar">',
        '<a href="' + escHtml(currentChatUrl) + '" class="sw-btn" style="border:1px solid var(--line);flex-shrink:0;font-size:13px">← Current stage</a>',
        '<span class="sv-action-hint">' + escHtml(artefactRelPath) + '</span>',
        '<a href="/journey/' + safeJourneyId + '/stage/' + encodeURIComponent(stageName) + '?edit=true" class="sw-btn sw-btn--primary" style="flex-shrink:0;font-size:13px">Edit artefact</a>',
      '</div>'
    ].join('') : ''
  ].join('');
  }

  // jcn-s1: this page previously rendered with no way back to /dashboard --
  // pan-s1 removed the standalone "Home" nav item in favour of the sidebar's
  // own Products section (product list + "See all products" link), but this
  // handler never adopted that wiring. Mirrors handleGetJourney's own
  // pattern exactly -- see that function for the pattern this was fixed to
  // match.
  var navProducts, noProductJourneyCount;
  if (pool) {
    var navSummary = await _getProductsNavSummary(pool, req.session.tenantId);
    navProducts = navSummary.products;
    noProductJourneyCount = navSummary.noProductJourneyCount;
  }
  var html = renderShell({
    title: stageLabel + ' — ' + featureName,
    bodyContent: body,
    user: { login: req.session.login || '' },
    active: 'journey',
    products: navProducts,
    activeProductId: null,
    noProductJourneyCount: noProductJourneyCount
  });
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

/**
 * Write artefact content to disk, or write a structured 500 JSON response
 * and return false if the write fails. ep2-s4 Task 5: shared between
 * handlePostJourneyStageArtefact's legacy form path and its new JSON path,
 * which previously duplicated this mkdir+write+catch block verbatim.
 * @param {object} res
 * @param {string} absPath
 * @param {string} content
 * @returns {boolean} true if the write succeeded
 */
function _writeArtefactOrRespond500(res, absPath, content) {
  try {
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, content, 'utf8');
    return true;
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Failed to write artefact: ' + err.message }));
    return false;
  }
}

/**
 * POST /api/journey/:journeyId/stage/:stageName/artefact — save inline-edited artefact to disk.
 */
async function handlePostJourneyStageArtefact(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var stageName = req.params && req.params.stageName;
  var journey = _journeyStore.getJourney(journeyId);
  if (!journey) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Journey not found' }));
    return;
  }
  // ep2-s4 final-review fix: this handler had no tenant/ownership guard at
  // all (pre-existing, present before ep2-s4 touched this file -- verified
  // against the branch-setup baseline commit) -- a genuine cross-tenant
  // WRITE path (worse than the read-only SSE leak Task 5's own review
  // already found and fixed in the sibling handleGetArtefactMergeStream).
  // The DoR's own binding ADR-025 constraint ("All merge operations
  // tenant-scoped via req.session.tenantId") applies directly to this
  // handler's new JSON/merge path, and fixing only the sibling SSE route
  // while leaving this route's write path open would be an incomplete,
  // indefensible security posture -- fixed for both the legacy form path
  // and the new JSON path, since they share this one function and a
  // cross-tenant write is equally unacceptable via either. Matches
  // handleGetJourneyPresenceStream's and handleGetArtefactMergeStream's
  // own identical guard exactly.
  try { requireJourneyAccess(journey, req.session, POLICY.TENANT); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }

  var repoRoot = getRepoRoot(req);
  var storeStage = (journey.completedStages || []).find(function(s) { return s.skillName === stageName; });
  var artefactRelPath = (storeStage && storeStage.artefactPath) || null;
  if (!artefactRelPath) {
    var dj = null;
    try { dj = _journeyDisk.loadJourney(journey.featureSlug, repoRoot); } catch (_) {}
    if (dj && dj.stages && dj.stages[stageName]) {
      artefactRelPath = dj.stages[stageName].artefactPath || null;
    }
  }
  if (!artefactRelPath) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'No artefact path found for stage' }));
    return;
  }

  // Defensive on req.headers itself (not just the content-type value): some
  // existing callers of this handler in this codebase's own test suite (e.g.
  // tests/check-dsh-s3-breadcrumb-split-view.js's AC3, unmodified by this
  // story) build a minimal fake req with no `headers` property at all,
  // relying on the pre-ep2-s4 handler never touching req.headers. Missing
  // headers must fall through to the legacy form-encoded path, not throw.
  var isJson = ((req.headers && req.headers['content-type']) || '').indexOf('application/json') === 0;

  if (!isJson) {
    // Unchanged legacy path -- existing form-encoded callers keep working exactly as before.
    var formBody = await _readFormBody(req);
    var newContent = (formBody && formBody.content) || '';
    if (!newContent.trim()) {
      res.writeHead(302, { Location: '/journey/' + encodeURIComponent(journeyId) + '/stage/' + encodeURIComponent(stageName) });
      res.end();
      return;
    }
    var legacyAbsPath = path.resolve(path.join(repoRoot, artefactRelPath));
    if (!_writeArtefactOrRespond500(res, legacyAbsPath, newContent)) return;
    res.writeHead(302, { Location: '/journey/' + encodeURIComponent(journeyId) + '/stage/' + encodeURIComponent(stageName) });
    res.end();
    return;
  }

  // ep2-s4: new JSON-body path -- concurrency detection, merge, attribution, broadcast.
  var jsonBody = await _readJsonBody(req);
  var content = (jsonBody && jsonBody.content) || '';
  // Test-only escape hatch: the E2E/integration harness's own /test/session
  // fixture cannot seed two DISTINCT req.session.login values (both resolve
  // to 'e2e-tester') -- allow the request body to name the acting user
  // ONLY when NODE_ENV=test, so two simulated concurrent users are
  // distinguishable in tests. Production requests never send this field;
  // req.session.login/userId remains the sole source of truth outside tests.
  var actingUserId = (process.env.NODE_ENV === 'test' && jsonBody && jsonBody.actingUserId)
    ? jsonBody.actingUserId
    : (req.session.login || String(req.session.userId));

  if (!content.trim()) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'content is required' }));
    return;
  }

  var absPath = path.resolve(path.join(repoRoot, artefactRelPath));
  // Canonical key builder (Task 4's keyFor()) -- MUST match the SSE route's
  // own key construction (handleGetArtefactMergeStream, below) exactly, or
  // publish() below silently reaches zero subscribers.
  var broadcastModule = require('../modules/artefact-merge-broadcast');
  var bufferKey = broadcastModule.keyFor(journeyId, stageName);
  var mergeBuffer = require('../modules/concurrent-edit-buffer');
  var detection = mergeBuffer.registerSave(bufferKey, actingUserId, content);

  var finalContent = content;
  var merged = false;
  var lineAttributions = null;
  var mergedWith = null;

  if (detection.concurrentWith && detection.concurrentWith.userId !== actingUserId) {
    var baseContent = '';
    try { baseContent = fs.readFileSync(absPath, 'utf8'); } catch (_) {}
    var mergeFn = require('../modules/merge-artefact-edits');
    try {
      var mergeResult = mergeFn.mergeArtefactEdits(
        baseContent,
        content,
        detection.concurrentWith.content,
        { userAId: actingUserId, userBId: detection.concurrentWith.userId }
      );
      finalContent = mergeResult.merged;
      lineAttributions = mergeResult.lineAttributions;
      merged = true;
      mergedWith = [actingUserId, detection.concurrentWith.userId];
    } catch (mergeErr) {
      if (mergeErr.code === 'MERGE_CONFLICT_HARD') {
        res.writeHead(409, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Merge conflict detected — unable to auto-merge', code: 'MERGE_CONFLICT_HARD' }));
        return;
      }
      // An unexpected (non-MERGE_CONFLICT_HARD) error from mergeArtefactEdits
      // -- keep the response JSON-shaped like every other branch in this
      // handler, rather than letting it fall through to server.js's generic
      // router catch, which responds with plain text and would break the
      // client script's own res.json() call.
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Merge failed: ' + mergeErr.message }));
      return;
    }
  }

  if (!_writeArtefactOrRespond500(res, absPath, finalContent)) return;

  if (_featureEditsPool) {
    var featureEdits = require('../modules/feature-edits');
    try {
      await featureEdits.recordEdit(_featureEditsPool, {
        featureId: journey.featureSlug,
        artefactName: stageName,
        userId: actingUserId,
        operation: merged ? 'merge' : 'save',
        content: finalContent,
        mergedWith: mergedWith,
        lineAttributions: lineAttributions,
        tenantId: req.session.tenantId || journey.tenantId || 'unknown'
      });
    } catch (_) { /* feature_edits is an audit trail -- do not fail the save if this write fails */ }
  }

  broadcastModule.publish(bufferKey, {
    content: finalContent,
    merged: merged,
    lineAttributions: lineAttributions,
    mergedAt: Date.now(),
    userIds: mergedWith || [actingUserId]
  });

  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ content: finalContent, merged: merged, lineAttributions: lineAttributions }));
}

/**
 * GET /journey/:featureSlug/resume — resume a journey by creating a fresh session for the current stage.
 * Looks up the journey by featureSlug (disk), loads prior artefacts, creates session, redirects to chat.
 */
async function handleGetJourneyResume(req, res) {
  if (!req.session || !req.session.accessToken) {
    if (req.session) {
      req.session.returnTo = req.url;
      require('../middleware/session').persistSession(req.sessionId);
    }
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var featureSlug = req.params && req.params.featureSlug;
  var repoRoot = getRepoRoot(req);

  // ep1-s6: "feature selected" -- the operator has chosen to continue this
  // feature (Continue link click reaching this handler). Fired before
  // backfill/resolution so it captures the selection itself, not the
  // outcome; stage isn't resolved yet at this point.
  _logCrossChannelEvent('feature_selected', { featureSlug: featureSlug, operatorId: req.session.login || undefined });

  // Load from disk (present in disk-mode; absent in Postgres mode)
  var diskJourney = null;
  try { diskJourney = _journeyDisk.loadJourney(featureSlug, repoRoot); } catch (_) {}

  // In-memory lookup — always performed; is the authoritative source in Postgres mode
  var allJourneys = [];
  try { allJourneys = _journeyStore.listJourneys ? _journeyStore.listJourneys(repoRoot) : []; } catch (_) {}
  var memJourney = allJourneys.find(function(j) { return j.featureSlug === featureSlug; });
  if (!memJourney && diskJourney && diskJourney.journeyId) {
    memJourney = _journeyStore.getJourney(diskJourney.journeyId);
  }

  // ep1-s3: no record anywhere — if pipeline-state.json knows this feature,
  // backfill now so Continue doesn't dead-end in a 404 (ep1-s1's merged-in
  // cards depend on this).
  if (!diskJourney && !memJourney && req.session.tenantId && req.session.tenantId === process.env.PLATFORM_TENANT_ID) { // oiso-s1: operator only
    // ep1-s5: backfillJourneyFromPipelineState's own internal calls
    // (journeyStore.createJourney/completeStage/setJourneyFields) were
    // previously uncaught here -- an unexpected internal failure would have
    // crashed this whole request instead of falling through to the existing
    // graceful 404 branch below.
    try {
      memJourney = backfillJourneyFromPipelineState(featureSlug, repoRoot, req.session.login);
    } catch (backfillErr) {
      _logCrossChannelError('journey_backfill_error', { featureSlug: featureSlug, message: backfillErr.message });
      memJourney = null;
    }
  }

  // In Postgres mode the disk file never exists — synthesize disk-format from memory
  if (!diskJourney && memJourney) {
    var _synthStages = {};
    (memJourney.completedStages || []).forEach(function(s) {
      _synthStages[s.skillName] = { status: 'complete', artefactPath: s.artefactPath || null, completedAt: s.completedAt || null };
    });
    diskJourney = {
      journeyId:      memJourney.journeyId,
      featureSlug:    memJourney.featureSlug,
      currentStage:   memJourney.activeSkill || 'discovery',
      productProfile: memJourney.productProfile || 'default',
      stages:         _synthStages,
      ownerId:        memJourney.ownerId  || null,
      tenantId:       memJourney.tenantId || null
    };
  }

  if (!diskJourney) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Not Found', bodyContent: '<div class="sw-page-content"><p>Journey not found: ' + escHtml(featureSlug) + '</p><a href="/journey">Back to journeys</a></div>', user: { login: req.session.login || '' } }));
    return;
  }
  if (!memJourney && diskJourney.journeyId) {
    memJourney = _journeyStore.getJourney(diskJourney.journeyId);
  }

  // Access guard: prefer in-memory journey (has ownerId/tenantId from this process lifetime);
  // fall back to disk fields (available after restart once s0.1 ownerId persistence is in place).
  var _resumeGuardSubject = memJourney || {
    journeyId: diskJourney.journeyId || null,
    ownerId:   diskJourney.ownerId   || null,
    tenantId:  diskJourney.tenantId  || null
  };
  try { requireJourneyAccess(_resumeGuardSubject, req.session, POLICY.TENANT); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Not Found', bodyContent: '<div class="sw-page-content"><p>Not found.</p><a href="/journey">Back to journeys</a></div>', user: { login: req.session.login || '' } }));
    return;
  }

  var journeyId = memJourney ? memJourney.journeyId : (diskJourney.journeyId || null);
  // rgsr-s1 (issue #1042): the journey store's record (memJourney) carries the stage the journey is on in
  // activeSkill -- regressToStage and setActiveSession both set it. A record saved by the store has no
  // currentStage field, so reading only the disk record's currentStage sent every store-saved journey, a
  // regressed one included, to a discovery session. currentStage stays the fallback for a disk-native
  // journey whose store record has no stage.
  var currentStage = (memJourney && memJourney.activeSkill) || diskJourney.currentStage || 'discovery';
  var productProfile = diskJourney.productProfile || 'default';

  // kcrs-s1 (AC4) -- propagate a safe ?from= board-return value through every
  // redirect exit point in this function, so a kanban-card-originated resume
  // (which passes ?from=<board-url>) preserves a "Back to board" link on the
  // eventual chat page. Reuses the same allowlist check as S3.4's own
  // detail-page back-link, not a new/looser validator.
  var _resumeFrom = (req.query && req.query.from) || '';
  var _resumeFromSuffix = _isSafeBoardBackLink(_resumeFrom) ? ('?from=' + encodeURIComponent(_resumeFrom)) : '';

  // Fast path: active session already in memory — redirect without any Postgres/disk I/O.
  // sec-perf AC4: artefact reads are deferred to only when actually needed.
  // s0.2/sec4 (established, deliberate, twice-independently-tested contract):
  // a `done` session is NOT resumed here -- this function always starts a
  // fresh session for a done predecessor. kcrs-s1 needed a "resume to the
  // exact done session with its draft artefact" behaviour for the kanban-card
  // click case specifically, which would have conflicted with this existing
  // contract if added here -- handled instead as its own early check in
  // handleGetJourneyById, before this function is ever reached. Do not
  // reintroduce a done-session fast path here without re-checking
  // check-s0.2-resume-existing-session.js and check-sec4-early-return.js.
  var _existingActiveId = memJourney && memJourney.activeSessionId;
  if (_existingActiveId) {
    var _memSession = getGetHtmlSession()(_existingActiveId);
    if (_memSession && !_memSession.done) {
      res.writeHead(303, { Location: '/skills/' + encodeURIComponent(_memSession.skillName || currentStage) + '/sessions/' + _existingActiveId + '/chat' + _resumeFromSuffix });
      res.end();
      return;
    }
  }

  // Build priorArtefacts: needed for Redis restore (system prompt rebuild) or new session creation.
  // Postgres-first (survives Fly deploys), disk fallback (local dev/CLI/IDE).
  var STAGE_ORDER = ['ideate', 'discovery', 'benefit-metric', 'design', 'definition', 'test-plan', 'review', 'definition-of-ready'];
  var diskStages = diskJourney.stages || {};
  var _resumePgMap = {};
  if (process.env.DATABASE_URL && journeyId) {
    try {
      var _resumePgArts = await require('../adapters/journey-store-pg').getArtefactsForJourney(journeyId);
      _resumePgArts.forEach(function(a) { _resumePgMap[a.skill_name] = a.content; });
    } catch (_resumePgErr) {
      console.error('[artefact] Postgres read (resume) failed:', _resumePgErr.message);
    }
  }
  var priorArtefacts = [];
  STAGE_ORDER.forEach(function(stageName) {
    var s = diskStages[stageName];
    if (s && s.status === 'complete' && s.artefactPath) {
      var content = _resumePgMap[stageName] || '';
      if (!content) {
        var absPath = path.resolve(path.join(repoRoot, s.artefactPath));
        try { content = fs.readFileSync(absPath, 'utf8'); } catch (_) {}
      }
      priorArtefacts.push({ path: s.artefactPath, content: content });
    }
  });

  // Redis restore: session not in memory (post-deploy) — rebuild systemPrompt via
  // registerHtmlSession then merge compact turn data from Redis.
  if (_existingActiveId) {
    var _redisData = null;
    try { _redisData = await getReadSessionFromRedis()(_existingActiveId); } catch (_) {}
    if (_redisData && Array.isArray(_redisData.turns) && _redisData.turns.length > 0) {
      var _restorePath = path.join(repoRoot, 'artefacts', featureSlug, 'sessions', _existingActiveId);
      getRegisterHtmlSession()(_existingActiveId, _restorePath, currentStage, { productProfile: productProfile, priorArtefacts: priorArtefacts, featureSlug: featureSlug });
      getMergeRedisSessionData()(_existingActiveId, _redisData);
      var _restoredSession = getGetHtmlSession()(_existingActiveId);
      if (_restoredSession && !_restoredSession.done) {
        res.writeHead(303, { Location: '/skills/' + encodeURIComponent(_restoredSession.skillName || currentStage) + '/sessions/' + _existingActiveId + '/chat' + _resumeFromSuffix });
        res.end();
        return;
      }
    }
  }

  // Create new session for current stage
  var sid = crypto.randomUUID();
  var sessionPath = path.join(repoRoot, 'artefacts', featureSlug, 'sessions', sid);

  getRegisterHtmlSession()(sid, sessionPath, currentStage, { productProfile: productProfile, priorArtefacts: priorArtefacts, featureSlug: featureSlug });

  // ep1-s6: "session started from CLI-progressed feature" -- only for a
  // journey that actually originated from a CLI-side backfill
  // (cliAdoptionTimestamp is only ever set by backfillJourneyFromPipelineState),
  // not every session start. Fires after registerHtmlSession so it lands
  // after that call's own nested "artefact loaded" event.
  if (memJourney && memJourney.cliAdoptionTimestamp) {
    _logCrossChannelEvent('session_started_from_cli_progressed_feature', {
      featureSlug: featureSlug, stage: currentStage, operatorId: req.session.login || undefined
    });
  }

  if (journeyId) {
    getLinkSessionToJourney()(sid, journeyId);
    if (_journeyStore.setActiveSession) {
      _journeyStore.setActiveSession(journeyId, sid, currentStage);
    }
    _posthog.capture(req.session.login || (memJourney && memJourney.ownerId) || journeyId, 'stage_started', {
      skillName:          currentStage,
      featureSlug:        featureSlug,
      journeyId:          journeyId,
      completedStageCount: memJourney ? (memJourney.completedStages || []).length : 0,
      tenantId:           req.session.tenantId || null
    }, { company: req.session.tenantId || (memJourney && memJourney.tenantId) });
  }

  // Mark stage active on disk with new sessionId
  try { _journeyDisk.updateStage(featureSlug, currentStage, { status: 'active', sessionId: sid }, repoRoot); } catch (_) {}

  res.writeHead(303, { Location: '/skills/' + encodeURIComponent(currentStage) + '/sessions/' + sid + '/chat' + _resumeFromSuffix });
  res.end();
}

/**
 * GET /journey/:journeyId/stage/:skillName/reopen
 * res-s1 (AC1/AC2/AC3) — resolve or create a live, resumable session for a
 * specific completed stage (not necessarily the journey's active stage),
 * then redirect to its chat URL. Mirrors handleGetJourneyResume's shape but
 * is scoped to one named stage instead of "the active stage". Re-checks for
 * an existing session as a safety net (the step-nav's own render-time check
 * could race a concurrent tab or a second click) before creating a new one.
 */
/**
 * ep1-s4: confirm-before-navigate interstitial for backward stage navigation
 * from /journey's stage-dot links. No confirmation dialog like this existed
 * anywhere before this story -- see decisions.md (2026-09-02).
 */
async function handleGetStageConfirmBack(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var stageName = req.params && req.params.stageName;
  var journey = _journeyStore.getJourney(journeyId);
  if (!journey) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Not Found', bodyContent: '<div class="sw-page-content"><p>Journey not found.</p><a href="/journey">Back to journeys</a></div>', user: { login: req.session.login || '' } }));
    return;
  }
  try { requireJourneyAccess(journey, req.session, POLICY.TENANT); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Not Found', bodyContent: '<p>Not found.</p>', user: { login: req.session.login || '' } }));
    return;
  }

  var stageEntry = (journey.completedStages || []).find(function(cs) { return cs.skillName === stageName; });
  if (!stageEntry) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Not Found', bodyContent: '<div class="sw-page-content"><p>Stage not completed yet.</p></div>', user: { login: req.session.login || '' } }));
    return;
  }

  var stageLbl = (STAGE_META.find(function(s) { return s.id === stageName; }) || {}).label || stageName;
  var reopenUrl = '/journey/' + encodeURIComponent(journeyId) + '/stage/' + encodeURIComponent(stageName) + '/reopen';
  var safeJourneyId = encodeURIComponent(journeyId);
  var body = [
    '<div class="sw-page-content" style="max-width:480px">',
      '<h1>Move back to ' + escHtml(stageLbl) + '?</h1>',
      '<p>This will show you prior artefacts and any revisions since then.</p>',
      '<a href="' + escHtml(reopenUrl) + '" class="sw-btn sw-btn--primary" style="margin-right:8px">Just view (no reset)</a>',
      '<a href="/journey">Cancel</a>',
      '<hr style="margin:24px 0">',
      '<h2>Or: Request Regression</h2>',
      '<p>Reset the feature to ' + escHtml(stageLbl) + ' and mark every stage after it as incomplete. Prior approvals in decisions.md are kept for audit.</p>',
      '<form method="POST" action="/api/journey/' + safeJourneyId + '/regress" id="cb-regress-form">',
        _csrf.csrfField(await _csrf.generateCsrfToken(req)),
        '<input type="hidden" name="targetStage" value="' + escHtml(stageName) + '">',
        '<label for="cb-regress-reason" style="display:block;font-size:13px;font-weight:600;margin-bottom:6px">Reason for regression</label>',
        '<textarea name="reason" id="cb-regress-reason" class="sv-textarea" placeholder="Why is this regression needed? (required)" required minlength="1" style="width:100%;min-height:80px;margin-bottom:8px"></textarea>',
        '<div id="cb-regress-error" role="alert" aria-live="polite" style="color:#b00020;display:none;margin-bottom:8px"></div>',
        '<button type="submit" class="sw-btn" id="cb-regress-submit">Request Regression</button>',
      '</form>',
    '</div>',
    // ep3-s1 fix: handlePostJourneyRegress responds with JSON (matching its
    // sibling handlePostJourneyApprove's own contract), but a plain HTML
    // form POST expecting a JSON response leaves the browser displaying raw
    // JSON instead of navigating somewhere sensible. Intercept the submit
    // and do a fetch()-based JSON POST instead, redirecting to the journey
    // page on success -- matching the established fetch+redirect pattern
    // already used by this same file's own rm-upload-btn handler above.
    '<script>',
    '(function(){',
    '  var form = document.getElementById("cb-regress-form");',
    '  var err = document.getElementById("cb-regress-error");',
    '  var btn = document.getElementById("cb-regress-submit");',
    '  form.addEventListener("submit", async function(evt) {',
    '    evt.preventDefault();',
    '    err.style.display = "none";',
    '    btn.disabled = true; btn.textContent = "Requesting…";',
    '    var fd = new FormData(form);',
    '    var payload = {};',
    '    fd.forEach(function(v, k) { payload[k] = v; });',
    '    var resp = await fetch(form.action, {',
    '      method: "POST",',
    '      headers: { "Content-Type": "application/json" },',
    '      body: JSON.stringify(payload)',
    '    });',
    '    var data = await resp.json().catch(function() { return {}; });',
    '    if (resp.ok) {',
    '      window.location.href = "/journey/' + safeJourneyId + '";',
    '    } else {',
    '      err.textContent = data.error || "Regression failed.";',
    '      err.style.display = "block";',
    '      btn.disabled = false; btn.textContent = "Request Regression";',
    '    }',
    '  });',
    '})();',
    '</script>'
  ].join('\n');
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(renderShell({ title: 'Move back to ' + stageLbl, bodyContent: body, user: { login: req.session.login || '' } }));
}

async function handleGetJourneyStageReopen(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var skillName = req.params && req.params.skillName;
  var journey = _journeyStore.getJourney(journeyId);
  if (!journey) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Not Found', bodyContent: '<div class="sw-page-content"><p>Journey not found.</p><a href="/journey">Back to journeys</a></div>', user: { login: req.session.login || '' } }));
    return;
  }
  try { requireJourneyAccess(journey, req.session, POLICY.TENANT); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Not Found', bodyContent: '<p>Not found.</p>', user: { login: req.session.login || '' } }));
    return;
  }

  var stageEntry = (journey.completedStages || []).find(function(cs) { return cs.skillName === skillName; });
  if (!stageEntry) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Not Found', bodyContent: '<div class="sw-page-content"><p>Stage not completed yet.</p></div>', user: { login: req.session.login || '' } }));
    return;
  }

  // res-s4 (AC4): clear this stage's own flag on reopen, if it was flagged --
  // placed BEFORE the early-return check below so it fires whether or not a
  // live session already exists (both are genuine "reopen" outcomes per
  // res-s1's own AC1). An unrelated flagged stage is untouched.
  if ((journey.flaggedStages || []).indexOf(skillName) !== -1) {
    var _clearedFlags = journey.flaggedStages.filter(function(s) { return s !== skillName; });
    _journeyStore.setJourneyFields(journeyId, { flaggedStages: _clearedFlags });
    journey.flaggedStages = _clearedFlags;
    try {
      _posthog.capture(req.session.login || journey.ownerId || journeyId, 'materiality_flag_cleared', {
        journeyId: journeyId, stageName: skillName, timestamp: new Date().toISOString()
      }, { company: req.session.tenantId || journey.tenantId });
    } catch (_phFlagClearErr) { /* fire-and-forget: PostHog failure must not fail an already-applied flag clear */ }
  }

  // AC1 safety-net re-check: session may already exist despite the step-nav
  // link having pointed here (a concurrent tab, or a race with the render).
  if (stageEntry.sessionId) {
    var existingSession = getGetHtmlSession()(stageEntry.sessionId);
    if (existingSession) {
      res.writeHead(303, { Location: '/skills/' + encodeURIComponent(existingSession.skillName || skillName) + '/sessions/' + encodeURIComponent(stageEntry.sessionId) + '/chat' });
      res.end();
      return;
    }
  }

  // AC2: no live session — create a fresh one, injecting this stage's own
  // artefact content as priorArtefacts (ADR-023: read fresh from disk).
  var repoRoot = getRepoRoot(req);
  var priorArtefacts = [];
  if (stageEntry.artefactPath) {
    var absPath = path.resolve(path.join(repoRoot, stageEntry.artefactPath));
    try {
      var content = fs.readFileSync(absPath, 'utf8');
      priorArtefacts.push({ path: stageEntry.artefactPath, content: content });
    } catch (_) {}
  }

  var sid = crypto.randomUUID();
  var sessionPath = path.join(repoRoot, 'artefacts', journey.featureSlug, 'sessions', sid);
  getRegisterHtmlSession()(sid, sessionPath, skillName, { productProfile: journey.productProfile || 'default', priorArtefacts: priorArtefacts, featureSlug: journey.featureSlug });
  getLinkSessionToJourney()(sid, journeyId);

  // AC3: point this stage's completedStages entry at the new session so a
  // future reopen uses the cheap existing-session path (AC1) instead.
  _journeyStore.updateCompletedStageSessionId(journeyId, skillName, sid);

  _posthog.capture(req.session.login || journey.ownerId || journeyId, 'earlier_stage_reopened', {
    skillName:   skillName,
    featureSlug: journey.featureSlug,
    journeyId:   journeyId
  }, { company: req.session.tenantId || journey.tenantId });

  // ep1-s6: "stage navigation" -- unifies with the event above under the
  // shared cross-channel shape, additionally capturing the FROM stage
  // (journey.activeSkill, the stage the operator was on before this
  // backward nav) alongside the TO stage (skillName) -- 'earlier_stage_reopened'
  // above only ever captured the destination.
  _logCrossChannelEvent('stage_navigation', {
    featureSlug: journey.featureSlug, stage: skillName, fromStage: journey.activeSkill || null, toStage: skillName,
    operatorId: req.session.login || undefined
  });

  res.writeHead(303, { Location: '/skills/' + encodeURIComponent(skillName) + '/sessions/' + sid + '/chat' });
  res.end();
}

// ---------------------------------------------------------------------------
// sdg.1 — Strategy grounding modal (new-product upload gate)
// ---------------------------------------------------------------------------

/**
 * GET /journey/:journeyId/reference-modal (sdg.1)
 * Renders the strategy grounding upload modal.
 */
async function handleGetReferenceModal(req, res, pool) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  if (!journey) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Not Found', bodyContent: '<p>Journey not found.</p>', user: { login: req.session.login || '' } }));
    return;
  }
  var safeId = escHtml(journeyId);
  var featureName = escHtml(journey.featureSlug || '');

  var body = [
    '<style>',
    '.rm-page{max-width:560px;margin:48px auto;padding:0 24px}',
    '.rm-title{font-size:22px;font-weight:700;margin:0 0 8px}',
    '.rm-sub{font-size:14px;color:var(--muted);margin:0 0 28px}',
    '.rm-label{display:block;font-size:13px;font-weight:600;margin-bottom:6px}',
    '.rm-hint{font-size:12px;color:var(--muted);margin:6px 0 20px}',
    '.rm-file-input{width:100%;padding:8px;border:1px dashed var(--line);border-radius:6px;font-size:13px;background:var(--surface);cursor:pointer}',
    '.rm-error{display:none;color:#c0392b;font-size:12px;margin-top:6px}',
    '.rm-actions{display:flex;gap:12px;margin-top:24px;align-items:center}',
    '.rm-skip{font-size:13px;color:var(--muted);background:none;border:none;cursor:pointer;padding:0}',
    '</style>',
    '<div class="rm-page">',
      '<h1 class="rm-title">Ground this feature in strategy</h1>',
      '<p class="rm-sub">Upload one or more markdown files containing strategy, market data, or research. These will be injected into your /ideate and /discovery sessions.</p>',
      '<label class="rm-label" for="rm-file-input">Upload markdown files</label>',
      '<input id="rm-file-input" class="rm-file-input" type="file" accept=".md" multiple',
      '  aria-label="Upload one or more markdown strategy or data files" />',
      '<p class="rm-hint">Accepts .md files up to 1 MB each. UTF-8 text only.</p>',
      '<div id="rm-error" class="rm-error" role="alert" aria-live="polite"></div>',
      '<div class="rm-actions">',
        '<button id="rm-upload-btn" class="sw-btn sw-btn--primary" type="button">Upload and continue</button>',
        '<form method="POST" action="/api/journey/' + safeId + '/reference-modal/skip" style="margin:0">',
          _csrf.csrfField(await _csrf.generateCsrfToken(req)),
          '<button class="rm-skip" type="submit">Skip — continue without files</button>',
        '</form>',
      '</div>',
    '</div>',
    '<script>',
    '(function(){',
    '  var btn = document.getElementById("rm-upload-btn");',
    '  var inp = document.getElementById("rm-file-input");',
    '  var err = document.getElementById("rm-error");',
    '  btn.addEventListener("click", async function() {',
    '    var files = Array.from(inp.files || []);',
    '    if (!files.length) {',
    '      err.textContent = "Please select at least one file, or click Skip.";',
    '      err.style.display = "block"; return;',
    '    }',
    '    err.style.display = "none";',
    '    btn.disabled = true; btn.textContent = "Uploading…";',
    '    var payloads = await Promise.all(files.map(function(f) {',
    '      return new Promise(function(resolve) {',
    '        var reader = new FileReader();',
    '        reader.onload = function(e) {',
    '          var b64 = btoa(String.fromCharCode.apply(null, new Uint8Array(e.target.result)));',
    '          resolve({ name: f.name, size: f.size, contentBase64: b64 });',
    '        };',
    '        reader.readAsArrayBuffer(f);',
    '      });',
    '    }));',
    '    var resp = await fetch("/api/journey/' + safeId + '/reference-upload", {',
    '      method: "POST",',
    '      headers: { "Content-Type": "application/json" },',
    '      body: JSON.stringify({ files: payloads })',
    '    });',
    '    var data = await resp.json();',
    '    if (resp.ok || data.saved && data.saved.length > 0) {',
    '      window.location.href = "/api/journey/' + safeId + '/reference-modal/start";',
    '    } else {',
    '      err.textContent = data.errors ? data.errors.map(function(e) { return e.name + ": " + e.error; }).join("; ") : "Upload failed.";',
    '      err.style.display = "block";',
    '      btn.disabled = false; btn.textContent = "Upload and continue";',
    '    }',
    '  });',
    '})();',
    '</script>'
  ].join('\n');

  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(await _renderShellWithNav(pool, req.session.tenantId, { title: 'Strategy grounding — ' + featureName, bodyContent: body, user: { login: req.session.login || '' }, active: 'journey' }));
}

/**
 * GET /api/journey/:journeyId/reference-modal/start (sdg.1)
 * Starts the first skill session after the upload modal (or after skip).
 */
async function handleGetReferenceModalStart(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  if (!journey) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Not Found', bodyContent: '<p>Journey not found.</p>', user: { login: req.session.login || '' } }));
    return;
  }
  var startSkill  = journey.pendingStartSkill || 'discovery';
  var featureSlug = journey.featureSlug || '';
  var profileName = journey.productProfile || 'default';
  var repoRoot    = getRepoRoot(req);

  var sid         = crypto.randomUUID();
  var sessionPath = path.join(repoRoot, 'artefacts', featureSlug, 'sessions', sid);

  // sdg.4: pass the journey's uploaded reference files (sdg.1/sdg.2) through
  // to the system prompt builder, so /ideate (or /discovery) can inject them.
  getRegisterHtmlSession()(sid, sessionPath, startSkill, {
    productProfile: profileName,
    featureSlug: featureSlug,
    referenceFiles: journey.referenceFiles && journey.referenceFiles.length ? journey.referenceFiles : undefined
  });
  getLinkSessionToJourney()(sid, journeyId);
  if (_journeyStore.setActiveSession) {
    _journeyStore.setActiveSession(journeyId, sid, startSkill);
  }
  try { _journeyDisk.updateStage(featureSlug, startSkill, { status: 'active', sessionId: sid }, repoRoot); } catch (_) {}

  res.writeHead(303, { Location: '/skills/' + encodeURIComponent(startSkill) + '/sessions/' + sid + '/chat' });
  res.end();
}

/**
 * POST /api/journey/:journeyId/reference-modal/skip (sdg.1)
 * Skips the upload modal and proceeds to the first skill session.
 */
async function handlePostReferenceModalSkip(req, res) {
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  req.params = req.params || {};
  return handleGetReferenceModalStart(req, res);
}

// ---------------------------------------------------------------------------
// Step 7 — Reference folder upload UI
// ---------------------------------------------------------------------------

/**
 * Sanitise a user-supplied doc name to a safe filesystem filename stem.
 * Returns null if the name is invalid.
 * @param {string} raw
 * @returns {string|null}
 */
function _sanitiseRefFilename(raw) {
  if (!raw || typeof raw !== 'string') return null;
  var stem = raw.trim()
    .toLowerCase()
    .replace(/\.md$/, '')           // strip trailing .md if user typed it
    .replace(/[^a-z0-9_-]/g, '-')  // replace unsafe chars
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return stem.length > 0 ? stem : null;
}

/**
 * GET /journey/:journeyId/reference
 * Lists existing reference docs and shows an upload (paste) form.
 */
async function handleGetReference(req, res, pool) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  if (!journey) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Not Found', bodyContent: '<div class="sw-page-content"><p>Journey not found.</p><a href="/journey">Back</a></div>', user: { login: req.session.login || '' } }));
    return;
  }

  var featureSlug = journey.featureSlug || '';
  var repoRoot = getRepoRoot(req);
  var refDir = path.join(repoRoot, 'artefacts', featureSlug, 'reference');
  var existingFiles = [];
  if (fs.existsSync(refDir)) {
    existingFiles = fs.readdirSync(refDir)
      .filter(function(f) { return f.endsWith('.md') || f.endsWith('.txt'); })
      .sort();
  }

  var safeId = escHtml(journeyId);
  var featureName = escHtml(featureSlug.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/-/g, ' '));

  var fileList = existingFiles.length > 0
    ? existingFiles.map(function(f) {
        var stat;
        try { stat = fs.statSync(path.join(refDir, f)); } catch (_) {}
        var size = stat ? Math.round(stat.size / 1024 * 10) / 10 + ' KB' : '';
        return '<li class="rf-file"><span class="rf-filename">📄 ' + escHtml(f) + '</span>' +
          (size ? '<span class="rf-size">' + escHtml(size) + '</span>' : '') + '</li>';
      }).join('')
    : '<li class="rf-empty">No reference docs yet — add one below.</li>';

  var body = [
    '<style>',
    '.rf-page{max-width:660px;margin:0 auto;padding:28px 24px}',
    '.rf-hdr{margin-bottom:28px}',
    '.rf-eyebrow{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:0 0 6px}',
    '.rf-title{font-size:20px;font-weight:700;margin:0 0 4px}',
    '.rf-sub{font-size:13px;color:var(--muted);margin:0}',
    '.rf-section{margin-bottom:28px}',
    '.rf-section h2{font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:0 0 12px}',
    '.rf-filelist{list-style:none;margin:0;padding:0}',
    '.rf-file{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border:1px solid var(--line);border-radius:6px;margin-bottom:6px;background:var(--surface);font-size:13px}',
    '.rf-filename{font-family:var(--mono);font-size:12px}',
    '.rf-size{font-size:11px;color:var(--muted)}',
    '.rf-empty{font-size:13px;color:var(--muted);padding:10px 0}',
    '.rf-form-row{margin-bottom:16px}',
    '.rf-label{display:block;font-size:13px;font-weight:600;margin-bottom:5px}',
    '.rf-hint{font-size:12px;color:var(--muted);margin-top:4px}',
    '.rf-input{width:100%;box-sizing:border-box;padding:8px 12px;border:1px solid var(--line);border-radius:6px;font-size:13px;background:var(--bg);color:var(--ink);font-family:inherit}',
    '.rf-textarea{width:100%;box-sizing:border-box;padding:8px 12px;border:1px solid var(--line);border-radius:6px;font-size:12px;background:var(--bg);color:var(--ink);font-family:var(--mono);line-height:1.5;resize:vertical}',
    '.rf-input:focus,.rf-textarea:focus{outline:2px solid var(--accent,#0969da);border-color:transparent}',
    '.rf-actions{display:flex;align-items:center;gap:12px}',
    '.rf-back{font-size:13px;color:var(--muted)}',
    '</style>',
    '<div class="rf-page">',
      '<div class="rf-hdr">',
        '<p class="rf-eyebrow">Reference docs</p>',
        '<h1 class="rf-title">' + featureName + '</h1>',
        '<p class="rf-sub">Files here are automatically loaded into the Design skill system prompt.</p>',
      '</div>',
      '<section class="rf-section">',
        '<h2>Existing docs (' + existingFiles.length + ')</h2>',
        '<ul class="rf-filelist">' + fileList + '</ul>',
      '</section>',
      '<section class="rf-section">',
        '<h2>Add a reference doc</h2>',
        '<form method="POST" action="/api/journey/' + safeId + '/reference">',
          _csrf.csrfField(await _csrf.generateCsrfToken(req)),
          '<div class="rf-form-row">',
            '<label class="rf-label" for="rf-name">Document name</label>',
            '<input id="rf-name" class="rf-input" name="filename" type="text" placeholder="e.g. solution-architecture or ux-wireframe" required>',
            '<p class="rf-hint">Saved as <code>[name].md</code> in the reference folder. Alphanumeric and hyphens only.</p>',
          '</div>',
          '<div class="rf-form-row">',
            '<label class="rf-label" for="rf-content">Content</label>',
            '<textarea id="rf-content" class="rf-textarea" name="content" rows="18" placeholder="Paste markdown, text, or structured content here..." required></textarea>',
            '<p class="rf-hint">Markdown is rendered in the design skill. Max 100 KB.</p>',
          '</div>',
          '<div class="rf-actions">',
            '<button type="submit" class="sw-btn sw-btn--primary">Save reference doc</button>',
            '<a href="javascript:history.back()" class="rf-back">Cancel</a>',
          '</div>',
        '</form>',
      '</section>',
    '</div>'
  ].join('');

  var html = await _renderShellWithNav(pool, req.session.tenantId, { title: 'Reference docs — ' + featureName, bodyContent: body, user: { login: req.session.login || '' }, active: 'journey' });
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

/**
 * POST /api/journey/:journeyId/reference
 * Saves a new reference doc to artefacts/{featureSlug}/reference/{filename}.md.
 */
async function handlePostReference(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  try { requireJourneyAccess(journey, req.session, POLICY.TENANT); } // shot-s1: the journey's own tenant only
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Not Found', bodyContent: '<p>Journey not found.</p>', user: { login: req.session.login || '' } }));
    return;
  }

  var body = await _readFormBody(req);
  var rawFilename = (body.filename || '').trim();
  var content     = (body.content  || '').trim();

  var stem = _sanitiseRefFilename(rawFilename);
  if (!stem) {
    res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Error', bodyContent: '<div class="sw-page-content"><p>Invalid filename. Use letters, numbers, and hyphens only.</p><a href="javascript:history.back()">Back</a></div>', user: { login: req.session.login || '' } }));
    return;
  }
  if (!content) {
    res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Error', bodyContent: '<div class="sw-page-content"><p>Content cannot be empty.</p><a href="javascript:history.back()">Back</a></div>', user: { login: req.session.login || '' } }));
    return;
  }
  if (content.length > 100 * 1024) {
    res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Error', bodyContent: '<div class="sw-page-content"><p>Content too large (max 100 KB).</p><a href="javascript:history.back()">Back</a></div>', user: { login: req.session.login || '' } }));
    return;
  }

  var featureSlug = journey.featureSlug || '';
  var repoRoot = getRepoRoot(req);
  var refDir  = path.join(repoRoot, 'artefacts', featureSlug, 'reference');
  var filePath = path.join(refDir, stem + '.md');

  // Path traversal guard
  var resolvedRoot = path.resolve(repoRoot);
  if (!path.resolve(filePath).startsWith(resolvedRoot + path.sep)) {
    res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Error', bodyContent: '<p>Invalid filename.</p>', user: { login: req.session.login || '' } }));
    return;
  }

  try {
    fs.mkdirSync(refDir, { recursive: true });
    fs.writeFileSync(filePath, content, 'utf8');
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Error', bodyContent: '<div class="sw-page-content"><p>Failed to save: ' + escHtml(err.message) + '</p></div>', user: { login: req.session.login || '' } }));
    return;
  }

  res.writeHead(303, { Location: '/journey/' + encodeURIComponent(journeyId) + '/reference' });
  res.end();
}

/**
 * POST /api/journey/:journeyId/reference-upload (sdg.1)
 * Accepts JSON body { files: [{name, size, contentBase64}] }.
 * Validates each file, writes valid files to disk, updates journey.referenceFiles.
 * Returns JSON { saved: [...], errors: [...] }.
 */
async function handlePostReferenceUpload(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  try { requireJourneyAccess(journey, req.session, POLICY.TENANT); } // shot-s1: the journey's own tenant only
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Journey not found' }));
    return;
  }

  var body = req.body;
  if (!body) {
    body = await _readJsonBody(req);
  }
  var files = (body && Array.isArray(body.files)) ? body.files : [];

  var repoRoot    = getRepoRoot(req);
  var featureSlug = journey.featureSlug || '';
  var validator   = require('../modules/reference-validator');

  var saved  = [];
  var errors = [];

  // Path traversal guard (shot-s1): one name that is not a plain file name refuses the whole upload, before any write.
  if (files.some(function(x) { var n = ((x && x.name) || '').trim(); return n !== '' && !validator.isPlainFileName(n); })) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Invalid filename: path traversal detected' }));
    return;
  }

  for (var i = 0; i < files.length; i++) {
    var f = files[i];
    var filename = (f.name || '').trim();

    var contentBuf;
    try {
      contentBuf = Buffer.from(f.contentBase64 || '', 'base64');
    } catch (_) {
      errors.push({ name: filename, error: 'Failed to decode file content' });
      continue;
    }

    var result = validator.validateReferenceFile({ name: filename, size: f.size || contentBuf.length, content: contentBuf });
    if (!result.valid) {
      errors.push({ name: filename, error: result.error });
      continue;
    }

    try {
      validator.writeReferenceFile(repoRoot, featureSlug, filename, contentBuf.toString('utf8'));
      saved.push(filename);
    } catch (err) {
      errors.push({ name: filename, error: err.message });
    }
  }

  // Update journey.referenceFiles — re-upload replaces the prior list (AC4)
  if (saved.length > 0) {
    var newEntries = saved.map(function(name) {
      var f2 = files.find(function(x) { return x.name === name; });
      return { path: 'artefacts/' + featureSlug + '/reference/' + name, sizeBytes: f2 ? (f2.size || 0) : 0 };
    });
    var journeySnap = {};
    updateJourneyReferenceFiles(journeySnap, newEntries);
    _journeyStore.setJourneyFields(journeyId, { referenceFiles: journeySnap.referenceFiles });
  }

  var status = errors.length > 0 && saved.length === 0 ? 400 : (errors.length > 0 ? 207 : 200);
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ saved: saved, errors: errors }));
}

function _readJsonBody(req) {
  return new Promise(function(resolve) {
    if (req.body !== undefined) { resolve(req.body); return; }
    var raw = '';
    req.on('data', function(c) { raw += c; });
    req.on('end', function() {
      try { resolve(JSON.parse(raw)); } catch (_) { resolve({}); }
    });
    req.on('error', function() { resolve({}); });
  });
}

// gac-s10b1c1: refuse the move on when the organisation's rule file cannot be read or is malformed. The recovery wording (the nine class
// sentences, their statuses and the malformed sentence) lives in modules/rule-file-wording.js, the one source the gates view shares with
// this refusal. gac-s10b2b2: eight classes end with a pointer to the refresh control on the gates view (see _REFRESH_CLASSES). Never 403 for a repository that is not visible: the board relay turns a 403
// into "the security token is missing or expired".
var _ruleWording = require('../modules/rule-file-wording');
var _RULE_FILE_HEAD = 'Rule file governance/tenant-rules.json';
var _RULE_FILE_TAIL = ' The stage is already recorded as complete and its artefact committed; this refusal stops the move on to the next stage.';
var _RULE_FILE_UNREADABLE = _ruleWording.UNREADABLE;
var _RULE_FILE_MALFORMED_SENTENCE = _ruleWording.MALFORMED_SENTENCE;
// gac-s10b2b2: for these classes (and a malformed file) the recovery is a refresh on the gates view for the journey's product. The two
// other classes (tenant-mismatch, product-not-found) get no pointer: the view answers 404 for another organisation's product, and the refresh route for a missing one.
var _REFRESH_CLASSES = { 'repository-not-visible': 1, 'fetch-failed': 1, 'timeout': 1, 'not-a-file': 1, 'reader-not-wired': 1, 'provider-unsupported': 1, 'lookup-failed': 1 };
var _REFRESH_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
var _REFRESH_URL = /^\/gates\?product=[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
// The address of the gates view for the journey's product, from a validated UUID only (lower-cased), or null.
function _refreshUrlFor(journey) {
  var id = journey && journey.productId;
  return (typeof id === 'string' && _REFRESH_UUID.test(id)) ? '/gates?product=' + id.toLowerCase() : null;
}

function _logRuleFileEvent(event) {
  try { console.log(JSON.stringify(event)); } catch (_) { /* a log failure never changes a refusal */ }
}

// Reads the rules once for one journey and one stage. Returns { rules, refusal }: `rules` is the one resolvedRules object
// (undefined for a stage with no rule checks, which is never read and never refused), `refusal` is null or { status, body }.
// Only the states unreadable and malformed refuse; every other state proceeds.
async function _readRulesForJourney(req, journey, stage, pool) {
  if (!stage || !Object.prototype.hasOwnProperty.call(_gateChecks.STAGE_GATES, stage)) return { rules: undefined, refusal: null };
  var rules;
  try {
    rules = await _tenantRules.resolveTenantRules({
    journeyTenantId: journey.tenantId || null,
    sessionTenantId: req.session.tenantId || null,
    productId: journey.productId || null,
    token: req.session.accessToken,
    login: req.session.login || '',
    pool: pool || undefined,
    // The resolver reports a tenant mismatch here; it is logged as the one refusal event. Its other reports are not logged
    // twice: the handler logs every other refusal itself.
    log: function (e) {
      if (e && e.reason === 'tenant-mismatch') _logRuleFileEvent({ event: 'rule_file_unreadable', class: 'tenant-mismatch', reason: 'tenant-mismatch', stage: stage });
    }
    });
  } catch (_resolveErr) {
    // Fail closed: a resolver that throws is a platform fault, refused like any other lookup fault (never a silent pass).
    rules = { state: 'unreadable', class: 'lookup-failed' };
  }
  if (rules && rules.state === 'unreadable') {
    var row = _RULE_FILE_UNREADABLE[rules.class] || _RULE_FILE_UNREADABLE['fetch-failed'];
    var cls = _RULE_FILE_UNREADABLE[rules.class] ? rules.class : 'fetch-failed';
    if (cls !== 'tenant-mismatch') _logRuleFileEvent({ event: 'rule_file_unreadable', class: cls, stage: stage });
    var _unreadableBody = { error: 'rule-file-unreadable', message: _RULE_FILE_HEAD + ': ' + row.sentence + _RULE_FILE_TAIL, detail: cls };
    var _unreadableUrl = _REFRESH_CLASSES[cls] ? _refreshUrlFor(journey) : null;
    if (_unreadableUrl) { _unreadableBody.message += _ruleWording.REFRESH_SENTENCE; _unreadableBody.refreshUrl = _unreadableUrl; }
    return { rules: rules, refusal: { status: row.status, body: _unreadableBody } };
  }
  if (rules && rules.state === 'malformed') {
    var reason = rules.reason || 'the file is not valid';
    _logRuleFileEvent({ event: 'rule_file_malformed', reason: reason, stage: stage });
    var _malformedBody = { error: 'rule-file-malformed', message: _RULE_FILE_HEAD + ' is malformed: ' + reason + '. ' + _RULE_FILE_MALFORMED_SENTENCE + _RULE_FILE_TAIL, detail: reason };
    var _malformedUrl = _refreshUrlFor(journey);
    if (_malformedUrl) { _malformedBody.message += _ruleWording.REFRESH_SENTENCE; _malformedBody.refreshUrl = _malformedUrl; }
    return { rules: rules, refusal: { status: 422, body: _malformedBody } };
  }
  return { rules: rules, refusal: null };
}

// gac-s10b1c2: a browser (Accept: text/html) from the journey form gets a titled page with the escaped message and a back link,
// sent with the refusal's own status; every other caller (the board relay, a script) still gets the JSON body. The shared
// navigation wrapper is used when a pool is available, as the definition of ready page does (web-ui-patterns.md).
async function _sendRuleFileRefusal(req, res, refusal, pool) {
  var wantsPage = /text\/html/.test(String((req && req.headers && req.headers.accept) || ''));
  if (!wantsPage) {
    res.writeHead(refusal.status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(refusal.body));
    return;
  }
  var render = pool && req.session ? function (o) { return _renderShellWithNav(pool, req.session.tenantId, Object.assign({ active: 'journey' }, o)); } : function (o) { return Promise.resolve(renderShell(o)); };
  var html = await render({
    title: 'Rule file refused',
    user: { login: (req.session && req.session.login) || '' },
    bodyContent: '<div class="sw-page-content"><h1>The rule file stopped this stage moving on</h1>' +
      '<p>' + escHtml(String(refusal.body.message || '')) + '</p>' +
      (typeof refusal.body.refreshUrl === 'string' && _REFRESH_URL.test(refusal.body.refreshUrl) ? '<p><a href="' + escHtml(refusal.body.refreshUrl) + '">Open the gates view for this product</a></p>' : '') +
      '<p><a href="/journey">Back to journeys</a></p></div>'
  });
  res.writeHead(refusal.status, { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
  res.end(html);
}

/**
 * POST /api/journey/:journeyId/gate-confirm — save artefact, build handoff, route to next stage.
 */
async function handlePostGateConfirm(req, res, pool) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  if (!journey) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Not Found', bodyContent: '<p>Journey not found.</p>' }));
    return;
  }
  var activeSessionId = journey.activeSessionId;
  var session = getGetHtmlSession()(activeSessionId);
  if (!session) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Not Found', bodyContent: '<p>Session not found.</p>' }));
    return;
  }
  if (!session.done) {
    res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Error', bodyContent: '<p>Session not complete yet.</p>' }));
    return;
  }
  var artefactRelPath = session.artefactPath || '';
  var repoRoot = getRepoRoot(req);
  var absPath = path.resolve(path.join(repoRoot, artefactRelPath));
  var resolvedRoot = path.resolve(repoRoot);
  // Security: path traversal check
  if (!absPath.startsWith(resolvedRoot + path.sep) && absPath !== resolvedRoot) {
    res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Error', bodyContent: '<p>Invalid artefact path.</p>' }));
    return;
  }
  // Write artefact to disk (keeps VS Code / IDE / CLI usage working)
  if (!fs.existsSync(absPath)) {
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, session.artefactContent || '', 'utf8');
  }
  // Persist artefact content to Postgres (web UI primary durable store — disk is wiped on Fly deploys)
  if (process.env.DATABASE_URL) {
    try {
      await require('../adapters/journey-store-pg').saveArtefact(journeyId, session.skillName, artefactRelPath, session.artefactContent || '');
    } catch (_pgArtErr) {
      console.error('[artefact] Postgres save failed:', _pgArtErr.message);
    }
  }
  // sdg.6: post-completion metrics hook, /ideate and /discovery only (per
  // that story's scope). Disk write above precedes this, per ougl disk
  // canonicity — read the artefact back from disk rather than trusting
  // session.artefactContent directly.
  if (session.skillName === 'ideate' || session.skillName === 'discovery') {
    try {
      var _strategyMetrics = require('../modules/strategy-metrics');
      var _diskArtefactContent = fs.readFileSync(absPath, 'utf8');
      var _refFiles = journey.referenceFiles || [];
      var _calloutResult = _strategyMetrics.detectCalloutMarkers(_diskArtefactContent);
      var _workspaceDir = path.join(repoRoot, 'workspace');
      _strategyMetrics.recordMetrics(_workspaceDir, {
        featureSlug:        journey.featureSlug,
        stage:               session.skillName,
        hasReferenceFiles:   _refFiles.length > 0,
        referenceFileCount:  _refFiles.length,
        referenceFileNames:  _refFiles.map(function(rf) { return path.basename(rf.path); }),
        calloutCount:        _calloutResult.count,
        totalSections:       _strategyMetrics.countSections(_diskArtefactContent)
      });
    } catch (_metricsErr) {
      console.error('[strategy-metrics] recordMetrics failed:', _metricsErr.message);
    }
  }
  // Call completeStage to record this stage (guard: auto-save may have already called this)
  if (!session._stageDone) {
    var _costUsd = null;
    try {
      var _computeCost = require('./skills').computeCostUsd;
      _costUsd = _computeCost(session.usage || null);
    } catch (_ce) {}
    var _usageSummary = session.usage ? Object.assign({ costUsd: _costUsd }, session.usage) : null;

    // das-s1 (AC1/AC2/AC4): dual-write the artefact to the product's
    // connected repo, alongside the existing local-disk write above (never a
    // replacement) -- BEFORE completeStage() is called, per the
    // write-then-verify sequencing this story's discovery flagged (ADR-023).
    // Any failure to resolve an owner/repo (ExportNotFoundError -- no linked
    // product or no repo connected -- but also e.g. no DB pool wired at all,
    // the normal state for local/CLI/disk-only usage with no DATABASE_URL)
    // is treated the same as "no connected repo" and skips the commit
    // entirely (AC4) -- matching every other optional Postgres-backed
    // feature in this codebase, which no-ops rather than fails when its pool
    // was never wired. Only a failure of the actual commit itself, once an
    // owner/repo WAS successfully resolved, blocks completion (AC2): session
    // ._stageDone stays unset so a retry re-attempts the commit, and a
    // clear, actionable error is returned WITHOUT calling completeStage() --
    // never a silently "completed" stage with no durable backing.
    //
    // acdg-s1: a resolution failure is only a legitimate silent skip when
    // this journey was never linked to a product in the first place
    // (journey.productId unset). When productId IS set, the system itself
    // believes this feature is linked -- a resolution failure in that case
    // is a genuine anomaly (e.g. the journeys-table row backing this lookup
    // is missing/stale, independent of the journeyStore's own in-memory
    // record) and must block + surface a clear error, not silently
    // disappear as if no product had ever been linked. This is the
    // confirmed root cause of new-feature-af17f555's own missing artefacts:
    // it was created via handlePostProductFeature (products.js), which
    // sets productId at creation time, yet ownerRepoForFeature's separate
    // journeys-table lookup failed and was silently swallowed here.
    var _dasOwnerRepo = null;
    try {
      _dasOwnerRepo = await require('../adapters/export-data-source').ownerRepoForFeature(journey.featureSlug, req.session.accessToken);
    } catch (_dasResolveErr) {
      if (journey.productId) {
        // acdg-s2: distinguishable "failed" signal -- resolution-failure branch
        _logCrossChannelEvent('artefact_commit_failed', {
          featureSlug: journey.featureSlug, stage: session.skillName,
          reason: (_dasResolveErr && _dasResolveErr.message) || 'resolution failed', operatorId: req.session.login || undefined
        });
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          error: 'artefact-commit-failed',
          message: 'Could not resolve the connected repository for this feature. The stage has NOT been marked complete -- fix the underlying issue and try again.',
          detail: _dasResolveErr && _dasResolveErr.message
        }));
        return;
      }
      // acdg-s2: distinguishable "skipped" signal -- genuinely no product link
      _logCrossChannelEvent('artefact_commit_skipped', {
        featureSlug: journey.featureSlug, stage: session.skillName,
        reason: 'no connected repo', operatorId: req.session.login || undefined
      });
      _dasOwnerRepo = null; // genuinely no product link -- proceed unchanged
    }
    if (_dasOwnerRepo) {
      try {
        var _dasDiskContent = fs.readFileSync(absPath, 'utf8'); // ADR-023 disk canonicity -- read back what was just written, not session.artefactContent
        await require('../adapters/artefact-commit-writer').commitArtefact(
          artefactRelPath, _dasDiskContent, req.session.accessToken, _dasOwnerRepo.owner, _dasOwnerRepo.repo
        );
        // acdg-s2: distinguishable "succeeded" signal
        _logCrossChannelEvent('artefact_commit_succeeded', {
          featureSlug: journey.featureSlug, stage: session.skillName, operatorId: req.session.login || undefined
        });
      } catch (_dasCommitErr) {
        // acdg-s2: distinguishable "failed" signal -- commit-failure branch
        _logCrossChannelEvent('artefact_commit_failed', {
          featureSlug: journey.featureSlug, stage: session.skillName,
          reason: (_dasCommitErr && _dasCommitErr.message) || 'commit failed', operatorId: req.session.login || undefined
        });
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          error: 'artefact-commit-failed',
          message: 'Could not commit this stage\'s artefact to the connected repository. The stage has NOT been marked complete -- fix the underlying issue (re-authenticate, check repo access, or wait for a rate limit to clear) and try again.',
          detail: _dasCommitErr && _dasCommitErr.message
        }));
        return;
      }
    }

    session._stageDone = true;
    _journeyStore.completeStage(journeyId, session.skillName, artefactRelPath, _usageSummary, activeSessionId);
    _posthog.capture(req.session.login || journey.ownerId || journeyId, 'stage_completed', {
      skillName:    session.skillName,
      featureSlug:  journey.featureSlug,
      journeyId:    journeyId,
      costUsd:      _costUsd,
      inputTokens:  (session.usage || {}).input_tokens  || null,
      outputTokens: (session.usage || {}).output_tokens || null,
      model:        (session.usage || {}).model         || null,
      tenantId:     journey.tenantId || null
    }, { company: journey.tenantId || req.session.tenantId });
    if (_costUsd != null) {
      console.info(JSON.stringify({ event: 'stage_cost', journeyId: journeyId, stage: session.skillName, model: (session.usage || {}).model, costUsd: _costUsd, inputTokens: (session.usage || {}).input_tokens, outputTokens: (session.usage || {}).output_tokens }));
    }
  }

  // gac-s4: run the stage's rule checks and save every result (discovery, benefit-metric, definition, test-plan and
  // definition-of-ready). A warns-only failure is shown and the person continues; a save failure is said plainly. The
  // definition of ready refusal just below is unchanged: this block only saves its results first.
  var _gateStoryRaw = (journey.stories && journey.stories[journey.currentStoryIndex]) || (journey.storyList && journey.storyList[journey.currentStoryIndex]) || null;
  // gac-s10b1c1: read the organisation's rules once, here and not inside the `_stageDone` block above (production reaches
  // this handler with `_stageDone` already true). The stage is already recorded complete and its artefact committed, so a
  // refusal stops the move on, before any check is run or recorded.
  var _ruleRead = await _readRulesForJourney(req, journey, session.skillName, pool);
  if (_ruleRead.refusal) { await _sendRuleFileRefusal(req, res, _ruleRead.refusal, pool); return; }
  var _gateRun = await _gateChecks.runAndRecord({
    stage: session.skillName, absPath: absPath, repoRoot: repoRoot, validate: _validate, rules: _ruleRead.rules,
    tenantId: journey.tenantId || req.session.tenantId || '', featureSlug: journey.featureSlug,
    storyId: _gateStoryRaw && typeof _gateStoryRaw === 'object' ? (_gateStoryRaw.id || _gateStoryRaw.slug || null) : _gateStoryRaw,
    actor: req.session.login || '', productId: journey.productId || null
  });
  if (_gateRun.ran && session.skillName !== 'definition-of-ready' && _gateRun.mode === 'block' && _gateRun.failed.length) {
    res.writeHead(422, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'validation-failed', mode: 'block', detail: (_gateRun.modeProblem ? _gateRun.modeProblem + '. ' : '') + 'The stage is already recorded as complete; this refusal stops the move on to the next stage. ' + _gateRun.failed.map(function(c) { return c.detail || c.name; }).join('; ') }));
    return;
  }
  // gac-s18c: a failed block-mode added check of the organisation refuses the move on at every stage (the results are already saved).
  if (_gateChecks.orgRefuses(_gateRun, session.skillName)) {
    await _gateChecks.sendOrgRefusal(req, res, _gateRun, pool ? function (o) { return _renderShellWithNav(pool, req.session.tenantId, Object.assign({ active: 'journey' }, o)); } : function (o) { return Promise.resolve(renderShell(o)); });
    return;
  }
  // A warning or a recording problem is shown on the page the redirect goes to (post-redirect-get), so refreshing it
  // cannot confirm the stage a second time.
  if (_gateChecks.needsNotice(_gateRun)) _gateChecks.holdRedirectForNotice(res, req.session, journeyId, _gateRun, req);

  // cdg.4: validate DoR artefact before state write (ADR-023: disk → validate → state)
  if (session.skillName === 'definition-of-ready') {
    var validateResult;
    try {
      validateResult = _validate(absPath, 'definition-of-ready', repoRoot, undefined, _gateChecks.settingsForGate('definition-of-ready', _ruleRead.rules));
    } catch (validErr) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: validErr.message }));
      return;
    }
    if (validateResult.exitCode !== 0) {
      // gac-s3 (AC6): a gate result shown to a person offers a link to the gates view with that gate selected.
      // The checks run here are the definition of ready rule gate.
      // gac-s10c1a: a raised value that caused the failure says so; a readiness file with no story reference header, judged against
      // a raised minimum, is logged once (the validator names that case only when the effective minimum is above the platform floor).
      var _orgSentence = _gateChecks.thresholdSentence(String(validateResult.stderr || ''), _ruleRead.rules);
      var _failureText = String(validateResult.stderr || '') + (_orgSentence ? (validateResult.stderr ? '\n' : '') + _orgSentence : '');
      if (/^H2 FAIL: the definition-of-ready artefact has no story reference header/.test(String(validateResult.stderr || ''))) {
        _logRuleFileEvent({ event: 'org_thresholds_not_applied', stage: 'definition-of-ready', story: (_gateStoryRaw && typeof _gateStoryRaw === 'object' ? (_gateStoryRaw.id || _gateStoryRaw.slug || null) : _gateStoryRaw) || null, reason: 'no story reference header' });
      }
      var _gateUrl = '/gates?gate=' + _gatePanel.gateId('definition-of-ready', 'rule') + '#gate-panel';
      var _wantsPage = /text\/html/.test(String((req.headers && req.headers.accept) || ''));
      if (_wantsPage) {
        res.writeHead(422, { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
        // The shared navigation wrapper is used when a pool is available (web-ui-patterns.md); the board relay passes none and never asks for HTML.
        var _renderFailure = pool ? function (o) { return _renderShellWithNav(pool, req.session.tenantId, Object.assign({ active: 'journey' }, o)); } : function (o) { return Promise.resolve(renderShell(o)); };
        res.end(await _renderFailure({
          title: 'Definition of ready check failed',
          user: { login: req.session.login || '' },
          bodyContent: '<div class="sw-page-content"><h1>The definition of ready check did not pass</h1>' +
            '<p>Exit code ' + escHtml(String(validateResult.exitCode)) + '.</p>' +
            (_failureText ? '<pre style="white-space:pre-wrap">' + escHtml(_failureText) + '</pre>' : '') +
            '<p><a href="' + escHtml(_gateUrl) + '">See what this gate checks and where its rule is written</a></p>' +
            '<p><a href="/journey">Back to journeys</a></p></div>'
        }));
        return;
      }
      res.writeHead(422, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation-failed', mode: 'block', exitCode: validateResult.exitCode, detail: _failureText, gateUrl: _gateUrl, gateName: 'Definition of ready, rule gate' }));
      return;
    }
  }

  // owle.6 / wsd-s2 / wsd-s4: notify pipeline-state writer (after disk write + completeStage).
  // `await`ed since the wired writer may now be the async GitHub-API writer
  // (production, where isRealCheckout is always false) rather than the
  // synchronous local-fs writer -- awaiting a non-promise (the local-fs
  // writer's return value) is a no-op, so this is safe for both.
  //
  // wsd-s4: owner/repo are resolved FRESH and UNCONDITIONALLY here, not
  // reused from `_dasOwnerRepo` above. Root cause (found via wsd-s3's own
  // live-verification follow-up): dcuf-s1 already moved the real,
  // live-chat-driven stage-completion logic (including `_dasOwnerRepo`'s
  // own resolution) out of this file's `if (!session._stageDone)` block and
  // into skills.js's chat-turn handler, specifically because that block is
  // "unreachable in practice" here -- skills.js sets `session._stageDone =
  // true` during the actual chat turn, before the operator ever reaches
  // this gate-confirm request, so this file's own guard almost always sees
  // `_stageDone` already true and skips its body entirely (including
  // `_dasOwnerRepo`'s resolution). `req.session.accessToken` remains valid
  // regardless of that flag; only `owner`/`repo` need their own resolution.
  var _pipelineStateOwnerRepo = null;
  try {
    _pipelineStateOwnerRepo = await require('../adapters/export-data-source').ownerRepoForFeature(journey.featureSlug, req.session.accessToken);
  } catch (_psResolveErr) {
    _pipelineStateOwnerRepo = null; // no connected repo / unresolved -- writer surfaces this itself (AC4/AC5-style failure visibility)
  }
  var _pipelineStateContext = {
    token: req.session.accessToken,
    owner: _pipelineStateOwnerRepo && _pipelineStateOwnerRepo.owner,
    repo:  _pipelineStateOwnerRepo && _pipelineStateOwnerRepo.repo,
  };
  var stateWriteSucceeded = false;
  try {
    var stateUpdate = {};
    if (session.skillName === 'discovery') {
      stateUpdate.discoveryStatus = 'complete';
      stateUpdate.artefact = artefactRelPath;
    } else if (session.skillName === 'definition-of-ready') {
      stateUpdate.dorStatus = 'signed-off';
      stateUpdate.stage = 'branch-complete';
      stateUpdate.updatedAt = new Date().toISOString().slice(0, 10);
    } else {
      stateUpdate.stage = session.skillName;
    }
    var currentStory = journey.stories && journey.stories[journey.currentStoryIndex];
    var storyId = currentStory ? (currentStory.id || currentStory.slug || null) : null;
    var _pipelineStateWriteResult = await _pipelineStateWriter(journey.featureSlug, storyId, stateUpdate, _pipelineStateContext);
    stateWriteSucceeded = true;
    // css-s3 (AC2, Task 7): a genuine cross-surface conflict was detected
    // and resolved to pipeline-state.json's own value -- correct THIS
    // SIDE too by treating the resolved stage as if it were what just
    // completed, for every downstream decision below (trace emission,
    // nextStage computation, PER_STORY_SEQ handling, setActiveSession
    // calls) that already keys off session.skillName. A standalone
    // Postgres write at this point would be overwritten again by those
    // same downstream calls later in this same request -- see
    // decisions.md's Task 7 ARCH entry for the full safety analysis
    // (completeStage() already persisted the TRUE historical skillName at
    // line ~2737, well before this point, so that record is never
    // affected by this reassignment).
    //
    // Critical fix (found at this task's own independent review): the
    // resolved value is NOT guaranteed to be one of the 8 outer-loop stage
    // names the web journey's own STAGE_SEQUENCE models. pipeline-state.
    // json's feature-level `stage` schema enum is far broader (23 values,
    // confirmed via .github/pipeline-state.schema.json), and the STORY-
    // level `stage` field (the one this actual conflict path writes) has
    // no enum constraint at all -- "infra-plan"/"schema-migration-review"
    // below are free-form session.skillName literals used elsewhere in
    // this same file's own trace-emission guards, not schema-enum members
    // (correction, 2026-10-25 review: an earlier version of this comment
    // mischaracterised them as such) -- making the real value space even
    // LESS constrained than a fixed enum would be, if anything reinforcing
    // why this guard is needed. Reassigning session.skillName to an
    // unmodeled value would make getNextStage() silently return null
    // (treated as "journey complete" -- a false completion) or, for
    // infra-plan/schema-migration-review specifically, fire THOSE
    // trace-emission guards using session fields
    // (infraPlanPath/migrationReviewPath) this session never populated,
    // fabricating an audit trace record for a sign-off that never
    // happened in this request. Only reassign when the resolved value is
    // actually representable in this journey model; otherwise, log the
    // gap and fall back to the original (pre-Task-7) behaviour -- the
    // pipeline-state.json side (AC2's primary, canonical-value guarantee)
    // is unaffected either way; only the journey-side "catch-up" is
    // skipped for a stage this model has no concept of.
    if (_pipelineStateWriteResult && _pipelineStateWriteResult.conflict) {
      var _resolvedStage = _pipelineStateWriteResult.conflict.resolved;
      if (_journeyStore.isKnownStage(_resolvedStage)) {
        console.info(JSON.stringify({
          event: 'cross_surface_conflict_corrected',
          featureSlug: journey.featureSlug,
          storyId: storyId,
          journeyStaleValue: session.skillName,
          resolvedValue: _resolvedStage
        }));
        session.skillName = _resolvedStage;
      } else {
        console.info(JSON.stringify({
          event: 'cross_surface_conflict_correction_skipped',
          featureSlug: journey.featureSlug,
          storyId: storyId,
          journeyStaleValue: session.skillName,
          resolvedValue: _resolvedStage,
          reason: 'resolved value is outside the web journey\'s own stage vocabulary (STAGE_SEQUENCE) -- correction skipped to avoid a false journey-completion or a fabricated trace record'
        }));
      }
    }

    // css-4 (AC2): opportunistic reconciliation -- if THIS SAME feature has
    // an open sync_log gap from a PRIOR request's own exhausted retry, use
    // this request's own already-live _pipelineStateContext/writer to
    // re-attempt it. Never blocks or changes this request's own outcome --
    // the gap check and re-attempt are both best-effort, wrapped in their
    // own try/catch, same non-blocking contract as every other optional
    // Postgres-backed feature in this file.
    //
    // css-s4 correctness fix: reconcile() no longer takes this request's
    // own storyId/stateUpdate -- it replays the GAP's OWN stored storyId/
    // stateUpdate (read back from journey_value), so an unrelated gap from
    // a different story/write is never resolved by THIS request's own
    // unrelated success. Only context/writerFn (this request's own live
    // token/owner/repo and already-wired writer) are passed through.
    if (process.env.DATABASE_URL) {
      try {
        var _reconcileResult = await require('../../sync/reconciliation').reconcile(
          journey.featureSlug, _pipelineStateContext, _pipelineStateWriter
        );
        if (_reconcileResult.resolved) {
          console.info(JSON.stringify({ event: 'reconciliation_gap_resolved', featureSlug: journey.featureSlug, storyId: storyId }));
        }
      } catch (_reconcileErr) {
        console.error('[reconciliation] check failed:', _reconcileErr.message);
      }
    }
  } catch (psErr) {
    console.error(JSON.stringify({ event: 'pipeline_state_write_failed', error: psErr.message }));
    // css-s2 (AC3): log a queryable reconciliation-gap entry once this
    // write's own retries (wsd-s2's internal retry loop, for the GitHub-API
    // writer; or the local-fs writer's own single-attempt failure) are
    // already exhausted by the time this catch block runs. DATABASE_URL-
    // guarded like every other optional-Postgres write in this file (e.g.
    // the saveArtefact call above). Never let this logging call itself
    // throw and mask the already-non-blocking failure path above.
    //
    // css-s4 correctness fix: storyId and stateUpdate (this request's own,
    // still in scope from earlier in this same function) are now passed
    // through and stored alongside gateName, so a later reconcile() call
    // can replay THIS SPECIFIC failed write instead of substituting
    // whatever an unrelated, subsequent request happens to be writing.
    if (process.env.DATABASE_URL) {
      try {
        await require('../adapters/sync-log').logReconciliationGap(
          journey.featureSlug, journey.tenantId || req.session.tenantId || null, session.skillName, storyId, stateUpdate
        );
      } catch (_syncLogErr) {
        console.error('[sync-log] gap logging failed:', _syncLogErr.message);
      }
    }
  }

  // cdg.5: chain-hash trace emission -- only after successful state write (ADR-023)
  // If _writeTrace throws, exception propagates (state is already written and final)
  if (session.skillName === 'definition-of-ready' && stateWriteSucceeded) {
    var operatorEmail = '';
    try { operatorEmail = require('child_process').execSync('git config user.email', { encoding: 'utf8' }).trim(); } catch (_) {}
    _writeTrace({
      timestamp: new Date().toISOString(),
      featureSlug: journey.featureSlug,
      storyId: storyId,
      stage: session.skillName,
      operatorEmail: operatorEmail,
      exitCode: 0
    });
  }

  // inf.5: chain-hash trace emission for infra-plan sign-off (ADR-023)
  if (session.skillName === 'infra-plan' && stateWriteSucceeded) {
    var infraOperatorEmail = '';
    try { infraOperatorEmail = require('child_process').execSync('git config user.email', { encoding: 'utf8' }).trim(); } catch (_) {}
    var infraPlanPath = session.infraPlanPath ||
      ('artefacts/' + journey.featureSlug + '/infra/' + storyId + '-infra-plan.md');
    var infraPlanHash = '';
    try {
      var infraPlanAbsPath = path.resolve(path.join(repoRoot, infraPlanPath));
      var infraPlanContent = fs.readFileSync(infraPlanAbsPath, 'utf8');
      infraPlanHash = crypto.createHash('sha256').update(infraPlanContent).digest('hex');
    } catch (_e) {}
    _writeTrace({
      timestamp: new Date().toISOString(),
      featureSlug: journey.featureSlug,
      storyId: storyId,
      stage: session.skillName,
      event: 'infra-plan-sign-off',
      infraPlanPath: infraPlanPath,
      infraPlanHash: infraPlanHash,
      operatorEmail: infraOperatorEmail,
      exitCode: 0
    });
  }

  // mig.4: chain-hash trace emission for migration-review sign-off (ADR-023)
  if (session.skillName === 'schema-migration-review' && stateWriteSucceeded) {
    var migOperatorEmail = '';
    try { migOperatorEmail = require('child_process').execSync('git config user.email', { encoding: 'utf8' }).trim(); } catch (_) {}
    var migrationReviewPath = session.migrationReviewPath ||
      ('artefacts/' + journey.featureSlug + '/migrations/' + storyId + '-migration-review.md');
    var migrationReviewHash = '';
    try {
      var migReviewAbsPath = path.resolve(path.join(repoRoot, migrationReviewPath));
      var migReviewContent = fs.readFileSync(migReviewAbsPath, 'utf8');
      migrationReviewHash = crypto.createHash('sha256').update(migReviewContent).digest('hex');
    } catch (_e) {}
    _writeTrace({
      timestamp: new Date().toISOString(),
      featureSlug: journey.featureSlug,
      storyId: storyId,
      stage: session.skillName,
      event: 'migration-review-sign-off',
      migrationReviewPath: migrationReviewPath,
      migrationReviewHash: migrationReviewHash,
      operatorEmail: migOperatorEmail,
      exitCode: 0
    });
  }

  // Build priorArtefacts: Postgres-first (survives Fly deploys), disk fallback (local dev/CLI/IDE)
  var updatedJourney = _journeyStore.getJourney(journeyId);
  var _pgArtMap = {};
  if (process.env.DATABASE_URL) {
    try {
      var _pgArts = await require('../adapters/journey-store-pg').getArtefactsForJourney(journeyId);
      _pgArts.forEach(function(a) { _pgArtMap[a.skill_name] = { content: a.content, path: a.artefact_path }; });
    } catch (_pgReadErr) {
      console.error('[artefact] Postgres read failed:', _pgReadErr.message);
    }
  }
  var priorArtefacts = (updatedJourney.completedStages || []).map(function(stage) {
    var skillName    = typeof stage === 'string' ? null : stage.skillName;
    var artefactPath = typeof stage === 'string' ? null : stage.artefactPath;
    if (!artefactPath) return null;
    var pgEntry = skillName && _pgArtMap[skillName];
    var content = (pgEntry && pgEntry.content) || '';
    if (!content) {
      var stageAbsPath = path.resolve(path.join(repoRoot, artefactPath));
      try { content = fs.readFileSync(stageAbsPath, 'utf8'); } catch (_) {}
    }
    return { path: artefactPath, content: content };
  }).filter(Boolean);
  // Determine next stage
  var nextStage = _journeyStore.getNextStage(session.skillName);
  console.info(JSON.stringify({ event: 'artefact_saved_to_disk', journeyId: journeyId, stage: session.skillName, featureSlug: journey.featureSlug }));

  // Per-story stage sequence: test-plan → definition-of-ready.
  // wsap-s3: review is NOT part of the per-story cycle -- it runs exactly
  // once per feature (the review skill's own protocol already reviews every
  // story in a single pass; see _startReviewSessionForJourney's callers at
  // the feature-level 'nextStage === review' transition and the manual
  // /stories submit path). The original design re-ran a full review pass
  // before every single story's test-plan, matching neither CLAUDE.md's own
  // documented pipeline table (review's entry condition is "stories exist",
  // not "per story" -- only test-plan's row says "(per story)") nor
  // operator expectation: it produced the visible cycle
  // review -> test-plan -> DoR -> review -> test-plan -> DoR -> ... that
  // was reported as looking like an infinite loop (found via live
  // end-to-end verification, new-feature-2b74a292 and a fresh 2-story
  // verification feature, both in production).
  var PER_STORY_SEQ = ['test-plan', 'definition-of-ready'];
  var perStoryIdx = PER_STORY_SEQ.indexOf(session.skillName);
  var newSid, newSessionPath, perStoryNextStage;

  if (session.skillName === 'definition-of-ready') {
    // Story-mode: check for more stories; feature-mode: complete journey
    var nextStory = _journeyStore.advanceToNextStory(journeyId);
    if (nextStory) {
      // More stories: go straight to test-plan for the next story -- review
      // already covered every story in the single feature-level pass above.
      newSid = crypto.randomUUID();
      newSessionPath = path.join(os.tmpdir(), 'ougl-sessions', newSid + '-test-plan.md');
      getRegisterHtmlSession()(newSid, newSessionPath, 'test-plan', { priorArtefacts: priorArtefacts, featureSlug: journey.featureSlug, mockScenarioName: _mockScenarioForStage(journey, 'test-plan') });
      getLinkSessionToJourney()(newSid, journeyId);
      if (_journeyStore.setActiveSession) {
        _journeyStore.setActiveSession(journeyId, newSid, 'test-plan');
      }
      res.writeHead(303, { Location: '/skills/test-plan/sessions/' + newSid + '/chat' });
      res.end();
    } else {
      // No more stories (or feature-mode): complete journey
      _journeyStore.markJourneyComplete(journeyId);
      console.info(JSON.stringify({ event: 'journey_completed', journeyId: journeyId, featureSlug: journey.featureSlug, stageCount: updatedJourney.completedStages.length }));
      _posthog.capture(req.session.login || journey.ownerId || journeyId, 'journey_completed', {
        featureSlug: journey.featureSlug,
        journeyId:   journeyId,
        stageCount:  updatedJourney.completedStages.length,
        tenantId:    journey.tenantId || null
      }, { company: journey.tenantId || req.session.tenantId });
      res.writeHead(303, { Location: '/journey/' + journeyId + '/complete' });
      res.end();
    }
  } else if (perStoryIdx !== -1 && perStoryIdx < PER_STORY_SEQ.length - 1) {
    // Per-story intermediate stage (test-plan or review): advance within per-story sequence
    perStoryNextStage = PER_STORY_SEQ[perStoryIdx + 1];
    newSid = crypto.randomUUID();
    newSessionPath = path.join(os.tmpdir(), 'ougl-sessions', newSid + '-' + perStoryNextStage + '.md');
    getRegisterHtmlSession()(newSid, newSessionPath, perStoryNextStage, { priorArtefacts: priorArtefacts, featureSlug: journey.featureSlug, mockScenarioName: _mockScenarioForStage(journey, perStoryNextStage) });
    getLinkSessionToJourney()(newSid, journeyId);
    if (_journeyStore.setActiveSession) {
      _journeyStore.setActiveSession(journeyId, newSid, perStoryNextStage);
    }
    res.writeHead(303, { Location: '/skills/' + perStoryNextStage + '/sessions/' + newSid + '/chat' });
    res.end();
  } else if (nextStage === null) {
    // Non-per-story null: complete journey
    _journeyStore.markJourneyComplete(journeyId);
    console.info(JSON.stringify({ event: 'journey_completed', journeyId: journeyId, featureSlug: journey.featureSlug, stageCount: updatedJourney.completedStages.length }));
    _posthog.capture(req.session.login || journey.ownerId || journeyId, 'journey_completed', {
      featureSlug: journey.featureSlug,
      journeyId:   journeyId,
      stageCount:  updatedJourney.completedStages.length,
      tenantId:    journey.tenantId || null
    }, { company: journey.tenantId || req.session.tenantId });
    res.writeHead(303, { Location: '/journey/' + journeyId + '/complete' });
    res.end();
  } else if (nextStage === 'review') {
    // Feature-level: switch to per-story routing (ougl.6)
    // review is the first per-story stage (review → test-plan → definition-of-ready per story)
    // dtra-s1 (AC1, AC2) -- when the definition artefact's story list can be
    // auto-extracted, skip the manual /journey/:id/stories confirm page
    // entirely and start review directly, per the operator's own stated
    // expectation. AC3: an artefact this extractor can't parse still falls
    // back to the manual page, unchanged -- the only real safety net for a
    // format extractStoryIdsFromDefinitionArtefact doesn't recognise.
    var definitionStage = (updatedJourney.completedStages || []).filter(function(s) { return s.skillName === 'definition'; }).pop();
    var autoStoryIds = [];
    if (definitionStage) {
      try {
        var defAbsPath = path.resolve(path.join(repoRoot, definitionStage.artefactPath));
        autoStoryIds = extractStoryIdsFromDefinitionArtefact(fs.readFileSync(defAbsPath, 'utf8'));
      } catch (_) { autoStoryIds = []; }
    }
    if (autoStoryIds.length > 0) {
      _journeyStore.setStoryList(journeyId, autoStoryIds);
      _startReviewSessionForJourney(res, journeyId, journey, priorArtefacts);
    } else {
      res.writeHead(303, { Location: '/journey/' + journeyId + '/stories' });
      res.end();
    }
  } else {
    // Feature-level: create session for next stage
    newSid = crypto.randomUUID();
    newSessionPath = path.join(os.tmpdir(), 'ougl-sessions', newSid + '-' + nextStage + '.md');
    // sdg.5: thread the journey's uploaded reference files through to the
    // next stage's system prompt too (e.g. ideate -> discovery) -- same
    // mechanism sdg.4 wired for the very first session in the journey.
    getRegisterHtmlSession()(newSid, newSessionPath, nextStage, { priorArtefacts: priorArtefacts, featureSlug: journey.featureSlug, mockScenarioName: _mockScenarioForStage(journey, nextStage), referenceFiles: journey.referenceFiles && journey.referenceFiles.length ? journey.referenceFiles : undefined });
    getLinkSessionToJourney()(newSid, journeyId);
    if (_journeyStore.setActiveSession) {
      _journeyStore.setActiveSession(journeyId, newSid, nextStage);
    }
    res.writeHead(303, { Location: '/skills/' + nextStage + '/sessions/' + newSid + '/chat' });
    res.end();
  }
}

/**
 * gac-s4: GET /journey/:journeyId/gate-notice -- the warning or "not recorded" notice a gate confirm left in this
 * person's session. A GET, so refreshing it saves nothing. With no notice for this journey it goes to the journey.
 */
async function handleGetGateNotice(req, res, pool) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var notice = _gateChecks.noticeFor(req.session, journeyId);
  if (!notice) {
    res.writeHead(303, { Location: '/journey/' + encodeURIComponent(journeyId || '') });
    res.end();
    return;
  }
  var opts = { title: 'Stage confirmed', bodyContent: _gateChecks.renderGateNotice(notice, notice.next, journeyId), user: { login: req.session.login || '' }, active: 'journey' };
  var html = pool ? await _renderShellWithNav(pool, req.session.tenantId, opts) : renderShell(opts);
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
  res.end(html);
}

/**
 * jspf-s1: shared disk-then-Postgres artefact resolver. Extends the
 * already-proven alrf-s4/avpf-s1 fallback shape to the 4 read sites in this
 * file that never checked Postgres for a completed stage's durable content.
 * Disk is tried first, exactly as each of the 4 call sites already did on
 * its own -- this preserves "disk is authoritative when it has content"
 * (disk can be fresher than the last saveArtefact() call). Only when disk
 * comes back empty does this fall through to Postgres, matching the
 * try/catch-degrades-to-empty convention already established at this same
 * file's own resume-context rebuilds (see the "Build priorArtefacts"
 * comments above handleGetJourneyResume's and handlePostGateConfirm's own
 * Postgres reads). Never throws -- a Postgres failure (no DATABASE_URL,
 * connection error) simply degrades to '', leaving each call site free to
 * apply its own next fallback (site 1's git-fetch) or its own existing
 * empty-default behaviour (sites 2-4), unchanged.
 *
 * Defined here (after handleGetJourneyResume's own sec4 in-memory fast-path
 * check) rather than near the top of the file: as a hoisted function
 * declaration its physical position has no effect on any call site earlier
 * in the file, and check-sec4-early-return.js's AC4d asserts -- via a
 * literal source-text search -- that handleGetJourneyResume's fast-path
 * check precedes the first "DATABASE_URL" occurrence in this file, to keep
 * that in-memory redirect's zero-I/O guarantee visibly intact in source. A
 * defensive-but-unrelated Postgres reference earlier in the file would trip
 * that same check for no behavioural reason -- keep this below it.
 *
 * @param {string} repoRoot        - resolved via getRepoRoot(req) by the caller
 * @param {string} artefactRelPath - artefact path relative to repoRoot
 * @param {string} journeyId       - already access-checked by the caller
 * @param {string} stageName       - skill_name to match in the artefacts table
 * @returns {Promise<string>} resolved content, or '' if neither source has it
 */
async function resolveArtefactFromDiskOrPg(repoRoot, artefactRelPath, journeyId, stageName) {
  var content = '';
  if (artefactRelPath) {
    var absPath = path.resolve(path.join(repoRoot, artefactRelPath));
    try { content = fs.readFileSync(absPath, 'utf8'); } catch (_) {}
  }
  if (!content && process.env.DATABASE_URL && journeyId) {
    try {
      var pgArts = await require('../adapters/journey-store-pg').getArtefactsForJourney(journeyId);
      var match = (pgArts || []).find(function(a) { return a.skill_name === stageName; });
      if (match && match.content) content = match.content;
    } catch (pgErr) {
      console.error('[artefact] Postgres read (jspf-s1 fallback) failed:', pgErr.message);
    }
  }
  return content || '';
}

/**
 * dtra-s1 — shared review-session-start step. wsap-s3: review now runs
 * exactly ONCE per feature (not per story) -- the review skill's own
 * protocol already reviews every story in a single pass. This function's
 * only two remaining callers are the two feature-level, first-time
 * transitions into per-story mode: the auto-start-after-definition branch
 * (nextStage === 'review') and the manual /stories submit path. The
 * definition-of-ready "more stories" branch no longer calls this -- it
 * goes straight to test-plan for the next story instead.
 */
function _startReviewSessionForJourney(res, journeyId, journey, priorArtefacts) {
  var newSid = crypto.randomUUID();
  var newSessionPath = path.join(os.tmpdir(), 'ougl-sessions', newSid + '-review.md');
  getRegisterHtmlSession()(newSid, newSessionPath, 'review', { priorArtefacts: priorArtefacts, featureSlug: journey.featureSlug, mockScenarioName: _mockScenarioForStage(journey, 'review') });
  getLinkSessionToJourney()(newSid, journeyId);
  if (_journeyStore.setActiveSession) {
    _journeyStore.setActiveSession(journeyId, newSid, 'review');
  }
  res.writeHead(303, { Location: '/skills/review/sessions/' + newSid + '/chat' });
  res.end();
}

/**
 * dsda-s1 — server-side twin of the client-side parseDefinitionArtefact's
 * story-ID extraction (see the inline <script> in handleGetStageReview,
 * "function parseDefinitionArtefact(md){" — the H1 and flat-story regex
 * patterns below MUST mirror that function's story-ID regexes exactly;
 * if one is updated for a new definition-artefact format, update the other.
 * Returns an array of lowercase story IDs, or an empty array on parse
 * failure/unrecognised format (never throws) — the caller falls back to
 * an empty manual-entry textarea in that case (AC4).
 */
function extractStoryIdsFromDefinitionArtefact(md) {
  var ids = [];
  if (!md) return ids;
  var hasH1Epics = /^# Epic \d+/m.test(md);
  var hasH1Stories = /^# Story [a-z][a-z0-9.-]*\.\d+/im.test(md);
  if (hasH1Epics || hasH1Stories) {
    md.split(/^(?=# Story [a-z][a-z0-9.-]*\.\d+)/im).slice(1).forEach(function(sb) {
      var sfl = sb.split('\n')[0];
      var sM = sfl.match(/^# Story ([a-z][a-z0-9.-]*\.\d+)\s*[—-]\s*(.+)$/i);
      if (sM) ids.push(sM[1].toLowerCase());
    });
    return ids;
  }
  var hasFlatStories = /\n## [a-z][a-z0-9.-]*\.\d+\s*[—-]/i.test(md);
  if (hasFlatStories) {
    md.split(/\n## /).slice(1).forEach(function(sblk) {
      var sfl = sblk.split('\n')[0].trim();
      var sM = sfl.match(/^([a-z][a-z0-9.-]*\.\d+)\s*[—-]\s*(.+)$/i);
      if (sM) ids.push(sM[1].toLowerCase());
    });
    return ids;
  }
  // daep-s1: Format A -- "## Epic N — Name" sections wrapping "### slug —
  // Title" subsections (slug not required to contain a dot, e.g. "ep1-s1").
  // Mirrors parseDefinitionArtefact's own Format A branch in skills.js exactly
  // (split/match logic) for the AC5/dsda-s1 client-server parity requirement.
  var hasEpicH2Sections = /^## Epic \d+/im.test(md);
  if (hasEpicH2Sections) {
    md.split(/\n## Epic /).slice(1).forEach(function(eb) {
      var efl = eb.split('\n')[0];
      if (!/^\d/.test(efl)) return;
      eb.split(/\n### /).slice(1).forEach(function(sb) {
        var sl = sb.split('\n')[0];
        var idM = sl.match(/^([a-z][a-z0-9.-]*)/i);
        if (idM) ids.push(idM[1].toLowerCase());
      });
    });
    return ids;
  }
  return ids;
}

/**
 * GET /journey/:journeyId/stories — render story list entry form.
 */
async function handleGetStories(req, res, pool) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  if (!journey) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Not Found', bodyContent: '<p>Journey not found.</p>' }));
    return;
  }
  var safeId = escHtml(journeyId);
  // dsda-s1 (AC1/AC4): auto-populate from the definition artefact instead of
  // asking the operator to retype story slugs it already wrote. Falls back
  // to an empty textarea (today's behaviour) when there's no definition
  // stage recorded yet or the artefact can't be parsed.
  var autoIds = [];
  var definitionStage = (journey.completedStages || []).filter(function(s) { return s.skillName === 'definition'; }).pop();
  if (definitionStage) {
    try {
      var repoRoot = getRepoRoot(req);
      // jspf-s1: disk -> Postgres (no git-fallback tier here, per the story's
      // Architecture Constraints -- this route never had one).
      var artefactContent = await resolveArtefactFromDiskOrPg(repoRoot, definitionStage.artefactPath, journeyId, 'definition');
      autoIds = extractStoryIdsFromDefinitionArtefact(artefactContent);
    } catch (_) { autoIds = []; }
  }
  var textareaValue = escHtml(autoIds.join('\n'));
  var body = [
    '<div class="sw-page-content">',
    '<h1>Story list for journey</h1>',
    autoIds.length
      ? '<p>Every story found in the definition artefact is pre-filled below. Edit the list if you want to add, remove, or reorder before starting review.</p>'
      : '<p>Enter one story slug per line. These will be processed through review, test-plan, and definition-of-ready.</p>',
    '<form method="POST" action="/api/journey/' + safeId + '/stories">',
    _csrf.csrfField(await _csrf.generateCsrfToken(req)),
    '<textarea name="stories" rows="10" cols="50" placeholder="e.g. wgol.1&#10;wgol.2&#10;wgol.3">' + textareaValue + '</textarea>',
    '<br><button type="submit" class="sw-btn sw-btn--primary">Start per-story stages</button>',
    '</form>',
    '</div>'
  ].join('');
  var html = await _renderShellWithNav(pool, req.session.tenantId, { title: 'Stories', bodyContent: body, user: { login: req.session.login || '' } });
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

/**
 * POST /api/journey/:journeyId/stories — set story list and start test-plan session for first story.
 */
async function handlePostStories(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  if (!journey) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Not Found', bodyContent: '<p>Journey not found.</p>' }));
    return;
  }
  // bri-s3.2: this route had no body-parsing at all — req.body is never
  // populated ahead of it in server.js, so POST /api/journey/:id/stories
  // always 400'd with "story slug is required" for a real form submission.
  // _readFormBody already exists in this file (used by handlePostJourney);
  // short-circuits on req.body !== undefined so existing tests that
  // construct { body: {...} } directly are unaffected.
  req.body = await _readFormBody(req);
  var raw = (req.body && req.body.stories) || '';
  var slugs = raw.split('\n').map(function(s) { return s.trim(); }).filter(function(s) { return s.length > 0; });
  if (slugs.length === 0) {
    res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Error', bodyContent: '<p>At least one story slug is required.</p>' }));
    return;
  }
  // Security: validate slugs — no path traversal
  var hasTraversal = slugs.some(function(s) { return s.includes('..') || s.startsWith('/'); });
  if (hasTraversal) {
    res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Error', bodyContent: '<p>Invalid story slug.</p>' }));
    return;
  }
  // gac-s10b1c1: after a refused definition confirm this route would reach review with the definition checks never run, so
  // it reads the same rules (same cache) and returns the same refusal. It acts only when definition is completed.
  var _definitionDone = (journey.completedStages || []).some(function(s) { return s && s.skillName === 'definition'; });
  if (_definitionDone) {
    var _storiesRuleRead = await _readRulesForJourney(req, journey, 'definition', null);
    if (_storiesRuleRead.refusal) { await _sendRuleFileRefusal(req, res, _storiesRuleRead.refusal, null); return; }
  }
  _journeyStore.setStoryList(journeyId, slugs);
  // Build priorArtefacts from completed stages
  var repoRoot = getRepoRoot(req);
  var updatedJourney = _journeyStore.getJourney(journeyId);
  // jspf-s1: disk -> Postgres per stage (no git-fallback tier here, per the
  // story's Architecture Constraints). This is the highest-severity of the
  // 4 sites -- priorArtefacts is the actual context handed into the review
  // session this endpoint kicks off, so a disk-miss here silently starts
  // the next skill session with no knowledge of prior stage content. The
  // synchronous .map() became a for-loop since each stage now needs an
  // awaited Postgres lookup.
  var completedStages = updatedJourney.completedStages || [];
  var priorArtefacts = [];
  for (var _psi = 0; _psi < completedStages.length; _psi++) {
    var stage = completedStages[_psi];
    var content = await resolveArtefactFromDiskOrPg(repoRoot, stage.artefactPath, journeyId, stage.skillName);
    priorArtefacts.push({ path: stage.artefactPath, content: content });
  }
  // Create review session for first story (review → test-plan → DoR per story)
  _startReviewSessionForJourney(res, journeyId, updatedJourney, priorArtefacts);
}

/**
 * GET /journey/:journeyId/complete — render the journey completion screen.
 */
async function handleGetJourneyComplete(req, res, pool) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  if (!journey) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Not Found', bodyContent: '<p>Journey not found.</p>' }));
    return;
  }
  var featureSlug = journey.featureSlug || journeyId;
  var completedStages = journey.completedStages || [];
  var stageCount = completedStages.length;

  // Human-readable feature name from slug: strip date prefix, spaces from dashes
  var _featureName = featureSlug.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/-/g, ' ');

  var _STAGE_META_MAP = {
    'ideate':              { num: '1',  label: 'Ideate' },
    'discovery':           { num: '2',  label: 'Discovery' },
    'benefit-metric':      { num: '2b', label: 'Benefits & Metrics' },
    'design':              { num: '3',  label: 'Design' },
    'definition':          { num: '4',  label: 'Definition' },
    'review':              { num: '5',  label: 'Review' },
    'test-plan':           { num: '6',  label: 'Test Plan' },
    'definition-of-ready': { num: '7',  label: 'Def of Ready' },
  };

  var _totalCostUsd = 0;
  var _totalInputTok = 0;
  var _totalOutputTok = 0;
  var _hasCost = false;
  completedStages.forEach(function(s) {
    if (s.costUsd != null) { _hasCost = true; _totalCostUsd += s.costUsd; }
    _totalInputTok  += (s.inputTokens  || 0);
    _totalOutputTok += (s.outputTokens || 0);
  });
  var _totalTokens = _totalInputTok + _totalOutputTok;

  var safeJourneyId = escHtml(journeyId);

  // Pipeline nodes row
  var _nodeHtml = completedStages.map(function(stage, i) {
    var sm = _STAGE_META_MAP[stage.skillName] || { num: '·', label: stage.skillName || '' };
    var connector = i > 0 ? '<div class="jc-connector" aria-hidden="true"></div>' : '';
    return connector + '<div class="jc-node">' +
      '<div class="jc-node-circle">' + escHtml(sm.num) + '</div>' +
      '<div class="jc-node-label">' + escHtml(sm.label) + '</div>' +
    '</div>';
  }).join('');

  // Stage rows
  var _stageRows = completedStages.map(function(stage) {
    var sm = _STAGE_META_MAP[stage.skillName] || { num: '·', label: stage.skillName || '' };
    var href = '/journey/' + safeJourneyId + '/stage/' + encodeURIComponent(stage.skillName || '');
    var modelShort = (stage.model || '').replace(/^claude-/, '').replace(/^gpt-/, '').replace(/-\d{4}-\d{2}-\d{2}$/, '');
    var costCell = stage.costUsd != null
      ? '<span class="jc-cost-pill">$' + stage.costUsd.toFixed(4) + '</span>'
      : '<span class="jc-cost-pill jc-cost-pill--none">—</span>';
    var modelCell = modelShort
      ? '<span class="jc-model-pill">' + escHtml(modelShort) + '</span>'
      : '';
    var dateCell = stage.completedAt
      ? escHtml(stage.completedAt.slice(0, 10))
      : '';
    return '<tr class="jc-row">' +
      '<td class="jc-col-num">' + escHtml(sm.num) + '</td>' +
      '<td class="jc-col-label">' + escHtml(sm.label) + '</td>' +
      '<td class="jc-col-cost">' + costCell + '</td>' +
      '<td class="jc-col-model">' + modelCell + '</td>' +
      '<td class="jc-col-date">' + dateCell + '</td>' +
      '<td class="jc-col-link"><a href="' + escHtml(href) + '" class="jc-view-link">View ›</a></td>' +
    '</tr>';
  }).join('');

  var _statsHtml = [
    '<span class="jc-stat"><strong>' + stageCount + '</strong> stage' + (stageCount !== 1 ? 's' : '') + '</span>',
    _hasCost ? '<span class="jc-stat-sep">·</span><span class="jc-stat"><strong>$' + _totalCostUsd.toFixed(4) + '</strong> total</span>' : '',
    _totalTokens > 0 ? '<span class="jc-stat-sep">·</span><span class="jc-stat"><strong>' + (_totalTokens >= 1000 ? Math.round(_totalTokens / 1000) + 'k' : _totalTokens) + '</strong> tokens</span>' : '',
  ].join('');

  var body = [
    '<style>',
    '.jc-page{max-width:780px;margin:0 auto;padding:32px 24px 80px}',
    /* Header */
    '.jc-header{margin-bottom:32px}',
    '.jc-check{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:50%;background:var(--green-soft);color:var(--green);font-size:18px;margin-bottom:14px}',
    '.jc-eyebrow{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);margin:0 0 6px}',
    '.jc-feature-name{font-size:24px;font-weight:700;margin:0 0 10px;color:var(--ink);font-family:var(--serif);text-transform:capitalize}',
    '.jc-stats{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--muted);flex-wrap:wrap;margin-bottom:4px}',
    '.jc-stat strong{color:var(--ink);font-weight:600}',
    '.jc-stat-sep{color:var(--line);font-size:14px;user-select:none}',
    '.jc-slug{font-family:var(--mono);font-size:11px;color:var(--muted-2);margin-top:6px}',
    /* Pipeline nodes */
    '.jc-pipeline{display:flex;align-items:flex-start;overflow-x:auto;padding:20px 0 8px;gap:0;scrollbar-width:thin;margin-bottom:28px;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}',
    '.jc-node{display:flex;flex-direction:column;align-items:center;flex:0 0 auto}',
    '.jc-node-circle{width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;background:var(--green-soft);border:2px solid var(--green);color:var(--green)}',
    '.jc-node-label{font-size:9px;color:var(--muted);margin-top:5px;text-align:center;max-width:58px;line-height:1.2;white-space:nowrap;font-weight:500;text-transform:uppercase;letter-spacing:.03em}',
    '.jc-connector{flex:1;min-width:16px;max-width:40px;height:2px;background:var(--green);margin-top:17px;opacity:0.4}',
    /* Stage table */
    '.jc-table{width:100%;border-collapse:collapse;margin-bottom:32px}',
    '.jc-table thead th{font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);padding:0 12px 8px;text-align:left;border-bottom:2px solid var(--line)}',
    '.jc-row{border-bottom:1px solid var(--line)}',
    '.jc-row:last-child{border-bottom:none}',
    '.jc-row:hover{background:var(--line-2)}',
    '.jc-col-num{font-size:10px;font-weight:700;font-family:var(--mono);color:var(--muted);padding:12px 12px 12px 0;width:28px;white-space:nowrap}',
    '.jc-col-label{font-size:13px;font-weight:500;color:var(--ink);padding:12px 12px 12px 0}',
    '.jc-col-cost{padding:12px 12px 12px 0;white-space:nowrap}',
    '.jc-col-model{padding:12px 12px 12px 0;white-space:nowrap}',
    '.jc-col-date{font-size:11px;font-family:var(--mono);color:var(--muted-2);padding:12px 12px 12px 0;white-space:nowrap}',
    '.jc-col-link{padding:12px 0;text-align:right}',
    '.jc-cost-pill{font-family:var(--mono);font-size:11px;font-weight:600;color:var(--green);background:var(--green-soft);padding:2px 7px;border-radius:8px;white-space:nowrap}',
    '.jc-cost-pill--none{color:var(--muted-2);background:var(--line-2)}',
    '.jc-model-pill{font-family:var(--mono);font-size:10px;color:var(--muted);background:var(--line-2);padding:2px 6px;border-radius:6px;white-space:nowrap}',
    '.jc-view-link{font-size:12px;font-weight:500;color:var(--accent-ink);text-decoration:none;padding:4px 8px;border-radius:5px;border:1px solid var(--line);white-space:nowrap}',
    '.jc-view-link:hover{background:var(--accent-soft);border-color:var(--accent)}',
    /* CTA block */
    '.jc-cta{background:var(--accent-soft);border:1px solid var(--accent);border-radius:10px;padding:20px 24px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:24px}',
    '.jc-cta-text{font-size:14px;font-weight:500;color:var(--accent-ink)}',
    '.jc-cta-sub{font-size:12px;color:var(--accent-ink);opacity:.75;margin-top:2px}',
    '.jc-btn-primary{display:inline-flex;align-items:center;gap:6px;padding:9px 18px;border-radius:7px;font-size:13px;font-weight:600;text-decoration:none;background:var(--accent);color:#fff;white-space:nowrap}',
    '.jc-btn-primary:hover{opacity:.9}',
    '.jc-secondary-actions{display:flex;gap:10px;flex-wrap:wrap}',
    '.jc-btn-ghost{display:inline-flex;align-items:center;gap:5px;padding:8px 14px;border-radius:7px;font-size:13px;font-weight:500;text-decoration:none;color:var(--ink);border:1px solid var(--line);white-space:nowrap}',
    '.jc-btn-ghost:hover{border-color:var(--accent);color:var(--accent-ink)}',
    '</style>',
    '<div class="jc-page">',

    /* ── Header ── */
    '<div class="jc-header">',
    '  <div class="jc-check">✓</div>',
    '  <p class="jc-eyebrow">Journey complete</p>',
    '  <h1 class="jc-feature-name">' + escHtml(_featureName) + '</h1>',
    '  <div class="jc-stats">' + _statsHtml + '</div>',
    '  <div class="jc-slug">' + escHtml(featureSlug) + '</div>',
    '</div>',

    /* ── Pipeline nodes ── */
    stageCount > 0 ? '<div class="jc-pipeline" aria-label="Completed stages">' + _nodeHtml + '</div>' : '',

    /* ── Stage table ── */
    stageCount > 0 ? [
      '<table class="jc-table">',
      '<thead><tr>',
      '  <th></th>',
      '  <th>Stage</th>',
      '  <th>Cost</th>',
      '  <th>Model</th>',
      '  <th>Completed</th>',
      '  <th></th>',
      '</tr></thead>',
      '<tbody>' + _stageRows + '</tbody>',
      '</table>',
    ].join('') : '',

    /* ── CTA ── */
    '<div class="jc-cta">',
    '  <div>',
    '    <div class="jc-cta-text">Ready for implementation</div>',
    '    <div class="jc-cta-sub">All stages complete — start the inner coding loop</div>',
    '  </div>',
    '  <a class="jc-btn-primary" href="/journey/' + safeJourneyId + '">Continue &#x2192;</a>',
    '</div>',

    /* ── Secondary actions ── */
    '<div class="jc-secondary-actions">',
    '  <a class="jc-btn-ghost" href="/journey">&#x2190; All journeys</a>',
    '</div>',

    '</div>'
  ].join('');

  // jcn-s1: same "no way back to /dashboard" gap and fix as
  // handleGetJourneyStageView above -- see that handler's identical comment
  // for the full rationale.
  var navProducts, noProductJourneyCount;
  if (pool) {
    var navSummary = await _getProductsNavSummary(pool, req.session.tenantId);
    navProducts = navSummary.products;
    noProductJourneyCount = navSummary.noProductJourneyCount;
  }
  var html = renderShell({
    title: 'Journey Complete — ' + escHtml(featureSlug),
    bodyContent: body,
    user: { login: req.session.login || '' },
    products: navProducts,
    activeProductId: null,
    noProductJourneyCount: noProductJourneyCount
  });
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

// ---------------------------------------------------------------------------
// wsm.2 — collaborative journey sharing: viewer sync, ownership, idle
// ---------------------------------------------------------------------------

// Injectable clock for test isolation (T7 requires mock clock)
var _now = function() { return Date.now(); };
function setNow(fn) { _now = fn; }

// Viewer activity tracker: journeyId → Map<login, lastSeenMs>
var _viewerActivity = new Map();

/**
 * Register a viewer's activity on a journey (called on each GET state/viewer poll).
 * @param {string} journeyId
 * @param {string} login
 */
function _registerViewer(journeyId, login) {
  if (!_viewerActivity.has(journeyId)) {
    _viewerActivity.set(journeyId, new Map());
  }
  _viewerActivity.get(journeyId).set(login || 'anon', _now());
}

/**
 * Count viewers who have been active within inactivityMs milliseconds.
 * @param {string} journeyId
 * @param {number} [inactivityMs=30000]
 * @returns {number}
 */
function _getActiveViewerCount(journeyId, inactivityMs) {
  var cutoff = _now() - (inactivityMs != null ? inactivityMs : 30000);
  if (!_viewerActivity.has(journeyId)) return 0;
  var count = 0;
  var map = _viewerActivity.get(journeyId);
  for (var entry of map) {
    if (entry[1] >= cutoff) count++;
  }
  return count;
}

/**
 * s3.4 -- allowlist check for the "back to board" link's ?from= value.
 * Must be a bare relative path (never a full URL, protocol, or protocol-
 * relative "//host" form) pointing at one of the three known board scopes --
 * this prevents a crafted ?from= query value from turning the new detail-page
 * navigation entry point into an open-redirect vector.
 * @param {string} url
 * @returns {boolean}
 */
function _isSafeBoardBackLink(url) {
  if (typeof url !== 'string' || !url) return false;
  if (url.charAt(0) !== '/' || url.charAt(1) === '/') return false;
  if (/^\/products\/[^/]+\/kanban(\?.*)?$/.test(url)) return true;
  if (/^\/org\/kanban(\?.*)?$/.test(url)) return true;
  if (/^\/dashboard(\?.*)?$/.test(url)) return true;
  return false;
}

/**
 * GET /journey/:journeyId — kanban card's detail-view destination (S3.4's
 * route/identifier investigation confirmed card.id already IS journeyId,
 * and this route already implements the same tenant-ownership 404 pattern
 * AC4 requires, unlike /features/:slug which has no tenant check at all).
 * Unauthenticated → 302 /auth/github.
 * Authenticated → redirects into the journey's actual current activity
 * (kcrs-s1): the live session if one is resolvable (reusing
 * handleGetJourneyResume's existing resolution, via featureSlug), or the
 * artefact index if the journey is fully complete (AC3) or has no
 * featureSlug at all (defensive fallback -- not expected in practice).
 * Registers the viewer/active-user count (S3.4/wsm.2) before redirecting,
 * so "who's looking at this" tracking survives the destination change.
 */
async function handleGetJourneyById(req, res, pool) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  try { requireJourneyAccess(journey, req.session, POLICY.TENANT); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderShell({ title: 'Journey not found', bodyContent: '<p>Journey not found.</p>', user: { login: req.session.login || '' } }));
    return;
  }
  var login = req.session.login || '';
  _registerViewer(journeyId, login);

  var rawFrom = (req.query && req.query.from) || '';
  var backUrl = _isSafeBoardBackLink(rawFrom) ? rawFrom : '/dashboard?view=board';

  // kcrs-s1 (AC3): a fully-complete journey has no further session to
  // resume -- land on the artefact index instead of a dead-end.
  if (journey.complete && journey.featureSlug) {
    res.writeHead(303, { Location: '/features/' + encodeURIComponent(journey.featureSlug) });
    res.end();
    return;
  }
  // kcrs-s1 (AC2) -- a `done` session (a turn produced a draft artefact, not
  // yet gate-confirmed) is resumed to that EXACT session here, deliberately
  // NOT by delegating to handleGetJourneyResume: that function has its own
  // separate, established, twice-independently-tested contract (s0.2, sec4)
  // that a `done` predecessor always starts a fresh session, never resumes
  // the old one -- reusing it for this kanban-card case would have silently
  // broken that existing contract system-wide. This check only ever applies
  // to a session still in memory; if it's not (e.g. post-deploy), falls
  // through to the resume flow below, matching that flow's own existing
  // Redis-restore/disk fallback behaviour for a not-yet-confirmed stage.
  if (journey.activeSessionId) {
    var _kcrsSession = getGetHtmlSession()(journey.activeSessionId);
    if (_kcrsSession && _kcrsSession.done) {
      res.writeHead(303, { Location: '/skills/' + encodeURIComponent(_kcrsSession.skillName || journey.activeSkill || 'discovery') + '/sessions/' + journey.activeSessionId + '/chat?from=' + encodeURIComponent(backUrl) });
      res.end();
      return;
    }
  }
  // kcrs-s1 (AC1): reuse the existing, proven resume mechanism rather than
  // duplicating its resolution logic -- passes the same safe ?from= value
  // through so the eventual chat page can render "Back to board" (AC4).
  if (journey.featureSlug) {
    res.writeHead(303, { Location: '/journey/' + encodeURIComponent(journey.featureSlug) + '/resume?from=' + encodeURIComponent(backUrl) });
    res.end();
    return;
  }

  // Defensive fallback -- not expected in practice (every journey created via
  // this app's own flows has a featureSlug); keeps the old static summary
  // page reachable rather than a hard error if one somehow doesn't.
  var body = [
    '<div class="sw-page-content">',
    '<p class="kb-detail-back"><a href="' + escHtml(backUrl) + '">&larr; Back to board</a></p>',
    '<h1>Journey: ' + escHtml(journey.featureSlug || journeyId) + '</h1>',
    '<p>Stage: <strong>' + escHtml(journey.activeSkill || 'not started') + '</strong></p>',
    '<p>Active viewers: ' + _getActiveViewerCount(journeyId) + '</p>',
    '</div>'
  ].join('');
  var html = await _renderShellWithNav(pool, req.session.tenantId, { title: 'Journey', bodyContent: body, user: { login: login } });
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

/**
 * GET /api/journey/:journeyId — returns journey state as JSON.
 * Requires authentication (login). Available to any authenticated user (not just owner).
 * Returns { turns, stage, stages (breadcrumb), activeUsers } (wsm.2 AC1/AC2/AC4, wsm.3 AC1).
 */
async function handleGetJourneyState(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  try { requireJourneyAccess(journey, req.session, POLICY.TENANT); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }
  var login = req.session.login || 'anon';
  _registerViewer(journeyId, login);
  var activeUsers = _getActiveViewerCount(journeyId);

  // Get turns from active session if available
  var turns = [];
  if (journey.activeSessionId) {
    var getSession = getGetHtmlSession();
    var session = getSession(journey.activeSessionId);
    turns = (session && session.turns) || [];
  }

  // wsm.3 AC1: compute breadcrumb stages from completedStages + active stage
  var stages = _computeBreadcrumb(journey);

  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({
    turns: turns,
    stage: journey.activeSkill || (journey.completedStages && journey.completedStages.length > 0
      ? ((journey.completedStages[journey.completedStages.length - 1] || {}).skillName || 'discovery')
      : 'discovery'),
    stages: stages,
    activeUsers: activeUsers,
    status: journey.status || 'active',
    activeSkill: journey.activeSkill,
    activeSessionId: journey.activeSessionId,
    completedStages: journey.completedStages,
    complete: journey.complete,
    // bri-s3.2 / ADR-024: governed response shape requires ownerId alongside
    // turns/stages/completedStages/stage/activeSkill — was missing before.
    ownerId: journey.ownerId || null
  }));
}

/**
 * GET /api/journey/:journeyId/viewers — returns active viewer count.
 * Requires authentication.
 */
async function handleGetJourneyViewers(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  try { requireJourneyAccess(journey, req.session, POLICY.TENANT); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }
  var activeUsers = _getActiveViewerCount(journeyId);
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ count: activeUsers }));
}

/**
 * ep2-s1: shared helper joining feature_collaborators (populated at feature
 * creation by ep1-s3) with live in-memory presence status. Used by both
 * handleGetJourneyCollaboratorsPresence and handleGetJourneyPresenceStream's
 * broadcast() so the join logic lives in exactly one place. "journeyId" is
 * the real key -- feature_collaborators.feature_id IS journeyId in this
 * codebase (see feature-collaborator-store.js header).
 * @param {object} pool
 * @param {string} journeyId
 * @returns {Promise<Array<{userId:string, roleId:string, status:string, lastSeenMs:number}>>}
 */
async function _getCollaboratorsPresencePayload(pool, journeyId) {
  var rows = await _featureCollaboratorStore.getFeatureCollaborators(pool, journeyId);
  return rows.map(function (r) {
    var p = _presenceStore.getStatus(journeyId, r.userId);
    return { userId: r.userId, roleId: r.roleId, status: p.status, lastSeenMs: p.lastSeenMs };
  });
}

/**
 * GET /api/journey/:journeyId/collaborators-presence — ep2-s1 AC1.
 * Returns every assigned collaborator (feature_collaborators, populated at
 * feature creation by ep1-s3) joined with their live in-memory presence
 * status. "journeyId" is the real key -- feature_collaborators.feature_id
 * IS journeyId in this codebase (see feature-collaborator-store.js header).
 */
async function handleGetJourneyCollaboratorsPresence(req, res, pool) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'NOT_AUTHENTICATED' }));
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  try { requireJourneyAccess(journey, req.session, POLICY.TENANT); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }
  var collaborators;
  try {
    collaborators = await _getCollaboratorsPresencePayload(pool, journeyId);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'INTERNAL_ERROR' }));
    return;
  }
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ collaborators: collaborators }));
}

/**
 * GET /api/journey/:journeyId/stage-visibility — ep2-s2 AC1/AC2/AC3.
 * Resolves the requesting collaborator's role via feature_collaborators
 * (same source an earlier story already established), returns their
 * default-visible stage subset, the full stage list, and which stages
 * this journey has actually completed (so the client can distinguish
 * "visible but not yet reached" from "completed").
 */
async function handleGetJourneyStageVisibility(req, res, pool) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'NOT_AUTHENTICATED' }));
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  try { requireJourneyAccess(journey, req.session, POLICY.TENANT); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }
  var collaborators;
  try {
    collaborators = await _featureCollaboratorStore.getFeatureCollaborators(pool, journeyId);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'INTERNAL_ERROR' }));
    return;
  }
  var me = collaborators.find(function (c) { return c.userId === req.session.login; });
  var roleId = me ? me.roleId : null;
  var visibleStages = _stageVisibility.getVisibleStages(roleId);
  var completedSkillNames = (journey.completedStages || []).map(function (s) { return s.skillName; });

  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({
    role: roleId,
    visibleStages: visibleStages,
    allStages: _stageVisibility.ALL_STAGES,
    completedStages: completedSkillNames
  }));
}

/**
 * POST /api/journey/:journeyId/heartbeat — ep2-s1 AC2. Client sidebar
 * calls this every ~12s while the feature page is open. Registers activity
 * in the in-memory presence-store (not Postgres -- see decisions.md).
 */
async function handlePostJourneyHeartbeat(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'NOT_AUTHENTICATED' }));
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  try { requireJourneyAccess(journey, req.session, POLICY.TENANT); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }
  _presenceStore.registerActivity(journeyId, req.session.login);
  res.writeHead(204);
  res.end();
}

/**
 * GET /api/journey/:journeyId/presence-stream — ep2-s1 AC2/AC3. SSE stream
 * broadcasting the collaborators-presence payload every 5s (bounded well
 * under the 30s AC2 staleness window) and immediately on connect. Follows
 * the same SSE header/write/cleanup convention as routes/skills.js
 * (this codebase's only other SSE usage).
 */
async function handleGetJourneyPresenceStream(req, res, pool) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'NOT_AUTHENTICATED' }));
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  try { requireJourneyAccess(journey, req.session, POLICY.TENANT); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }
  _presenceStore.registerActivity(journeyId, req.session.login);

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    // sch-s1: defensive anti-buffering hint, matching skills.js's own
    // turn-stream handler -- see that file's own comment for rationale.
    'X-Accel-Buffering': 'no'
  });

  async function broadcast() {
    try {
      var collaborators = await _getCollaboratorsPresencePayload(pool, journeyId);
      res.write('data: ' + JSON.stringify({ collaborators: collaborators }) + '\n\n');
    } catch (_) { /* SSE streams must gracefully degrade -- web-ui/core.md */ }
  }

  await broadcast();
  var _interval = setInterval(broadcast, 5000);
  if (typeof res.on === 'function') {
    res.on('close', function () { clearInterval(_interval); });
  }
}

/**
 * GET /api/journey/:journeyId/stage/:stageName/artefact-merged — ep2-s4
 * AC2. SSE stream pushing merged artefact content the instant a concurrent
 * save is detected and merged for this journey+stage. Event-driven (via
 * modules/artefact-merge-broadcast.js), unlike handleGetJourneyPresenceStream's
 * own periodic-interval-poll pattern -- a merge here is triggered by an
 * UNRELATED concurrent request's arrival, not a timer.
 */
async function handleGetArtefactMergeStream(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'NOT_AUTHENTICATED' }));
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var stageName = req.params && req.params.stageName;
  // Tenant/ownership guard -- matches handleGetJourneyPresenceStream's own
  // pattern exactly. Without this, any authenticated user of any tenant
  // could subscribe to any journeyId/stageName's live artefact-content
  // pushes, regardless of ownership -- the same cross-tenant-access bug
  // class jatg-s1 already found and fixed once in this codebase (see
  // middleware/journey-access.js's own header comment for that history).
  var journey = _journeyStore.getJourney(journeyId);
  try { requireJourneyAccess(journey, req.session, POLICY.TENANT); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }
  var broadcastModule = require('../modules/artefact-merge-broadcast');
  // Canonical key builder -- MUST match the save route's own key
  // construction (handlePostJourneyStageArtefact, above) exactly; this is
  // exactly the drift risk Task 4's review caught.
  var key = broadcastModule.keyFor(journeyId, stageName);

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    // sch-s1: defensive anti-buffering hint, matching skills.js's own
    // turn-stream handler -- see that file's own comment for rationale.
    'X-Accel-Buffering': 'no'
  });

  // sch-s1: this stream is deliberately event-driven (per the comment on
  // this function above), so without a keepalive it can sit completely
  // silent for however long nobody else edits the same shared artefact --
  // a worse exposure than the turn-stream handler's own (previously 15s,
  // now 5s) periodic keepalive. .unref() is required here: unlike
  // skills.js's turn-stream interval (cleared at several explicit
  // res.end() call sites, backstopped by its own test file's
  // process.exit()), this handler's own test file does not call
  // process.exit() and would otherwise hang on this interval if a test
  // never fires the stored close handler.
  var _mergeKeepaliveInterval = setInterval(function() {
    try { res.write(':\n\n'); } catch (_) {}
  }, 5000);
  if (typeof _mergeKeepaliveInterval.unref === 'function') { _mergeKeepaliveInterval.unref(); }

  broadcastModule.subscribe(key, res);
  if (typeof res.on === 'function') {
    res.on('close', function () {
      clearInterval(_mergeKeepaliveInterval);
      broadcastModule.unsubscribe(key, res);
    });
  }
}

/**
 * PUT /api/journey/:journeyId/display-name — fdn-s1: rename a feature's
 * operator-facing label. Never touches featureSlug (the durable identifier
 * behind disk artefact paths and pipeline-state.json keys) -- see
 * ../../artefacts/2026-07-25-feature-display-name-and-progress/decisions.md.
 * Requires authentication + tenant ownership (same guard as every other
 * journey-scoped mutation route).
 */
async function handlePutJourneyDisplayName(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  try { requireJourneyAccess(journey, req.session, POLICY.TENANT); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }
  var body = await _readJsonBody(req);
  var displayName = (body && typeof body.displayName === 'string' && body.displayName.trim())
    ? body.displayName.trim()
    : null;
  _journeyStore.setJourneyFields(journeyId, { displayName: displayName });
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ displayName: displayName }));
}

/**
 * Check if a journey has been idle for > 30 minutes and set status:'idle' if so.
 * Uses injectable _now() for test isolation.
 * @param {string} journeyId
 */
function checkJourneyIdle(journeyId) {
  var journey = _journeyStore.getJourney(journeyId);
  if (!journey) return;
  var lastActivity = journey.lastActivityAt || 0;
  var idleMs = 30 * 60 * 1000;
  if (_now() - lastActivity > idleMs) {
    journey.status = 'idle';
  }
}

// ---------------------------------------------------------------------------
// wsm.3 — stage back-navigation, breadcrumb, and needs-review
// ---------------------------------------------------------------------------

/**
 * Injectable disk session writer for journey state persistence.
 * Used to persist needs-review flags across restarts.
 */
var _diskJourneyWriter = {
  write: function() {},
  read: function() { return null; },
  list: function() { return []; },
  loadSessions: function() {}
};

/**
 * Wire the disk session writer for journey metadata persistence (wsm.3).
 * @param {object} writer — { write(id, data), read(id), list() }
 */
function setDiskSessionWriter(writer) { _diskJourneyWriter = writer; }

/**
 * Compute the breadcrumb stages array from a journey's completedStages + active stage.
 * Completed stages are navigable; current/future are not.
 * @param {object} journey
 * @returns {Array<{ stage: string, status: string, navigable: boolean }>}
 */
function _computeBreadcrumb(journey) {
  var completed = (journey.completedStages || []).map(function(s) {
    return { stage: s.skillName, status: s.status || 'completed', navigable: true };
  });
  if (journey.activeSkill) {
    completed.push({ stage: journey.activeSkill, status: 'active', navigable: false });
  }
  return completed;
}

/**
 * GET /api/journey/:journeyId/stage/:stageName
 * Returns turns and state for a prior completed stage.
 * Returns 404 for stages not yet completed.
 */
async function handleGetJourneyStage(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var stageName = req.params && req.params.stageName;
  var journey = _journeyStore.getJourney(journeyId);
  if (!journey) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Journey not found' }));
    return;
  }
  var stage = (journey.completedStages || []).find(function(s) { return s.skillName === stageName; });
  if (!stage) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Stage not found or not yet completed' }));
    return;
  }
  var turns = [];
  if (stage.sessionId) {
    var getSession = getGetHtmlSession();
    var session = getSession(stage.sessionId);
    turns = (session && session.turns) || [];
  }
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({
    turns: turns,
    state: { skillName: stage.skillName, artefactPath: stage.artefactPath, status: stage.status || 'completed' },
    reCommitAvailable: true
  }));
}

/**
 * POST /api/journey/:journeyId/stage/:stageName/recommit
 * Owner only. If confirmed:true, sets all stages after the target to status:'needs-review'.
 * Persists to disk. If confirmed:false, returns { cancelled: true }.
 */
async function handlePostJourneyRecommit(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var stageName = req.params && req.params.stageName;
  var journey = _journeyStore.getJourney(journeyId);
  try { requireJourneyAccess(journey, req.session, POLICY.OWNER); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.OWNER), { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: err.code }));
    return;
  }
  var body = req.body || {};
  // confirmed:false → cancel with no state change
  if (!body.confirmed) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ cancelled: true }));
    return;
  }
  // Find the target stage index in completedStages
  var stages = journey.completedStages || [];
  var targetIdx = stages.findIndex(function(s) { return s.skillName === stageName; });
  if (targetIdx === -1) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Stage not found in completed stages' }));
    return;
  }
  // Set all stages AFTER the target to needs-review (target itself is unchanged)
  for (var i = targetIdx + 1; i < stages.length; i++) {
    stages[i].status = 'needs-review';
  }
  // Persist the updated stage statuses to disk
  var metaKey = 'journey-meta-' + journeyId;
  _diskJourneyWriter.write(metaKey, {
    journeyId: journeyId,
    completedStageStatuses: stages.map(function(s) {
      return { skillName: s.skillName, status: s.status || 'completed' };
    })
  });
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ success: true, stages: _computeBreadcrumb(journey) }));
}

/**
 * GET /api/journey/:journeyId/stage-controls
 * Returns stage controls including needsReview flag for the stage specified by ?stage= query param.
 */
async function handleGetJourneyStageControls(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  if (!journey) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Journey not found' }));
    return;
  }
  // Parse ?stage= from URL
  var url = req.url || '';
  var stageParam = '';
  var qIdx = url.indexOf('?');
  if (qIdx !== -1) {
    var qs = url.slice(qIdx + 1);
    qs.split('&').forEach(function(part) {
      var kv = part.split('=');
      if (kv[0] === 'stage') stageParam = decodeURIComponent(kv[1] || '');
    });
  }
  // Also support req.query if available
  if (!stageParam && req.query && req.query.stage) stageParam = req.query.stage;
  // Find stage in completedStages
  var stage = stageParam ? (journey.completedStages || []).find(function(s) { return s.skillName === stageParam; }) : null;
  var needsReview = !!(stage && stage.status === 'needs-review');
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({
    stage: stageParam || null,
    needsReview: needsReview,
    needsReviewMessage: needsReview ? 'A prior stage was updated — review this stage before proceeding' : null
  }));
}

/**
 * POST /api/journey/:journeyId/stage/:stageName/commit
 * Owner only. Clears the needs-review flag for a specific completed stage (not downstream).
 * Optionally updates artefactPath if provided in body.
 */
async function handlePostJourneyStageCommit(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var stageName = req.params && req.params.stageName;
  var journey = _journeyStore.getJourney(journeyId);
  try { requireJourneyAccess(journey, req.session, POLICY.OWNER); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.OWNER), { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: err.code }));
    return;
  }
  var stage = (journey.completedStages || []).find(function(s) { return s.skillName === stageName; });
  if (!stage) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Stage not found' }));
    return;
  }
  var body = req.body || {};
  if (body.artefactPath) stage.artefactPath = body.artefactPath;
  stage.status = 'completed';
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ success: true, stage: stage.skillName, status: stage.status }));
}

/**
 * Load journey metadata (stage statuses) from disk and apply to journeyStore.
 * Called at startup restore time.
 * @param {object} diskReader — { list(), read(id) }
 * @param {object} journeyStoreMod — { getJourney(id) }
 */
function loadJourneyMeta(diskReader, journeyStoreMod) {
  var keys = diskReader.list();
  keys.forEach(function(key) {
    if (key.indexOf('journey-meta-') !== 0) return;
    var data = diskReader.read(key);
    if (!data || !data.journeyId || !Array.isArray(data.completedStageStatuses)) return;
    var journey = journeyStoreMod.getJourney(data.journeyId);
    if (!journey) return;
    data.completedStageStatuses.forEach(function(saved) {
      var stage = (journey.completedStages || []).find(function(s) { return s.skillName === saved.skillName; });
      if (stage) stage.status = saved.status;
    });
  });
}

/**
 * GET /api/journey/:journeyId/stage-controls — owle.1
 * Returns clarifyAvailable:true only when the journey's active skill is 'discovery'.
 */
function handleGetStageControls(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Unauthorised' }));
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  try { requireJourneyAccess(journey, req.session, POLICY.TENANT); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }
  var clarifyAvailable = journey.activeSkill === 'discovery';
  var estimateAvailable = (journey.activeSkill === 'discovery' || journey.activeSkill === 'definition');
  var spikeAvailable = true;

  // Enumerate open spikes for this journey's feature
  var openSpikes = [];
  var featureSlugForControls = journey.featureSlug || '';
  if (featureSlugForControls) {
    var spikesDir = path.join(getRepoRoot(req), 'artefacts', featureSlugForControls, 'spikes');
    if (fs.existsSync(spikesDir)) {
      var spikeFiles = fs.readdirSync(spikesDir).filter(function(f) { return f.endsWith('.md'); });
      spikeFiles.forEach(function(f) {
        var full = path.join(spikesDir, f);
        var content = '';
        try { content = fs.readFileSync(full, 'utf8'); } catch(_) {}
        if (content.includes('status: OPEN') || content.includes('status:OPEN')) {
          // Extract title from first heading or filename
          var titleMatch = content.match(/^#\s+(.+)$/m);
          var title = titleMatch ? titleMatch[1].trim() : f.replace(/-spike\.md$/, '');
          openSpikes.push({ title: title, path: path.join('artefacts', featureSlugForControls, 'spikes', f) });
        }
      });
    }
  }

  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ clarifyAvailable: clarifyAvailable, logDecisionAvailable: true, traceAvailable: true, estimateAvailable: estimateAvailable, spikeAvailable: spikeAvailable, openSpikes: openSpikes }));
}

/**
 * POST /api/journey/:journeyId/side-trip/clarify — owle.1
 * Opens a /clarify skill session with the journey's discovery.md pre-loaded as context.
 * Returns { sideTripSessionId }. parentJourneyId is stored server-side only.
 */
async function handlePostSideTripClarify(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Unauthorised' }));
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  try { requireJourneyAccess(journey, req.session, POLICY.TENANT); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }

  // Path traversal guard: validate featureSlug resolves within repoRoot
  var featureSlug = journey.featureSlug || '';
  var repoRoot = getRepoRoot(req);
  var discoveryRel = path.join('artefacts', featureSlug, 'discovery.md');
  var discoveryAbs = path.resolve(path.join(repoRoot, discoveryRel));
  var resolvedRoot = path.resolve(repoRoot);
  if (!discoveryAbs.startsWith(resolvedRoot + path.sep) && discoveryAbs !== resolvedRoot) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Invalid feature slug' }));
    return;
  }

  // Read discovery.md — tolerate missing file. jspf-s1: disk -> Postgres
  // (no git-fallback tier here, per the story's Architecture Constraints).
  var discoveryContent = await resolveArtefactFromDiskOrPg(repoRoot, discoveryRel, journeyId, 'discovery');

  // Create clarify session
  var sid = crypto.randomUUID();
  var sessionPath = path.join(os.tmpdir(), 'ougl-sessions', sid + '-clarify.md');
  getRegisterHtmlSession()(sid, sessionPath, 'clarify');
  getLinkSessionToJourney()(sid, journeyId);

  // Inject discovery content into system prompt + store parentJourneyId server-side
  var session = getGetHtmlSession()(sid);
  if (session && discoveryContent) {
    session.systemPrompt += '\n\n---\n\n**Pre-loaded discovery artefact (read-only context):**\n\n' + discoveryContent;
  }
  if (session) {
    session.parentJourneyId = journeyId;
  }

  // Record side-trip session on journey for cleanup — does NOT change activeSkill/activeSessionId
  journey.sideTripSessionId = sid;

  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ sideTripSessionId: sid }));
}

/**
 * DELETE /api/journey/:journeyId/side-trip — owle.1
 * Closes the active side-trip session. Does not modify parent journey state.
 */
async function handleDeleteSideTrip(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Unauthorised' }));
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  try { requireJourneyAccess(journey, req.session, POLICY.TENANT); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }
  var sideTripSid = journey.sideTripSessionId;
  if (sideTripSid) {
    var stSession = getGetHtmlSession()(sideTripSid);
    if (stSession) {
      stSession.done = true;
      // Mark clarify as done on the journey if the side-trip session was a /clarify
      if (stSession.skillName === 'clarify') {
        _journeyStore.setJourneyFields(journeyId, { clarifyDone: true, sideTripSessionId: null });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ closed: true }));
        return;
      }
    }
    journey.sideTripSessionId = null;
  }
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ closed: true }));
}

/**
 * POST /api/journey/:journeyId/estimate — owle.4
 * Appends an estimation row to workspace/estimation-norms.md.
 * Required body fields: pass (E1|E2|E3), focusHours (positive number), complexity, scopeStability.
 * Optional: notes.
 * featureSlug is read server-side from journey — NEVER from request body.
 */
async function handlePostEstimate(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Unauthorised' }));
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  if (!journey) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Journey not found' }));
    return;
  }

  var body = req.body || {};
  var focusHours = Number(body.focusHours);
  if (body.focusHours === undefined || body.focusHours === null || isNaN(focusHours) || String(body.focusHours).trim() === '') {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Invalid focusHours: must be a number' }));
    return;
  }
  if (focusHours < 0) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Invalid focusHours: must be non-negative' }));
    return;
  }

  var featureSlug = journey.featureSlug || '';
  var repoRoot = getRepoRoot(req);
  var normPath = path.join(repoRoot, 'workspace', 'estimation-norms.md');

  var date = new Date().toISOString().slice(0, 10);
  var pass = String(body.pass || '');
  var complexity = String(body.complexity || '');
  var scopeStability = String(body.scopeStability || '');
  var notes = String(body.notes || '');
  var row = '| ' + [date, featureSlug, pass, focusHours, complexity, scopeStability, notes].join(' | ') + ' |\n';

  var HEADER = '| date | feature | pass | focusHours | complexity | scopeStability | notes |\n'
    + '|------|---------|------|------------|------------|----------------|-------|\n';

  try {
    var workspaceDir = path.dirname(normPath);
    fs.mkdirSync(workspaceDir, { recursive: true });
    if (!fs.existsSync(normPath)) {
      fs.writeFileSync(normPath, HEADER, 'utf8');
    }
    fs.appendFileSync(normPath, row, 'utf8');
    // Mark estimate as done on the journey so the navigator can show it
    _journeyStore.setJourneyFields(journeyId, { estimateDone: true });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, row: row.trim() }));
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Write failed', detail: err.message }));
  }
}

/**
 * Computes a trace result for an artefact directory.
 * Checks presence of discovery.md, stories/, test-plans/<slug>-test-plan.md, dor/<slug>-dor.md.
 * Returns { status: 'passed'|'has-findings'|'failed', findings: [{type, path, message}] }.
 */
function computeTrace(artefactsDir) {
  var findings = [];

  // Missing discovery.md is a hard failure
  var discoveryPath = path.join(artefactsDir, 'discovery.md');
  if (!fs.existsSync(discoveryPath)) {
    findings.push({ type: 'missing-discovery', path: discoveryPath, message: 'discovery.md not found' });
    return { status: 'failed', findings: findings };
  }

  // Enumerate story files
  var storiesDir = path.join(artefactsDir, 'stories');
  var stories = [];
  if (fs.existsSync(storiesDir)) {
    stories = fs.readdirSync(storiesDir).filter(function(f) { return f.endsWith('.md'); });
  }
  if (stories.length === 0) {
    findings.push({ type: 'no-stories', path: storiesDir, message: 'No story files found in stories/' });
  }

  // For each story, check test-plan and dor
  stories.forEach(function(storyFile) {
    var slug = storyFile.replace(/\.md$/, '');
    var testPlanPath = path.join(artefactsDir, 'test-plans', slug + '-test-plan.md');
    if (!fs.existsSync(testPlanPath)) {
      findings.push({ type: 'missing-test-plan', path: testPlanPath, message: 'Test plan not found for story: ' + slug });
    }
    var dorPath = path.join(artefactsDir, 'dor', slug + '-dor.md');
    if (!fs.existsSync(dorPath)) {
      findings.push({ type: 'missing-dor', path: dorPath, message: 'DoR not found for story: ' + slug });
    }
  });

  if (findings.length > 0) {
    return { status: 'has-findings', findings: findings };
  }
  return { status: 'passed', findings: [] };
}

/**
 * GET /api/journey/:journeyId/trace — owle.3
 * Runs a presence-based trace check on the feature's artefact directory.
 * Returns { status, findings }. Fresh on every request — no caching.
 */
async function handleGetTrace(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Unauthorised' }));
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  try { requireJourneyAccess(journey, req.session, POLICY.TENANT); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }

  var featureSlug = journey.featureSlug || '';
  var repoRoot = getRepoRoot(req);
  var artefactsDir = path.resolve(repoRoot, 'artefacts', featureSlug);
  // Path traversal guard
  if (!artefactsDir.startsWith(path.resolve(repoRoot, 'artefacts') + path.sep) &&
      artefactsDir !== path.resolve(repoRoot, 'artefacts')) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Invalid feature slug' }));
    return;
  }

  try {
    var result = computeTrace(artefactsDir);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Trace failed', detail: err.message }));
  }
}

/**
 * POST /api/journey/:journeyId/decisions — owle.2
 * Appends a decision entry to artefacts/<featureSlug>/decisions.md.
 * Required body fields: title, context, decision, rationale. Optional: riskAccept (bool).
 * Returns 200 on success; 400 on validation failure or path traversal.
 */
async function handlePostDecisions(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Unauthorised' }));
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  if (!journey) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Journey not found' }));
    return;
  }

  // Validate required fields before any file I/O
  var body = req.body || {};
  var required = ['title', 'context', 'decision', 'rationale'];
  for (var i = 0; i < required.length; i++) {
    if (!body[required[i]]) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Missing required field', missing: required[i] }));
      return;
    }
  }

  // Derive path server-side from journey — NEVER from request body/params
  var featureSlug = journey.featureSlug || '';
  var repoRoot = getRepoRoot(req);
  var decisionsPath = path.resolve(repoRoot, 'artefacts', featureSlug, 'decisions.md');
  var guard = path.resolve(repoRoot, 'artefacts', featureSlug);
  if (!guard.startsWith(repoRoot + path.sep)) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Invalid feature slug' }));
    return;
  }

  var date = new Date().toISOString().slice(0, 10);
  var riskLabel = body.riskAccept ? ' RISK-ACCEPT' : '';
  var entry = '\n## ' + body.title + riskLabel + '\n\n'
    + '**Date:** ' + date + '\n'
    + '**Context:** ' + body.context + '\n'
    + '**Decision:** ' + body.decision + '\n'
    + '**Rationale:** ' + body.rationale + '\n';

  try {
    var dir = path.dirname(decisionsPath);
    fs.mkdirSync(dir, { recursive: true });
    var header = '# Decisions — ' + featureSlug + '\n';
    if (!fs.existsSync(decisionsPath)) {
      fs.writeFileSync(decisionsPath, header, 'utf8');
    }
    fs.appendFileSync(decisionsPath, entry, 'utf8');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ written: decisionsPath }));
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Write failed', detail: err.message }));
  }
}

/**
 * POST /api/journey/:journeyId/approve — ep2-s3 AC1/AC2/AC3.
 * Records a Sign Off approval (approver, stage, reason) as a decisions.md
 * entry using the same real disk-write pattern handlePostDecisions already
 * establishes (owle.2) -- does NOT advance the stage itself; the client
 * calls the existing, unmodified gate-confirm endpoint separately for that,
 * per the architecture correction in decisions.md (2026-09-18).
 */
async function handlePostJourneyApprove(req, res, pool) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'NOT_AUTHENTICATED' }));
    return;
  }
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;

  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  try { requireJourneyAccess(journey, req.session, POLICY.TENANT); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }

  var body = req.body || {};
  var reason = typeof body.reason === 'string' ? body.reason.trim() : '';
  if (!reason) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Reason cannot be empty' }));
    return;
  }
  if (reason.length > 500) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Reason must be 500 characters or fewer' }));
    return;
  }

  var stage = journey.activeSkill || '';
  var nextStage = _journeyStore.getNextStage(stage) || 'the next stage';
  var approverLogin = req.session.login || 'unknown';
  // req.session has no roleId field -- confirmed absent anywhere in this
  // codebase. Role comes from feature_collaborators, the same real source
  // ep2-s1/ep2-s2 already established: resolve the approver's own row by
  // matching userId against req.session.login.
  var approverRole = null;
  try {
    var _collaborators = await _featureCollaboratorStore.getFeatureCollaborators(pool, journeyId);
    var _me = _collaborators.find(function (c) { return c.userId === approverLogin; });
    approverRole = _me ? _me.roleId : null;
  } catch (_roleErr) {
    approverRole = null; // non-fatal: the entry is still written, just without a role label
  }

  var featureSlug = journey.featureSlug || '';
  var repoRoot = getRepoRoot(req);
  var decisionsPath = path.resolve(repoRoot, 'artefacts', featureSlug, 'decisions.md');
  var guard = path.resolve(repoRoot, 'artefacts', featureSlug);
  if (!guard.startsWith(repoRoot + path.sep)) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Invalid feature slug' }));
    return;
  }

  // ep3-s3 (AC1/AC3): detect whether this approval follows a regression to
  // this exact stage -- decisions.md is the only persistent record (no
  // feature_approvals table exists), so detection reads it directly: if the
  // most recent entry mentioning this stage is a "Regressed to <stage>"
  // entry (rather than an earlier "<stage> approved by" / "<stage>
  // re-approved by" entry, or no prior mention at all), this is a
  // re-approval. This is the decisions.md-native equivalent of the DoR's
  // imagined reApprovalOf foreign key -- linkage by content/adjacency in an
  // append-only log, not a structured field nothing in this codebase reads.
  var isReApproval = false;
  if (fs.existsSync(decisionsPath)) {
    var existingContent = fs.readFileSync(decisionsPath, 'utf8');
    var existingEntries = existingContent.split(/\n## /).slice(1);
    for (var i = existingEntries.length - 1; i >= 0; i--) {
      var priorTitle = existingEntries[i].split('\n')[0].trim();
      if (priorTitle.indexOf('Regressed to ' + stage + ' by ') === 0) {
        isReApproval = true;
        break;
      }
      if (priorTitle.indexOf(stage + ' approved by ') === 0 || priorTitle.indexOf(stage + ' re-approved by ') === 0) {
        break; // most recent mention of this stage was already an approval -- not currently in a regressed state
      }
      // else: entry belongs to a different stage (or an unrelated entry
      // type) -- silently skipped, scan continues to the next-older entry.
    }
  }

  var date = new Date().toISOString().slice(0, 10);
  var title = stage + (isReApproval ? ' re-approved by ' : ' approved by ') + approverLogin + (approverRole ? ' (' + approverRole + ')' : '');
  var context = isReApproval
    ? 'Re-approval recorded via Sign Off at the ' + stage + ' stage of feature ' + featureSlug + ', following a prior regression to this stage.'
    : 'Approval recorded via Sign Off at the ' + stage + ' stage of feature ' + featureSlug + '.';
  var decision = stage + (isReApproval ? ' re-approved after revision and advancing to ' : ' approved and advancing to ') + nextStage + '.';
  var entry = '\n## ' + title + '\n\n'
    + '**Date:** ' + date + '\n'
    + '**Context:** ' + context + '\n'
    + '**Decision:** ' + decision + '\n'
    + '**Rationale:** ' + reason + '\n';

  try {
    var dir = path.dirname(decisionsPath);
    fs.mkdirSync(dir, { recursive: true });
    var header = '# Decisions — ' + featureSlug + '\n';
    if (!fs.existsSync(decisionsPath)) {
      fs.writeFileSync(decisionsPath, header, 'utf8');
    }
    fs.appendFileSync(decisionsPath, entry, 'utf8');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ written: decisionsPath, stage: stage, nextStage: nextStage, approver: approverLogin }));
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Failed to write approval record', detail: err.message }));
  }
}

/**
 * POST /api/journey/:journeyId/regress — ep3-s1 AC1/AC2/AC3.
 * Resets the journey's active stage back to an earlier, already-completed
 * stage and invalidates every stage from there onward (removed from
 * completedStages via journeyStore.regressToStage -- ADR-023: disk
 * artefacts/sessions are untouched, only the journey model's own "done"
 * bookkeeping changes). Records the regression as a decisions.md entry
 * using the same real disk-write pattern handlePostJourneyApprove
 * (ep2-s3) already establishes -- decisions.md is append-only, so prior
 * approval entries are never touched (AC3's "preserved, not deleted"
 * substance).
 */
async function handlePostJourneyRegress(req, res, pool) { // eslint-disable-line no-unused-vars -- pool unused, kept for call-signature uniformity with how server.js dispatches every handler with _pshPool
  if (!req.session || !req.session.accessToken) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'NOT_AUTHENTICATED' }));
    return;
  }
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;

  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  try { requireJourneyAccess(journey, req.session, POLICY.TENANT); }
  catch (err) {
    res.writeHead(asHttpResponse(err, POLICY.TENANT), { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }

  var body = req.body || {};
  var targetStage = typeof body.targetStage === 'string' ? body.targetStage.trim() : '';
  var reason = typeof body.reason === 'string' ? body.reason.trim() : '';

  if (!reason) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Reason cannot be empty' }));
    return;
  }
  if (reason.length > 500) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Reason must be 500 characters or fewer' }));
    return;
  }

  var currentStage = journey.activeSkill || '';
  var isCompletedTarget = (journey.completedStages || []).some(function(cs) { return cs.skillName === targetStage; });
  if (!isCompletedTarget || !_journeyStore.isStrictlyLaterStage(targetStage, currentStage)) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Target stage must be an earlier, already-completed stage' }));
    return;
  }

  // ep3-s1 review fix: the path-traversal guard and the decisions.md write
  // (the durable audit trail) MUST both complete before regressToStage
  // mutates and persists journey state -- otherwise a guard trip or disk
  // I/O failure would leave the journey silently regressed with no record
  // of why. invalidatedStages is computed independently here (mirroring
  // regressToStage's own internal computation exactly: [targetStage]
  // .concat(getDownstreamStages(targetStage))) so the decisions.md entry
  // can be written before regressToStage is ever called.
  var featureSlug = journey.featureSlug || '';
  var repoRoot = getRepoRoot(req);
  var decisionsPath = path.resolve(repoRoot, 'artefacts', featureSlug, 'decisions.md');
  var guard = path.resolve(repoRoot, 'artefacts', featureSlug);
  if (!guard.startsWith(repoRoot + path.sep)) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Invalid feature slug' }));
    return;
  }

  var invalidatedStages = [targetStage].concat(_journeyStore.getDownstreamStages(targetStage));

  var date = new Date().toISOString().slice(0, 10);
  var requesterLogin = req.session.login || 'unknown';
  var title = 'Regressed to ' + targetStage + ' by ' + requesterLogin;
  var context = 'Regression requested via Request Regression at the ' + currentStage + ' stage of feature ' + featureSlug + '.';
  var downstreamOnly = invalidatedStages.slice(1);
  var decision = 'Feature stage reset to ' + targetStage + '; downstream stages (' + (downstreamOnly.length > 0 ? downstreamOnly.join(', ') : 'none') + ') marked incomplete.';
  var entry = '\n## ' + title + '\n\n'
    + '**Date:** ' + date + '\n'
    + '**Context:** ' + context + '\n'
    + '**Decision:** ' + decision + '\n'
    + '**Rationale:** ' + reason + '\n';

  try {
    var dir = path.dirname(decisionsPath);
    fs.mkdirSync(dir, { recursive: true });
    var header = '# Decisions — ' + featureSlug + '\n';
    if (!fs.existsSync(decisionsPath)) {
      fs.writeFileSync(decisionsPath, header, 'utf8');
    }
    fs.appendFileSync(decisionsPath, entry, 'utf8');
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Failed to write regression record', detail: err.message }));
    return;
  }

  // Only now, after the guard has passed and the audit trail is durably on
  // disk, is the journey actually mutated.
  var result = _journeyStore.regressToStage(journeyId, targetStage);

  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ activeSkill: targetStage, invalidatedStages: result.invalidatedStages, decisionsWritten: decisionsPath }));
}

/**
 * titleToSlug — converts a spike title to a filename-safe slug.
 * Returns empty string if no alphanumeric chars present.
 */
function titleToSlug(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * POST /api/journey/:journeyId/spikes — owle.5
 * Creates a new spike artefact file at artefacts/<featureSlug>/spikes/<slug>-spike.md.
 * Required body: title, question, scopeLimitHours, doneCondition.
 * featureSlug read server-side from journey.
 */
async function handlePostSpike(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Unauthorised' }));
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  if (!journey) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Journey not found' }));
    return;
  }
  var body = req.body || {};
  var rawTitle = String(body.title || '');
  // Reject titles containing path traversal sequences
  if (rawTitle.includes('..') || rawTitle.includes('/') || rawTitle.includes('\\')) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Invalid title: path separators not allowed' }));
    return;
  }
  var slug = titleToSlug(rawTitle);
  if (!slug) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Invalid title: must contain at least one alphanumeric character' }));
    return;
  }
  var featureSlug = journey.featureSlug || '';
  var repoRoot = getRepoRoot(req);
  var spikesDir = path.join(repoRoot, 'artefacts', featureSlug, 'spikes');
  var spikePath = path.join(spikesDir, slug + '-spike.md');
  // Path traversal guard
  var resolvedRoot = path.resolve(repoRoot);
  var resolvedSpike = path.resolve(spikePath);
  if (!resolvedSpike.startsWith(resolvedRoot + path.sep)) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Invalid title: path traversal detected' }));
    return;
  }
  if (fs.existsSync(spikePath)) {
    res.writeHead(409, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Spike already exists' }));
    return;
  }
  var question = String(body.question || '');
  var scopeLimitHours = body.scopeLimitHours !== undefined ? body.scopeLimitHours : '';
  var doneCondition = String(body.doneCondition || '');
  var content = '# ' + rawTitle + '\n\n'
    + 'status: OPEN\n'
    + 'scopeLimitHours: ' + scopeLimitHours + '\n'
    + 'outcome:\n\n'
    + '## Question\n\n' + question + '\n\n'
    + '## Done Condition\n\n' + doneCondition + '\n\n'
    + '## Outcome / Summary\n\n';
  try {
    fs.mkdirSync(spikesDir, { recursive: true });
    fs.writeFileSync(spikePath, content, 'utf8');
    res.writeHead(201, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, path: path.join('artefacts', featureSlug, 'spikes', slug + '-spike.md') }));
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Write failed', detail: err.message }));
  }
}

/**
 * PATCH /api/journey/:journeyId/spikes/:spikeSlug — owle.5
 * Records outcome on a spike file (status: OPEN → RESOLVED).
 * Required body: outcome, summary.
 */
async function handlePatchSpike(req, res) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Unauthorised' }));
    return;
  }
  var journeyId = req.params && req.params.journeyId;
  var journey = _journeyStore.getJourney(journeyId);
  if (!journey) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Journey not found' }));
    return;
  }
  var spikeSlug = req.params && req.params.spikeSlug;
  if (!spikeSlug) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'spikeSlug required' }));
    return;
  }
  var featureSlug = journey.featureSlug || '';
  var repoRoot = getRepoRoot(req);
  var spikePath = path.join(repoRoot, 'artefacts', featureSlug, 'spikes', spikeSlug + '-spike.md');
  // Path traversal guard
  var resolvedRoot = path.resolve(repoRoot);
  if (!path.resolve(spikePath).startsWith(resolvedRoot + path.sep)) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Invalid spikeSlug' }));
    return;
  }
  if (!fs.existsSync(spikePath)) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Spike not found' }));
    return;
  }
  var body = req.body || {};
  var outcome = String(body.outcome || '');
  var summary = String(body.summary || '');
  var content = fs.readFileSync(spikePath, 'utf8');
  content = content.replace(/status: OPEN/g, 'status: RESOLVED');
  content = content.replace(/outcome:\s*\n/, 'outcome: ' + outcome + '\n');
  content += '\n**Summary:** ' + summary + '\n';
  fs.writeFileSync(spikePath, content, 'utf8');
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ success: true }));
}

// ---------------------------------------------------------------------------
// wucp.2 — Slash command router
// ---------------------------------------------------------------------------

/**
 * Static map classifying skills by the surface capabilities they require.
 * Skills with non-empty capabilities display a notice in the web UI prompt.
 * Skills with [] have no surface limitations and work fully in the web UI.
 */
var SLASH_CAPABILITY_MAP = {
  'benefit-metric':          { capabilities: [], limitedOnWebUI: false },
  'bootstrap':               { capabilities: [], limitedOnWebUI: false },
  'branch-complete':         { capabilities: ['git-worktree', 'bash-scripts', 'pr-creation'], limitedOnWebUI: true },
  'branch-setup':            { capabilities: ['git-worktree', 'bash-scripts'], limitedOnWebUI: true },
  'checkpoint':              { capabilities: [], limitedOnWebUI: false },
  'clarify':                 { capabilities: [], limitedOnWebUI: false },
  'coverage-map':            { capabilities: [], limitedOnWebUI: false },
  'decisions':               { capabilities: [], limitedOnWebUI: false },
  'design':                  { capabilities: [], limitedOnWebUI: false },
  'definition':              { capabilities: [], limitedOnWebUI: false },
  'definition-of-done':      { capabilities: [], limitedOnWebUI: false },
  'definition-of-ready':     { capabilities: [], limitedOnWebUI: false },
  'discovery':               { capabilities: [], limitedOnWebUI: false },
  'ea-registry':             { capabilities: ['external-registry'], limitedOnWebUI: true },
  'estimate':                { capabilities: [], limitedOnWebUI: false },
  'ideate':                  { capabilities: [], limitedOnWebUI: false },
  'implementation-plan':     { capabilities: [], limitedOnWebUI: false },
  'implementation-review':   { capabilities: [], limitedOnWebUI: false },
  'improve':                 { capabilities: [], limitedOnWebUI: false },
  'improvement-agent':       { capabilities: [], limitedOnWebUI: false },
  'issue-dispatch':          { capabilities: ['gh-cli'], limitedOnWebUI: true },
  'loop-design':             { capabilities: [], limitedOnWebUI: false },
  'metric-review':           { capabilities: [], limitedOnWebUI: false },
  'modernisation-decompose': { capabilities: [], limitedOnWebUI: false },
  'org-mapping':             { capabilities: [], limitedOnWebUI: false },
  'orient':                  { capabilities: [], limitedOnWebUI: false },
  'persona-routing':         { capabilities: [], limitedOnWebUI: false },
  'prioritise':              { capabilities: [], limitedOnWebUI: false },
  'programme':               { capabilities: [], limitedOnWebUI: false },
  'record-signal':           { capabilities: [], limitedOnWebUI: false },
  'reference-corpus-update': { capabilities: [], limitedOnWebUI: false },
  'release':                 { capabilities: ['git', 'bash-scripts', 'ci-cd'], limitedOnWebUI: true },
  'reverse-engineer':        { capabilities: [], limitedOnWebUI: false },
  'review':                  { capabilities: [], limitedOnWebUI: false },
  'scale-pipeline':          { capabilities: [], limitedOnWebUI: false },
  'spike':                   { capabilities: [], limitedOnWebUI: false },
  'start':                   { capabilities: [], limitedOnWebUI: false },
  'subagent-execution':      { capabilities: ['git', 'bash-scripts'], limitedOnWebUI: true },
  'systematic-debugging':    { capabilities: [], limitedOnWebUI: false },
  'tdd':                     { capabilities: ['bash-scripts', 'test-runner'], limitedOnWebUI: true },
  'test-plan':               { capabilities: [], limitedOnWebUI: false },
  'token-optimization':      { capabilities: [], limitedOnWebUI: false },
  'trace':                   { capabilities: ['bash-scripts'], limitedOnWebUI: true },
  'verify-completion':       { capabilities: ['bash-scripts', 'test-runner'], limitedOnWebUI: true },
  'workflow':                { capabilities: [], limitedOnWebUI: false }
};

/**
 * Returns an array of skill directory names under skills/.
 * Reads the directory fresh each call (dynamic discovery — AC2).
 * @param {string} repoRoot
 * @returns {string[]}
 */
function getAvailableSkills(repoRoot) {
  var root = repoRoot || _repoRoot || path.resolve(__dirname, '../../..');
  var skillsDir = path.join(root, '.github', 'skills');
  try {
    return fs.readdirSync(skillsDir).filter(function(name) {
      try {
        return fs.statSync(path.join(skillsDir, name)).isDirectory();
      } catch (_) { return false; }
    });
  } catch (_) {
    return [];
  }
}

/**
 * Validates a skill name from user input before any file read.
 * Returns false if name contains path traversal characters.
 * Returns false if name is not in the discovered skill allowlist.
 * Returns true if valid.
 * @param {string} name
 * @param {string} repoRoot
 * @returns {boolean}
 */
function validateSlashSkillName(name, repoRoot) {
  if (!name || typeof name !== 'string') return false;
  // Reject path traversal patterns — MANDATORY security check (AC6)
  if (name.indexOf('/') !== -1 || name.indexOf('\\') !== -1 || name.indexOf('..') !== -1) {
    return false;
  }
  var available = getAvailableSkills(repoRoot);
  return available.indexOf(name) !== -1;
}

/**
 * Reads skills/[skillName]/SKILL.md and assembles a prompt.
 * Prepends a capability notice if the skill is in SLASH_CAPABILITY_MAP with
 * non-empty capabilities.
 * @param {string} skillName
 * @param {string} repoRoot
 * @returns {string}
 */
function buildSlashCommandPrompt(skillName, repoRoot) {
  var root = repoRoot || _repoRoot || path.resolve(__dirname, '../../..');
  var skillMdPath = path.join(root, '.github', 'skills', skillName, 'SKILL.md');
  var skillContent = fs.readFileSync(skillMdPath, 'utf8');
  var parts = [];
  var entry = SLASH_CAPABILITY_MAP[skillName];
  if (entry && entry.capabilities && entry.capabilities.length > 0) {
    parts.push('NOTE: This skill requires ' + entry.capabilities.join(', ') + '. Some outputs may be limited or unavailable in the web UI.');
  }
  parts.push(skillContent);
  return parts.join('\n\n');
}

/**
 * buildSystemPrompt(opts) — returns the WEB UI PROTOCOL system prompt section.
 * AC6: instructs the model to emit tool markers for file reads and dir listings.
 * @param {object} opts - { skillName, repoRoot }
 * @returns {string}
 */
function buildSystemPrompt(opts) {
  var skillName = (opts && opts.skillName) || '';
  return [
    'You are running inside a web UI for a software delivery pipeline. The repository is checked out on the server.',
    '',
    'When you need to read a file to answer this request, emit exactly this marker on its own line BEFORE writing your response:',
    '',
    '<TOOL:read_file path="relative/path/to/file"/>',
    '',
    'When you need to list a directory, emit exactly this marker on its own line:',
    '',
    '<TOOL:list_dir path="relative/path/to/dir"/>',
    '',
    'Rules:',
    '- Always use paths relative to the repo root (e.g. workspace/state.json, not /absolute/path)',
    '- Emit the marker first — do not describe what you are about to read, just emit the marker',
    '- After the marker, continue your response as if you have access to the file contents',
    '- Use only these two tool verbs: read_file, list_dir — no others',
    '- Markers are self-closing: end with />  not with a separate </TOOL:read_file>'
  ].join('\n');
}

/**
 * Sets session.activeSlashCommand without mutating stage position (AC4).
 * @param {object} session
 * @param {string} skillName
 */
function applySlashCommand(session, skillName) {
  session.activeSlashCommand = skillName;
}

/**
 * Removes session.activeSlashCommand; journey stage resumes unchanged (AC4).
 * @param {object} session
 */
function clearSlashCommand(session) {
  delete session.activeSlashCommand;
}

/**
 * Route handler for POST /slash-command.
 * Validates skill name, loads prompt, applies to session. HTTP 400 on failure.
 * @param {object} req
 * @param {object} res
 */
function handleSlashCommand(req, res) {
  var root = _repoRoot || path.resolve(__dirname, '../../..');
  var body = req.body || {};
  var skillName = String(body.skillName || '');

  if (!validateSlashSkillName(skillName, root)) {
    var available = getAvailableSkills(root);
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      error: 'Unknown or invalid skill: "' + skillName + '"',
      availableSkills: available
    }));
    return;
  }

  var prompt = buildSlashCommandPrompt(skillName, root);
  applySlashCommand(req.session, skillName);
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ success: true, prompt: prompt, activeSlashCommand: skillName }));
}

// ---------------------------------------------------------------------------
// wucp.4 — Session start wizard
// ---------------------------------------------------------------------------

var STAGE_INDEX = {
  discovery: 0,
  'benefit-metric': 1,
  definition: 2,
  review: 3,
  'test-plan': 4,
  'definition-of-ready': 5,
  'branch-setup': 6,
  'implementation-plan': 7,
  'subagent-execution': 8,
  'verify-completion': 9,
  'branch-complete': 10,
  'definition-of-done': 11
};

/**
 * ep1-s6: fire-and-forget structured logging + PostHog event, shared by
 * every cross-channel event type -- the 6 named success events (feature
 * discovered, feature selected, journey backfilled, artefact loaded,
 * session started from CLI-progressed feature, stage navigation) and
 * ep1-s5's 3 error events (artefact_load_error, journey_backfill_error,
 * stage_routing_error), under one consistent shape rather than two
 * divergent ones. Server log line is valid JSON immediately after the
 * `[cross-channel] ` prefix (eventType is a field, not free text) so it can
 * be parsed, not just grepped. `operatorId` is only included when the
 * caller actually passes one -- never null-padded for a background/
 * system-triggered event with no session. Never throws.
 * @param {string} eventType
 * @param {object} [context]
 */
function _logCrossChannelEvent(eventType, context) {
  var ctx = context || {};
  var payload = Object.assign({ eventType: eventType, timestamp: new Date().toISOString() }, ctx);
  try {
    console.log('[cross-channel] ' + JSON.stringify(payload));
  } catch (_) {}
  try {
    _posthog.capture(ctx.operatorId || ctx.featureSlug || 'system', eventType, payload);
  } catch (_) { /* fire-and-forget — PostHog failure must not affect the caller */ }
}

/**
 * ep1-s5: fire-and-forget structured error logging + PostHog event for the
 * 3 named cross-channel error types (artefact_load_error,
 * journey_backfill_error, stage_routing_error). Never throws.
 * ep1-s6: now a thin wrapper over the shared _logCrossChannelEvent, so error
 * and success events share one logging shape -- kept as its own named
 * function since ep1-s5's call sites and tests already reference it.
 * @param {string} errorType
 * @param {object} [context]
 */
function _logCrossChannelError(errorType, context) {
  _logCrossChannelEvent(errorType, context);
}

function _readPipelineFeatures(root) {
  try {
    _repoFreshness.ensureRepoFresh(root || _repoRoot || '');
  } catch (e) {
    // rclr-s1: refresh must never block the read path below.
  }
  var stateFile = require('path').join(root || _repoRoot || '', '.github', 'pipeline-state.json');
  if (!require('fs').existsSync(stateFile)) { return null; }
  try {
    var state = JSON.parse(require('fs').readFileSync(stateFile, 'utf8'));
    return Array.isArray(state.features) ? state.features : [];
  } catch (e) {
    // ep1-s5: a missing file (handled above, existsSync check) is not an
    // error -- a genuinely present-but-unreadable/malformed file is.
    _logCrossChannelError('artefact_load_error', { featureSlug: null, errorType: 'pipeline_state_unreadable', message: e.message });
    return null;
  }
}

// sarm-s2a: a feature that is only in the archive file, found by exact slug. The lists above stay
// active-only; this is for lookups by slug (the slug allowlist and the journey backfill).
function _findArchivedFeature(root, featureSlug) {
  try {
    var hit = _stateLookup.findFeature(root || _repoRoot || '', featureSlug);
    return hit && hit.feature && hit.feature.slug === featureSlug ? hit.feature : null;
  } catch (e) {
    return null;
  }
}

var TERMINAL_STAGES = ['completed', 'archived', 'released'];

/**
 * ep1-s1: merge non-terminal pipeline-state.json features that have no
 * journey-store record yet into the existing journeys list, so they render
 * on /journey through the SAME card template as journey-store entries.
 * journey-store always wins when a slug exists in both — this only fills
 * the gap for CLI-only features journey-store has never heard of.
 * @param {Array} journeys — existing journey-store list (unmodified)
 * @param {string} repoRoot
 * @returns {Array} journeys + synthesized entries for CLI-only, non-terminal features
 */
function _mergeStateFeaturesIntoJourneyList(journeys, repoRoot) {
  var features = _readPipelineFeatures(repoRoot);
  if (!features) return journeys;
  var knownSlugs = {};
  journeys.forEach(function(j) { knownSlugs[j.featureSlug] = true; });
  var synthesized = features
    .filter(function(f) { return TERMINAL_STAGES.indexOf(f.stage) === -1; })
    .filter(function(f) { return !knownSlugs[f.slug]; })
    .map(function(f) {
      return {
        featureSlug:    f.slug,
        currentStage:   f.stage,
        productProfile: 'default',
        createdAt:      f.updatedAt || '',
        stages:         {}
      };
    });
  // ep1-s6: "feature discovered" -- fires once per feature actually
  // surfaced to the operator via this merge (a feature already known to
  // journey-store isn't a new discovery). No operatorId -- this runs on
  // every /journey page load, not scoped to one authenticated request's
  // session at this call site.
  synthesized.forEach(function(s) {
    _logCrossChannelEvent('feature_discovered', { featureSlug: s.featureSlug, stage: s.currentStage });
  });
  return journeys.concat(synthesized);
}

// sob-s2 AC5: injectable seam for _mergeStateFeaturesIntoJourneyList,
// mirroring this file's existing _journeyStore / setJourneyStoreModule
// adapter idiom (D37/ADR-009's "real-by-default, test-injectable" shape --
// not a stub-throws adapter, matching the reasoning already established for
// _getSessionOriginBulk in sob-s1/products.js). handleGetJourney calls
// through this reference rather than the real function directly, so a test
// can inject a counting spy that delegates to the real implementation and
// prove the route handler calls it exactly once per render. Defaults to the
// real implementation above; passing a falsy value to the setter restores
// the real implementation rather than leaving the seam unset.
var _mergeStateFeaturesIntoJourneyListFn = _mergeStateFeaturesIntoJourneyList;
function setMergeStateFeaturesIntoJourneyList(fn) { _mergeStateFeaturesIntoJourneyListFn = fn || _mergeStateFeaturesIntoJourneyList; }

var BACKFILL_STAGE_SEQUENCE = ['ideate', 'discovery', 'benefit-metric', 'design', 'definition', 'review', 'test-plan', 'definition-of-ready'];

var ROUTING_TABLE = {
  'ideation':             function() { return 'discovery'; },
  'discovery':            function(ctx) { return ctx.spikeRecommendation === 'no-build' ? 'terminal' : 'benefit-metric'; },
  'spike':                function() { return 'benefit-metric'; },
  'benefit-metric':       function() { return 'definition'; },
  'definition':           function() { return 'review'; },
  'review':               function(ctx) { return ctx.requiresTestPlan === false ? 'dor-gate' : 'test-plan'; },
  'test-plan':            function() { return 'definition-of-ready'; },
  'definition-of-ready':  function() { return 'dor-gate'; },
  'dor-gate':             function() { return 'release'; }
};

/**
 * ep1-s4: pure routing-table lookup -- given a pipeline-state.json stage
 * value and optional context flags, returns the next appropriate skill (or
 * 'terminal'/'release' for end states, or null for an unrecognized stage).
 * @param {string} pipelineStage
 * @param {{spikeRecommendation?: string, requiresTestPlan?: boolean}} [contextFlags]
 * @returns {string|null}
 */
function getNextSkill(pipelineStage, contextFlags) {
  var handler = ROUTING_TABLE[pipelineStage];
  if (!handler) return null;
  return handler(contextFlags || {});
}

var STAGE_ORDER_FOR_BACKWARD_NAV = ['ideate', 'discovery', 'spike', 'benefit-metric', 'design', 'definition', 'review', 'test-plan', 'definition-of-ready'];

/**
 * ep1-s4: every stage strictly earlier than currentStage that also appears
 * in completedStages -- the set of valid backward-navigation targets.
 * @param {string[]} completedStages
 * @param {string} currentStage
 * @returns {string[]}
 */
function getValidBackwardTargets(completedStages, currentStage) {
  var currentIdx = STAGE_ORDER_FOR_BACKWARD_NAV.indexOf(currentStage);
  if (currentIdx === -1) return [];
  return STAGE_ORDER_FOR_BACKWARD_NAV.slice(0, currentIdx).filter(function(s) {
    return completedStages.indexOf(s) !== -1;
  });
}

/**
 * ep1-s3: create a journey record for a CLI-only feature the first time it's
 * needed (called from handleGetJourneyResume's "no record found" branch).
 * Idempotent — a second call for the same slug returns the existing record.
 * Returns null if featureSlug isn't in pipeline-state.json (genuinely unknown slug).
 * @param {string} featureSlug
 * @param {string} repoRoot
 * @param {string} [operatorId] — ep1-s6: absent for a background/system-triggered backfill
 * @returns {Object|null}
 */
function backfillJourneyFromPipelineState(featureSlug, repoRoot, operatorId) {
  var existing = _journeyStore.getJourneyByFeatureSlug(featureSlug);
  if (existing) return existing;
  var features = _readPipelineFeatures(repoRoot);
  if (!features) return null;
  var feature = features.find(function(f) { return f.slug === featureSlug; }) || _findArchivedFeature(repoRoot, featureSlug);
  if (!feature) return null;

  var journey = _journeyStore.createJourney(featureSlug, 'default');
  var stageIdx = BACKFILL_STAGE_SEQUENCE.indexOf(feature.stage);
  var upToIdx = stageIdx === -1 ? BACKFILL_STAGE_SEQUENCE.length - 1 : stageIdx;
  for (var i = 0; i <= upToIdx; i++) {
    _journeyStore.completeStage(journey.journeyId, BACKFILL_STAGE_SEQUENCE[i], 'artefacts/' + featureSlug + '/' + BACKFILL_STAGE_SEQUENCE[i] + '.md');
  }
  var cliAdoptionTimestamp = new Date().toISOString();
  var cliAdoptionArtefactHashes = {};
  ['discovery', 'clarify', 'benefit-metric', 'design'].forEach(function(name) {
    var artefactPath = require('path').join(repoRoot, 'artefacts', featureSlug, name + '.md');
    try {
      var content = require('fs').readFileSync(artefactPath, 'utf8');
      cliAdoptionArtefactHashes[name] = crypto.createHash('sha256').update(content).digest('hex');
    } catch (_) { /* artefact doesn't exist yet at this stage — omit, not an error */ }
  });
  // ep1-s4: feature.stage represents the LAST COMPLETED stage, not the next
  // one to work on -- BACKFILL_STAGE_SEQUENCE[upToIdx] landed sessions back
  // on already-finished work. getNextSkill() routes to the actual next
  // stage; falls back to the old behaviour for a stage outside the routing
  // table (e.g. an inner-loop stage like branch-complete).
  var _nextSkill = getNextSkill(feature.stage, {});
  if (!_nextSkill) {
    // ep1-s5: getNextSkill has no routing-table entry for this stage (e.g.
    // an inner-loop stage like branch-complete) -- not an error in itself,
    // but worth observability so a real gap in the routing table doesn't
    // stay silent forever behind this fallback.
    _logCrossChannelError('stage_routing_error', { featureSlug: featureSlug, stage: feature.stage });
    _nextSkill = BACKFILL_STAGE_SEQUENCE[upToIdx];
  }
  _journeyStore.setJourneyFields(journey.journeyId, {
    activeSkill: _nextSkill,
    cliAdoptionTimestamp: cliAdoptionTimestamp,
    cliAdoptionArtefactHashes: cliAdoptionArtefactHashes
  });
  try {
    _posthog.capture(featureSlug, 'journey_backfilled_from_cli', {
      featureSlug: featureSlug, stage: feature.stage, adoptionTimestamp: cliAdoptionTimestamp
    });
  } catch (_) { /* fire-and-forget — PostHog failure must not fail the backfill */ }
  console.log('[journey] Backfilled journey for ' + featureSlug + ' from pipeline-state.json stage=' + feature.stage);
  // ep1-s6: "journey backfilled" under the shared cross-channel event shape
  // -- additive to the ep1-s3 event above (kept unchanged for its own
  // existing test coverage), not a replacement.
  _logCrossChannelEvent('journey_backfilled', { featureSlug: featureSlug, stage: feature.stage, operatorId: operatorId || undefined });
  return _journeyStore.getJourney(journey.journeyId);
}

async function handleGetWizard(req, res, pool) {
  if (req.session && req.session.activeFeatureSlug) {
    res.writeHead(302, { Location: '/journey' });
    res.end();
    return;
  }
  var view = (req.query && req.query.view) || '';

  // Step 2: feature card picker
  if (view === 'existing') {
    var features2 = _readPipelineFeatures(_repoRoot);
    var active2 = [];
    if (features2 !== null) {
      active2 = features2.filter(function(f) { return f.stage !== 'released' && f.stage !== 'archived'; });
    }
    var listHtml2;
    if (features2 === null || active2.length === 0) {
      listHtml2 = '<p>No active projects found. <a href="/journey/wizard">Back to options</a></p>';
    } else {
      var dotColour = function(h) {
        if (h === 'green') return '#2da44e';
        if (h === 'red') return '#cf222e';
        if (h === 'amber') return '#fb8f44';
        return '#888';
      };
      listHtml2 = '<div class="wiz-feature-cards">' +
        active2.map(function(f) {
          return '<div class="wiz-feature-card">' +
            '<span class="health-dot" style="background:' + escHtml(dotColour(f.health || '')) + '"></span> ' +
            '<strong>' + escHtml(f.name || f.slug) + '</strong> ' +
            '<code>' + escHtml(f.slug) + '</code> &mdash; ' + escHtml(f.stage || '') +
            '</div>';
        }).join('\n') + '</div>';
    }
    var body2 = '<h1>Continue an existing feature</h1>\n' +
      '<a href="/journey/wizard">← Back to options</a>\n' +
      '<form method="POST" action="/journey/wizard">\n' +
      _csrf.csrfField(await _csrf.generateCsrfToken(req)) + '\n' +
      listHtml2 + '\n';
    if (features2 !== null && active2.length > 0) {
      body2 += '<select name="featureSlug">' +
        active2.map(function(f) {
          return '<option value="' + escHtml(f.slug) + '">' + escHtml(f.name || f.slug) + '</option>';
        }).join('') +
        '</select>\n' +
        '<button type="submit">Continue with this feature</button>\n';
    }
    body2 += '</form>';
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(await _renderShellWithNav(pool, req.session && req.session.tenantId, { title: 'Continue a feature', bodyContent: body2 }));
    return;
  }

  // Step 3: active session resume list
  if (view === 'resume') {
    var listFn = _listHtmlSessionsFn || require('./skills')._listHtmlSessions;
    var allSessions = listFn ? listFn() : [];
    var now = Date.now();
    var twentyFourH = 24 * 60 * 60 * 1000;
    var activeSessions = allSessions.filter(function(s) {
      if (!s || !s.session) return false;
      if (s.session.done === true) return false;
      var la = s.session.lastActivity;
      if (la === undefined || la === null) return true;
      return (now - la) <= twentyFourH;
    });
    var sessionListHtml;
    if (activeSessions.length === 0) {
      sessionListHtml = '<p>No active sessions within the last 24 hours.</p>';
    } else {
      sessionListHtml = '<ul>' +
        activeSessions.map(function(s) {
          return '<li><code>' + escHtml(s.sessionId) + '</code> &mdash; ' + escHtml(s.session.skillName || '') + '</li>';
        }).join('\n') +
        '</ul>';
    }
    var body3 = '<h1>Resume a session</h1>\n' +
      '<a href="/journey/wizard">← Back to options</a>\n' +
      sessionListHtml;
    if (activeSessions.length > 0) {
      body3 += '\n<form method="POST" action="/journey/wizard">\n' +
        _csrf.csrfField(await _csrf.generateCsrfToken(req)) + '\n' +
        '<input type="hidden" name="selection" value="resume-session">\n' +
        '<select name="sessionId">' +
        activeSessions.map(function(s) {
          return '<option value="' + escHtml(s.sessionId) + '">' +
            escHtml(s.session.skillName || '') + ' — ' + escHtml(s.sessionId) + '</option>';
        }).join('') +
        '</select>\n' +
        '<select name="skillName">' +
        activeSessions.map(function(s) {
          return '<option value="' + escHtml(s.session.skillName || '') + '">' + escHtml(s.session.skillName || '') + '</option>';
        }).join('') +
        '</select>\n' +
        '<button type="submit">Resume this session</button>\n' +
        '</form>';
    }
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(await _renderShellWithNav(pool, req.session && req.session.tenantId, { title: 'Resume a session', bodyContent: body3 }));
    return;
  }

  // Step 1: default — three option cards
  // bri-s1.3: flag state must already be resolved on req.session.flags by the time this
  // renders — server-omitted when off/unresolved, never added/removed after the fact.
  var _wizardUiOn = !!(req.session && req.session.flags && req.session.flags['wizard-ui'] === true);
  var _wizardCanvasGate = _wizardUiOn
    ? '<div id="wizard-canvas-gated" data-flag="wizard-ui">Wizard canvas</div>\n'
    : '';
  var body = _wizardCanvasGate + '<h1>What would you like to do?</h1>\n' +
    '<div class="wiz-options">\n' +
    '<div class="wiz-option">\n' +
    '<h2>Start something new</h2>\n' +
    '<form method="POST" action="/journey/wizard">\n' +
    _csrf.csrfField(await _csrf.generateCsrfToken(req)) + '\n' +
    '<button type="submit" name="selection" value="new">Start a new feature</button>\n' +
    '</form>\n' +
    '</div>\n' +
    '<div class="wiz-option">\n' +
    '<h2>Continue an existing feature</h2>\n' +
    '<a href="/journey/wizard?view=existing" class="wiz-btn">Continue an existing feature →</a>\n' +
    '</div>\n' +
    '<div class="wiz-option">\n' +
    '<h2>Resume active session</h2>\n' +
    '<a href="/journey/wizard?view=resume" class="wiz-btn">Resume active session →</a>\n' +
    '</div>\n' +
    '</div>';
  res.writeHead(200, { 'Content-Type': 'text/html' });
  res.end(await _renderShellWithNav(pool, req.session && req.session.tenantId, { title: 'Project selection', bodyContent: body }));
}

async function handlePostWizardSelection(req, res) {
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  var reqBody = (req && req.body) || {};
  var featureSlug = reqBody.featureSlug;
  var selection = reqBody.selection;
  var ideaId = reqBody.ideaId;
  var sessionId = reqBody.sessionId;
  var skillName = reqBody.skillName;

  // 'from-idea': redirect to discovery with idea as query param (AC3)
  // ideaId is URL query param only — never used as file path
  if (selection === 'from-idea') {
    var safeIdeaId = encodeURIComponent(String(ideaId || ''));
    res.writeHead(302, { Location: '/skills/discovery/sessions?idea=' + safeIdeaId });
    res.end();
    return;
  }

  // 'resume-session': validate slug-safe chars then redirect to chat (AC7)
  if (selection === 'resume-session') {
    var slugSafe = /^[a-z0-9-]+$/;
    var safeSkill = slugSafe.test(String(skillName || '')) ? String(skillName) : null;
    var safeSession = slugSafe.test(String(sessionId || '')) ? String(sessionId) : null;
    if (!safeSkill || !safeSession) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid session parameters' }));
      return;
    }
    res.writeHead(302, { Location: '/skills/' + safeSkill + '/sessions/' + safeSession + '/chat' });
    res.end();
    return;
  }

  // 'new' selection or no slug — reset to start, do NOT set activeFeatureSlug
  if (!featureSlug || (selection && (selection === 'new' || selection.startsWith('new')))) {
    req.session.stageIndex = 0;
    res.writeHead(302, { Location: '/journey' });
    res.end();
    return;
  }

  // Validate slug against pipeline-state.json allowlist (security — AC6)
  var features = _readPipelineFeatures(_repoRoot);
  var allowedSlugs = features ? features.map(function(f) { return f.slug; }) : [];
  var archivedFeature = null;
  if (allowedSlugs.indexOf(featureSlug) === -1) {
    // sarm-s2a: a slug that is only in the archive file is also valid (exact match, found by the lookup)
    archivedFeature = features ? _findArchivedFeature(_repoRoot, featureSlug) : null;
    if (!archivedFeature) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid feature slug' }));
      return;
    }
  }

  // Valid slug — set session
  var feature = archivedFeature || features.find(function(f) { return f.slug === featureSlug; });
  req.session.activeFeatureSlug = featureSlug;
  req.session.stageIndex = (feature && STAGE_INDEX[feature.stage] !== undefined) ? STAGE_INDEX[feature.stage] : 0;
  res.writeHead(302, { Location: '/journey' });
  res.end();
}

/**
 * bri-s1.3: session-start entry point — resolves all relevant flags server-side
 * (via bootstrapFlags) before delegating to handleGetWizard's render (pncg-s1:
 * handleGetWizard is now async, since it threads pool through to the shared
 * Products-nav helper — check-wucp4-session-wizard.js and
 * check-pmf3-orientation-wizard.js were updated accordingly, not left
 * synchronous). Kept as a separate export so the flag-resolution step is
 * explicit — this is the function a live route registration should call so
 * the wizard canvas renders in its final gated state on first paint, with no
 * client-side flag fetch preceding it.
 * @param {object} req
 * @param {object} res
 * @param {object} [deps] - forwarded to bootstrapFlags for testability
 * @param {object} pool - forwarded to handleGetWizard for the Products-nav fetch (pncg-s1)
 */
async function handleGetWizardBootstrapped(req, res, deps, pool) {
  await _flagBootstrap.bootstrapFlags(req, deps);
  return handleGetWizard(req, res, pool);
}

module.exports = {
  resolveArtefactFromDiskOrPg, // jspf-s1
  _mockScenarioForStage, // mgss-s1
  _mergeStateFeaturesIntoJourneyList, // ep1-s1
  TERMINAL_STAGES, // ep1-s1
  _renderJourneyHome, // sob-s2 -- exported for direct testing, mirrors sob-s1's _renderConsolidatedFeaturesSection precedent
  setMergeStateFeaturesIntoJourneyList, // sob-s2 AC5 -- injectable seam, mirrors setJourneyStoreModule
  backfillJourneyFromPipelineState, // ep1-s3
  getNextSkill, // ep1-s4
  getValidBackwardTargets, // ep1-s4
  handleGetStageConfirmBack, // ep1-s4
  _logCrossChannelError, // ep1-s5
  _logCrossChannelEvent, // ep1-s6
  _readPipelineFeatures, // rclr-s1 -- exported for direct testing, mirrors _renderJourneyHome precedent
  _slugify, // fsdn-s1 -- exported so products.js can reuse the same slugify logic as handlePostJourney
  handleGetJourney,
  handlePostJourney,
  handleDeleteJourney,
  handleGetJourneyResume,
  handleGetStageReview,
  handleGetReference,
  handlePostReference,
  handlePostReferenceUpload,
  handleGetReferenceModal,
  handleGetReferenceModalStart,
  handlePostReferenceModalSkip,
  handlePostGateConfirm,
  handleGetStories,
  handlePostStories,
  extractStoryIdsFromDefinitionArtefact,
  handleGetJourneyComplete,
  handleGetGateNotice, // gac-s4
  handleGetStageControls,
  handlePostEstimate,
  handlePostSpike,
  handlePatchSpike,
  handleGetTrace,
  handlePostDecisions,
  handlePostJourneyApprove, // ep2-s3
  handlePostJourneyRegress, // ep3-s1
  handlePostSideTripClarify,
  handleDeleteSideTrip,
  // wsm.2 — collaborative journey sharing
  handleGetJourneyById,
  _isSafeBoardBackLink,
  handleGetJourneyState,
  handleGetJourneyViewers,
  // ep2-s1 — pod collaborator presence sidebar
  handleGetJourneyCollaboratorsPresence,
  // ep2-s2 — role-filtered stage visibility
  handleGetJourneyStageVisibility,
  handlePostJourneyHeartbeat,
  handleGetJourneyPresenceStream,
  // ep2-s4 — concurrent-write merge for artefact edits
  handleGetArtefactMergeStream,
  setFeatureEditsPool,
  handlePutJourneyDisplayName,
  checkJourneyIdle,
  setNow,
  // wsm.3 — stage back-navigation and needs-review
  handleGetJourneyStageView,
  handleGetJourneyStageReopen,
  handlePostJourneyStageArtefact,
  handleGetJourneyStage,
  handlePostJourneyRecommit,
  handleGetJourneyStageControls,
  handlePostJourneyStageCommit,
  loadJourneyMeta,
  setDiskSessionWriter,
  // adapter setters
  setRegisterHtmlSession,
  setLinkSessionToJourney,
  setJourneyStoreModule,
  setGetHtmlSession,
  setListHtmlSessions,
  setReadSessionFromRedis,
  setMergeRedisSessionData,
  setRepoRoot,
  setPipelineStateWriter,
  setValidate,
  setWriteTrace,
  setGetTurnsForStage, // dsh-s3
  // wucp.2 — slash command router
  SLASH_CAPABILITY_MAP,
  getAvailableSkills,
  validateSlashSkillName,
  buildSlashCommandPrompt,
  applySlashCommand,
  clearSlashCommand,
  handleSlashCommand,
  // wucp.3 — tool execution loop
  buildSystemPrompt,
  // wucp.4 — session wizard
  STAGE_INDEX,
  handleGetWizard,
  handleGetWizardBootstrapped,
  handlePostWizardSelection
};

// --- bee.2: first-run empty-state experience ---
// --- bee.3: PostHog instrumentation for dashboard ---

var _listJourneys = async function() {
  throw new Error('Adapter not wired: _listJourneys. Call setListJourneys() before use.');
};

function setListJourneys(fn) {
  _listJourneys = fn;
}

/**
 * Build the PostHog CDN initialisation snippet for the dashboard.
 * Returns empty string when key is falsy or empty (AC8 graceful degradation).
 * Includes posthog.identify(login, {tenant_id}) (AC5) and posthog.capture('login_completed') (AC6).
 * SECURITY: inject req.session.login and req.session.tenantId ONLY.
 * NEVER inject req.session.accessToken here (NFR-T1 / T11 canary test).
 * @param {string} key - process.env.POSTHOG_KEY value
 * @param {string} login - req.session.login (GitHub handle)
 * @param {string} tenantId - req.session.tenantId
 * @returns {string} HTML snippet to inject into dashboard HTML
 */
function buildDashboardPostHogScript(key, login, tenantId) {
  if (!key) return '';
  return '<script async src="https://us-assets.i.posthog.com/static/array.js"></script>' +
    '<script>' +
    '!function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){' +
    'function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]);t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}' +
    '(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,' +
    'p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",' +
    '(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);' +
    'var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},' +
    'u.people.toString=function(){return u.toString(1)+" (stub)"},o="capture identify alias people.set people.set_once set_config register register_once unregister opt_out_capturing has_opted_out_capturing opt_in_capturing reset isFeatureEnabled onFeatureFlags getFeatureFlag getFeatureFlagPayload reloadFeatureFlags group resetGroups setPersonProperties get_distinct_id getGroups get_session_id get_session_replay_url startSessionRecording stopSessionRecording".split(" "),' +
    'n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||(window.posthog=[]));' +
    'posthog.init("' + key + '",{api_host:"https://us.i.posthog.com",person_profiles:"always"});' +
    'posthog.identify("' + login + '",{tenant_id:"' + tenantId + '"});' +
    'posthog.capture("login_completed");' +
    '</script>';
}

async function handleJourneys(req, res) {
  var tenantId = (req.session && req.session.tenantId) || (req.session && req.session.login) || '';
  var login = (req.session && req.session.login) || '';
  var journeys;
  try {
    journeys = await _listJourneys(tenantId);
  } catch (err) {
    console.error('[journey-store]', err.message);
    res.writeHead(500, { 'Content-Type': 'text/html' });
    res.end('<html><body><p>Error loading journeys.</p></body></html>');
    return;
  }

  // bee.3: build PostHog snippet (empty string when key unset -- AC8)
  // SECURITY: uses login and tenantId ONLY -- never accessToken (NFR-T1)
  var phScript = buildDashboardPostHogScript(
    process.env.POSTHOG_KEY || '',
    login,
    tenantId
  );

  if (!journeys || journeys.length === 0) {
    var emptyHtml = '<!DOCTYPE html>\n' +
      '<html>\n' +
      '<head><title>Skills Platform</title></head>\n' +
      '<body>\n' +
      '<h1>Welcome to Skills Platform</h1>\n' +
      "<p>You haven't started any skill sessions yet.</p>\n" +
      '<p>A skill session produces a governed artefact -- a traceable, high-quality deliverable built through the structured pipeline.</p>\n' +
      '<a href="/skills">Start a skill session</a>\n' +
      phScript + '\n' +
      '</body>\n' +
      '</html>';
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(emptyHtml);
    return;
  }

  var cards = journeys.map(function(j) {
    return '<div data-journey-id="' + (j.id || '') + '">' + (j.name || j.id || '') + '</div>';
  }).join('\n');
  var listHtml = '<!DOCTYPE html>\n' +
    '<html>\n' +
    '<head><title>Your Skill Sessions</title></head>\n' +
    '<body>\n' +
    '<h1>Your Skill Sessions</h1>\n' +
    cards + '\n' +
    phScript + '\n' +
    '</body>\n' +
    '</html>';
  res.writeHead(200, { 'Content-Type': 'text/html' });
  res.end(listHtml);
}

module.exports = Object.assign(module.exports, { handleJourneys: handleJourneys, setListJourneys: setListJourneys });

