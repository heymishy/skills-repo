'use strict';

// features.js — route handlers for feature navigation (AC1–AC5)
// GET /features            → feature list (JSON or HTML via content-type negotiation)
// GET /features?view=board → Kanban board (HTML only)
// GET /features/:slug      → artefact index for a feature (wuce.20: HTML + JSON)
// GET  /api/ideas          → ideas backlog (JSON)
// POST /api/ideas          → create idea (JSON body: { title, notes? })
// DELETE /api/ideas/:id    → remove idea

const { viewerJourney } = require('../middleware/feature-access');
const fs   = require('fs');
const path = require('path');
const { writeFileEnsuringDir } = require('../utils/fs-safe-write');

const {
  setAuditLogger: setFeatureListLogger
} = require('../adapters/feature-list');

const {
  listArtefacts: _listArtefactsDefault
} = require('../adapters/artefact-list');

const { getRepoRoot } = require('../adapters/repo-root');

const { buildArtefactTrace } = require('../adapters/artefact-trace');
const { resolveLabel } = require('../utils/artefact-labels');
const { labelFromPath } = require('../utils/plain-language-labels');

const { escHtml, jsonForScript } = require('../utils/html-shell');
// pncg-s1: renderShell's direct import was removed here -- handleGetFeatureArtefacts
// (its only caller in this file) now goes through renderShellWithNav below,
// which wraps renderShell itself. Shared Products-nav sidebar wrapper -- see
// products.js's own renderShellWithNav docblock. products.js does not
// require features.js, so this creates no circular dependency.
const { renderShellWithNav } = require('./products');
const { generateCsrfToken, csrfField } = require('../middleware/csrf');
const shellEscHtml = escHtml; // internal alias used by artefact-index handlers
const { getLabel } = require('../utils/artefact-labels');

// frsr-s1 — journey store, for resolving which session (if any) produced
// each completed stage's artefact, so the artefact-index page can offer a
// "Resume conversation" link alongside the existing "View" link. Real
// require by default (same pattern as routes/journey.js's _journeyStore);
// overridable in tests via setJourneyStoreModule().
let _journeyStore = require('../modules/journey-store');
function setJourneyStoreModule(mod) { _journeyStore = mod; }

const IDEAS_PATH = path.join(__dirname, '..', '..', '..', 'workspace', 'ideas.json');

function _readIdeasFile() {
  try {
    return JSON.parse(fs.readFileSync(IDEAS_PATH, 'utf8'));
  } catch (_) {
    return { ideas: [] };
  }
}

