'use strict';

// flr-s1 — the admin credits page costs the same however many tenants exist.
// Story: artefacts/2026-12-06-flake-ledger-review/stories/flr-s1-admin-credits-scales-and-ledger-closes.md

var assert = require('assert');
var path = require('path');

var passed = 0;
var failed = 0;
function test(name, fn) {
  return Promise.resolve().then(fn).then(
    function () { passed++; console.log('  [PASS]', name); },
    function (err) { failed++; console.log('  [FAIL]', name, '--', (err && err.message) || err); }
  );
}

var CREDITS = path.resolve(__dirname, '../src/web-ui/modules/credits.js');
var PLAN = path.resolve(__dirname, '../src/web-ui/modules/tenant-plan.js');
var ADMIN = path.resolve(__dirname, '../src/web-ui/routes/admin-credits.js');

function fresh() {
  [CREDITS, PLAN, ADMIN].forEach(function (p) { delete require.cache[require.resolve(p)]; });
  return { credits: require(CREDITS), plan: require(PLAN), admin: require(ADMIN) };
}
function makeRes() {
  var r = { _status: null, _body: '' };
  r.writeHead = function (s) { r._status = s; };
  r.end = function (b) { r._body += (b || ''); };
  return r;
}
function navPool() { return { query: async function () { return { rows: [] }; } }; }
function id(i) { return 'tenant-' + String(i).padStart(4, '0'); }

// A credits database holding n tenants. `queries` records every statement it receives.
function makeCreditsDb(n, queries, opts) {
  return {
    query: async function (sql, params) {
      queries.push(sql);
      if (sql.indexOf('COUNT(*)') !== -1) return opts && opts.noCount ? { rows: [] } : { rows: [{ n: n }] };
      if (sql.indexOf('SELECT tenant_id, balance') !== -1) {
        var all = [];
        for (var i = 1; i <= n; i++) all.push({ tenant_id: id(i), balance: i });
        if (sql.indexOf('LIMIT') !== -1) {
          var limit = params[0];
          var offset = params[1];
          return { rows: all.slice(offset, offset + limit) };
        }
        return { rows: all };
      }
      return { rows: [] };
    }
  };
}
// A plan-state database. `planned` maps tenant id to {plan, status}; anything else has no row.
function makePlanDb(planned, queries, opts) {
  return {
    query: async function (sql, params) {
      queries.push(sql);
      if (opts && opts.throws) throw new Error('connection reset');
      if (sql.indexOf('ANY($1') !== -1) {
        return { rows: (params[0] || []).filter(function (t) { return planned[t]; }).map(function (t) {
          return { tenant_id: t, plan: planned[t].plan, status: planned[t].status };
        }) };
      }
      var t = params && params[0];
      return { rows: planned[t] ? [planned[t]] : [] };
    }
  };
}

async function load(n, query, o) {
  var m = fresh();
  var cq = [];
  var pq = [];
  m.credits.setCreditsAdapter(makeCreditsDb(n, cq, o));
  m.plan.setPlanStateAdapter(makePlanDb((o && o.planned) || {}, pq, o && o.plan));
  var res = makeRes();
  var t0 = Date.now();
  await m.admin.adminCreditsGet({ session: { userId: 1, role: 'admin', tenantId: 'admin-t' }, query: query }, res, navPool());
  return { res: res, body: res._body, credits: cq, plan: pq, ms: Date.now() - t0 };
}
function rowCount(body) { return (body.match(/action="\/api\/admin\/credits\/adjust"/g) || []).length; }

