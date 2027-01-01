'use strict';

// crd-s1 -- the credit store used in test mode (NODE_ENV=test), where there is no Postgres. It counts for real, so a
// turn lowers the balance and an empty balance refuses, which the old constant 9999 never did. Every tenant starts
// with `startingBalance`. Statements it does not model answer with one row holding that balance, as before.

function createTestCreditStore(startingBalance) {
  const balances = new Map();
  const read = (tenantId) => (balances.has(tenantId) ? balances.get(tenantId) : startingBalance);

  async function query(sql, params) {
    const text = String(sql);
    if (/^SELECT balance FROM credits WHERE/.test(text)) return { rows: [{ balance: read(params[0]) }] };
    if (/^UPDATE credits SET balance = balance - \$2/.test(text)) {
      // No await between the comparison and the write: the same all-or-nothing rule as the SQL statement.
      const [tenantId, cost] = params;
      const current = read(tenantId);
      if (current < cost) return { rows: [] };
      balances.set(tenantId, current - cost);
      return { rows: [{ balance: current - cost }] };
    }
    if (/^INSERT INTO credits .*DO UPDATE/.test(text)) {
      const [delta, tenantId] = params;
      balances.set(tenantId, read(tenantId) + delta);
      return { rows: [{ balance: balances.get(tenantId) }] };
    }
    return { rows: [{ balance: startingBalance }] };
  }

  return { query: query, balances: balances };
}

module.exports = { createTestCreditStore };