function _writeIdeasFile(data) {
  writeFileEnsuringDir(IDEAS_PATH, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

// idp-s1 — injectable ideas store (D37). Unlike the usual D37 pattern, the
// DEFAULT here is the existing, already-working file-based implementation
// (not a throw-stub) -- see artefacts/2026-07-29-ideas-postgres-persistence/
// decisions.md for why: this default is a legitimate, already-correct
// fallback for any environment without DATABASE_URL, not a stub masking a
// real problem. setIdeasStore() overrides it with the real Postgres-backed
// implementation once DATABASE_URL is set (server.js).
let _ideasStore = {
  listIdeas: async function () { return _readIdeasFile(); },
  createIdea: async function (fields) {
    const data = _readIdeasFile();
    const idea = {
      id:        'idea-' + Date.now(),
      title:     fields.title,
      notes:     fields.notes || '',
      createdAt: new Date().toISOString(),
    };
    data.ideas.push(idea);
    _writeIdeasFile(data);
    return idea;
  },
  deleteIdea: async function (id) {
    const data   = _readIdeasFile();
    const before = data.ideas.length;
    data.ideas   = data.ideas.filter(function (i) { return i.id !== id; });
    if (data.ideas.length === before) return { deleted: false };
    _writeIdeasFile(data);
    return { deleted: true };
  },
};

function setIdeasStore(store) { _ideasStore = store; }

// listArtefacts dependency — replaceable in tests via setListArtefacts()
let _listArtefacts = _listArtefactsDefault;

function setListArtefacts(fn) { _listArtefacts = fn; }

// Audit logger — replaced via setAuditLogger() in tests
let _logger = {
  info: (/* event, data */) => {}
};

function setAuditLogger(logger) {
  _logger = logger;
  setFeatureListLogger(logger);
}

/**
 * Render a feature list as HTML for browser display.
 * All stage labels are plain-language.
 * @param {Array<{ slug, stage, lastUpdated, artefactIndexUrl }>} features
 * @returns {string} HTML string
 */
function renderFeatureList(features) {
  if (!features || features.length === 0) {
    return '<ul class="feature-list"><li class="feature-list__empty">No features found</li></ul>';
  }
  const items = features.map((f) => {
    const stage       = f.stage       || '';
    const lastUpdated = f.lastUpdated || '';
    const indexUrl    = f.artefactIndexUrl || `/features/${f.slug}`;
    return `<li class="feature-list__item">` +
      `<span class="feature-list__slug">${escHtml(f.slug)}</span>` +
      `<span class="feature-list__stage">${escHtml(stage)}</span>` +
      `<span class="feature-list__updated">${escHtml(lastUpdated)}</span>` +
      `<a class="feature-list__link" href="${escHtml(indexUrl)}">View artefacts</a>` +
      `</li>`;
  }).join('');
  return `<ul class="feature-list">${items}</ul>`;
}

/**
 * Render an artefact index item as HTML.
 * type field is expected to already be a plain-language label (AC2).
 * @param {{ type: string, name: string, viewUrl: string }} artefact
 * @returns {string}
 */
function renderArtefactItem(artefact) {
  const type    = artefact.type    || 'Artefact';
  const name    = artefact.name    || '';
  const viewUrl = artefact.viewUrl || '#';
  return `<li class="artefact-list__item">` +
    `<span class="artefact-list__type">${escHtml(type)}: </span>` +
    `<a class="artefact-list__link" href="${escHtml(viewUrl)}">${escHtml(name)}</a>` +
    `</li>`;
}

/**
 * frsr-s1 (AC2/AC3) — resolve which session (if any) produced each of a
 * feature's completed stages, keyed by the stage's artefactPath (the same
 * repo-relative path _listArtefacts returns as a.path, since both trace
 * back to the same real artefact file on disk). Called once per
 * /features/:slug render, not once per artefact row (NFR-Performance).
 * fdn-s1: takes the already-fetched journey object (not a featureSlug),
 * so the caller's own single getJourneyByFeatureSlug lookup (also needed
 * for displayName) isn't duplicated -- see NFR-Performance test.
 * dsh-s4 (AC1): also carries the journey's own journeyId in each entry, so
 * renderArtefactIndexHtml can build the "Resume conversation" link's href
 * as /journey/:journeyId/stage/:stageName (dsh-s3's rebuilt route) instead
 * of the old /skills/:skillName/sessions/:sessionId/chat, which 404s once
 * a session is gone from both memory and Redis.
 * @param {object|null} journey
 * @returns {Object<string, {skillName: string, sessionId: string, journeyId: string}>}
 */
function _resolveResumeLinksForFeature(journey) {
  const lookup = {};
  if (!journey) return lookup;
  (journey.completedStages || []).forEach((stage) => {
    if (stage.sessionId && stage.artefactPath) {
      lookup[stage.artefactPath] = { skillName: stage.skillName, sessionId: stage.sessionId, journeyId: journey.journeyId };
    }
  });
  return lookup;
}

/**
 * sob-s1: derives the tri-state session-origin classification for a
 * feature/journey from its completed-stage sessionId presence.
 * hasJourney is a required, explicit input -- NOT inferred from an empty
 * completedStages array -- because a real journey with zero completed
 * stages (nothing to classify yet -> null) and a feature with no real
 * journey at all (definitely no session -> "no-session") both present as
 * an empty array to a naive caller. See decisions.md, 2026-09-08.
 * @param {{hasJourney: boolean, completedStages: Array<{sessionId?: string}>}} input
 * @returns {"fully-session-backed"|"mixed"|"no-session"|null}
 */
function deriveSessionOrigin(input) {
  if (!input.hasJourney) return 'no-session';
  var stages = input.completedStages || [];
  if (stages.length === 0) return null;
  var withSession = stages.filter(function(s) { return !!(s && s.sessionId); }).length;
  if (withSession === 0) return 'no-session';
  if (withSession === stages.length) return 'fully-session-backed';
  return 'mixed';
}

// sob-s3: single source of truth for the tri-state's display label + glyph.
// Returns { label, glyph } or null (for a null/unrecognised origin) -- callers
// build their own escaped <span> markup using their own local escHtml, since
// this module must not assume a particular escaping convention (products.js
// requires this file inline to avoid a require cycle; journey.js requires it
// top-level -- both must still get identical label/glyph data).
var SESSION_ORIGIN_META = {
  'fully-session-backed': { label: 'All completed stages driven through a live session — resumable', glyph: '●' },
  'mixed': { label: 'Some stages authored via CLI/agent, some through a live session — partially resumable', glyph: '◐' },
  'no-session': { label: 'No live session — authored via CLI/agent', glyph: '○' }
};
function sessionOriginBadgeMeta(origin) {
  return SESSION_ORIGIN_META[origin] || null;
}

// pdt-s4 (AC1, AC1a): resolves the breadcrumb context for a story detail
// page. Two paths:
//  - Direct: journeyForPage.productId already resolved (the common case,
//    AC1) -- one minimal query to turn the ID into a display name.
//  - Reverse lookup: journeyForPage has no productId (an epic-nested story
//    slug, e.g. dic.5, is never itself a journeyStore feature slug -- AC1a)
//    -- scan this tenant's already-synced taxonomy for a matching nested
//    story item, giving Product + Phase/Epic together in one query.
//    Explicitly tenant-scoped (bri-s3.4's own precedent in products.js) --
//    never leak a match from another tenant's product.
// fal-s1: shared resolver for both the breadcrumb (pdt-s4) and the
// artefact-fetch path. journeyForPage.productId already resolving is the
// fast path (a genuine top-level feature, the common case) -- no taxonomy
// scan runs in that case, matching pdt-s4's own established NFR-Performance
// behaviour. Otherwise runs the tenant-scoped reverse lookup across this
// tenant's synced taxonomy once, returning the matched item's real
// featureSlug alongside the breadcrumb's product/epic context. resolvedSlug
// falls back to the raw featureSlug unchanged when nothing resolves, so
// callers needing "the real slug to look artefacts up under" always get a
// usable value.
async function _resolveFeatureContext(featureSlug, journeyForPage, pool, tenantId) {
  if (journeyForPage && journeyForPage.productId) {
    const direct = (await pool.query(
      'SELECT name FROM products WHERE product_id = $1 AND tenant_id = $2',
      [journeyForPage.productId, tenantId]
    )).rows[0];
    const breadcrumb = direct ? { productId: journeyForPage.productId, productName: direct.name, epicName: null } : null;
    return { breadcrumb: breadcrumb, resolvedSlug: featureSlug };
  }

  const rows = (await pool.query(
    'SELECT p.product_id, p.name, pr.taxonomy FROM product_rollups pr JOIN products p ON p.product_id = pr.product_id WHERE p.tenant_id = $1',
    [tenantId]
  )).rows;
  for (let i = 0; i < rows.length; i++) {
    const taxonomy = (typeof rows[i].taxonomy === 'string') ? JSON.parse(rows[i].taxonomy) : rows[i].taxonomy;
    const groups = (taxonomy && taxonomy.groups) || [];
    for (let g = 0; g < groups.length; g++) {
      const items = groups[g].items || [];
      for (let it = 0; it < items.length; it++) {
        if (items[it].slug === featureSlug) {
          return {
            breadcrumb: { productId: rows[i].product_id, productName: rows[i].name, epicName: groups[g].epicName },
            resolvedSlug: items[it].featureSlug || featureSlug
          };
        }
      }
    }
  }
  return { breadcrumb: null, resolvedSlug: featureSlug };
}

// pdt-s4 (AC1, AC1a, AC2, AC3): renders the breadcrumb nav -- Product
// (linked) › [Phase/Epic (plain text, no dedicated page)] › story title.
// Degrades to a bare "Back to product list" link (reusing the existing
// /dashboard href from _renderProductView's own breadcrumb) when neither
// resolves -- never a silent failure or a broken/blank breadcrumb (AC1a).
function _renderStoryBreadcrumb(context, displayTitle) {
  if (!context || !context.productId) {
    return '<nav aria-label="Breadcrumb" style="font-size:13px;color:var(--muted);margin-bottom:12px">' +
      '<a href="/dashboard" style="color:var(--muted);text-decoration:none">Back to product list</a>' +
    '</nav>';
  }
  const epicSegment = context.epicName
    ? ' &rsaquo; <span>' + shellEscHtml(context.epicName) + '</span>'
    : '';
  return '<nav aria-label="Breadcrumb" style="font-size:13px;color:var(--muted);margin-bottom:12px">' +
    '<a href="/products/' + shellEscHtml(context.productId) + '" style="color:var(--muted);text-decoration:none">' + shellEscHtml(context.productName) + '</a>' +
    epicSegment +
    ' &rsaquo; <span style="color:var(--ink)">' + shellEscHtml(displayTitle) + '</span>' +
  '</nav>';
}

// oiso-s2: the feature this request will show, for the router's access check. Mirrors handleGetFeatureArtefacts:
// only the HTML page maps a story name to its parent feature.
async function resolveFeatureSlugForRequest(req, featureSlug, pool) {
  const accept = req.headers && req.headers.accept;
  if (!pool || typeof accept !== 'string' || !accept.includes('text/html')) return featureSlug;
  const journey = viewerJourney(_journeyStore, featureSlug, req.session);
  return (await _resolveFeatureContext(featureSlug, journey, pool, req.session.tenantId)).resolvedSlug;
}

/**
 * Build HTML for a list of artefacts for the artefact index page (wuce.20).
 * Calls renderArtefactItem() for each item and inserts the creation date.
 * Returns empty-state message if artefacts array is empty.
 * @param {Array} artefacts  e.g. [{ type, createdAt, path }, ...]
 * @param {string} featureSlug
 * @param {Object<string, {skillName: string, sessionId: string, journeyId: string}>} [resumeLookup]
 *   frsr-s1 (AC3) — from _resolveResumeLinksForFeature; when an artefact's
 *   path has a resolvable session, a second "Resume conversation" link is
 *   added alongside the existing "View" link. dsh-s4: the link now points
 *   at dsh-s3's durable /journey/:journeyId/stage/:stageName route rather
 *   than the raw /skills/.../sessions/.../chat route, using journeyId
 *   (also carried in each lookup entry) and the stage's skillName as the
 *   stageName the destination route expects.
 * @returns {string} HTML string
 */
function renderArtefactIndexHtml(artefacts, featureSlug, resumeLookup) {
  if (!artefacts || artefacts.length === 0) {
    return '<p class="artefact-list__empty">No artefacts found for this feature</p>';
  }
  return _renderArtefactListByType(artefacts, featureSlug, resumeLookup);
}

/**
 * adlr-s1: derives an artefact's path relative to its own feature directory,
 * regardless of whether it lives directly in the feature root (e.g.
 * "discovery"), a subdirectory (e.g. "dor/psh-s1-dor"), or under the
 * "archived/" prefix (e.g. "artefacts/archived/<slug>/dod/x-dod.md" ->
 * "dod/x-dod"). listArtefacts (artefact-list.js) already returns a.path as
 * a full repo-relative path in this shape for both its local-filesystem and
 * Postgres branches -- this just extracts the part that matters for
 * building the /artefact/:slug/:type URL, so the type segment carries
 * enough information for fetchArtefact to resolve the real file directly
 * instead of only ever finding the 4 root-level types. Finds the feature
 * slug anywhere in the path (rather than assuming a fixed prefix depth) so
 * it works identically for both the "artefacts/<slug>/..." and
 * "artefacts/archived/<slug>/..." shapes without special-casing either.
 * @param {string} fullPath
 * @param {string} featureSlug
 * @returns {string} e.g. "dor/psh-s1-dor", or "" if featureSlug isn't found in fullPath
 */
function _relativeArtefactPath(fullPath, featureSlug) {
  const marker = featureSlug + '/';
  const idx = fullPath.indexOf(marker);
  if (idx === -1) return '';
  return fullPath.slice(idx + marker.length).replace(/\.md$/, '');
}

// fadm-s1: fixed canonical ordering for known matrix columns -- any column
// key not in this list (an artefact type this repo hasn't standardised on
// yet) is appended afterwards, alphabetically, rather than dropped. Keeps
// the matrix's own column order stable and predictable across features
// that don't use every kind of document.
const MATRIX_COLUMN_ORDER = ['story', 'dor', 'dor-contract', 'plan', 'review', 'test-plan', 'verification', 'dod', 'trace', 'coverage', 'reference', 'research'];
const MATRIX_COLUMN_LABELS = {
  'story': 'Story', 'dor': 'Ready check', 'dor-contract': 'Ready check contract',
  'plan': 'Plan', 'review': 'Review', 'test-plan': 'Test plan', 'verification': 'Verification',
  'dod': 'Definition of done', 'trace': 'Trace', 'coverage': 'Coverage',
  'reference': 'Reference', 'research': 'Research'
};
const MATRIX_COLUMN_ABBREV = {
  'story': 'Story', 'dor': 'RC', 'dor-contract': 'RCC', 'plan': 'Plan', 'review': 'Rev',
  'test-plan': 'TP', 'verification': 'Ver', 'dod': 'DoD', 'trace': 'Trace',
  'coverage': 'Cov', 'reference': 'Ref', 'research': 'Res'
};

/**
 * fadm-s1: derives which document-matrix column an artefact belongs to.
 * Folder name decides the column for every subdirectory except "dor" --
 * that folder alone holds two materially different documents (a story's
 * Definition of Ready and its own DoR Contract proposal), so within it the
 * filename suffix disambiguates. This is intentionally independent of the
 * existing shared deriveTypeFromPath/getLabel mapping (artefact-labels.js,
 * artefact-list.js) -- that mapping serves the feature-level table's own
 * Type column, which never needs this per-story disambiguation, and this
 * story's own DoR contract explicitly keeps the two separate.
 * @param {string} path a full or feature-relative artefact path
 * @returns {string} a column key, e.g. "dor-contract", or the bare filename
 *   stem for a document in an unrecognised subdirectory -- never dropped.
 */
function _deriveMatrixColumn(path) {
  const parts = (path || '').split('/');
  const basename = parts[parts.length - 1] || '';
  const subDir = (parts.length >= 2 ? parts[parts.length - 2] : '').toLowerCase();
  if (subDir === 'dor') {
    return /-dor-contract\.md$/.test(basename) ? 'dor-contract' : 'dor';
  }
  const SUBDIR_KEY = {
    'stories': 'story', 'dod': 'dod', 'plans': 'plan', 'test-plans': 'test-plan',
    'review': 'review', 'verification-scripts': 'verification', 'trace': 'trace',
    'coverage': 'coverage', 'reference': 'reference', 'research': 'research'
  };
  if (SUBDIR_KEY[subDir]) return SUBDIR_KEY[subDir];
  return basename.replace(/\.md$/, '') || 'artefact';
}

function _matrixColumnLabel(key) {
  return MATRIX_COLUMN_LABELS[key] || (key.charAt(0).toUpperCase() + key.slice(1));
}

function _matrixColumnAbbrev(key) {
  return MATRIX_COLUMN_ABBREV[key] || _matrixColumnLabel(key);
}

/**
 * cat-s4: reconstructs a trace artefact into the shape the existing render
 * functions (_renderFeatureLevelTable, renderArtefactMatrix, _extractEpicDocs)
 * already expect -- these functions are NOT modified, only their data source is.
 * Two non-obvious fixes here (see cat-s4-plan.md's own "Critical findings"
 * section for the full reasoning):
 *   1. path is reconstructed to `artefacts/<featureSlug>/<relPath>` because
 *      _relativeArtefactPath searches for the literal featureSlug+'/' substring
 *      -- a bare feature-relative path from buildArtefactTrace has no such
 *      substring and would silently break every view link.
 *   2. type is resolved via resolveLabel (cat-s2's canonical table) for real
 *      subdirectory artefacts, because buildArtefactTrace's raw subdirectory
 *      key ('test-plans') is not the same string the OLD pipeline's
 *      already-a-label type field held ('Test Plan') -- getLabel(a.type)
 *      downstream would produce the wrong fallback label if fed the raw key
 *      directly. For a feature-root file, buildArtefactTrace's walkDir sets
 *      type to the literal sentinel 'feature-level' (not a real subdirectory
 *      name), which has no entry in resolveLabel's table and would fall
 *      through to a generic, identical "Feature Level" label for every root
 *      file (discovery.md, decisions.md, etc. all indistinguishable) -- so
 *      that case is resolved by filename instead, via labelFromPath, which
 *      already correctly disambiguates root-level bare-type filenames
 *      (discovery -> 'Discovery' via its own LABEL_MAP) and subdirectory-
 *      shaped bare filenames (decisions -> 'Decisions' via the SUBDIR_LABELS
 *      fallback it delegates to). This branch closes a real mislabeling bug
 *      found in code review of the initial commit: every feature-level
 *      artefact was resolving to the same meaningless "Feature Level" label
 *      before this fix.
 * @param {object} traceArtefact one entry from buildArtefactTrace's artefacts[]
 * @param {string} featureSlug
 * @returns {object} { path, type, divergence, inferredGroup, storySlug }
 */
function _adaptTraceArtefact(traceArtefact, featureSlug) {
  return {
    path: `artefacts/${featureSlug}/${traceArtefact.path}`,
    type: traceArtefact.type === 'feature-level'
      ? labelFromPath(traceArtefact.filename)
      : resolveLabel(traceArtefact.type, traceArtefact.filename),
    storySlug: traceArtefact.storySlug || null,
    divergence: traceArtefact.divergence,
    inferredGroup: traceArtefact.inferredGroup || null
  };
}

// cat-s4: single shared label for the "not registered in pipeline-state.json"
// signal -- used both as the synthetic catch-all bucket's slug and as the
// visible pill text at both pill-rendering call sites below, so a future
// rename only touches this one line.
const UNREGISTERED_LABEL = 'Unregistered';

/**
 * cat-s4: converts buildArtefactTrace's classified {epics, stories, artefacts}
 * into the {featureLevel, epics, flatStories} shape renderGroupedArtefactIndexHtml
 * and renderArtefactMatrix already consume (feature-story-structure.js's own
 * groupArtefactsByStory produced this same shape; this function replaces it
 * as the ONE canonical source of that shape, per ADR-028).
 * @param {object} trace  a 'found'-status result from buildArtefactTrace
 * @param {string} featureSlug
 * @returns {{featureLevel: Array, epics: Array, flatStories: Array<{slug: string, artefacts: Array, divergence?: string}>}}
 *   flatStories holds three different kinds of bucket, all rendered by the
 *   same matrix row logic: (1) real flat (non-epic-nested) stories, keyed by
 *   their own story slug; (2) synthetic inferred-group buckets (cat-s4 AC2),
 *   keyed by the shared filename-prefix cat-s3's inferGroups derived, for
 *   unregistered artefacts that still cluster together; and (3) at most one
 *   shared catch-all bucket keyed by the literal `UNREGISTERED_LABEL` slug,
 *   holding every remaining unregistered, non-feature-level artefact that
 *   matched no story and no inferred group -- present only when at least one
 *   such artefact exists.
 */
function _buildGroupedFromTrace(trace, featureSlug) {
  const featureLevel = [];
  const byStorySlug = {};
  trace.stories.forEach((story) => { byStorySlug[story.slug] = []; });

  const inferredBuckets = {};
  const unregisteredCatchAll = { slug: UNREGISTERED_LABEL, artefacts: [] };

  trace.artefacts.forEach((artefact) => {
    const adapted = _adaptTraceArtefact(artefact, featureSlug);
    if (adapted.storySlug && byStorySlug[adapted.storySlug]) {
      byStorySlug[adapted.storySlug].push(adapted);
    } else if ((artefact.type === 'feature-level' || artefact.type === 'epics') && !artefact.inferredGroup) {
      // dmcb-s1: an artefact under artefacts/<feature>/epics/*.md is tagged
      // type 'epics' by walkDir (the subdirectory name), not 'feature-level'
      // -- it must still reach featureLevel so _extractEpicDocs (below) gets
      // the chance to correctly claim it by path. Without this, every real
      // epic document fell through to the shared "Unregistered" catch-all
      // story bucket instead, and _deriveMatrixColumn (no SUBDIR_KEY entry
      // for 'epics') then used each file's own basename as its column key --
      // one spurious matrix column per epic document (confirmed live on
      // production, 2026-06-22-wuce-multi-tenancy: 9 real epics, 9 spurious
      // columns).
      featureLevel.push(adapted);
    } else if (artefact.inferredGroup) {
      // cat-s4 AC2: a document classified 'unregistered' but cat-s3 could
      // still infer a group for it (e.g. by filename prefix) -- give it its
      // own synthetic story bucket keyed by that inferred group instead of
      // dumping it into featureLevel or a shared catch-all, so related
      // unregistered documents still render together.
      if (!inferredBuckets[artefact.inferredGroup]) inferredBuckets[artefact.inferredGroup] = { slug: artefact.inferredGroup, artefacts: [] };
      inferredBuckets[artefact.inferredGroup].artefacts.push(adapted);
    } else {
      // Not attached to a real story, not a feature-root file, no inferred
      // group -- cat-s4 AC2: still must render somewhere, visibly flagged,
      // rather than being silently dropped. Shared catch-all bucket.
      unregisteredCatchAll.artefacts.push(adapted);
    }
  });

  const epicsBySlug = {};
  trace.epics.forEach((epic) => { epicsBySlug[epic.slug] = { epicName: epic.name, epicSlug: epic.slug, stories: [] }; });
  const flatStories = [];
  trace.stories.forEach((story) => {
    const storyEntry = { slug: story.slug, artefacts: byStorySlug[story.slug] || [], divergence: story.divergence };
    if (story.epicSlug && epicsBySlug[story.epicSlug]) {
      epicsBySlug[story.epicSlug].stories.push(storyEntry);
    } else {
      flatStories.push(storyEntry);
    }
  });

  Object.values(inferredBuckets).forEach((bucket) => flatStories.push(bucket));
  if (unregisteredCatchAll.artefacts.length > 0) flatStories.push(unregisteredCatchAll);

  return { featureLevel, epics: Object.values(epicsBySlug), flatStories };
}

/**
 * fadm-s1: separates a feature's own epic documents (epics/<epicSlug>.md)
 * out of the feature-level artefact list, keyed by epic slug, so the
 * document matrix can link each one from its own epic-divider row instead
 * of duplicating it as a feature-level table row or an orphaned matrix row
 * (neither of which has a natural "story" to attach it to).
 * @param {Array} featureLevelArtefacts
 * @param {string} featureSlug
 * @param {Array<{epicSlug: string}>} epics
 * @returns {{epicDocs: Object<string, object>, remaining: Array}}
 */
function _extractEpicDocs(featureLevelArtefacts, featureSlug, epics) {
  const epicSlugSet = new Set((epics || []).map((e) => e.epicSlug));
  const epicDocs = {};
  const remaining = [];
  (featureLevelArtefacts || []).forEach((a) => {
    const relPath = _relativeArtefactPath(a.path || '', featureSlug);
    const m = relPath.match(/^epics\/(.+)$/);
    if (m && epicSlugSet.has(m[1])) {
      epicDocs[m[1]] = a;
    } else {
      remaining.push(a);
    }
  });
  return { epicDocs, remaining };
}

/**
 * fadm-s1: renders a feature's own root-level documents (discovery,
 * benefit-metric, decisions, nfr-profile, and any other file directly in
 * the feature root) as one compact table, replacing the old one-.sw-card-
 * per-type rendering for the multi-story path. Preserves the existing
 * resume-conversation affordance unchanged (AC6).
 * @param {Array} artefacts
 * @param {string} featureSlug
 * @param {Object<string, {skillName: string, sessionId: string, journeyId: string}>} [resumeLookup]
 * @returns {string} HTML string, or '' when there are no feature-level documents
 */
function _renderFeatureLevelTable(artefacts, featureSlug, resumeLookup) {
  resumeLookup = resumeLookup || {};
  if (!artefacts || artefacts.length === 0) return '';
  const rows = artefacts.map((a) => {
    const label = getLabel(a.type || '');
    const relPath = _relativeArtefactPath(a.path || '', featureSlug) || (a.type || '');
    const viewUrl = `/artefact/${featureSlug}/${encodeURIComponent(relPath)}`;
    const date = shellEscHtml(a.createdAt || '');
    const resumable = resumeLookup[a.path || ''];
    const resumeLink = resumable
      ? ` <a class="doc-table__resume-link" href="/journey/${encodeURIComponent(resumable.journeyId)}/stage/${encodeURIComponent(resumable.skillName)}">Resume conversation</a>`
      : '';
    // cat-s4 AC2: a feature-root document classified 'unregistered' by
    // cat-s3 still needs a visible, text-labeled pill here -- this table
    // renders feature-level artefacts (which never attach to the story
    // matrix below), so the matrix's own pill logic never reaches them.
    const unregisteredPill = a.divergence === 'unregistered'
      ? ` <span class="sw-pill sw-pill--nodot sw-pill--neutral" title="Not registered in pipeline-state.json">${UNREGISTERED_LABEL}</span>`
      : '';
    return `<tr><td class="doc-table__type">${shellEscHtml(label)}</td>` +
      `<td><a class="doc-table__link" href="${shellEscHtml(viewUrl)}">${shellEscHtml(a.path || '')}</a>${resumeLink}${unregisteredPill}</td>` +
      `<td class="doc-table__date">${date}</td></tr>`;
  }).join('');
  return `<div class="sw-card"><div class="sw-section-title">Feature</div>` +
    `<table class="doc-table"><tbody>${rows}</tbody></table></div>`;
}

/**
 * fadm-s1: renders every multi-story feature's story- and epic-level
 * documents as one matrix -- rows are stories (grouped under a plain,
 * non-interactive epic-divider row for epic-nested stories), columns are
 * the union of document kinds actually present (AC2), each present cell a
 * clickable checkmark linking straight to that document. Replaces the
 * .sw-epic-group/.sw-story-row accordion (fpux.1, dedup-fixed by sri-s1)
 * for this page -- that CSS and its own renderStory() function are left in
 * place, not deleted, since fpux.1's own dedicated E2E/unit suite still
 * exercises them directly against hand-authored fixtures, independent of
 * this route (see fadm-s1 DoD Scope Deviations for the full reasoning).
 * @param {{featureLevel: Array, epics: Array<{epicName: string, epicSlug: string, stories: Array<{slug: string, artefacts: Array}>}>, flatStories: Array<{slug: string, artefacts: Array}>}} grouped
 * @param {string} featureSlug
 * @param {Object<string, object>} epicDocs keyed by epic slug, from _extractEpicDocs
 * @param {Object<string, {skillName: string, sessionId: string, journeyId: string}>} [resumeLookup]
 * @returns {string} HTML string, or '' when there are no stories with any artefacts
 */
function renderArtefactMatrix(grouped, featureSlug, epicDocs, resumeLookup) {
  resumeLookup = resumeLookup || {};
  epicDocs = epicDocs || {};

  const rowGroups = [];
  (grouped.epics || []).forEach((epic) => {
    const stories = (epic.stories || []).filter((s) => s.artefacts.length > 0 || s.divergence === 'orphaned-registration');
    if (stories.length > 0) {
      rowGroups.push({ epicName: epic.epicName || epic.epicSlug || '', epicSlug: epic.epicSlug || null, stories });
    }
  });
  const flatWithArtefacts = (grouped.flatStories || []).filter((s) => s.artefacts.length > 0 || s.divergence === 'orphaned-registration');
  if (flatWithArtefacts.length > 0) {
    rowGroups.push({ epicName: rowGroups.length > 0 ? 'Stories' : null, epicSlug: null, stories: flatWithArtefacts });
  }
  if (rowGroups.length === 0) return '';

  const presentKeys = new Set();
  rowGroups.forEach((g) => g.stories.forEach((s) => s.artefacts.forEach((a) => presentKeys.add(_deriveMatrixColumn(a.path || '')))));
  // dmcb-s1: 'story' is deliberately excluded here -- the hardcoded
  // doc-matrix__story-col <th> below already covers it. Without this, any
  // story whose own stories/<slug>.md file is among its artefacts (true for
  // essentially every registered story) added a second, redundant "Story"
  // column, confirmed live in production across every feature checked.
  const columns = MATRIX_COLUMN_ORDER.filter((k) => k !== 'story' && presentKeys.has(k))
    .concat(Array.from(presentKeys).filter((k) => k !== 'story' && MATRIX_COLUMN_ORDER.indexOf(k) === -1).sort());
  const hasDodColumn = columns.indexOf('dod') !== -1;
  const colCount = columns.length + 1 + (hasDodColumn ? 1 : 0);

  const headHtml = '<thead><tr><th class="doc-matrix__story-col">Story</th>' +
    columns.map((k) => `<th title="${shellEscHtml(_matrixColumnLabel(k))}">${shellEscHtml(_matrixColumnAbbrev(k))}</th>`).join('') +
    (hasDodColumn ? '<th class="doc-matrix__status-col">Status</th>' : '') +
    '</tr></thead>';

  const bodyHtml = rowGroups.map((group) => {
    let dividerHtml = '';
    if (group.epicName) {
      const epicDoc = group.epicSlug ? epicDocs[group.epicSlug] : null;
      const epicLink = epicDoc
        ? ` <a class="doc-matrix__epic-link" href="/artefact/${featureSlug}/${encodeURIComponent(_relativeArtefactPath(epicDoc.path || '', featureSlug))}">View epic doc</a>`
        : '';
      dividerHtml = `<tr class="doc-matrix__divider"><td colspan="${colCount}">${shellEscHtml(group.epicName)}${epicLink}</td></tr>`;
    }

    const storyRows = group.stories.map((story) => {
      if (story.artefacts.length === 0 && story.divergence === 'orphaned-registration') {
        return `<tr><td class="doc-matrix__story-col">${shellEscHtml(story.slug)}</td>` +
          `<td colspan="${Math.max(1, colCount - 1)}" class="doc-matrix__dash" title="Registered in pipeline-state.json but no matching file found on disk">Registered, but no files found</td></tr>`;
      }
      const byColumn = {};
      story.artefacts.forEach((a) => {
        const key = _deriveMatrixColumn(a.path || '');
        (byColumn[key] = byColumn[key] || []).push(a);
      });
      // cat-s4 /verify-completion manual-walkthrough finding (Critical): a
      // single (row, column) cell can legitimately hold more than one real
      // artefact once >1 real story shares the same inferred/Unregistered
      // catch-all row (Task 4's routing-gate change makes this newly
      // possible; see cat-s4-plan.md's "manual walkthrough finding"
      // section). byColumn now accumulates an array per key instead of
      // overwriting, and every entry renders -- previously only the last
      // artefact written to a shared cell survived, silently dropping every
      // other one with no error (176/205 documents vanished for the real
      // `2026-04-19-skills-platform-phase4` feature). A cell with exactly 1
      // artefact still renders byte-identical markup to before (AC4's
      // golden-fixture requirement).
      const cells = columns.map((k) => {
        const artefactsForCell = byColumn[k];
        if (!artefactsForCell || artefactsForCell.length === 0) return '<td class="doc-matrix__dash">–</td>';
        // dmcb-s2: a cell holding 2+ artefacts (the shared "Unregistered"
        // catch-all bucket, or an inferred-group bucket) previously joined
        // them with a plain space -- .doc-matrix td's own white-space:nowrap
        // rule then rendered the whole group on one unbroken line, and since
        // HTML tables size a column to its single widest cell, one crowded
        // row forced the ENTIRE column wide (confirmed live: a 3-artefact Ref
        // cell blew the column out to 369px vs. 37-49px for every other
        // column). <br> forces a real line break regardless of
        // white-space:nowrap (that property only governs wrapping at spaces
        // in text content, not explicit <br> elements) -- no CSS change
        // needed. A single-artefact cell (the overwhelming majority) is
        // untouched.
        const cellHtml = artefactsForCell.map((a) => {
          const relPath = _relativeArtefactPath(a.path || '', featureSlug) || (a.type || '');
          const viewUrl = `/artefact/${featureSlug}/${encodeURIComponent(relPath)}`;
          const resumable = resumeLookup[a.path || ''];
          const resumeLink = resumable
            ? ` <a class="doc-matrix__resume-link" href="/journey/${encodeURIComponent(resumable.journeyId)}/stage/${encodeURIComponent(resumable.skillName)}" title="Resume conversation">↻</a>`
            : '';
          const unregisteredPill = a.divergence === 'unregistered'
            ? ` <span class="sw-pill sw-pill--nodot sw-pill--neutral" title="Not registered in pipeline-state.json">${UNREGISTERED_LABEL}</span>`
            : '';
          return `<a class="doc-matrix__tick" href="${shellEscHtml(viewUrl)}" title="Open document">✓</a>${resumeLink}${unregisteredPill}`;
        }).join(artefactsForCell.length > 1 ? '<br>' : ' ');
        return `<td>${cellHtml}</td>`;
      }).join('');
      const statusCell = hasDodColumn
        ? (byColumn.dod
            ? '<td class="doc-matrix__status-col"><span class="sw-pill sw-pill--nodot sw-pill--green">✓ Done</span></td>'
            : '<td class="doc-matrix__status-col"><span class="sw-pill sw-pill--nodot sw-pill--neutral">In progress</span></td>')
        : '';
      // dmcb-s1: document(s) mapping to the 'story' column key (typically the
      // story's own stories/<slug>.md definition file) are deliberately
      // excluded from `columns` above so they don't render a second,
      // redundant "Story" header -- but every document must still be
      // reachable (AC1's own real-data regression guard: no document
      // silently dropped). For a real per-slug story row this is normally
      // exactly one file, folded into the name itself as a link. A synthetic
      // bucket (the shared "Unregistered" catch-all, or an inferred-group
      // bucket) can legitimately hold several 'story'-classified files with
      // no natural single file to name-link to -- render every one of them
      // as its own tick-link appended after the plain-text name instead of
      // silently keeping only the first.
      const storyDocs = byColumn.story || [];
      var storyNameCell;
      if (storyDocs.length === 1) {
        storyNameCell = `<a class="doc-matrix__tick" href="${shellEscHtml(`/artefact/${featureSlug}/${encodeURIComponent(_relativeArtefactPath(storyDocs[0].path || '', featureSlug) || (storyDocs[0].type || ''))}`)}" title="Open story document">${shellEscHtml(story.slug)}</a>`;
      } else if (storyDocs.length > 1) {
        var extraLinks = storyDocs.map(function(d) {
          var url = `/artefact/${featureSlug}/${encodeURIComponent(_relativeArtefactPath(d.path || '', featureSlug) || (d.type || ''))}`;
          return `<a class="doc-matrix__tick" href="${shellEscHtml(url)}" title="Open document">✓</a>`;
        }).join(' ');
        storyNameCell = `${shellEscHtml(story.slug)} ${extraLinks}`;
      } else {
        storyNameCell = shellEscHtml(story.slug);
      }
      return `<tr><td class="doc-matrix__story-col">${storyNameCell}</td>${cells}${statusCell}</tr>`;
    }).join('');

    return dividerHtml + storyRows;
  }).join('');

  return `<div class="sw-section-title" style="margin-top:20px">Stories</div>` +
    `<div class="doc-matrix-wrap"><table class="doc-matrix">${headHtml}<tbody>${bodyHtml}</tbody></table></div>`;
}

/**
 * fapg-s1: extracted from renderArtefactIndexHtml so both the unchanged
 * single-story rendering and the new multi-story grouped rendering
 * (renderGroupedArtefactIndexHtml) share one implementation of "render this
 * flat artefact list, grouped by plain-language type label" -- no markup
 * duplicated between them. Does not handle the empty-list case itself
 * (callers decide what an empty list means in their own context).
 * @param {Array} artefacts
 * @param {string} featureSlug
 * @param {Object<string, {skillName: string, sessionId: string, journeyId: string}>} [resumeLookup]
 * @returns {string} HTML string
 */
function _renderArtefactListByType(artefacts, featureSlug, resumeLookup) {
  resumeLookup = resumeLookup || {};

  // Group artefacts by plain-language label
  const groups = {};
  const groupOrder = [];
  artefacts.forEach((a) => {
    const label = getLabel(a.type || '');
    if (!groups[label]) { groups[label] = []; groupOrder.push(label); }
    groups[label].push(a);
  });

  return groupOrder.map((label) => {
    const items = groups[label].map((a) => {
      const relPath = _relativeArtefactPath(a.path || '', featureSlug) || (a.type || '');
      const viewUrl  = `/artefact/${featureSlug}/${encodeURIComponent(relPath)}`;
      const base     = renderArtefactItem({ type: label, name: a.path || '', viewUrl });
      const date     = shellEscHtml(a.createdAt || '');
      const resumable = resumeLookup[a.path || ''];
      const resumeLink = resumable
        ? ` <a class="artefact-list__resume-link" href="/journey/${encodeURIComponent(resumable.journeyId)}/stage/${encodeURIComponent(resumable.skillName)}">Resume conversation</a>`
        : '';
      return base.slice(0, -5) + `<time class="artefact-list__date">${date}</time>${resumeLink}</li>`;
    }).join('');
    return `<div class="sw-card"><h2 class="sw-section-title">${shellEscHtml(label)}</h2><ul class="artefact-list">${items}</ul></div>`;
  }).join('');
}

/**
 * fapg-s1: renders the multi-story (>=2 real stories) case -- feature-level
 * artefacts once, at the top (via the same _renderArtefactListByType a
 * single-story feature already uses), followed by an epic/story accordion
 * using native <details>/<summary> (keyboard- and screen-reader-operable
 * by default, no custom JS state). Each story's own artefacts are rendered
 * via the same shared helper, so a story's own resume-conversation links
 * (naturally rare for standard-track features -- see _resolveResumeLinksForFeature's
 * own doc comment) render identically to how they already do today.
 * @param {{featureLevel: Array, epics: Array<{epicName: string, epicSlug: string, stories: Array<{slug: string, artefacts: Array}>}>, flatStories: Array<{slug: string, artefacts: Array}>}} grouped
 * @param {string} featureSlug
 * @param {Object<string, {skillName: string, sessionId: string, journeyId: string}>} [resumeLookup]
 * @returns {string} HTML string
 */
/**
 * fpux.1: renders one story's own disclosure row inside the grouped
 * epic/story accordion, using the .sw-story-row shared class (html-shell.js)
 * instead of the old inline style="..." attributes -- fixes the visual seam
 * against the feature-level .sw-card list above it.
 * Hoisted out of renderGroupedArtefactIndexHtml (was a closure) so it is
 * independently unit-testable and exported below.
 * @param {{slug: string, artefacts: Array}} story
 * @param {string} featureSlug
 * @param {Object<string, {skillName: string, sessionId: string, journeyId: string}>} [resumeLookup]
 * @returns {string} HTML string, or '' if the story has no artefacts
 */
function renderStory(story, featureSlug, resumeLookup) {
  if (story.artefacts.length === 0) return '';
  return '<details class="sw-story-row">' +
    '<summary>' + shellEscHtml(story.slug) + '</summary>' +
    '<div style="margin-top:8px">' + _renderArtefactListByType(story.artefacts, featureSlug, resumeLookup) + '</div>' +
  '</details>';
}

function renderGroupedArtefactIndexHtml(grouped, featureSlug, resumeLookup) {
  const { epicDocs, remaining } = _extractEpicDocs(grouped.featureLevel, featureSlug, grouped.epics);
  const featureLevelHtml = _renderFeatureLevelTable(remaining, featureSlug, resumeLookup);
  const matrixHtml = renderArtefactMatrix(grouped, featureSlug, epicDocs, resumeLookup);
  return featureLevelHtml + matrixHtml;
}

/**
 * GET /features/:featureSlug — return artefact index for a feature.
 * wuce.20: content-type negotiation:
 *   Accept: text/html → renderShell wrapping artefact list HTML
 *   Accept: application/json or absent → JSON unchanged (backward-compatible)
 * authGuard: unauthenticated html → 302 /auth/github; API → 401 NOT_AUTHENTICATED
 */
async function handleGetFeatureArtefacts(req, res, featureSlug, pool) {
  const token  = req.session && req.session.accessToken;
  const userId = req.session && req.session.userId;

  if (!token) {
    const artefactAccept = (req.headers && req.headers['accept']) || '';
    if (artefactAccept.includes('text/html')) {
      res.writeHead(302, { Location: '/auth/github' });
      res.end();
    } else {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'NOT_AUTHENTICATED' }));
    }
    return;
  }

  const acceptsHtml = (req.headers && typeof req.headers.accept === 'string')
    ? req.headers.accept.includes('text/html')
    : false;

  const repoRoot = getRepoRoot(req);
  // frsr-s1 (NFR-Performance): one lookup per page render, not per artefact
  // row. fdn-s1: the same single lookup also supplies displayName, so it
  // isn't fetched a second time. alrf-s4: also feeds the Postgres artefact-
  // content fallback below, so this stays a single lookup for that too.
  // fal-s1: journeyForPage (raw slug) still drives the fast-path check and
  // displayTitle -- an epic-nested story's own slug is never itself a
  // journeyStore feature, so this intentionally stays null/unresolved for
  // that case, preserving the existing "shows the raw story ID" breadcrumb
  // behaviour (a separate, out-of-scope enhancement to change).
  const journeyForPage = viewerJourney(_journeyStore, featureSlug, req.session); // oiso-s2
  // fal-s1: resolve the real feature slug once -- reused for both the
  // artefact fetch below and the breadcrumb render further down, so the
  // taxonomy-scan query never runs twice for one request. Only run for the
  // HTML branch: the JSON API response never renders a breadcrumb, and some
  // existing callers (alrf-s4's own AC5/AC6 tests) invoke this handler with
  // no pool at all for a JSON request -- confirmed via direct code reading
  // that pool was previously only ever touched inside the acceptsHtml
  // branch (via the old _resolveBreadcrumbContext), so keeping the taxonomy
  // scan HTML-only preserves that exactly, no new risk for the JSON path.
  let breadcrumbContext = null;
  let resolvedSlug = featureSlug;
  if (acceptsHtml) {
    const resolved = await _resolveFeatureContext(featureSlug, journeyForPage, pool, req.session.tenantId);
    breadcrumbContext = resolved.breadcrumb;
    resolvedSlug = resolved.resolvedSlug;
  }
  // fal-s1: when the raw slug didn't resolve directly but the taxonomy scan
  // found the real parent feature, re-fetch under that real slug so the
  // Postgres artefact fallback and "Resume conversation" links use the
  // story's real journey, not the (correctly) unresolved raw-slug lookup.
  const artefactJourney = (resolvedSlug !== featureSlug) ? viewerJourney(_journeyStore, resolvedSlug, req.session) : journeyForPage;
  let pgArtefactRows = [];
  if (artefactJourney && artefactJourney.journeyId) {
    try {
      pgArtefactRows = await _journeyStore.getArtefactsForJourney(artefactJourney.journeyId);
    } catch (_) { pgArtefactRows = []; }
  }
  const { artefacts, grouped, noArtefacts } = await _listArtefacts(resolvedSlug, token, repoRoot, pgArtefactRows);

  // Audit log: userId, route, featureSlug, timestamp — no token
  // fal-s1: logs the resolved real feature slug, so the audit trail
  // reflects which artefacts were actually looked up.
  _logger.info('feature_artefacts_accessed', {
    userId,
    route: '/features/:slug',
    featureSlug: resolvedSlug,
    timestamp: new Date().toISOString()
  });

  if (acceptsHtml) {
    const resumeLookup = noArtefacts ? {} : _resolveResumeLinksForFeature(artefactJourney);
    // fal-s1: artefact view links (/artefact/:slug/:type) must point at the
    // real feature directory slug -- the raw slug 404s for an epic-nested
    // story, same class of bug this story fixes for the list lookup itself.
    // cat-s4: routing is now driven by buildArtefactTrace (ADR-028), the
    // single canonical trace builder -- not by story count. Any feature
    // whose trace finds real documents on disk ('found') always renders via
    // the grouped/matrix view now, replacing fapg-s1's old ">=2 real
    // stories" threshold (which left 0-1-story and zero-registration
    // features, e.g. phase4, stuck on the flat renderArtefactIndexHtml even
    // though the epic exists specifically to fix that). feature-story-
    // structure.js's own getFeatureStoryStructure/groupArtefactsByStory are
    // no longer called from this file; the module remains on disk as
    // (currently) dead code -- see cat-s4-plan.md Task 4.
    let listHtml;
    if (noArtefacts) {
      listHtml = '<p class="artefact-list__empty">No artefacts found for this feature</p>';
    } else {
      const trace = buildArtefactTrace(repoRoot, resolvedSlug);
      if (trace.status === 'not-yet-synced') {
        listHtml = '<p class="artefact-list__empty">Still syncing this feature\'s artefacts — check back shortly.</p>';
      } else if (trace.status === 'found') {
        const grouped = _buildGroupedFromTrace(trace, resolvedSlug);
        listHtml = renderGroupedArtefactIndexHtml(grouped, resolvedSlug, resumeLookup);
      } else {
        // 'not-found' -- buildArtefactTrace found nothing on disk for this
        // slug, even though _listArtefacts (above) returned some artefacts
        // (e.g. Postgres-only rows with no local checkout backing them).
        // Fall back to the pre-cat-s4 flat rendering for this narrow case --
        // disk is canonical (ADR-029) for the grouped view, but content that
        // only exists in Postgres still deserves to be shown, just not
        // grouped/classified.
        listHtml = renderArtefactIndexHtml(artefacts, resolvedSlug, resumeLookup);
      }
    }
    const displayTitle = (journeyForPage && journeyForPage.displayName) || featureSlug;
    const breadcrumbHtml = _renderStoryBreadcrumb(breadcrumbContext, displayTitle);
    // alrf-s10 — operator-requested: a real "Delete this feature" action, for
    // cleaning up stale/corrupted staging data (e.g. a feature whose
    // artefacts were mis-recorded under another feature's slug before
    // alrf-s8's fix). Only rendered when a real journey was resolved for
    // this slug -- nothing to delete otherwise. Hard delete, wuce-side data
    // only; accessible swConfirm() modal before the destructive fetch,
    // same pattern as products.js's module-delete button.
    // dfr-s1: redirect back to the feature's own product page after a
    // successful delete, not the generic /journey list -- falls back to
    // /journey only when productId is genuinely unresolvable (AC3), never
    // to /products/undefined.
    const deletePostRedirect = (journeyForPage && journeyForPage.productId)
      ? '/products/' + journeyForPage.productId
      : '/journey';
    const deleteSectionHtml = (journeyForPage && journeyForPage.journeyId) ? [
      '<div style="margin:12px 0">',
        '<button type="button" id="alrf-s10-delete-feature-btn" style="padding:6px 14px;background:var(--red-soft);color:var(--red);border:1px solid var(--red);border-radius:6px;font-size:13px;font-weight:500;cursor:pointer">Delete this feature</button>',
        '<span id="alrf-s10-delete-error" style="color:var(--red);font-size:13px;margin-left:8px;display:none"></span>',
      '</div>',
      '<script>(function(){',
        'var btn=document.getElementById("alrf-s10-delete-feature-btn");',
        'var errEl=document.getElementById("alrf-s10-delete-error");',
        'if(!btn)return;',
        'btn.addEventListener("click",function(){',
          'swConfirm({' +
            'title:"Delete this feature?",' +
            'message:' + jsonForScript('Delete "' + displayTitle + '"? This permanently removes its artefacts and journey record. This cannot be undone.') + ',' +
            'confirmLabel:"Delete feature",danger:true' +
          '}).then(function(ok){',
            'if(!ok)return;',
            'fetch(' + jsonForScript('/api/journey/' + journeyForPage.journeyId) + ',{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({_csrf:' + jsonForScript(await generateCsrfToken(req)) + '})})',
              '.then(function(r){if(!r.ok){return r.json().then(function(j){throw new Error((j&&j.error)||("Request failed ("+r.status+")"));});}return r.json();})',
              '.then(function(){window.location.href=' + jsonForScript(deletePostRedirect) + ';})',
              '.catch(function(e){if(errEl){errEl.textContent=e.message;errEl.style.display="inline";}});',
          '});',
        '});',
      '})()<\/script>'
    ].join('') : '';
    // ep2-s1: Team presence sidebar -- only when a live journey resolves for
    // this feature (an artefact-only page with no resolvable journey has no
    // collaborators to show; consistent with this handler's existing
    // defensive "journey may not exist" handling elsewhere). Uses
    // artefactJourney (not journeyForPage) because that's the final
    // resolved journey for the real feature -- it re-resolves via the
    // taxonomy-scan fallback (see fal-s1 comment above) when the raw slug
    // doesn't directly resolve, matching the same journey already used for
    // pgArtefactRows and resumeLookup above.
    let teamSidebarHtml = '';
    if (artefactJourney && artefactJourney.journeyId) {
      teamSidebarHtml =
        '<aside id="team-sidebar" aria-label="Team" class="sw-team-sidebar" data-journey-id="' + shellEscHtml(artefactJourney.journeyId) + '">' +
          '<h2>Team</h2>' +
          '<ul id="team-sidebar-list" role="list"></ul>' +
        '</aside>' +
        '<script src="/public/presence-sidebar.js"></script>';
    }
    // ep2-s2: role-filtered stage list -- same guard and journeyId source as
    // the Team sidebar above (artefactJourney is the final resolved journey).
    let stageListHtml = '';
    if (artefactJourney && artefactJourney.journeyId) {
      stageListHtml =
        '<section id="stage-list" aria-label="Pipeline stages" class="sw-stage-list" data-journey-id="' + shellEscHtml(artefactJourney.journeyId) + '">' +
          '<h2>Stages</h2>' +
          '<ul id="stage-list-items" role="list"></ul>' +
          '<button type="button" id="stage-list-toggle" aria-pressed="false">Show all stages</button>' +
        '</section>' +
        '<script src="/public/stage-list.js"></script>';
    }
    const bodyContent = `${breadcrumbHtml}\n<h1>${shellEscHtml(displayTitle)}</h1>\n${deleteSectionHtml}\n${listHtml}\n${teamSidebarHtml}\n${stageListHtml}`;
    const html = await renderShellWithNav(pool, req.session.tenantId, {
      title:       `Artefacts — ${shellEscHtml(displayTitle)}`,
      bodyContent,
      user:        { login: req.session.login || '' }
    });
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }

  if (noArtefacts) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: 'No artefacts found' }));
    return;
  }

  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ featureSlug, artefacts, grouped }));
}

