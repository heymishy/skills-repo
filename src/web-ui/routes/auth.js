'use strict';

// auth.js — OAuth route handlers (ADR-009: separate from read/write routes)
// Auth handler is standalone — no inline GitHub API calls.
// CSRF state parameter is mandatory on every callback (ADR-012).
// lab-s1.3: uses provider registry (providerExchangeCode / providerGetUserIdentity) so
// future providers (Google, etc.) can be swapped in via setProviderAdapter() in server.js.

const crypto = require('crypto');

// Use module reference (not destructuring) so tests can monkeypatch individual exports.
const _oauthAdapter = require('../auth/oauth-adapter');
const { persistSession, rotateSessionId, getSession } = require('../middleware/session');
// lab-s2.3: user-flags module (injectable adapter — D37). Used only in handleAuthCallback.
const _userFlags = require('../modules/user-flags');
// arl-s1: user-roles module (injectable adapter — D37). Loads role after tenantId is set.
const _userRoles = require('../modules/user-roles');
const _credits = require('../modules/credits'); // ftcg-s1
// story-1-organisation-entity: organisations module (D37 not needed here --
// resolveOrganisationForTenant takes `pool` as an explicit argument, see
// modules/organisations.js header comment and DoR H-ADAPTER).
const _organisations = require('../modules/organisations');
// tab-s1: identity-links (resolveOrCreatePersonForIdentity) and the bootstrap
// module itself -- see the setTenantAdminBootstrapPool block below.
var identityLinks = require('../modules/identity-links');
var _tenantAdminBootstrap = require('../modules/tenant-admin-bootstrap');

// Wire the real GitHub provider adapter on module load.
// This ensures handleAuthCallback works when auth.js is required without server.js
// (e.g. unit tests that require('./routes/auth') directly).
// server.js also calls setProviderAdapter() explicitly on startup for clarity (AC6).
_oauthAdapter.setProviderAdapter(_oauthAdapter.gitHubProviderAdapter);

// Audit logger — replaced via setLogger() in tests and in production bootstrap
let _logger = {
  info: (/* event, data */) => {},
  warn: (/* event, data */) => {}
};

/**
 * Replace the audit logger (used in tests and production startup).
 * @param {{ info: Function, warn: Function }} logger
 */
function setLogger(logger) {
  _logger = logger;
}

/**
 * ftcg-s1: grant a one-time free-tier credit balance to a brand-new tenant.
 * Safe to call unconditionally on every login/signup (see credits.js's
 * grantFreeTierIfNew — atomic, ON CONFLICT DO NOTHING) regardless of whether
 * this specific auth path has its own first-login detection. Never blocks or
 * fails the caller's own signup flow — a grant failure is logged and
 * swallowed (AC8), matching this codebase's existing fire-and-forget
 * pattern for non-critical post-signup side effects.
 * @param {string} tenantId
 */
async function _grantFreeTierCredits(tenantId) {
  try {
    const amount = parseInt(process.env.CREDITS_FREE_TIER_GRANT || '10', 10);
    const granted = await _credits.grantFreeTierIfNew(tenantId, amount);
    if (granted) {
      _logger.info('free_tier_credits_granted', { tenantId, amount });
    }
  } catch (err) {
    _logger.warn('free_tier_credits_grant_failed', { tenantId, reason: err.message });
  }
}

// story-1-organisation-entity: pool handed in by server.js at startup (AC2/AC3).
// No D37 stub-throw here -- a missing pool (e.g. no DATABASE_URL configured)
// must never break login, it should simply skip organisation resolution
// (mirrors _grantFreeTierCredits's own "never blocks the caller's flow" rule).
let _organisationsPool = null;

/**
 * Replace the pool used for organisation resolution (called once by server.js at startup).
 * @param {object} pool - pg-Pool-shaped object exposing query(sql, params)
 */
function setOrganisationsPool(pool) {
  _organisationsPool = pool;
}

/**
 * story-1-organisation-entity (AC2/AC3): resolve or create the `organisations`
 * row for this tenantId at OAuth callback -- purely additive (AC4), never
 * blocks or fails the caller's own login/signup flow. Mirrors
 * _grantFreeTierCredits's fire-and-forget, try/catch-wrapped shape and
 * placement immediately after req.session.tenantId is set.
 * @param {string} tenantId
 */
