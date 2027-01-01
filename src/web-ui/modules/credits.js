'use strict';

// credits.js — injectable credits balance module (D37 compliant).
// Default stub throws — call setCreditsAdapter() with a real pg Pool/Client before use.
//
// Usage:
//   const { getBalance, adjustBalance, setCreditsAdapter } = require('./modules/credits');
//   setCreditsAdapter(pgPool);
//   const balance = await getBalance(tenantId);
//   await adjustBalance(tenantId, -1);

let _db = null;

function setCreditsAdapter(impl) {
  _db = impl;
}

function requireAdapter() {
  if (!_db) {
    throw new Error('Adapter not wired: creditsDb. Call setCreditsAdapter() before use.');
  }
  return _db;
}

/**
 * Return the current credit balance for a tenant.
 * Returns 0 if the tenant has no row in the credits table.
 * @param {string} tenantId
 * @returns {Promise<number>}
 */
async function getBalance(tenantId) {
  const db = requireAdapter();
  const result = await db.query(
    'SELECT balance FROM credits WHERE tenant_id = $1',
    [tenantId]
  );
  if (result.rows.length === 0) return 0;
  return result.rows[0].balance;
}

/**
 * Atomically adjust the credit balance for a tenant by delta.
 * Use a negative delta to decrement (e.g. -1 per turn).
 * cuf-s1: Uses INSERT ... ON CONFLICT (tenant_id) DO UPDATE (atomic upsert) rather than a
 * plain UPDATE, so a tenant with no existing `credits` row gets one created with
 * balance = delta instead of the adjustment silently no-op'ing (zero rows affected).
 * ON CONFLICT DO UPDATE SET balance = credits.balance + EXCLUDED.balance still adds to
 * an existing balance rather than overwriting it — same race-free, single-round-trip
 * atomicity as the UPDATE it replaces. Params stay [delta, tenantId] (unchanged order)
 * so existing callers/mocks relying on that order are unaffected. See decisions.md
 * ("credits upsert fix") and story cuf-s1 for the production defect this fixes: the
 * real Stripe checkout.session.completed webhook (routes/billing.js) calls this exact
 * function with no prior row-existence check, so a brand-new paying customer's first
 * checkout previously provisioned zero credits.
 * @param {string} tenantId
 * @param {number} delta  — positive to add credits, negative to deduct
 * @returns {Promise<void>}
 */
async function adjustBalance(tenantId, delta) {
  const db = requireAdapter();
  await db.query(
    'INSERT INTO credits (tenant_id, balance) VALUES ($2, $1) ' +
    'ON CONFLICT (tenant_id) DO UPDATE SET balance = credits.balance + EXCLUDED.balance, updated_at = now()',
    [delta, tenantId]
  );
}

/**
 * crd-s1: take `cost` credits if, and only if, the balance covers them. One statement, so simultaneous requests
 * cannot all pass on the same credit.
 * @param {string} tenantId
 * @param {number} cost
 * @returns {Promise<boolean>} true if the credits were taken
 */
async function reserveCredits(tenantId, cost) {
  const db = requireAdapter();
  const result = await db.query(
    'UPDATE credits SET balance = balance - $2, updated_at = now() WHERE tenant_id = $1 AND balance >= $2 RETURNING balance',
    [tenantId, cost]
  );
  return result.rows.length > 0;
}

/** crd-s1: give back credits reserved for a turn that produced no response. */
async function refundCredits(tenantId, cost) {
  await adjustBalance(tenantId, cost);
}

/**
 * ftcg-s1: Grant a one-time free-tier credit balance to a tenant, IF (and only
 * if) they have no existing credits row yet. Atomic and race-free -- uses
 * ON CONFLICT DO NOTHING rather than a check-then-write, so this is safe to
 * call unconditionally on every login/signup for every auth method, without
 * needing to first determine "is this genuinely a first login" (GitHub has
 * its own isFirstLogin mechanism; Google and email/password do not). Two
 * concurrent calls for the same brand-new tenant still result in exactly one
 * grant (whichever wins the INSERT; the other's ON CONFLICT fires and is a
 * no-op), never a double-grant.
 *
 * Deliberately distinct from adjustBalance(): that function ADDS delta to an
 * existing balance on conflict (used for turn deductions and paid top-ups,
 * where "already has a row" must still apply the change). This function must
 * do the opposite -- do NOTHING on conflict -- since re-granting an existing
 * tenant (including one who has already spent their free credits down to
 * exactly 0) would silently give unlimited free credits on every login.
 *
 * @param {string} tenantId
 * @param {number} amount — the free-tier grant amount (e.g. CREDITS_FREE_TIER_GRANT)
 * @returns {Promise<boolean>} true if a grant was actually applied (tenant was new), false if the tenant already had a row
 */
