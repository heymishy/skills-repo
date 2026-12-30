'use strict';

var { getTenantLocalDateString } = require('../modules/person-locale'); // fstf-s1
var _posthog = require('../modules/posthog-server');
var _posthogClientSnippet = require('../modules/posthog-client-snippet'); // rpiw-s1
var _productDraft = require('../adapters/product-draft');
var _htmlShell = require('../utils/html-shell');
var JOURNEY_CHILD_TABLES = require('../utils/journey-child-tables').JOURNEY_CHILD_TABLES; // vdp-s2
var _postHogFlags = require('../modules/posthog-flags'); // bri-s1.5 — shared isEnabled() (D37)
var _flagKeys = require('../modules/flag-keys'); // bri-s1.5
var _repoAdapter = require('../adapters/repo-adapter'); // prc-s2.1
var _repoBootstrap = require('../modules/repo-bootstrap'); // prc-s2.2
var _repoPicker = require('../modules/repo-picker'); // mtrr-s2 -- repo-connection picker data-fetch/cache/filter logic
var _productRollup = require('../modules/product-rollup'); // pr-s3
var _pipelineStateFetchAdapter = require('../adapters/pipeline-state-fetch-adapter'); // pr-s3
var _syncFreshness = require('../modules/sync-freshness'); // pr-s3
var _stateLookup = require('../../enforcement/state-archive-lookup'); // sarm-s2a -- archived features count as registered
// lpw-s3 (issue #1140): the board script sends the session's CSRF token with every advance request, because the
// advance endpoint delegates to gate-confirm's csrfGuard. Creates the token if the session has none yet.
async function _boardCsrfToken(req) {
  if (!req || !req.session) return '';
  try { return await _csrf.generateCsrfToken(req); } catch (_) { return (req.session && req.session.csrfToken) || ''; }
}

var _kanbanView = require('../views/kanban-view'); // kbc-s1 -- shared renderer for product/org/tenant boards
var _roadmapScan = require('../modules/roadmap-scan'); // a5 -- read-only artefacts/ scan for discovery-only/ideate-only work
var _repoRootAdapter = require('../adapters/repo-root'); // a5 -- reuses the existing local-disk repo-root pattern (already used by handlePostProductFeature)
var _modulesAdapter = require('../adapters/modules-adapter'); // a1 -- curated per-product Modules taxonomy CRUD
var _csrf = require('../middleware/csrf'); // fix-forward (post-a1) -- module CRUD forms need CSRF like every other mutating form in this app
var _agencyClientGrants = require('../modules/agency-client-grants'); // story-2-relationship-grants-enforcement -- the ONE dedicated grant-check adapter (story Guardrail)
var _journeyAccess = require('../middleware/journey-access'); // story-2-relationship-grants-enforcement -- reuses requireGrantAccess/asHttpResponse/POLICY (ADR-025 guard extension)
var _agencyClientComments = require('../modules/agency-client-comments'); // story-5-client-agency-comments -- append-only comments adapter
var _decisionsReactiveSource = require('../modules/decisions-reactive-source'); // urpv-s3 -- live decisions.md RISK-ACCEPT/SCOPE reactive-work source
var _reactivePodRollup = require('../modules/reactive-pod-rollup'); // urpv-s4 -- reactive-vs-planned rollup by pod
var _artefactFetcher = require('../adapters/artefact-fetcher'); // wugs-s2 — reuses wugs-s1's fetchRepoPath (ADR-012)
var _guardrailPrAdapter = require('../adapters/guardrail-pr-adapter'); // wugs-s6 review fix — GuardrailPrConflictError for the write-adapter try/catch
var { isEffectivelyAdmin } = require('../modules/impersonation'); // wugs-s9 — DoR-specified effective-role check, matching credits-guard.js's exact pattern
var _journeyStoreModule = require('../modules/journey-store'); // wnl-s3 — reused (not requiring routes/journey.js at module scope, which would be circular) to list existing journeys for _hasUnbackfilledCliFeatures
var { setProductDefaultPod, getProductDefaultPod, setFeatureDefaultPod, assignPodsToFeature, getFeaturePodAssignments } = require('../modules/pod-assignment-store'); // ep1-s2, ep1-s3, ep4-s1
var { populateFeatureCollaboratorsFromPod, populateFeatureCollaboratorsFromPods, getFeatureCollaborators, removeFeatureCollaborator } = require('../modules/feature-collaborator-store'); // ep1-s3, ep4-s1
var { listPods } = require('../modules/pod-store'); // ep4-s1 -- reused unchanged (decisions.md point 9), no archived-pod filtering added
var _dashboardView = require('../views/dashboard-view'); // dsa-s2 Task 1 -- reuse the real mock-matching view
var _DASHBOARD_SKILLS_CATALOG = require('./dashboard')._DASHBOARD_SKILLS_CATALOG; // dsa-s2 -- static skill catalog, single-sourced from dashboard.js
var _dashboardDataWiring = require('./dashboard'); // dsa-s2 Task 2 -- reuse Tasks 1-3's already-reviewed pure data-wiring functions (_mapPendingActionsForDashboard, _deriveDashboardJourneyData), not rebuilt
var _actionQueueAdapter = require('../adapters/action-queue'); // dsa-s2 Task 2 (AC5) -- products.js didn't previously import this at all; calling getPendingActions directly (no injectable seam) since dashboard.js's own handleDashboard route is confirmed dead code and this route has no other caller needing one yet

// s1.1 -- injectable bulk session-store reader. Defaults to a lazy require of
// skills.js's real _getHtmlSessionsBulk (mirrors the same lazy-getter shape
// routes/journey.js already uses for this exact dependency -- getGetHtmlSession()
// etc.) so a normal server boot needs no explicit wiring; tests override via
// setGetHtmlSessionsBulk to spy on call count (AC3) without loading the full
// skills.js module chain.
var _getHtmlSessionsBulkFn = null;
function _getHtmlSessionsBulk(sessionIds) {
  var fn = _getHtmlSessionsBulkFn || require('./skills')._getHtmlSessionsBulk;
  return fn(sessionIds);
}
function setGetHtmlSessionsBulk(fn) { _getHtmlSessionsBulkFn = fn; }

// lpw-s3 (issue #1141): the board read a card's readiness from the in-memory session store only, so after any restart or
// deploy every card showed "not ready" until its chat was opened. A stage that has completed is recorded in the journey
// itself (journey-store completeStage, written when the session finishes and its artefact is saved), and that record
// carries the id of the session that completed it. This returns the record for the journey's ACTIVE session, or null.
// It is only a fallback for a session that is no longer in memory: a live session always wins, so a stage being revised
// (a new session that is not done) is not shown as ready.
function _completedStageEntryFor(journeyId, activeSessionId) {
  if (!journeyId || !activeSessionId) return null;
  var j = require('../modules/journey-store').getJourney(journeyId);
  if (!j || !Array.isArray(j.completedStages)) return null;
  for (var i = j.completedStages.length - 1; i >= 0; i--) {
    if (j.completedStages[i] && j.completedStages[i].sessionId === activeSessionId) return j.completedStages[i];
  }
  return null;
}

// lpw-s3 (issue #1141): rebuild, in memory, the done session that gate-confirm needs to advance a stage that completed
// before a restart. The artefact is read the way the journey pages read it (disk first, then the saved Postgres copy,
// since the disk does not survive a deploy). _stageDone is true because that stage's artefact was already saved and
// committed when it completed, so gate-confirm does not commit it again.
async function _restoreCompletedSession(req, journey, journeyId, activeSessionId, entry) {
  var content = '';
  try {
    content = await require('./journey').resolveArtefactFromDiskOrPg(_repoRootAdapter.getRepoRoot(req), entry.artefactPath, journeyId, entry.skillName) || '';
  } catch (_e) { content = ''; }
  var restored = {
    skillName: entry.skillName, sessionPath: null, systemPrompt: 'restored for the board', turns: [],
    artefactContent: content, artefactPath: entry.artefactPath || null,
    done: true, _stageDone: true, journeyId: journeyId, featureSlug: journey.featureSlug
  };
  require('./skills')._setHtmlSession(activeSessionId, restored);
  return restored;
}

// s2.2 -- injectable bulk artefact-count reader, mirroring s1.1's
// _getHtmlSessionsBulk seam immediately above. Defaults to a lazy require of
// journey-store-pg.js's real getArtefactCountsForJourneys -- ONE batched
// GROUP BY query for the whole board render, never one call per card. This is
// the outcome of this story's own Architecture Constraints investigation
// (documented in decisions.md): a batched query extending the existing
// journeys query is feasible without unbounded per-card cost, so AC4 is
// implemented via this path rather than N parallel getArtefactsForJourney()
// calls. Tests override via setGetArtefactCountsBulk to spy on call count
// without needing a real DATABASE_URL/pg pool wired.
var _getArtefactCountsBulkFn = null;
async function _getArtefactCountsBulk(journeyIds) {
  var fn = _getArtefactCountsBulkFn || require('../adapters/journey-store-pg').getArtefactCountsForJourneys;
  return fn(journeyIds);
}
function setGetArtefactCountsBulk(fn) { _getArtefactCountsBulkFn = fn; }

// sob-s1 -- injectable bulk session-origin reader, mirroring s2.2's
// _getArtefactCountsBulk seam exactly. Defaults to a lazy require of
// journey-store-pg.js's real getSessionOriginForJourneys -- ONE batched
// query for the whole page render, never one call per row. This is the
// "real-by-default, test-injectable" shape (NOT a D37 stub-throws
// adapter) -- see sob-s1-dor.md's H-ADAPTER reasoning for why.
var _getSessionOriginBulkFn = null;
async function _getSessionOriginBulk(journeyIds) {
  var fn = _getSessionOriginBulkFn || require('../adapters/journey-store-pg').getSessionOriginForJourneys;
  return fn(journeyIds);
}
function setGetSessionOriginBulk(fn) { _getSessionOriginBulkFn = fn; }

/**
 * s2.2 (AC4, AC5) -- enrich already-built STAGE_COLUMNS-shaped columns with
 * each card's artefact count, via exactly ONE bulk read for the whole board
 * render (never per-card). Mutates and returns `columns` so callers can
 * `await` it as a post-processing step after the existing synchronous
 * column-builders (buildProductKanbanColumns/buildOrgKanbanColumns), which
 * stay unchanged and still return plain arrays synchronously for their
 * existing callers/tests.
 *
 * AC5: if the bulk read throws (adapter not wired, DB error, etc.) the whole
 * board render must NOT fail -- title truncation (AC1-AC3) still ships. On
 * failure, cards are simply left without an artefactCount, so
 * kanban-view.js's _renderKanbanColumns renders no badge at all (identical
 * to how a caller that never supplies artefactCount behaves today).
 * @param {Array} columns
 * @returns {Promise<Array>}
 */
async function _enrichColumnsWithArtefactCounts(columns) {
  var journeyIds = [];
  (columns || []).forEach(function(col) {
    (col.cards || []).forEach(function(c) { journeyIds.push(c.id); });
  });
  if (journeyIds.length === 0) return columns;

  var counts;
  try {
    counts = await _getArtefactCountsBulk(journeyIds);
  } catch (e) {
    return columns; // AC5 -- degrade gracefully, never break the board render
  }

  (columns || []).forEach(function(col) {
    (col.cards || []).forEach(function(c) {
      c.artefactCount = (counts && Object.prototype.hasOwnProperty.call(counts, c.id)) ? counts[c.id] : 0;
    });
  });
  return columns;
}

/**
 * sob-s3 (AC1-AC4) -- enrich already-built STAGE_COLUMNS-shaped columns with
 * each card's session-origin tri-state, via exactly ONE bulk read for the
 * whole board render (mirrors _enrichColumnsWithArtefactCounts exactly,
 * reusing sob-s1's _getSessionOriginBulk seam -- never a second,
 * independently-implemented bulk function, per AC3).
 *
 * AC4: if the bulk read throws, the board render must NOT fail -- cards are
 * simply left without a sessionOrigin, so kanban-view.js's card renderer
 * shows no badge at all (identical degrade-gracefully contract to
 * _enrichColumnsWithArtefactCounts's own AC5).
 * @param {Array} columns
 * @returns {Promise<Array>}
 */
async function _enrichColumnsWithSessionOrigin(columns) {
  var journeyIds = [];
  (columns || []).forEach(function(col) {
    (col.cards || []).forEach(function(c) { journeyIds.push(c.id); });
  });
  if (journeyIds.length === 0) return columns;

  var stagesById;
  try {
    stagesById = await _getSessionOriginBulk(journeyIds);
  } catch (e) {
    return columns; // AC4 -- degrade gracefully, never break the board render
  }

  var _deriveFn = require('./features.js').deriveSessionOrigin;
  (columns || []).forEach(function(col) {
    (col.cards || []).forEach(function(c) {
      // Every org-kanban card is journey-backed by construction (this
      // story's own Architecture Constraints, confirmed by reading
      // handleGetOrgKanban's query directly: no taxonomy merge) -- so
      // hasJourney is always true here, unlike journey.js's sob-s2 case
      // which had to handle synthesized (non-journey) entries too.
      var origin = _deriveFn({ hasJourney: true, completedStages: (stagesById && stagesById[c.id]) || [] });
      if (origin) c.sessionOrigin = origin;
    });
  });
  return columns;
}

