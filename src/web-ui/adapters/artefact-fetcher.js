'use strict';

// artefact-fetcher.js — ADR-012: artefact-fetching adapter
// All artefact fetching goes through this module — no inline GitHub API calls in route handlers.
// Resolves artefact paths via GitHub Contents API using the user's OAuth token.

const { listKnownSubdirs } = require('../utils/artefact-labels');
const { buildArtefactTrace } = require('./artefact-trace');

const GITHUB_API_BASE = process.env.GITHUB_API_BASE_URL || 'https://api.github.com';
const GITHUB_REPO     = process.env.GITHUB_REPO || '';

// ── Named error classes ────────────────────────────────────────────────────

class ArtefactNotFoundError extends Error {
  constructor(featureSlug, artefactType) {
    super(`Artefact not found: ${featureSlug}/${artefactType}`);
    this.name        = 'ArtefactNotFoundError';
    this.featureSlug = featureSlug;
    this.artefactType = artefactType;
  }
}

class ArtefactFetchError extends Error {
  constructor(message, cause) {
    super(message);
    this.name  = 'ArtefactFetchError';
    this.cause = cause;
  }
}

// ── Adapter ────────────────────────────────────────────────────────────────

/**
 * Shared GitHub Contents API request + error-handling, factored out of
 * fetchArtefact/realFetchRepoPath (wugs-s1 Task 2 code-quality review):
 * both fetch a URL with a bearer token, translate a 404 into
 * ArtefactNotFoundError, translate any other non-ok response or network
 * failure into ArtefactFetchError, and hand back the parsed JSON body.
 * Callers are responsible for their own URL construction and for decoding
 * the returned body's shape (single-file `content`, or a directory array).
 * @param {string} url
 * @param {string} token
 * @param {[string, string]} notFoundArgs - passed positionally to `new ArtefactNotFoundError(...)`
 * @param {string} networkErrorMessage
 * @param {number} [timeoutMs=10000] - wugs-s14: abort the request if no
 *   response arrives within this window, so a hung GitHub API call can't
 *   leave a route handler (and its caller) waiting indefinitely.
 * @returns {Promise<object|Array>} parsed GitHub Contents API JSON response
 * @throws {ArtefactNotFoundError} on 404
 * @throws {ArtefactFetchError}    on other errors, including a timeout
 */
async function fetchGithubContentsResponse(url, token, notFoundArgs, networkErrorMessage, timeoutMs = 10000) {
  let response;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept':        'application/vnd.github.v3+json'
      },
      signal: controller.signal
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new ArtefactFetchError(`Timeout: ${networkErrorMessage} (exceeded ${timeoutMs}ms)`, 'timeout');
    }
    throw new ArtefactFetchError(networkErrorMessage, err.message);
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 404) {
    throw new ArtefactNotFoundError(...notFoundArgs);
  }

  if (!response.ok) {
    let errorMessage = 'Unknown error';
    try {
      const body = await response.json();
      errorMessage = body.message || errorMessage;
    } catch (_) { /* ignore parse failure */ }
    throw new ArtefactFetchError(`GitHub API error: ${response.status}`, errorMessage);
  }

  return response.json();
}

// adlr-s1: known artefact subdirectories, per CLAUDE.md's own documented
// directory-tree convention. Only consulted as a last-resort fallback for a
// bare, no-slash artefactType (a legacy link generated before this fix, or
// any other caller not yet updated to pass the full relative path) -- a
// correctly-generated link already contains its own subdirectory and never
// reaches this probing loop.
//
// cat-s2: sourced from the canonical subdirectory label table
// (utils/artefact-labels.js) instead of being separately maintained, closing
// the 5-table divergence risk (ADR-028). This array's own scope is
// unchanged by cat-s2 -- it historically excludes 'review', 'decisions',
// and 'spikes' (the 3 subdirectories added to the canonical table after
// this array was first written), so those 3 are filtered back out here
// rather than silently widening what this fallback probes.
const NOT_PROBED_AS_FALLBACK = ['review', 'decisions', 'spikes'];
const ARTEFACT_SUBDIRS = listKnownSubdirs()
  .filter((name) => !NOT_PROBED_AS_FALLBACK.includes(name));