async function _resolveOrganisation(tenantId) {
  if (!_organisationsPool) return; // not wired (e.g. no DATABASE_URL) -- safe no-op
  try {
    await _organisations.resolveOrganisationForTenant(_organisationsPool, tenantId);
  } catch (err) {
    _logger.warn('organisation_resolution_failed', { tenantId, reason: err.message });
  }
}

// tab-s1: pool handed in by server.js at startup, mirroring setOrganisationsPool.
// A missing pool must never break login -- skip bootstrap, fall through to
// the existing role-resolution path unchanged.
let _tenantAdminBootstrapPool = null;

/**
 * Replace the pool used for tenant-admin bootstrap resolution (called once by
 * server.js at startup).
 * @param {object} pool - pg-Pool-shaped object exposing connect()/query(sql, params)
 */
function setTenantAdminBootstrapPool(pool) {
  _tenantAdminBootstrapPool = pool;
}

/**
 * tab-s1: resolve-or-create this identity's personId, then attempt the
 * admin bootstrap. Never throws -- a failure here must never block login
 * (mirrors _resolveOrganisation's own fail-open, try/catch-wrapped shape).
 * @param {string} tenantId
 * @param {string} identityKey
 * @param {string} provider
 * @returns {Promise<boolean>} true if this login was just granted admin
 */
async function _bootstrapTenantAdmin(tenantId, identityKey, provider) {
  if (!_tenantAdminBootstrapPool) return false; // not wired -- safe no-op
  try {
    const personId = await identityLinks.resolveOrCreatePersonForIdentity(_tenantAdminBootstrapPool, identityKey, provider, _logger);
    const result = await _tenantAdminBootstrap.bootstrapTenantAdminIfNeeded(_tenantAdminBootstrapPool, tenantId, personId, _logger);
    return !!result.granted;
  } catch (err) {
    _logger.warn('tenant_admin_bootstrap_failed', { tenantId, reason: err.message });
    try { require('../modules/error-capture').captureServerError(new Error('tenant_admin_bootstrap_failed'), { code: 'tenant_admin_bootstrap_failed', url: '/auth/bootstrap', identity: tenantId }); } catch (_captureErr) { /* capture must never change login */ }
    return false;
  }
}

// Injectable org-fetch adapter (D37: stub throws; production wiring in server.js via setFetchOrgs)
let _fetchOrgs = function() {
  throw new Error('Adapter not wired: fetchOrgs. Call setFetchOrgs() with a real implementation before use.');
};

/**
 * Replace the org-fetch adapter (used in tests and production startup).
 * @param {Function} fn - async (accessToken: string, page: number) => Array<{login}> | {orgs: Array<{login}>, nextPage: number|null}
 */
function setFetchOrgs(fn) {
  _fetchOrgs = fn;
}

/**
 * Return the currently-wired org-fetch adapter function itself (tir-s5).
 * Exposes the SAME single, already-wired `setFetchOrgs` adapter to a second
 * route module (bulk-add) -- this is not a second D37 adapter/stub-throw
 * pair, it is a read accessor for the one that already exists here.
 * @returns {Function}
 */
function getFetchOrgs() {
  return _fetchOrgs;
}

// tir-s8: injectable org-MEMBERS-fetch adapter (D37: stub throws; production wiring in
// server.js via setFetchOrgMembers). Distinct from setFetchOrgs/_fetchOrgs above --
// that adapter lists the ORGS a token belongs to (GET /user/orgs), used only for tenant
// resolution against TENANT_ORG_ALLOWLIST. This adapter lists the MEMBERS of one
// specific org (GET /orgs/{org}/members), given an org name -- this is bulk-add's actual
// data source. tir-s5's bulkAddFromGithubOrg incorrectly reused setFetchOrgs/_fetchOrgs
// for this purpose (each returned .login was an ORG's name, not a person's username,
// making bulk-add a functional no-op) -- this adapter fixes that by fetching the right
// data. The two adapters must never be conflated.
let _fetchOrgMembers = function() {
  throw new Error('Adapter not wired: getOrgMembers. Call setFetchOrgMembers() with a real implementation before use.');
};