function _escapeHtml(str) {
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ihsi-s1: an argument for a double-quoted on*="" handler. The browser HTML-decodes
// the attribute before reading it as script, so HTML escaping alone is not enough.
function _jsArg(value) {
  return _escapeHtml(JSON.stringify(String(value)));
}

// JSONB columns (health_counts, test_coverage, ac_coverage, taxonomy, dod_status_counts)
// come back from `pg` already parsed into objects -- only parse if we actually got a string.
function _parseJsonbField(value, fallback) {
  if (value == null) { return fallback; }
  return (typeof value === 'string') ? JSON.parse(value) : value;
}

// pdt-s1 (AC1): the per-epic/per-story coverage breakdown that used to render
// here (_renderGroupedCoverageBreakdown) duplicated the same story-ID/
// percentage pairs already shown, interactively, in the By Module/By Phase/
// All tabs below -- removed so each group renders exactly once. Only the
// summary "Test coverage: X%" line remains (see coverageHtml below).

function _renderProductDashboard(products, login, navProducts, activeProductId, noProductJourneyCount, isAdmin, hasNoProductWork, impersonation, csrfToken, mockData) {
  mockData = mockData || { pendingActionsCount: 0, actions: [], inProgressCount: 0, recent: [] };
  var body;
  var containerMaxWidth = products.length === 0 ? '720px' : '1040px';
  if (products.length === 0) {
    // dsa-s2 AC8: the zero-products onboarding branch is UNCHANGED from its
    // existing real behavior -- do not touch this block's own content/copy.
    body = '<div style="padding:48px 0;text-align:center;color:var(--muted)">' +
        '<p style="font-size:18px;margin:0 0 12px">No products yet</p>' +
        '<p id="sw-products-empty-hint" style="font-size:14px;margin:0 0 20px;color:var(--muted)">A product organizes your epics, features, and journeys — you can connect a GitHub repo to it anytime.</p>' +
        '<a href="/products/new" style="display:inline-block;padding:10px 20px;background:var(--accent);color:#fff;border-radius:6px;text-decoration:none;font-weight:500">Create your first product →</a>' +
      '</div>';
  } else {
    // dsa-s2 Task 1 (AC3, AC6): replace the old product-card grid with the
    // real DESIGN.md-mock-matching dashboard content -- product navigation
    // is already fully served by renderShell's own sidebar, so this main
    // content area no longer needs to duplicate it as a card grid.
    var now = new Date();
    var dateLabel = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    body = _dashboardView.renderDashboard({
      greetingName: login || 'there',
      dateLabel: dateLabel,
      pendingActionsCount: mockData.pendingActionsCount,
      inProgressCount: mockData.inProgressCount,
      skills: _DASHBOARD_SKILLS_CATALOG,
      actions: mockData.actions,
      recent: mockData.recent,
      csrfToken: csrfToken
    });
  }
  // wnl-s3: presence-only entry point (no numeric count -- decisions.md,
  // 2026-09-10) for no-product work, shown whenever the caller determined
  // any exists (real Postgres no-product journeys OR unbackfilled CLI-only
  // pipeline-state.json features -- see _hasUnbackfilledCliFeatures).
  // Links to the existing /journey no-product list -- no new view (AC3).
  var noProductEntryHtml = hasNoProductWork
    ? '<a href="/journey" style="display:block;padding:20px;background:var(--surface);border:1px solid var(--line);border-radius:8px;text-decoration:none;color:var(--ink);margin-top:24px">' +
        '<span style="font-size:16px;font-weight:600">No product work →</span>' +
      '</a>'
    : '';
  body = '<div style="max-width:' + containerMaxWidth + '">' +
    body + noProductEntryHtml +
    '<div style="margin-top:32px;padding-top:24px;border-top:1px solid var(--line)">' +
      '<a href="/org/kanban" style="font-size:14px;color:var(--muted);text-decoration:none">View org kanban →</a>' +
    '</div>' +
  '</div>';
  return _htmlShell.renderShell({
    title: 'Dashboard',
    bodyContent: body,
    user: { login: login },
    active: 'dashboard',
    products: navProducts,
    activeProductId: activeProductId,
    noProductJourneyCount: noProductJourneyCount,
    isAdmin: isAdmin,
    impersonation: impersonation
  });
}

function _renderProductNew(login, error, isAdmin, csrfToken, navProducts, noProductJourneyCount) {
  var errorHtml = error ? '<div style="padding:12px;background:#fee;border:1px solid #fcc;border-radius:6px;color:#c33;margin-bottom:16px;font-size:14px">' + _escapeHtml(error) + '</div>' : '';
  var body = '<div style="max-width:560px">' +
    '<h1 style="margin:0 0 24px;font-size:24px">Create a product</h1>' +
    errorHtml +
    '<form id="psh-product-form" style="display:flex;flex-direction:column;gap:16px">' +
      '<label style="display:flex;flex-direction:column;gap:6px;font-size:14px">Product name <span style="color:var(--muted)">(required)</span>' +
        '<input id="psh-name" name="name" type="text" required autocomplete="off" style="padding:8px 10px;border:1px solid var(--line);border-radius:6px;font-size:15px;background:var(--surface);color:var(--ink)">' +
      '</label>' +
      '<label style="display:flex;flex-direction:column;gap:6px;font-size:14px">Short description <span style="color:var(--muted)">(optional — helps the AI generate better context files)</span>' +
        '<textarea id="psh-description" name="description" rows="3" style="padding:8px 10px;border:1px solid var(--line);border-radius:6px;font-size:14px;background:var(--surface);color:var(--ink);resize:vertical"></textarea>' +
      '</label>' +
      '<button id="psh-draft-btn" type="button" onclick="pshGenerateDraft()" style="align-self:flex-start;padding:10px 20px;background:var(--accent);color:#fff;border:none;border-radius:6px;font-size:14px;font-weight:500;cursor:pointer">Generate context files →</button>' +
    '</form>' +
    '<div id="psh-drafts" style="display:none;margin-top:32px">' +
      '<h2 style="font-size:18px;margin:0 0 16px">Review and edit your context files</h2>' +
      '<form id="psh-confirm-form" method="POST" action="/products/confirm" style="display:flex;flex-direction:column;gap:20px">' +
        _csrf.csrfField(csrfToken) +
        '<input type="hidden" id="psh-confirm-name" name="name">' +
        '<input type="hidden" id="psh-confirm-description" name="description">' +
        ['mission','roadmap','techStack','constraints','architectureGuardrails'].map(function(field) {
          var label = { mission:'Mission', roadmap:'Roadmap', techStack:'Tech stack', constraints:'Constraints', architectureGuardrails:'Architecture guardrails' }[field];
          return '<label style="display:flex;flex-direction:column;gap:6px;font-size:14px">' + label +
            '<textarea id="psh-draft-' + field + '" name="' + field + '" rows="5" style="padding:8px 10px;border:1px solid var(--line);border-radius:6px;font-size:13px;font-family:monospace;background:var(--surface);color:var(--ink);resize:vertical"></textarea>' +
          '</label>';
        }).join('') +
        '<div style="display:flex;gap:12px">' +
          '<button type="submit" style="padding:10px 24px;background:var(--accent);color:#fff;border:none;border-radius:6px;font-size:14px;font-weight:500;cursor:pointer">Confirm and create product</button>' +
          '<button type="button" onclick="document.getElementById(\'psh-drafts\').style.display=\'none\'" style="padding:10px 16px;background:none;border:1px solid var(--line);border-radius:6px;font-size:14px;cursor:pointer;color:var(--muted)">Edit name</button>' +
        '</div>' +
      '</form>' +
    '</div>' +
    '<script>' +
    'async function pshGenerateDraft(){' +
      'var btn=document.getElementById(\'psh-draft-btn\');' +
      'var name=document.getElementById(\'psh-name\').value.trim();' +
      'var desc=document.getElementById(\'psh-description\').value.trim();' +
      'if(!name){swToast(\'Product name is required\',\'error\');document.getElementById(\'psh-name\').focus();return;}' +
      'btn.disabled=true;btn.textContent=\'Generating…\';' +
      'try{' +
        'var r=await fetch(\'/products/new\',{method:\'POST\',headers:{\'Content-Type\':\'application/json\'},body:JSON.stringify({name:name,description:desc})});' +
        'var j=await r.json();' +
        'var d=j.draft||{};' +
        'document.getElementById(\'psh-confirm-name\').value=name;' +
        'document.getElementById(\'psh-confirm-description\').value=desc;' +
        'document.getElementById(\'psh-draft-mission\').value=d.mission||\'Mission: \'+name;' +
        'document.getElementById(\'psh-draft-roadmap\').value=d.roadmap||\'\';' +
        'document.getElementById(\'psh-draft-techStack\').value=d.techStack||\'\';' +
        'document.getElementById(\'psh-draft-constraints\').value=d.constraints||\'\';' +
        'document.getElementById(\'psh-draft-architectureGuardrails\').value=d.architectureGuardrails||\'\';' +
        'document.getElementById(\'psh-drafts\').style.display=\'block\';' +
        'document.getElementById(\'psh-drafts\').scrollIntoView({behavior:\'smooth\'});' +
      '}catch(e){swToast(\'Failed to generate draft. Please try again.\',\'error\');}' +
      'finally{btn.disabled=false;btn.textContent=\'Generate context files →\';}' +
    '}' +
    '<\/script>' +
  '</div>';
  return _htmlShell.renderShell({ title: 'New product', bodyContent: body, user: { login: login }, active: 'dashboard', crumbs: ['Products', 'New'], isAdmin: isAdmin, products: navProducts, noProductJourneyCount: noProductJourneyCount });
}

// a4 -- renders one epic (journey) row with two visually distinct
// indicators: a health pill and a separate test-coverage label. Never
// combined into one value/color (AC2). Accessibility: every colour-coded
// health value carries its own text label (HEALTH_LABELS), never colour
// alone.
function _renderEpicRow(f) {
  var color = f.health === 'red' ? '#ef4444' : f.health === 'amber' ? '#f59e0b' : f.health === 'unknown' ? 'var(--muted)' : '#22c55e';
  // pdt-s3 (AC1): drop the "?" glyph -- it read with the same visual weight
  // as the real ✓/⚠/✕ signal glyphs even though the color was already muted.
  var label = f.health === 'red' ? '✕ Blocked' : f.health === 'amber' ? '⚠ Warning' : f.health === 'unknown' ? 'Unknown' : '✓ Healthy';
  return '<li style="padding:14px 0;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;align-items:center">' +
    '<div>' +
      '<div style="font-size:14px;font-weight:500">' + _escapeHtml(f.displayName || f.featureSlug || f.journey_id) + '</div>' +
      '<div style="font-size:12px;color:var(--muted);margin-top:2px">' + _escapeHtml(f.stage || '') + '</div>' +
    '</div>' +
    '<div style="display:flex;align-items:center;gap:12px">' +
      '<span data-a4-health style="font-size:12px;color:' + color + '">' + label + '</span>' +
      '<span data-a4-coverage style="font-size:12px;color:var(--muted)">' + _escapeHtml(f.coverageLabel || 'No test data yet') + '</span>' +
    '</div>' +
  '</li>';
}

// a4 -- one collapsible module section (or the "Unassigned" bucket). Uses a
// real CSS grid-template-rows 0fr<->1fr transition (AC5) toggled by a class,
// not an instant show/hide -- see the .a4-module-body rules emitted once
// alongside the sections below.
//
// pvc-s1: accepts an optional renderRowFn (defaults to _renderEpicRow) so the
// consolidated features section (which renders merged taxonomy+journeys
// items, not raw journeys) can reuse this exact markup/collapse mechanism
// rather than duplicating it.
function _renderModuleSection(name, id, groupFeatures, renderRowFn) {
  renderRowFn = renderRowFn || _renderEpicRow;
  var sectionId = 'a4-mod-' + _escapeHtml(String(id));
  // pdt-s1 (AC2): a rolled-up health signal for the collapsed group header,
  // reusing the same red > amber > green precedence as the page-level
  // "Overall:" line (_productRollup.computeOverallHealthSignal) rather than
  // inventing new rollup logic -- so a collapsed group still communicates
  // whether anything inside it needs attention.
  var groupHealthCounts = { green: 0, amber: 0, red: 0, unknown: 0 };
  groupFeatures.forEach(function(f) {
    var h = f.health === 'red' ? 'red' : f.health === 'amber' ? 'amber' : f.health === 'unknown' ? 'unknown' : 'green';
    groupHealthCounts[h]++;
  });
  var groupSignal = _productRollup.computeOverallHealthSignal(groupHealthCounts);
  var groupSignalColor = groupSignal === 'red' ? '#ef4444' : groupSignal === 'amber' ? '#f59e0b' : '#22c55e';
  var groupSignalLabel = groupSignal === 'red' ? '✕ Blocked' : groupSignal === 'amber' ? '⚠ Warning' : '✓ Healthy';
  return '<div class="a4-module-section" style="margin-bottom:10px;border:1px solid var(--line);border-radius:8px">' +
    // pdt-s1 (AC2): starts collapsed (aria-expanded=false, --collapsed body
    // class) -- a4ToggleModule's existing click handler (below) already
    // toggles both correctly; only the DEFAULT starting state changes here.
    '<button type="button" class="a4-module-header" aria-expanded="false" aria-controls="' + sectionId + '" ' +
      'onclick="a4ToggleModule(this)" ' +
      'style="width:100%;text-align:left;padding:12px 16px;background:none;border:none;cursor:pointer;font-size:14px;font-weight:600;color:var(--ink);display:flex;justify-content:space-between;align-items:center">' +
      '<span>' + _escapeHtml(name) + ' <span class="a4-module-count" style="color:var(--muted);font-weight:400">(' + groupFeatures.length + ')</span> ' +
        '<span class="a4-module-signal" data-group-signal="' + groupSignal + '" style="font-size:12px;font-weight:500;color:' + groupSignalColor + '">' + groupSignalLabel + '</span>' +
      '</span>' +
      '<span aria-hidden="true">▾</span>' +
    '</button>' +
    '<div id="' + sectionId + '" class="a4-module-body a4-module-body--collapsed">' +
      '<div class="a4-module-body-inner">' +
        '<ul style="list-style:none;padding:0 16px 12px;margin:0">' +
          // bmau-s1: call with exactly 1 argument, not the raw renderRowFn
          // reference -- Array.map() invokes its callback as
          // (item, index, array); passing renderRowFn directly would leak
          // the array index into _renderPvcItemRow's now-2-argument
          // signature as includeCheckbox, incorrectly truthy for every
          // item at index >= 1.
          groupFeatures.map(function(item) { return renderRowFn(item); }).join('') +
        '</ul>' +
      '</div>' +
    '</div>' +
  '</div>';
}

// pvc-s1 -- renders one row for a merged (taxonomy + journeys) item, in the
// same visual shape as a4's _renderEpicRow (health pill + coverage label,
// AC2's dual-indicator convention preserved), plus data-health/data-search
// attributes the client-side filter script reads (AC7, AC8).
// frsr-s1 (AC1) -- the card itself is now a real, keyboard-activatable
// <a href="/features/:slug"> (not a plain, non-interactive <div>), taking
// the operator to that feature's artefact-index page (stage-by-stage
// artefacts, each linked through to its real persisted conversation --
// see features.js's renderArtefactIndexHtml). The discoveryArtefact
// suffix link stays a separate, sibling <a> (nested anchors are invalid
// HTML), pointing at its own more specific raw-markdown viewer.
function _renderPvcItemRow(item, includeCheckbox, preferFeatureName, sessionOriginByJourneyId, productId) {
  sessionOriginByJourneyId = sessionOriginByJourneyId || {};
  var color = item.health === 'red' ? '#ef4444' : item.health === 'amber' ? '#f59e0b' : item.health === 'unknown' ? 'var(--muted)' : '#22c55e';
  // pdt-s3 (AC1): drop the "?" glyph -- see _renderEpicRow's identical comment.
  var label = item.health === 'red' ? '✕ Blocked' : item.health === 'amber' ? '⚠ Warning' : item.health === 'unknown' ? 'Unknown' : '✓ Healthy';
  var healthAttr = item.health === 'red' ? 'red' : item.health === 'amber' ? 'amber' : item.health === 'unknown' ? 'unknown' : 'green';
  // pflx-s2: whether this item counts as "active" for the default filter --
  // everything not yet at definition-of-done.
  var activeAttr = item.stage !== 'definition-of-done';
  var searchText = ((item.name || '') + ' ' + item.slug).toLowerCase();
  var displayName = item.name || item.slug;
  // pefl-s1: preferFeatureName is only ever passed truthy by the By Phase
  // tab's own row renderer -- that tab's group header already shows the
  // epic name, so falling back to item.epicName there would just repeat it
  // on every child row. Every other call site (By Module, All, and every
  // pre-existing test) omits this parameter, preserving today's exact
  // epicName-fallback behaviour unchanged.
  var subLabel = item.stage || (preferFeatureName ? item.featureName : item.epicName) || '';
  var discoveryLink = item.discoveryArtefact
    ? ' — <a href="/artefact/' + _escapeHtml(item.slug) + '/discovery" tabindex="0">' + _escapeHtml(item.discoveryArtefact) + '</a>'
    : '';
  // fdn-s1 (AC4): rename affordance, a sibling <a>/<button> after the row's
  // own link (nested interactive elements are invalid HTML -- same reason
  // discoveryLink above is a sibling, not nested). Only offered when a
  // journeyId is resolvable -- the rename route mutates a journey, so a
  // pure-taxonomy item with no journey has nothing to rename yet.
  var renameLink = item.journeyId
    ? ' <button type="button" class="pvc-rename-btn" onclick="pshRenameFeature(' + _jsArg(item.journeyId) + ',' + _jsArg(displayName) + ')" ' +
        'aria-label="Rename ' + _escapeHtml(displayName) + '" ' +
        'style="background:none;border:none;color:var(--muted);cursor:pointer;font-size:12px;padding:0 4px">✎ Rename</button>'
    : '';
  // ep4-s1 (AC1): "Assign pods" trigger, a sibling button after renameLink --
  // same reason renameLink is a sibling of the row's own <a>, not nested.
  var podsLink = item.journeyId
    ? ' <button type="button" class="pvc-pods-btn" onclick="ep4s1OpenPodsModal(' + _jsArg(productId || '') + ',' + _jsArg(item.journeyId) + ',' + _jsArg(displayName) + ')" ' +
        'aria-label="Assign pods to ' + _escapeHtml(displayName) + '" ' +
        'style="background:none;border:none;color:var(--muted);cursor:pointer;font-size:12px;padding:0 4px">⚙ Pods</button>'
    : '';
  // prlf-s1: use the already-resolved featureSlug when present (epic-nested
  // items, fal-s1/pefl-s1) instead of the raw story slug -- two different
  // features can each have a story with the same slug (confirmed real
  // collision: p3.3 exists under both skills-platform-phase3 and
  // wuce-multi-tenancy), so linking via the ambiguous story slug risks
  // landing on the wrong feature. Top-level items have no featureSlug field
  // at all; their own slug already IS the real feature slug.
  var linkSlug = item.featureSlug || item.slug;

  // sob-s1: derive this row's session-origin state. hasJourney is true
  // only when the item actually carries a journeyId (taxonomy-only items
  // from mergeFeatureSources do not -- AC4). Required inline (not hoisted
  // to a top-of-file require) because features.js itself requires this
  // file (routes/products.js) for renderShellWithNav -- a top-level
  // require('./features.js') here would create a require cycle. Node
  // resolves this safely at call time since both modules are already
  // fully loaded by then.
  var _sobDeriveFn = require('./features.js').deriveSessionOrigin;
  var _sobOrigin = _sobDeriveFn({
    hasJourney: !!item.journeyId,
    completedStages: item.journeyId ? (sessionOriginByJourneyId[item.journeyId] || []) : []
  });
  var _sobMeta = require('./features.js').sessionOriginBadgeMeta(_sobOrigin);
  var sessionOriginHtml = _sobMeta
    ? ' <span data-sob-session-origin="' + _sobOrigin + '" class="sw-pill sw-pill--nodot sw-pill--neutral" title="' + _escapeHtml(_sobMeta.label) + '" aria-label="' + _escapeHtml(_sobMeta.label) + '">' + _sobMeta.glyph + '</span>'
    : '';

  // urpv-s2 (AC3, AC4, MC-A11Y-02): a visible text label distinguishing
  // reactive (short-track) from planned (standard-or-other-track) work.
  // A genuinely absent track (a pure journey-only item with no corresponding
  // pipeline-state.json feature yet -- Out of Scope) stays untagged rather
  // than defaulted either way. Colour uses a DESIGN.md token (var(--...))
  // only, never a hardcoded hex value -- the text label itself (not colour)
  // is what satisfies MC-A11Y-02.
  var trackTagHtml = item.track === 'short'
    ? ' <span data-urpv-track="reactive" style="font-size:12px;color:var(--warn)">Reactive</span>'
    : item.track
      ? ' <span data-urpv-track="planned" style="font-size:12px;color:var(--muted)">Planned</span>'
      : '';

  var innerHtml =
    '<a class="pvc-item-link" href="/features/' + _escapeHtml(linkSlug) + '" ' +
      'aria-label="' + _escapeHtml(displayName) + ' — view artefacts and conversation history" ' +
      'style="display:flex;justify-content:space-between;align-items:center;text-decoration:none;color:inherit">' +
      '<div>' +
        '<div style="font-size:14px;font-weight:500">' + _escapeHtml(displayName) + '</div>' +
        (subLabel ? '<div style="font-size:12px;color:var(--muted);margin-top:2px">' + _escapeHtml(subLabel) + '</div>' : '') +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:12px">' +
        '<span data-a4-health style="font-size:12px;color:' + color + '">' + label + '</span>' +
        trackTagHtml +
        '<span data-a4-coverage style="font-size:12px;color:var(--muted)">' + _escapeHtml(item.coverageLabel || 'No test data yet') + '</span>' +
        sessionOriginHtml +
      '</div>' +
    '</a>' +
    (discoveryLink || renameLink || podsLink ? '<div style="font-size:12px;margin-top:2px">' + discoveryLink + renameLink + podsLink + '</div>' : '');

  // bmau-s1: when includeCheckbox is truthy (the By Module tab's own row
  // renderer only -- see _renderConsolidatedFeaturesSection), add a
  // bulk-select checkbox as a sibling BEFORE the <a> (checkboxes cannot
  // nest inside an <a>, same reason discoveryLink/renameLink above are
  // already siblings, not nested) plus a data-slug attribute on the <li>
  // itself so the selection bar's client JS can locate/move this exact row
  // after a successful assign. Every other caller (zero-modules fallback,
  // By Phase tab, All tab) omits the 2nd argument entirely, producing
  // byte-identical output to before this story.
  if (includeCheckbox) {
    return '<li class="pvc-item" data-health="' + healthAttr + '" data-active="' + activeAttr + '" data-search="' + _escapeHtml(searchText) + '" data-slug="' + _escapeHtml(item.slug) + '" ' +
      'style="padding:14px 0;border-bottom:1px solid var(--line);display:flex;align-items:flex-start;gap:10px">' +
      '<input type="checkbox" class="bmau-item-checkbox" data-slug="' + _escapeHtml(item.slug) + '" onchange="bmauUpdateSelection()" ' +
        'aria-label="Select ' + _escapeHtml(displayName) + ' for bulk module assignment" style="margin-top:16px;flex-shrink:0">' +
      '<div style="flex:1;min-width:0">' + innerHtml + '</div>' +
    '</li>';
  }

  return '<li class="pvc-item" data-health="' + healthAttr + '" data-active="' + activeAttr + '" data-search="' + _escapeHtml(searchText) + '" ' +
    'style="padding:14px 0;border-bottom:1px solid var(--line)">' +
    innerHtml +
  '</li>';
}

// itar-s3 -- incident records (workspace/incidents.json) on the product page.
// workspace/incidents.json is a mixed-type store: it also holds
// 'deferred-item' records (rendered by another story, not here). Only
// 'incident' records render; a record with no `type` predates the
// generalization and counts as an incident. Never throws -- bad/empty/null
// input yields [] so the page always renders normally (AC3).
function _parseIncidentRecords(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') { return []; }
  var parsed;
  try { parsed = JSON.parse(raw); } catch (_) { return []; }
  if (!Array.isArray(parsed)) { return []; }
  return parsed
    .filter(function(r) { return r && typeof r === 'object' && (r.type || 'incident') === 'incident'; })
    .sort(function(a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
}

// itar-s3 (AC1, AC2, MC-A11Y-02, MC-SEC-01): one distinct item per record.
// Status is a visible text label, never colour alone. The triage summary
// renders inline in the same block (no link / click-through). Every record
// string is untrusted and passes through _escapeHtml. Only DESIGN.md tokens.
function _renderIncidentItem(record) {
  var tags = Array.isArray(record.tags) ? record.tags : [];
  var triageHtml = record.triageSummary
    ? '<div data-incident-triage style="margin-top:8px;padding:8px 10px;background:var(--surface);border:1px solid var(--line);border-radius:6px;font-size:13px;color:var(--ink)">' +
        '<div style="font-size:12px;color:var(--muted);margin-bottom:4px">Triage summary</div>' +
        _escapeHtml(record.triageSummary) +
      '</div>'
    : '';
  return '<li data-incident-item style="padding:14px 0;border-bottom:1px solid var(--line)">' +
    '<div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap">' +
      '<span data-incident-status style="font-size:12.5px;font-weight:600;color:var(--warn)">Status: ' + _escapeHtml(record.status || 'unknown') + '</span>' +
      '<span style="font-size:14px;color:var(--ink)">' + _escapeHtml(record.trigger || '') + '</span>' +
    '</div>' +
    (record.summary ? '<div style="margin-top:4px;font-size:13px;color:var(--muted)">' + _escapeHtml(record.summary) + '</div>' : '') +
    '<div style="margin-top:4px;font-size:12px;color:var(--muted)">ID: ' + _escapeHtml(record.id || '') +
      (tags.length > 0 ? ' &middot; Tags: ' + tags.map(function(t) { return _escapeHtml(t); }).join(', ') : '') +
    '</div>' +
    triageHtml +
  '</li>';
}

function _renderIncidentsSection(incidents) {
  if (!Array.isArray(incidents) || incidents.length === 0) { return ''; }
  return '<section data-incidents-section aria-label="Incidents" style="margin-bottom:24px">' +
    '<h2 style="margin:0 0 8px;font-size:16px;color:var(--ink)">Incidents (' + incidents.length + ')</h2>' +
    '<ul style="list-style:none;padding:0;margin:0">' + incidents.map(_renderIncidentItem).join('') + '</ul>' +
  '</section>';
}

// itar-s3: fetch workspace/incidents.json via the existing, already-wired
// fetchRepoPath adapter. Silent fallback on every failure mode (not found,
// network/API error, empty, null, invalid JSON) -- always resolves an array.
// The 3s timeout bounds the added page latency (NFR: unmeasured baseline).
// ddft-s5: the single bounded fetch of the shared store, returning the raw
// text (or null). Both the incidents section and the deferred-items section
// are derived from this ONE request -- no second fetch of incidents.json.
async function _fetchIncidentStoreRaw(owner, repo, token) {
  if (!owner || !repo || !token) { return null; }
  var timer;
  try {
    // The fetchRepoPath wrapper takes 4 args only (its own 10s timeout is not
    // overridable through it), so the 3s bound is applied here via a race.
    var timeout = new Promise(function(resolve) { timer = setTimeout(function() { resolve(null); }, 3000); });
    return await Promise.race([_artefactFetcher.fetchRepoPath(owner, repo, 'workspace/incidents.json', token), timeout]);
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function _fetchIncidentRecords(owner, repo, token) {
  return _parseIncidentRecords(await _fetchIncidentStoreRaw(owner, repo, token));
}

// ddft-s5 -- deferred-item records (type 'deferred-item') from the same
// mixed-type store. Strictly the complement of _parseIncidentRecords: an
// untyped record is an incident (default type, mirroring incident-store's
// withDefaultType -- inlined because scripts/ is not in the production image),
// so it never renders here. Never throws; bad input yields [].
function _parseDeferredItemRecords(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') { return []; }
  var parsed;
  try { parsed = JSON.parse(raw); } catch (_) { return []; }
  if (!Array.isArray(parsed)) { return []; }
  return parsed
    .filter(function(r) { return r && typeof r === 'object' && r.type === 'deferred-item'; })
    .sort(function(a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
}

// ddft-s5 (AC1, MC-A11Y-02): the record type is always a literal text label.
function _recordTypeLabel(type) {
  return type === 'deferred-item' ? 'Deferred' : 'Incident';
}

// ddft-s5 (AC1, AC2, MC-A11Y-02, MC-SEC-01): one item per deferred record.
// Type ("Deferred") and status are visible text, never colour alone; the
// revisitCondition renders inline (no link/click-through). Every record string
// is untrusted and passes through _escapeHtml. Only DESIGN.md tokens.
function _renderDeferredItem(record) {
  var tags = Array.isArray(record.tags) ? record.tags : [];
  var linked = [record.linkedFeature, record.linkedStory].filter(Boolean).map(function(v) { return _escapeHtml(v); }).join(' / ');
  var revisitHtml = record.revisitCondition
    ? '<div data-deferred-revisit style="margin-top:8px;padding:8px 10px;background:var(--surface);border:1px solid var(--line);border-radius:6px;font-size:13px;color:var(--ink)">' +
        '<div style="font-size:12px;color:var(--muted);margin-bottom:4px">Revisit when</div>' +
        _escapeHtml(record.revisitCondition) +
      '</div>'
    : '';
  return '<li data-deferred-item style="padding:14px 0;border-bottom:1px solid var(--line)">' +
    '<div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap">' +
      '<span data-deferred-type style="font-size:12.5px;font-weight:600;color:var(--ink);border:1px solid var(--line);border-radius:4px;padding:0 6px">' + _recordTypeLabel('deferred-item') + '</span>' +
      '<span data-deferred-status style="font-size:12.5px;font-weight:600;color:var(--warn)">Status: ' + _escapeHtml(record.status || 'unknown') + '</span>' +
      '<span style="font-size:14px;color:var(--ink)">' + _escapeHtml(record.trigger || '') + '</span>' +
    '</div>' +
    (record.summary ? '<div style="margin-top:4px;font-size:13px;color:var(--muted)">' + _escapeHtml(record.summary) + '</div>' : '') +
    '<div style="margin-top:4px;font-size:12px;color:var(--muted)">ID: ' + _escapeHtml(record.id || '') +
      (record.source ? ' &middot; Source: ' + _escapeHtml(record.source) : '') +
      (linked ? ' &middot; Linked: ' + linked : '') +
      (tags.length > 0 ? ' &middot; Tags: ' + tags.map(function(t) { return _escapeHtml(t); }).join(', ') : '') +
    '</div>' +
    revisitHtml +
  '</li>';
}

function _renderDeferredItemsSection(deferredItems) {
  if (!Array.isArray(deferredItems) || deferredItems.length === 0) { return ''; }
  return '<section data-deferred-section aria-label="Deferred items" style="margin-bottom:24px">' +
    '<h2 style="margin:0 0 8px;font-size:16px;color:var(--ink)">Deferred items (' + deferredItems.length + ')</h2>' +
    '<ul style="list-style:none;padding:0;margin:0">' + deferredItems.map(_renderDeferredItem).join('') + '</ul>' +
  '</section>';
}

// pvc-s1 (AC1, AC4-AC9) -- the single consolidated features section,
// replacing both the old a4 journeys-module section and the tmc-s1
// taxonomy-module section. Zero modules (AC9) renders the pre-existing
// simple flat fallback, byte-shape-identical to what a4 established --
// no tabs, no filter bar introduced. With modules present, renders 3 tabs
// (By Module / By Phase / All) plus health-filter chips and a search input,
// all operating client-side over the same rendered item rows (data-health/
// data-search attributes read by one small vanilla-JS filter function).
// urpv-s3 (AC1): renders the decisions.md-sourced RISK-ACCEPT/SCOPE entries
// as reactive-work items. Every repo-sourced string goes through
// _escapeHtml (MC-SEC-01); colours are DESIGN.md tokens only. Empty list
// renders nothing at all (AC4) -- never an error or placeholder banner.
function _renderDecisionsReactiveSection(decisionsItems) {
  if (!Array.isArray(decisionsItems) || decisionsItems.length === 0) { return ''; }
  var rows = decisionsItems.map(function(d) {
    var slug = d.featureSlug || '';
    var featureHtml = slug
      ? ' <a href="/features/' + _escapeHtml(slug) + '" style="font-size:12px;color:var(--muted)">' + _escapeHtml(slug) + '</a>'
      : '';
    return '<li class="urpv-decision-item" data-urpv-source="decisions" data-urpv-code="' + _escapeHtml(d.code) + '" style="padding:10px 0;border-bottom:1px solid var(--line)">' +
      '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:12px">' +
        '<span data-urpv-track="reactive" style="color:var(--warn)">Reactive</span>' +
        '<span style="color:var(--muted)">' + _escapeHtml(d.code) + '</span>' +
        '<span style="color:var(--muted)">' + _escapeHtml(d.date) + '</span>' +
        featureHtml +
      '</div>' +
      '<div style="font-size:14px;margin-top:2px">' + _escapeHtml(d.title) + '</div>' +
    '</li>';
  }).join('');
  return '<section class="urpv-decisions-reactive" aria-label="Reactive decisions" style="margin-top:24px">' +
    '<h3 style="font-size:14px;font-weight:600;margin:0 0 4px">Reactive decisions <span style="color:var(--muted);font-weight:400">(' + decisionsItems.length + ')</span></h3>' +
    '<div style="font-size:12px;color:var(--muted)">RISK-ACCEPT and SCOPE entries logged in each feature&#39;s decisions.md</div>' +
    '<ul style="list-style:none;padding:0;margin:8px 0 0">' + rows + '</ul>' +
  '</section>';
}

function _renderConsolidatedFeaturesSection(items, modules, taxonomy, productId, csrfToken, healthCounts, sessionOriginByJourneyId, decisionsReactiveItems, incidents, podContext, deferredItems) {
  sessionOriginByJourneyId = sessionOriginByJourneyId || {};
  // itar-s3: '' when there are zero incidents, so output is byte-identical
  // to before this story for every product without incident records.
  var incidentsHtml = _renderIncidentsSection(incidents) + _renderDeferredItemsSection(deferredItems); // ddft-s5: sibling section, same surface
  // ppg-s1: previously, modules.length === 0 skipped the entire tabbed/
  // grouped/collapsed UI (pdt-s1) and fell back to one flat, ungrouped <ul>
  // -- a product with zero custom Modules never benefited from any of that
  // design. groupItemsByModule already has well-defined, already-tested
  // zero-modules behaviour (every item lands in `unclassified`), and
  // groupItemsByPhase has no module dependency at all -- both reused
  // unchanged below. The early-return now fires only for the exact same
  // case it always did (zero modules AND zero items), narrowed further to
  // exclude the case where real health_counts data exists despite a
  // momentarily-empty item list (e.g. taxonomy not yet synced) -- a
  // pre-existing pr-s4/a3 test fixture this fix must not break. A product
  // WITH modules always rendered full tabs regardless of item count before
  // this story, and still does -- this condition must not (and does not)
  // apply to that case.
  if (modules.length === 0 && items.length === 0 && !healthCounts) {
    return incidentsHtml + '<p style="color:var(--muted);font-size:14px">No features yet.</p>';
  }
  var noFeaturesInnerHtml = items.length === 0 ? '<p style="color:var(--muted);font-size:14px;padding:8px 0">No features yet.</p>' : '';

  var byModule = _productRollup.groupItemsByModule(items, _pvcAssignmentMapFromItems(items), modules);
  var byPhase = _productRollup.groupItemsByPhase(items);

  // bmau-s1: bulk-assign checkboxes only render in the By Module tab --
  // it's the only view where "move into a new module's section" (AC3) is a
  // meaningful visual effect; By Phase and All keep their existing,
  // unmodified row renderer.
  var _renderPvcItemRowWithCheckbox = function(item) { return _renderPvcItemRow(item, true, false, sessionOriginByJourneyId, productId); };
  // pefl-s1: the By Phase tab's own row renderer -- shows the item's parent
  // feature name instead of the epic name already shown in that tab's own
  // group headers (see _renderPvcItemRow's preferFeatureName parameter).
  var _renderPvcItemRowForPhase = function(item) { return _renderPvcItemRow(item, false, true, sessionOriginByJourneyId, productId); };
  // sob-s1: plain (no checkbox) row renderer that still threads
  // sessionOriginByJourneyId through -- used by the zero-modules
  // "Unclassified" branch below, which previously passed the bare
  // _renderPvcItemRow function reference directly (safe there because
  // _renderModuleSection always invokes it as a single-arg call).
  var _renderPvcItemRowPlain = function(item) { return _renderPvcItemRow(item, false, false, sessionOriginByJourneyId, productId); };

  var moduleOptionsHtml = modules.map(function(m) {
    return '<option value="' + _escapeHtml(m.id) + '">' + _escapeHtml(m.name) + '</option>';
  }).join('');
  // AC4: disabled by default -- bmauUpdateSelection() only enables it once
  // >=1 checkbox is checked.
  var bulkAssignBarHtml =
    '<div class="bmau-bar" style="display:flex;align-items:center;gap:8px;margin-bottom:16px;padding:10px 12px;background:var(--surface);border:1px solid var(--line);border-radius:8px">' +
      '<span id="bmau-selected-count" style="font-size:12.5px;color:var(--muted)">0 selected</span>' +
      '<select id="bmau-module-select" style="padding:5px 8px;border:1px solid var(--line);border-radius:6px;font-size:13px;background:var(--surface);color:var(--ink)">' +
        moduleOptionsHtml +
      '</select>' +
      '<button type="button" id="bmau-assign-btn" disabled onclick="bmauAssignToModule(\'' + _escapeHtml(productId || '') + '\',\'' + _escapeHtml(csrfToken || '') + '\')" ' +
        'style="padding:6px 12px;border:1px solid var(--accent,#2563eb);border-radius:6px;background:none;color:var(--accent,#2563eb);font-size:12.5px;cursor:pointer">Assign to module</button>' +
    '</div>';

  // ppg-s1 (AC3, AC6): default tab is By Phase when there are zero custom
  // modules (a lone Unclassified bucket is a worse first view than the
  // real phase breakdown), unchanged By Module default otherwise.
  // pefl-s1 (AC3, AC4): epic-group count takes priority -- a product with
  // real multi-epic structure should lead with that view even if it also
  // has custom Modules, since epic structure is always-present while Module
  // classification is optional. Reuses byPhase (already computed above), no
  // new call to groupItemsByPhase.
  var defaultTab = byPhase.byPhase.length > 1 ? 'phase' : (modules.length === 0 ? 'phase' : 'module');

  // ppg-s1 (AC2): with zero modules there is no bulk-assign bar to pair
  // with, so the Unclassified section's own rows must use the plain
  // renderer, not the checkbox-wrapped one -- otherwise it would show
  // orphaned checkboxes with no functional control to use them with.
  var _byModuleRowRenderer = modules.length > 0 ? _renderPvcItemRowWithCheckbox : _renderPvcItemRowPlain;

  var byModuleHtml =
    '<div id="pvc-tab-panel-module" class="pvc-tab-panel' + (defaultTab === 'module' ? ' pvc-tab-panel--active' : '') + '" role="tabpanel" aria-labelledby="pvc-tab-module">' +
      // ppg-s1 (AC2): nothing to assign to when there are zero modules.
      (modules.length > 0 ? bulkAssignBarHtml : '') +
      byModule.byModule.map(function(bucket) { return _renderModuleSection(bucket.moduleName, bucket.moduleId, bucket.items, _byModuleRowRenderer); }).join('') +
      (byModule.unclassified.length > 0 ? _renderModuleSection('Unclassified', 'unclassified', byModule.unclassified, _byModuleRowRenderer) : '') +
      noFeaturesInnerHtml +
    '</div>';

  var byPhaseHtml =
    '<div id="pvc-tab-panel-phase" class="pvc-tab-panel' + (defaultTab === 'phase' ? ' pvc-tab-panel--active' : '') + '" role="tabpanel" aria-labelledby="pvc-tab-phase">' +
      byPhase.byPhase.map(function(p) { return _renderModuleSection(p.epicName, 'phase-' + _escapeHtml(p.epicName), p.items, _renderPvcItemRowForPhase); }).join('') +
      (byPhase.other.length > 0 ? _renderModuleSection('Other features', 'phase-other', byPhase.other, _renderPvcItemRowForPhase) : '') +
      noFeaturesInnerHtml +
    '</div>';

  var allHtml =
    '<div id="pvc-tab-panel-all" class="pvc-tab-panel" role="tabpanel" aria-labelledby="pvc-tab-all">' +
      // bmau-s1: explicit single-arg wrapper -- same Array.map() index-leak
      // fix as the zero-modules fallback above. Reuses _renderPvcItemRowPlain
      // (defined above) rather than re-inlining its body -- .map()'s extra
      // (item, index, array) args are harmless since _renderPvcItemRowPlain
      // only declares one parameter.
      '<ul style="list-style:none;padding:0;margin:0">' + items.map(_renderPvcItemRowPlain).join('') + '</ul>' +
      noFeaturesInnerHtml +
    '</div>';

  // urpv-s4: reactive-vs-planned by pod, as one extra tab in the existing tab bar.
  var podRollupTab = podContext ? _reactivePodRollup.renderPodRollupTab(_reactivePodRollup.computePodRollup(items, decisionsReactiveItems, podContext), podContext) : null;

  var healthChips = ['all', 'green', 'amber', 'red', 'unknown'].map(function(h) {
    // ppg-s1 (AC4): icon-prefixed labels preserved from the removed
    // per-status breakdown / pdt-s2's own triage-strip convention (matching
    // HEALTH_LABELS in _renderProductView) -- Unknown stays icon-less,
    // per pdt-s3's own deliberate "?" glyph removal.
    var label = h === 'all' ? 'All' : h === 'green' ? '✓ Healthy' : h === 'amber' ? '⚠ Warning' : h === 'red' ? '✕ Blocked' : 'Unknown';
    // ppg-s1 (AC4): real per-status counts, consolidating what pdt-s2's own
    // separate triageStripHtml and the Overall line's own per-status
    // breakdown used to duplicate.
    var count = h === 'all' ? items.length : ((healthCounts && healthCounts[h]) || 0);
    return '<button type="button" class="pvc-health-chip' + (h === 'all' ? ' pvc-health-chip--active' : '') + '" data-health-filter="' + h + '" onclick="pvcFilterByHealth(this)">' + _escapeHtml(label) + ' (' + count + ')</button>';
  }).join('');

  // pflx-s2: default the list to active (non-definition-of-done) features
  // only -- a separate, AND-ed filter dimension from health/search, checked
  // by default. Count shown so the toggle's effect is legible at a glance.
  var doneCount = items.filter(function(i) { return i.stage === 'definition-of-done'; }).length;
  var activeOnlyHtml =
    '<label class="pvc-active-only">' +
      '<input type="checkbox" id="pvc-active-only-checkbox" checked onchange="pvcToggleActiveOnly(this)"> ' +
      'Active only <span class="pvc-active-only-count">(' + doneCount + ' completed hidden)</span>' +
    '</label>';

  // ep4-s1 (AC1, AC2, AC3): the shared "Assign pods" modal + its client
  // script, rendered once per product page (not once per row) and appended
  // to this function's own return value below. Opened by podsLink's
  // onclick above (ep4s1OpenPodsModal), which fetches the view-model from
  // GET /products/:productId/features/:featureId/pods (Task 2/3), lists
  // org pods as checkboxes pre-checked from assignedPods, lists current
  // collaborators with a per-member remove button, and POSTs/DELETEs back
  // to the same story's handlers.
  var ep4s1ModalHtml =
    '<div id="ep4s1-pods-modal" role="dialog" aria-modal="true" aria-labelledby="ep4s1-modal-title" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:50;align-items:center;justify-content:center">' +
      '<div style="background:var(--surface);border-radius:8px;padding:20px;max-width:440px;width:90%;max-height:80vh;overflow-y:auto">' +
        '<h2 id="ep4s1-modal-title" style="margin:0 0 6px;font-size:16px">Assign pods to this feature</h2>' +
        '<div id="ep4s1-modal-error" role="alert" aria-live="polite" style="color:#b00020;display:none;margin-bottom:8px;font-size:13px"></div>' +
        '<div id="ep4s1-modal-pods" style="margin:12px 0"></div>' +
        '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">' +
          '<button type="button" onclick="ep4s1CloseModal()" style="padding:6px 10px;background:none;border:1px solid var(--line);border-radius:4px;font-size:13px;cursor:pointer;color:var(--ink)">Cancel</button>' +
          '<button type="button" id="ep4s1-save-btn" onclick="ep4s1Save()" style="padding:6px 10px;background:var(--accent);color:#fff;border:none;border-radius:4px;font-size:13px;cursor:pointer">Save</button>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<script>' +
    '(function(){' +
    '  var _productId=null,_featureId=null,_csrfToken=null,_triggerBtn=null;' +
    // ep4-s1 review fix (Critical/XSS): pod names and collaborator userIds
    // are DB-sourced strings rendered via real DOM node construction
    // (createElement/textContent) rather than innerHTML string
    // concatenation -- matching this file's own safer, already-established
    // precedent (the default-pod picker\'s own pod-list rendering a few
    // hundred lines above this block uses the identical createElement+
    // textContent pattern for the identical {pods:[{pod_id,name}]} shape).
    // The remove button\'s click handler is wired via addEventListener over
    // a closure-captured userId, not an inline onclick string -- this
    // removes the triple-nested-context (JS-string-in-HTML-attribute-in-
    // HTML) injection risk entirely rather than trying to escape it.
    '  window.ep4s1OpenPodsModal=async function(productId,featureId,displayName){' +
    '    _productId=productId;_featureId=featureId;' +
    '    _triggerBtn=document.activeElement;' +
    '    document.getElementById("ep4s1-modal-title").textContent="Assign pods to "+displayName;' +
    '    document.getElementById("ep4s1-modal-error").style.display="none";' +
    '    var podsEl=document.getElementById("ep4s1-modal-pods");' +
    '    podsEl.textContent="Loading…";' +
    '    var modalEl=document.getElementById("ep4s1-pods-modal");' +
    '    modalEl.style.display="flex";' +
    '    var data;' +
    '    try{' +
    '      var resp=await fetch("/products/"+productId+"/features/"+featureId+"/pods");' +
    '      data=await resp.json().catch(function(){return{};});' +
    '      if(!resp.ok){podsEl.textContent="";' +
    '        document.getElementById("ep4s1-modal-error").textContent=data.error||"Failed to load pods";' +
    '        document.getElementById("ep4s1-modal-error").style.display="block";return;}' +
    '    }catch(e){podsEl.textContent="";' +
    '      document.getElementById("ep4s1-modal-error").textContent="Network error — failed to load pods";' +
    '      document.getElementById("ep4s1-modal-error").style.display="block";return;}' +
    '    _csrfToken=data.csrfToken;' +
    '    var assignedIds=(data.assignedPods||[]).map(function(p){return p.podId;});' +
    '    podsEl.innerHTML="";' +
    '    (data.orgPods||[]).forEach(function(pod){' +
    '      var label=document.createElement("label");' +
    '      label.style.cssText="display:flex;align-items:center;gap:8px;padding:6px 0";' +
    '      var input=document.createElement("input");' +
    '      input.type="checkbox";input.className="ep4s1-pod-checkbox";input.value=pod.pod_id;' +
    '      input.checked=assignedIds.indexOf(pod.pod_id)!==-1;' +
    '      var span=document.createElement("span");span.textContent=pod.name;' +
    '      label.appendChild(input);label.appendChild(span);podsEl.appendChild(label);' +
    '    });' +
    '    if((data.collaborators||[]).length>0){' +
    '      var hr=document.createElement("hr");hr.style.margin="12px 0";podsEl.appendChild(hr);' +
    '      var heading=document.createElement("div");' +
    '      heading.style.cssText="font-size:12px;color:var(--muted);margin-bottom:6px";' +
    '      heading.textContent="Current collaborators";podsEl.appendChild(heading);' +
    '      data.collaborators.forEach(function(c){' +
    '        var row=document.createElement("div");' +
    '        row.style.cssText="display:flex;justify-content:space-between;align-items:center;padding:4px 0;font-size:13px";' +
    '        var nameEl=document.createElement("span");nameEl.textContent=c.userId;' +
    '        var removeBtn=document.createElement("button");removeBtn.type="button";' +
    '        removeBtn.style.cssText="background:none;border:none;color:#b00020;cursor:pointer;font-size:12px";' +
    '        removeBtn.setAttribute("aria-label","Remove "+c.userId+" from this feature");' +
    '        removeBtn.textContent="✕ Remove";' +
    '        removeBtn.addEventListener("click",function(){ep4s1RemoveMember(c.userId);});' +
    '        row.appendChild(nameEl);row.appendChild(removeBtn);podsEl.appendChild(row);' +
    '      });' +
    '    }' +
    // ep4-s1 review fix (Important/a11y): move focus into the dialog on
    // open (first checkbox/button) -- not a full keyboard focus trap
    // (Tab can still leave the dialog), which was judged disproportionate
    // to this story\'s bounded scope given this is the first hand-rolled
    // modal in the file with no established higher bar to match; initial
    // focus + Escape-to-close + focus-restore-on-close are the
    // highest-value, lowest-complexity pieces and are implemented here.
    '    var firstFocusable=modalEl.querySelector("input,button");' +
    '    if(firstFocusable){firstFocusable.focus();}' +
    '  };' +
    '  window.ep4s1CloseModal=function(){' +
    '    document.getElementById("ep4s1-pods-modal").style.display="none";' +
    '    if(_triggerBtn&&typeof _triggerBtn.focus==="function"){_triggerBtn.focus();}' +
    '  };' +
    '  document.addEventListener("keydown",function(evt){' +
    '    if(evt.key==="Escape"&&document.getElementById("ep4s1-pods-modal").style.display==="flex"){ep4s1CloseModal();}' +
    '  });' +
    '  window.ep4s1Save=async function(){' +
    '    var checked=Array.prototype.slice.call(document.querySelectorAll(".ep4s1-pod-checkbox:checked")).map(function(el){return el.value;});' +
    '    if(checked.length===0){' +
    '      document.getElementById("ep4s1-modal-error").textContent="Select at least one pod";' +
    '      document.getElementById("ep4s1-modal-error").style.display="block";return;}' +
    '    var btn=document.getElementById("ep4s1-save-btn");btn.disabled=true;btn.textContent="Saving…";' +
    '    try{' +
    '      var resp=await fetch("/products/"+_productId+"/features/"+_featureId+"/pods",{' +
    '        method:"POST",headers:{"Content-Type":"application/json"},' +
    '        body:JSON.stringify({podIds:checked,_csrf:_csrfToken})});' +
    '      var data=await resp.json().catch(function(){return{};});' +
    '      btn.disabled=false;btn.textContent="Save";' +
    '      if(!resp.ok){document.getElementById("ep4s1-modal-error").textContent=data.error||"Failed to save";' +
    '        document.getElementById("ep4s1-modal-error").style.display="block";return;}' +
    '    }catch(e){btn.disabled=false;btn.textContent="Save";' +
    '      document.getElementById("ep4s1-modal-error").textContent="Network error — failed to save";' +
    '      document.getElementById("ep4s1-modal-error").style.display="block";return;}' +
    '    ep4s1CloseModal();location.reload();' +
    '  };' +
    '  window.ep4s1RemoveMember=async function(userId){' +
    '    try{' +
    '      var resp=await fetch("/products/"+_productId+"/features/"+_featureId+"/pods/members/"+encodeURIComponent(userId),{' +
    '        method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({_csrf:_csrfToken})});' +
    '      var data=await resp.json().catch(function(){return{};});' +
    '      if(!resp.ok){document.getElementById("ep4s1-modal-error").textContent=data.error||"Failed to remove";' +
    '        document.getElementById("ep4s1-modal-error").style.display="block";return;}' +
    '    }catch(e){document.getElementById("ep4s1-modal-error").textContent="Network error — failed to remove";' +
    '      document.getElementById("ep4s1-modal-error").style.display="block";return;}' +
    '    ep4s1OpenPodsModal(_productId,_featureId,document.getElementById("ep4s1-modal-title").textContent.replace(/^Assign pods to /,""));' +
    '  };' +
    '})();' +
    '</script>';

  return (
    incidentsHtml +
    '<style>' +
      // ctab-s1: a collapsed body is also visibility:hidden, so its links and buttons leave the tab order and the
      // accessibility tree (the 0fr clip alone leaves them focusable). The visibility change waits for the 0.25s
      // collapse animation and applies at once on expand, so the animation is unchanged.
      '.a4-module-body { display: grid; grid-template-rows: 1fr; visibility: visible; transition: grid-template-rows 0.25s ease, visibility 0s linear 0s; overflow: hidden; }' +
      '.a4-module-body--collapsed { grid-template-rows: 0fr; visibility: hidden; transition: grid-template-rows 0.25s ease, visibility 0s linear 0.25s; }' +
      '.a4-module-body-inner { min-height: 0; overflow: hidden; }' +
      '.pvc-tabs{display:flex;gap:4px;border-bottom:1px solid var(--line);margin-bottom:16px}' +
      '.pvc-tab{padding:8px 14px;font-family:inherit;font-size:13.5px;font-weight:500;background:none;border:none;border-bottom:2px solid transparent;color:var(--muted);cursor:pointer}' +
      '.pvc-tab:hover{color:var(--ink)}' +
      '.pvc-tab:focus-visible{outline:2px solid var(--accent);outline-offset:2px}' +
      '.pvc-tab--active{color:var(--ink);border-bottom-color:var(--ink)}' +
      '.pvc-tab-panel{display:none}' +
      '.pvc-tab-panel--active{display:block}' +
      '.pvc-filter-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:16px}' +
      '.pvc-health-chip{padding:5px 12px;font-family:inherit;font-size:12.5px;background:none;border:1px solid var(--line);border-radius:999px;color:var(--muted);cursor:pointer}' +
      '.pvc-health-chip--active{color:var(--ink);border-color:var(--ink)}' +
      '.pvc-search{flex:1;min-width:160px;padding:6px 10px;border:1px solid var(--line);border-radius:6px;font-size:13px;background:var(--surface);color:var(--ink)}' +
      '.pvc-active-only{display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--muted);white-space:nowrap;cursor:pointer}' +
      '.pvc-active-only-count{color:var(--muted)}' +
      // !important: bmau-s1's checkbox-enabled rows set an inline
      // display:flex on the <li> itself (higher specificity than a plain
      // class+attribute selector) -- without !important here, a filtered-
      // out row in the By Module tab would keep its [hidden] attribute set
      // but remain visually visible, since the inline style would win.
      '.pvc-item[hidden]{display:none!important}' +
    '</style>' +
    '<div class="pvc-tabs" role="tablist" aria-label="Features view">' +
      '<button type="button" class="pvc-tab' + (defaultTab === 'module' ? ' pvc-tab--active' : '') + '" id="pvc-tab-module" role="tab" aria-selected="' + (defaultTab === 'module' ? 'true' : 'false') + '" onclick="pvcShowTab(\'module\')">By Module</button>' +
      '<button type="button" class="pvc-tab' + (defaultTab === 'phase' ? ' pvc-tab--active' : '') + '" id="pvc-tab-phase" role="tab" aria-selected="' + (defaultTab === 'phase' ? 'true' : 'false') + '" onclick="pvcShowTab(\'phase\')">By Phase</button>' +
      '<button type="button" class="pvc-tab" id="pvc-tab-all" role="tab" aria-selected="false" onclick="pvcShowTab(\'all\')">All</button>' +
      (podRollupTab ? podRollupTab.tabButtonHtml : '') +
    '</div>' +
    '<div class="pvc-filter-bar">' +
      healthChips +
      '<input type="text" class="pvc-search" placeholder="Search features…" oninput="pvcFilterBySearch(this.value)">' +
      activeOnlyHtml +
    '</div>' +
    byModuleHtml + byPhaseHtml + allHtml + (podRollupTab ? podRollupTab.panelHtml : '') +
    _renderDecisionsReactiveSection(decisionsReactiveItems) +
    '<script>' +
      'function a4ToggleModule(btn){' +
        'var body=document.getElementById(btn.getAttribute("aria-controls"));' +
        'var collapsed=body.classList.toggle("a4-module-body--collapsed");' +
        'btn.setAttribute("aria-expanded", collapsed ? "false" : "true");' +
      '}' +
      'function pvcShowTab(name){' +
        'document.querySelectorAll(".pvc-tab-panel").forEach(function(el){el.classList.remove("pvc-tab-panel--active");});' +
        'document.querySelectorAll(".pvc-tab").forEach(function(el){el.classList.remove("pvc-tab--active");el.setAttribute("aria-selected","false");});' +
        'var panel=document.getElementById("pvc-tab-panel-"+name);' +
        'if(panel)panel.classList.add("pvc-tab-panel--active");' +
        'var tab=document.getElementById("pvc-tab-"+name);' +
        'if(tab){tab.classList.add("pvc-tab--active");tab.setAttribute("aria-selected","true");}' +
      '}' +
      'var pvcCurrentHealth="all";' +
      'var pvcCurrentSearch="";' +
      'var pvcHideDod=true;' +
      // pflx-s1: a search match inside a collapsed module/phase group is
      // otherwise invisible (the group clips it to zero height regardless of
      // its own hidden state) -- expand any collapsed group that now
      // contains a visible match, but only in response to search text (not
      // health/active-only, which would force the whole list open by
      // default). Only ever re-collapse a group THIS logic opened (tracked
      // via data-auto-expanded) -- a group the operator opened manually is
      // never touched.
      'function pvcSyncGroupExpansion(){' +
        'document.querySelectorAll(".a4-module-body").forEach(function(body){' +
          'var hasVisibleMatch = !!body.querySelector(".pvc-item:not([hidden])");' +
          'var header = document.querySelector(\'[aria-controls="\'+body.id+\'"]\');' +
          'if(pvcCurrentSearch!=="" && hasVisibleMatch && body.classList.contains("a4-module-body--collapsed")){' +
            'body.classList.remove("a4-module-body--collapsed");' +
            'body.setAttribute("data-auto-expanded","true");' +
            'if(header)header.setAttribute("aria-expanded","true");' +
          '}else if(pvcCurrentSearch==="" && body.getAttribute("data-auto-expanded")==="true"){' +
            'body.classList.add("a4-module-body--collapsed");' +
            'body.removeAttribute("data-auto-expanded");' +
            'if(header)header.setAttribute("aria-expanded","false");' +
          '}' +
        '});' +
      '}' +
      // pflx-s3: a collapsed group's header count was set once at render
      // time from its real, unfiltered membership -- filtering hid rows
      // but never updated that number, so the list looked exactly the
      // same size until a group was opened and counted by eye. Recompute
      // every group's count from its currently-visible children on every
      // filter pass.
      'function pvcSyncGroupCounts(){' +
        'document.querySelectorAll(".a4-module-section").forEach(function(section){' +
          'var body=section.querySelector(".a4-module-body");' +
          'var countEl=section.querySelector(".a4-module-count");' +
          'if(!body||!countEl)return;' +
          'var visible=body.querySelectorAll(".pvc-item:not([hidden])").length;' +
          'countEl.textContent="("+visible+")";' +
          // pflx-s5: a group left at (0) by the current filter is still a
          // header row with nothing behind it -- hide the whole section
          // (header + body), not just the body pflx-s1 already collapses.
          'if(visible===0){section.setAttribute("hidden","");}else{section.removeAttribute("hidden");}' +
        '});' +
        '["module","phase"].forEach(function(name){' +
          'var panel=document.getElementById("pvc-tab-panel-"+name);' +
          'if(!panel)return;' +
          'var sections=panel.querySelectorAll(".a4-module-section");' +
          'var anyVisible=Array.prototype.some.call(sections,function(s){return !s.hasAttribute("hidden");});' +
          'var empty=panel.querySelector(".pvc-empty-state");' +
          'if(!empty){' +
            'empty=document.createElement("p");' +
            'empty.className="pvc-empty-state";' +
            'empty.style.cssText="color:var(--muted);font-size:14px;padding:8px 0";' +
            'empty.textContent="No active features match.";' +
            'empty.hidden=true;' +
            'panel.appendChild(empty);' +
          '}' +
          'empty.hidden = !(sections.length>0 && !anyVisible);' +
        '});' +
      '}' +
      'function pvcApplyFilters(){' +
        'document.querySelectorAll(".pvc-item").forEach(function(el){' +
          'var healthOk = pvcCurrentHealth==="all" || el.getAttribute("data-health")===pvcCurrentHealth;' +
          'var searchOk = pvcCurrentSearch==="" || el.getAttribute("data-search").indexOf(pvcCurrentSearch)!==-1;' +
          'var stageOk = !pvcHideDod || el.getAttribute("data-active")==="true";' +
          'if(healthOk && searchOk && stageOk){el.removeAttribute("hidden");}else{el.setAttribute("hidden","");}' +
        '});' +
        'pvcSyncGroupExpansion();' +
        'pvcSyncGroupCounts();' +
      '}' +
      'function pvcFilterByHealth(btn){' +
        'pvcCurrentHealth=btn.getAttribute("data-health-filter");' +
        'document.querySelectorAll(".pvc-health-chip").forEach(function(el){el.classList.remove("pvc-health-chip--active");});' +
        'btn.classList.add("pvc-health-chip--active");' +
        'pvcApplyFilters();' +
      '}' +
      'function pvcFilterBySearch(value){' +
        'pvcCurrentSearch=value.toLowerCase();' +
        'pvcApplyFilters();' +
      '}' +
      'function pvcToggleActiveOnly(el){' +
        'pvcHideDod=el.checked;' +
        'pvcApplyFilters();' +
      '}' +
      // pflx-s2: apply the active-only default the moment the page renders,
      // not only after the operator's first interaction.
      'pvcApplyFilters();' +
      // bmau-s1 -- AC2/AC4: track checked slugs, enable/disable the
      // "Assign to module" button and update its selected-count label.
      'function bmauUpdateSelection(){' +
        'var checked=document.querySelectorAll(".bmau-item-checkbox:checked");' +
        'var countEl=document.getElementById("bmau-selected-count");' +
        'var btn=document.getElementById("bmau-assign-btn");' +
        'if(countEl){countEl.textContent=checked.length+" selected";}' +
        'if(btn){btn.disabled=checked.length===0;}' +
      '}' +
      // bmau-s1 -- AC2/AC3: POST the checked slugs + selected module to the
      // existing, unmodified bulk-assign endpoint; on success, move each
      // affected row's real DOM node (not a re-render) into its new
      // module's <ul> and update both the source and target module
      // headers' item-count badges -- no full page reload (AC3).
      'function bmauAssignToModule(productId,csrfToken){' +
        'var checked=Array.prototype.slice.call(document.querySelectorAll(".bmau-item-checkbox:checked"));' +
        'var slugs=checked.map(function(el){return el.getAttribute("data-slug");});' +
        'if(slugs.length===0)return;' +
        'var select=document.getElementById("bmau-module-select");' +
        'var moduleId=select.value;' +
        'if(!moduleId)return;' +
        'var btn=document.getElementById("bmau-assign-btn");' +
        'btn.disabled=true;' +
        'var origText=btn.textContent;' +
        'btn.textContent="Assigning…";' +
        'fetch("/products/"+productId+"/modules/bulk-assign",{' +
          'method:"POST",' +
          'headers:{"Content-Type":"application/json"},' +
          'body:JSON.stringify({featureSlugs:slugs,moduleId:moduleId,_csrf:csrfToken})' +
        '}).then(function(r){if(!r.ok)throw new Error("failed");return r.json();})' +
          '.then(function(){' +
            'var targetUl=document.querySelector("#a4-mod-"+moduleId+" ul");' +
            'var sourceDeltas={};' +
            'slugs.forEach(function(slug){' +
              'var row=document.querySelector("#pvc-tab-panel-module li[data-slug=\\""+slug+"\\"]");' +
              'if(!row)return;' +
              'var sourceBody=row.closest(".a4-module-body");' +
              'if(sourceBody){' +
                'var sourceModuleId=sourceBody.id.replace("a4-mod-","");' +
                'sourceDeltas[sourceModuleId]=(sourceDeltas[sourceModuleId]||0)-1;' +
              '}' +
              'var cb=row.querySelector(".bmau-item-checkbox");' +
              'if(cb)cb.checked=false;' +
              'if(targetUl)targetUl.appendChild(row);' +
            '});' +
            'sourceDeltas[moduleId]=(sourceDeltas[moduleId]||0)+slugs.length;' +
            'Object.keys(sourceDeltas).forEach(function(mid){' +
              'var body=document.getElementById("a4-mod-"+mid);' +
              'var header=body&&body.previousElementSibling;' +
              'var countEl=header&&header.querySelector(".a4-module-count");' +
              'if(countEl){' +
                'var current=parseInt(countEl.textContent.replace(/[()]/g,""),10)||0;' +
                'countEl.textContent="("+(current+sourceDeltas[mid])+")";' +
              '}' +
            '});' +
            'bmauUpdateSelection();' +
            // cmba-s1: the success path never reset the button, unlike
            // .catch() below -- left the label stuck on "Assigning..."
            // forever after the first successful use in a session.
            'btn.disabled=false;btn.textContent=origText;' +
          '})' +
          '.catch(function(){' +
            'btn.disabled=false;btn.textContent=origText;' +
            'swToast("Failed to assign the selected features to that module. Please try again.","error");' +
          '});' +
      '}' +
    '<\/script>' +
    ep4s1ModalHtml
  );
}

// pvc-s1 -- builds a slug -> module_id map from the already-enriched merged
// items (each item carries its own moduleId), matching groupItemsByModule's
// expected assignmentMap shape without a second lookup of the raw assignment
// map.
function _pvcAssignmentMapFromItems(items) {
  var map = {};
  items.forEach(function(item) { if (item.moduleId) { map[item.slug] = item.moduleId; } });
  return map;
}

// a4 (AC3) -- scale gauge: total epic/story counts plus a distribution
// strip proportional to how many epics (journeys) fall under each module.
// Epic count = features.length (the same real, module-assignable entities
// AC1 groups); story count = taxonomy.totalCount, the one authoritative
// "how many stories does this synced product have" figure already computed
// by computeTaxonomyRollup (see decisions.md a4 Task 0 finding 5). Never
// divides by zero when there are no epics yet (AC3/AC4 overlap).
function _renderScaleGauge(features, modules, taxonomy) {
  var epicCount = features.length;
  var storyCount = (taxonomy && typeof taxonomy.totalCount === 'number') ? taxonomy.totalCount : 0;
  var summaryHtml = '<div style="font-size:13px;color:var(--ink)"><strong>' + epicCount + '</strong> epic' + (epicCount === 1 ? '' : 's') + ' &middot; <strong>' + storyCount + '</strong> stor' + (storyCount === 1 ? 'y' : 'ies') + '</div>';
  // No epics yet, or no modules curated at all -- nothing meaningful to
  // distribute across, so show the plain count summary only (no
  // "Unassigned" segment implying a module concept that doesn't apply yet).
  if (epicCount === 0 || modules.length === 0) {
    return '<div style="margin-top:16px">' + summaryHtml + '</div>';
  }
  var counts = {};
  var unassignedCount = 0;
  features.forEach(function(f) {
    if (f.moduleId) { counts[f.moduleId] = (counts[f.moduleId] || 0) + 1; }
    else { unassignedCount++; }
  });
  var segments = modules
    .filter(function(m) { return counts[m.id] > 0; })
    .map(function(m) { return { name: m.name, count: counts[m.id] }; });
  if (unassignedCount > 0) { segments.push({ name: 'Unassigned', count: unassignedCount }); }
  var stripHtml = segments.map(function(s) {
    var widthPct = (s.count / epicCount) * 100;
    return '<div data-a4-dist-segment title="' + _escapeHtml(s.name) + ': ' + s.count + '" ' +
      'style="width:' + widthPct + '%;background:var(--accent);opacity:' + (0.5 + (0.5 * widthPct / 100)) + ';height:100%"></div>';
  }).join('');
  return '<div style="margin-top:16px">' +
    summaryHtml +
    '<div style="margin-top:6px;height:10px;border-radius:5px;overflow:hidden;display:flex;background:var(--line)">' + stripHtml + '</div>' +
  '</div>';
}

/**
 * fix-forward (post-a1): a real "Add module" form plus rename/delete
 * controls for existing modules -- A1's own API (POST/PUT/DELETE
 * /products/:id/modules[/:moduleId]) shipped with no client-facing UI at
 * all to reach it, meaning the module-grouped rendering above (A4) was
 * unreachable through the browser (every product starts with zero modules,
 * per discovery's own /clarify decision, and nothing could ever create the
 * first one). Fetch-based submit, matching this app's established pattern
 * (settings.js's renderCreditsTab) -- reload on success, inline error on
 * failure. CSRF-protected, matching every other mutating form in this app.
 * @param {string} productId
 * @param {Array<{id:string, name:string}>} modules
 * @param {string} csrfToken
 * @returns {string}
 */
function _renderModulesManagement(productId, modules, csrfToken) {
  var pid = _escapeHtml(productId);
  var csrf = _escapeHtml(csrfToken);

  var rowsHtml = modules.map(function(m) {
    var mid = _escapeHtml(m.id);
    return (
      '<li class="a1-module-row" style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--line)">' +
        '<form class="a1-rename-form" data-module-id="' + mid + '" style="display:flex;gap:8px;flex:1;margin:0">' +
          '<input type="hidden" name="_csrf" value="' + csrf + '">' +
          '<input type="text" name="name" value="' + _escapeHtml(m.name) + '" required ' +
            'style="flex:1;padding:6px 8px;border:1px solid var(--line);border-radius:6px;font-size:13px">' +
          '<button type="submit" style="padding:6px 12px;border:1px solid var(--line);border-radius:6px;background:none;font-size:12px;cursor:pointer">Rename</button>' +
        '</form>' +
        '<button type="button" class="a1-delete-btn" data-module-id="' + mid + '" data-module-name="' + _escapeHtml(m.name) + '" ' +
          'style="padding:6px 12px;border:1px solid #ef4444;border-radius:6px;background:none;color:#ef4444;font-size:12px;cursor:pointer">Delete</button>' +
      '</li>'
    );
  }).join('');

  return (
    '<div style="margin-top:20px;border:1px solid var(--line);border-radius:8px;padding:16px">' +
      '<div style="font-size:14px;font-weight:600;margin-bottom:6px">Modules</div>' +
      '<div id="a1-modules-hint" style="font-size:12px;color:var(--muted);margin-bottom:10px">Group related features together for easier organization in the features list below.</div>' +
      '<div id="a1-modules-error" role="alert" style="display:none;color:#ef4444;font-size:13px;margin-bottom:8px"></div>' +
      '<ul style="list-style:none;padding:0;margin:0 0 12px">' + rowsHtml + '</ul>' +
      '<form id="a1-create-form" style="display:flex;gap:8px;margin:0">' +
        '<input type="hidden" name="_csrf" value="' + csrf + '">' +
        '<input type="text" name="name" placeholder="New module name" required ' +
          'style="flex:1;padding:6px 8px;border:1px solid var(--line);border-radius:6px;font-size:13px">' +
        '<button type="submit" style="padding:6px 14px;background:var(--accent);color:#fff;border:none;border-radius:6px;font-size:13px;font-weight:500;cursor:pointer">Add module</button>' +
      '</form>' +
    '</div>' +
    '<script>(function(){' +
      'var pid=' + JSON.stringify(productId) + ';' +
      'var csrfToken=' + JSON.stringify(csrfToken) + ';' +
      'var errEl=document.getElementById("a1-modules-error");' +
      'function showErr(msg){if(errEl){errEl.textContent=msg;errEl.style.display="block";}}' +
      'function submitJson(url,method,payload){' +
        'return fetch(url,{method:method,headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)})' +
          '.then(function(r){' +
            'if(!r.ok){return r.json().then(function(j){throw new Error((j&&j.error)||("Request failed ("+r.status+")"));});}' +
            'return r.json();' +
          '});' +
      '}' +
      'var createForm=document.getElementById("a1-create-form");' +
      'if(createForm){' +
        'createForm.addEventListener("submit",function(ev){' +
          'ev.preventDefault();' +
          'var fd=new FormData(createForm);' +
          'submitJson("/products/"+pid+"/modules","POST",{name:fd.get("name"),_csrf:fd.get("_csrf")})' +
            '.then(function(){window.location.reload();})' +
            '.catch(function(e){showErr(e.message);});' +
        '});' +
      '}' +
      'document.querySelectorAll(".a1-rename-form").forEach(function(f){' +
        'f.addEventListener("submit",function(ev){' +
          'ev.preventDefault();' +
          'var fd=new FormData(f);' +
          'var moduleId=f.getAttribute("data-module-id");' +
          'submitJson("/products/"+pid+"/modules/"+moduleId,"PUT",{name:fd.get("name"),_csrf:fd.get("_csrf")})' +
            '.then(function(){window.location.reload();})' +
            '.catch(function(e){showErr(e.message);});' +
        '});' +
      '});' +
      'document.querySelectorAll(".a1-delete-btn").forEach(function(btn){' +
        'btn.addEventListener("click",function(){' +
          'var moduleId=btn.getAttribute("data-module-id");' +
          'var name=btn.getAttribute("data-module-name");' +
          'swConfirm({title:"Delete module \\"" + name + "\\"?",message:"Its epics will be moved out of this module, not deleted.",confirmLabel:"Delete module",danger:true}).then(function(ok){' +
            'if(!ok)return;' +
            'submitJson("/products/"+pid+"/modules/"+moduleId,"DELETE",{_csrf:csrfToken})' +
              '.then(function(){window.location.reload();})' +
              '.catch(function(e){showErr(e.message);});' +
          '});' +
        '});' +
      '});' +
    '})()<\/script>'
  );
}

// fps-s1 -- for a feature with no real test/DoD signal yet (health ===
// 'unknown', which is every feature before /test-plan), show its actual
// pipeline progress instead of a bare "No test data yet". Reuses
// kanban-view.js's exact artefact-count wording (lines ~46, 316-317) rather
// than inventing new copy for the same concept in a different view.
// Falls back to the plain text (unchanged) when there's no resolvable
// journeyId (e.g. a pure-taxonomy item) or no count data at all (e.g. the
// bulk read failed -- AC4).
function _unknownHealthCoverageLabel(item, artefactCountsByJourneyId) {
  if (!item.journeyId || !artefactCountsByJourneyId.hasOwnProperty(item.journeyId)) {
    return 'No test data yet';
  }
  var count = artefactCountsByJourneyId[item.journeyId];
  var countLabel = count === 0 ? 'no artefacts yet' : (count + ' artefact' + (count === 1 ? '' : 's'));
  return (item.stage || 'discovery') + ' · ' + countLabel;
}

// ep4-s2: firstJourneyId is appended as the LAST parameter (not inserted
// anywhere else) -- 18 existing test files call this function directly with
// positional arguments, and JS does not enforce arity, so inserting this
// argument mid-signature would silently misalign every one of those calls'
// existing arguments onto the wrong parameters.
function _renderProductView(productName, productId, features, login, rollupRow, isSyncing, repoOwner, repoName, modules, csrfToken, featureModuleAssignments, artefactCountsByJourneyId, navProducts, noProductJourneyCount, repoPickerResult, isAdmin, sessionOriginByJourneyId, defaultPod, firstJourneyId, decisionsReactiveItems, incidents, podContext, deferredItems) {
  sessionOriginByJourneyId = sessionOriginByJourneyId || {};
  modules = modules || [];
  csrfToken = csrfToken || '';
  featureModuleAssignments = featureModuleAssignments || {};
  artefactCountsByJourneyId = artefactCountsByJourneyId || {};
  // pdt-s3 (AC1): drop the "?" glyph -- see _renderEpicRow's identical comment.
  var HEALTH_LABELS = { green: '✓ Healthy', amber: '⚠ Warning', red: '✕ Blocked', unknown: 'Unknown' };
  var HEALTH_COLORS = { green: '#22c55e', amber: '#f59e0b', red: '#ef4444', unknown: 'var(--muted)' };
  var healthCounts = (rollupRow && rollupRow.health_counts) ? _parseJsonbField(rollupRow.health_counts, null) : null;
  var overallSignal = healthCounts ? _productRollup.computeOverallHealthSignal(healthCounts) : 'unknown';
  // pdt-s3 (AC3): computeOverallHealthSignal (product-rollup.js -- out of
  // scope for this story) has no 'unknown' branch; it falls through to
  // 'green' whenever red=0 and amber=0, even with zero real signal. Correct
  // that presentation-layer gap locally, here only, without touching the
  // shared computation function itself.
  if (healthCounts && (healthCounts.green || 0) === 0 && (healthCounts.red || 0) === 0 && (healthCounts.amber || 0) === 0) {
    overallSignal = 'unknown';
  }
  // ppg-s1 (AC5): per-status counts previously duplicated here are now
  // shown once, with real counts, on the health-filter chip bar inside
  // _renderConsolidatedFeaturesSection -- this line keeps only its own
  // single derived label.
  var healthHtml = healthCounts
    ? '<div style="margin-top:12px;font-size:13px"><span style="font-weight:600;color:' + HEALTH_COLORS[overallSignal] + '">Overall: ' + _escapeHtml(HEALTH_LABELS[overallSignal]) + '</span></div>'
    // pdt-s3 (AC3): no rollup data at all -- show an honest Unknown Overall
    // line rather than silently omitting it entirely.
    : '<div style="margin-top:12px;font-size:13px"><span style="font-weight:600;color:' + HEALTH_COLORS.unknown + '">Overall: ' + HEALTH_LABELS.unknown + '</span></div>';
  var testCoverage = (rollupRow && rollupRow.test_coverage) ? _parseJsonbField(rollupRow.test_coverage, null) : null;
  var coverageHtml;
  if (!testCoverage || testCoverage.noData || !Array.isArray(testCoverage.perFeature)) {
    coverageHtml = '<div style="margin-top:12px;font-size:13px;color:var(--muted)">Test coverage: No test data yet</div>';
  } else {
    coverageHtml =
      '<div style="margin-top:12px;font-size:13px">' +
        '<div>Test coverage: <strong>' + _escapeHtml(String(testCoverage.blendedPercentage)) + '%</strong></div>' +
      '</div>';
  }
  var acCoverage = (rollupRow && rollupRow.ac_coverage) ? _parseJsonbField(rollupRow.ac_coverage, null) : null;
  var acCoverageHtml;
  if (!acCoverage || acCoverage.noData) {
    acCoverageHtml = '<div style="margin-top:8px;font-size:13px;color:var(--muted)">AC coverage: No AC data yet</div>';
  } else {
    acCoverageHtml = '<div style="margin-top:8px;font-size:13px">AC coverage: <strong>' + _escapeHtml(String(acCoverage.blendedPercentage)) + '%</strong></div>';
  }
  var taxonomy = (rollupRow && rollupRow.taxonomy) ? _parseJsonbField(rollupRow.taxonomy, null) : null;

  // a4 (AC2) -- match each item to a real per-feature health value (A3's
  // healthCounts.perFeature, keyed by feature.slug) and a real per-story
  // test-coverage percentage (testCoverage.perFeature, keyed by story slug).
  // No match falls back to 'unknown' health / an honest "No test data yet"
  // label -- never a fabricated value.
  var healthBySlug = {};
  // pflx-s4: same source array, same key, as healthBySlug -- a real
  // per-feature pipeline stage, used to fill in item.stage for taxonomy-only
  // items (mergeFeatureSources never sets .stage for those). Only real,
  // truthy stage values are recorded -- never overwrite with undefined.
  var stageBySlug = {};
  if (healthCounts && Array.isArray(healthCounts.perFeature)) {
    healthCounts.perFeature.forEach(function(hf) {
      healthBySlug[hf.slug] = hf.health;
      if (hf.stage) { stageBySlug[hf.slug] = hf.stage; }
    });
  }
  var coverageBySlug = {};
  if (testCoverage && Array.isArray(testCoverage.perFeature)) {
    testCoverage.perFeature.forEach(function(cf) { coverageBySlug[cf.slug] = cf.percentage; });
  }

  // pvc-s1 (AC1-AC3) -- merge taxonomy (real, GitHub-synced features) and
  // journeys (in-flight features, possibly not yet synced) into ONE item
  // list, deduplicated by feature_slug, then enrich every item with real
  // health/coverage/module-assignment -- replacing the two separate
  // "grouped by module" sections tmc-s1 and a4 each rendered independently.
  var mergedItems = _productRollup.mergeFeatureSources(taxonomy, features).map(function(item) {
    // shb-s1: healthBySlug is keyed by feature-slug (computeHealthCounts is
    // feature-granularity only). An epic-nested story item's own .slug is a
    // story slug, not a feature slug -- it never matches directly, so look
    // up via the parent feature's slug (item.featureSlug) first, falling
    // back to item.slug for items that ARE already feature-level (the
    // ungrouped-taxonomy and journey-sourced cases, unchanged from before).
    var healthLookupKey = item.featureSlug || item.slug;
    var realHealth = healthBySlug.hasOwnProperty(healthLookupKey) ? healthBySlug[healthLookupKey] : 'unknown';
    // pflx-s4: item.stage is already correctly populated for journey-sourced
    // items (real-time, can be more current than pipeline-state.json) -- it
    // always wins. Only fall back to the feature-level pipeline-state lookup
    // when item.stage is genuinely absent (the taxonomy-only case). Absence
    // of any match stays undefined -- never treated as done.
    var realStage = item.stage || (stageBySlug.hasOwnProperty(healthLookupKey) ? stageBySlug[healthLookupKey] : undefined);
    var pct = coverageBySlug.hasOwnProperty(item.slug) ? coverageBySlug[item.slug] : null;
    // fps-s1: only the 'unknown' case (no real test/DoD signal at all) gets
    // a stage/artefact-count progress proxy instead of the bare "No test
    // data yet" -- a real health value with no pct is left completely
    // unchanged (AC5).
    var coverageLabel = (pct === null || pct === undefined)
      ? (realHealth === 'unknown' ? _unknownHealthCoverageLabel(item, artefactCountsByJourneyId) : 'No test data yet')
      : (pct + '%');
    return Object.assign({}, item, {
      health: realHealth,
      stage: realStage,
      coverageLabel: coverageLabel,
      moduleId: featureModuleAssignments.hasOwnProperty(item.slug) ? featureModuleAssignments[item.slug] : null
    });
  });

  // ppg-s1: pdt-s2's own separate triage-strip block (Blocked/Warning
  // counts, clickable) removed -- its exact function is now served by the
  // health-filter chip bar inside _renderConsolidatedFeaturesSection,
  // which now carries real counts (AC4) and, after this story's own Task 1,
  // renders on every product page regardless of module count.
  var featuresSectionHtml = _renderConsolidatedFeaturesSection(mergedItems, modules, taxonomy, productId, csrfToken, healthCounts, sessionOriginByJourneyId, decisionsReactiveItems, incidents, podContext, deferredItems);
  var scaleGaugeHtml = _renderScaleGauge(features, modules, taxonomy);

  var syncedAtLabel = rollupRow ? _syncFreshness.formatSyncedAt(rollupRow.synced_at) : _syncFreshness.formatSyncedAt(null);
  var dodCountsHtml = rollupRow
    ? Object.entries(_parseJsonbField(rollupRow.dod_status_counts, {})).map(function(entry) {
        return _escapeHtml(entry[0]) + ': ' + _escapeHtml(String(entry[1]));
      }).join(' &middot; ')
    : '';
  var refreshLabel = isSyncing ? 'Syncing…' : 'Refresh';
  var refreshDisabledAttr = isSyncing ? ' disabled' : '';
  var freshnessHtml =
    '<div style="margin-top:12px;display:flex;align-items:center;gap:10px;font-size:13px;color:var(--muted)">' +
      '<span id="psh-sync-label">' + _escapeHtml(syncedAtLabel) + (dodCountsHtml ? ' &middot; ' + dodCountsHtml : '') + '</span>' +
      '<button type="button" id="psh-refresh-btn" onclick="pshTriggerSync(\'' + _escapeHtml(productId) + '\')"' + refreshDisabledAttr + ' style="padding:4px 10px;border:1px solid var(--line);border-radius:5px;background:none;font-size:12px;cursor:pointer;color:var(--ink)">' + _escapeHtml(refreshLabel) + '</button>' +
    '</div>';
  var repoHtml = '';
  if (!repoOwner || !repoName) {
    // mtrr-s2: the picker (operator's own accessible repos, via GitHub
    // OAuth) is the PRIMARY connect path (AC1) when it loaded successfully
    // and returned at least one repo. The manual owner/repo URL-entry
    // fields (rpc-s1's original "Connect existing" fields) always remain
    // in the markup as the mandatory fallback (AC3) -- visible by default
    // when the picker isn't available/failed, or reachable via a secondary
    // "Enter a repo URL instead" link when the picker succeeded.
    var pickerOk = !!(repoPickerResult && repoPickerResult.ok && Array.isArray(repoPickerResult.repos) && repoPickerResult.repos.length > 0);
    var pickerFailed = !!(repoPickerResult && repoPickerResult.ok === false);

    var repoListItemsHtml = pickerOk
      ? repoPickerResult.repos.map(function(r) {
          var owner = _escapeHtml(r.owner);
          var name = _escapeHtml(r.name);
          var fullName = _escapeHtml(r.fullName || (r.owner + '/' + r.name));
          return '<li class="rpc-repo-item" data-fullname="' + fullName.toLowerCase() + '" style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 10px;border-bottom:1px solid var(--line)">' +
            '<span style="font-size:13px">' + fullName + '</span>' +
            '<button type="button" onclick="rpcSelectRepo(\'' + _escapeHtml(productId) + '\',\'' + owner + '\',\'' + name + '\')" style="padding:6px 10px;background:var(--accent);color:#fff;border:none;border-radius:4px;font-size:12px;cursor:pointer;white-space:nowrap">Select</button>' +
          '</li>';
        }).join('')
      : '';

    var fallbackMessageHtml = pickerFailed
      ? '<p role="status" style="margin:0 0 10px;font-size:12px;color:var(--muted)">' + _escapeHtml(repoPickerResult.message) + '</p>'
      : '';

    var manualPanelHtml =
      '<div id="rpc-connect-panel" style="display:' + (pickerOk ? 'none' : 'block') + '">' +
        fallbackMessageHtml +
        '<label style="display:flex;flex-direction:column;gap:6px;font-size:13px">Repository owner<input id="rpc-connect-owner" type="text" placeholder="github-username" aria-label="Repository owner" style="padding:8px 10px;border:1px solid var(--line);border-radius:4px;font-size:13px;background:var(--surface);color:var(--ink)"></label>' +
        '<label style="display:flex;flex-direction:column;gap:6px;font-size:13px">Repository name<input id="rpc-connect-repo" type="text" placeholder="repo-name" aria-label="Repository name" style="padding:8px 10px;border:1px solid var(--line);border-radius:4px;font-size:13px;background:var(--surface);color:var(--ink)"></label>' +
        '<button type="button" onclick="rpcSubmitConnect(\'' + _escapeHtml(productId) + '\')" style="padding:8px 12px;background:var(--accent);color:#fff;border:none;border-radius:4px;font-size:13px;cursor:pointer">Connect</button>' +
      '</div>';

    var pickerPanelHtml = pickerOk
      ? '<div id="rpc-picker-panel">' +
          '<label style="display:flex;flex-direction:column;gap:6px;font-size:13px" for="rpc-picker-search">Search your repos' +
            '<input id="rpc-picker-search" type="text" placeholder="Filter by owner or repo name..." aria-label="Search your GitHub repos" oninput="rpcFilterRepoPicker()" style="padding:8px 10px;border:1px solid var(--line);border-radius:4px;font-size:13px;background:var(--surface);color:var(--ink)">' +
          '</label>' +
          '<ul id="rpc-picker-list" role="listbox" aria-label="Your accessible GitHub repositories" style="list-style:none;margin:10px 0 0;padding:0;max-height:260px;overflow-y:auto;border:1px solid var(--line);border-radius:4px">' +
            repoListItemsHtml +
          '</ul>' +
          '<p id="rpc-picker-empty" role="status" style="display:none;margin:10px 0 0;font-size:12px;color:var(--muted)">No repos match your search.</p>' +
          '<button type="button" onclick="rpcShowConnectForm()" style="margin-top:10px;padding:6px 10px;background:none;border:1px solid var(--line);border-radius:4px;font-size:12px;cursor:pointer;color:var(--ink)">Enter a repo URL instead</button>' +
        '</div>'
      : '';

    repoHtml =
      '<div style="margin-top:16px;padding:12px;background:var(--surface);border:1px solid var(--line);border-radius:6px">' +
        '<h3 style="margin:0 0 12px;font-size:14px">Connect GitHub repo</h3>' +
        '<form id="rpc-repo-form" style="display:flex;flex-direction:column;gap:12px">' +
          '<div style="display:flex;gap:10px">' +
            '<button type="button" id="rpc-btn-create" onclick="rpcShowCreateForm()" style="flex:1;padding:10px;background:var(--accent);color:#fff;border:none;border-radius:6px;font-size:13px;font-weight:500;cursor:pointer">Create new repo</button>' +
          '</div>' +
          '<div id="rpc-create-panel" style="display:none">' +
            '<label style="display:flex;flex-direction:column;gap:6px;font-size:13px">New repo name<input id="rpc-create-name" type="text" placeholder="my-repo" aria-label="New repo name" style="padding:8px 10px;border:1px solid var(--line);border-radius:4px;font-size:13px;background:var(--surface);color:var(--ink)"></label>' +
            '<button type="button" onclick="rpcSubmitCreate(\'' + _escapeHtml(productId) + '\')" style="padding:8px 12px;background:var(--accent);color:#fff;border:none;border-radius:4px;font-size:13px;cursor:pointer">Create</button>' +
          '</div>' +
          pickerPanelHtml +
          manualPanelHtml +
        '</form>' +
      '</div>';
  } else {
    repoHtml =
      '<div style="margin-top:16px;padding:12px;background:var(--surface);border:1px solid var(--line);border-radius:6px">' +
        '<div style="font-size:13px;color:var(--muted)">GitHub repository</div>' +
        '<div style="margin-top:4px;font-size:14px;font-weight:500">' + _escapeHtml(repoOwner) + ' / ' + _escapeHtml(repoName) + '</div>' +
      '</div>';
  }
  // ep1-s2 -- "Pod & Team" section: a name display + "Set default pod"
  // button + a hidden picker (select + Confirm/Cancel) + an error
  // paragraph. Renders "No default pod set." when defaultPod is falsy --
  // this keeps the new trailing _renderProductView parameter purely
  // additive for every existing call site that doesn't pass it.
  var podSectionHtml =
    '<div class="pod-team-section" id="pod-team-section">' +
      '<h3>Pod &amp; Team</h3>' +
      (defaultPod
        ? '<p id="default-pod-display" aria-live="polite">Default pod: ' + _escapeHtml(defaultPod.podName) + ' (' + _escapeHtml(String(defaultPod.memberCount)) + ' members)</p>'
        : '<p id="default-pod-display" aria-live="polite">No default pod set.</p>') +
      '<button id="set-default-pod-btn" type="button">Set default pod</button>' +
      '<div id="set-default-pod-picker" style="display:none;">' +
        '<select id="default-pod-select" aria-label="Choose a pod"></select>' +
        '<button id="confirm-default-pod-btn" type="button">Confirm</button>' +
        '<button id="cancel-default-pod-btn" type="button">Cancel</button>' +
        '<p id="default-pod-error" role="alert" style="display:none;color:#a4262c;"></p>' +
      '</div>' +
    '</div>';
  // ep1-s2 -- AJAX set-default-pod flow: populate the picker from /api/pods
  // on "Set default pod", then POST to /products/:id/set-default-pod on
  // Confirm, updating #default-pod-display in place (no page refresh, per
  // NFR-UI-1). The CSRF token is embedded the same way _renderModulesManagement
  // does it (see the 'var csrfToken=' + JSON.stringify(csrfToken) pattern
  // at this file's line ~900) -- the fetch body below references the
  // resulting in-page JS variable `csrfToken`, not the outer Node.js
  // parameter of the same name.
  var podScriptHtml =
    '<script>' +
    '(function() {' +
      'var csrfToken=' + JSON.stringify(csrfToken) + ';' +
      'var btn = document.getElementById("set-default-pod-btn");' +
      'var picker = document.getElementById("set-default-pod-picker");' +
      'var select = document.getElementById("default-pod-select");' +
      'var confirmBtn = document.getElementById("confirm-default-pod-btn");' +
      'var cancelBtn = document.getElementById("cancel-default-pod-btn");' +
      'var errorEl = document.getElementById("default-pod-error");' +
      'var displayEl = document.getElementById("default-pod-display");' +
      'btn.onclick = function() {' +
        'picker.style.display = "block";' +
        'errorEl.style.display = "none";' +
        'fetch("/api/pods").then(function(r) { return r.json(); }).then(function(data) {' +
          'select.innerHTML = "";' +
          '(data.pods || []).forEach(function(p) {' +
            'var opt = document.createElement("option");' +
            'opt.value = p.pod_id; opt.textContent = p.name;' +
            'select.appendChild(opt);' +
          '});' +
        '}).catch(function() {' +
          'errorEl.textContent = "Could not load pods — try again.";' +
          'errorEl.style.display = "block";' +
        '});' +
      '};' +
      'cancelBtn.onclick = function() { picker.style.display = "none"; };' +
      'confirmBtn.onclick = function() {' +
        'fetch("' + '/products/' + _escapeHtml(productId) + '/set-default-pod", {' +
          'method: "POST",' +
          'headers: { "Content-Type": "application/json" },' +
          'body: JSON.stringify({ podId: select.value, _csrf: csrfToken })' +
        '}).then(function(r) { return r.json().then(function(body) { return { status: r.status, body: body }; }); })' +
          '.then(function(result) {' +
            'if (result.status !== 200) {' +
              'errorEl.textContent = result.body.error;' +
              'errorEl.style.display = "block";' +
              'return;' +
            '}' +
            'displayEl.textContent = "Default pod: " + result.body.podName + " (" + result.body.memberCount + " members)";' +
            'picker.style.display = "none";' +
          '}).catch(function() {' +
            'errorEl.textContent = "Network error — try again.";' +
            'errorEl.style.display = "block";' +
          '});' +
      '};' +
    '})();' +
    '<\/script>';
  var body = '<div style="max-width:720px">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px">' +
      '<div>' +
        '<div style="font-size:12px;color:var(--muted);margin-bottom:4px"><a href="/dashboard" style="color:var(--muted);text-decoration:none">Products</a> ›</div>' +
        '<h1 style="margin:0;font-size:24px">' + _escapeHtml(productName) + '</h1>' +
      '</div>' +
      '<div style="display:flex;gap:10px">' +
        '<button type="button" onclick="pshConfirmDeleteProduct(\'' + _escapeHtml(productId) + '\')" style="padding:8px 14px;border:1px solid #ef4444;border-radius:6px;background:none;color:#ef4444;font-size:13px;cursor:pointer">Delete product</button>' +
        '<a href="/products/' + _escapeHtml(productId) + '/kanban" style="padding:8px 14px;border:1px solid var(--line);border-radius:6px;text-decoration:none;font-size:13px;color:var(--ink)">Kanban</a>' +
        '<a href="/products/' + _escapeHtml(productId) + '/roadmap" style="padding:8px 14px;border:1px solid var(--line);border-radius:6px;text-decoration:none;font-size:13px;color:var(--ink)">Roadmap</a>' +
        '<a href="/products/' + _escapeHtml(productId) + '/guardrails" style="padding:8px 14px;border:1px solid var(--line);border-radius:6px;text-decoration:none;font-size:13px;color:var(--ink)">Standards</a>' +
        // ep4-s2 -- omitted entirely (not disabled/placeholder) when the
        // product has no associated customer journey (AC3).
        (firstJourneyId
          ? '<a href="/journeys/' + _escapeHtml(firstJourneyId) + '" style="padding:8px 14px;border:1px solid var(--line);border-radius:6px;text-decoration:none;font-size:13px;color:var(--ink)">View journey</a>'
          : '') +
        '<div style="position:relative">' +
          '<button type="button" id="psh-new-feature-btn" onclick="pshToggleNewFeaturePanel()" style="padding:8px 16px;background:var(--accent);color:#fff;border:none;border-radius:6px;font-size:13px;font-weight:500;cursor:pointer">New feature</button>' +
          '<div id="psh-new-feature-panel" style="display:none;position:absolute;right:0;top:calc(100% + 6px);z-index:20;background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:16px;min-width:290px;box-shadow:0 4px 14px rgba(0,0,0,.12)">' +
            '<form method="POST" action="/products/' + _escapeHtml(productId) + '/features" style="margin:0">' +
              _csrf.csrfField(csrfToken) +
              // fdn-s1: optional at creation -- the "Rough idea" path is
              // explicitly for exploring before anything is named; renaming
              // stays available anytime afterward (see decisions.md).
              '<label style="display:block;font-size:13px;font-weight:600;margin-bottom:6px" for="psh-new-feature-name">Name (optional)</label>' +
              '<input type="text" id="psh-new-feature-name" name="displayName" placeholder="e.g. Checkout redesign" style="width:100%;box-sizing:border-box;padding:7px 10px;border:1px solid var(--line);border-radius:6px;font-size:13px;margin-bottom:14px;background:var(--surface);color:var(--ink)">' +
              '<div style="font-size:13px;font-weight:600;margin-bottom:10px">Where are you starting from?</div>' +
              '<label style="display:flex;align-items:baseline;gap:8px;font-size:13px;margin-bottom:8px;cursor:pointer;line-height:1.5"><input type="radio" name="startSkill" value="ideate"> Rough idea — explore the opportunity space first</label>' +
              '<label style="display:flex;align-items:baseline;gap:8px;font-size:13px;margin-bottom:14px;cursor:pointer;line-height:1.5"><input type="radio" name="startSkill" value="discovery" checked> Formed idea — jump straight to discovery</label>' +
              '<button type="submit" style="width:100%;padding:8px 12px;background:var(--accent);color:#fff;border:none;border-radius:6px;font-size:13px;font-weight:500;cursor:pointer">Start &#8594;</button>' +
            '</form>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>' +
    podSectionHtml +
    freshnessHtml +
    repoHtml +
    healthHtml +
    coverageHtml +
    acCoverageHtml +
    scaleGaugeHtml +
    (features.length > 1 ? _renderModulesManagement(productId, modules, csrfToken) : '') +
    featuresSectionHtml +
    '<script>' +
    'function pshConfirmDeleteProduct(id){' +
      'swConfirm({' +
        'title:"Delete this product?",' +
        'message:"This permanently removes it from Skills Platform, including its journeys. Your GitHub repository will NOT be deleted — this only removes the product from Skills Platform, the repo and its history are untouched.",' +
        'confirmLabel:"Delete product",danger:true' +
      '}).then(function(ok){' +
        'if(!ok)return;' +
        'fetch(\'/products/\'+id,{method:\'DELETE\'}).then(function(r){' +
          'if(r.ok){window.location.href=\'/dashboard\';}' +
          'else{swToast(\'Failed to delete product\',\'error\');}' +
        '}).catch(function(){swToast(\'Failed to delete product. Please try again.\',\'error\');});' +
      '});' +
    '}' +
    'async function pshRenameFeature(journeyId,currentName){' +
      'var name=await swPrompt({title:"Rename feature",message:"Leave the name empty to go back to the default.",label:"Feature name",value:currentName||"",required:false,confirmLabel:"Save name"});' +
      'if(name===null)return;' +
      'try{' +
        'var r=await fetch(\'/api/journey/\'+journeyId+\'/display-name\',{method:\'PUT\',headers:{\'Content-Type\':\'application/json\'},body:JSON.stringify({displayName:name})});' +
        'if(r.ok){window.location.reload();}' +
        'else{swToast(\'Failed to rename feature\',\'error\');}' +
      '}catch(e){swToast(\'Failed to rename feature. Please try again.\',\'error\');}' +
    '}' +
    'async function pshTriggerSync(id){' +
      'var btn=document.getElementById(\'psh-refresh-btn\');' +
      'btn.disabled=true;btn.textContent=\'Syncing…\';' +
      'try{' +
        'var r=await fetch(\'/products/\'+id+\'/sync\',{method:\'POST\'});' +
        'if(!r.ok){var j=await r.json().catch(function(){return {};});swToast(j.error||\'Sync failed\',\'error\');btn.disabled=false;btn.textContent=\'Refresh\';return;}' +
        'var pshPoll=function(){' +
          'fetch(\'/products/\'+id+\'/sync/status\').then(function(sr){return sr.json();}).then(function(sj){' +
            'if(sj.inProgress){setTimeout(pshPoll,3000);}' +
            'else{window.location.reload();}' +
          '}).catch(function(){setTimeout(pshPoll,3000);});' +
        '};' +
        'setTimeout(pshPoll,3000);' +
      '}catch(e){swToast(\'Sync failed. Please try again.\',\'error\');btn.disabled=false;btn.textContent=\'Refresh\';}' +
    '}' +
    'function pshToggleNewFeaturePanel(){var p=document.getElementById("psh-new-feature-panel");p.style.display=(p.style.display==="none"||!p.style.display)?"block":"none";}' +
    'function rpcShowCreateForm(){document.getElementById("rpc-create-panel").style.display="block";document.getElementById("rpc-connect-panel").style.display="none";var pp=document.getElementById("rpc-picker-panel");if(pp){pp.style.display="none";}}' +
    'function rpcShowConnectForm(){document.getElementById("rpc-connect-panel").style.display="block";document.getElementById("rpc-create-panel").style.display="none";}' +
    'async function rpcSubmitCreate(productId){var name=document.getElementById("rpc-create-name").value.trim();if(!name){swToast("Repo name required","error");return;}try{var r=await fetch("/products/"+productId+"/repo/create",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:name})});if(r.ok){window.location.reload();}else{var j=await r.json().catch(function(){return {};});swToast(j.error||"Could not create repository","error");}}catch(e){swToast("Could not create repository. Please try again.","error");}}' +
    'async function rpcSubmitConnect(productId){var owner=document.getElementById("rpc-connect-owner").value.trim();var repo=document.getElementById("rpc-connect-repo").value.trim();if(!owner||!repo){swToast("Owner and repo required","error");return;}try{var r=await fetch("/products/"+productId,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({owner:owner,repo:repo})});if(r.ok){window.location.reload();}else{var j=await r.json().catch(function(){return {};});swToast(j.error||"Could not connect repository","error");}}catch(e){swToast("Could not connect repository. Please try again.","error");}}' +
    'function rpcFilterRepoPicker(){var q=document.getElementById("rpc-picker-search").value.trim().toLowerCase();var items=document.querySelectorAll("#rpc-picker-list .rpc-repo-item");var anyVisible=false;items.forEach(function(li){var match=!q||li.getAttribute("data-fullname").indexOf(q)!==-1;li.style.display=match?"flex":"none";if(match){anyVisible=true;}});var empty=document.getElementById("rpc-picker-empty");if(empty){empty.style.display=anyVisible?"none":"block";}}' +
    'async function rpcSelectRepo(productId,owner,repo){try{var r=await fetch("/products/"+productId,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({owner:owner,repo:repo})});if(r.ok){window.location.reload();}else{var j=await r.json().catch(function(){return {};});swToast(j.error||"Could not select repository","error");}}catch(e){swToast("Could not select repository. Please try again.","error");}}' +
    '<\/script>' +
    podScriptHtml +
  '</div>';
  return _htmlShell.renderShell({
    title: productName,
    bodyContent: body,
    user: { login: login },
    active: 'dashboard',
    products: navProducts,
    activeProductId: productId,
    noProductJourneyCount: noProductJourneyCount,
    isAdmin: isAdmin
  });
}

/**
 * a5 -- renders the Roadmap tab: discovery-only and ideate-only feature
 * folders with no pipeline-state.json entry yet. Stage pills always carry a
 * text label alongside their colour class (NFR-Accessibility -- never
 * colour-only), reusing the existing sw-pill classes from html-shell.js.
 */
function _renderRoadmapTab(productName, productId, login, roadmapEntries, isAdmin, navProducts, noProductJourneyCount) {
  var listHtml = roadmapEntries.length === 0
    ? '<p style="color:var(--muted);font-size:14px">Nothing in early-stage discovery right now</p>'
    : '<ul class="sw-list">' +
        roadmapEntries.map(function(e) {
          var pillClass = e.stage === 'Ideate only' ? 'sw-pill sw-pill--neutral' : 'sw-pill sw-pill--accent';
          return '<li>' +
            '<div style="flex:1">' +
              '<div style="font-size:14px;font-weight:500">' + _escapeHtml(e.title) + '</div>' +
              (e.date ? '<div style="font-size:12px;color:var(--muted);margin-top:2px">' + _escapeHtml(e.date) + '</div>' : '') +
            '</div>' +
            '<span class="' + pillClass + '">' + _escapeHtml(e.stage) + '</span>' +
          '</li>';
        }).join('') +
      '</ul>';
  var body = '<div style="max-width:720px">' +
    '<div style="margin-bottom:24px">' +
      '<div style="font-size:12px;color:var(--muted);margin-bottom:4px"><a href="/products/' + _escapeHtml(productId) + '" style="color:var(--muted);text-decoration:none">' + _escapeHtml(productName) + '</a> &rsaquo;</div>' +
      '<h1 style="margin:0;font-size:24px">Roadmap</h1>' +
    '</div>' +
    listHtml +
  '</div>';
  return _htmlShell.renderShell({ title: 'Roadmap', bodyContent: body, user: { login: login }, active: 'dashboard', crumbs: [productName, 'Roadmap'], isAdmin: isAdmin, products: navProducts, activeProductId: productId, noProductJourneyCount: noProductJourneyCount });
}

/**
 * a5 -- GET /products/:id/roadmap: read-only scan of artefacts/ for
 * discovery-only and ideate-only work with no pipeline-state.json entry
 * yet. Reads the connected repo's local disk directly at render time (same
 * local-disk pattern as handlePostProductFeature's repoRoot usage) -- this
 * does NOT build the sync/cache pipeline (a new product_rollups column via
 * an extended /product-sync), which is explicitly deferred per discovery's
 * Out of Scope and this story's Architecture Constraints. Never writes to
 * any artefact file.
 */
async function handleGetProductRoadmap(req, res, _next, pool) {
  var _pool = pool;
  var productId = req.params && req.params.id;
  var tenantId = req.session && req.session.tenantId;
  var login = req.session && req.session.login;
  var isAdmin = !!(req.session && isEffectivelyAdmin(req.session));

  var prodRow = (await _pool.query(
    'SELECT name, tenant_id FROM products WHERE product_id = $1',
    [productId]
  )).rows[0];
  if (!prodRow || prodRow.tenant_id !== tenantId) {
    if (res.status) { res.status(404).json({ error: 'not found' }); }
    else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' })); }
    return;
  }

  var repoRoot = _repoRootAdapter.getRepoRoot(req);
  var artefactsDir = require('path').join(repoRoot, 'artefacts');
  var pipelineStatePath = require('path').join(repoRoot, '.github', 'pipeline-state.json');
  var pipelineState;
  try {
    pipelineState = JSON.parse(require('fs').readFileSync(pipelineStatePath, 'utf8'));
  } catch (_) {
    pipelineState = { features: [] };
  }

  // rps-s1: scanRoadmapArtefacts scans the whole repo-wide artefacts/
  // directory with no product awareness -- cross-reference each candidate
  // slug against the journeys table's own product_id column (already
  // correctly populated by jrf-s2's fix) so a roadmap only ever shows
  // entries that actually belong to the product being viewed. Fails closed:
  // on any lookup error, slugsForThisProduct stays empty and the roadmap
  // renders its existing empty state, never falling back to the old
  // unscoped "show everything" behaviour.
  var slugsForThisProduct = {};
  try {
    var journeySlugRows = (await _pool.query(
      'SELECT feature_slug FROM journeys WHERE product_id = $1',
      [productId]
    )).rows;
    journeySlugRows.forEach(function(r) { slugsForThisProduct[r.feature_slug] = true; });
  } catch (_) {
    // fail closed -- see comment above
  }

  // sarm-s2a: a folder whose feature is only in the archive file is registered too, not early-stage work.
  // Only the slugs of this product's journeys can reach the list below, so only those are looked up.
  var trackedSlugs = {};
  ((pipelineState && pipelineState.features) || []).forEach(function(f) { if (f && f.slug) trackedSlugs[f.slug] = true; });
  var archivedRegistered = [];
  Object.keys(slugsForThisProduct).forEach(function(s) {
    if (trackedSlugs[s]) return;
    try {
      var hit = _stateLookup.findFeature(repoRoot, s);
      if (hit && hit.feature && hit.feature.slug === s) archivedRegistered.push({ slug: s });
    } catch (_) { /* a miss */ }
  });
  if (archivedRegistered.length) {
    pipelineState = Object.assign({}, pipelineState, { features: ((pipelineState && pipelineState.features) || []).concat(archivedRegistered) });
  }

  var roadmapEntries = _roadmapScan.scanRoadmapArtefacts(artefactsDir, pipelineState)
    .filter(function(e) { return !!slugsForThisProduct[e.slug]; });

  if (res.json) {
    res.json({ roadmap: roadmapEntries });
  } else {
    var navSummary = await getProductsNavSummary(_pool, tenantId);
    var html = _renderRoadmapTab(prodRow.name, productId, login, roadmapEntries, isAdmin, navSummary.products, navSummary.noProductJourneyCount);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  }
}

/**
 * wugs-s2 — fetches a single repo path (file or folder) for the
 * guardrails/standards view, isolating failures per-piece (AC4) rather
 * than letting one GitHub API error crash the whole page render.
 * @returns {Promise<{status: 'ok'|'empty'|'error', value: (string|Array|null), errorMessage: (string|null)}>}
 */
async function _fetchGuardrailsSectionPiece(owner, repo, path, token) {
  try {
    var value = await _artefactFetcher.fetchRepoPath(owner, repo, path, token);
    return { status: 'ok', value: value, errorMessage: null };
  } catch (e) {
    if (e instanceof _artefactFetcher.ArtefactNotFoundError) {
      return { status: 'empty', value: null, errorMessage: null };
    }
    return { status: 'error', value: null, errorMessage: (e && e.message) || 'Unknown error' };
  }
}

/**
 * wugs-s3 review fix — shared ok/empty/error status-branch renderer for a
 * single guardrails/standards "piece". Extracted because
 * _renderGuardrailsSection (product-level) and _renderOrgGuardrailsSection
 * (org-level) each had their own near-identical copy of this three-state
 * branching, once for the guardrails piece and once for the standards
 * piece, for 4 duplicated blocks total.
 *
 * The guardrails piece uses the default `<pre>` rendering (ok branch).
 * The standards piece's 'ok' branch renders a structurally different
 * `<ul>` (product-level entries carry a per-row Edit link, org-level
 * entries are plain names) — callers pass `opts.renderOk` to keep that
 * bit bespoke while still sharing the empty/error branches here.
 * @param {{status: 'ok'|'empty'|'error', value: *, errorMessage: (string|null)}} piece
 * @param {{contentClass: (string|undefined), emptyClass: string, emptyText: string, errorClass: string, errorPrefix: string, renderOk: (function(*): string)=}} opts
 * @returns {string}
 */
function _renderPieceContent(piece, opts) {
  if (piece.status === 'ok') {
    return opts.renderOk
      ? opts.renderOk(piece.value)
      : '<pre class="' + opts.contentClass + '" style="white-space:pre-wrap;font-family:inherit;font-size:14px;background:var(--surface);padding:16px;border-radius:8px;border:1px solid var(--line)">' + _escapeHtml(piece.value) + '</pre>';
  } else if (piece.status === 'empty') {
    return '<p class="' + opts.emptyClass + '" style="color:var(--muted);font-size:14px">' + opts.emptyText + '</p>';
  }
  return '<p class="' + opts.errorClass + '" style="color:var(--danger,#c0392b);font-size:14px">' + opts.errorPrefix + _escapeHtml(piece.errorMessage) + '</p>';
}

/**
 * wugs-s3 — looks up the tenant's designated org-level repo, if any.
 * @returns {Promise<{repo_owner: string, repo_name: string}|null>}
 */
async function _fetchOrgRepoRow(pool, tenantId) {
  var row = (await pool.query(
    'SELECT repo_owner, repo_name FROM tenant_org_repo WHERE tenant_id = $1',
    [tenantId]
  )).rows[0];
  return row || null;
}

/**
 * Shared shell markup for a "heading + explanatory paragraph + single
 * action" prompt box. Used by both _renderOrgGuardrailsSection's !orgRow
 * branch (wugs-s3) and _renderNoConnectedRepoPrompt (wugs-s4) — the two
 * share identical container/heading/paragraph styling and differ only in
 * their action content (a form vs. a link). `extraContainerStyle` lets
 * callers prepend additional container CSS (e.g. margin) ahead of the
 * shared padding/border/radius declarations, matching each caller's
 * pre-existing exact style string.
 */
function _renderPromptBox(sectionClass, extraContainerStyle, title, message, actionHtml) {
  return '<div class="' + sectionClass + '" style="' + extraContainerStyle + 'padding:16px;border:1px dashed var(--line);border-radius:8px">' +
    '<h2 style="font-size:18px;margin:0 0 8px">' + title + '</h2>' +
    '<p style="color:var(--muted);font-size:14px;margin:0 0 12px">' + message + '</p>' +
    actionHtml +
  '</div>';
}

/**
 * wugs-s3 — org-level guardrails/standards section. Mirrors
 * _renderGuardrailsSection's ok/empty/error piece states, plus a fourth
 * state on top: no org repo designated at all (AC3) renders an explicit
 * prompt instead of attempting any fetch.
 */
function _renderOrgGuardrailsSection(orgRow, guardrailsPiece, standardsPiece) {
  if (!orgRow) {
    return _renderPromptBox(
      'gv-org-section',
      'margin-bottom:32px;',
      'Organisation guardrails &amp; standards',
      'No org repo designated yet — designate one to share guardrails/standards across every product in your organisation.',
      '<form method="POST" action="/settings/org-repo" style="display:flex;gap:8px;align-items:center">' +
        '<label for="org-repo-owner" style="font-size:13px;color:var(--muted)">Owner</label>' +
        '<input id="org-repo-owner" type="text" name="repo_owner" placeholder="owner" style="font-family:inherit;font-size:13px;padding:6px 10px;border-radius:6px;border:1px solid var(--line)">' +
        '<label for="org-repo-name" style="font-size:13px;color:var(--muted)">Repo</label>' +
        '<input id="org-repo-name" type="text" name="repo_name" placeholder="repo" style="font-family:inherit;font-size:13px;padding:6px 10px;border-radius:6px;border:1px solid var(--line)">' +
        '<button type="submit" style="padding:6px 12px;border-radius:6px;border:none;background:var(--accent);color:#fff;font-size:13px;cursor:pointer">Designate</button>' +
      '</form>'
    );
  }

  var guardrailsHtml = _renderPieceContent(guardrailsPiece, {
    contentClass: 'gv-org-guardrails-content',
    emptyClass: 'gv-org-guardrails-empty',
    emptyText: 'No architecture-guardrails.md found in the org repo.',
    errorClass: 'gv-org-guardrails-error',
    errorPrefix: 'Could not load org architecture-guardrails.md: '
  });

  var standardsHtml = _renderPieceContent(standardsPiece, {
    emptyClass: 'gv-org-standards-empty',
    emptyText: 'No standards found in the org repo.',
    errorClass: 'gv-org-standards-error',
    errorPrefix: 'Could not load org standards/: ',
    renderOk: function (value) {
      var entries = Array.isArray(value) ? value : [];
      return entries.length === 0
        ? '<p class="gv-org-standards-empty" style="color:var(--muted);font-size:14px">No standards found in the org repo.</p>'
        : '<ul class="gv-org-standards-list">' + entries.map(function (e) {
            return '<li>' + _escapeHtml(e.name) + '</li>';
          }).join('') + '</ul>';
    }
  });

  return '<div class="gv-org-section" style="margin-bottom:32px">' +
    '<h2 style="font-size:18px;margin:0 0 12px">Organisation guardrails</h2>' +
    guardrailsHtml +
    '<h2 style="font-size:18px;margin:24px 0 12px">Organisation standards</h2>' +
    standardsHtml +
  '</div>';
}

/**
 * wugs-s4 — distinct "connect a repo" prompt shown in place of the
 * product-level section when the product has no connected repo at all.
 * Deliberately different copy/markup from _renderPieceContent's 'empty'
 * branch ("No X found in this repo.") -- that's the "repo exists but the
 * file/folder doesn't" case (wugs-s2 AC3); this is the "no repo at all"
 * case, and the two must stay textually distinguishable per AC1. Reuses
 * the product view page (GET /products/:id) as the connection entry point
 * -- the existing rpc-s1/prc-s2.1 connect-repo form lives there already
 * (see handleGetProductRoadmap's own "Connect a repo to get started"
 * fallback for the established precedent this mirrors).
 */
function _renderNoConnectedRepoPrompt(productId) {
  return _renderPromptBox(
    'gv-product-section gv-no-repo-prompt',
    '',
    'Architecture guardrails &amp; standards',
    'Connect a repo to see this product\'s architecture guardrails and standards.',
    '<a href="/products/' + encodeURIComponent(productId) + '" style="font-size:13px;color:var(--accent)">Connect a repo</a>'
  );
}

/**
 * wugs-s2 — product-level guardrails/standards section: live-reads
 * .github/architecture-guardrails.md and standards/ from the product's
 * connected repo. Each piece renders independently so a failure in one
 * does not affect the other (AC4).
 */
function _renderGuardrailsSection(guardrailsPiece, standardsPiece, productId, pendingByPath, promotionByPath, csrfToken, isAdmin) {
  pendingByPath = pendingByPath || new Map();
  promotionByPath = promotionByPath || new Map();
  var guardrailsPath = '.github/architecture-guardrails.md';
  var guardrailsEditHref = '/products/' + encodeURIComponent(productId) + '/guardrails/form?path=' + encodeURIComponent(guardrailsPath);
  var guardrailsActionHtml = '<a href="' + guardrailsEditHref + '" style="font-size:13px;color:var(--accent)">' + (guardrailsPiece.status === 'ok' ? 'Edit' : 'Add') + '</a>';

  var guardrailsHtml = _renderPieceContent(guardrailsPiece, {
    contentClass: 'gv-guardrails-content',
    emptyClass: 'gv-guardrails-empty',
    emptyText: 'No architecture-guardrails.md found in this repo.',
    errorClass: 'gv-guardrails-error',
    errorPrefix: 'Could not load architecture-guardrails.md: '
  });
  if (pendingByPath.has(guardrailsPath)) {
    guardrailsHtml += _renderPendingPrBadge(pendingByPath.get(guardrailsPath));
  }
  guardrailsHtml += _renderPromotionAction(productId, guardrailsPath, csrfToken, promotionByPath.get(guardrailsPath), isAdmin);

  var standardsHtml = _renderPieceContent(standardsPiece, {
    emptyClass: 'gv-standards-empty',
    emptyText: 'No standards found in this repo.',
    errorClass: 'gv-standards-error',
    errorPrefix: 'Could not load standards/: ',
    renderOk: function (value) {
      var entries = Array.isArray(value) ? value : [];
      return entries.length === 0
        ? '<p class="gv-standards-empty" style="color:var(--muted);font-size:14px">No standards found in this repo.</p>'
        : '<ul class="gv-standards-list">' + entries.map(function (e) {
            var editHref = '/products/' + encodeURIComponent(productId) + '/guardrails/form?path=' + encodeURIComponent(e.path);
            return '<li style="display:flex;align-items:center;justify-content:space-between;gap:12px">' +
              '<span>' + _escapeHtml(e.name) + '</span>' +
              '<a href="' + editHref + '" style="font-size:13px;color:var(--accent)">Edit</a>' +
              (pendingByPath.has(e.path) ? _renderPendingPrBadge(pendingByPath.get(e.path)) : '') +
              _renderPromotionAction(productId, e.path, csrfToken, promotionByPath.get(e.path), isAdmin) +
            '</li>';
          }).join('') + '</ul>';
    }
  });

  var addStandardHref = '/products/' + encodeURIComponent(productId) + '/guardrails/form?section=standards';

  return '<div class="gv-product-section">' +
    '<div style="display:flex;align-items:center;justify-content:space-between"><h2 style="font-size:18px;margin:0 0 12px">Architecture guardrails</h2>' + guardrailsActionHtml + '</div>' +
    guardrailsHtml +
    '<div style="display:flex;align-items:center;justify-content:space-between;margin-top:24px"><h2 style="font-size:18px;margin:0 0 12px">Standards</h2><a href="' + addStandardHref + '" style="font-size:13px;color:var(--accent)">Add</a></div>' +
    standardsHtml +
  '</div>';
}

/**
 * wugs-s5 — renders the create/edit form for a guardrail or standard.
 * @param {string} productId
 * @param {string} path        - repo path being edited, or '' for a new entry
 * @param {string} prefillContent - existing content to pre-fill, or '' for blank
 * @param {string} productName
 */
function _renderGuardrailsForm(productId, path, prefillContent, productName, isAdmin, navProducts, noProductJourneyCount) {
  var isEdit = !!path;
  var body = '<div style="max-width:720px">' +
    '<h1 style="margin:0 0 24px;font-size:24px">' + (isEdit ? 'Edit' : 'Add') + ' guardrail or standard</h1>' +
    '<form method="POST" action="/products/' + encodeURIComponent(productId) + '/guardrails/form">' +
      // fix (post-wugs-s5): when adding a NEW entry (no existing path), the
      // path was previously always a hidden field with an empty value --
      // there was no way for the operator to ever tell the write path where
      // a new standard should be written. Editing an EXISTING entry (isEdit)
      // keeps the path fixed and hidden -- letting it be edited there would
      // be a silent rename, out of scope. Note: the guardrails file's own
      // Add link (see _renderGuardrailsSection) always carries a non-empty
      // `path` query param even when the file doesn't yet exist on disk (its
      // path is fixed at .github/architecture-guardrails.md), so isEdit is
      // true for that flow too and it correctly keeps using the hidden,
      // fixed-path branch below -- unaffected by this fix.
      (isEdit ?
        '<input type="hidden" name="path" value="' + _escapeHtml(path) + '">' :
        '<label style="display:block;margin-bottom:8px;font-size:14px;font-weight:500" for="gv-form-path">File path</label>' +
        '<input id="gv-form-path" type="text" name="path" placeholder="standards/your-discipline-name" style="width:100%;font-family:inherit;font-size:14px;padding:8px 12px;border-radius:6px;border:1px solid var(--line);margin-bottom:16px" value="">'
      ) +
      '<label style="display:block;margin-bottom:8px;font-size:14px;font-weight:500" for="gv-form-content">Content</label>' +
      '<textarea id="gv-form-content" name="content" rows="16" style="width:100%;font-family:inherit;font-size:14px;padding:12px;border-radius:8px;border:1px solid var(--line)">' + _escapeHtml(prefillContent) + '</textarea>' +
      '<button type="submit" style="margin-top:16px;padding:8px 16px;border-radius:6px;border:none;background:var(--accent);color:#fff;font-size:14px;cursor:pointer">Save</button>' +
    '</form>' +
  '</div>';

  return _htmlShell.renderShell({
    title: (isEdit ? 'Edit' : 'Add') + ' guardrail or standard',
    bodyContent: body,
    active: 'dashboard',
    crumbs: [productName, 'Guardrails & Standards', isEdit ? 'Edit' : 'Add'],
    isAdmin: isAdmin,
    products: navProducts,
    activeProductId: productId,
    noProductJourneyCount: noProductJourneyCount
  });
}

/**
 * wugs-s5 — GET /products/:id/guardrails/form: renders the create/edit
 * form, pre-filled with real current content when editing an existing
 * path (?path=...), or blank when adding a new entry (?section=...).
 */
async function handleGetGuardrailsForm(req, res, _next, pool) {
  var _pool = pool;
  var productId = req.params && req.params.id;
  var tenantId = req.session && req.session.tenantId;
  var token = req.session && req.session.accessToken;
  var isAdmin = !!(req.session && isEffectivelyAdmin(req.session));
  var path = (req.query && req.query.path) || '';

  var prodRow = (await _pool.query(
    'SELECT name, tenant_id, repo_owner, repo_name FROM products WHERE product_id = $1',
    [productId]
  )).rows[0];
  if (!prodRow || prodRow.tenant_id !== tenantId) {
    if (res.status) { res.status(404).json({ error: 'not found' }); }
    else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' })); }
    return;
  }

  var prefillContent = '';
  if (path) {
    var piece = await _fetchGuardrailsSectionPiece(prodRow.repo_owner, prodRow.repo_name, path, token);
    prefillContent = piece.status === 'ok' ? piece.value : '';
  }

  var navSummary = await getProductsNavSummary(_pool, tenantId);
  var html = _renderGuardrailsForm(productId, path, prefillContent, prodRow.name, isAdmin, navSummary.products, navSummary.noProductJourneyCount);
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

/**
 * wugs-s5 — validates submitted guardrail/standard content server-side.
 * Never trust client-side-only validation (Architecture Constraints).
 * @returns {{valid: boolean, error: (string|null)}}
 */
function _validateGuardrailContent(content) {
  if (typeof content !== 'string' || content.trim().length === 0) {
    return { valid: false, error: 'Content cannot be empty.' };
  }
  return { valid: true, error: null };
}

/**
 * wugs-s5 (fix) — validates the submitted target path server-side. An
 * empty path means the operator never specified where a new entry should
 * be written (e.g. the Add-new-standard flow with no filename typed in).
 * @returns {{valid: boolean, error: (string|null)}}
 */
function _validateGuardrailPath(path) {
  if (typeof path !== 'string' || path.trim().length === 0) {
    return { valid: false, error: 'A target file path is required.' };
  }
  return { valid: true, error: null };
}

/**
 * wugs-s6 review fix — restricts writes to the two canonical guardrail/
 * standards locations this feature is scoped to (matching wugs-s2's own
 * live-read locations, see the GET /products/:id/guardrails comment in
 * server.js: '.github/architecture-guardrails.md' and the 'standards/'
 * folder). Without this, a submission could target ANY path in the repo
 * (e.g. '.github/workflows/ci.yml'), which is out of scope for a
 * guardrails/standards editing feature and a real write-surface risk now
 * that this route is wired to a real GitHub-writing adapter.
 * @returns {boolean}
 */
function _isAllowedGuardrailPath(path) {
  return path === '.github/architecture-guardrails.md' || path.indexOf('standards/') === 0;
}

/**
 * wugs-s5 / wugs-s6 review fix — POST /products/:id/guardrails/form:
 * CSRF-guards and tenant-scopes the request (matching every other mutating
 * form route in this file, e.g. handlePostProductModule), validates the
 * submitted path + content server-side, restricts the target path to the
 * feature's canonical locations, and hands the write off to `writeAdapter`
 * (the real branch+PR adapter once wired in server.js — wugs-s6). Handles
 * GuardrailPrConflictError (409, stale-SHA race) and any other write-path
 * failure (500, generic) distinctly, matching routes/sign-off.js's
 * commitSignOff try/catch shape.
 */
async function handlePostGuardrailsForm(req, res, _next, pool, writeAdapter) {
  // wugs-s6 review fix -- CSRF guard first, matching handlePostProductModule.
  // csrfGuard reads and caches the body itself; the _readBody call below
  // (unchanged) picks it up via its own req.body !== undefined short-circuit.
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  req.body = await _readBody(req);

  // productId + contentPath form the write-adapter target object passed to
  // writeAdapter() below on the success path.
  var productId = req.params && req.params.id;
  var tenantId = req.session && req.session.tenantId;

  // wugs-s6 review fix -- tenant-scoped guard (FORBIDDEN-vs-NOT_FOUND
  // policy: 404, not 403, matching handleGetProductModules /
  // handlePostProductModule exactly). Without this, any authenticated user
  // of ANY tenant could POST a different tenant's productId and open a real
  // PR against that tenant's connected GitHub repo.
  var prodRow = (await pool.query('SELECT tenant_id FROM products WHERE product_id = $1', [productId])).rows[0];
  if (!prodRow || prodRow.tenant_id !== tenantId) {
    if (res.status) { res.status(404).json({ error: 'not found' }); }
    else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' })); }
    return;
  }

  // Named contentPath, not path -- this file's convention is to require('path')
  // locally where needed; avoid shadowing that.
  var contentPath = (req.body && req.body.path) || '';
  var content = (req.body && req.body.content) || '';

  var pathValidation = _validateGuardrailPath(contentPath);
  if (!pathValidation.valid) {
    if (res.status) { res.status(400).json({ error: pathValidation.error }); }
    else { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: pathValidation.error })); }
    return;
  }

  if (!_isAllowedGuardrailPath(contentPath)) {
    var allowlistError = 'Target path must be .github/architecture-guardrails.md or under standards/.';
    if (res.status) { res.status(400).json({ error: allowlistError }); }
    else { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: allowlistError })); }
    return;
  }

  var validation = _validateGuardrailContent(content);
  if (!validation.valid) {
    if (res.status) { res.status(400).json({ error: validation.error }); }
    else { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: validation.error })); }
    return;
  }

  var writeResult;
  try {
    writeResult = await writeAdapter({ productId: productId, path: contentPath }, content);
  } catch (err) {
    if (err instanceof _guardrailPrAdapter.GuardrailPrConflictError) {
      if (res.status) { res.status(409).json({ error: 'Artefact was updated — please reload and try again' }); }
      else { res.writeHead(409, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Artefact was updated — please reload and try again' })); }
      return;
    }
    if (res.status) { res.status(500).json({ error: 'Failed to create pull request' }); }
    else { res.writeHead(500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Failed to create pull request' })); }
    return;
  }

  if (res.status) { res.status(200).json({ ok: true, result: writeResult }); }
  else { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, result: writeResult })); }
}

