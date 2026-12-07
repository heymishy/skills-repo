'use strict';
// check-jpo-s1-product-ownership.js -- tests for jpo-s1: a customer journey can only refer to your own product.
// Story: artefacts/2026-12-06-journey-product-ownership-fix/stories/jpo-s1-journey-product-ownership.md
// The fake database holds products for two accounts and applies the account filter the query asks for, so a query that
// forgets the account (or does not pass the session's account) is caught.
const assert = require('assert');
const routes = require('../src/web-ui/routes/journeys');
const csrf = require('../src/web-ui/middleware/csrf');

var passed = 0, failed = 0;
async function t(name, fn) {
  try { await fn(); console.log('  ✓ ' + name); passed++; }
  catch (e) { console.log('  ✗ ' + name + '\n      ' + e.message); failed++; }
}

// The CSRF guard is not what is under test; accept every request.
csrf.csrfGuard = async function () { return true; };

var PRODUCTS = [
  { product_id: 'prod-a', tenant_id: 'acct-a', name: 'Alpha product' },
  { product_id: 'prod-b', tenant_id: 'acct-b', name: 'Bravo secret product' }
];

function makePool(extra) {
  extra = extra || {};
  return {
    inserts: [], queries: [],
    query: async function (sql, params) {
      var s = String(sql);
      this.queries.push({ sql: s, params: params });
      if (/INSERT INTO customer_journeys\b/.test(s)) {
        this.inserts.push({ sql: s, params: params });
        return { rows: [{ id: 'j-new' }] };
      }
      if (/INSERT INTO customer_journey_stages/.test(s)) { this.inserts.push({ sql: s, params: params }); return { rows: [] }; }
      // Product ownership lookup: only honours the account if the SQL asks for it and passes it.
      if (/FROM products\b/.test(s) && /WHERE/.test(s) && !/LEFT JOIN/.test(s) && !/FROM customer_journeys/.test(s)) {
        var wantsTenant = /tenant_id\s*=\s*\$2/.test(s);
        return { rows: PRODUCTS.filter(function (p) {
          return p.product_id === params[0] && (!wantsTenant || p.tenant_id === params[1]);
        }).map(function (p) { return { product_id: p.product_id }; }) };
      }
      if (/FROM customer_journeys cj/.test(s)) {
        var wantsTenantInJoin = /p\.tenant_id\s*=\s*cj\.tenant_id/.test(s);
        var rows = (extra.journeys || []).filter(function (j) { return j.tenant_id === params[0]; }).map(function (j) {
          var p = PRODUCTS.filter(function (x) { return x.product_id === j.product_id && (!wantsTenantInJoin || x.tenant_id === j.tenant_id); })[0];
          return { id: j.id, name: j.name, description: null, product_id: j.product_id, product_name: p ? p.name : null };
        });
        return { rows: rows };
      }
      if (/FROM customer_journey_stages/.test(s)) return { rows: [] };
      if (/SELECT product_id, name FROM products WHERE tenant_id/.test(s)) {
        return { rows: PRODUCTS.filter(function (p) { return p.tenant_id === params[0]; }).map(function (p) { return { product_id: p.product_id, name: p.name }; }) };
      }
      return { rows: [] };
    }
  };
}

function mockRes() {
  return { status: function (c) { this._s = c; return this; }, json: function (b) { this._b = b; }, writeHead: function (c) { this._s = c; }, end: function (b) { this._b = b; }, _s: 200, _b: null };
}
function postReq(tenant, body) { return { session: { tenantId: tenant }, body: body, headers: {}, method: 'POST', url: '/journeys' }; }

