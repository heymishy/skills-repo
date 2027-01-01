'use strict';
// pas-s1: platform powers belong to the configured operator, not to any tenant admin.
process.env.PLATFORM_OPERATORS = 'github:admin-f';

// flr-s2 — the Settings Credits tab costs the same however many tenants exist.
// Story: artefacts/2026-12-06-flake-ledger-review/stories/flr-s2-settings-credits-tab-scales.md

var assert = require('assert');
var fs = require('fs');
var path = require('path');

var passed = 0;
var failed = 0;
function test(name, fn) {
  return Promise.resolve().then(fn).then(
    function () { passed++; console.log('  [PASS]', name); },
    function (err) { failed++; console.log('  [FAIL]', name, '--', (err && err.message) || err); }
  );
}

var ROOT = path.resolve(__dirname, '..');
var CREDITS = path.join(ROOT, 'src/web-ui/modules/credits.js');
var SETTINGS = path.join(ROOT, 'src/web-ui/routes/settings.js');
var ADMIN = path.join(ROOT, 'src/web-ui/routes/admin-credits.js');
var AUDIT = path.join(ROOT, 'src/web-ui/adapters/impersonation-audit-adapter.js');

function freshRequire(p) { delete require.cache[require.resolve(p)]; return require(p); }
function id(i) { return 'tenant-' + String(i).padStart(4, '0'); }
function mockRes() {
  var r = { statusCode: null, body: '' };
  r.writeHead = function (c) { r.statusCode = c; };
  r.end = function (b) { r.body = b != null ? String(b) : ''; };
  return r;
}
function creditsDb(n, queries) {
  return {
    query: async function (sql, params) {
      queries.push(sql);
      if (sql.indexOf('COUNT(*)') !== -1) return { rows: [{ n: n }] };
      if (sql.indexOf('SELECT tenant_id, balance') !== -1) {
        var all = [];
        for (var i = 1; i <= n; i++) all.push({ tenant_id: id(i), balance: i });
        if (sql.indexOf('LIMIT') !== -1) return { rows: all.slice(params[1], params[1] + params[0]) };
        return { rows: all };
      }
      return { rows: [] };
    }
  };
}

async function load(n, query, role) {
  var credits = freshRequire(CREDITS);
  var queries = [];
  credits.setCreditsAdapter(creditsDb(n, queries));
  var audit = freshRequire(AUDIT);
  audit.setImpersonationAuditAdapter({ query: function () { return Promise.resolve({ rows: [] }); } });
  var settings = freshRequire(SETTINGS);
  var handlers = settings.createSettingsHandlers({ query: function () { return Promise.resolve({ rows: [] }); } });
  var req = {
    session: { userId: 1, authProvider: 'github', tenantId: 'tenant-f', login: role && role !== 'admin' ? 'member-f' : 'admin-f', role: role || 'admin', accessToken: 'tok' },
    sessionId: 'sid-' + Math.random().toString(36).slice(2),
    query: query || {}, headers: {}, body: undefined
  };
  var res = mockRes();
  await handlers.handleGetSettings(req, res);
  return { res: res, body: res.body, queries: queries };
}
function panel(body) {
  var s = body.indexOf('id="tab-panel-credits"');
  if (s === -1) return '';
  var e = body.indexOf('id="tab-panel-impersonate"', s);
  return e === -1 ? body.slice(s) : body.slice(s, e);
}
function rowCount(p) { return (p.match(/class="sw-credits-form"/g) || []).length; }