var _ORG_REPO_SEED_GUARDRAILS =
  '## Getting Started\n\nThis file records your organisation\'s architectural decisions and constraints — the things every product should respect unless explicitly overridden. Add an entry here whenever your team makes a structural choice that should apply broadly (e.g. \'All new services must expose a health-check endpoint at /health\'). Delete this section once you\'ve added your own guardrails.';
var _ORG_REPO_SEED_STANDARDS =
  '# Getting Started\n\nThis folder holds your organisation\'s engineering standards — practices every product is expected to follow. Add a file per discipline as your standards mature (e.g. security, data handling, accessibility). A reasonable first standard: all code changes require a passing test suite before merge. Delete this file once you\'ve added your own standards.';

/**
 * wugs-s3 — first-time org-repo designation: creates the tenant_org_repo
 * row, then seeds both starter files via the same PR-gated write path as
 * any other edit (wugs-s6's createGuardrailPr, injected as writeAdapter —
 * per decisions.md's SLICE entry, no direct-commit shortcut for seeding).
 * @param {object} pool
 * @param {string} tenantId
 * @param {string} repoOwner
 * @param {string} repoName
 * @param {Function} writeAdapter - (target: {productId, path}, content: string) => Promise
 * @param {object} posthog
 */
async function _designateOrgRepo(pool, tenantId, repoOwner, repoName, writeAdapter, posthog) {
  await pool.query(
    'INSERT INTO tenant_org_repo (tenant_id, repo_owner, repo_name) VALUES ($1, $2, $3)',
    [tenantId, repoOwner, repoName]
  );
  await writeAdapter({ productId: null, path: '.github/architecture-guardrails.md' }, _ORG_REPO_SEED_GUARDRAILS);
  await writeAdapter({ productId: null, path: 'standards/getting-started.md' }, _ORG_REPO_SEED_STANDARDS);
  var _ph = posthog || _posthog;
  _ph.capture(tenantId, 'org_repo_designated', {
    tenant_id: tenantId,
    repo_owner: repoOwner,
    repo_name: repoName
  });
}

