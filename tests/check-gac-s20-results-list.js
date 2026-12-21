'use strict';
// check-gac-s20-results-list.js
// gac-s20: GET /gates/results lists recorded check results by feature, with the rule file label on each row.
// Unit tests T1 to T36, hygiene tests H1 to H4, non-functional tests N1 to N3 (see the story's test plan).
// The handler is called with a fake request and response and a store double; T22 to T25 and T34 to T36 use the real store over a
// recording pool or the fake test database; T29 starts the real server in a child process. This file never requires server.js itself.
// Plain Node, no framework. Run: node tests/check-gac-s20-results-list.js

process.env.NODE_ENV = 'test';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const P = (rel) => path.join(root, rel);
const norm = (s) => String(s).replace(/\r\n/g, '\n').replace(/^﻿/, '');
const read = (rel) => norm(fs.readFileSync(P(rel), 'utf8'));
const posthog = require(P('src/web-ui/modules/posthog-server.js'));
posthog.capture = () => {};
const gates = () => require(P('src/web-ui/routes/gates.js'));
const results = () => require(P('src/web-ui/modules/gate-check-results.js'));
const { createFakeTestDb } = require(P('src/web-ui/adapters/fake-test-db.js'));

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ── Helpers ──────────────────────────────────────────────────────────────────
const TOKEN = 'tok-SECRET-9f3a';
const HASH = 'ab12'.repeat(16);
const COLS = ['id', 'tenant_id', 'feature_slug', 'story_id', 'stage', 'check_id', 'result', 'mode', 'rule_version', 'actor', 'recorded_at',
  'product_id', 'rule_file_hash', 'rule_file_state', 'applied_settings'];
let seq = 0;
function row(o) {
  seq += 1;
  return Object.assign({
    id: '00000000-0000-4000-8000-' + String(seq).padStart(12, '0'), tenant_id: 't1', feature_slug: 'feat', story_id: 's1', stage: 'discovery',
    check_id: 'check-a', result: 'pass', mode: 'warn', rule_version: 'v1', actor: 'alice', recorded_at: '2026-12-19T10:00:00.000Z',
    product_id: null, rule_file_hash: 'none', rule_file_state: 'no-file', applied_settings: null,
  }, o || {});
}
const at = (n) => new Date(Date.UTC(2026, 11, 1, 0, 0, 0) + n * 1000).toISOString();

function decode(s) {
  return String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}