async function main() {
  console.log('flr-s1 admin credits scale');

  await test('AC1: 5,000 tenants cost no more than 4 queries in total', async function () {
    var r = await load(5000, {});
    var total = r.credits.length + r.plan.length;
    assert.ok(total <= 4, 'expected at most 4 queries, saw ' + total);
  });
  await test('AC1: the number of queries does not change with the number of tenants', async function () {
    var small = await load(60, {});
    var big = await load(5000, {});
    assert.strictEqual(small.credits.length + small.plan.length, big.credits.length + big.plan.length);
  });

  await test('AC2: at most 50 rows, a "Showing" line, and a next link', async function () {
    var r = await load(5000, {});
    assert.strictEqual(r.res._status, 200);
    assert.strictEqual(rowCount(r.body), 50);
    assert.ok(r.body.indexOf('Showing 1 to 50 of 5000 tenants') !== -1, 'missing "Showing 1 to 50 of 5000 tenants"');
    assert.ok(r.body.indexOf('?page=2') !== -1, 'missing next link');
    assert.ok(r.body.indexOf(id(51)) === -1, 'row 51 must not be on page 1');
  });
  await test('AC2: page 2 shows rows 51 to 100 with previous and next links', async function () {
    var r = await load(5000, { page: '2' });
    assert.strictEqual(rowCount(r.body), 50);
    assert.ok(r.body.indexOf(id(51)) !== -1 && r.body.indexOf(id(100)) !== -1, 'rows 51 and 100 expected');
    assert.ok(r.body.indexOf(id(50)) === -1 && r.body.indexOf(id(101)) === -1, 'rows 50 and 101 must not appear');
    assert.ok(r.body.indexOf('Showing 51 to 100 of 5000 tenants') !== -1);
    assert.ok(r.body.indexOf('?page=1') !== -1 && r.body.indexOf('?page=3') !== -1, 'previous and next links expected');
  });
  await test('AC2: a short list shows all rows with no pager', async function () {
    var r = await load(7, {});
    assert.strictEqual(rowCount(r.body), 7);
    assert.ok(r.body.indexOf('?page=2') === -1, 'no next link expected');
  });

  ['abc', '-3', '0', '1.5', '', '2abc'].forEach(function (bad) {
    test('AC3: page value ' + JSON.stringify(bad) + ' shows page 1', async function () {
      var r = await load(5000, { page: bad });
      assert.strictEqual(r.res._status, 200);
      assert.ok(r.body.indexOf(id(1)) !== -1 && r.body.indexOf(id(51)) === -1);
    });
  });
  await test('AC3: a page past the end shows the last page', async function () {
    var r = await load(5000, { page: '999999' });
    assert.strictEqual(r.res._status, 200);
    assert.ok(r.body.indexOf(id(5000)) !== -1 && r.body.indexOf(id(4950)) === -1, 'last page is rows 4951 to 5000');
    assert.ok(r.body.indexOf('Showing 4951 to 5000 of 5000 tenants') !== -1);
  });

  await test('AC4: each tenant shows its stored plan and status, and trial and active when it has none', async function () {
    var r = await load(10, {}, { planned: { 'tenant-0002': { plan: 'paid', status: 'past_due' } } });
    var row2 = r.body.slice(r.body.indexOf(id(2)), r.body.indexOf(id(3)));
    assert.ok(row2.indexOf('Plan: paid') !== -1 && row2.indexOf('Status: past_due') !== -1, 'tenant 2 should be paid and past due');
    var row1 = r.body.slice(r.body.indexOf(id(1)), r.body.indexOf(id(2)));
    assert.ok(row1.indexOf('Plan: trial') !== -1 && row1.indexOf('Status: active') !== -1, 'tenant 1 should default to trial and active');
  });
  await test('AC4: when the plan lookup fails the page still renders with the defaults', async function () {
    var r = await load(10, {}, { plan: { throws: true } });
    assert.strictEqual(r.res._status, 200);
    assert.strictEqual(rowCount(r.body), 10);
    assert.ok(r.body.indexOf('Plan: trial') !== -1);
  });
  await test('AC4: only the page\'s own tenants are looked up', async function () {
    var seen = [];
    var m = fresh();
    m.credits.setCreditsAdapter(makeCreditsDb(5000, []));
    m.plan.setPlanStateAdapter({ query: async function (sql, params) { seen.push(params[0]); return { rows: [] }; } });
    await m.admin.adminCreditsGet({ session: { userId: 1, role: 'admin' }, query: {} }, makeRes(), navPool());
    var ids = [].concat.apply([], seen);
    assert.strictEqual(ids.length, 50, 'expected 50 ids looked up, saw ' + ids.length);
  });

  await test('a credits database with no count support still renders the rows', async function () {
    var r = await load(5, {}, { noCount: true });
    assert.strictEqual(r.res._status, 200);
    assert.strictEqual(rowCount(r.body), 5);
  });

  await test('credits.getTenantBalancesPage passes limit and offset as parameters', async function () {
    var m = fresh();
    var seen = {};
    m.credits.setCreditsAdapter({ query: async function (sql, params) { seen.sql = sql; seen.params = params; return { rows: [] }; } });
    await m.credits.getTenantBalancesPage(50, 100);
    assert.ok(/LIMIT \$1 OFFSET \$2/.test(seen.sql), 'expected LIMIT $1 OFFSET $2, saw ' + seen.sql);
    assert.deepStrictEqual(seen.params, [50, 100]);
  });
  await test('tenantPlan.getPlanStates reads many tenants in one query and fills in defaults', async function () {
    var m = fresh();
    var queries = [];
    m.plan.setPlanStateAdapter(makePlanDb({ a: { plan: 'paid', status: 'active' } }, queries));
    var got = await m.plan.getPlanStates(['a', 'b', 'c']);
    assert.strictEqual(queries.length, 1, 'expected one query');
    assert.deepStrictEqual(got.a, { plan: 'paid', status: 'active' });
    assert.deepStrictEqual(got.b, { plan: 'trial', status: 'active' });
    var none = await m.plan.getPlanStates([]);
    assert.deepStrictEqual(none, {});
    assert.strictEqual(queries.length, 1, 'an empty list must not query');
  });
  await test('tenantPlan.getPlanStates fails open when the adapter is not wired', async function () {
    var m = fresh();
    var got = await m.plan.getPlanStates(['x']);
    assert.deepStrictEqual(got.x, { plan: 'trial', status: 'active' });
  });

  await test('5,000 tenants render in under one second', async function () {
    var r = await load(5000, {});
    assert.ok(r.ms < 1000, 'took ' + r.ms + ' ms');
  });

  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
}
main();