/**
 * wugs-s3 / review fix — POST /settings/org-repo: CSRF-guards and
 * tenant-scopes the request (matching handlePostGuardrailsForm above),
 * validates the submitted repo_owner/repo_name and, if valid, hands off to
 * _designateOrgRepo. Tenant-level settings action (not product-scoped) —
 * matches the story's "via a settings action introduced by this story"
 * phrasing for AC1. Handles GuardrailPrConflictError (409, stale-SHA race)
 * and any other write-path failure (500, generic) distinctly, matching
 * handlePostGuardrailsForm's try/catch shape.
 */
async function handlePostOrgRepoSettings(req, res, _next, pool, writeAdapter, posthog) {
  // review fix -- CSRF guard first, matching handlePostGuardrailsForm.
  // csrfGuard reads and caches the body itself; the _readBody call below
  // (unchanged) picks it up via its own req.body !== undefined short-circuit.
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  req.body = await _readBody(req);

  var tenantId = req.session && req.session.tenantId;

  // review fix -- tenantId must be present before any DB insert is
  // attempted; without this check, _designateOrgRepo would unconditionally
  // INSERT a row keyed on an undefined tenant_id.
  if (!tenantId) {
    if (res.status) { res.status(404).json({ error: 'not found' }); }
    else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' })); }
    return;
  }

  var repoOwner = (req.body && req.body.repo_owner) || '';
  var repoName = (req.body && req.body.repo_name) || '';

  if (!repoOwner.trim() || !repoName.trim()) {
    var err = 'repo_owner and repo_name are both required.';
    if (res.status) { res.status(400).json({ error: err }); }
    else { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: err })); }
    return;
  }

  try {
    await _designateOrgRepo(pool, tenantId, repoOwner.trim(), repoName.trim(), writeAdapter, posthog);
  } catch (writeErr) {
    if (writeErr instanceof _guardrailPrAdapter.GuardrailPrConflictError) {
      if (res.status) { res.status(409).json({ error: 'Artefact was updated — please reload and try again' }); }
      else { res.writeHead(409, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Artefact was updated — please reload and try again' })); }
      return;
    }
    if (res.status) { res.status(500).json({ error: 'Failed to create pull request' }); }
    else { res.writeHead(500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Failed to create pull request' })); }
    return;
  }

  if (res.status) { res.status(200).json({ ok: true }); }
  else { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true })); }
}