const textOf = (html) => decode(String(html).replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const mainOf = (html) => { const m = /<div class="gr"[\s\S]*<\/div>/.exec(html); return m ? m[0] : html; };

// A store double that sorts as the SQL does and records every call.
function makeStore(rows, calls) {
  const log = calls || [];
  const sortedFeatures = (tenant) => {
    const by = new Map();
    rows.filter((r) => r.tenant_id === tenant).forEach((r) => {
      const e = by.get(r.feature_slug) || { tenant_id: tenant, feature_slug: r.feature_slug, result_count: 0, last_recorded_at: '' };
      e.result_count += 1;
      if (r.recorded_at > e.last_recorded_at) e.last_recorded_at = r.recorded_at;
      by.set(r.feature_slug, e);
    });
    return Array.from(by.values()).sort((a, b) => (a.last_recorded_at < b.last_recorded_at ? 1 : a.last_recorded_at > b.last_recorded_at ? -1 : (a.feature_slug < b.feature_slug ? -1 : a.feature_slug > b.feature_slug ? 1 : 0)));
  };
  return {
    log,
    insert: async () => { log.push({ op: 'insert' }); },
    select: async () => { log.push({ op: 'select' }); return []; },
    latestRuleFileHash: async () => null,
    featureSummaries: async (tenant, limit, offset) => { log.push({ op: 'features', tenant, limit, offset }); return sortedFeatures(tenant).slice(offset, offset + limit); },
    selectPage: async (tenant, feature, limit, offset) => {
      log.push({ op: 'rows', tenant, feature, limit, offset });
      const all = rows.filter((r) => r.tenant_id === tenant && r.feature_slug === feature)
        .sort((a, b) => (a.recorded_at < b.recorded_at ? 1 : a.recorded_at > b.recorded_at ? -1 : (a.check_id < b.check_id ? -1 : a.check_id > b.check_id ? 1 : (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))));
      return all.slice(offset, offset + limit).map((r) => Object.assign({}, r));
    },
  };
}

function parseQs(qs) {
  const out = {};
  new URLSearchParams(qs).forEach((v, k) => { out[k] = Object.prototype.hasOwnProperty.call(out, k) ? [].concat(out[k], v) : v; });
  return out;
}
function fakeRes() {
  const res = { status: null, headers: {}, body: '' };
  res.writeHead = (status, headers) => { res.status = status; res.headers = headers || {}; };
  res.end = (b) => { res.body = b === undefined ? '' : String(b); };
  return res;
}
// Opens the page. `qs` is the query string without the question mark.
async function open(qs, opts) {
  const o = opts || {};
  const res = fakeRes();
  const session = Object.prototype.hasOwnProperty.call(o, 'session') ? o.session : { tenantId: 't1', login: 'alice', accessToken: TOKEN };
  const req = { method: 'GET', url: '/gates/results' + (qs ? '?' + qs : ''), query: parseQs(qs || ''), session, headers: {} };
  await gates().handleGetGateResults(req, res, null);
  return res;
}
async function withStore(store, fn) {
  results().setStore(store);
  try { return await fn(); } finally { results().setStore({ insert: async () => {}, select: async () => [], latestRuleFileHash: async () => null }); }
}
async function page(rows, qs, opts) {
  const store = makeStore(rows);
  const res = await withStore(store, () => open(qs, opts));
  return { res, log: store.log, text: textOf(mainOf(res.body)), html: res.body };
}
const many = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const cellsOf = (html) => (html.match(/<tr[^>]*data-gr-row[\s\S]*?<\/tr>/g) || []);

// ── Unit tests ───────────────────────────────────────────────────────────────

test('T1 AC1 features appear once, newest result first, equal times by name', async () => {
  const rows = [
    row({ feature_slug: 'old', recorded_at: at(1) }), row({ feature_slug: 'new', recorded_at: at(30) }), row({ feature_slug: 'new', recorded_at: at(10) }),
    row({ feature_slug: 'mid', recorded_at: at(20) }), row({ feature_slug: 'amid', recorded_at: at(20) }),
  ];
  const { res, html, text } = await page(rows, '');
  assert.strictEqual(res.status, 200);
  const names = (html.match(/<a [^>]*data-gr-feature[^>]*>([^<]*)<\/a>/g) || []).map((a) => decode(a.replace(/<[^>]*>/g, '')));
  assert.deepStrictEqual(names, ['new', 'amid', 'mid', 'old']);
  assert.ok(text.indexOf(at(30)) !== -1, 'latest time of the newest feature');
  const newRow = cellsOf(html).find((r) => /new/.test(r));
  assert.ok(/>\s*2\s*</.test(newRow), 'the count of results');
});

test('T2 AC1 a feature name is percent-encoded in its link, then escaped', async () => {
  const { html } = await page([row({ feature_slug: 'a b&c' })], '');
  assert.ok(html.indexOf('href="/gates/results?feature=a%20b%26c"') !== -1, 'encoded link');
});

test('T3 AC2 no rows at all: 200, the sentence, no table', async () => {
  const { res, text, html } = await page([], '');
  assert.strictEqual(res.status, 200);
  assert.ok(text.indexOf('No check results have been recorded yet.') !== -1);
  assert.ok(html.indexOf('<table') === -1);
});

test('T4 AC2 no organisation in the session: the same page, no query made', async () => {
  const { res, text, log } = await page([row()], '', { session: { login: 'alice' } });
  assert.strictEqual(res.status, 200);
  assert.ok(text.indexOf('No check results have been recorded yet.') !== -1);
  assert.strictEqual(log.length, 0);
});

test('T5 AC3 a feature lists its rows newest first, equal times by check name then id', async () => {
  const rows = [
    row({ check_id: 'z-last', recorded_at: at(5) }), row({ check_id: 'b-check', recorded_at: at(9) }), row({ check_id: 'a-check', recorded_at: at(9) }),
    row({ check_id: 'oldest', recorded_at: at(1) }), row({ feature_slug: 'other', check_id: 'not-this-feature', recorded_at: at(50) }),
  ];
  const { html } = await page(rows, 'feature=feat');
  const checks = cellsOf(html).map((r) => /data-gr-cell="check"[^>]*>[\s\S]*?<span class="gr-v">([^<]*)</.exec(r)[1]);
  assert.deepStrictEqual(checks, ['a-check', 'b-check', 'z-last', 'oldest']);
});

test('T6 AC3 each row shows time, stage, story, check, result, mode, actor, label; no story shows No story; link back', async () => {
  const rows = [row({ story_id: null, stage: 'test-plan', check_id: 'the-check', result: 'fail', mode: 'block', actor: 'bob' })];
  const { html } = await page(rows, 'feature=feat');
  const r = cellsOf(html)[0];
  ['2026-12-19T10:00:00.000Z', 'test-plan', 'No story', 'the-check', 'fail', 'block', 'bob', "No rule file: the platform's own values applied."].forEach((t) => {
    assert.ok(decode(r).indexOf(t) !== -1, t);
  });
  assert.ok(r.indexOf('null') === -1);
  assert.ok(/href="\/gates\/results"/.test(html), 'link back to the feature list');
});

test('T7 AC4 an unknown feature and another organisation\'s feature give the same page', async () => {
  const rows = [row({ tenant_id: 't2', feature_slug: 'theirs' })];
  const a = await page(rows, 'feature=nobody-has-this');
  const b = await page(rows, 'feature=theirs');
  assert.strictEqual(a.res.status, 200);
  assert.strictEqual(b.res.status, 200);
  assert.ok(a.text.indexOf('No check results have been recorded for this feature.') !== -1);
  assert.strictEqual(a.res.body, b.res.body);
});

test('T8 AC5 a row with both rule file columns null says recorded before rule files existed, with its time', async () => {
  const rows = [row({ rule_file_hash: null, rule_file_state: null, product_id: null })];
  const { html } = await page(rows, 'feature=feat');
  const r = cellsOf(html)[0];
  assert.ok(r.indexOf('recorded before rule files existed') !== -1);
  assert.ok(r.indexOf('2026-12-19T10:00:00.000Z') !== -1);
  assert.ok(!/>\s*none\s*</.test(r) && decode(r.replace(/<[^>]*>/g, ' ')).indexOf('none') === -1);
});

test('T9 AC6 a no-product row has its label and appears under its feature', async () => {
  const rows = [row({ rule_file_state: 'no-product', rule_file_hash: 'none', product_id: null })];
  const { html, text } = await page(rows, 'feature=feat');
  assert.ok(text.indexOf("No product linked: the platform's own values applied.") !== -1);
  assert.strictEqual(cellsOf(html).length, 1);
  const list = await page(rows, '');
  assert.ok(list.html.indexOf('feature=feat') !== -1);
});

test('T10 AC7 a file row shows Organisation rule file and the full hash in code', async () => {
  const { html } = await page([row({ rule_file_state: 'file', rule_file_hash: HASH })], 'feature=feat');
  assert.ok(html.indexOf('<code>' + HASH + '</code>') !== -1);
  assert.ok(textOf(html).indexOf('Organisation rule file') !== -1);
});

test('T11 AC7 the other states each show their exact sentence', async () => {
  const want = {
    'no-file': "No rule file: the platform's own values applied.",
    'no-repository': "No repository connected: the platform's own values applied.",
    unreadable: "Rule file could not be read: the platform's own values applied.",
    malformed: "Rule file malformed: the platform's own values applied.",
    'not-read-test-mode': 'Rule files are not read in test mode.',
  };
  for (const state of Object.keys(want)) {
    const { text } = await page([row({ rule_file_state: state })], 'feature=feat');
    assert.ok(text.indexOf(want[state]) !== -1, state);
  }
});

test('T12 AC7 a file row with no hash, and a decoy state that is never shown', async () => {
  const a = await page([row({ rule_file_state: 'file', rule_file_hash: null })], 'feature=feat');
  assert.ok(a.text.indexOf('Organisation rule file') !== -1 && a.text.indexOf('hash not recorded') !== -1);
  const b = await page([row({ rule_file_state: '<b>zzdecoy</b>' })], 'feature=feat');
  assert.ok(b.text.indexOf('Rule file state not recognised.') !== -1);
  assert.ok(b.html.indexOf('zzdecoy') === -1);
});

test('T13 AC8 tenant parameters in the query string change nothing', async () => {
  const { log } = await page([row()], 'tenantId=other&tenant=other&tenant_id=other');
  assert.ok(log.length > 0);
  log.forEach((c) => assert.strictEqual(c.tenant, 't1'));
  const f = await page([row()], 'feature=feat&tenantId=other&tenant=other&tenant_id=other');
  f.log.forEach((c) => assert.strictEqual(c.tenant, 't1'));
});

test('T14 AC8 two organisations with the same feature name each see their own', async () => {
  const rows = [row({ tenant_id: 't1', actor: 'alice-one', check_id: 'c-one' }), row({ tenant_id: 't2', actor: 'bob-two', check_id: 'c-two' }), row({ tenant_id: 't2', actor: 'bob-two', check_id: 'c-two2' })];
  const one = await page(rows, 'feature=feat');
  const two = await page(rows, 'feature=feat', { session: { tenantId: 't2', login: 'bob' } });
  assert.ok(one.text.indexOf('alice-one') !== -1 && one.text.indexOf('bob-two') === -1 && one.text.indexOf('c-two') === -1);
  assert.ok(two.text.indexOf('bob-two') !== -1 && two.text.indexOf('alice-one') === -1);
  assert.strictEqual(cellsOf(one.html).length, 1);
  assert.strictEqual(cellsOf(two.html).length, 2);
  const listOne = await page(rows, '');
  const listTwo = await page(rows, '', { session: { tenantId: 't2', login: 'bob' } });
  assert.ok(/>\s*1\s*</.test(cellsOf(listOne.html)[0]));
  assert.ok(/>\s*2\s*</.test(cellsOf(listTwo.html)[0]));
});

test('T15 AC8 a row from the store with another organisation id is not shown or counted', async () => {
  const store = makeStore([]);
  store.selectPage = async () => [row({ tenant_id: 'foreign', actor: 'mallory' }), row({ actor: 'alice' })];
  store.featureSummaries = async () => [{ tenant_id: 'foreign', feature_slug: 'leak', result_count: 9, last_recorded_at: at(1) }, { tenant_id: 't1', feature_slug: 'feat', result_count: 1, last_recorded_at: at(1) }];
  const rowsPage = await withStore(store, () => open('feature=feat'));
  assert.ok(rowsPage.body.indexOf('mallory') === -1);
  assert.strictEqual(cellsOf(rowsPage.body).length, 1);
  const listPage = await withStore(store, () => open(''));
  assert.ok(listPage.body.indexOf('leak') === -1);
  assert.strictEqual(cellsOf(listPage.body).length, 1);
});

const sixty = () => many(60, (i) => row({ feature_slug: 'f' + String(i).padStart(2, '0'), recorded_at: at(1000 - i) }));

test('T16 AC9 25 features a page with Next, Previous and the Showing line', async () => {
  const p1 = await page(sixty(), '');
  assert.strictEqual(cellsOf(p1.html).length, 25);
  assert.ok(p1.html.indexOf('href="/gates/results?page=2"') !== -1);
  assert.ok(!/>\s*Previous\s*</.test(p1.html));
  const p2 = await page(sixty(), 'page=2');
  assert.strictEqual(cellsOf(p2.html).length, 25);
  assert.ok(p2.text.indexOf('Showing 26 to 50') !== -1);
  assert.ok(/>\s*Previous\s*</.test(p2.html) && />\s*Next\s*</.test(p2.html));
  const p3 = await page(sixty(), 'page=3');
  assert.strictEqual(cellsOf(p3.html).length, 10);
  assert.ok(p3.text.indexOf('Showing 51 to 60') !== -1);
  assert.ok(!/>\s*Next\s*</.test(p3.html));
});

test('T17 AC9 the store is asked for 26 rows with offset 25 on page 2, and for no count of all rows', async () => {
  const { log } = await page(sixty(), 'page=2');
  assert.deepStrictEqual(log.map((c) => [c.op, c.limit, c.offset]), [['features', 26, 25]]);
});

test('T18 AC9b a page value that is not one whole number from 1 to 999999 is page 1', async () => {
  for (const qs of ['page=abc', 'page=0', 'page=-1', 'page=1000000', 'page=2&page=3', 'page[]=2', 'page=2.5', 'page=']) {
    const { res, log, text } = await page(sixty(), qs);
    assert.strictEqual(res.status, 200, qs);
    assert.strictEqual(log[0].offset, 0, qs);
    assert.ok(text.indexOf('Showing 1 to 25') !== -1, qs);
  }
});

test('T19 AC9b a page past the last is 200 with the line and a link to page 1', async () => {
  const { res, text, html } = await page(sixty(), 'page=9');
  assert.strictEqual(res.status, 200);
  assert.ok(text.indexOf('There are no results on this page.') !== -1);
  assert.ok(html.indexOf('href="/gates/results"') !== -1);
});

const hundred20 = () => many(120, (i) => row({ check_id: 'c' + String(i).padStart(3, '0'), recorded_at: at(i) }));

test('T20 AC10 50 rows a page, links keep the feature, 51 asked with offset 50 on page 2', async () => {
  const p1 = await page(hundred20(), 'feature=feat');
  const p2 = await page(hundred20(), 'feature=feat&page=2');
  const p3 = await page(hundred20(), 'feature=feat&page=3');
  assert.deepStrictEqual([cellsOf(p1.html).length, cellsOf(p2.html).length, cellsOf(p3.html).length], [50, 50, 20]);
  assert.ok(p1.html.indexOf('href="/gates/results?feature=feat&amp;page=2"') !== -1);
  assert.ok(p2.html.indexOf('href="/gates/results?feature=feat&amp;page=1"') !== -1 || p2.html.indexOf('href="/gates/results?feature=feat"') !== -1);
  assert.deepStrictEqual(p2.log.map((c) => [c.op, c.limit, c.offset]), [['rows', 51, 50]]);
  assert.ok(!/>\s*Next\s*</.test(p3.html));
});

test('T21 AC10 equal recorded times: pages joined give the whole list, no row twice', async () => {
  const rows = many(120, (i) => row({ check_id: 'c' + String(i % 6), recorded_at: at(Math.floor(i / 24)) }));
  const seen = [];
  for (const n of [1, 2, 3]) {
    const store = makeStore(rows);
    const rowsOut = await store.selectPage('t1', 'feat', 51, (n - 1) * 50);
    rowsOut.slice(0, 50).forEach((r) => seen.push(r.id));
  }
  assert.strictEqual(seen.length, 120);
  assert.strictEqual(new Set(seen).size, 120);
  const pages = [];
  for (const n of [1, 2, 3]) pages.push((await page(rows, 'feature=feat&page=' + n)).html);
  const ids = pages.map((h) => cellsOf(h).length);
  assert.deepStrictEqual(ids, [50, 50, 20]);
});

// A recording pool: records each statement and answers with canned rows.
function recordingPool(answer) {
  const calls = [];
  return { calls, query: async (text, params) => { calls.push({ text: String(text), params: params || [] }); return answer ? answer(text, params) : { rows: [] }; } };
}
async function realStore(pool) {
  results().wireGateCheckResults(pool);
  await new Promise((r) => setImmediate(r));
  pool.calls.length = 0;
}

test('T22 AC11 the feature query is one SELECT, tenant first, grouped and ordered, bound LIMIT and OFFSET', async () => {
  const pool = recordingPool();
  await realStore(pool);
  await results().listFeatureSummaries('tenant-1', { limit: 26, offset: 25 });
  assert.strictEqual(pool.calls.length, 1);
  const t = pool.calls[0].text.replace(/\s+/g, ' ');
  assert.ok(/^SELECT /.test(t));
  assert.ok(/WHERE tenant_id = \$1 GROUP BY tenant_id, feature_slug ORDER BY last_recorded_at DESC, feature_slug LIMIT \$2 OFFSET \$3$/.test(t), t);
  assert.ok(t.indexOf('COUNT(*) AS result_count') !== -1 && t.indexOf('MAX(recorded_at) AS last_recorded_at') !== -1);
  assert.deepStrictEqual(pool.calls[0].params, ['tenant-1', 26, 25]);
});

test('T23 AC11 the row query names its fifteen columns, orders and binds as set out', async () => {
  const pool = recordingPool();
  await realStore(pool);
  await results().readResultsPage('tenant-1', 'feat-x', { limit: 51, offset: 50 });
  assert.strictEqual(pool.calls.length, 1);
  const t = pool.calls[0].text.replace(/\s+/g, ' ');
  assert.ok(/^SELECT /.test(t) && t.indexOf('*') === -1);
  COLS.forEach((c) => assert.ok(t.indexOf(c) !== -1, c));
  assert.ok(/WHERE tenant_id = \$1 AND feature_slug = \$2 ORDER BY recorded_at DESC, check_id, id LIMIT \$3 OFFSET \$4$/.test(t), t);
  assert.deepStrictEqual(pool.calls[0].params, ['tenant-1', 'feat-x', 51, 50]);
});

test('T24 AC11 the tenant and the feature are only ever parameters', async () => {
  const pool = recordingPool();
  await realStore(pool);
  const evil = "t'; DROP--\"x";
  await results().listFeatureSummaries(evil, { limit: 26, offset: 0 });
  await results().readResultsPage(evil, "f'\"q", { limit: 51, offset: 0 });
  pool.calls.forEach((c) => { assert.ok(c.text.indexOf('DROP') === -1 && c.text.indexOf("f'") === -1); assert.strictEqual(c.params[0], evil); });
});

test('T25 AC12 opening and paging the list and a feature issues only SELECT statements', async () => {
  const pool = recordingPool((text) => (/COUNT\(\*\)/.test(text) ? { rows: [{ tenant_id: 't1', feature_slug: 'feat', result_count: '2', last_recorded_at: new Date(Date.UTC(2026, 11, 2)) }] } : { rows: [row()] }));
  await realStore(pool);
  for (const qs of ['', 'page=2', 'feature=feat', 'feature=feat&page=2']) await open(qs);
  assert.ok(pool.calls.length >= 4);
  pool.calls.forEach((c) => assert.ok(/^\s*SELECT /.test(c.text), c.text));
  results().setStore({ insert: async () => {}, select: async () => [], latestRuleFileHash: async () => null });
});

const serverSource = () => read('src/web-ui/server.js').replace(/^\s*(\/\/|\*|\/\*).*$/gm, '');

test('T26 AC12 server.js registers /gates/results once, for GET, behind authGuard', () => {
  const src = serverSource();
  const found = src.match(/pathname === '\/gates\/results'[^\n]*/g) || [];
  assert.strictEqual(found.length, 1);
  assert.ok(/req\.method === 'GET'/.test(found[0]));
  const at0 = src.indexOf(found[0]);
  assert.ok(/authGuard\(req, res/.test(src.slice(at0, at0 + 400)));
});

test('T27 AC13 a store that is not wired gives 200 and the alert sentence', async () => {
  const res = await withStore({}, () => open(''));
  assert.strictEqual(res.status, 200);
  assert.ok(/role="alert"/.test(res.body));
  assert.ok(textOf(res.body).indexOf('Recorded results could not be read. Try again in a moment.') !== -1);
  const res2 = await withStore({}, () => open('feature=feat'));
  assert.ok(textOf(res2.body).indexOf('Recorded results could not be read. Try again in a moment.') !== -1);
});

test('T28 AC13 a read that throws shows no detail and logs no row data', async () => {
  const store = makeStore([]);
  store.featureSummaries = async () => { throw new Error('relation gate_check_results SECRET'); };
  const lines = [];
  const saved = console.error;
  console.error = (...a) => lines.push(a.join(' '));
  let res;
  try { res = await withStore(store, () => open('')); } finally { console.error = saved; }
  assert.strictEqual(res.status, 200);
  ['SECRET', 'relation', 'SELECT', 'gate_check_results'].forEach((w) => assert.ok(res.body.indexOf(w) === -1, w));
  assert.ok(/role="alert"/.test(res.body));
  assert.ok(lines.length >= 1);
  lines.forEach((l) => { assert.ok(l.indexOf('alice') === -1 && l.indexOf(TOKEN) === -1 && l.indexOf('t1') === -1); });
});

// A server child process in test mode, as tests/check-gac-s2-gates-view.js does.
async function withServer(fn) {
  const port = 5000 + (process.pid % 900);
  const server = spawn(process.execPath, ['src/web-ui/server.js'], {
    cwd: root, stdio: 'ignore',
    env: Object.assign({}, process.env, { NODE_ENV: 'test', PORT: String(port), DATABASE_URL: '', POSTHOG_KEY: '', GITHUB_CLIENT_ID: 'e2e-test-client-id', GITHUB_CLIENT_SECRET: 'e2e-test-client-secret', SESSION_SECRET: 'e2e-test-session-secret-minimum32chars' }),
  });
  const base = 'http://localhost:' + port;
  try {
    let up = null;
    for (let i = 0; i < 100 && !up; i++) {
      up = await fetch(base + '/gates/results', { redirect: 'manual' }).catch(() => null);
      if (!up) await new Promise((r) => setTimeout(r, 200));
    }
    assert.ok(up, 'server did not start');
    return await fn(base, up);
  } finally { server.kill(); }
}

test('T29 AC12 wiring: the real server redirects a signed-out request and serves a signed-in one; POST is not the page', async () => {
  await withServer(async (base, signedOut) => {
    assert.strictEqual(signedOut.status, 302);
    assert.strictEqual(signedOut.headers.get('location'), '/');
    const cookie = (await fetch(base + '/test/session')).headers.get('set-cookie').split(';')[0];
    const ok = await fetch(base + '/gates/results', { headers: { cookie } });
    assert.strictEqual(ok.status, 200);
    const html = await ok.text();
    assert.ok(html.indexOf('Recorded check results') !== -1 && html.indexOf('sw-nav-item--active') !== -1);
    const post = await fetch(base + '/gates/results', { method: 'POST', headers: { cookie }, redirect: 'manual' });
    const postText = await post.text();
    assert.ok(!(post.status === 200 && postText.indexOf('<h1>Recorded check results</h1>') !== -1));
  });
});

test('T30 AC14 stored values are escaped, the link is encoded then escaped, the token never appears', async () => {
  const nasty = '<img src=x onerror=1> "q" & <b>';
  const rows = [row({ feature_slug: nasty, story_id: nasty, check_id: nasty, actor: nasty, rule_file_state: 'file', rule_file_hash: nasty })];
  const list = await page(rows, '');
  assert.ok(list.html.indexOf('<img src=x') === -1 && list.html.indexOf('<b>') === -1);
  assert.ok(list.html.indexOf('href="/gates/results?feature=' + encodeURIComponent(nasty).replace(/&/g, '&amp;') + '"') !== -1 || list.html.indexOf(encodeURIComponent(nasty)) !== -1);
  const detail = await page(rows, 'feature=' + encodeURIComponent(nasty));
  assert.ok(detail.html.indexOf('<img src=x') === -1 && detail.html.indexOf('<b>') === -1);
  assert.ok(detail.html.indexOf('&lt;img src=x onerror=1&gt;') !== -1);
  assert.ok(list.html.indexOf(TOKEN) === -1 && detail.html.indexOf(TOKEN) === -1);
});

test('T31 AC15 a feature that is repeated, empty or over 200 characters is a plain 404 before any query', async () => {
  for (const qs of ['feature=a&feature=b', 'feature=', 'feature=' + 'x'.repeat(201)]) {
    const { res, log } = await page([row()], qs);
    assert.strictEqual(res.status, 404, qs.slice(0, 30));
    assert.strictEqual(res.body, 'Not found');
    assert.ok(/text\/plain/.test(res.headers['Content-Type']));
    assert.strictEqual(log.length, 0);
  }
  const ok = await page([row({ feature_slug: 'x'.repeat(200) })], 'feature=' + 'x'.repeat(200));
  assert.strictEqual(ok.res.status, 200);
});

test('T32 AC16 the gates view links to Recorded check results', async () => {
  const res = fakeRes();
  await gates().handleGetGates({ method: 'GET', url: '/gates', query: {}, session: { tenantId: 't1', login: 'alice', accessToken: TOKEN }, headers: {} }, res, null);
  assert.strictEqual(res.status, 200);
  assert.ok(/<a [^>]*href="\/gates\/results"[^>]*>Recorded check results<\/a>/.test(res.body));
});

test('T33 AC16 the results page has the heading, the crumb, the back link and the sidebar mark', async () => {
  const { html } = await page([row()], '');
  assert.ok(/<h1[^>]*>Recorded check results<\/h1>/.test(html));
  assert.ok(/sw-crumb[^>]*>Gates</.test(html));
  assert.ok(/<a [^>]*href="\/gates"[^>]*>Back to the gates view<\/a>/.test(html));
  assert.ok(/sw-nav-item sw-nav-item--active"[^>]*href="\/gates"|href="\/gates"[^>]*sw-nav-item--active/.test(html));
});

test('T34 AC17 the real driver shapes: a date value and a text count', async () => {
  const pool = recordingPool((text) => (/COUNT\(\*\)/.test(text)
    ? { rows: [{ tenant_id: 't1', feature_slug: 'feat', result_count: '7', last_recorded_at: new Date(Date.UTC(2026, 11, 3, 4, 5, 6)) }] }
    : { rows: [Object.assign(row(), { recorded_at: new Date(Date.UTC(2026, 11, 3, 4, 5, 6)) })] }));
  await realStore(pool);
  const list = await open('');
  const t = textOf(mainOf(list.body));
  assert.ok(t.indexOf('2026-12-03T04:05:06.000Z') !== -1 && /\b7\b/.test(t));
  const detail = await open('feature=feat');
  assert.ok(textOf(mainOf(detail.body)).indexOf('2026-12-03T04:05:06.000Z') !== -1);
  results().setStore({ insert: async () => {}, select: async () => [], latestRuleFileHash: async () => null });
});

test('T35 AC17 a value that is not a valid date shows Time not recorded', async () => {
  const { text } = await page([row({ recorded_at: 'not a date' })], 'feature=feat');
  assert.ok(text.indexOf('Time not recorded') !== -1);
});

test('T36 wiring and the fake database: 120 rows over 3 features through the real store', async () => {
  const db = createFakeTestDb();
  results().wireGateCheckResults(db);
  await new Promise((r) => setImmediate(r));
  const rows = many(120, (i) => row({ feature_slug: 'feat' + (i % 3), check_id: 'c' + String(i).padStart(3, '0'), recorded_at: at(i) }));
  await results().saveResults(rows);
  const list = await open('');
  assert.strictEqual(list.status, 200);
  assert.strictEqual(cellsOf(list.body).length, 3);
  cellsOf(list.body).forEach((r) => assert.ok(/>\s*40\s*</.test(r)));
  const p2 = await open('feature=feat0&page=1');
  assert.strictEqual(cellsOf(p2.body).length, 40);
  const bigger = many(120, (i) => row({ feature_slug: 'one', check_id: 'k' + String(i).padStart(3, '0'), recorded_at: at(i) }));
  await results().saveResults(bigger);
  const q = await open('feature=one&page=2');
  const checks = cellsOf(q.body).map((r) => /data-gr-cell="check"[^>]*>[\s\S]*?<span class="gr-v">([^<]*)</.exec(r)[1]);
  assert.strictEqual(checks.length, 50);
  assert.strictEqual(checks[0], 'k069');
  assert.strictEqual(checks[49], 'k020');
  results().setStore({ insert: async () => {}, select: async () => [], latestRuleFileHash: async () => null });
});

// ── Hygiene ──────────────────────────────────────────────────────────────────

test('H1 the design token check passes for the changed view code', () => {
  const script = P('scripts/check-design-tokens.js');
  const ref = spawnSync('git', ['rev-parse', '--verify', 'origin/master'], { cwd: root });
  if (!fs.existsSync(script) || ref.status !== 0) { console.log('       (skipped: the script or origin/master is missing)'); return; }
  ['src/web-ui/modules/gates-results.js', 'src/web-ui/routes/gates.js'].forEach((f) => {
    const out = spawnSync(process.execPath, [script, P(f), '--base', 'origin/master'], { cwd: root, encoding: 'utf8' });
    assert.strictEqual(out.status, 0, f + ': ' + out.stdout + out.stderr);
  });
});

test('H2 the new reads and renderers hold no INSERT, UPDATE or DELETE', () => {
  const store = read('src/web-ui/modules/gate-check-results.js');
  const from = store.indexOf('featureSummaries');
  assert.ok(from !== -1, 'the store method exists');
  const parts = [store.slice(from, store.indexOf('latestRuleFileHash:', from) === -1 ? from + 1500 : from + 1500), read('src/web-ui/modules/gates-results.js')];
  parts.forEach((p) => assert.ok(!/\b(INSERT|UPDATE|DELETE)\b/.test(p)));
  const fn = store.slice(store.indexOf('async function listFeatureSummaries'));
  assert.ok(!/\b(INSERT|UPDATE|DELETE)\b/.test(fn.slice(0, 900)));
});

test('H3 fake-test-db.js answers the new queries before its older by-feature branch', () => {
  const src = read('src/web-ui/adapters/fake-test-db.js');
  const older = src.indexOf("AND FEATURE_SLUG = $2') === 0");
  const rowsNew = src.indexOf("OFFSET $4') === 0");
  const featNew = src.indexOf('COUNT(*) AS RESULT_COUNT');
  assert.ok(older !== -1 && rowsNew !== -1 && featNew !== -1);
  assert.ok(rowsNew < older && featNew < older);
});

test('H4 the capability matrix lists the new spec exactly once with a lane', () => {
  const m = JSON.parse(read('tests/e2e/capability-matrix.json'));
  const hits = m.specs.filter((s) => s.file === 'tests/e2e/gac-s20-results-list.spec.js');
  assert.strictEqual(hits.length, 1);
  assert.ok(hits[0].lane);
  assert.ok(fs.existsSync(P('tests/e2e/gac-s20-results-list.spec.js')));
});

// ── Non-functional ───────────────────────────────────────────────────────────

test('N1 one statement a page request, and never more than 51 rows asked for', async () => {
  const a = await page(hundred20(), 'feature=feat&page=2');
  const b = await page(sixty(), '');
  assert.strictEqual(a.log.length, 1);
  assert.strictEqual(b.log.length, 1);
  assert.ok(a.log[0].limit <= 51 && b.log[0].limit <= 51);
});

test('N2 no page holds the token, a statement or a table name', async () => {
  for (const qs of ['', 'feature=feat', 'page=9']) {
    const { html } = await page([row({ rule_file_state: 'file', rule_file_hash: HASH })], qs);
    [TOKEN, 'SELECT', 'gate_check_results', 'applied_settings'].forEach((w) => assert.ok(html.indexOf(w) === -1, w + ' in ' + qs));
  }
});

test('N3 a real table with column headers, a named nav pager, and a words-and-role alert', async () => {
  const { html } = await page(hundred20(), 'feature=feat');
  assert.ok(/<th scope="col">/.test(html));
  assert.ok(/<nav[^>]*aria-label="[^"]+"/.test(html));
  const bad = await withStore({}, () => open(''));
  assert.ok(/role="alert"[^>]*>[\s\S]*Recorded results could not be read/.test(bad.body));
});

// ── Reviewer additions (independent review of gac-s20): each kills a mutation that survived the builder's tests ──────────────────────

test('R1 AC7 a stored state named like an inherited object property is not recognised, never shown', async () => {
  const names = ['constructor', 'toString', '__proto__', 'hasOwnProperty'];
  const { html, text } = await page(names.map((n, i) => row({ rule_file_state: n, rule_file_hash: 'x', check_id: 'c' + i })), 'feature=feat');
  assert.strictEqual((text.match(/Rule file state not recognised\./g) || []).length, 4);
  names.forEach((n) => assert.ok(html.indexOf('>' + n) === -1 && text.indexOf(n) === -1, n + ' is not shown'));
  assert.ok(mainOf(html).indexOf('function') === -1 && mainOf(html).indexOf('[object') === -1);
});

test('R2 AC9 AC10 exactly one full page has no Next link; one more row or feature gives it', async () => {
  const exact25 = await page(many(25, (i) => row({ feature_slug: 'f' + String(i).padStart(2, '0'), recorded_at: at(i) })), '');
  assert.strictEqual(cellsOf(exact25.html).length, 25);
  assert.ok(exact25.html.indexOf('>Next<') === -1, 'no Next after exactly 25 features');
  const over = await page(many(26, (i) => row({ feature_slug: 'f' + String(i).padStart(2, '0'), recorded_at: at(i) })), '');
  assert.ok(over.html.indexOf('>Next<') !== -1);
  const exact50 = await page(many(50, (i) => row({ check_id: 'c' + String(i).padStart(2, '0'), recorded_at: at(i) })), 'feature=feat');
  assert.strictEqual(cellsOf(exact50.html).length, 50);
  assert.ok(exact50.html.indexOf('>Next<') === -1, 'no Next after exactly 50 rows');
  const last = await page(many(51, (i) => row({ check_id: 'c' + String(i).padStart(2, '0'), recorded_at: at(i) })), 'feature=feat&page=2');
  assert.strictEqual(cellsOf(last.html).length, 1);
  assert.ok(last.html.indexOf('>Next<') === -1 && last.html.indexOf('>Previous<') !== -1);
});

test('R3 AC1 AC10 the fake database breaks ties as the SQL does: rows by check name then id, features by name', async () => {
  const db = createFakeTestDb();
  results().wireGateCheckResults(db);
  await new Promise((r) => setImmediate(r));
  const id = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
  await results().saveResults([
    row({ id: id(3), actor: 'zed', check_id: 'same', recorded_at: at(5) }), row({ id: id(1), actor: 'amy', check_id: 'same', recorded_at: at(5) }),
    row({ id: id(2), actor: 'bob', check_id: 'same', recorded_at: at(5) }), row({ id: id(9), actor: 'first', check_id: 'a-earlier-name', recorded_at: at(5) }),
    row({ feature_slug: 'zeta', recorded_at: at(7) }), row({ feature_slug: 'alpha', recorded_at: at(7) }),
  ]);
  const detail = await open('feature=feat');
  const actors = cellsOf(detail.body).map((r) => /data-gr-cell="actor"[^>]*>[\s\S]*?<span class="gr-v">([^<]*)</.exec(r)[1]);
  assert.deepStrictEqual(actors, ['first', 'amy', 'bob', 'zed']);
  const list = await open('');
  const names = (list.body.match(/<a [^>]*data-gr-feature[^>]*>([^<]*)<\/a>/g) || []).map((a) => a.replace(/<[^>]*>/g, ''));
  assert.deepStrictEqual(names, ['alpha', 'zeta', 'feat']);
  results().setStore({ insert: async () => {}, select: async () => [], latestRuleFileHash: async () => null });
});

test('R4 AC17 a count that is not a number shows 0, and a numeric text count shows as a number', async () => {
  const pool = recordingPool((text) => (/COUNT\(\*\)/.test(text)
    ? { rows: [{ tenant_id: 't1', feature_slug: 'good', result_count: '12', last_recorded_at: at(2) }, { tenant_id: 't1', feature_slug: 'bad', result_count: 'abc', last_recorded_at: at(1) }] }
    : { rows: [] }));
  await realStore(pool);
  const list = await open('');
  const rows = cellsOf(list.body);
  assert.ok(/data-gr-cell="count"[^>]*>[\s\S]*?<span class="gr-v">12</.test(rows[0]));
  assert.ok(/data-gr-cell="count"[^>]*>[\s\S]*?<span class="gr-v">0</.test(rows[1]));
  results().setStore({ insert: async () => {}, select: async () => [], latestRuleFileHash: async () => null });
});

test('R5 AC16 the breadcrumb is Gates then Recorded check results, the last one marked', async () => {
  const { html } = await page([row()], '');
  assert.ok(/<span class="sw-crumb">Gates<\/span><span class="sw-crumb-sep">[^<]*<\/span><span class="sw-crumb sw-crumb--last">Recorded check results<\/span>/.test(html));
});

test('R6 AC8 AC9 the fake database lists only the tenant\'s features and honours the offset (30 features, a second organisation with newer ones)', async () => {
  const db = createFakeTestDb();
  results().wireGateCheckResults(db);
  await new Promise((r) => setImmediate(r));
  const mine = many(30, (i) => row({ feature_slug: 'mine' + String(i).padStart(2, '0'), recorded_at: at(i) }));
  const theirs = many(5, (i) => row({ tenant_id: 't2', feature_slug: 'theirs' + i, recorded_at: at(100 + i) }));
  await results().saveResults(mine.concat(theirs));
  const p1 = await open('');
  const names1 = (p1.body.match(/<a [^>]*data-gr-feature[^>]*>([^<]*)<\/a>/g) || []).map((a) => a.replace(/<[^>]*>/g, ''));
  assert.strictEqual(names1.length, 25);
  assert.ok(names1.every((n) => /^mine/.test(n)), 'no feature of the other organisation');
  assert.strictEqual(names1[0], 'mine29');
  const p2 = await open('page=2');
  const names2 = (p2.body.match(/<a [^>]*data-gr-feature[^>]*>([^<]*)<\/a>/g) || []).map((a) => a.replace(/<[^>]*>/g, ''));
  assert.deepStrictEqual(names2, ['mine04', 'mine03', 'mine02', 'mine01', 'mine00']);
  results().setStore({ insert: async () => {}, select: async () => [], latestRuleFileHash: async () => null });
});

test('R7 AC13 the failure log line carries neither the error message nor row data', async () => {
  const store = makeStore([]);
  store.selectPage = async () => { throw new Error('SECRET statement text'); };
  const lines = [];
  const saved = console.error;
  console.error = (...a) => lines.push(a.join(' '));
  try { await withStore(store, () => open('feature=feat')); } finally { console.error = saved; }
  assert.ok(lines.length >= 1);
  lines.forEach((l) => { assert.ok(l.indexOf('SECRET') === -1 && l.indexOf('statement') === -1 && l.indexOf('feat') === -1); });
});

// ── Runner ───────────────────────────────────────────────────────────────────
(async () => {
  const started = Date.now();
  let passed = 0; let failed = 0;
  const saved = console.log;
  for (const t of tests) {
    try {
      console.log = () => {};
      await t.fn();
      console.log = saved;
      passed += 1;
      console.log('  PASS ' + t.name);
    } catch (err) {
      console.log = saved;
      failed += 1;
      console.log('  FAIL ' + t.name + '\n       ' + String(err && err.message).split('\n').slice(0, 4).join('\n       '));
    }
  }
  console.log('\n' + passed + ' passed, ' + failed + ' failed, ' + tests.length + ' tests, ' + ((Date.now() - started) / 1000).toFixed(1) + ' seconds');
  process.exit(failed ? 1 : 0);
})();