async function main() {
  console.log('flr-s2 settings credits tab scale');

  await test('AC1: 5,000 tenants give at most 50 rows and at most 2 credits queries, none unbounded', async function () {
    var r = await load(5000, {});
    assert.strictEqual(r.res.statusCode, 200);
    var p = panel(r.body);
    assert.strictEqual(rowCount(p), 50, 'expected 50 rows, saw ' + rowCount(p));
    assert.ok(r.queries.length <= 2, 'expected at most 2 credits queries, saw ' + r.queries.length);
    r.queries.forEach(function (q) {
      if (q.indexOf('SELECT tenant_id, balance') !== -1) assert.ok(q.indexOf('LIMIT') !== -1, 'unbounded query: ' + q);
    });
  });

  await test('AC2: a "Showing" line and a next link on page 1', async function () {
    var r = await load(5000, {});
    var p = panel(r.body);
    assert.ok(p.indexOf('Showing 1 to 50 of 5000 tenants') !== -1, 'missing Showing line');
    assert.ok(p.indexOf('creditsPage=2') !== -1, 'missing next link');
    assert.ok(p.indexOf(id(51)) === -1, 'row 51 must not be on page 1');
  });
  await test('AC2: creditsPage=2 shows rows 51 to 100 with previous and next links', async function () {
    var r = await load(5000, { creditsPage: '2' });
    var p = panel(r.body);
    assert.strictEqual(rowCount(p), 50);
    assert.ok(p.indexOf(id(51)) !== -1 && p.indexOf(id(100)) !== -1 && p.indexOf(id(50)) === -1 && p.indexOf(id(101)) === -1);
    assert.ok(p.indexOf('Showing 51 to 100 of 5000 tenants') !== -1);
    assert.ok(p.indexOf('creditsPage=1') !== -1 && p.indexOf('creditsPage=3') !== -1);
  });
  await test('AC2: a short list shows every row and no pager', async function () {
    var r = await load(7, {});
    var p = panel(r.body);
    assert.strictEqual(rowCount(p), 7);
    assert.ok(p.indexOf('creditsPage=') === -1.0 || p.indexOf('creditsPage=2') === -1);
  });

  ['abc', '-3', '0', '1.5', '', '2abc'].forEach(function (bad) {
    test('AC3: creditsPage ' + JSON.stringify(bad) + ' shows page 1', async function () {
      var r = await load(5000, { creditsPage: bad });
      assert.strictEqual(r.res.statusCode, 200);
      var p = panel(r.body);
      assert.ok(p.indexOf(id(1)) !== -1 && p.indexOf(id(51)) === -1);
    });
  });
  await test('AC3: a page past the end shows the last page', async function () {
    var r = await load(5000, { creditsPage: '999999' });
    assert.strictEqual(r.res.statusCode, 200);
    var p = panel(r.body);
    assert.ok(p.indexOf('Showing 4951 to 5000 of 5000 tenants') !== -1 && p.indexOf(id(5000)) !== -1);
  });

  await test('AC4: the Credits panel opens the Credits tab when creditsPage is in the query string', async function () {
    var r = await load(5000, { creditsPage: '2' });
    var p = panel(r.body);
    assert.ok(/creditsPage=/.test(p.slice(p.indexOf('<script>'))), 'script must test for creditsPage');
    assert.ok(/swShowSettingsTab\(["']credits["']\)/.test(p.slice(p.indexOf('<script>'))), 'script must open the credits tab');
  });

  await test('AC5: a non-admin request runs no credits query and renders no Credits panel', async function () {
    var r = await load(5000, {}, 'engineer');
    assert.strictEqual(r.res.statusCode, 200);
    assert.strictEqual(r.queries.length, 0, 'credits queries ran for a non-admin: ' + r.queries.length);
    assert.strictEqual(panel(r.body), '');
  });

  await test('AC6: one canonical builder; neither route keeps its own page size or parser', function () {
    var credits = freshRequire(CREDITS);
    assert.strictEqual(typeof credits.getTenantBalancesView, 'function', 'credits.getTenantBalancesView missing');
    assert.strictEqual(credits.TENANT_PAGE_SIZE, 50);
    ['routes/settings.js', 'routes/admin-credits.js'].forEach(function (f) {
      var src = fs.readFileSync(path.join(ROOT, 'src/web-ui', f), 'utf8');
      assert.ok(src.indexOf('getTenantBalancesView') !== -1, f + ' must use getTenantBalancesView');
      assert.ok(!/const PAGE_SIZE\s*=|function parsePage\s*\(/.test(src), f + ' keeps its own page size or parser');
    });
  });
  await test('getTenantBalancesView returns the page, the window and the total', async function () {
    var credits = freshRequire(CREDITS);
    credits.setCreditsAdapter(creditsDb(120, []));
    var v = await credits.getTenantBalancesView('2');
    assert.strictEqual(v.page, 2); assert.strictEqual(v.pageSize, 50); assert.strictEqual(v.total, 120); assert.strictEqual(v.lastPage, 3);
    assert.strictEqual(v.rows.length, 50); assert.strictEqual(v.rows[0].tenant_id, id(51));
    var past = await credits.getTenantBalancesView('99');
    assert.strictEqual(past.page, 3); assert.strictEqual(past.rows.length, 20);
  });
  await test('getTenantBalancesView falls back to the rows it has when the database gives no count', async function () {
    var credits = freshRequire(CREDITS);
    credits.setCreditsAdapter({ query: async function (sql, params) {
      if (sql.indexOf('COUNT(*)') !== -1) return { rows: [] };
      return { rows: [{ tenant_id: 'a', balance: 1 }, { tenant_id: 'b', balance: 2 }] };
    } });
    var v = await credits.getTenantBalancesView(undefined);
    assert.strictEqual(v.total, 2); assert.strictEqual(v.page, 1); assert.strictEqual(v.rows.length, 2);
  });

  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
}
main();