/**
 * wugs-s7 — records a tracking row for a PR wugs-s6's write adapter just
 * opened, so its live status can be surfaced on later view renders.
 */
async function _trackPendingPr(pool, tenantId, productId, contentPath, prNumber, prUrl) {
  await pool.query(
    'INSERT INTO guardrail_pending_prs (tenant_id, product_id, path, pr_number, pr_url) VALUES ($1, $2, $3, $4, $5)',
    [tenantId, productId, contentPath, prNumber, prUrl]
  );
}

/**
 * wugs-s8 — creates a promotion request if none is pending for this exact
 * tenant/product/path, or returns the existing pending one (AC1/AC2 are
 * the same idempotent operation, not two different code paths).
 * @returns {Promise<{requestId: string, status: string, alreadyExisted: boolean}>}
 */
async function _requestPromotion(pool, tenantId, productId, filePath, requestedBy, owner, repo, token, posthog) {
  var existing = (await pool.query(
    'SELECT request_id, status FROM guardrail_promotion_requests WHERE tenant_id = $1 AND product_id = $2 AND file_path = $3 AND status = $4',
    [tenantId, productId, filePath, 'pending']
  )).rows[0];
  if (existing) {
    return { requestId: existing.request_id, status: existing.status, alreadyExisted: true };
  }
  var currentContent = await _artefactFetcher.fetchRepoPath(owner, repo, filePath, token);
  var inserted = (await pool.query(
    'INSERT INTO guardrail_promotion_requests (tenant_id, product_id, file_path, content_snapshot, status, requested_by) VALUES ($1, $2, $3, $4, $5, $6) RETURNING request_id, status',
    [tenantId, productId, filePath, currentContent, 'pending', requestedBy]
  )).rows[0];

  // wugs-s10 -- fail-open audit capture (AC1/AC4): a PostHog failure must
  // never block or roll back the request that was just created.
  var _ph = posthog || _posthog;
  try {
    _ph.capture(tenantId, 'guardrail_promotion_requested', {
      tenantId: tenantId,
      productId: productId,
      requestId: inserted.request_id,
      filePath: filePath
    });
  } catch (_) { /* fail-open, per AC4 */ }

  return { requestId: inserted.request_id, status: inserted.status, alreadyExisted: false };
}

/**
 * wugs-s8 — POST /products/:id/guardrails/promote: tenant-scoped (AC4,
 * matching handlePostGuardrailsForm's own 404-not-403 FORBIDDEN-vs-NOT_FOUND
 * convention), CSRF-guarded (matching every other mutating form in this
 * file). Delegates to _requestPromotion for the idempotent create-or-return.
 */
async function handlePostRequestPromotion(req, res, _next, pool, posthog) {
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  req.body = await _readBody(req);
  var productId = req.params && req.params.id;
  var tenantId = req.session && req.session.tenantId;
  var login = req.session && req.session.login;
  var token = req.session && req.session.accessToken;
  var filePath = (req.body && req.body.path) || '';

  var prodRow = (await pool.query(
    'SELECT name, tenant_id, repo_owner, repo_name FROM products WHERE product_id = $1',
    [productId]
  )).rows[0];
  if (!prodRow || prodRow.tenant_id !== tenantId) {
    if (res.status) { res.status(404).json({ error: 'not found' }); }
    else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' })); }
    return;
  }

  // review fix -- restrict the promoted path to the same allowlist as
  // handlePostGuardrailsForm, matching its own usage of this check exactly.
  if (!_isAllowedGuardrailPath(filePath)) {
    var allowlistError = 'Target path must be .github/architecture-guardrails.md or under standards/.';
    if (res.status) { res.status(400).json({ error: allowlistError }); }
    else { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: allowlistError })); }
    return;
  }

  // review fix -- _requestPromotion does a live fetchRepoPath call followed
  // by a DB INSERT; if the file was deleted since page-load (or any other
  // fetch/DB error occurs), this must not propagate as an unhandled
  // exception. Matches handlePostGuardrailsForm's try/catch shape.
  var result;
  try {
    result = await _requestPromotion(pool, tenantId, productId, filePath, login, prodRow.repo_owner, prodRow.repo_name, token, posthog);
  } catch (err) {
    if (err instanceof _artefactFetcher.ArtefactNotFoundError) {
      if (res.status) { res.status(404).json({ error: 'the file no longer exists — refresh and try again' }); }
      else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'the file no longer exists — refresh and try again' })); }
      return;
    }
    if (res.status) { res.status(500).json({ error: 'Failed to request promotion' }); }
    else { res.writeHead(500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Failed to request promotion' })); }
    return;
  }
  if (res.status) { res.status(200).json({ ok: true, result: result }); }
  else { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, result: result })); }
}

/**
 * wugs-s8 — fetches all pending promotion requests for a product, keyed
 * by file_path, so the view can show a "pending approval" indicator per
 * entry without an N+1 query per displayed entry.
 * @returns {Promise<Map<string, {requestId: string}>>}
 */
async function _resolvePendingPromotions(pool, tenantId, productId) {
  var rows = (await pool.query(
    'SELECT request_id, file_path, status FROM guardrail_promotion_requests WHERE tenant_id = $1 AND product_id = $2 AND status = $3',
    [tenantId, productId, 'pending']
  )).rows;
  var byPath = new Map();
  for (var i = 0; i < rows.length; i++) {
    byPath.set(rows[i].file_path, { requestId: rows[i].request_id });
  }
  return byPath;
}

/**
 * wugs-s9 — race-safe resolution of a pending promotion request. The
 * single conditional UPDATE (status = 'pending' in the WHERE clause) IS
 * the concurrency-safety mechanism (AC5, story's own Architecture
 * Constraints) -- a read-then-write pattern is explicitly disallowed.
 * @returns {Promise<{request_id, product_id, file_path, content_snapshot}|null>}
 *   null means the request was already resolved by a concurrent call.
 */
async function _resolvePromotionRequest(pool, tenantId, requestId, newStatus, resolvedBy) {
  var claimed = (await pool.query(
    'UPDATE guardrail_promotion_requests SET status = $1, resolved_by = $2, resolved_at = NOW() WHERE request_id = $3 AND tenant_id = $4 AND status = $5 RETURNING request_id, product_id, file_path, content_snapshot',
    [newStatus, resolvedBy, requestId, tenantId, 'pending']
  )).rows[0];
  return claimed || null;
}

/**
 * wugs-s9 — POST /api/admin/promotions/:requestId/approve. Role-gated via
 * isEffectivelyAdmin (matching credits-guard.js's exact pattern, per the
 * DoR's own explicit choice -- not the requireAdmin middleware other
 * /api/admin/* routes use). Blocks with a clear error if no org repo is
 * designated (AC4) BEFORE claiming the request, so a doomed approval
 * never burns the atomic claim. On write-adapter failure after a
 * successful claim, reverts status back to 'pending' so the admin has a
 * real retry path (see plan's design note -- a decision, not an AC).
 */
async function handlePostApprovePromotion(req, res, _next, pool, posthog) {
  // review fix -- CSRF guard first, matching every other mutating POST
  // handler in this file (handlePostRequestPromotion, handlePostOrgRepoSettings).
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;

  if (!req.session || !isEffectivelyAdmin(req.session)) {
    if (res.status) { res.status(403).json({ error: 'forbidden' }); }
    else { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'forbidden' })); }
    return;
  }
  var tenantId = req.session.tenantId;
  var requestId = req.params && req.params.requestId;
  var login = req.session.login;
  var token = req.session.accessToken;

  var orgRow = await _fetchOrgRepoRow(pool, tenantId);
  if (!orgRow) {
    var err = 'No org repo designated for this tenant yet. Designate one before approving promotions.';
    if (res.status) { res.status(422).json({ error: err }); }
    else { res.writeHead(422, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: err })); }
    return;
  }

  var claimed = await _resolvePromotionRequest(pool, tenantId, requestId, 'approved', login);
  if (!claimed) {
    if (res.status) { res.status(409).json({ error: 'This request has already been resolved.' }); }
    else { res.writeHead(409, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'This request has already been resolved.' })); }
    return;
  }

  try {
    var writeResult = await _guardrailPrAdapter.createGuardrailPr(token, orgRow.repo_owner, orgRow.repo_name, claimed.file_path, claimed.content_snapshot, {
      tenantId: tenantId,
      productId: claimed.product_id
    });
    await pool.query('UPDATE guardrail_promotion_requests SET pr_number = $1 WHERE request_id = $2', [writeResult.prNumber, requestId]);

    // wugs-s10 -- fail-open audit capture (AC2/AC4): a PostHog failure must
    // never block or roll back the approval that just succeeded.
    var _ph = posthog || _posthog;
    try {
      _ph.capture(tenantId, 'guardrail_promotion_approved', {
        tenantId: tenantId,
        requestId: requestId,
        approvedBy: login,
        prNumber: writeResult.prNumber
      });
    } catch (_) { /* fail-open, per AC4 */ }

    if (res.status) { res.status(200).json({ ok: true, prNumber: writeResult.prNumber, prUrl: writeResult.prUrl }); }
    else { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, prNumber: writeResult.prNumber, prUrl: writeResult.prUrl })); }
  } catch (writeErr) {
    await pool.query('UPDATE guardrail_promotion_requests SET status = $1 WHERE request_id = $2', ['pending', requestId]);
    if (writeErr instanceof _guardrailPrAdapter.GuardrailPrConflictError) {
      if (res.status) { res.status(409).json({ error: 'Artefact was updated — please reload and try again' }); }
      else { res.writeHead(409, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Artefact was updated — please reload and try again' })); }
      return;
    }
    if (res.status) { res.status(500).json({ error: 'Failed to create the promotion PR. The request has been returned to pending -- please try again.' }); }
    else { res.writeHead(500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Failed to create the promotion PR. The request has been returned to pending -- please try again.' })); }
  }
}

/**
 * wugs-s9 — POST /api/admin/promotions/:requestId/reject. Same role gate,
 * CSRF guard, and atomic claim as approve, but stops there -- no write
 * adapter call, no org-repo check needed (AC2: rejecting never touches
 * the org repo).
 */
async function handlePostRejectPromotion(req, res, _next, pool, posthog) {
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;

  if (!req.session || !isEffectivelyAdmin(req.session)) {
    if (res.status) { res.status(403).json({ error: 'forbidden' }); }
    else { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'forbidden' })); }
    return;
  }
  var tenantId = req.session.tenantId;
  var requestId = req.params && req.params.requestId;
  var login = req.session.login;

  var claimed = await _resolvePromotionRequest(pool, tenantId, requestId, 'rejected', login);
  if (!claimed) {
    if (res.status) { res.status(409).json({ error: 'This request has already been resolved.' }); }
    else { res.writeHead(409, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'This request has already been resolved.' })); }
    return;
  }

  // wugs-s10 -- fail-open audit capture (AC3/AC4): a PostHog failure must
  // never block or roll back the rejection that just succeeded.
  var _ph = posthog || _posthog;
  try {
    _ph.capture(tenantId, 'guardrail_promotion_rejected', {
      tenantId: tenantId,
      requestId: claimed.request_id,
      rejectedBy: login
    });
  } catch (_) { /* fail-open, per AC4 */ }

  if (res.status) { res.status(200).json({ ok: true }); }
  else { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true })); }
}

/**
 * wugs-s8 — renders either the "Request promotion" form (real, keyboard-
 * accessible button per the story's own Accessibility NFR) or a "pending
 * approval" indicator, depending on whether a promotion request is
 * already pending for this exact path.
 */
function _renderPromotionAction(productId, filePath, csrfToken, pendingPromotion, isAdmin) {
  if (pendingPromotion && isAdmin) {
    var reqId = _escapeHtml(pendingPromotion.requestId);
    return ' <span class="gv-promotion-admin-actions" id="promo-row-' + reqId + '" style="margin-left:8px">' +
      '<button type="button" onclick="wugsApprove(this,\'' + reqId + '\',\'' + _escapeHtml(csrfToken) + '\')" style="font-size:12px;color:var(--accent);background:none;border:1px solid var(--accent);border-radius:4px;padding:2px 8px;cursor:pointer;margin-right:4px">Approve</button>' +
      '<button type="button" onclick="wugsReject(this,\'' + reqId + '\',\'' + _escapeHtml(csrfToken) + '\')" style="font-size:12px;color:var(--muted);background:none;border:1px solid var(--line);border-radius:4px;padding:2px 8px;cursor:pointer">Reject</button>' +
    '</span>';
  }
  if (pendingPromotion) {
    return ' <span class="gv-promotion-pending" style="font-size:12px;color:var(--muted);margin-left:8px">Promotion requested — pending approval</span>';
  }
  return ' <form method="POST" action="/products/' + encodeURIComponent(productId) + '/guardrails/promote" style="display:inline;margin-left:8px">' +
    '<input type="hidden" name="path" value="' + _escapeHtml(filePath) + '">' +
    '<input type="hidden" name="_csrf" value="' + _escapeHtml(csrfToken) + '">' +
    '<button type="submit" style="font-size:12px;color:var(--accent);background:none;border:none;padding:0;cursor:pointer;text-decoration:underline">Request promotion</button>' +
  '</form>';
}

/**
 * wugs-s7 — resolves every tracked pending PR for a product: live-checks
 * each one's status via checkPrStatus, clears (DELETEs) any that have
 * merged or closed without merging (AC2/AC3), and returns a Map of
 * path -> {prNumber, prUrl} for any still genuinely open (AC1). Handling
 * all three states in one pass is what makes AC4 (multiple independent
 * pending PRs) correct by construction — each row is resolved on its own.
 * @returns {Promise<Map<string, {prNumber: number, prUrl: string}>>}
 */
async function _resolveAllPendingPrs(pool, owner, repo, token, tenantId, productId) {
  var rows = (await pool.query(
    'SELECT id, path, pr_number, pr_url FROM guardrail_pending_prs WHERE tenant_id = $1 AND product_id = $2',
    [tenantId, productId]
  )).rows;
  var openByPath = new Map();
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    try {
      var status = await _guardrailPrAdapter.checkPrStatus(token, owner, repo, row.pr_number);
      if (status.state === 'open') {
        openByPath.set(row.path, { prNumber: row.pr_number, prUrl: row.pr_url });
      } else {
        await pool.query('DELETE FROM guardrail_pending_prs WHERE id = $1', [row.id]);
      }
    } catch (err) {
      console.error('wugs-s7: failed to resolve pending PR status for pr_number=' + row.pr_number + ', path=' + row.path + ':', err);
      continue;
    }
  }
  return openByPath;
}

/**
 * wugs-s7 — renders a text-based (not colour-only, MC-A11Y-02) pending
 * review badge linking to the real PR.
 */
function _renderPendingPrBadge(prInfo) {
  return ' <a href="' + _escapeHtml(prInfo.prUrl) + '" class="gv-pending-pr-badge" style="font-size:12px;color:var(--accent);margin-left:8px">Pending review — PR #' + prInfo.prNumber + '</a>';
}

/**
 * wugs-s13 — client-side handlers for the real Approve/Reject buttons
 * rendered by `_renderPromotionAction`'s admin branch. Emitted once per
 * page (inline `<script>` block in the guardrails view's own HTML shell),
 * not per-row — matching the pattern the removed `smug-s1` Standards tab's
 * `ssPromote`/`ssOptOut` functions used. Each handler disables its own
 * button on click, calls the real `wugs-s9` endpoint with the CSRF token
 * in the JSON body, updates the row's own DOM on success, and re-enables
 * the button with an alert on failure.
 */
function _wugsClientScript() {
  return '<script>' +
    'function wugsApprove(btn, requestId, csrfToken) {\n' +
    '  btn.disabled = true;\n' +
    '  fetch(\'/api/admin/promotions/\' + requestId + \'/approve\', {\n' +
    '    method: \'POST\',\n' +
    '    headers: { \'Content-Type\': \'application/json\' },\n' +
    '    body: JSON.stringify({ _csrf: csrfToken })\n' +
    '  })\n' +
    '    .then(function(r) { if (!r.ok) throw new Error(\'failed\'); return r.json(); })\n' +
    '    .then(function() {\n' +
    '      var row = document.getElementById(\'promo-row-\' + requestId);\n' +
    '      if (row) { row.outerHTML = \' <span style="font-size:12px;color:var(--accent);margin-left:8px">Approved</span>\'; }\n' +
    '    })\n' +
    '    .catch(function() { btn.disabled = false; swToast(\'Failed to approve this request. Please try again.\', \'error\'); });\n' +
    '}\n' +
    'function wugsReject(btn, requestId, csrfToken) {\n' +
    '  btn.disabled = true;\n' +
    '  fetch(\'/api/admin/promotions/\' + requestId + \'/reject\', {\n' +
    '    method: \'POST\',\n' +
    '    headers: { \'Content-Type\': \'application/json\' },\n' +
    '    body: JSON.stringify({ _csrf: csrfToken })\n' +
    '  })\n' +
    '    .then(function(r) { if (!r.ok) throw new Error(\'failed\'); return r.json(); })\n' +
    '    .then(function() {\n' +
    '      var row = document.getElementById(\'promo-row-\' + requestId);\n' +
    '      if (row) { row.outerHTML = \' <span style="font-size:12px;color:var(--muted);margin-left:8px">Rejected</span>\'; }\n' +
    '    })\n' +
    '    .catch(function() { btn.disabled = false; swToast(\'Failed to reject this request. Please try again.\', \'error\'); });\n' +
    '}' +
    '<\/script>';
}

/**
 * wugs-s2 — GET /products/:id/guardrails: live-read product-level
 * architecture guardrails + standards from the product's connected repo.
 */
async function handleGetProductGuardrailsView(req, res, _next, pool) {
  var _pool = pool;
  var productId = req.params && req.params.id;
  var tenantId = req.session && req.session.tenantId;
  var login = req.session && req.session.login;
  var token = req.session && req.session.accessToken;
  var isAdmin = !!(req.session && isEffectivelyAdmin(req.session));

  var prodRow = (await _pool.query(
    'SELECT name, tenant_id, repo_owner, repo_name FROM products WHERE product_id = $1',
    [productId]
  )).rows[0];
  if (!prodRow || prodRow.tenant_id !== tenantId) {
    if (res.status) { res.status(404).json({ error: 'not found' }); }
    else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' })); }
    return;
  }

  var pendingByPath = await _resolveAllPendingPrs(_pool, prodRow.repo_owner, prodRow.repo_name, token, tenantId, productId);
  var promotionByPath = await _resolvePendingPromotions(_pool, tenantId, productId);
  var csrfToken = await _csrf.generateCsrfToken(req);

  var orgRow = await _fetchOrgRepoRow(_pool, prodRow.tenant_id);
  var orgGuardrailsPiece = { status: 'empty', value: null, errorMessage: null };
  var orgStandardsPiece = { status: 'empty', value: null, errorMessage: null };
  if (orgRow) {
    orgGuardrailsPiece = await _fetchGuardrailsSectionPiece(orgRow.repo_owner, orgRow.repo_name, '.github/architecture-guardrails.md', token);
    orgStandardsPiece = await _fetchGuardrailsSectionPiece(orgRow.repo_owner, orgRow.repo_name, 'standards/', token);
  }
  var orgSectionHtml = _renderOrgGuardrailsSection(orgRow, orgGuardrailsPiece, orgStandardsPiece);

  var productSectionHtml;
  if (!prodRow.repo_owner || !prodRow.repo_name) {
    productSectionHtml = _renderNoConnectedRepoPrompt(productId);
  } else {
    var guardrailsPiece = await _fetchGuardrailsSectionPiece(prodRow.repo_owner, prodRow.repo_name, '.github/architecture-guardrails.md', token);
    var standardsPiece = await _fetchGuardrailsSectionPiece(prodRow.repo_owner, prodRow.repo_name, 'standards/', token);
    productSectionHtml = _renderGuardrailsSection(guardrailsPiece, standardsPiece, productId, pendingByPath, promotionByPath, csrfToken, isAdmin);
  }

  var navSummary = await getProductsNavSummary(_pool, tenantId);

  var body = '<div style="max-width:720px">' +
    '<div style="margin-bottom:24px"><h1 style="margin:0;font-size:24px">Guardrails &amp; Standards</h1></div>' +
    orgSectionHtml +
    productSectionHtml +
    _wugsClientScript() +
  '</div>';

  var html = _htmlShell.renderShell({
    title: 'Guardrails & Standards',
    bodyContent: body,
    user: { login: login },
    active: 'dashboard',
    crumbs: [prodRow.name, 'Guardrails & Standards'],
    products: navSummary.products,
    activeProductId: productId,
    noProductJourneyCount: navSummary.noProductJourneyCount,
    isAdmin: isAdmin
  });
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

function _isTeamPlan(session) {
  // Only restrict when plan is explicitly 'solo'; unset/unknown defaults to unrestricted
  return !session || session.plan !== 'solo';
}

/**
 * bri-s3.2: read + parse the request body, short-circuiting when req.body is
 * already populated (existing unit tests construct req objects with body
 * pre-set, Express-mock style). Real raw-http requests (production, E2E)
 * have no body-parsing middleware ahead of these routes, so without this the
 * handlers below throw on `req.body.name` — a pre-existing gap this story's
 * E2E spec surfaced while driving the real product-creation flow.
 * Supports JSON and application/x-www-form-urlencoded, matching the pattern
 * already used by routes/journey.js's _readFormBody and routes/auth-email.js's
 * _readBody.
 * @param {object} req
 * @returns {Promise<object>}
 */
function _readBody(req) {
  if (req.body !== undefined) return Promise.resolve(req.body);
  // pnfc-s1: pre-existing test req objects (constructed as plain
  // `{ params, session }` literals, no EventEmitter stream) have neither
  // `body` set nor a real `.on`. Previously no handler needing a body was
  // ever called with such an object, so this case never triggered — but
  // handlePostProductFeature is now extended to read a `startSkill` field via
  // this same helper while several existing test files
  // (check-jrf-s2-register-product-feature-journeys.js,
  // check-psh-s4-navigation.js) call it with exactly that plain-object shape.
  // Returning {} here (rather than throwing on the missing req.on) keeps
  // those pre-existing tests passing unmodified and matches _readFormBody's
  // own safe-default behaviour on parse failure.
  if (typeof req.on !== 'function') return Promise.resolve({});
  return new Promise(function(resolve) {
    var raw = '';
    req.on('data', function(c) { raw += c; });
    req.on('end', function() {
      var ct = (req.headers && req.headers['content-type']) || '';
      if (ct.indexOf('application/json') !== -1) {
        try { resolve(JSON.parse(raw)); } catch (_) { resolve({}); }
      } else {
        var params = new URLSearchParams(raw);
        var obj = {};
        params.forEach(function(v, k) { obj[k] = v; });
        resolve(obj);
      }
    });
    req.on('error', function() { resolve({}); });
  });
}

async function handlePostProductNew(req, res, _next, pool, posthog) {
  req.body = await _readBody(req);
  var draft = await _productDraft.generateProductDraft({
    name: (req.body && req.body.name) || '',
    description: (req.body && req.body.description) || ''
  });
  var body = JSON.stringify({ draft: draft });
  if (res.json) {
    res.json({ draft: draft }); // test mock path
  } else {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(body);
  }
}

async function handlePostProductConfirm(req, res, _next, pool, posthog) {
  // rcfc-s1 Task 3 -- CSRF guard first, matching handlePostGuardrailsForm /
  // handlePostProductModule. csrfGuard reads and caches the body itself; the
  // _readBody call below (unchanged) picks it up via its own req.body !==
  // undefined short-circuit.
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  req.body = await _readBody(req);
  var _pool = pool;
  var _ph = posthog || _posthog;
  var tenantId = req.session && req.session.tenantId;

  // Ensure context columns exist — idempotent no-op once columns are present
  await Promise.all([
    _pool.query('ALTER TABLE products ADD COLUMN IF NOT EXISTS mission TEXT'),
    _pool.query('ALTER TABLE products ADD COLUMN IF NOT EXISTS roadmap TEXT'),
    _pool.query('ALTER TABLE products ADD COLUMN IF NOT EXISTS tech_stack TEXT'),
    _pool.query('ALTER TABLE products ADD COLUMN IF NOT EXISTS constraints TEXT'),
    _pool.query('ALTER TABLE products ADD COLUMN IF NOT EXISTS architecture_guardrails TEXT')
  ]).catch(function(e) { console.error('[psh-s3] column migration error:', e.message); });
  var name = (req.body && req.body.name) || '';
  var description = (req.body && req.body.description) || '';
  var mission = (req.body && req.body.mission) || '';
  var techStack = (req.body && req.body.techStack) || '';
  var constraints = (req.body && req.body.constraints) || '';
  var roadmap = (req.body && req.body.roadmap) || '';
  var architectureGuardrails = (req.body && req.body.architectureGuardrails) || '';

  // Path traversal guard on name
  if (name.indexOf('..') !== -1 || name.indexOf('/') !== -1 || name.indexOf('\\') !== -1) {
    if (res.status) { res.status(400).json({ error: 'invalid product name' }); }
    else { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'invalid product name' })); }
    return;
  }

  // Solo plan: max 1 product
  if (!_isTeamPlan(req.session) && _pool) {
    var existing = await _pool.query('SELECT product_id FROM products WHERE tenant_id = $1', [tenantId]);
    if (existing.rows.length >= 1) {
      if (res.status) { res.status(403).json({ reason: 'plan_limit', upgradeRequired: true }); }
      else { res.writeHead(302, { 'Location': '/products/new?error=plan_limit' }); res.end(); }
      return;
    }
  }

  var r = await _pool.query(
    `INSERT INTO products (tenant_id, name, description, mission, tech_stack, constraints, roadmap, architecture_guardrails, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING product_id`,
    [tenantId, name, description, mission, techStack, constraints, roadmap, architectureGuardrails, tenantId]
  );
  var productId = r.rows[0].product_id;

  _ph.capture(tenantId, 'product_created', {
    productId: productId,
    tenantId: tenantId,
    plan: req.session && req.session.plan
  });

  // Redirect to the product view after creation
  if (res.status) {
    res.status(201).json({ product_id: productId }); // test mock path
  } else {
    res.writeHead(302, { 'Location': '/products/' + productId });
    res.end();
  }
}

/**
 * pan-s1: shared products-for-sidebar summary, extracted out of
 * handleGetDashboard's own inline query (which previously computed the same
 * per-product journey count only for its own card rendering). Returns
 * [{productId, name, journeyCount}] plus the tenant's no-product journey
 * count -- both feed the sidebar's Products section on every wired page
 * (handleGetDashboard, handleGetProductView, handleGetJourney), so the
 * count shown in the sidebar always matches the same journeys table these
 * pages already query, regardless of which page's body is rendering.
 */
async function getProductsNavSummary(pool, tenantId) {
  var products = (await pool.query(
    'SELECT product_id, name, created_at FROM products WHERE tenant_id = $1 ORDER BY created_at DESC',
    [tenantId]
  )).rows;
  var withStats = await Promise.all(products.map(async function(p) {
    var journeyRows = (await pool.query(
      'SELECT journey_id, created_at AS updated_at FROM journeys WHERE product_id = $1',
      [p.product_id]
    )).rows;
    var lastUpdated = journeyRows.reduce(function(mx, j) {
      return (!mx || j.updated_at > mx) ? j.updated_at : mx;
    }, null);
    return {
      productId: p.product_id,
      name: p.name,
      journeyCount: journeyRows.length,
      lastUpdated: lastUpdated
    };
  }));
  var noProductRows = (await pool.query(
    'SELECT journey_id FROM journeys WHERE tenant_id = $1 AND product_id IS NULL',
    [tenantId]
  )).rows;
  return { products: withStats, noProductJourneyCount: noProductRows.length };
}

// pncg-s1: shared wrapper so every route handler that wants the persistent
// Products sidebar doesn't have to remember to call getProductsNavSummary
// and thread its 3 fields into renderShell itself -- forgetting this is
// exactly the bug class this story fixes (see decisions.md, ARCH entry).
// Lives here (not html-shell.js) to avoid a circular dependency:
// html-shell.js must not require products.js, since products.js already
// requires html-shell.js for renderShell.
async function renderShellWithNav(pool, tenantId, opts) {
  opts = opts || {};
  var navSummary = await getProductsNavSummary(pool, tenantId);
  var mergedOpts = Object.assign({}, opts, {
    products: navSummary.products,
    activeProductId: opts.activeProductId || null,
    noProductJourneyCount: navSummary.noProductJourneyCount
  });
  return _htmlShell.renderShell(mergedOpts);
}