/**
 * GET /api/ideas — return the ideas backlog as JSON.
 */
async function handleGetIdeas(req, res) {
  const data = await _ideasStore.listIdeas();
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

/**
 * POST /api/ideas — create a new idea.
 * Body: { title: string, notes?: string }
 */
async function handlePostIdea(req, res) {
  let body = '';
  await new Promise(function(resolve) {
    req.on('data', function(chunk) { body += chunk; });
    req.on('end', resolve);
  });
  let parsed;
  try { parsed = JSON.parse(body); } catch (_) { parsed = {}; }
  const title = (parsed.title || '').toString().slice(0, 120).trim();
  if (!title) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'title is required' }));
    return;
  }
  const idea = await _ideasStore.createIdea({
    title,
    notes: (parsed.notes || '').toString().slice(0, 500).trim(),
  });
  res.writeHead(201, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(idea));
}

/**
 * DELETE /api/ideas/:id — remove an idea by id.
 */
async function handleDeleteIdea(req, res, ideaId) {
  const result = await _ideasStore.deleteIdea(ideaId);
  if (!result.deleted) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'not found' }));
    return;
  }
  res.writeHead(204);
  res.end();
}

module.exports = {
  handleGetFeatureArtefacts,
  handleGetIdeas,
  handlePostIdea,
  handleDeleteIdea,
  setIdeasStore,
  setAuditLogger,
  setListArtefacts,
  resolveFeatureSlugForRequest,
  setJourneyStoreModule,
  renderFeatureList,
  renderArtefactItem,
  renderArtefactIndexHtml,
  renderGroupedArtefactIndexHtml,
  renderArtefactMatrix,
  renderStory,
  escHtml,
  _deriveMatrixColumn,
  _buildGroupedFromTrace,
  _writeIdeasFile,
  deriveSessionOrigin,
  sessionOriginBadgeMeta
};
