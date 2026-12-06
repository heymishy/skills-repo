'use strict';

// admin-credits-diagnostics.js -- sfx-s1. bri-s3.3 AC1 has failed intermittently against staging (alice's
// GET /admin/credits was not 200, or the connection aborted after a 200). That page used to render every tenant on the
// shared staging database with one plan lookup per tenant (6.5 s for 7,477 rows), so how long it took and how many tenants
// it rendered were the evidence that said whether it was load. flr-s1 made the page show 50 tenants at a time, so the
// rows rendered are now at most 50 and the line also reports the total from the page's "Showing x to y of N tenants" text.
// This builds the one log line the spec prints for each call; it asserts nothing.

const ROW_MARKER = 'tpac-credits-balance';

/** Number of tenant rows in the rendered page, or null when there is no body to count. */
function countTenantRows(body) {
  if (typeof body !== 'string') return null;
  return body.split(ROW_MARKER).length - 1;
}

/** Total tenants the page says it has ("Showing 1 to 50 of 7477 tenants"), or null when the page has no such line. */
function totalTenants(body) {
  if (typeof body !== 'string') return null;
  const m = body.match(/Showing \d+ to \d+ of (\d+) tenants/);
  return m ? Number(m[1]) : null;
}

/**
 * @param {{who: string, status?: number, elapsedMs: number, body?: string, error?: Error}} call
 * @returns {string}
 */
function summariseAdminCreditsCall(call) {
  const c = call || {};
  const rows = countTenantRows(c.body);
  const total = totalTenants(c.body);
  const rowsText = (rows === null ? 'tenant rows unknown' : rows + ' tenant row(s)') + (total === null ? '' : ' of ' + total + ' tenants in total');
  const prefix = '[bri-s3.3] ' + c.who + ' GET /admin/credits';
  if (c.error) {
    const status = typeof c.status === 'number' ? 'status ' + c.status : 'status unknown';
    return prefix + ' failed after ' + c.elapsedMs + ' ms (' + status + '): ' + (c.error && c.error.message ? c.error.message : String(c.error)) + '; ' + rowsText;
  }
  return prefix + ': status ' + c.status + ' in ' + c.elapsedMs + ' ms, ' + rowsText;
}

module.exports = { summariseAdminCreditsCall, countTenantRows, totalTenants };