/**
 * Replace the org-members-fetch adapter (used in tests and production startup).
 * @param {Function} fn - async (orgName: string, accessToken: string, page: number) =>
 *   Array<{login}> | {members: Array<{login}>, nextPage: number|null}
 */
function setFetchOrgMembers(fn) {
  _fetchOrgMembers = fn;
}

/**
 * Fetch one page of members for a specific GitHub org (tir-s8). Unlike getFetchOrgs
 * (an accessor that returns the adapter function), this IS the callable wrapper itself --
 * it always delegates to whichever adapter is currently wired via setFetchOrgMembers, so
 * callers can hold a single reference to this function without re-fetching it per call.
 * ADR-025: orgName must always be the caller's own req.session.tenantId -- callers must
 * never pass through a request-supplied org name.
 * @param {string} orgName
 * @param {string} accessToken
 * @param {number} page
 * @returns {Promise<Array<{login: string}>|{members: Array<{login: string}>, nextPage: number|null}>}
 */
async function getOrgMembers(orgName, accessToken, page) {
  return _fetchOrgMembers(orgName, accessToken, page);
}

/**
 * Resolve the tenantId by matching the user's GitHub org memberships against TENANT_ORG_ALLOWLIST.
 * Returns the first allowlist match (allowlist order wins over API response order — AC5).
 * Fetches all pages before matching (AC3).
 * Returns undefined immediately if allowlist is empty/absent (AC6 backward-compatible).
 * @param {string} accessToken
 * @param {string} allowlist - raw TENANT_ORG_ALLOWLIST value (may be empty string)
 * @returns {Promise<string|undefined>}
 */
async function resolveTenant(accessToken, allowlist) {
  const allowedOrgs = allowlist.split(',').map(function(s) { return s.trim(); }).filter(Boolean);
  if (!allowedOrgs.length) return undefined;

  const startTime = Date.now();
  let allOrgs = [];
  let page = 1;

  while (true) {
    const result = await _fetchOrgs(accessToken, page);
    const orgs    = Array.isArray(result) ? result      : result.orgs;
    const nextPage = Array.isArray(result) ? null        : result.nextPage;
    allOrgs = allOrgs.concat(orgs || []);
    if (!nextPage) break;
    page = nextPage;
  }

  const elapsed = Date.now() - startTime;
  if (elapsed > 3000) {
    _logger.warn('org_fetch_slow', { elapsed });
  }

  // Match by allowlist order, not by orgs response order (AC5)
  const orgLoginSet = new Set(allOrgs.map(function(o) { return o.login; }));
  return allowedOrgs.find(function(org) { return orgLoginSet.has(org); });
}

/**
 * GET /auth/github — redirect to GitHub OAuth authorisation page.
 * Stores a random CSRF state parameter in the session.
 */
async function handleAuthGithub(req, res) {
  const state = _oauthAdapter.generateState();
  req.session.oauthState = state;
  // Persist OAuth state to Redis immediately so it survives across the external redirect
  persistSession(req.sessionId);
  const redirectUrl = _oauthAdapter.buildOAuthRedirectURL(state);
  res.writeHead(302, { Location: redirectUrl });
  res.end();
}

// nis-s1: staging-safe named-identity stub. Lets bri-s3.3 (multi-user,
// shared-tenant RBAC) and bri-s3.6 (first-login vs returning-login) drive
// the real /auth/github/callback route against real wuce-staging, the same
// way they already do locally under NODE_ENV=test -- see decisions.md for
// the full threat-model writeup. Gated by the same E2E_STAGING_AUTH_STUB_SECRET
// as a1/dss-s1/serlb-s1, with its own distinct header (never set on
// production). Swaps ONLY the OAuth-provider-exchange step below; every
// downstream line (credit grant, role lookup, first-login, session
// rotation, redirect) is the exact same, unmodified code a real login runs.
const NAMED_IDENTITY_STUB_HEADER = 'x-e2e-named-identity-stub';

/** True only when the staging-only gate secret is configured on this server. */
function _namedIdentityStubEnabled() {
  return !!process.env.E2E_STAGING_AUTH_STUB_SECRET;
}