async function grantFreeTierIfNew(tenantId, amount) {
  const db = requireAdapter();
  const result = await db.query(
    'INSERT INTO credits (tenant_id, balance) VALUES ($1, $2) ON CONFLICT (tenant_id) DO NOTHING RETURNING balance',
    [tenantId, amount]
  );
  return result.rows.length > 0;
}

/**
 * Return all tenant balances ordered by tenant_id (for admin UI).
 * @returns {Promise<Array<{tenant_id: string, balance: number}>>}
 */
async function getAllTenantBalances() {
  const db = requireAdapter();
  const result = await db.query(
    'SELECT tenant_id, balance FROM credits ORDER BY tenant_id'
  );
  return result.rows;
}

/**
 * flr-s1: one page of tenant balances, ordered by tenant_id, for the admin page.
 * limit and offset are passed as parameters, never built into the SQL text.
 * @param {number} limit
 * @param {number} offset
 * @returns {Promise<Array<{tenant_id: string, balance: number}>>}
 */
async function getTenantBalancesPage(limit, offset) {
  const db = requireAdapter();
  const result = await db.query(
    'SELECT tenant_id, balance FROM credits ORDER BY tenant_id LIMIT $1 OFFSET $2',
    [limit, offset]
  );
  return result.rows;
}

/**
 * flr-s1: how many tenants have a credits row, for the admin page's "Showing x to y of n" line.
 * Returns null when the database gives no count (the caller then falls back to the rows it has).
 * @returns {Promise<number|null>}
 */
async function countTenantBalances() {
  const db = requireAdapter();
  const result = await db.query('SELECT COUNT(*)::int AS n FROM credits');
  const n = result && result.rows && result.rows[0] ? Number(result.rows[0].n) : NaN;
  return Number.isFinite(n) ? n : null;
}

// flr-s2: ONE canonical builder for a page of tenant balances (ADR-028). /admin/credits and the Settings Credits tab
// both read the page size, the page parsing and the paging window from here.
const TENANT_PAGE_SIZE = 50;

/** A positive whole number from a query-string value, or 1. Anything else (text, 0, negative, decimal) is page 1. */
function parseTenantPage(raw) {
  const s = Array.isArray(raw) ? raw[0] : raw;
  return typeof s === 'string' && /^[1-9][0-9]{0,8}$/.test(s) ? Number(s) : 1;
}

/**
 * One page of tenant balances plus the window around it. A page past the end becomes the last page. When the database
 * gives no count, the rows already read stand in for the total and the requested page is trusted.
 * @param {*} rawPage the raw query-string value
 * @returns {Promise<{rows: Array<{tenant_id: string, balance: number}>, page: number, pageSize: number, total: number, lastPage: number}>}
 */
async function getTenantBalancesView(rawPage) {
  const requested = parseTenantPage(rawPage);
  const counted = await countTenantBalances();
  const lastPage = counted === null ? requested : Math.max(1, Math.ceil(counted / TENANT_PAGE_SIZE));
  const page = Math.min(requested, lastPage);
  const rows = await getTenantBalancesPage(TENANT_PAGE_SIZE, (page - 1) * TENANT_PAGE_SIZE);
  return { rows: rows, page: page, pageSize: TENANT_PAGE_SIZE, total: counted === null ? rows.length : counted, lastPage: lastPage };
}