/**
 * wnl-s3: whether any non-terminal pipeline-state.json feature exists with
 * no matching journey-store record at all -- a feature authored entirely
 * via Claude Code CLI that has never had a real web-UI session/journey
 * created for it yet (so it necessarily has no product assigned either,
 * since product assignment happens on the journey record). Reuses
 * journey.js's own canonical _mergeStateFeaturesIntoJourneyList (ADR-028:
 * one canonical builder per derived structure) rather than re-deriving
 * the same "what no-product work exists" answer independently -- a
 * naive Postgres-only noProductJourneyCount check misses exactly this
 * case, which is the root cause this story exists to fix.
 * Lazy-requires ./journey inside the function body (not at module
 * scope) because journey.js itself requires products.js at module scope
 * (getProductsNavSummary/renderShellWithNav) -- a top-level require here
 * would be circular.
 * @param {string} repoRoot
 * @returns {boolean}
 */
function _hasUnbackfilledCliFeatures(repoRoot) {
  var allJourneys = [];
  try {
    allJourneys = _journeyStoreModule.listJourneys ? _journeyStoreModule.listJourneys(repoRoot) : [];
  } catch (_) {
    allJourneys = [];
  }
  var merged;
  try {
    merged = require('./journey')._mergeStateFeaturesIntoJourneyList(allJourneys, repoRoot);
  } catch (_) {
    return false;
  }
  return merged.length > allJourneys.length;
}

async function handleGetDashboard(req, res, _next, pool) {
  var _pool = pool;
  var tenantId = req.session && req.session.tenantId;
  var login = req.session && req.session.login;
  var isAdmin = !!(req.session && isEffectivelyAdmin(req.session));
  // ibg-s1 (AC1): forward the active impersonation state (if any) so
  // renderShell can surface the persistent banner on /dashboard, matching
  // dashboard.js's handleDashboard -- this route previously never read
  // req.session.impersonation at all, so the banner silently never rendered
  // here even while impersonating.
  var _imp = req.session && req.session.impersonation;
  var impersonation = (_imp && _imp.active && _imp.target)
    ? { active: true, targetLogin: _imp.target.login, targetTenantId: _imp.target.tenantId, csrfToken: await _csrf.generateCsrfToken(req) }
    : null;

  // kbc-s1 (AC4): GET /dashboard?view=board -- tenant-scope kanban board,
  // aggregating every journey across every product this tenant owns onto
  // one set of stage columns, via the same shared renderer used by product
  // and org scope. Mirrors the exact ?view=board convention the removed
  // /features route used, per the story's Architecture Constraints.
  if (req.query && req.query.view === 'board') {
    // bvnd-s1: the board branch previously omitted `products` from
    // renderShell(), which silently drops the ENTIRE Products sidebar
    // section (html-shell.js's renderProductsSection() hard-returns '' when
    // products is falsy) -- including "See all products" and the "+ New
    // product" button. Per pan-s1's own removal of the old top-level
    // Dashboard/Home/Journeys/Skills nav items, that section is now the
    // ONLY remaining route into /dashboard or /products/new, so a user
    // landing on ?view=board with no products had no path forward at all.
    // Live-confirmed against a real paying beta user (Abhijeet Singh) --
    // see workspace/capture-log.md, 2026-08-25.
    var boardNavSummary = await getProductsNavSummary(_pool, tenantId);
    var tenantColumns = await buildTenantKanbanColumns(_pool, tenantId);
    var tenantHtml = _kanbanView.renderKanban({ columns: tenantColumns, csrfToken: await _boardCsrfToken(req) });
    if (boardNavSummary.products.length === 0 && boardNavSummary.noProductJourneyCount === 0) {
      tenantHtml = '<div style="padding:48px 0;text-align:center;color:var(--muted)">' +
          '<p style="font-size:18px;margin:0 0 12px">No products yet</p>' +
          '<p id="sw-products-empty-hint" style="font-size:14px;margin:0 0 20px;color:var(--muted)">A product organizes your epics, features, and journeys — you can connect a GitHub repo to it anytime.</p>' +
          '<a href="/products/new" style="display:inline-block;padding:10px 20px;background:var(--accent);color:#fff;border-radius:6px;text-decoration:none;font-weight:500">Create your first product →</a>' +
        '</div>' + tenantHtml;
    }
    // kbsf-s1: renderKanban()'s <style> block references shared design-token
    // custom properties (var(--surface) etc.) that are only defined inside
    // renderShell()'s :root block -- must wrap here or every token resolves
    // to nothing and the board renders unstyled.
    _sendKanbanHtml(res, _htmlShell.renderShell({
      title: 'Kanban board',
      bodyContent: tenantHtml,
      user: { login: req.session && req.session.login },
      active: 'dashboard',
      products: boardNavSummary.products,
      activeProductId: null,
      noProductJourneyCount: boardNavSummary.noProductJourneyCount,
      isAdmin: isAdmin,
      impersonation: impersonation
    }));
    return;
  }

  var navSummary = await getProductsNavSummary(_pool, tenantId);
  var cards = navSummary.products.map(function(p) {
    return {
      product_id: p.productId,
      name: _escapeHtml(p.name),
      featureCount: p.journeyCount,
      lastUpdated: p.lastUpdated
    };
  });
  if (res.json) {
    res.json({ products: cards, showCta: cards.length === 0 });
  } else {
    var repoRoot = _repoRootAdapter.getRepoRoot(req);
    var hasNoProductWork = navSummary.noProductJourneyCount > 0 || _hasUnbackfilledCliFeatures(repoRoot);

    // dsa-s2 Task 2 (AC5) -- real pending sign-off items, mapped via Tasks
    // 1-3's already-reviewed _mapPendingActionsForDashboard. Degrades to an
    // empty list on any adapter failure -- matches dashboard.js's own
    // handleDashboard try/catch contract exactly, never fails the page render.
    var pendingResult;
    try {
      pendingResult = await _actionQueueAdapter.getPendingActions({ id: req.session && req.session.userId, login: login }, req.session && req.session.accessToken);
    } catch (err) {
      pendingResult = { items: [], bannerMessage: null };
    }
    var mapped = _dashboardDataWiring._mapPendingActionsForDashboard(pendingResult);

    // dsa-s2 Task 2 (AC7) -- real in-progress-session count and recent
    // completed-stage data, derived via Tasks 1-3's already-reviewed
    // _deriveDashboardJourneyData. Reuses the `repoRoot`/`tenantId` locals
    // already resolved above/at the top of this function (Architecture
    // Constraints: products.js already resolves both -- do not re-derive).
    // Tenant-filter correctness fix preserved exactly: only exclude a
    // journey when it HAS a tenantId that mismatches the session's -- an
    // untagged legacy journey (tenantId: null) stays visible.
    var journeys;
    try {
      var allJourneys = _journeyStoreModule.listJourneys(repoRoot);
      journeys = allJourneys.filter(function(j) { return !(j.tenantId && j.tenantId !== tenantId); });
    } catch (err) {
      journeys = [];
    }
    var journeyData = _dashboardDataWiring._deriveDashboardJourneyData(journeys, 5);

    // dssc-s1 -- the "Run a skill" cards' forms need a real CSRF token or
    // every submission is unconditionally rejected by csrfGuard (routes/skills.js).
    var csrfToken = await _csrf.generateCsrfToken(req);

    var html = _renderProductDashboard(cards, login, navSummary.products, null, navSummary.noProductJourneyCount, isAdmin, hasNoProductWork, impersonation, csrfToken, { pendingActionsCount: mapped.pendingActionsCount, actions: mapped.actions, inProgressCount: journeyData.inProgressCount, recent: journeyData.recent });

    // rpiw-s1: identify() + login_completed on the route real authenticated
    // users actually land on -- SECURITY: only login/tenantId are ever
    // passed, never req.session.accessToken (matches journey.js's existing
    // buildDashboardPostHogScript pattern, NFR-T1/T11).
    var posthogKey = process.env.POSTHOG_KEY || '';
    if (posthogKey) {
      var phScript = _posthogClientSnippet.buildPostHogScript(posthogKey, {
        identify: { login: login, tenantId: tenantId },
        captureEvent: 'login_completed'
      });
      html = html.replace('</body>', phScript + '</body>');
    }

    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  }
}

// pls-s1: the page body for GET /products. Since dsa-s2 the dashboard body no longer lists products (the
// sidebar does), so this is the one page whose body lists every product the tenant owns. CSS variables only
// (no hard-coded colours); product names are escaped; links go to the existing product page.
function _renderProductsList(products) {
  if (!products || products.length === 0) {
    return '<div style="padding:48px 0;text-align:center;color:var(--muted)">' +
        '<p style="font-size:18px;margin:0 0 12px">No products yet</p>' +
        '<p style="font-size:14px;margin:0 0 20px;color:var(--muted)">A product organizes your epics, features, and journeys.</p>' +
        '<a href="/products/new" style="display:inline-block;padding:10px 20px;background:var(--accent-soft);color:var(--ink);border:1px solid var(--line);border-radius:6px;text-decoration:none;font-weight:500">Create your first product</a>' +
      '</div>';
  }
  var cards = products.map(function(p) {
    var count = p.journeyCount === 1 ? '1 feature' : String(p.journeyCount || 0) + ' features';
    var updated = p.lastUpdated ? 'Updated ' + _escapeHtml(String(p.lastUpdated).slice(0, 10)) : 'No activity yet';
    return '<a href="/products/' + _escapeHtml(encodeURIComponent(String(p.productId))) + '" style="display:block;padding:16px 20px;background:var(--surface);border:1px solid var(--line);border-radius:8px;text-decoration:none;color:var(--ink)">' +
        '<span style="display:block;font-size:16px;font-weight:600">' + _escapeHtml(p.name) + '</span>' +
        '<span style="display:block;margin-top:4px;font-size:13px;color:var(--muted)">' + count + ' &middot; ' + updated + '</span>' +
      '</a>';
  }).join('');
  return '<div style="display:grid;gap:12px">' + cards + '</div>';
}

async function handleGetProductsList(req, res, _next, pool) {
  var tenantId = req.session && req.session.tenantId;
  var login = req.session && req.session.login;
  var isAdmin = !!(req.session && isEffectivelyAdmin(req.session));
  // Same tenant-scoped helper the sidebar and dashboard use; renderShellWithNav fetches it again for the sidebar
  // (a handful of products, same cost every page already pays).
  var navSummary = await getProductsNavSummary(pool, tenantId);
  var html = await renderShellWithNav(pool, tenantId, {
    title: 'Products',
    bodyContent: '<div style="max-width:1040px"><h1 style="margin:0 0 20px;font-size:24px">Products</h1>' + _renderProductsList(navSummary.products) + '</div>',
    user: { login: login },
    active: 'products',
    isAdmin: isAdmin
  });
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

async function handleGetProductNew(req, res, pool) {
  var login = req.session && req.session.login;
  var tenantId = req.session && req.session.tenantId;
  var isAdmin = !!(req.session && isEffectivelyAdmin(req.session));
  var errorParam = req.query && req.query.error;
  var error = errorParam === 'plan_limit' ? 'Your plan allows 1 product. Upgrade to create more.' : null;
  var navSummary = await getProductsNavSummary(pool, tenantId);
  var html = _renderProductNew(login, error, isAdmin, await _csrf.generateCsrfToken(req), navSummary.products, navSummary.noProductJourneyCount);
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

async function handleGetProductView(req, res, _next, pool) {
  var _pool = pool;
  var productId = req.params && req.params.id;
  var tenantId = req.session && req.session.tenantId;
  var login = req.session && req.session.login;
  var isAdmin = !!(req.session && isEffectivelyAdmin(req.session));
  // bri-s3.4: this lookup previously had no tenant_id filter at all -- any
  // authenticated user of any tenant could view any other tenant's product
  // (and its feature list) by guessing/knowing the product ID. 404 (not 403)
  // for a missing/mismatched tenant, consistent with the existing
  // FORBIDDEN-vs-NOT_FOUND policy in middleware/journey-access.js.
  var prodRow = (await _pool.query(
    'SELECT name, tenant_id, repo_owner, repo_name FROM products WHERE product_id = $1',
    [productId]
  )).rows[0];
  if (!prodRow || prodRow.tenant_id !== tenantId) {
    if (res.status) { res.status(404).json({ error: 'not found' }); }
    else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' })); }
    return;
  }
  var productName = prodRow.name;
  // ep4-s2 -- the product's own tenant ownership is already verified above,
  // so this query (scoped by product_id) is tenant-safe by construction.
  // Earliest journey only (AC2's own "first associated journey" wording) --
  // multiple-journey-link UI is explicit story Out of Scope.
  // ppp-s1: every read below that does not depend on another is STARTED here, together, and awaited at the
  // point it was awaited before (same error behaviour, same fallbacks). _early() marks a started promise as
  // handled so an earlier await throwing can never leave it as an unhandled rejection.
  var _early = function(p) { p.catch(function() {}); return p; };
  var _pFirstJourney = _early(_pool.query(
    'SELECT id FROM customer_journeys WHERE product_id = $1 ORDER BY created_at ASC LIMIT 1',
    [productId]
  ));
  var _pRollup = _early(_pool.query(
    'SELECT dod_status_counts, health_counts, test_coverage, ac_coverage, taxonomy, synced_at FROM product_rollups WHERE product_id = $1',
    [productId]
  ));
  var _pRows = _early(_pool.query(
    "SELECT journey_id, feature_slug, data->>'activeSkill' AS stage, data->>'displayName' AS display_name FROM journeys WHERE product_id = $1",
    [productId]
  ));
  var _pModules = _early(Promise.resolve().then(function() { return _modulesAdapter.listModules(productId, tenantId); }));
  var _pAssignments = _early(Promise.resolve().then(function() { return _modulesAdapter.getFeatureModuleAssignments(productId, tenantId); }));
  var _pDefaultPod = _early(Promise.resolve().then(function() { return getProductDefaultPod(_pool, tenantId, productId); }));
  var _pNav = res.json ? null : _early(Promise.resolve().then(function() { return getProductsNavSummary(_pool, tenantId); }));
  var _pIncidents = res.json ? null : _early(Promise.resolve().then(function() { return _fetchIncidentStoreRaw(prodRow.repo_owner, prodRow.repo_name, req.session && req.session.accessToken); }));
  var firstJourneyRow = (await _pFirstJourney).rows[0];
  var firstJourneyId = firstJourneyRow ? firstJourneyRow.id : null;
  var rollupRow = (await _pRollup).rows[0] || null;
  var isSyncing = _productRollup.isSyncInProgress(productId);
  // tmc-s1 (AC8, unification revision): module assignment for journeys is no
  // longer read from journeys.module_id directly -- that column is inert
  // (see decisions.md REVISION entry). featureModuleAssignments (fetched
  // below, keyed by feature_slug) is consulted instead, the same map the
  // taxonomy section uses -- one read path for both sections.
  var rows = (await _pRows).rows;
  // a4 -- fetch the product's curated modules (A1) for module-grouped
  // rendering (AC1). The adapter's stub default throws (D37) when unwired;
  // production server.js always wires it unconditionally (a1), so this only
  // ever falls back to [] in test doubles that don't exercise modules at
  // all -- matching AC4's own "zero modules" flat-fallback spirit rather
  // than masking a real production misconfiguration.
  var modules = [];
  try {
    modules = await _pModules;
  } catch (_) {
    modules = [];
  }
  // tmc-s1 (AC2) -- single query, regardless of taxonomy feature count, to
  // fetch every feature-slug -> module_id assignment for this product. This
  // is the join that lets a product's real GitHub-synced taxonomy (not just
  // placeholder journeys) be classified and rendered by module, and (AC8)
  // the same map journeys-sourced epics now use instead of journeys.module_id.
  var featureModuleAssignments = {};
  try {
    featureModuleAssignments = await _pAssignments;
  } catch (_) {
    featureModuleAssignments = {};
  }
  var features = rows.map(function(j) {
    return {
      journey_id: j.journey_id,
      stage: j.stage || 'discovery',
      health: 'green',
      featureSlug: j.feature_slug,
      displayName: j.display_name || null,
      moduleId: featureModuleAssignments.hasOwnProperty(j.feature_slug) ? featureModuleAssignments[j.feature_slug] : null
    };
  });
  if (res.json) {
    var defaultPod = await _pDefaultPod;
    res.json({ features: features, defaultPod: defaultPod });
  } else {
    // fix-forward (post-a1): the module-management form needs a CSRF token
    // to submit create/rename/delete, matching every other mutating form in
    // this app (settings.js's Credits/Billing tabs, etc.).
    var csrfToken = await _csrf.generateCsrfToken(req);
    // ppp-s1: the decisions read (cached; a cold slug costs one GitHub request) is the slowest independent read, so
    // it is started here, as soon as the slugs are known, and awaited below where it was consumed before.
    var _pDecisions = _early(Promise.resolve().then(function() {
      var _drToken = req.session && req.session.accessToken;
      if (!(prodRow.repo_owner && prodRow.repo_name && _drToken)) { return []; }
      var _drTaxonomy = (rollupRow && rollupRow.taxonomy) ? _parseJsonbField(rollupRow.taxonomy, null) : null;
      var _drSlugs = _productRollup.mergeFeatureSources(_drTaxonomy, features).map(function(item) { return item.featureSlug || item.slug; });
      return _decisionsReactiveSource.fetchReactiveDecisionsForFeaturesCached(prodRow.repo_owner, prodRow.repo_name, _drSlugs, _drToken);
    }));
    // fps-s1 (AC6): ONE batched artefact-count read for the whole render,
    // reusing s2.2's existing seam (same pattern already used for the
    // kanban board) -- never a per-row query. AC4: a failed/unavailable
    // read degrades to {} (every row's own fallback handles that).
    var artefactCountsByJourneyId = {};
    try {
      artefactCountsByJourneyId = await _getArtefactCountsBulk(rows.map(function(j) { return j.journey_id; }));
    } catch (_) {
      artefactCountsByJourneyId = {};
    }
    // sob-s1 (AC4, AC6, review finding 1-M1): built from mergedItems (the
    // real mergeFeatureSources output), NOT the raw rows array
    // _getArtefactCountsBulk above uses -- mergedItems includes
    // taxonomy-only entries with no journeyId at all. _renderProductView
    // performs this exact same merge internally to build the array that
    // actually gets rendered by _renderConsolidatedFeaturesSection; this is
    // a second, cheap, pure call to the same deterministic merge so the
    // async bulk-read can happen here (handleGetProductView) while
    // _renderProductView/_renderConsolidatedFeaturesSection/_renderPvcItemRow
    // all stay synchronous, preserving every existing caller/test's
    // synchronous contract (AC7: exactly one call per render).
    var sessionOriginByJourneyId = {};
    try {
      var _sobTaxonomy = (rollupRow && rollupRow.taxonomy) ? _parseJsonbField(rollupRow.taxonomy, null) : null;
      var _sobMergedItems = _productRollup.mergeFeatureSources(_sobTaxonomy, features);
      var _sobJourneyIds = _sobMergedItems.filter(function(item) { return !!item.journeyId; }).map(function(item) { return item.journeyId; });
      sessionOriginByJourneyId = await _getSessionOriginBulk(_sobJourneyIds);
    } catch (_) {
      sessionOriginByJourneyId = {};
    }
    // urpv-s3 (AC1-AC4): live per-request decisions.md fetch for every
    // distinct feature on the page, via the existing fetchRepoPath adapter
    // with this product's own repo_owner/repo_name and the session's own
    // accessToken (ADR-025). Done here (async) so the render path stays
    // synchronous. Any failure degrades to [] -- never blocks the page.
    var decisionsReactiveItems = [];
    try {
      decisionsReactiveItems = await _pDecisions;
    } catch (_) {
      decisionsReactiveItems = [];
    }
    var navSummary = await _pNav;
    // mtrr-s2 (AC1/AC3): only attempt the picker when there's no repo
    // connected yet and the session actually has a GitHub accessToken --
    // a session with no token (Google/email login) falls straight to the
    // manual URL-entry fallback with no picker attempt at all (that's
    // prc-s1.2 AC3's existing account-linking gap, not this story's
    // concern). Any listing failure (rate limit, scope, network) resolves
    // to {ok:false, message} rather than throwing, per repo-picker.js's
    // contract -- the page render itself is never blocked by a GitHub API
    // failure.
    var repoPickerResult = null;
    var accessTokenForPicker = req.session && req.session.accessToken;
    if (!prodRow.repo_owner && !prodRow.repo_name && accessTokenForPicker) {
      repoPickerResult = await _repoPicker.getAccessibleRepos(accessTokenForPicker, _repoAdapter.listRepos);
    }
    // ep1-s2 (Task 6, 3d): fetch the product's current default pod for the
    // "Pod & Team" section's initial (non-AJAX) render.
    var defaultPod = await _pDefaultPod;
    // itar-s3: incident records from the connected repo (silent fallback to []).
    // ddft-s5: ONE fetch of the shared store feeds both the incidents and deferred-items sections.
    var incidentStoreRaw = await _pIncidents;
    var incidents = _parseIncidentRecords(incidentStoreRaw);
    var deferredItems = _parseDeferredItemRecords(incidentStoreRaw);
    // urpv-s4: pod attribution for the reactive-vs-planned rollup. Reuses the default pod read above (no second read).
    var podContext = await _reactivePodRollup.resolvePodContext(_pool, tenantId, features.map(function(f) { return f.journey_id; }), defaultPod);
    var html = _renderProductView(productName, productId, features, login, rollupRow, isSyncing, prodRow.repo_owner, prodRow.repo_name, modules, csrfToken, featureModuleAssignments, artefactCountsByJourneyId, navSummary.products, navSummary.noProductJourneyCount, repoPickerResult, isAdmin, sessionOriginByJourneyId, defaultPod, firstJourneyId, decisionsReactiveItems, incidents, podContext, deferredItems);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  }
}

/**
 * pr-s3 AC2/AC4 -- POST /products/:id/sync: triggers a new sync of the
 * product's connected repo's pipeline-state.json, writing a fresh rollup to
 * the cache table. Rejects with 409 if a sync for this product is already
 * in flight (AC4) rather than starting a second concurrent fetch.
 */
async function handlePostProductSync(req, res, _next, pool, posthog) {
  var _pool = pool;
  var productId = req.params && req.params.id;
  var tenantId = req.session && req.session.tenantId;
  var accessToken = req.session && req.session.accessToken;

  var prodRow = (await _pool.query(
    'SELECT product_id, tenant_id FROM products WHERE product_id = $1',
    [productId]
  )).rows[0];
  if (!prodRow || prodRow.tenant_id !== tenantId) {
    if (res.status) { res.status(404).json({ error: 'not found' }); }
    else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' })); }
    return;
  }

  if (_productRollup.isSyncInProgress(productId)) {
    if (res.status) { res.status(409).json({ error: 'A sync for this product is already in progress' }); }
    else { res.writeHead(409, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'A sync for this product is already in progress' })); }
    return;
  }

  var repoRow = (await _pool.query(
    'SELECT repo_owner, repo_name FROM products WHERE product_id = $1',
    [productId]
  )).rows[0];
  if (!repoRow || !repoRow.repo_owner || !repoRow.repo_name) {
    if (res.status) { res.status(400).json({ error: 'This product has no GitHub repo configured.' }); }
    else { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'This product has no GitHub repo configured.' })); }
    return;
  }

  // pst-s1 (AC1): respond immediately -- never block the HTTP response on the
  // GitHub fetch + rollup computation, which can exceed the platform's own
  // reverse-proxy timeout for large connected repos. triggerProductSync's own
  // in-flight guard (_syncsInProgress) is set synchronously before its first
  // await, so isSyncInProgress() already reflects "in progress" by the time
  // this response is sent -- the client's first status poll will see it.
  if (res.status) { res.status(202).json({ started: true }); }
  else { res.writeHead(202, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ started: true })); }

  // pst-s1 (AC3): no HTTP request is waiting to observe a background failure
  // directly -- log it server-side so it stays diagnosable rather than
  // becoming a silent, unhandled promise rejection.
  _productRollup.triggerProductSync(_pool, _pipelineStateFetchAdapter, {
    productId: productId,
    repoOwner: repoRow.repo_owner,
    repoName: repoRow.repo_name,
    accessToken: accessToken
  }).catch(function(err) {
    console.error('[product-sync] background sync failed for product ' + productId + ':', err.message);
  });
}

/**
 * pst-s1 (AC4): GET /products/:id/sync/status -- lightweight status check the
 * client polls after triggering a fire-and-forget sync (handlePostProductSync).
 * Backed entirely by the existing isSyncInProgress guard -- no new
 * state-tracking mechanism.
 */
async function handleGetProductSyncStatus(req, res, _next, pool) {
  var _pool = pool;
  var productId = req.params && req.params.id;
  var tenantId = req.session && req.session.tenantId;

  var prodRow = (await _pool.query(
    'SELECT product_id, tenant_id FROM products WHERE product_id = $1',
    [productId]
  )).rows[0];
  if (!prodRow || prodRow.tenant_id !== tenantId) {
    if (res.status) { res.status(404).json({ error: 'not found' }); }
    else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' })); }
    return;
  }

  var inProgress = _productRollup.isSyncInProgress(productId);
  if (res.status) { res.status(200).json({ inProgress: inProgress }); }
  else { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ inProgress: inProgress })); }
}

/**
 * prc-s4.2: DELETE /products/:id — hard-delete a product and its wuce-side
 * data (journeys). The underlying GitHub repo is NEVER
 * touched by this handler -- no fetch()/https call of any kind is made here,
 * by design (MVP scope: detach only, never delete the repo). Tenant-scoped:
 * a product not owned by the caller's tenant returns 404 (not 403), matching
 * the existing FORBIDDEN-vs-NOT_FOUND policy used elsewhere in this file
 * (handleGetProductView, handleGetProductKanban).
 */
async function handleDeleteProduct(req, res, _next, pool, posthog) {
  var _pool = pool;
  var _ph = posthog || _posthog;
  var productId = req.params && req.params.id;
  var tenantId = req.session && req.session.tenantId;

  var prodRow = (await _pool.query(
    'SELECT product_id, tenant_id FROM products WHERE product_id = $1',
    [productId]
  )).rows[0];
  if (!prodRow || prodRow.tenant_id !== tenantId) {
    if (res.status) { res.status(404).json({ error: 'not found' }); }
    else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' })); }
    return;
  }

  // Hard delete, wuce-side data only. Never a GitHub API call -- the repo
  // (if any is connected) is left completely untouched. Explicit DELETEs
  // (not relying on ON DELETE CASCADE/SET NULL alone) so the deletion is
  // directly assertable and journeys are actually removed, not orphaned
  // with product_id set to NULL (journeys.product_id is ON DELETE SET NULL,
  // which would leave stale rows behind -- not what AC1 requires).
  // vdp-s1, vdp-s2: every table in JOURNEY_CHILD_TABLES (session_turns, artefacts)
  // REFERENCES journeys(journey_id) with no cascade, so a journey that has rows in
  // any of them cannot be deleted until they go. The names are a frozen constant.
  for (var ct = 0; ct < JOURNEY_CHILD_TABLES.length; ct++) {
    await _pool.query('DELETE FROM ' + JOURNEY_CHILD_TABLES[ct] + ' WHERE journey_id IN (SELECT journey_id FROM journeys WHERE product_id = $1)', [productId]);
  }
  await _pool.query('DELETE FROM journeys WHERE product_id = $1', [productId]);
  await _pool.query('DELETE FROM products WHERE product_id = $1', [productId]);

  _ph.capture(tenantId, 'product_deleted', {
    productId: productId,
    tenantId: tenantId,
    deletedBy: req.session && req.session.login
  });

  if (res.status) {
    res.status(200).json({ deleted: true, product_id: productId });
  } else {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ deleted: true, product_id: productId }));
  }
}

/**
 * prc-s2.1: POST /products/:id/repo/create -- create a brand-new GitHub repo
 * under the operator's own account (ADR-020: their own OAuth token, never a
 * service account) and populate the product's repo_provider/repo_owner/
 * repo_name columns. AC3: sessions with no GitHub accessToken (Google/email
 * auth) are directed to the existing GET /settings/link-account/github/start
 * flow -- no GitHub API call is attempted and no columns are written. AC4:
 * the UPDATE completes before any response is sent, so there is never a
 * window where the product looks configured but isn't.
 */
async function handlePostProductRepoCreate(req, res, _next, pool, posthog) {
  req.body = await _readBody(req);
  var _pool = pool;
  var _ph = posthog || _posthog;
  var productId = req.params && req.params.id;
  var tenantId = req.session && req.session.tenantId;
  var token = req.session && req.session.accessToken;
  var name = (req.body && req.body.name) || '';

  if (!token) {
    var linkBody = { error: 'A GitHub account must be linked before creating a repo.', linkUrl: '/settings/link-account/github/start' };
    if (res.status) { res.status(403).json(linkBody); }
    else { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(linkBody)); }
    return;
  }

  var created;
  try {
    created = await _repoAdapter.createRepo(token, name);
  } catch (err) {
    var status = (err && err.name === 'RepoNameTakenError') ? 409 : 502;
    var errBody = { error: (err && err.message) || 'Failed to create repo' };
    if (res.status) { res.status(status).json(errBody); }
    else { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(errBody)); }
    return;
  }

  var owner = created && created.owner && created.owner.login;
  var repoName = created && created.name;

  // das-s3: migrated from a duplicate raw UPDATE to the shared
  // _applyRepoChange consolidation point (product-repo.js) -- the same code
  // path handlePostConnectRepo and handlePutProductEdit already use (prc-s4.1
  // precedent). This is what gives this brand-new-repo flow the das-s3
  // backfill feature automatically, with no separate backfill call here.
  // The repo was just created under this same token, so _applyRepoChange's
  // own access-verification step is a real (if redundant-by-construction)
  // GitHub check, not a special case -- one uniform path for all three
  // callers, per the story's Architecture Constraints.
  var productRepoModule = require('./product-repo');
  var repoResult = await productRepoModule._applyRepoChange(_pool, productId, tenantId, owner, repoName, token);

  if (!repoResult.success) {
    var failBody = { error: repoResult.error };
    if (res.status) { res.status(repoResult.statusCode).json(failBody); }
    else { res.writeHead(repoResult.statusCode, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(failBody)); }
    return;
  }

  _ph.capture(tenantId, 'product_repo_created', {
    productId: productId,
    tenantId: tenantId,
    repoOwner: owner,
    repoName: repoName
  });

  // prc-s2.2: bootstrap the newly created empty repo with the skills
  // framework (.github/skills/, .github/templates/, scripts/) via the
  // GitHub Git Data API, committed under the operator's own identity
  // (req.session.login, ADR-020). Bootstrap failure does not roll back the
  // already-created repo/product-row update (AC1-4 concern bootstrap's own
  // commit correctness, not repo-creation transactionality) -- it is
  // reported in the response so the caller can retry or surface a warning.
  var bootstrapResult = null;
  var bootstrapError = null;
  try {
    var bootstrapUser = { login: req.session && req.session.login };
    bootstrapResult = await _repoBootstrap.bootstrapRepo(token, owner, repoName, bootstrapUser);
  } catch (err) {
    bootstrapError = (err && err.message) || 'Bootstrap failed';
  }

  // das-s3: repoResult.backfill (from _applyRepoChange) is always present
  // alongside prc-s2.2's own bootstrap fields -- a brand-new repo just
  // created here has nothing to backfill (AC4, zero completed stages), so
  // backfill will always report {attempted:0, succeeded:0, skipped:[]} on
  // this path, but the field is included for response-shape consistency
  // with the other two entry points that call _applyRepoChange.
  var okBody = { repo_provider: 'github', repo_owner: owner, repo_name: repoName, backfill: repoResult.backfill };
  if (bootstrapResult) {
    okBody.bootstrap = { commitSha: bootstrapResult.commitSha, fileCount: bootstrapResult.files.length };
  } else if (bootstrapError) {
    okBody.bootstrapError = bootstrapError;
  }
  if (res.status) { res.status(201).json(okBody); }
  else { res.writeHead(201, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(okBody)); }
}

var STAGE_COLUMNS = ['discovery','benefit-metric','definition','review','test-plan','definition-of-ready','implementation','definition-of-done'];

function _healthLabel(health) {
  if (health === 'red')   return 'Blocked';
  if (health === 'amber') return 'Warning';
  return 'Healthy';
}

function _respondFlagDisabled(res) {
  // bri-s1.5 — shared not-found/disabled response shape for every flag-gated
  // board handler (AC2, AC3). Short-circuits before any DB call so an off flag
  // never even queries tenant-scoped rows.
  if (res.status) {
    res.status(404).json({ error: 'not_found' });
  } else {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'not_found' }));
  }
}

function _sendKanbanHtml(res, html) {
  if (res.contentType) {
    res.contentType('text/html');
    res.send(html);
  } else {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  }
}

/**
 * kbc-s1 (AC1) -- single shared column-building function used by product,
 * org, AND tenant scope. Takes a list of "product journey groups" —
 * [{ productId, productName, journeys: [{ journey_id, feature_slug, stage, health }] }]
 * — flattens every journey across every group, and buckets them onto
 * STAGE_COLUMNS. Product scope calls this with exactly one group and no
 * productName prefix; org and tenant scope call it with N groups (one per
 * product) and prefix each card's title with its product name so cards from
 * different products remain distinguishable on one shared board.
 * @param {Array} productJourneyGroups
 * @returns {Array} STAGE_COLUMNS-shaped columns: [{ stage, cards: [{id, title, health, healthLabel, ready}] }]
 */
function _aggregateJourneysByStage(productJourneyGroups) {
  var allCards = [];
  var sessionIdsToCheck = [];
  (productJourneyGroups || []).forEach(function(group) {
    (group.journeys || []).forEach(function(j) {
      var health = j.health || 'green';
      // fdn-s1: prefer the operator-set displayName over the raw slug,
      // matching every other feature-identity render site.
      var cardLabel = j.display_name || j.feature_slug || j.journey_id;
      var title = group.productName
        ? (group.productName + ': ' + cardLabel)
        : cardLabel;
      var activeSessionId = j.active_session_id || null;
      if (activeSessionId) sessionIdsToCheck.push(activeSessionId);
      allCards.push({
        id: j.journey_id,
        title: title,
        stage: j.stage || 'discovery',
        health: health,
        healthLabel: _healthLabel(health),
        activeSessionId: activeSessionId
      });
    });
  });

  // s1.1 (AC2, AC3): resolve every card's advance-readiness via ONE batched
  // session-store read for the whole board render, keyed by activeSessionId
  // -- never one _getHtmlSession() call per card. A card with no active
  // session (e.g. already complete, or none registered yet) is never ready.
  var sessionsById = _getHtmlSessionsBulk(sessionIdsToCheck);
  allCards.forEach(function(c) {
    var session = c.activeSessionId ? sessionsById[c.activeSessionId] : null;
    // lpw-s3 (#1141): a session still in memory decides; only when it is gone (a restart or deploy) fall back to the
    // journey's own record that this session completed the stage.
    c.ready = session ? session.done === true : !!_completedStageEntryFor(c.id, c.activeSessionId);
  });

  return STAGE_COLUMNS.map(function(stage) {
    return {
      stage: stage,
      cards: allCards
        .filter(function(c) { return c.stage === stage; })
        .map(function(c) { return { id: c.id, title: c.title, health: c.health, healthLabel: c.healthLabel, ready: c.ready }; })
    };
  });
}

/**
 * kbc-s1 (AC2) -- product-scope column builder: wraps a single product's
 * journey rows as one group (no product-name prefix, since every card on a
 * product board is already scoped to that one product) and delegates to the
 * shared _aggregateJourneysByStage function (AC1: no duplicated column-
 * building logic across scopes).
 * @param {Array} rows -- journeys rows: [{ journey_id, feature_slug, stage, health }]
 * @returns {Array} STAGE_COLUMNS-shaped columns
 */