// Reduced timeout for exploratory subdirectory probes (AC5) -- these are
// speculative guesses for a legacy bare-name input, not the common case, so
// a slow/hung GitHub API response shouldn't make a genuinely-missing
// artefact take minutes to 404. The direct attempts (both prefixes) still
// use the caller's normal timeout, since those cover every correctly-
// generated link and should get the full grace period.
const FALLBACK_PROBE_TIMEOUT_MS = 3000;

/**
 * Attempt a single artefact fetch at one exact repo path, translating a 404
 * into null (caller decides how to proceed) rather than throwing, so the
 * resolution loop in fetchArtefact can try the next candidate on a miss
 * without special-casing ArtefactNotFoundError at every call site.
 * @returns {Promise<string|null>} decoded content, or null on 404
 * @throws {ArtefactFetchError} on any non-404 error, network failure, or timeout
 */
async function _tryFetchAtPath(repoPath, targetRepo, token, featureSlug, artefactType, timeoutMs) {
  const url = `${GITHUB_API_BASE}/repos/${targetRepo}/contents/${repoPath}`;
  try {
    const data = await fetchGithubContentsResponse(url, token, [featureSlug, artefactType], 'Network error fetching artefact', timeoutMs);
    return Buffer.from(data.content.replace(/\n/g, ''), 'base64').toString('utf8');
  } catch (err) {
    if (err.name === 'ArtefactNotFoundError') return null;
    throw err;
  }
}

/**
 * cat-s5: for a bare (no-slash) artefactType, consult the canonical trace's
 * real, dynamically-derived artefact list for an exact filename match,
 * before falling back to the static ARTEFACT_SUBDIRS probe. Additive only --
 * returns null (never throws) on any condition that should fall through to
 * the existing behaviour unchanged: no repoRoot, trace not 'found', zero
 * matches, or more than one match (an ambiguous bare name across
 * subdirectories -- rare, and not worth resolving cleverly here since the
 * old probe loop remains a safe, correct fallback for this one case).
 * @returns {{repoPath: string}|null}
 */
function _resolveViaTraceForBareName(repoRoot, featureSlug, artefactType) {
  if (!repoRoot || artefactType.indexOf('/') !== -1) return null;
  const trace = buildArtefactTrace(repoRoot, featureSlug);
  if (trace.status !== 'found') return null;
  const matches = trace.artefacts.filter((a) => a.filename.replace(/\.md$/, '') === artefactType);
  if (matches.length !== 1) return null;
  const path = require('path');
  const isArchived = trace.resolvedDir === path.join(repoRoot, 'artefacts', 'archived', featureSlug);
  const prefix = isArchived ? 'artefacts/archived' : 'artefacts';
  return { repoPath: `${prefix}/${featureSlug}/${matches[0].path}`, trace };
}

/**
 * Fetch a pipeline artefact from GitHub Contents API.
 *
 * adlr-s1: artefactType may now be a bare type name (e.g. 'discovery', for
 * the 4 root-level artefact types, or a legacy link generated before this
 * fix) or a path relative to the feature directory including its own
 * subdirectory (e.g. 'dor/psh-s1-dor', what every correctly-generated link
 * now carries). Resolution order: (0, cat-s5) when repoRoot is supplied and
 * artefactType has no '/', consult the canonical trace (buildArtefactTrace)
 * for an exact filename match and, if exactly one is found, fetch it
 * directly in a single confident attempt -- this must run before step (1)
 * below, not after, so a bare legacy name that the trace can resolve is
 * fetched in one request rather than paying for two guaranteed-404 direct
 * attempts first; it has no effect on a slash-containing artefactType or
 * when repoRoot is omitted, both of which fall straight through unchanged.
 * (1) the decoded path directly under artefacts/<slug>/, (2) the same path
 * under artefacts/archived/<slug>/ -- closing the gap where an archived
 * feature's artefacts, including its 4 root-level types, previously always
 * 404'd -- and only if artefactType has no '/' (so a correctly-generated
 * nested link never pays this cost), (3) a bounded probe of every known
 * subdirectory under both prefixes, with a shorter per-attempt timeout, so
 * an old bookmarked or externally-shared bare-name link still resolves
 * instead of 404ing forever.
 *
 * @param {string} featureSlug  - e.g. '2026-01-01-example-feature'
 * @param {string} artefactType - e.g. 'discovery' or 'dor/psh-s1-dor'
 * @param {string} token        - OAuth access token
 * @param {{owner: string, repo: string}} [repoOverride] - mtrr-s1: when
 *   supplied, fetches from this owner/repo instead of the single, deployment-
 *   wide GITHUB_REPO env var. Used by export-data-source.js's
 *   realExportDataSource, which resolves the correct per-tenant repo via
 *   ownerRepoForFeature before calling this function -- without this,
 *   realExportDataSource would correctly resolve pipeline-state.json per
 *   product/tenant (via realFetchPipelineState) but still fetch the DoR
 *   artefact content itself from the single hardcoded env-var repo, silently
 *   reintroducing the exact cross-tenant defect mtrr-s1 exists to close.
 *   Optional and additive: every other caller (e.g. handleArtefactRoute, the
 *   in-app viewer) is unaffected and keeps using the env-var default.
 * @param {number} [timeoutMs] - wugs-s14: optional override of the shared
 *   helper's default request timeout; undefined falls through to
 *   fetchGithubContentsResponse's own 10000ms default. Applies to the two
 *   direct attempts only -- the subdirectory-probing fallback (if reached)
 *   always uses the shorter FALLBACK_PROBE_TIMEOUT_MS regardless.
 * @param {string} [repoRoot] - cat-s5: when supplied, enables trace-based
 *   resolution of a bare (no-slash) artefactType via buildArtefactTrace,
 *   before falling back to the static ARTEFACT_SUBDIRS probe (see Task 2).
 *   Optional and additive -- omitted entirely by journey.js and
 *   export-data-source.js's own call sites, which therefore see zero
 *   behavioural change. Has no effect on a slash-containing artefactType,
 *   which always resolves via the existing direct-path attempt unchanged.
 * @returns {Promise<string>} decoded markdown content
 * @throws {ArtefactNotFoundError} when every candidate path 404s
 * @throws {ArtefactFetchError}    on non-404 error, network failure, or timeout
 */