/**
 * Return all known tenant/account identifiers (allowlist for admin adjustments).
 * catc-s1: Previously queried `credits` alone -- circular with the exact bug
 * cuf-s1 fixed, since it excluded every tenant who does not yet have a
 * `credits` row by definition (the population a first-time top-up most needs
 * to reach). Now returns the de-duplicated union of `users.email` (every
 * email/password tenant -- tenantId === email for that login type, see
 * auth-email.js), `team_memberships.tenant_id` (any tenant ever assigned a
 * role, including GitHub/Google-OAuth tenants added via admin bulk-add or a
 * legacy user_roles backfill), and `credits.tenant_id` (kept for backward
 * compatibility with any tenant whose only record today is a credits row).
 * This is a strict superset of the old allowlist -- nothing it used to accept
 * stops being accepted. All three tables live in the same DATABASE_URL
 * Postgres instance and are migrated unconditionally at server startup, so
 * querying them via the same adapter wired by setCreditsAdapter is safe. See
 * decisions.md ("credits admin top-up tenant check fix") and story catc-s1
 * for the residual gap this does not close: a GitHub/Google-OAuth-only
 * tenant with no team_memberships row and no credits row has no persisted
 * record anywhere in this codebase, so remains rejected (unchanged from
 * before this fix -- not a regression for that population).
 * @returns {Promise<string[]>}
 */
async function getValidTenantIds() {
  const db = requireAdapter();
  const [usersResult, membershipsResult, creditsResult] = await Promise.all([
    db.query('SELECT email FROM users'),
    db.query('SELECT tenant_id FROM team_memberships'),
    db.query('SELECT tenant_id FROM credits')
  ]);
  const ids = new Set();
  usersResult.rows.forEach(function(r) { if (r.email) ids.add(r.email); });
  membershipsResult.rows.forEach(function(r) { if (r.tenant_id) ids.add(r.tenant_id); });
  creditsResult.rows.forEach(function(r) { if (r.tenant_id) ids.add(r.tenant_id); });
  return Array.from(ids);
}

/**
 * arl-s5 — Atomically adjust a tenant's credit balance AND write an immutable audit row
 * recording who made the change, the delta applied, and the before/after balance.
 * cuf-s1: Uses INSERT ... ON CONFLICT (tenant_id) DO UPDATE ... RETURNING balance (atomic
 * upsert) rather than a plain UPDATE, so a tenant with no existing `credits` row gets one
 * created with balance = delta instead of RETURNING yielding zero rows (which previously
 * produced balanceBefore/balanceAfter = null and a nonsensical audit row while the credits
 * table itself never gained a row). balanceBefore/balanceAfter are still captured atomically
 * on the same round trip (no separate read-then-write race). No new D37 adapter — reuses
 * the existing _db wired by setCreditsAdapter (same precedent as
 * getAllTenantBalances/getValidTenantIds).
 * @param {string} tenantId
 * @param {number} delta — positive to add credits (top-up)
 * @param {string} adminId — the admin's identity (req.session.login, never req.session.accessToken)
 * @returns {Promise<{balanceBefore: number, balanceAfter: number}>}
 */
async function adjustBalanceWithAudit(tenantId, delta, adminId) {
  const db = requireAdapter();
  const result = await db.query(
    'INSERT INTO credits (tenant_id, balance) VALUES ($2, $1) ' +
    'ON CONFLICT (tenant_id) DO UPDATE SET balance = credits.balance + EXCLUDED.balance, updated_at = now() ' +
    'RETURNING balance',
    [delta, tenantId]
  );
  const balanceAfter = result.rows.length ? result.rows[0].balance : null;
  const balanceBefore = balanceAfter === null ? null : balanceAfter - delta;
  await db.query(
    'INSERT INTO credit_audit_log (tenant_id, admin_id, delta, balance_before, balance_after) VALUES ($1, $2, $3, $4, $5)',
    [tenantId, adminId, delta, balanceBefore, balanceAfter]
  );
  return { balanceBefore: balanceBefore, balanceAfter: balanceAfter };
}

/**
 * arl-s5 — Return the audit log rows for a tenant, most recent first.
 * @param {string} tenantId
 * @returns {Promise<Array<{tenant_id: string, admin_id: string, delta: number, balance_before: number, balance_after: number, created_at: string}>>}
 */
async function getAuditLog(tenantId) {
  const db = requireAdapter();
  const result = await db.query(
    'SELECT tenant_id, admin_id, delta, balance_before, balance_after, created_at FROM credit_audit_log WHERE tenant_id = $1 ORDER BY created_at DESC',
    [tenantId]
  );
  return result.rows;
}

module.exports = {
  getBalance,
  adjustBalance,
  reserveCredits,
  refundCredits,
  setCreditsAdapter,
  getAllTenantBalances,
  getTenantBalancesPage,
  countTenantBalances,
  getTenantBalancesView,
  TENANT_PAGE_SIZE,
  getValidTenantIds,
  adjustBalanceWithAudit,
  getAuditLog,
  grantFreeTierIfNew
};