function buildProductKanbanColumns(rows) {
  return _aggregateJourneysByStage([{ productId: null, productName: null, journeys: rows || [] }]);
}

/**
 * kbc-s1 (AC3) -- org-scope column builder: takes the per-product journey
 * groups already fetched for an org (each with its productName) and
 * delegates to the shared _aggregateJourneysByStage function.
 * @param {Array} productJourneyGroups -- [{ productId, productName, journeys }]
 * @returns {Array} STAGE_COLUMNS-shaped columns
 */
function buildOrgKanbanColumns(productJourneyGroups) {
  return _aggregateJourneysByStage(productJourneyGroups);
}

/**
 * kbc-s1 (AC4) -- tenant-scope column builder: fetches every product this
 * tenant owns, then fetches each product's journeys IN PARALLEL via
 * Promise.all (reusing the exact parallelisation pattern handleGetDashboard
 * already uses below, per the DoR assumption and the Performance NFR), then
 * delegates to the same shared _aggregateJourneysByStage function used by
 * product/org scope. This is what makes AC4 a genuine cross-product
 * aggregate rather than accidentally scoped to only the first product found
 * (U4's specific concern).
 * @param {object} pool -- pg Pool (or equivalent .query()-capable client)
 * @param {string} tenantId
 * @returns {Promise<Array>} STAGE_COLUMNS-shaped columns
 */
async function buildTenantKanbanColumns(pool, tenantId) {
  var products = (await pool.query(
    'SELECT product_id, name, created_at FROM products WHERE tenant_id = $1 ORDER BY created_at DESC',
    [tenantId]
  )).rows;

  var productJourneyGroups = await Promise.all(products.map(async function(p) {
    var jRows = (await pool.query(
      "SELECT journey_id, feature_slug, data->>'activeSkill' AS stage, data->>'activeSessionId' AS active_session_id, data->>'displayName' AS display_name FROM journeys WHERE product_id = $1",
      [p.product_id]
    )).rows;
    return { productId: p.product_id, productName: p.name, journeys: jRows };
  }));

  var tenantColumns = _aggregateJourneysByStage(productJourneyGroups);
  // s2.2 (AC4) -- enrich with artefact counts via one batched read, not per-card.
  await _enrichColumnsWithArtefactCounts(tenantColumns);
  return tenantColumns;
}

async function handleGetProductKanban(req, res, _next, pool, posthog) {
  var _pool = pool;
  var _ph = posthog || _posthog;
  var productId = req.params && req.params.id;
  var tenantId = req.session && req.session.tenantId;
  var isAdmin = !!(req.session && isEffectivelyAdmin(req.session));

  // bri-s1.5 AC2 — gate before the DB call; D37: only the shared isEnabled() helper,
  // no bespoke per-flag evaluation logic.
  var _productKanbanOn = await _postHogFlags.isEnabledOrDefault(_flagKeys.PRODUCT_KANBAN_VIEW, { tenantId: tenantId });
  if (!_productKanbanOn) {
    _respondFlagDisabled(res);
    return;
  }

  // bri-s3.4: this handler previously returned any product's kanban board to
  // any authenticated user with no tenant ownership check at all. 404 (not
  // 403) on a missing/mismatched product, matching the FORBIDDEN-vs-NOT_FOUND
  // policy used elsewhere in this codebase (middleware/journey-access.js).
  var _ownerRow = (await _pool.query(
    'SELECT tenant_id FROM products WHERE product_id = $1',
    [productId]
  )).rows[0];
  if (!_ownerRow || _ownerRow.tenant_id !== tenantId) {
    if (res.status) { res.status(404).json({ error: 'not found' }); }
    else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' })); }
    return;
  }

  var rows = (await _pool.query(
    "SELECT journey_id, feature_slug, data->>'activeSkill' AS stage, data->>'activeSessionId' AS active_session_id, data->>'displayName' AS display_name FROM journeys WHERE product_id = $1",
    [productId]
  )).rows;

  // kbc-s1 (AC1, AC2): shared column-builder + shared renderer, real HTML
  // response instead of raw JSON. Data-shaping logic (STAGE_COLUMNS,
  // health labels) is unchanged from before this story -- only the "return
  // raw JSON, no rendering" behaviour is replaced, per the DoR contract.
  var columns = buildProductKanbanColumns(rows);
  // s2.2 (AC4) -- enrich with artefact counts via one batched read, not per-card.
  await _enrichColumnsWithArtefactCounts(columns);

  _ph.capture(tenantId || (req.session && req.session.login), 'kanban_viewed', {
    view: 'product',
    productId: productId,
    tenantId: tenantId,
    featureCount: rows.length
  });

  var html = _kanbanView.renderKanban({ columns: columns, csrfToken: await _boardCsrfToken(req) });
  // kbsf-s1: wrap via renderShell so the shared design-token :root block
  // (defined in html-shell.js, not kanban-view.js) is present -- see tenant
  // scope's identical comment above for the full root-cause explanation.
  _sendKanbanHtml(res, await renderShellWithNav(_pool, tenantId, {
    title: 'Kanban board',
    bodyContent: html,
    user: { login: req.session && req.session.login },
    active: 'dashboard',
    activeProductId: productId,
    isAdmin: isAdmin
  }));
}

async function handleGetOrgKanban(req, res, _next, pool, posthog) {
  var _pool = pool;
  var _ph = posthog || _posthog;
  var tenantId = req.session && req.session.tenantId;
  var isAdmin = !!(req.session && isEffectivelyAdmin(req.session));
  var productFilter = req.query && req.query.product;

  // bri-s1.5 AC3 — gate before any DB call, keyed by tenantId so PostHog's tenant-
  // group targeting (bri-s1.4) applies. Not-found/disabled for a non-targeted tenant
  // never touches the products/journeys query below, so no other tenant's board
  // data can leak even transiently (Security NFR, ADR-025).
  var _orgKanbanOn = await _postHogFlags.isEnabledOrDefault(_flagKeys.ORG_KANBAN_VIEW, { tenantId: tenantId });
  if (!_orgKanbanOn) {
    _respondFlagDisabled(res);
    return;
  }

  var prodRows = (await _pool.query(
    'SELECT product_id, name FROM products WHERE tenant_id = $1',
    [tenantId]
  )).rows;

  var filteredProds = productFilter
    ? prodRows.filter(function(p) { return p.product_id === productFilter; })
    : prodRows;

  var allJourneyCount = 0;
  var productJourneyGroups = [];
  for (var i = 0; i < filteredProds.length; i++) {
    var p = filteredProds[i];
    var jRows = (await _pool.query(
      "SELECT journey_id, feature_slug, data->>'activeSkill' AS stage, data->>'activeSessionId' AS active_session_id, data->>'displayName' AS display_name FROM journeys WHERE product_id = $1 AND tenant_id = $2",
      [p.product_id, tenantId]
    )).rows;
    allJourneyCount += jRows.length;
    productJourneyGroups.push({ productId: p.product_id, productName: p.name, journeys: jRows });
  }

  // kbc-s1 (AC1, AC3): same shared column-builder + shared renderer used by
  // product scope -- not a second, independently-styled implementation.
  var columns = buildOrgKanbanColumns(productJourneyGroups);
  // s2.2 (AC4) -- enrich with artefact counts via one batched read, not per-card.
  await _enrichColumnsWithArtefactCounts(columns);
  await _enrichColumnsWithSessionOrigin(columns); // sob-s3 (AC1-AC4)

  _ph.capture(tenantId || (req.session && req.session.login), 'kanban_viewed', {
    view: 'org',
    tenantId: tenantId,
    productCount: productJourneyGroups.length,
    featureCount: allJourneyCount
  });

  // okf-s1: thread the full, unfiltered product list + current filter value
  // through to renderKanban so it can render a product-filter dropdown --
  // productFilter/prodRows.filter above already did the real filtering
  // correctly; this only adds the UI trigger that was missing.
  var html = _kanbanView.renderKanban({
    columns: columns,
    csrfToken: await _boardCsrfToken(req),
    products: prodRows.map(function(p) { return { id: p.product_id, name: p.name }; }),
    selectedProductId: productFilter || null
  });
  // kbsf-s1: wrap via renderShell -- see product/tenant scope's identical
  // comment for the full root-cause explanation.
  _sendKanbanHtml(res, await renderShellWithNav(_pool, tenantId, {
    title: 'Kanban board',
    bodyContent: html,
    user: { login: req.session && req.session.login },
    active: 'dashboard',
    isAdmin: isAdmin
  }));
}

/**
 * s1.1 -- POST /api/board/journey/:journeyId/advance: the new board-driven
 * "Advance" action. This is a NEW CALLER of the existing, already-proven
 * gate-confirm route (handlePostGateConfirm, routes/journey.js) -- it does
 * NOT reimplement artefact validation, persistence, or stage-advance logic.
 *
 * Flow:
 *   1. Tenant-ownership check (AC4) -- same 404-not-403 policy already used
 *      by handleGetProductKanban (bri-s3.4), applied directly against the
 *      journeys table's own tenant_id column (a journey belongs to exactly
 *      one tenant; no product-table indirection needed for this check).
 *   2. Readiness precondition (AC1/AC2 architecture constraint) -- re-checked
 *      here via the SAME batched bulk-session-read function the board render
 *      uses (AC3), not a second lookup mechanism. A crafted request against a
 *      not-ready journey is rejected even if a client bypassed the board's
 *      own disabled-action UI.
 *   3. Delegates the actual advance to handlePostGateConfirm by invoking it
 *      directly with the real req (same session/journeyId) and a captured
 *      mock res -- this reuses the exact validation/persistence/state-write
 *      code path the chat-session UI's own gate-confirm button already runs,
 *      byte-for-byte (per the story's "no parallel mechanism" constraint).
 *   4. Translates handlePostGateConfirm's raw-HTTP-style outcome (redirect on
 *      success, 422 on validation failure, etc.) into a small JSON response
 *      the board's fetch-based "Advance" button can act on (AC5: the real
 *      failure reason is surfaced, not a generic message).
 *
 * @param {object} req -- must have req.session.tenantId, req.params.journeyId
 * @param {object} res
 * @param {*} _next -- unused, kept for handler-signature parity with sibling handlers
 * @param {object} pool -- pg Pool
 * @param {object} [posthog]
 */
async function handlePostBoardAdvance(req, res, _next, pool, posthog) {
  var _pool = pool;
  var journeyId = req.params && req.params.journeyId;
  var tenantId = req.session && req.session.tenantId;

  function respond(status, body) {
    if (res.status) { res.status(status).json(body); }
    else { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); }
  }

  // AC4: tenant-ownership check -- 404 (not 403) on a missing/mismatched
  // journey, matching the FORBIDDEN-vs-NOT_FOUND policy already used by
  // handleGetProductKanban/handleGetProductView (bri-s3.4).
  var _journeyOwnerRow = (await _pool.query(
    'SELECT tenant_id FROM journeys WHERE journey_id = $1',
    [journeyId]
  )).rows[0];
  if (!_journeyOwnerRow || _journeyOwnerRow.tenant_id !== tenantId) {
    respond(404, { error: 'not found' });
    return;
  }

  // Readiness precondition, re-checked server-side (architecture constraint:
  // "the board action's endpoint must check this same precondition before
  // even attempting gate-confirm").
  var _journeyStoreMod = require('../modules/journey-store');
  var journey = _journeyStoreMod.getJourney(journeyId);
  if (!journey) {
    respond(404, { error: 'not found' });
    return;
  }
  var activeSessionId = journey.activeSessionId || null;
  var sessionsById = _getHtmlSessionsBulk(activeSessionId ? [activeSessionId] : []);
  var activeSession = activeSessionId ? sessionsById[activeSessionId] : null;
  if (!activeSession) {
    // lpw-s3 (#1141): no session in memory (a restart or deploy). If the journey records that this very session completed
    // the stage, rebuild the done session so the real gate-confirm below can run.
    var _completedEntry = _completedStageEntryFor(journeyId, activeSessionId);
    if (_completedEntry) activeSession = await _restoreCompletedSession(req, journey, journeyId, activeSessionId, _completedEntry);
  }
  if (!activeSession || activeSession.done !== true) {
    respond(400, { error: 'not-ready', reason: 'Session not complete yet.' });
    return;
  }

  // Delegate to the REAL gate-confirm route. handlePostGateConfirm is
  // raw-HTTP-style (writeHead/end, including 303 redirects on success) --
  // capture its output rather than reimplementing any part of its logic.
  var _journeyRoutes = require('./journey');
  var _stageBefore = journey.activeSkill; // lpw-s3: a string copy, to prove the stage really changed
  var captured = { statusCode: null, headers: {}, body: '' };
  var mockRes = {
    writeHead: function(code, headers) { captured.statusCode = code; Object.assign(captured.headers, headers || {}); },
    setHeader: function(k, v) { captured.headers[k] = v; },
    end: function(body) { captured.body += (body || ''); }
  };
  // gac-s4: the rule check notice (a warning, or "not recorded") comes back on req.gateConfirmResult with the redirect
  // left exactly as it was, and goes to the board in the response below.
  req.gateNoticeInline = true;
  await _journeyRoutes.handlePostGateConfirm(req, mockRes);
  var _gateNotice = Object.prototype.hasOwnProperty.call(req, 'gateConfirmResult') && req.gateConfirmResult && req.gateConfirmResult.notice;
  delete req.gateNoticeInline;
  delete req.gateConfirmResult;

  // lpw-s3 (issue #1140): every outcome of the delegated gate-confirm is reported as what it was. Before this, only
  // 422, 400, 404 and 5xx were mapped and anything else (a 403 from the CSRF guard, a redirect to sign-in) fell
  // through to "advanced: true" with the stage unchanged. A failure is also captured to PostHog (status and a short
  // journey id only: never a token, a session id or the full journey id).
  var _ph = posthog || _posthog;
  function failAfterConfirm(status, body) {
    try {
      _ph.capture((req.session && req.session.login) || tenantId || 'board', 'board_advance_failed', {
        status: status,
        error: (body && body.error) || null,
        journeyIdPrefix: String(journeyId || '').slice(0, 8)
      });
    } catch (_e) { /* analytics must never change the response */ }
    respond(status, body);
  }

  var gcStatus = captured.statusCode || 0;
  var gcLocation = String((captured.headers && (captured.headers.Location || captured.headers.location)) || '');

  // gac-s10b1c2: a refused rule file (gac-s10b1c1) keeps its own status and reaches the board with `reason` set to the full
  // message, whatever the status: the board shows body.reason, and without this a 5xx became "Advance failed." and a 404
  // lost its body. Only these two error values with a message are passed through; every other failure is mapped as before.
  if (gcStatus >= 400) {
    var _ruleBody = null;
    try { _ruleBody = JSON.parse(captured.body); } catch (_e) { _ruleBody = null; }
    if (_ruleBody && (_ruleBody.error === 'rule-file-unreadable' || _ruleBody.error === 'rule-file-malformed') && typeof _ruleBody.message === 'string' && _ruleBody.message) {
      var _ruleRelay = { error: _ruleBody.error, reason: _ruleBody.message, message: _ruleBody.message, detail: _ruleBody.detail };
      // gac-s10b2b2: the refresh address is carried only when it is an address on the gates view (never an off-site or odd value).
      if (typeof _ruleBody.refreshUrl === 'string' && _ruleBody.refreshUrl.indexOf('/gates?product=') === 0) _ruleRelay.refreshUrl = _ruleBody.refreshUrl;
      failAfterConfirm(gcStatus, _ruleRelay);
      return;
    }
  }
  if (gcStatus === 422) {
    // AC5: surface the real validation-failure reason, not a generic message.
    var errBody;
    try { errBody = JSON.parse(captured.body); } catch (_e) { errBody = { error: 'validation-failed' }; }
    failAfterConfirm(422, errBody);
    return;
  }
  if (gcStatus === 400) {
    failAfterConfirm(400, { error: 'not-ready', reason: 'Session not complete yet.' });
    return;
  }
  if (gcStatus === 404) {
    failAfterConfirm(404, { error: 'not found' });
    return;
  }
  if (gcStatus === 401 || (gcStatus === 302 && gcLocation.indexOf('/auth/') !== -1)) {
    failAfterConfirm(401, { error: 'unauthenticated', reason: 'Your session has expired. Sign in again, then retry.' });
    return;
  }
  if (gcStatus === 403) {
    failAfterConfirm(403, { error: 'forbidden', reason: 'The request was rejected (the security token was missing or has expired). Reload the board and try again.' });
    return;
  }
  if (gcStatus >= 500) {
    failAfterConfirm(gcStatus, { error: 'advance-failed', detail: captured.body || null });
    return;
  }
  if (gcStatus < 200 || gcStatus >= 400) {
    failAfterConfirm(502, { error: 'advance-failed', reason: 'The stage could not be advanced (unexpected response ' + (gcStatus || 'none') + ').', detail: String(captured.body || '').slice(0, 300) || null });
    return;
  }

  // Success (gate-confirm redirected, typically 303, to the next session, the stories page or the complete page).
  // Re-read the journey's now-updated stage so the board can reflect the move without a full page reload, and refuse
  // to report an advance that did not move the stage (finishing the last stage, a redirect to /complete, is the
  // one legitimate case where activeSkill does not change).
  var updatedJourney = _journeyStoreMod.getJourney(journeyId);
  var stageAfter = (updatedJourney && updatedJourney.activeSkill) || null;
  var finishedJourney = gcLocation.split('?')[0].slice(-9) === '/complete';
  if (!finishedJourney && stageAfter === _stageBefore) {
    failAfterConfirm(502, { error: 'advance-failed', reason: 'The stage did not change. Open the feature and confirm it from there.' });
    return;
  }
  var _advanced = { advanced: true, stage: stageAfter };
  if (_gateNotice) _advanced.notice = { kind: _gateNotice.kind, recorded: _gateNotice.recorded, validatorError: _gateNotice.validatorError === true, failed: _gateNotice.failed };
  respond(200, _advanced);
}

async function handlePostProductFeature(req, res, _next, pool, posthog) {
  // rcfc-s1 Task 3 -- CSRF guard first, matching handlePostGuardrailsForm /
  // handlePostProductModule. csrfGuard reads and caches the body itself; the
  // _readBody call below (unchanged) picks it up via its own req.body !==
  // undefined short-circuit.
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  var _ph = posthog || _posthog;
  var tenantId = req.session && req.session.tenantId;
  var productId = req.params && req.params.id;
  var isAdmin = !!(req.session && isEffectivelyAdmin(req.session));

  // pnfc-s1: branch on the submitted startSkill exactly as handlePostJourney
  // (routes/journey.js, POST /api/journey) already does -- 'ideate' for the
  // rough-idea path, 'discovery' (the pre-existing default) for everything
  // else, including omission. This is a deliberate duplication of
  // handlePostJourney's one-line ternary rather than a call into that
  // function -- see decisions.md for why extending handlePostJourney to also
  // accept productId was rejected in favour of this smaller, lower-risk
  // change confined to this file.
  req.body = await _readBody(req);
  var startSkill = (req.body && req.body.startSkill === 'ideate') ? 'ideate' : 'discovery';
  // fdn-s1: optional -- omission (or a blank/whitespace-only value) leaves
  // displayName null, matching today's behaviour (raw slug shown).
  var displayName = (req.body && typeof req.body.displayName === 'string' && req.body.displayName.trim())
    ? req.body.displayName.trim()
    : null;

  // fix-forward (post-launch): pre-flight billing gate, ported from
  // handlePostJourney (routes/journey.js, POST /api/journey, s2.1). This
  // handler (the "add feature" flow from within a product's own page) is a
  // SEPARATE journey-creation entry point that had never been wired to the
  // usage-cap check at all -- a trial tenant could create unlimited
  // features here regardless of MAX_JOURNEYS_PER_TENANT, bypassing the same
  // gate the standalone /journey form has always correctly enforced. Found
  // live in production: a signup that never completed Stripe checkout could
  // still create products and features with no restriction via this path.
  var _journeyStoreForCap = require('../modules/journey-store');
  var _tenantPlanForCap = require('../modules/tenant-plan');
  var _repoRootAdapterForCap = require('../adapters/repo-root');
  if (tenantId) {
    var _repoRootForCap = _repoRootAdapterForCap.getRepoRoot(req);
    var _allForCap = [];
    try { _allForCap = _journeyStoreForCap.listJourneys ? _journeyStoreForCap.listJourneys(_repoRootForCap) : []; } catch (_) {}
    var _tenantCountForCap = _allForCap.filter(function(j) { return j.tenantId === tenantId; }).length;
    var _capResult = await _tenantPlanForCap.checkJourneyCap(tenantId, _tenantCountForCap, _repoRootForCap);
    if (!_capResult.allowed) {
      console.error('[handlePostProductFeature] Journey limit reached for tenant ' + tenantId + ' (cap=' + _capResult.cap + ')');
      res.writeHead(402, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(_htmlShell.renderShell({
        title: 'Journey limit reached',
        bodyContent: '<div class="sw-page-content"><h1>Journey limit reached</h1><p>You have reached the maximum of ' + _capResult.cap + ' journey' + (_capResult.cap === 1 ? '' : 's') + ' for your account. This limit is tied to your plan, not your credits balance &mdash; contact the operator to increase it.</p><a href="/dashboard">Back to dashboard</a></div>',
        user: { login: req.session && req.session.login || '' },
        isAdmin: isAdmin
      }));
      return;
    }
  }

  // das-s2: require a connected repo before a brand-new product (journey
  // count = 0) can start its first journey, so Story 1's dual-write
  // durability guarantee (das-s1) applies to it from the very first stage
  // it completes. "Brand-new" is defined operationally as journey count =
  // 0 for THIS product, never by creation date -- a product with >=1
  // existing journey must never be blocked, regardless of when it was
  // created or why it still has no repo (AC3, the exact boundary condition
  // review caught and fixed as 1-M1). Out of scope: no retroactive
  // migration/blocking of existing repo-less products (matches the
  // /clarify Option A decision, decisions.md).
  //
  // Note (plans/das-s2-plan.md): the DoR contract named journey.js's
  // handlePostJourney as the touch point, but that handler has no concept
  // of productId at all (its journeys always have productId == null, see
  // journey.js:324) -- this handler is the only journey-creation entry
  // point with a real productId in scope, so the gate lives here instead.
  if (tenantId) {
    var _journeyStoreForRepoGate = _journeyStoreForCap;
    var _allForRepoGate = [];
    try { _allForRepoGate = _journeyStoreForRepoGate.listJourneys ? _journeyStoreForRepoGate.listJourneys() : []; } catch (_) {}
    var _productJourneyCount = _allForRepoGate.filter(function(j) { return j.productId === productId; }).length;

    if (_productJourneyCount === 0) {
      var _repoRow = null;
      try {
        var _repoResult = await pool.query(
          'SELECT repo_owner, repo_name FROM products WHERE product_id = $1 AND tenant_id = $2',
          [productId, tenantId]
        );
        _repoRow = _repoResult && _repoResult.rows && _repoResult.rows[0];
      } catch (err) {
        console.error('[handlePostProductFeature] das-s2 repo-gate query failed:', err.message);
      }

      if (!_repoRow || (!_repoRow.repo_owner && !_repoRow.repo_name)) {
        res.writeHead(409, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(_htmlShell.renderShell({
          title: 'Connect a repo to get started',
          bodyContent: '<div class="sw-page-content"><h1>Connect a repo to get started</h1><p>This product needs a connected GitHub repo before its first journey can start, so your completed work is durably saved from day one.</p><a href="/products/' + _escapeHtml(productId) + '">Connect a repo</a></div>',
          user: { login: req.session && req.session.login || '' },
          isAdmin: isAdmin
        }));
        return;
      }
    }
  }

  // jrf-s2: FIX — register the journey through the shared journey-store
  // (createJourney + setJourneyFields), the SAME path handlePostJourney
  // (routes/journey.js) already uses correctly. The previous raw, direct
  // `INSERT INTO journeys` here bypassed the in-memory _journeys Map
  // entirely -- every journey created via this handler was invisible to
  // getJourney/setActiveSession/completeStage, so it silently no-op'd past
  // discovery and 404'd at gate-confirm ("Journey not found"). See
  // decisions.md FIX entry -- confirmed live via direct DB inspection.
  var _journeyStore = require('../modules/journey-store');
  // jpor-s1: the placeholder slug is replaced by setJourneyFields just below, which saves the journey to disk
  // under its real slug, tenant and product. Saving it here too would leave an untagged "pending" directory
  // behind that every tenant's dashboard counts.
  var created = _journeyStore.createJourney('pending', 'default', { skipDisk: true });
  var journeyId = created.journeyId;
  // fsdn-s1: build a human-readable slug from the operator's given name,
  // consistent with handlePostJourney (routes/journey.js) -- fall back to
  // the opaque hash-based slug only when no usable name was given.
  var _slugifiedDisplayName = displayName ? require('./journey')._slugify(displayName) : '';
  // fstf-s1: operator's own saved timezone, UTC fallback -- see
  // modules/person-locale.js and routes/journey.js's identical use.
  var _localDateForSlug = _slugifiedDisplayName
    ? await getTenantLocalDateString(pool, tenantId)
    : null;
  var featureSlug = _slugifiedDisplayName
    ? (_localDateForSlug + '-' + _slugifiedDisplayName)
    : ('new-feature-' + journeyId.slice(0, 8));
  _journeyStore.setJourneyFields(journeyId, {
    featureSlug: featureSlug,
    displayName: displayName,
    ownerId:     (req.session && req.session.login) || null,
    tenantId:    tenantId,
    productId:   productId
  });

  // ep1-s3: if this product has a default pod, the new feature (journey)
  // inherits it automatically -- best-effort, never blocks feature creation.
  // See decisions.md (2026-09-17) for why this lives here rather than in a
  // separate features.js/handler (no such file/route exists for feature
  // creation in this codebase).
  if (tenantId && productId) {
    let _podInheritanceStage = 'lookup';
    try {
      const defaultPod = await getProductDefaultPod(pool, tenantId, productId);
      if (defaultPod) {
        _podInheritanceStage = 'assignment';
        await setFeatureDefaultPod(pool, { tenantId: tenantId, podId: defaultPod.podId, productId: productId, featureId: journeyId, assignedBy: (req.session && req.session.login) || null });
        _podInheritanceStage = 'collaborators';
        await populateFeatureCollaboratorsFromPod(pool, { featureId: journeyId, podId: defaultPod.podId });
      }
    } catch (err) {
      // ep1-s3: stage-tagged so an operator can distinguish "nothing
      // written" (lookup/assignment failed) from a genuinely inconsistent
      // state (assignment succeeded -- pod_assignments claims inheritance
      // -- but collaborators failed partway through its own per-member
      // loop, leaving feature_collaborators empty or partial). No
      // transaction/rollback here (out of this story's bounded scope) --
      // this is diagnostics only, so the inconsistent case is at least
      // greppable/alertable in production logs.
      console.error('[handlePostProductFeature] ep1-s3 pod-inheritance failed at stage=' + _podInheritanceStage + (_podInheritanceStage === 'collaborators' ? ' (WARNING: pod_assignments row may already be committed, feature_collaborators may be incomplete)' : ' (non-fatal, no pod_assignments row written)') + ':', err.message);
    }
  }

  _ph.capture(tenantId, 'journey_created', {
    journeyId: journeyId,
    productId: productId,
    tenantId: tenantId,
    startSkill: startSkill
  });

  // jrf-s1: FIX — Create a skill session and redirect to discovery chat (not broken /journeys/ route)
  // Following the same pattern as handlePostJourney in journey.js (which works correctly)
  var crypto = require('crypto');
  var path = require('path');
  var _skillsRoute = require('./skills');
  var _journeyDisk = require('../../modules/journey-disk');
  var _repoRootAdapter = require('../adapters/repo-root');

  try {
    var repoRoot = _repoRootAdapter.getRepoRoot(req);

    // Create skill session (following handlePostJourney pattern at line 408-420)
    var sid = crypto.randomUUID();
    var sessionPath = path.join(repoRoot, 'artefacts', featureSlug, 'sessions', sid);

    // Register the session under the chosen skill (pnfc-s1: was hardcoded 'discovery')
    _skillsRoute.registerHtmlSession(sid, sessionPath, startSkill, {
      productProfile: 'default',
      featureSlug: featureSlug
    });

    // Link session to journey
    _skillsRoute.linkSessionToJourney(sid, journeyId);

    // Mark active session on journey (if store supports it)
    if (_journeyStore.setActiveSession) {
      _journeyStore.setActiveSession(journeyId, sid, startSkill);
    }

    // Mark stage as active on disk
    try {
      _journeyDisk.updateStage(featureSlug, startSkill, { status: 'active', sessionId: sid }, repoRoot);
    } catch (_) {
      // Disk update is best-effort; don't fail if it doesn't work
    }

    // Redirect to the skill chat (FIXED: /skills/ not /journeys/)
    var _target = '/skills/' + encodeURIComponent(startSkill) + '/sessions/' + encodeURIComponent(sid) + '/chat';
    if (res.redirect) {
      res.redirect(_target); // test mock path
    } else {
      res.writeHead(303, { 'Location': _target });
      res.end();
    }
  } catch (err) {
    // Fallback: if session creation fails, still redirect but log the error
    console.error('[handlePostProductFeature] Failed to create skill session:', err);
    var _fallbackTarget = '/skills/' + encodeURIComponent(startSkill) + '/sessions/fallback/chat';
    if (res.redirect) {
      res.redirect(_fallbackTarget); // test mock path
    } else {
      res.writeHead(303, { 'Location': _fallbackTarget });
      res.end();
    }
  }
}

/**
 * ep1-s2 AC1 — POST /products/:id/set-default-pod: assigns an existing pod
 * as a product's default team. Does NOT touch feature-creation logic (see
 * decisions.md, 2026-09-15 scope-boundary entry) -- ep1-s3 consumes
 * getProductDefaultPod()'s shape to auto-assign at feature-creation time.
 */
async function handlePostSetDefaultPod(req, res, _next, pool) {
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  var _pool = pool;
  var productId = req.params && req.params.id;
  var tenantId = req.session && req.session.tenantId;
  var body = req.body || {};
  var podId = body.podId;

  function _json(status, payload) {
    if (res.status) { res.status(status).json(payload); }
    else { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(payload)); }
  }

  if (!podId) {
    return _json(400, { error: 'podId is required' });
  }

  var prodRow = (await _pool.query('SELECT product_id, tenant_id FROM products WHERE product_id = $1', [productId])).rows[0];
  if (!prodRow || prodRow.tenant_id !== tenantId) {
    return _json(404, { error: 'Product not found' });
  }

  var assignedBy = (req.session && (req.session.userId || req.session.login)) || null;
  var result;
  try {
    result = await setProductDefaultPod(_pool, { tenantId: tenantId, productId: productId, podId: podId, assignedBy: assignedBy });
  } catch (err) {
    if (err && err.code === 'POD_NOT_FOUND') {
      return _json(400, { error: 'No pod found with that id for this tenant' });
    }
    throw err;
  }

  return _json(200, { productId: productId, defaultPodId: podId, podName: result.podName, memberCount: result.memberCount });
}

/**
 * ep4-s1 (AC1) -- GET /products/:productId/features/:featureId/pods: the
 * view-model for the "Assign pods" modal -- every active pod in the tenant
 * (for the selector), which pods this feature already has assigned, and the
 * feature's current collaborator set (so the modal can pre-check assigned
 * pods and show who is already present/removed). Reuses listPods (ep1-s1),
 * getFeaturePodAssignments (ep4-s1, Task 1), getFeatureCollaborators
 * (ep1-s3, unchanged) -- no new store function needed for this handler.
 */
async function handleGetFeaturePods(req, res, _next, pool) {
  var _pool = pool;
  var productId = req.params && req.params.productId;
  var featureId = req.params && req.params.featureId;
  var tenantId = req.session && req.session.tenantId;

  function _json(status, payload) {
    if (res.status) { res.status(status).json(payload); }
    else { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(payload)); }
  }

  var journeyRow = (await _pool.query('SELECT journey_id, tenant_id, product_id FROM journeys WHERE journey_id = $1', [featureId])).rows[0];
  if (!journeyRow || journeyRow.tenant_id !== tenantId || journeyRow.product_id !== productId) {
    return _json(404, { error: 'Feature not found' });
  }

  var orgPods = await listPods(_pool, tenantId);
  var assignedPods = await getFeaturePodAssignments(_pool, tenantId, featureId);
  var collaborators = await getFeatureCollaborators(_pool, featureId);
  // ep4-s1: the client script's Save/Remove fetch calls need a CSRF token
  // to pass through to the POST/DELETE handlers below (both csrfGuard'd) --
  // handed to the modal's own JS state here rather than requiring a
  // separate round trip.
  var csrfToken = await _csrf.generateCsrfToken(req);

  return _json(200, { orgPods: orgPods, assignedPods: assignedPods, collaborators: collaborators, csrfToken: csrfToken });
}

/**
 * ep4-s1 (AC1, AC3) -- POST /products/:productId/features/:featureId/pods:
 * assign one or more pods to a feature and (re-)populate its collaborator
 * set from the union of those pods' members, minus anyone with a standing
 * removal record (decisions.md point 7).
 */
async function handlePostAssignFeaturePods(req, res, _next, pool) {
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  var _pool = pool;
  var productId = req.params && req.params.productId;
  var featureId = req.params && req.params.featureId;
  var tenantId = req.session && req.session.tenantId;
  var body = req.body || {};
  var podIds = Array.isArray(body.podIds) ? body.podIds.filter(function(id) { return typeof id === 'string' && id.trim(); }) : [];

  function _json(status, payload) {
    if (res.status) { res.status(status).json(payload); }
    else { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(payload)); }
  }

  if (podIds.length === 0) {
    return _json(400, { error: 'At least one podId is required' });
  }

  var journeyRow = (await _pool.query('SELECT journey_id, tenant_id, product_id FROM journeys WHERE journey_id = $1', [featureId])).rows[0];
  if (!journeyRow || journeyRow.tenant_id !== tenantId || journeyRow.product_id !== productId) {
    return _json(404, { error: 'Feature not found' });
  }

  var assignedBy = (req.session && (req.session.userId || req.session.login)) || null;
  var assignResult;
  try {
    assignResult = await assignPodsToFeature(_pool, { tenantId: tenantId, featureId: featureId, productId: productId, podIds: podIds, assignedBy: assignedBy });
  } catch (err) {
    if (err && err.code === 'POD_NOT_FOUND') {
      return _json(400, { error: 'No pod found with that id for this tenant' });
    }
    throw err;
  }

  try {
    await populateFeatureCollaboratorsFromPods(_pool, { featureId: featureId, podIds: podIds });
  } catch (err) {
    // ep4-s1 review fix: unlike handlePostProductFeature's best-effort
    // pod-inheritance (ep1-s3, non-fatal since feature creation already
    // succeeded before that call), this failure is NOT non-fatal -- the
    // client explicitly asked to assign pods AND see the resulting
    // collaborator set, so silently returning 200 would misrepresent state.
    // pod_assignments row(s) are already committed at this point; only
    // feature_collaborators population failed -- stage-tagged in the log
    // line for the same diagnostic reason as handlePostProductFeature's own
    // pattern, but surfaced to the caller here rather than swallowed.
    console.error('[handlePostAssignFeaturePods] pod_assignments committed but feature_collaborators population failed for featureId=' + featureId + ':', err.message);
    return _json(500, { error: 'Pods assigned but collaborator list failed to update; retry to repopulate' });
  }
  var collaborators = await getFeatureCollaborators(_pool, featureId);

  return _json(200, { assignedPodNames: assignResult.podNames, collaborators: collaborators });
}