async function fetchArtefact(featureSlug, artefactType, token, repoOverride, timeoutMs, repoRoot) {
  const targetRepo = repoOverride ? `${repoOverride.owner}/${repoOverride.repo}` : GITHUB_REPO;
  const prefixes = ['artefacts', 'artefacts/archived'];

  // cat-s5 AC2: trace-based resolution for a bare (no-slash) name, tried
  // before the existing direct-path attempt and the old static-subdirectory
  // probe -- see this plan's "Critical findings" #2. `_resolveViaTraceForBareName`
  // returns null immediately (no side effects) whenever artefactType contains
  // a '/', so a correctly-generated (slash-containing) link -- AC1's own case
  // -- always falls straight through to the existing direct-path loop below,
  // completely unaffected. It also returns null immediately when repoRoot is
  // omitted, so journey.js/export-data-source.js and every adlr-s1 regression
  // fixture (none of which pass repoRoot) see zero behavioural change either.
  const traceMatch = _resolveViaTraceForBareName(repoRoot, featureSlug, artefactType);
  if (traceMatch) {
    const result = await _tryFetchAtPath(traceMatch.repoPath, targetRepo, token, featureSlug, artefactType, timeoutMs);
    if (result !== null) return result;
  }

  for (const prefix of prefixes) {
    const result = await _tryFetchAtPath(`${prefix}/${featureSlug}/${artefactType}.md`, targetRepo, token, featureSlug, artefactType, timeoutMs);
    if (result !== null) return result;
  }

  if (artefactType.indexOf('/') === -1) {
    // anf-s1: all probes start together (at most 22, so 24 requests in all) and are read back in the original priority order,
    // so the answer is the same as the sequential loop gave, in one round trip instead of up to 22 (about 6 s for an unknown name).
    const probes = [];
    for (const prefix of prefixes) {
      for (const dir of ARTEFACT_SUBDIRS) {
        probes.push(_tryFetchAtPath(`${prefix}/${featureSlug}/${dir}/${artefactType}.md`, targetRepo, token, featureSlug, artefactType, FALLBACK_PROBE_TIMEOUT_MS));
      }
    }
    const settled = await Promise.allSettled(probes);
    for (const s of settled) {
      if (s.status === 'rejected') throw s.reason;  // an earlier failure than any hit still raises, as the sequential loop did
      if (s.value !== null) return s.value;
    }
  }

  // cat-s5 AC3/AC4: nothing resolved above -- before giving up, distinguish
  // an orphaned-registration 404 (the requested name matches a story that
  // cat-s3's own classifyDivergence marked 'orphaned-registration': registered
  // in pipeline-state.json but with zero matching files on disk) from a
  // genuinely never-registered path. Uses the exact same filename-attribution
  // convention artefact-trace.js's own buildArtefactTrace already uses
  // internally (`artefactType.indexOf(story.slug + '-') === 0 || artefactType
  // === story.slug`), so this reuses an established convention rather than
  // inventing new matching logic. AC4: ArtefactNotFoundError's constructor
  // signature stays completely unchanged -- orphanedRegistration is set as a
  // plain property AFTER construction, never passed as a constructor arg.
  const finalErr = new ArtefactNotFoundError(featureSlug, artefactType);
  if (repoRoot) {
    const trace = buildArtefactTrace(repoRoot, featureSlug);
    if (trace.status === 'found') {
      const orphanedStory = trace.stories.find((s) =>
        s.divergence === 'orphaned-registration' &&
        (artefactType.indexOf(s.slug + '-') === 0 || artefactType === s.slug)
      );
      if (orphanedStory) finalErr.orphanedRegistration = true;
    }
  }
  throw finalErr;
}

