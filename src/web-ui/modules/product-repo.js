'use strict';

// src/web-ui/modules/product-repo.js — prc-s1.1
//
// Idempotent schema migration adding repo association columns to the
// existing `products` table. Mirrors the existing ALTER TABLE ... ADD
// COLUMN IF NOT EXISTS convention already used for products'
// mission/roadmap/tech_stack/constraints/architecture_guardrails columns
// (server.js, psh-s3) and for user-roles.js's migrateTeamSchema. ADR-025:
// tenant scoping stays at the application layer -- this adds columns to the
// existing products table, not a new per-tenant schema.
//
// Out of scope (this story): populating these columns (prc-s1.2), any UI
// (prc-s1.2 / Epic 4).

/**
 * Idempotently adds repo_provider, repo_owner, repo_name (all nullable) to
 * the products table. Safe to call on every server startup -- ADD COLUMN IF
 * NOT EXISTS is a no-op on repeated calls against a real Postgres instance.
 * @param {object} pool - pg-Pool-shaped object exposing query(sql, params)
 * @param {{info: Function}} [logger] - injectable logger (defaults to console.log)
 */
async function migrateProductRepoColumns(pool, logger) {
  var log = logger || { info: console.log };

  await pool.query('ALTER TABLE products ADD COLUMN IF NOT EXISTS repo_provider VARCHAR');
  await pool.query('ALTER TABLE products ADD COLUMN IF NOT EXISTS repo_owner VARCHAR');
  await pool.query('ALTER TABLE products ADD COLUMN IF NOT EXISTS repo_name VARCHAR');

  log.info('[prc-s1.1] products repo columns ready (repo_provider, repo_owner, repo_name)');
}

// gac-s10b1a: a product's repository, looked up by product id AND tenant id (ADR-025: tenant scoping at the application
// layer), never by feature slug. Returns { repo_provider, repo_owner, repo_name } (each null when unset) or null when the
// tenant has no such product. A query failure is left to the caller.
const PRODUCT_REPO_FOR_TENANT_SQL = 'SELECT repo_provider, repo_owner, repo_name FROM products WHERE product_id = $1 AND tenant_id = $2';

async function getProductRepoForTenant(pool, tenantId, productId) {
  const result = await pool.query(PRODUCT_REPO_FOR_TENANT_SQL, [productId, tenantId]);
  const row = result && result.rows && result.rows[0];
  if (!row) return null;
  return {
    repo_provider: row.repo_provider === undefined ? null : row.repo_provider,
    repo_owner: row.repo_owner === undefined ? null : row.repo_owner,
    repo_name: row.repo_name === undefined ? null : row.repo_name
  };
}

// gac-s10b2b1: the tenant's own products with their connected repository, ordered by name, for the gates view's product selector.
// The statement is worded (alias p) so it does not match the pattern FROM products WHERE tenant_id that older test doubles answer.
const PRODUCTS_WITH_REPO_FOR_TENANT_SQL = 'SELECT product_id, name, repo_owner, repo_name FROM products AS p WHERE p.tenant_id = $1 ORDER BY p.name';

async function listProductsWithRepoForTenant(pool, tenantId) {
  const result = await pool.query(PRODUCTS_WITH_REPO_FOR_TENANT_SQL, [tenantId]);
  return ((result && result.rows) || []).map(function (r) {
    return { product_id: r.product_id, name: r.name, repo_owner: r.repo_owner || null, repo_name: r.repo_name || null };
  });
}

module.exports = {
  migrateProductRepoColumns,
  getProductRepoForTenant,
  listProductsWithRepoForTenant
};