/**
 * ep4-s1 (AC2) -- DELETE /products/:productId/features/:featureId/pods/members/:userId:
 * remove one collaborator from this feature only. Does not touch pod_members
 * -- see removeFeatureCollaborator (ep4-s1, Task 1).
 */
async function handleDeleteFeaturePodMember(req, res, _next, pool) {
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  var _pool = pool;
  var productId = req.params && req.params.productId;
  var featureId = req.params && req.params.featureId;
  var userId = req.params && req.params.userId;
  var tenantId = req.session && req.session.tenantId;

  function _json(status, payload) {
    if (res.status) { res.status(status).json(payload); }
    else { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(payload)); }
  }

  var journeyRow = (await _pool.query('SELECT journey_id, tenant_id, product_id FROM journeys WHERE journey_id = $1', [featureId])).rows[0];
  if (!journeyRow || journeyRow.tenant_id !== tenantId || journeyRow.product_id !== productId) {
    return _json(404, { error: 'Feature not found' });
  }

  if (!userId) {
    return _json(400, { error: 'userId is required' });
  }

  var removedBy = (req.session && (req.session.userId || req.session.login)) || null;
  await removeFeatureCollaborator(_pool, { featureId: featureId, userId: userId, removedBy: removedBy });
  var collaborators = await getFeatureCollaborators(_pool, featureId);

  return _json(200, { removedUserId: userId, collaborators: collaborators });
}

/**
 * prc-s4.1 — PUT /products/:id — edit a product's name, description, and/or
 * repo association. Name/description are simple UPDATEs (AC1). Repo changes
 * reuse the repo-access-verification logic from prc-s1.2 via the shared
 * _applyRepoChange helper in product-repo.js, ensuring the edit and
 * first-time-configuration flows never drift (AC3).
 */
async function handlePutProductEdit(req, res, _next, pool, posthog) {
  req.body = await _readBody(req);
  var _pool = pool;
  var _ph = posthog || _posthog;
  var tenantId = req.session && req.session.tenantId;
  var productId = req.params && req.params.id;
  var accessToken = req.session && req.session.accessToken;
  var name = (req.body && req.body.name) || undefined;
  var description = (req.body && req.body.description) || undefined;
  var owner = (req.body && req.body.owner) || undefined;
  var repo = (req.body && req.body.repo) || undefined;
  var _dasBackfill = undefined; // das-s3: set only when the repo branch below actually runs

  // Tenant-ownership check first
  var prodRow = (await _pool.query(
    'SELECT product_id, tenant_id FROM products WHERE product_id = $1',
    [productId]
  )).rows[0];
  if (!prodRow || prodRow.tenant_id !== tenantId) {
    if (res.status) {
      res.status(404).json({ error: 'not found' });
    } else {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'not found' }));
    }
    return;
  }

  // AC1: Update name/description if provided
  if (name !== undefined || description !== undefined) {
    var setClause = [];
    var params = [];
    var paramIndex = 1;

    if (name !== undefined) {
      setClause.push('name = $' + paramIndex);
      params.push(name);
      paramIndex++;
    }
    if (description !== undefined) {
      setClause.push('description = $' + paramIndex);
      params.push(description);
      paramIndex++;
    }

    params.push(productId);
    await _pool.query(
      'UPDATE products SET ' + setClause.join(', ') + ' WHERE product_id = $' + paramIndex,
      params
    );

    _ph.capture(tenantId, 'product_edited', {
      productId: productId,
      tenantId: tenantId,
      name: name,
      description: description,
      changedBy: req.session && req.session.login
    });
  }

  // AC2/AC3: Update repo if provided (reuse shared logic from product-repo.js)
  if (owner !== undefined && repo !== undefined) {
    if (!accessToken) {
      if (res.status) {
        res.status(200).json({
          error: 'Link your GitHub account first to connect a repo.',
          linkUrl: '/settings/link-account/github/start'
        });
      } else {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          error: 'Link your GitHub account first to connect a repo.',
          linkUrl: '/settings/link-account/github/start'
        }));
      }
      return;
    }

    var productRepoModule = require('./product-repo');
    var repoResult = await productRepoModule._applyRepoChange(_pool, productId, tenantId, owner, repo, accessToken);

    if (!repoResult.success) {
      if (res.status) {
        res.status(repoResult.statusCode).json({ error: repoResult.error });
      } else {
        res.writeHead(repoResult.statusCode, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: repoResult.error }));
      }
      return;
    }

    _ph.capture(tenantId, 'product_repo_connected', {
      productId: productId,
      tenantId: tenantId,
      owner: owner,
      repo: repo,
      changedBy: req.session && req.session.login
    });

    _dasBackfill = repoResult.backfill; // das-s3 AC3
  }

  var editedBody = { edited: true };
  if (_dasBackfill !== undefined) editedBody.backfill = _dasBackfill;
  if (res.status) {
    res.status(200).json(editedBody);
  } else {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(editedBody));
  }
}

/**
 * a1 (AC5) -- GET /products/:id/modules: list every module curated for this
 * product, scoped by tenant (404 for a missing/mismatched tenant, matching
 * the FORBIDDEN-vs-NOT_FOUND policy used elsewhere in this file). Added
 * because AC1 ("appears in the product's module list on next page load")
 * and the test plan's own AC1 integration test both require a GET endpoint,
 * even though the DoR contract's "What will be built" section named only
 * POST/PUT/DELETE (see decisions.md, /implementation-plan SCOPE entry).
 */
async function handleGetProductModules(req, res, _next, pool) {
  var _pool = pool;
  var productId = req.params && req.params.id;
  var tenantId = req.session && req.session.tenantId;

  var prodRow = (await _pool.query('SELECT tenant_id FROM products WHERE product_id = $1', [productId])).rows[0];
  if (!prodRow || prodRow.tenant_id !== tenantId) {
    if (res.status) { res.status(404).json({ error: 'not found' }); }
    else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' })); }
    return;
  }

  var modules = await _modulesAdapter.listModules(productId, tenantId);
  if (res.status) { res.status(200).json({ modules: modules }); }
  else if (res.json) { res.json({ modules: modules }); }
  else { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ modules: modules })); }
}

/**
 * a1 (AC1, AC4) -- POST /products/:id/modules: create a new module for a
 * product. Tenant-scoped (404 for a missing/mismatched tenant). Rejects an
 * empty name (400) and a duplicate name within the same product (409, with
 * a clear message) -- no duplicate module record is ever created.
 */
async function handlePostProductModule(req, res, _next, pool, posthog) {
  // fix-forward (post-a1) -- this mutating form-submitted route had no CSRF
  // check at all until the operator-facing UI was added; csrfGuard reads and
  // caches the body itself, so the _readBody call below (unchanged) picks it
  // up via its own req.body !== undefined short-circuit.
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  req.body = await _readBody(req);
  var _pool = pool;
  var _ph = posthog || _posthog;
  var productId = req.params && req.params.id;
  var tenantId = req.session && req.session.tenantId;
  var name = ((req.body && req.body.name) || '').trim();

  var prodRow = (await _pool.query('SELECT tenant_id FROM products WHERE product_id = $1', [productId])).rows[0];
  if (!prodRow || prodRow.tenant_id !== tenantId) {
    if (res.status) { res.status(404).json({ error: 'not found' }); }
    else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' })); }
    return;
  }
  if (!name) {
    if (res.status) { res.status(400).json({ error: 'Module name is required.' }); }
    else { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Module name is required.' })); }
    return;
  }

  var moduleRow;
  try {
    moduleRow = await _modulesAdapter.createModule(productId, tenantId, name);
  } catch (err) {
    if (err && err.code === 'DUPLICATE_MODULE') {
      if (res.status) { res.status(409).json({ error: err.message }); }
      else { res.writeHead(409, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: err.message })); }
      return;
    }
    throw err;
  }

  _ph.capture(tenantId, 'module_created', { productId: productId, tenantId: tenantId, moduleId: moduleRow.id });

  if (res.status) { res.status(201).json({ module: moduleRow }); }
  else { res.writeHead(201, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ module: moduleRow })); }
}

/**
 * a1 (AC2) -- PUT /products/:id/modules/:moduleId: rename an existing
 * module. The module's id never changes, so every existing reference to it
 * (e.g. a journey/epic assigned to it) survives the rename. Tenant-scoped;
 * 404 for an unknown/foreign module id, 409 for a rename that collides with
 * a different existing module's name.
 */
async function handlePutProductModule(req, res, _next, pool, posthog) {
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  req.body = await _readBody(req);
  var _pool = pool;
  var productId = req.params && req.params.id;
  var moduleId = req.params && req.params.moduleId;
  var tenantId = req.session && req.session.tenantId;
  var name = ((req.body && req.body.name) || '').trim();

  var prodRow = (await _pool.query('SELECT tenant_id FROM products WHERE product_id = $1', [productId])).rows[0];
  if (!prodRow || prodRow.tenant_id !== tenantId) {
    if (res.status) { res.status(404).json({ error: 'not found' }); }
    else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' })); }
    return;
  }
  if (!name) {
    if (res.status) { res.status(400).json({ error: 'Module name is required.' }); }
    else { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Module name is required.' })); }
    return;
  }

  var moduleRow;
  try {
    moduleRow = await _modulesAdapter.renameModule(productId, tenantId, moduleId, name);
  } catch (err) {
    if (err && err.code === 'NOT_FOUND') {
      if (res.status) { res.status(404).json({ error: 'not found' }); }
      else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' })); }
      return;
    }
    if (err && err.code === 'DUPLICATE_MODULE') {
      if (res.status) { res.status(409).json({ error: err.message }); }
      else { res.writeHead(409, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: err.message })); }
      return;
    }
    throw err;
  }

  if (res.status) { res.status(200).json({ module: moduleRow }); }
  else { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ module: moduleRow })); }
}

/**
 * a1 (AC3) -- DELETE /products/:id/modules/:moduleId: delete a module.
 * Every journey/epic previously assigned to it is reassigned to Unassigned
 * (module_id = NULL) by modules-adapter.js's deleteModule -- no epic
 * silently disappears from the product view. Tenant-scoped; 404 for an
 * unknown/foreign module id, with zero rows affected.
 */
async function handleDeleteProductModule(req, res, _next, pool, posthog) {
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  var _pool = pool;
  var productId = req.params && req.params.id;
  var moduleId = req.params && req.params.moduleId;
  var tenantId = req.session && req.session.tenantId;

  var prodRow = (await _pool.query('SELECT tenant_id FROM products WHERE product_id = $1', [productId])).rows[0];
  if (!prodRow || prodRow.tenant_id !== tenantId) {
    if (res.status) { res.status(404).json({ error: 'not found' }); }
    else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' })); }
    return;
  }

  try {
    await _modulesAdapter.deleteModule(productId, tenantId, moduleId);
  } catch (err) {
    if (err && err.code === 'NOT_FOUND') {
      if (res.status) { res.status(404).json({ error: 'not found' }); }
      else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' })); }
      return;
    }
    throw err;
  }

  if (res.status) { res.status(200).json({ deleted: true, module_id: moduleId }); }
  else { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ deleted: true, module_id: moduleId })); }
}

/**
 * a2 (AC1-AC4) -- PUT /products/:id/epics/:epicId/module: reassign an epic
 * (a `journeys` row) to a different module within the same product.
 * Tenant-scoped (404 for a missing/mismatched tenant, matching the
 * FORBIDDEN-vs-NOT_FOUND policy used elsewhere in this file). Rejects an
 * unknown epic or a module belonging to a different product (AC4) with 404
 * and zero rows changed. Reuses A1's modules-adapter.js -- no new adapter
 * (see DoR H-ADAPTER check, decisions.md).
 */
async function handlePutEpicModule(req, res, _next, pool, posthog) {
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  req.body = await _readBody(req);
  var _pool = pool;
  var _ph = posthog || _posthog;
  var productId = req.params && req.params.id;
  var epicId = req.params && req.params.epicId;
  var tenantId = req.session && req.session.tenantId;
  var moduleId = (req.body && req.body.moduleId) || '';
  if (typeof moduleId === 'string') { moduleId = moduleId.trim(); }

  var prodRow = (await _pool.query('SELECT tenant_id FROM products WHERE product_id = $1', [productId])).rows[0];
  if (!prodRow || prodRow.tenant_id !== tenantId) {
    if (res.status) { res.status(404).json({ error: 'not found' }); }
    else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' })); }
    return;
  }
  if (!moduleId) {
    if (res.status) { res.status(400).json({ error: 'moduleId is required.' }); }
    else { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'moduleId is required.' })); }
    return;
  }

  var result;
  try {
    result = await _modulesAdapter.reassignEpic(productId, tenantId, epicId, moduleId);
  } catch (err) {
    if (err && (err.code === 'EPIC_NOT_FOUND' || err.code === 'MODULE_NOT_FOUND')) {
      if (res.status) { res.status(404).json({ error: 'not found' }); }
      else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' })); }
      return;
    }
    throw err;
  }

  _ph.capture(tenantId, 'epic_reassigned', { productId: productId, tenantId: tenantId, epicId: epicId, moduleId: moduleId, changed: result.changed });

  if (res.status) { res.status(200).json({ reassigned: true, journey_id: result.journey_id, module_id: result.module_id, changed: result.changed }); }
  else { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ reassigned: true, journey_id: result.journey_id, module_id: result.module_id, changed: result.changed })); }
}

/**
 * tmc-s1 (AC3, AC4, AC7) -- POST /products/:id/modules/bulk-assign: assign a
 * batch of taxonomy feature slugs (identified by feature_slug, not
 * journey_id -- see decisions.md ARCH entry) to one target module in a
 * single round-trip, so classifying a product's real 100s-of-features
 * history doesn't require one request per feature. CSRF-guarded like every
 * other module-mutating route. Tenant-scoped; rejects a target module
 * belonging to a different product with 404 and zero rows written.
 */
async function handlePostBulkAssignFeatureModules(req, res, _next, pool, posthog) {
  var csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  req.body = await _readBody(req);
  var _pool = pool;
  var _ph = posthog || _posthog;
  var productId = req.params && req.params.id;
  var tenantId = req.session && req.session.tenantId;
  var featureSlugs = (req.body && req.body.featureSlugs) || [];
  var moduleId = (req.body && req.body.moduleId) || '';
  if (typeof moduleId === 'string') { moduleId = moduleId.trim(); }

  var prodRow = (await _pool.query('SELECT tenant_id FROM products WHERE product_id = $1', [productId])).rows[0];
  if (!prodRow || prodRow.tenant_id !== tenantId) {
    if (res.status) { res.status(404).json({ error: 'not found' }); }
    else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' })); }
    return;
  }
  if (!moduleId || !Array.isArray(featureSlugs) || featureSlugs.length === 0) {
    if (res.status) { res.status(400).json({ error: 'moduleId and a non-empty featureSlugs array are required.' }); }
    else { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'moduleId and a non-empty featureSlugs array are required.' })); }
    return;
  }

  var result;
  try {
    result = await _modulesAdapter.bulkAssignFeaturesToModule(productId, tenantId, featureSlugs, moduleId);
  } catch (err) {
    if (err && err.code === 'MODULE_NOT_FOUND') {
      if (res.status) { res.status(404).json({ error: 'not found' }); }
      else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' })); }
      return;
    }
    throw err;
  }

  _ph.capture(tenantId, 'features_bulk_assigned', { productId: productId, tenantId: tenantId, moduleId: moduleId, count: result.assigned });

  if (res.status) { res.status(200).json({ assigned: result.assigned, module_id: moduleId }); }
  else { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ assigned: result.assigned, module_id: moduleId })); }
}

// ===========================================================================
// story-2-relationship-grants-enforcement (artefacts/2026-07-30-agency-client-organisations)
//
// Agency-Client relationships, shared-access grants, and read-only
// enforcement. Every read path below calls ONLY
// modules/agency-client-grants.js's dedicated grant-check adapter (or its
// sibling relationship/grant-CRUD functions) -- never an ad hoc query
// against agency_client_relationships/shared_access_grants directly in this
// file (story Guardrail; verified by this story's own
// everyNewReadPathGoesThroughGrantCheckGuard NFR source-scan test).
//
// Scope note (flagged in decisions.md and the PR description): this story's
// own DoR contract states "What will NOT be built: the Agency-side UI/flow
// ... this story is the data model and enforcement guard only." These
// handlers are implemented and fully tested (calling them directly with
// mock req/res + a fake pool, mirroring tests/check-bri-s3.4-cross-tenant-
// isolation.js's established pattern) but are NOT registered in server.js's
// live URL dispatch table -- Story 3 (self-service provisioning) and Story 4
// (dual-path authentication) are what determine the real user-facing URLs
// and the Client-org session/identity shape these handlers will be reached
// through. Wiring them into server.js's router now, ahead of those stories,
// would risk guessing at a URL/session contract only they can define.
// ===========================================================================

var _sharedAccessLoggerFn = null;
function _sharedAccessLogger() {
  return _sharedAccessLoggerFn || { info: function(msg) { console.log(msg); } };
}
function setSharedAccessLogger(logger) { _sharedAccessLoggerFn = logger; }

function _sendJson(res, status, body) {
  if (res.status) { res.status(status).json(body); }
  else { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); }
}

/**
 * AC1: Agency admin shares a specific resource with a Client org, through a
 * specific already-established relationship. The grant is created scoped to
 * that relationship_id -- never to the Client org broadly. The caller's own
 * org must be the relationship's agency_org_id: a Client org (or an
 * unrelated org) cannot create a grant for a relationship it is not the
 * Agency party of. Full authorisation of "is this session actually an
 * Agency admin" is Story 3's job (self-service provisioning owns that UI/
 * flow) -- this check is the minimal relationship-ownership guard this
 * story's own data model requires.
 */
async function handleCreateGrant(req, res, pool) {
  var body = req.body || {};
  var relationshipId = body.relationshipId;
  var resourceType = body.resourceType;
  var resourceId = body.resourceId;
  var callerOrgId = req.session && req.session.tenantId;

  if (!relationshipId || !resourceType || !resourceId) {
    _sendJson(res, 400, { error: 'relationshipId, resourceType, and resourceId are required' });
    return;
  }

  var relationship = await _agencyClientGrants.getRelationshipById(pool, relationshipId);
  if (!relationship || relationship.agency_org_id !== callerOrgId) {
    _sendJson(res, 404, { error: 'not found' });
    return;
  }

  var grant = await _agencyClientGrants.createGrant(pool, relationshipId, resourceType, resourceId, _sharedAccessLogger());
  _sendJson(res, 200, { success: true, grant: grant });
}

/**
 * AC2: Client-org user's list of resources visible to them -- every active
 * grant reachable through ANY of their relationships (however many
 * Agencies), scoped per-relationship so a grant on one relationship never
 * surfaces via a different one.
 */
async function handleListSharedProducts(req, res, pool) {
  var clientOrgId = req.session && req.session.tenantId;
  var rows = await _agencyClientGrants.listGrantedResourcesForClient(pool, clientOrgId, 'product');
  _sendJson(res, 200, {
    resources: rows.map(function(r) {
      return { resourceId: r.resource_id, resourceType: r.resource_type, grantedAt: r.granted_at };
    })
  });
}

/**
 * AC4/AC5: Client-org user requests a specific shared product by ID. No
 * grant (never shared, shared only via a different relationship, or
 * revoked) -> 404, identical in shape to a genuinely non-existent resource
 * -- never a 403 that would confirm the resource's existence to an
 * unauthorised viewer. Every denial is audit-logged (relationship_id,
 * org_id, resource_id, timestamp).
 */
async function handleGetSharedProduct(req, res, pool) {
  var clientOrgId = req.session && req.session.tenantId;
  var resourceId = req.params && req.params.id;

  var grant = await _agencyClientGrants.checkGrantAccess(pool, clientOrgId, 'product', resourceId);
  try {
    _journeyAccess.requireGrantAccess(grant);
  } catch (e) {
    _agencyClientGrants.logDeniedAccess(_sharedAccessLogger(), clientOrgId, 'product', resourceId);
    var status = _journeyAccess.asHttpResponse(e, _journeyAccess.POLICY.TENANT);
    _sendJson(res, status, { error: 'not found' });
    return;
  }

  _sendJson(res, 200, { resourceId: resourceId, resourceType: 'product', grantedAt: grant.granted_at });
}

/**
 * AC3: a shared-access grant conveys READ-ONLY access, never write/edit
 * access to the underlying shared resource. This route rejects EVERY
 * Client-org caller with 403, regardless of whether they hold a valid read
 * grant for the resource -- write capability is never conferred by this
 * grant model, so the grant is never even consulted here, and no mutation
 * is ever attempted against the pool.
 */
function handleMutateSharedProduct(req, res, pool) { // eslint-disable-line no-unused-vars
  _sendJson(res, 403, { error: 'forbidden -- shared-access grants are read-only' });
}

/**
 * AC5: Agency revokes a previously-granted resource. Because
 * checkGrantAccess (used by handleGetSharedProduct above) always queries
 * live with no caching layer, the very next read for this resource sees the
 * revocation immediately -- no delay, no stale-read window.
 */
async function handleRevokeGrant(req, res, pool) {
  var grantId = req.params && req.params.grantId;
  var revoked = await _agencyClientGrants.revokeGrant(pool, grantId, _sharedAccessLogger());
  if (!revoked) {
    _sendJson(res, 404, { error: 'not found' });
    return;
  }
  _sendJson(res, 200, { success: true });
}

// ===========================================================================
// story-5-client-agency-comments (artefacts/2026-07-30-agency-client-organisations)
//
// Client-org lightweight collaboration -- comments only. Append-only comment
// thread on a shared product/feature.
//
// AC1/AC2: the CLIENT-side routes below (handleCreateSharedComment,
// handleListSharedComments) go through the EXACT SAME grant-check guard as
// Story 2's handleGetSharedProduct above -- _agencyClientGrants.checkGrantAccess
// then _journeyAccess.requireGrantAccess/asHttpResponse -- never a
// parallel/duplicate access-control path (NFR-security,
// commentEndpointsGoThroughSameGrantCheckGuardAsStory2). A Client-org caller
// with no grant gets the identical 404 (never 403) Story 2's own AC4 policy
// established.
//
// AC3: the AGENCY-side routes below (handleCreateAgencyComment,
// handleListAgencyComments) act on a resource the Agency org already owns --
// exactly like every other existing route in this file that renders an
// Agency's own product, they do not call checkGrantAccess at all (that guard
// exists to gate a Client org's access to something ELSE'S resource, not an
// Agency's access to its own). Agency replies persist through the same
// _agencyClientComments.createComment path as the Client side, so they are
// immediately visible in the next listCommentsForResource read -- there is
// only one comments table and one write path, not two.
//
// AC4: every comment creation (both sides) fires client_agency_comment_created
// via _createCommentAndFireEvent below, with a freshly computed (never
// hardcoded) thread_has_both_org_types boolean -- see
// modules/agency-client-comments.js's getThreadOrgTypes/threadHasBothOrgTypes.
//
// Out of scope (story's own "What will NOT be built"): no edit/delete route
// exists anywhere in this section, on purpose.
//
// Scope note (mirrors Story 2's own scope note immediately above): these
// handlers are implemented and fully tested (mock req/res + fake pool,
// mirroring tests/check-story2-relationship-grants-enforcement.js's
// established pattern) but are NOT registered in server.js's live URL
// dispatch table, for the same reason Story 2's handlers aren't -- Story 3
// (self-service provisioning) and Story 4 (dual-path authentication) own the
// real user-facing URL/session shape these would be reached through. Wiring
// them ahead of those stories would risk guessing at a contract only they
// can define.
// ===========================================================================

/**
 * Fires client_agency_comment_created (AC4) after a comment is persisted.
 * thread_has_both_org_types is computed AFTER the insert, so the
 * just-created comment's own org_type is already reflected -- false on the
 * first comment in a thread, true from the moment a second org_type joins.
 * @param {object} pool
 * @param {string} resourceType
 * @param {string} resourceId
 * @param {string} orgId
 * @param {string} userId
 * @param {string} commentBody
 * @returns {Promise<object>} the persisted comment row
 */
async function _createCommentAndFireEvent(pool, resourceType, resourceId, orgId, userId, commentBody) {
  var comment = await _agencyClientComments.createComment(pool, resourceType, resourceId, orgId, userId, commentBody, _sharedAccessLogger());
  var orgTypes = await _agencyClientComments.getThreadOrgTypes(pool, resourceType, resourceId);
  var bothTypes = _agencyClientComments.threadHasBothOrgTypes(orgTypes);
  _posthog.capture(userId || orgId, 'client_agency_comment_created', {
    org_id: orgId,
    resource_type: resourceType,
    resource_id: resourceId,
    thread_has_both_org_types: bothTypes
  });
  return comment;
}

function _serializeComment(row) {
  return {
    commentId: row.comment_id,
    resourceType: row.resource_type,
    resourceId: row.resource_id,
    orgId: row.org_id,
    userId: row.user_id,
    body: row.body,
    createdAt: row.created_at
  };
}

/**
 * AC1: a Client-org user with a valid grant submits a comment. AC2: with no
 * grant, rejected with the same 404 (not 403) as Story 2's AC4 -- via the
 * identical checkGrantAccess/requireGrantAccess/asHttpResponse call sequence
 * as handleGetSharedProduct above (same function references, not a copy).
 */
async function handleCreateSharedComment(req, res, pool) {
  var body = req.body || {};
  var resourceType = body.resourceType || 'product';
  var resourceId = body.resourceId;
  var clientOrgId = req.session && req.session.tenantId;
  var userId = (req.session && req.session.login) || clientOrgId;
  var commentBody = body.body;

  if (!resourceId || !commentBody) {
    _sendJson(res, 400, { error: 'resourceId and body are required' });
    return;
  }

  var grant = await _agencyClientGrants.checkGrantAccess(pool, clientOrgId, resourceType, resourceId);
  try {
    _journeyAccess.requireGrantAccess(grant);
  } catch (e) {
    _agencyClientGrants.logDeniedAccess(_sharedAccessLogger(), clientOrgId, resourceType, resourceId);
    var status = _journeyAccess.asHttpResponse(e, _journeyAccess.POLICY.TENANT);
    _sendJson(res, status, { error: 'not found' });
    return;
  }

  var comment = await _createCommentAndFireEvent(pool, resourceType, resourceId, clientOrgId, userId, commentBody);
  _sendJson(res, 200, { success: true, comment: _serializeComment(comment) });
}

/**
 * AC1/AC3: list every comment on a resource shared with this Client-org
 * user -- gated by the same checkGrantAccess/requireGrantAccess guard as
 * comment creation and as Story 2's own read route.
 */
async function handleListSharedComments(req, res, pool) {
  var resourceType = (req.query && req.query.resourceType) || 'product';
  var resourceId = req.params && req.params.id;
  var clientOrgId = req.session && req.session.tenantId;

  var grant = await _agencyClientGrants.checkGrantAccess(pool, clientOrgId, resourceType, resourceId);
  try {
    _journeyAccess.requireGrantAccess(grant);
  } catch (e) {
    _agencyClientGrants.logDeniedAccess(_sharedAccessLogger(), clientOrgId, resourceType, resourceId);
    var status = _journeyAccess.asHttpResponse(e, _journeyAccess.POLICY.TENANT);
    _sendJson(res, status, { error: 'not found' });
    return;
  }

  var comments = await _agencyClientComments.listCommentsForResource(pool, resourceType, resourceId);
  _sendJson(res, 200, { comments: comments.map(_serializeComment) });
}

/**
 * AC3: an Agency-org user replies on a product/feature it already owns --
 * no grant check (that guard exists for a Client org's access to something
 * else's resource, not an Agency's access to its own). Persists through the
 * same write path as the Client side, so the reply itself is immediately
 * visible via handleListAgencyComments / handleListSharedComments.
 */
async function handleCreateAgencyComment(req, res, pool) {
  var body = req.body || {};
  var resourceType = body.resourceType || 'product';
  var resourceId = body.resourceId;
  var agencyOrgId = req.session && req.session.tenantId;
  var userId = (req.session && req.session.login) || agencyOrgId;
  var commentBody = body.body;

  if (!resourceId || !commentBody) {
    _sendJson(res, 400, { error: 'resourceId and body are required' });
    return;
  }

  var comment = await _createCommentAndFireEvent(pool, resourceType, resourceId, agencyOrgId, userId, commentBody);
  _sendJson(res, 200, { success: true, comment: _serializeComment(comment) });
}

/**
 * AC3: an Agency-org user reads the comment thread on its own resource
 * (including any Client-org comments on it) -- no grant check, same reason
 * as handleCreateAgencyComment above.
 */
async function handleListAgencyComments(req, res, pool) {
  var resourceType = (req.query && req.query.resourceType) || 'product';
  var resourceId = req.params && req.params.id;
  var comments = await _agencyClientComments.listCommentsForResource(pool, resourceType, resourceId);
  _sendJson(res, 200, { comments: comments.map(_serializeComment) });
}

/**
 * Accessibility NFR (commentFormIsKeyboardNavigable): real
 * <form>/<textarea>/semantic list markup for the comment thread + posting
 * form, keyboard-navigable by construction (native form controls, no
 * custom-widget-only interaction).
 * @param {Array<object>} comments - rows shaped like _serializeComment's output
 * @param {string} resourceType
 * @param {string} resourceId
 * @returns {string} HTML
 */
function renderCommentThreadHtml(comments, resourceType, resourceId) {
  var items = (comments || []).map(function(c) {
    return '<li class="sw-comment">' +
      '<span class="sw-comment-author">' + _escapeHtml(c.orgId) + '</span> ' +
      '<span class="sw-comment-time">' + _escapeHtml(c.createdAt) + '</span>' +
      '<p class="sw-comment-body">' + _escapeHtml(c.body) + '</p>' +
      '</li>';
  }).join('');

  return '<section class="sw-comment-thread" aria-label="Comments">' +
    '<ul class="sw-comment-list">' + items + '</ul>' +
    '<form method="POST" action="/shared/comments" class="sw-comment-form">' +
      '<input type="hidden" name="resourceType" value="' + _escapeHtml(resourceType) + '">' +
      '<input type="hidden" name="resourceId" value="' + _escapeHtml(resourceId) + '">' +
      '<label for="sw-comment-body">Add a comment</label>' +
      '<textarea id="sw-comment-body" name="body" required></textarea>' +
      '<button type="submit">Post comment</button>' +
    '</form>' +
  '</section>';
}

module.exports = {
  _renderProductView,
  // fresc-s1 (AC3): exported for direct unit testing of the empty-products state copy
  _renderProductDashboard,
  // wnl-s3: exported for direct unit testing of the no-product-work detection
  _hasUnbackfilledCliFeatures,
  handlePostProductNew,
  handlePostProductConfirm,
  handleGetDashboard,
  // pls-s1: products list page (body renderer exported for direct unit testing)
  _renderProductsList,
  handleGetProductsList,
  // pan-s1: shared products-for-sidebar summary, also consumed by routes/journey.js
  getProductsNavSummary,
  // pncg-s1: shared renderShell + nav-fetch wrapper, also consumed by every
  // other route file fixed by this story
  renderShellWithNav,
  handleGetProductNew,
  handleGetProductView,
  handleGetProductRoadmap,
  // wugs-s2: product-level guardrails/standards view, live-read from the connected repo
  handleGetProductGuardrailsView,
  // wugs-s5: create/edit form for a guardrail or standard, pre-filled with real content when editing
  handleGetGuardrailsForm,
  // wugs-s5: POST handler validating submitted content server-side (AC3) before handing off to the write path
  handlePostGuardrailsForm,
  // wugs-s7: records a tracking row for a PR wugs-s6's write adapter just opened
  _trackPendingPr,
  // wugs-s3: first-time org-repo designation, exported for direct unit testing (AC1 NFR)
  _designateOrgRepo,
  // wugs-s3: POST /settings/org-repo handler
  handlePostOrgRepoSettings,
  handlePostProductSync,
  handleGetProductSyncStatus,
  handlePostProductFeature,
  // ep1-s2: POST /products/:id/set-default-pod handler
  handlePostSetDefaultPod,
  handleGetFeaturePods,
  handlePostAssignFeaturePods,
  handleDeleteFeaturePodMember,
  handleGetProductKanban,
  handleGetOrgKanban,
  // s1.1: board-driven "Advance" action (new caller of the real gate-confirm route)
  handlePostBoardAdvance,
  setGetHtmlSessionsBulk,
  // s2.2: injectable bulk artefact-count reader, exported for test spying (AC4 NFR)
  setGetArtefactCountsBulk,
  // sob-s1: injectable bulk session-origin reader, exported for direct unit testing and test spying
  _getSessionOriginBulk,
  setGetSessionOriginBulk,
  // sob-s3: org-kanban session-origin column enrichment, exported for direct unit testing (AC1-AC4)
  _enrichColumnsWithSessionOrigin,
  handleDeleteProduct,
  handlePostProductRepoCreate,
  handlePutProductEdit,
  // a1: curated per-product Modules taxonomy CRUD
  handleGetProductModules,
  handlePostProductModule,
  handlePutProductModule,
  handleDeleteProductModule,
  // a2: reassign an epic (journey) to a different module
  handlePutEpicModule,
  // tmc-s1: bulk-assign taxonomy feature slugs to a module
  handlePostBulkAssignFeatureModules,
  // kbc-s1: shared column-building functions, exported for direct unit testing (U1-U5)
  buildProductKanbanColumns,
  buildOrgKanbanColumns,
  buildTenantKanbanColumns,
  STAGE_COLUMNS,
  // frsr-s1: exported for direct unit testing (AC1), same convention as kbc-s1's column builders
  _renderPvcItemRow,
  // sob-s1: exported for direct unit testing of the session-origin indicator threading (AC4, AC5, AC7, AC8)
  _renderConsolidatedFeaturesSection,
  _renderIncidentItem,
  _renderIncidentsSection,
  _parseIncidentRecords,
  _fetchIncidentRecords,
  _fetchIncidentStoreRaw,
  _parseDeferredItemRecords,
  _recordTypeLabel,
  _renderDeferredItem,
  _renderDeferredItemsSection,
  // fdn-s1: exported for direct unit testing, same convention as _renderPvcItemRow
  _renderEpicRow,
  _aggregateJourneysByStage,
  // story-2-relationship-grants-enforcement: Agency-Client relationships, shared-access grants, read-only enforcement
  setSharedAccessLogger,
  handleCreateGrant,
  handleListSharedProducts,
  handleGetSharedProduct,
  handleMutateSharedProduct,
  handleRevokeGrant,
  // story-5-client-agency-comments: append-only Client<->Agency comment thread
  handleCreateSharedComment,
  handleListSharedComments,
  handleCreateAgencyComment,
  handleListAgencyComments,
  renderCommentThreadHtml,
  // wugs-s8: request a product-level guardrail/standard be promoted to org level
  _requestPromotion,
  handlePostRequestPromotion,
  // wugs-s9: race-safe resolution of a pending promotion request (approve/reject share this)
  _resolvePromotionRequest,
  handlePostApprovePromotion,
  handlePostRejectPromotion
};