/** Constant-time comparison of the request-supplied header value against the configured secret. */
function _namedIdentityStubHeaderMatches(req) {
  const expected = process.env.E2E_STAGING_AUTH_STUB_SECRET || '';
  const candidate = (req.headers && req.headers[NAMED_IDENTITY_STUB_HEADER]) || '';
  const candidateBuf = Buffer.from(String(candidate));
  const expectedBuf  = Buffer.from(expected);
  if (candidateBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(candidateBuf, expectedBuf);
}

/**
 * Deterministic synthetic GitHub-style numeric id from a login string --
 * identical formula to server.js's own NODE_ENV=test provider stub
 * (bri-s3.6), reused here rather than re-invented, so both paths produce
 * self-consistent ids for the same login.
 * @param {string} login
 * @returns {number}
 */
function _deterministicIdFromLogin(login) {
  let id = 0;
  const str = String(login);
  for (let i = 0; i < str.length; i++) { id = (id * 31 + str.charCodeAt(i)) % 900000; }
  return 900000000 + id;
}

/**
 * GET /auth/github/callback — receive OAuth code + state from GitHub.
 * Validates CSRF state, exchanges code for token via provider registry, stores token in session.
 * Returns 403 on state mismatch (no token stored, mismatch logged).
 * lab-s1.3: uses providerExchangeCode / providerGetUserIdentity (registry dispatch) so
 * additional providers can be supported by swapping the adapter.
 */
async function handleAuthCallback(req, res) {
  const query         = req.query || {};
  const code          = query.code;
  const callbackState = query.state;
  const sessionState  = req.session && req.session.oauthState;

  if (!_oauthAdapter.validateOAuthState(sessionState, callbackState)) {
    _logger.warn('oauth_state_mismatch', { sessionId: req.sessionId });
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Forbidden');
    return;
  }

  // nis-s1: named-identity staging stub -- only ever activates when the
  // secret is configured (never on production), the header matches, AND the
  // code itself is unmistakably synthetic (e2e- prefix). Any one of those
  // failing falls through to the real provider-adapter path unchanged.
  const _namedStubActive = _namedIdentityStubEnabled() &&
    _namedIdentityStubHeaderMatches(req) &&
    typeof code === 'string' && /^e2e-/i.test(code);

  if (_namedStubActive && query.stubTenant != null && !/^e2e-/i.test(String(query.stubTenant))) {
    // AC4: a stubTenant that isn't unmistakably synthetic is rejected outright
    // -- this is the guard that prevents a leaked secret from being used to
    // point a session at a real customer's real tenant.
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'stubTenant must start with "e2e-"' }));
    return;
  }

  try {
    let token, user;
    if (_namedStubActive) {
      token = 'e2e-named-stub-token-' + code;
      user  = { id: _deterministicIdFromLogin(code), login: code };
      _oauthAdapter.storeTokenInSession(req, token);
    } else {
      // lab-s1.3: call through provider registry (not the direct standalone functions) so
      // the adapter can be swapped in tests and for future non-GitHub providers.
      token = await _oauthAdapter.providerExchangeCode(code);
      _oauthAdapter.storeTokenInSession(req, token);
      user = await _oauthAdapter.providerGetUserIdentity(token);
    }
    req.session.userId = user.id;
    req.session.login  = user.login;
    // c1: bookkeeping only (not new auth logic) -- records which provider this
    // session originally signed in via, so the Settings/Profile tab can show
    // it as "Linked" even though the original signup never appears in
    // identity-links.js's person_identities table (see getLinkedProviders).
    req.session.authProvider = 'github';

    if (_namedStubActive) {
      // nis-s1 (AC3/AC5): stubTenant, when supplied, IS the tenant directly --
      // no TENANT_ORG_ALLOWLIST org-membership lookup runs for this path, since
      // its whole purpose is letting 2+ synthetic identities share a tenant
      // without staging needing org-allowlist mode configured at all.
      req.session.tenantId = (query.stubTenant != null) ? String(query.stubTenant) : user.login;
    } else {
      // Tenant resolution (AC2–AC6) — only when TENANT_ORG_ALLOWLIST is configured
      const _allowlist = process.env.TENANT_ORG_ALLOWLIST || '';
      if (_allowlist.trim()) {
        const tenantId = await resolveTenant(token, _allowlist);
        if (!tenantId) {
          // Zero-match rejection (AC4): message must NOT expose TENANT_ORG_ALLOWLIST contents (NFR-sec-allowlist-disclosure)
          _logger.warn('tenant_mismatch', { userId: user.id, timestamp: new Date().toISOString() });
          res.writeHead(403, { 'Content-Type': 'text/plain' });
          res.end('You are not a member of an authorised organisation.');
          return;
        }
        req.session.tenantId = tenantId;
      } else {
        // No TENANT_ORG_ALLOWLIST: each GitHub user is their own isolated tenant.
        // Org-based tenantId (when TENANT_ORG_ALLOWLIST is set) is unaffected by this branch.
        req.session.tenantId = user.login;
      }
    }

    // ftcg-s1: no-op for a returning tenant (ON CONFLICT DO NOTHING) — safe to
    // call on every login, not gated on isFirstLogin below.
    await _grantFreeTierCredits(req.session.tenantId);

    // story-1-organisation-entity (AC3): resolve or create the standalone
    // organisations row for this tenantId -- additive only (AC4), never
    // blocks this login/signup flow (see _resolveOrganisation).
    await _resolveOrganisation(req.session.tenantId);

    // tir-s1: load role via the person/team-scoped lookup (replaces the arl-s1
    // legacy tenant-wide lookup, retired by tab-s3 — AC3). Falls back to
    // 'user' on error (adapter not wired in test mode).
    //
    // tir-s9 (fix-forward): pass user.login explicitly as the second
    // (identityKey) argument. Without it, req.session.tenantId was reused as
    // identityKey — harmless for a solo tenant (tenantId already equals
    // user.login there) but wrong for a TENANT_ORG_ALLOWLIST-matched shared
    // tenant, where tenantId is the SAME org name for every teammate: every
    // teammate's login then resolved an arbitrary OTHER teammate's role.
    // user.login is each person's own, distinct GitHub login regardless of
    // which tenant they share.
    // tab-s1: bootstrap admin for a genuinely new tenant BEFORE falling back
    // to the existing role-resolution path -- if granted, that IS the role;
    // otherwise resolve exactly as before this story.
    const _grantedAdmin = await _bootstrapTenantAdmin(req.session.tenantId, user.login, 'github');
    if (_grantedAdmin) {
      req.session.role = 'admin';
    } else {
      try {
        req.session.role = await _userRoles.getRoleForTenant(req.session.tenantId, user.login, 'github');
      } catch (_) {
        req.session.role = 'user';
      }
    }

    // Audit log: user ID and timestamp only — never the token value
    _logger.info('login', {
      userId:    user.id,
      timestamp: new Date().toISOString()
    });

    // lab-s2.3: first-login detection — check before session rotation so userId is available.
    // getFirstLoginFlag returns true if this is the user's first login.
    // D37: _userFlags adapter must be wired before this runs (done in server.js).
    // arl-s4: admins bypass the /welcome plan-selection gate entirely — they must never
    // be routed to billing regardless of first-login state.
    //
    // tab-s1 (fix-forward): arl-s4's bypass was written when 'admin' only ever
    // meant a pre-existing operator (legacy admin-login-list env var, retired
    // by tab-s3) logging back in -- someone who should never see the
    // customer-facing plan-selection
    // page. tab-s1 introduces a SECOND way to become admin: the automatic
    // grant to a brand-new tenant's very first sign-up, which is by
    // definition a first-time user who SHOULD see /welcome. Without the
    // `|| _grantedAdmin` clause, every tab-s1-bootstrapped admin skipped
    // /welcome and landed on /dashboard instead, since `_grantedAdmin` being
    // true also sets role='admin' just above, which alone satisfied arl-s4's
    // original bypass condition (found via bri-s3.6 AC1's own regression at
    // /verify-completion). `_grantedAdmin` is only true on the exact call
    // that just performed the grant -- a later, returning login by that same
    // admin has `_grantedAdmin=false` (bootstrapTenantAdminIfNeeded's own
    // no-op path), so arl-s4's original bypass still applies correctly then.
    let isFirstLogin = false;
    if (req.session.role !== 'admin' || _grantedAdmin) {
      try {
        isFirstLogin = await _userFlags.getFirstLoginFlag(user.id);
      } catch (_) {
        // Adapter not wired or lookup failed — treat as returning user (safe fallback).
      }
    }

    // sec-perf AC5 / lab-s1.3 AC2: rotate session ID after every successful provider login
    // to prevent session fixation attacks. Must happen after all session fields are set.
    const _rt = req.session.returnTo;
    const returnTo = (_rt && _rt.startsWith('/') && !_rt.startsWith('//')) ? _rt : '/dashboard';
    const { newId } = rotateSessionId(req.sessionId, res, req.session);
    req.sessionId = newId;
    req.session   = getSession(newId);
    req.session.returnTo = undefined;

    if (isFirstLogin) {
      // AC1: mark session as first-login and redirect to /welcome for plan selection.
      req.session.firstLogin = true;
      // Clear the DB flag fire-and-forget so subsequent logins go to /dashboard (AC2).
      _userFlags.clearFirstLoginFlag(user.id).catch(function() {});
      persistSession(req.sessionId);
      res.writeHead(302, { Location: '/welcome' });
      res.end();
    } else {
      persistSession(req.sessionId);
      res.writeHead(302, { Location: returnTo });
      res.end();
    }
  } catch (err) {
    _logger.warn('login_failure', { reason: err.message });
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Authentication failed');
  }
}