/**
 * Fetch an arbitrary file or folder from a repo via GitHub Contents API.
 * Unlike fetchArtefact(), this accepts any path, not just the fixed
 * artefacts/<slug>/<type>.md convention, and branches on response shape:
 * a single file returns a decoded string; a directory returns an array
 * of entries (wugs-s1 AC1/AC2).
 * @param {string} owner
 * @param {string} repo
 * @param {string} path
 * @param {string} token
 * @param {number} [timeoutMs] - wugs-s14: optional override of the shared
 *   helper's default request timeout; undefined falls through to
 *   fetchGithubContentsResponse's own 10000ms default.
 * @returns {Promise<string|Array>} decoded file content, or a directory entry array
 * @throws {ArtefactNotFoundError} on 404
 * @throws {ArtefactFetchError}    on other errors, including a timeout
 */
async function realFetchRepoPath(owner, repo, path, token, timeoutMs) {
  const url = `${GITHUB_API_BASE}/repos/${owner}/${repo}/contents/${path}`;

  const data = await fetchGithubContentsResponse(url, token, [`${owner}/${repo}`, path], 'Network error fetching repo path', timeoutMs);

  if (Array.isArray(data)) {
    return data.map(entry => ({ name: entry.name, path: entry.path, type: entry.type, size: entry.size }));
  }

  return Buffer.from(data.content.replace(/\n/g, ''), 'base64').toString('utf8');
}

// ── wugs-s1: arbitrary repo-path fetch adapter (D37 injectable) ────────────
//
// Generalises fetchArtefact()'s fixed artefacts/<slug>/<type>.md path to any
// file or folder path, so the guardrails/standards feature can read
// .github/architecture-guardrails.md and standards/ from a connected repo.
// Mirrors pipeline-state-fetch-adapter.js's exact pattern (throw-on-unwired
// stub default, set/get pair, a separate "real" implementation wired in
// server.js as its own D37 task).

let _fetchRepoPath = function() {
  throw new Error('Adapter not wired: fetchRepoPath. Call setFetchRepoPath() with a real implementation before use.');
};

/**
 * Fetch an arbitrary file or folder from a repo (used in tests and production).
 * @param {string} owner
 * @param {string} repo
 * @param {string} path
 * @param {string} token
 * @returns {Promise<string|Array<{name: string, path: string, type: string}>>} decoded file content, or a directory entry array
 */
function fetchRepoPath(owner, repo, path, token) {
  return getFetchRepoPath()(owner, repo, path, token);
}

/**
 * Replace the repo-path fetch adapter (used in tests and production startup).
 * @param {(owner: string, repo: string, path: string, token: string) => Promise<string|Array>} impl
 */
function setFetchRepoPath(impl) {
  _fetchRepoPath = impl;
}

/**
 * Retrieve the currently wired adapter function. Callers invoke
 * getFetchRepoPath()(owner, repo, path, token) rather than holding a
 * captured reference, so rewiring always takes effect for the next call.
 * @returns {Function}
 */
function getFetchRepoPath() {
  return _fetchRepoPath;
}

module.exports = {
  fetchArtefact, ArtefactNotFoundError, ArtefactFetchError,
  fetchRepoPath, setFetchRepoPath, getFetchRepoPath, realFetchRepoPath,
  fetchGithubContentsResponse, ARTEFACT_SUBDIRS
};