(async function () {
  console.log('[jpo-s1] a journey can only refer to your own product');

  await t('AC1: another account\'s product -> 400 and nothing inserted', async function () {
    var pool = makePool(), res = mockRes();
    await routes.handlePostJourneys(postReq('acct-a', { name: 'J', productId: 'prod-b' }), res, null, pool);
    assert.strictEqual(res._s, 400);
    assert.strictEqual(pool.inserts.length, 0, 'no journey or stage may be inserted');
  });

  await t('AC1: the ownership query passes the session\'s account (a fake that ignored it would pass wrongly)', async function () {
    var pool = makePool(), res = mockRes();
    await routes.handlePostJourneys(postReq('acct-a', { name: 'J', productId: 'prod-b' }), res, null, pool);
    var q = pool.queries.filter(function (x) { return /FROM products\b/.test(x.sql); })[0];
    assert.ok(q, 'a product lookup must run');
    assert.ok(/tenant_id\s*=\s*\$2/.test(q.sql), 'the lookup must filter on the account');
    assert.deepStrictEqual(q.params, ['prod-b', 'acct-a']);
  });

  await t('AC2: an unknown product gives the same response as another account\'s product', async function () {
    var p1 = makePool(), r1 = mockRes(), p2 = makePool(), r2 = mockRes();
    await routes.handlePostJourneys(postReq('acct-a', { name: 'J', productId: 'prod-b' }), r1, null, p1);
    await routes.handlePostJourneys(postReq('acct-a', { name: 'J', productId: 'prod-does-not-exist' }), r2, null, p2);
    assert.strictEqual(r2._s, 400);
    assert.deepStrictEqual(r2._b, r1._b, 'the body must not reveal whether the product exists');
    assert.strictEqual(p2.inserts.length, 0);
  });

  await t('AC2: the error body does not echo the submitted identifier', async function () {
    var pool = makePool(), res = mockRes();
    await routes.handlePostJourneys(postReq('acct-a', { name: 'J', productId: 'prod-b' }), res, null, pool);
    assert.ok(JSON.stringify(res._b).indexOf('prod-b') === -1);
  });

  await t('AC3: your own product creates the journey with its stages', async function () {
    var pool = makePool(), res = mockRes();
    await routes.handlePostJourneys(postReq('acct-a', { name: 'J', productId: 'prod-a' }), res, null, pool);
    assert.strictEqual(res._s, 201);
    var j = pool.inserts.filter(function (x) { return /INSERT INTO customer_journeys\b/.test(x.sql); });
    assert.strictEqual(j.length, 1);
    assert.strictEqual(j[0].params[3], 'prod-a');
    assert.strictEqual(pool.inserts.length, 6, 'the journey plus its five default stages');
  });

  await t('AC3: no product still creates the journey, and runs no product lookup', async function () {
    var pool = makePool(), res = mockRes();
    await routes.handlePostJourneys(postReq('acct-a', { name: 'J' }), res, null, pool);
    assert.strictEqual(res._s, 201);
    assert.strictEqual(pool.queries.filter(function (x) { return /FROM products\b/.test(x.sql); }).length, 0);
  });

  await t('AC4: an existing journey pointing at another account\'s product shows no product name', async function () {
    var pool = makePool({ journeys: [{ id: 'j1', tenant_id: 'acct-a', name: 'Old', product_id: 'prod-b' }] });
    var res = mockRes();
    await routes.handleGetCustomerJourneysList({ session: { tenantId: 'acct-a' }, headers: {}, query: {}, params: {}, url: '/' }, res, null, pool);
    var html = String(res._b && res._b.bodyContent);
    assert.ok(html.indexOf('Bravo secret product') === -1, 'the other account\'s product name must not appear');
  });

  await t('AC4: the list query joins products on the account as well as the product', async function () {
    var pool = makePool(), res = mockRes();
    await routes.handleGetCustomerJourneysList({ session: { tenantId: 'acct-a' }, headers: {}, query: {}, params: {}, url: '/' }, res, null, pool);
    var q = pool.queries.filter(function (x) { return /FROM customer_journeys cj/.test(x.sql); })[0];
    assert.ok(/p\.tenant_id\s*=\s*cj\.tenant_id/.test(q.sql));
  });

  await t('AC4: your own product name still shows', async function () {
    var pool = makePool({ journeys: [{ id: 'j2', tenant_id: 'acct-a', name: 'Mine', product_id: 'prod-a' }] });
    var res = mockRes();
    await routes.handleGetCustomerJourneysList({ session: { tenantId: 'acct-a' }, headers: {}, query: {}, params: {}, url: '/' }, res, null, pool);
    assert.ok(String(res._b && res._b.bodyContent).indexOf('Alpha product') !== -1);
  });

  console.log('\n[jpo-s1] Results: ' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