/**
 * GET /auth/google — redirect to Google OAuth authorisation page.
 * Stores a random CSRF state parameter in the session.
 * lab-s2.1: mirrors handleAuthGithub but uses Google OAuth URL builder.
 */
async function handleAuthGoogle(req, res) {
  const state = _oauthAdapter.generateState();
  req.session.oauthState = state;
  persistSession(req.sessionId);
  const redirectUrl = _oauthAdapter.getGoogleAuthUrl(state);
  res.writeHead(302, { Location: redirectUrl });
  res.end();
}

/**
 * GET /auth/google/callback — receive OAuth code + state from Google.
 * Validates CSRF state, exchanges code + fetches userinfo via injectable adapter,
 * stores token in session, rotates session ID, and redirects to /dashboard.
 * Returns 403 on state mismatch (no token stored, mismatch logged).
 * lab-s2.1: canonical session fields — accessToken, userId (sub), tenantId (sub), login (email).
 */
async function handleAuthGoogleCallback(req, res) {
  const query         = req.query || {};
  const code          = query.code;
  const callbackState = query.state;
  const sessionState  = req.session && req.session.oauthState;

  if (!_oauthAdapter.validateOAuthState(sessionState, callbackState)) {
    _logger.warn('oauth_state_mismatch', { sessionId: req.sessionId });
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Forbidden');
    return;
  }

  try {
    const redirectUri = process.env.GOOGLE_CALLBACK_URL;
    const userInfo = await _oauthAdapter.fetchGoogleUserInfo(code, redirectUri);

    // Store Google access token under the canonical field name (CLAUDE.md)
    req.session.accessToken = userInfo.accessToken;
    req.session.userId      = userInfo.sub;
    req.session.tenantId    = userInfo.sub;
    req.session.login       = userInfo.email;
    // c1: bookkeeping only (not new auth logic) -- see the matching comment in
    // handleAuthCallback above.
    req.session.authProvider = 'google';
    req.session.emailVerified = userInfo.emailVerified === true; // pas-s1

    // ftcg-s1: this auth path has no isFirstLogin/first-login detection at
    // all, unlike the GitHub callback -- the atomic grant (no-op for a
    // returning tenant) is this path's ONLY mechanism for granting anything.
    await _grantFreeTierCredits(req.session.tenantId);

    // story-1-organisation-entity (AC3): resolve or create the standalone
    // organisations row for this tenantId -- additive only (AC4).
    await _resolveOrganisation(req.session.tenantId);

    // tir-s1: load role via the person/team-scoped lookup (AC3). Falls back to
    // 'user' on error.
    //
    // tir-s9 (fix-forward, AC4): pass userInfo.sub explicitly as the second
    // (identityKey) argument, for consistency with the GitHub callback above
    // and as a defensive/future-proofing measure. Google has no
    // TENANT_ORG_ALLOWLIST-equivalent shared-tenant mechanism today —
    // req.session.tenantId is unconditionally userInfo.sub (see above), so
    // identityKey and tenantId are already the same value here and this is a
    // documented non-bug finding, not a behaviour change (verified by a
    // regression test).
    const _grantedAdminGoogle = await _bootstrapTenantAdmin(req.session.tenantId, userInfo.sub, 'google');
    if (_grantedAdminGoogle) {
      req.session.role = 'admin';
    } else {
      try {
        req.session.role = await _userRoles.getRoleForTenant(req.session.tenantId, userInfo.sub, 'google');
      } catch (_) {
        req.session.role = 'user';
      }
    }

    _logger.info('login', {
      provider:  'google',
      userId:    userInfo.sub,
      timestamp: new Date().toISOString()
    });

    // Rotate session ID after every successful provider login (sec-perf / D37)
    const { newId } = rotateSessionId(req.sessionId, res, req.session);
    req.sessionId = newId;
    req.session   = getSession(newId);
    persistSession(req.sessionId);

    res.writeHead(302, { Location: '/dashboard' });
    res.end();
  } catch (err) {
    _logger.warn('login_failure', { provider: 'google', reason: err.message });
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Authentication failed');
  }
}

/**
 * GET /auth/logout — clear session and redirect to sign-in.
 */
async function handleLogout(req, res) {
  if (req.session) {
    const userId = req.session.userId;
    req.session.accessToken = undefined;
    req.session.userId      = undefined;
    _logger.info('logout', { userId, timestamp: new Date().toISOString() });
  }
  res.writeHead(302, { Location: '/' });
  res.end();
}

/**
 * Auth guard middleware — protects routes requiring an authenticated session.
 * Reads req.session.accessToken (canonical field — CLAUDE.md).
 * NEVER reads req.session.token — sessions using the legacy field are rejected (ARCH-003).
 *
 * next() may be sync or async across ~55 call sites in server.js. Previously
 * this called next() unawaited and uncaught, so any rejection inside an async
 * handler (e.g. a DB error) became a process-level unhandled rejection with no
 * HTTP response ever sent -- the browser hung forever with no error shown.
 * Both the sync-throw and async-reject paths now send a 500 instead, unless
 * the handler already sent its own response.
 *
 * @param {object} req
 * @param {object} res
 * @param {Function} next
 */
function authGuard(req, res, next) {
  const hasToken = req.session && req.session.accessToken;
  if (!hasToken) {
    res.writeHead(302, { Location: '/' });
    res.end();
    return;
  }
  function handleGuardedError(err) {
    // uid-s1: a malformed id in the url is a client mistake: answer 404, do not report it as a server error.
    var invalidId = require('../utils/invalid-id-error');
    if (invalidId.isInvalidIdError(err, req)) {
      console.log('[authGuard] malformed id in the request url, answered 404');
      invalidId.respondNotFound(res);
      return;
    }
    console.error('[authGuard] unhandled error in protected route handler:', err && err.stack ? err.stack : err);
    // ecg-s1: report the real error (this guard answers the 500 itself, so the router catch never sees it).
    try { require('../modules/error-capture').captureServerError(err, { url: req.url, req: req }); }
    catch (_captureErr) { /* capture must never change the 500 */ }
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Internal Server Error');
    }
  }
  try {
    const result = next();
    if (result && typeof result.then === 'function') {
      result.catch(handleGuardedError);
    }
  } catch (err) {
    handleGuardedError(err);
  }
}

module.exports = {
  handleAuthGithub,
  handleAuthCallback,
  handleAuthGoogle,
  handleAuthGoogleCallback,
  handleLogout,
  authGuard,
  setLogger,
  setFetchOrgs,
  getFetchOrgs,
  setFetchOrgMembers,
  getOrgMembers,
  resolveTenant,
  setOrganisationsPool,
  setTenantAdminBootstrapPool,
  NAMED_IDENTITY_STUB_HEADER,
  _namedIdentityStubEnabled,
  _namedIdentityStubHeaderMatches,
  _deterministicIdFromLogin
};
