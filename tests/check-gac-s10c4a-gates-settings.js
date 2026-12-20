'use strict';
// check-gac-s10c4a-gates-settings.js
// gac-s10c4a: the gates view shows the organisation's settings beside the platform's, the rejections, the keys not recognised, the
// note, the high minimum notices, the last recorded rule file hash and the continuous integration note. The unit tests call the one
// exported builder buildSettingsView; the integration tests drive the real handleGetGates with doubles only at the three seams
// (resolver, platform floors, last recorded hash) and, for T30 and N1, the real resolver and cache with reader doubles.
// Plain Node, no framework. Writes nothing under tests/. Run: node tests/check-gac-s10c4a-gates-settings.js
// The nested runs of other check files (T40) are opt in: GAC_S10C4A_NESTED=1 (the suite runner runs those files itself).

process.env.NODE_ENV = process.env.NODE_ENV || 'test';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { journeyFixture } = require('./helpers/journey-fixture');

const root = path.resolve(__dirname, '..');
const P = (rel) => path.join(root, rel);
const norm = (s) => String(s).replace(/\r\n/g, '\n');
const read = (rel) => norm(fs.readFileSync(P(rel), 'utf8'));
const settingsMod = () => require(P('src/web-ui/modules/gates-settings.js'));
const gates = () => require(P('src/web-ui/routes/gates.js'));
const posthog = require(P('src/web-ui/modules/posthog-server.js'));
posthog.capture = () => {};
const { interpretTenantRules, hashRuleText } = require(P('src/enforcement/tenant-rules.js'));
const { loadPlatformFloors } = require(P('src/enforcement/platform-floors.js'));
const viewMemo = require(P('src/web-ui/modules/tenant-rules-view-memo.js'));

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ── Fixtures and helpers ─────────────────────────────────────────────────────
const CI_NOTE = 'Continuous integration only reports organisation rules on a pull request; it does not block the pull request.';
const LABELS = ['thresholds.acceptanceCriteriaMinimum', 'thresholds.givenWhenThenMinimum', 'modes.discovery', 'modes.benefit-metric', 'modes.definition', 'modes.test-plan', 'modes.definition-of-ready'];
const PLATFORM_VALUES = ['3', '3', 'warn', 'warn', 'warn', 'warn', 'block'];
const FLOORS_FAULT = "Platform fault: the platform's own floors file could not be read; the last resort values 3, 3 and block are in force.";
const MODES_FAULT = "Platform fault: the platform's own modes file could not be read; every stage is block.";
const CHANGED = 'The rule file changed since the last confirmation.';
const ALPHA = '11111111-1111-4111-8111-111111111111';
const OTHER_PRODUCT = '44444444-4444-4444-8444-444444444444';
const RECORDED_AT = '2026-12-19T10:00:00.000Z';
const HEX_A = 'a'.repeat(64);
const HEX_B = 'b'.repeat(64);
const REAL = loadPlatformFloors();
const fixtureText = (name) => read('tests/fixtures/' + name);

function decode(s) {
  return String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}
const textOf = (html) => decode(String(html).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());
// The visible text segments between tags, in order (each one a line of the page).
const segments = (html) => String(html).split(/<[^>]*>/).map((s) => decode(s).replace(/\s+/g, ' ').trim()).filter(Boolean);
const count = (hay, needle) => String(hay).split(needle).length - 1;

function resolvedFor(state, fields) {
  const f = fields || {};
  const base = {
    state, class: f.class === undefined ? null : f.class, reason: f.reason === undefined ? null : f.reason,
    hash: f.hash === undefined ? 'none' : f.hash, schemaVersion: f.schemaVersion === undefined ? null : f.schemaVersion,
    settings: f.settings === undefined ? null : f.settings, floors: REAL.floors, rejections: f.rejections || [], notRecognised: f.notRecognised || [],
    notices: f.notices || [], note: f.note === undefined ? null : f.note, readAt: 1, appliedToVerdict: false,
  };
  return base;
}
// The thirteen fields as the real resolver makes them for a file (the real interpreter does the interpreting).
function resolvedOf(text, extra) {
  const out = interpretTenantRules(text, REAL.floors, REAL.platformModes);
  const r = out.state === 'malformed'
    ? resolvedFor('malformed', { reason: out.notices[0] && out.notices[0].text, hash: out.hash })
    : resolvedFor('file', { settings: out.settings, rejections: out.rejections, notRecognised: out.notRecognised, notices: out.notices, hash: out.hash, schemaVersion: out.schemaVersion, note: out.note });
  return Object.assign(r, extra || {});
}
const fromFixture = (name) => resolvedOf(fixtureText(name));
const build = (args) => settingsMod().buildSettingsView(Object.assign({ platform: REAL }, args));

// Rows of the table: { label, platform, organisation (undefined without the column), force }.
function rowsOf(html) {
  const out = [];
  const re = /<tr[^>]*data-gv-row[^>]*>([\s\S]*?)<\/tr>/g;
  let m;
  while ((m = re.exec(html))) {
    const row = m[1];
    const label = /<th scope="row">([\s\S]*?)<\/th>/.exec(row);
    const plat = /<td data-gv-value="platform">([\s\S]*?)<\/td>/.exec(row);
    const org = /<td data-gv-value="organisation">([\s\S]*?)<\/td>/.exec(row);
    const val = (cell) => { const v = /<span class="gv-v">([\s\S]*?)<\/span>/.exec(cell); return v ? decode(v[1]) : null; };
    const force = org && /<span class="gv-force">([\s\S]*?)<\/span>/.exec(org[1]);
    out.push({ label: label && decode(label[1]), platform: plat && val(plat[1]), organisation: org ? val(org[1]) : undefined, force: force ? decode(force[1]) : null, raw: row });
  }
  return out;
}
const headings = (html) => { const out = []; const re = /<th scope="col">([\s\S]*?)<\/th>/g; let m; while ((m = re.exec(html))) out.push(decode(m[1])); return out; };
// The list items under a given h3 heading (up to the next heading or the end of its list), and the line after the list.
function listUnder(html, heading) {
  const at = html.indexOf('<h3>' + heading + '</h3>');
  if (at === -1) return null;
  const rest = html.slice(at + heading.length + 9);
  const ul = /^\s*<ul>([\s\S]*?)<\/ul>/.exec(rest);
  const items = []; const re = /<li>([\s\S]*?)<\/li>/g; let m;
  while (ul && (m = re.exec(ul[1]))) items.push(decode(m[1]));
  const tail = ul ? /^\s*<p class="gv-more">([\s\S]*?)<\/p>/.exec(rest.slice(ul[0].length)) : null;
  return { items, tail: tail ? decode(tail[1]) : null };
}
const alertTexts = (html) => { const out = []; const re = /<div class="gv-notice" role="alert"><p>([\s\S]*?)<\/p><\/div>/g; let m; while ((m = re.exec(html))) out.push(decode(m[1].replace(/<[^>]*>/g, ''))); return out; };
const hashLines = (html) => segments(html).filter((s) => /^(Last recorded hash|Hash now in force|No result recorded|The last recorded hash|The rule file changed)/.test(s));

// ── Integration helpers ──────────────────────────────────────────────────────
function makePool(lists) {
  return {
    query: async (sql, params) => {
      if (/product_id, name, repo_owner, repo_name/i.test(sql)) return { rows: (lists[params[0]] || []).slice() };
      return { rows: [] };
    },
  };
}
const LISTS = { t1: [{ product_id: ALPHA, name: 'Alpha', repo_owner: 'acme', repo_name: 'rules' }], t2: [{ product_id: OTHER_PRODUCT, name: 'Other', repo_owner: 'x', repo_name: 'y' }] };

async function pageFor(opts) {
  const o = opts || {};
  viewMemo.reset();
  const resolverCalls = []; const hashCalls = [];
  const resolverValue = o.resolver !== undefined ? o.resolver : resolvedOf(fixtureText('gac-s10c-tenant-rules-raised.json'));
  const deps = { mayConfirm: async () => true };
  if (!o.realResolver) {
    deps.resolveTenantRules = async (arg) => {
      resolverCalls.push(arg);
      if (typeof resolverValue === 'function') return resolverValue(arg);
      return resolverValue;
    };
  }
  if (o.platform !== undefined) deps.loadPlatformFloors = () => o.platform;
  if (!o.noHashSeam) {
    const hv = o.hash === undefined ? null : o.hash;
    deps.latestRuleFileHash = async (tenant, product) => {
      hashCalls.push([tenant, product]);
      if (typeof hv === 'function') return hv(tenant, product);
      if (hv instanceof Error) throw hv;
      return hv;
    };
  }
  Object.assign(deps, o.deps || {});
  const pool = o.pool === null ? null : (o.pool || makePool(o.lists || LISTS));
  const session = Object.assign({ userId: 'u1', login: 'alice', tenantId: 't1', accessToken: 'tok-CANARY', role: 'user', csrfToken: 'c' }, o.session || {});
  const req = journeyFixture({ session, query: o.query || {}, url: '/gates' });
  const res = { status: 0, headers: {}, body: '', writeHead(s, h) { this.status = s; this.headers = h || {}; }, end(b) { this.body = b || ''; } };
  await gates().handleGetGates(req, res, pool, deps);
  return { status: res.status, body: res.body, resolverCalls, hashCalls };
}
const settingsBlock = (body) => { const at = body.indexOf('data-gv="settings"'); return at === -1 ? '' : body.slice(at); };

// ── Unit tests: the builder ──────────────────────────────────────────────────
test('T1 one table, three headings, seven rows in order', () => {
  const html = build({ resolved: fromFixture('gac-s10c4a-rules-dor-warn.json'), hashRow: null });
  assert.strictEqual(count(html, '<table'), 1);
  assert.deepStrictEqual(headings(html), ['Setting', 'Platform', 'Your organisation']);
  const rows = rowsOf(html);
  assert.deepStrictEqual(rows.map((r) => r.label), LABELS);
  assert.deepStrictEqual(rows.map((r) => r.platform), PLATFORM_VALUES);
  rows.forEach((r) => { assert.strictEqual(count(r.raw, 'data-gv-value="platform"'), 1); assert.strictEqual(count(r.raw, 'data-gv-value="organisation"'), 1); });
  assert.strictEqual(count(html, 'data-gv="settings"'), 1);
  assert.ok(html.indexOf('data-gv="settings"') < html.indexOf('<table'));
});

test('T2 raised fixture: thresholds in force for the organisation, every mode the platform', () => {
  const rows = rowsOf(build({ resolved: fromFixture('gac-s10c-tenant-rules-raised.json'), hashRow: null }));
  [0, 1].forEach((i) => { assert.strictEqual(rows[i].platform, '3'); assert.strictEqual(rows[i].organisation, '4'); assert.strictEqual(rows[i].force, 'In force: your organisation'); });
  for (let i = 2; i < 7; i++) { assert.strictEqual(rows[i].organisation, rows[i].platform); assert.strictEqual(rows[i].force, 'In force: platform'); }
});

test('T3 dor-warn fixture: discovery block is the organisation, the rejected warn is not', () => {
  const rows = rowsOf(build({ resolved: fromFixture('gac-s10c4a-rules-dor-warn.json'), hashRow: null }));
  assert.deepStrictEqual([rows[2].platform, rows[2].organisation, rows[2].force], ['warn', 'block', 'In force: your organisation']);
  assert.deepStrictEqual([rows[6].platform, rows[6].organisation, rows[6].force], ['block', 'block', 'In force: platform']);
  [0, 1].forEach((i) => assert.deepStrictEqual([rows[i].platform, rows[i].organisation, rows[i].force], ['3', '3', 'In force: platform']));
});

test('T4 in force means the effective value differs from the platform value', () => {
  const equal = rowsOf(build({ resolved: resolvedOf('{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":3}}'), hashRow: null }));
  assert.deepStrictEqual([equal[0].platform, equal[0].organisation, equal[0].force], ['3', '3', 'In force: platform']);
  const rejected = rowsOf(build({ resolved: fromFixture('gac-s10c4a-rules-dor-warn.json'), hashRow: null }));
  assert.strictEqual(rejected[6].force, 'In force: platform');
});

test('T5 the rejection line', () => {
  const list = listUnder(build({ resolved: fromFixture('gac-s10c4a-rules-dor-warn.json'), hashRow: null }), 'Rejected');
  assert.deepStrictEqual(list.items, ['modes.definition-of-ready: warn is weaker than the platform mode block']);
  const none = build({ resolved: fromFixture('gac-s10c-tenant-rules-raised.json'), hashRow: null });
  assert.strictEqual(none.indexOf('Rejected'), -1);
});

test('T6 the gac-s10a1 rejection and the rejected value not in force', () => {
  const html = build({ resolved: fromFixture('gac-s10a1-gwt-above-criteria.json'), hashRow: null });
  assert.deepStrictEqual(listUnder(html, 'Rejected').items, ['thresholds.givenWhenThenMinimum: 5 is above the acceptance criteria minimum of 4, so no story could meet it']);
  const rows = rowsOf(html);
  assert.deepStrictEqual([rows[1].platform, rows[1].organisation, rows[1].force], ['3', '3', 'In force: platform']);
  assert.deepStrictEqual([rows[0].platform, rows[0].organisation, rows[0].force], ['3', '4', 'In force: your organisation']);
});

test('T7 not recognised keys', () => {
  const html = build({ resolved: fromFixture('gac-s10c4a-rules-unknown-keys.json'), hashRow: null });
  const list = listUnder(html, 'Not recognised');
  assert.deepStrictEqual(list.items, ['foo', 'thresholds.foo', 'modes.deploy']);
  assert.strictEqual(list.tail, null);
  assert.strictEqual(html.indexOf('more not shown'), -1);
  assert.strictEqual(build({ resolved: fromFixture('gac-s10c-tenant-rules-raised.json'), hashRow: null }).indexOf('Not recognised'), -1);
});

const manyKeys = (n, len) => Array.from({ length: n }, (_, i) => ('k' + String(i + 1).padStart(2, '0')).padEnd(len, 'a'));
const withUnknown = (keys) => resolvedFor('file', { settings: interpretTenantRules(null, REAL.floors, REAL.platformModes).settings, notRecognised: keys, hash: HEX_A });

test('T8 thirty keys of 200 characters: 20 shown, each cut to 100, the rest counted', () => {
  const keys = manyKeys(30, 200);
  const list = listUnder(build({ resolved: withUnknown(keys), hashRow: null }), 'Not recognised');
  assert.strictEqual(list.items.length, 20);
  list.items.forEach((t, i) => { assert.strictEqual(Array.from(t).length, 100); assert.strictEqual(t, Array.from(keys[i]).slice(0, 100).join('')); });
  assert.strictEqual(list.tail, 'and 10 more not shown');
});

test('T9 the edges of the cap and the cut by code point', () => {
  const tail = (n) => listUnder(build({ resolved: withUnknown(manyKeys(n, 3)), hashRow: null }), 'Not recognised');
  assert.strictEqual(tail(20).items.length, 20); assert.strictEqual(tail(20).tail, null);
  assert.strictEqual(tail(21).items.length, 20); assert.strictEqual(tail(21).tail, 'and 1 more not shown');
  assert.strictEqual(tail(25).tail, 'and 5 more not shown');
  const hundred = 'h'.repeat(100); const over = 'o'.repeat(101);
  const cut = listUnder(build({ resolved: withUnknown([hundred, over]), hashRow: null }), 'Not recognised').items;
  assert.strictEqual(cut[0], hundred); assert.strictEqual(cut[1], 'o'.repeat(100));
  const astral = Array.from({ length: 21 }, (_, i) => String.fromCodePoint(0x1F600 + (i % 5)).repeat(200));
  const out = listUnder(build({ resolved: withUnknown(astral), hashRow: null }), 'Not recognised');
  assert.strictEqual(out.items.length, 20);
  out.items.forEach((t) => { assert.strictEqual(Array.from(t).length, 100); assert.strictEqual(t.length, 200); assert.ok(!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(t)); });
  assert.strictEqual(out.tail, 'and 1 more not shown');
});

test('T10 the note is shown escaped and equals the input after unescaping', () => {
  const resolved = fromFixture('gac-s10c4a-rules-note.json');
  assert.strictEqual(Array.from(resolved.note).length, 500);
  const html = build({ resolved, hashRow: null });
  const at = html.indexOf('<h3>Note from your organisation</h3>');
  assert.ok(at !== -1);
  const block = /<h3>Note from your organisation<\/h3>\s*<p class="gv-note">([\s\S]*?)<\/p>/.exec(html);
  assert.ok(block, 'note paragraph');
  assert.ok(block[1].indexOf('&lt;i&gt;&amp;&quot;&#x27;&lt;/i&gt;') === 0);
  assert.strictEqual(block[1].indexOf('<i>'), -1);
  assert.strictEqual(decode(block[1]), resolved.note);
});

test('T11 no note, no heading', () => {
  assert.strictEqual(build({ resolved: fromFixture('gac-s10c-tenant-rules-raised.json'), hashRow: null }).indexOf('Note from your organisation'), -1);
});

const NOTICE_CRIT = (n) => 'Stories need ' + n + ' acceptance criteria to pass, and stories with fewer will fail';
const NOTICE_GWT = (n) => 'Stories need ' + n + ' Given/When/Then criteria to pass, and stories with fewer will fail';

test('T12 two separate high minimum notices at 10', () => {
  const alerts = alertTexts(build({ resolved: fromFixture('gac-s10c4a-rules-high.json'), hashRow: null }));
  assert.deepStrictEqual(alerts, [NOTICE_CRIT(10), NOTICE_GWT(10)]);
});

test('T13 below 10 neither; only the criteria minimum at 10 gives only the first', () => {
  [fromFixture('gac-s10c-tenant-rules-raised.json'), resolvedOf('{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":9,"givenWhenThenMinimum":9}}')].forEach((r) => {
    const html = build({ resolved: r, hashRow: null });
    assert.strictEqual(html.indexOf('Stories need'), -1);
    assert.deepStrictEqual(alertTexts(html), []);
  });
  const one = resolvedOf('{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":10}}');
  assert.deepStrictEqual(alertTexts(build({ resolved: one, hashRow: null })), [NOTICE_CRIT(10)]);
  const eleven = resolvedOf('{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":12,"givenWhenThenMinimum":11}}');
  assert.deepStrictEqual(alertTexts(build({ resolved: eleven, hashRow: null })), [NOTICE_CRIT(12), NOTICE_GWT(11)]);
});

const platformSettings = () => interpretTenantRules(null, REAL.floors, REAL.platformModes).settings;
const STATES = () => [
  ['unreadable', resolvedFor('unreadable', { class: 'timeout' })],
  ['malformed', resolvedFor('malformed', { reason: 'the file holds a duplicate key' })],
  ['no-file', resolvedFor('no-file', { settings: platformSettings() })],
  ['no-repository', resolvedFor('no-repository', { settings: platformSettings() })],
  ['not-read-test-mode', resolvedFor('not-read-test-mode', { settings: platformSettings() })],
  ['unknown', resolvedFor('surprise', { settings: platformSettings() })],
  ['null', null],
];

test('T14 the states with no organisation column ship the platform-only table', () => {
  STATES().forEach(([name, resolved]) => {
    const html = build({ resolved, hashRow: null });
    assert.strictEqual(count(html, '<table'), 1, name);
    assert.deepStrictEqual(headings(html), ['Setting', 'Platform'], name);
    const rows = rowsOf(html);
    assert.deepStrictEqual(rows.map((r) => r.label), LABELS, name);
    assert.deepStrictEqual(rows.map((r) => r.platform), PLATFORM_VALUES, name);
    // gac-s10c4b: the lead line of an unreadable state names "Your organisation's file", so the heading and the cell label are what must be absent.
    assert.strictEqual(html.indexOf('>Your organisation<'), -1, name);
    assert.strictEqual(html.indexOf('Your organisation:'), -1, name);
    assert.strictEqual(html.indexOf('data-gv-value="organisation"'), -1, name);
    assert.strictEqual(html.indexOf('In force:'), -1, name);
    ['Rejected', 'Not recognised', 'Note from your organisation'].forEach((h) => assert.strictEqual(html.indexOf(h), -1, name + ' ' + h));
  });
});

test('T15 the continuous integration note once in every state', () => {
  const inputs = STATES().map(([n, r]) => [n, { resolved: r, hashRow: null }]).concat([
    ['raised', { resolved: fromFixture('gac-s10c-tenant-rules-raised.json'), hashRow: null }],
    ['high', { resolved: fromFixture('gac-s10c4a-rules-high.json'), hashRow: null }],
    ['hash-error', { resolved: fromFixture('gac-s10c-tenant-rules-raised.json'), hashError: true }],
    ['no-product', { resolved: null }],
  ]);
  inputs.forEach(([name, args]) => {
    const html = build(args);
    assert.strictEqual(count(decode(html), CI_NOTE), 1, name);
    if (html.indexOf('</table>') !== -1) assert.ok(html.indexOf(decode(CI_NOTE)) > html.indexOf('</table>'), name + ' after the table');
  });
});

test('T16 the platform fault blocks, in usable and unusable states', () => {
  const faulty = { floors: REAL.floors, platformModes: REAL.platformModes, notices: [
    { kind: 'floors-unreadable', text: "the platform's own floors file could not be read; the last resort values 3, 3 and block are in force" },
    { kind: 'modes-unreadable', text: "the platform's own modes file could not be read; every stage is block" }] };
  [fromFixture('gac-s10c-tenant-rules-raised.json'), resolvedFor('unreadable', { class: 'timeout' }), null].forEach((resolved) => {
    const alerts = alertTexts(build({ resolved, platform: faulty, hashRow: null }));
    assert.deepStrictEqual(alerts, [FLOORS_FAULT, MODES_FAULT]);
    const clean = build({ resolved, platform: REAL, hashRow: null });
    assert.strictEqual(clean.indexOf('Platform fault'), -1);
  });
});

test('T17 no recorded row', () => {
  const html = build({ resolved: fromFixture('gac-s10c-tenant-rules-raised.json'), hashRow: null });
  assert.strictEqual(rowsOf(html).length, 7);
  assert.deepStrictEqual(hashLines(html), ['No result recorded for this product yet']);
});

const RAISED = () => fromFixture('gac-s10c-tenant-rules-raised.json');

test('T18 the stored hash equals the file in force', () => {
  const r = RAISED();
  const html = build({ resolved: r, hashRow: { hash: r.hash, recordedAt: RECORDED_AT } });
  assert.deepStrictEqual(hashLines(html), ['Last recorded hash: ' + r.hash + ', recorded ' + RECORDED_AT]);
  assert.strictEqual(html.indexOf(CHANGED), -1); assert.strictEqual(html.indexOf('Hash now in force'), -1);
});

test('T19 the stored hash differs: notice and both hashes with both labels', () => {
  const r = RAISED();
  const lines = hashLines(build({ resolved: r, hashRow: { hash: HEX_A, recordedAt: RECORDED_AT } }));
  assert.deepStrictEqual(lines, [CHANGED, 'Last recorded hash: ' + HEX_A + ', recorded ' + RECORDED_AT, 'Hash now in force: ' + r.hash]);
});

test('T20 a null recorded hash is labelled and not compared', () => {
  const html = build({ resolved: RAISED(), hashRow: { hash: null, recordedAt: RECORDED_AT } });
  assert.deepStrictEqual(hashLines(html), ['Last recorded hash: recorded before rule files existed']);
  assert.strictEqual(html.indexOf('null'), -1); assert.strictEqual(html.indexOf(CHANGED), -1); assert.strictEqual(html.indexOf('Hash now in force'), -1);
});

test('T21 a recorded none is compared', () => {
  const r = RAISED();
  const first = hashLines(build({ resolved: r, hashRow: { hash: 'none', recordedAt: RECORDED_AT } }));
  assert.deepStrictEqual(first, [CHANGED, 'Last recorded hash: none, recorded ' + RECORDED_AT, 'Hash now in force: ' + r.hash]);
  const noFile = resolvedFor('no-file', { settings: platformSettings() });
  assert.deepStrictEqual(hashLines(build({ resolved: noFile, hashRow: { hash: 'none', recordedAt: RECORDED_AT } })), ['Last recorded hash: none, recorded ' + RECORDED_AT]);
  assert.deepStrictEqual(hashLines(build({ resolved: noFile, hashRow: { hash: HEX_A, recordedAt: RECORDED_AT } })), [CHANGED, 'Last recorded hash: ' + HEX_A + ', recorded ' + RECORDED_AT, 'Hash now in force: none']);
});

test('T22 no comparison without a usable file', () => {
  const row = { hash: HEX_A, recordedAt: RECORDED_AT };
  const want = ['Last recorded hash: ' + HEX_A + ', recorded ' + RECORDED_AT];
  [resolvedFor('unreadable', { class: 'timeout' }), resolvedFor('no-repository', { settings: platformSettings() }),
    resolvedFor('not-read-test-mode', { settings: platformSettings() }), resolvedFor('malformed', { reason: 'the file is over 1 MB and cannot be read', hash: 'none' }),
    resolvedFor('surprise', { hash: HEX_B }), null].forEach((resolved) => {
    const html = build({ resolved, hashRow: row });
    assert.deepStrictEqual(hashLines(html), want, JSON.stringify(resolved && resolved.state));
    assert.strictEqual(html.indexOf(CHANGED), -1); assert.strictEqual(html.indexOf('Hash now in force'), -1);
  });
  const read = resolvedFor('malformed', { reason: 'the file holds a duplicate key', hash: HEX_B });
  assert.deepStrictEqual(hashLines(build({ resolved: read, hashRow: row })), [CHANGED, want[0], 'Hash now in force: ' + HEX_B]);
});

test('T23 the hash query threw', () => {
  const html = build({ resolved: RAISED(), hashError: true });
  assert.strictEqual(rowsOf(html).length, 7);
  assert.deepStrictEqual(hashLines(html), ['The last recorded hash could not be read.']);
  assert.strictEqual(count(decode(html), CI_NOTE), 1);
  assert.ok(!/Error|stack|at .*\.js/.test(textOf(html)));
});

test('T24 the markup: text headings and labels in reading order, hooks, no content rule', () => {
  const mod = settingsMod();
  const html = build({ resolved: RAISED(), hashRow: null });
  assert.deepStrictEqual(headings(html), ['Setting', 'Platform', 'Your organisation']);
  rowsOf(html).forEach((r) => {
    const p = r.raw.indexOf('<span>Platform:</span>'); const o = r.raw.indexOf('<span>Your organisation:</span>');
    assert.ok(p !== -1 && o !== -1 && p < o, 'labels in the row, platform first: ' + r.label);
    assert.ok(r.raw.indexOf('class="gv-v"', p) > p && r.raw.indexOf('class="gv-v"', p) < o, 'platform value follows its label');
    assert.ok(/In force: (your organisation|platform)/.test(r.raw));
  });
  assert.strictEqual(count(html, 'data-gv-row'), 7);
  const css = mod.SETTINGS_CSS;
  assert.strictEqual(typeof css, 'string');
  assert.ok(!/content\s*:/.test(css), 'no CSS content');
  assert.ok(!/::?(before|after)/.test(css));
  assert.ok(/clip/.test(css) && !/display\s*:\s*none/.test(css), 'visually hidden by a clip rule, never display none');
  assert.ok(/max-width\s*:\s*768px|min-width\s*:\s*769px/.test(css));
  assert.ok(!/#[0-9a-fA-F]{3,8}\b|rgb\(|hsl\(/i.test(css));
  const high = build({ resolved: fromFixture('gac-s10c4a-rules-high.json'), hashRow: null });
  assert.ok(count(high, 'role="alert"') >= 2);
});

test('T25 no product: no hash line', () => {
  const html = build({ resolved: null });
  assert.deepStrictEqual(hashLines(html), []);
  assert.strictEqual(count(decode(html), CI_NOTE), 1);
  assert.deepStrictEqual(headings(html), ['Setting', 'Platform']);
  assert.deepStrictEqual(hashLines(build({ resolved: null, hashRow: undefined, hashError: false })), []);
});

// ── Integration tests: the real handler ─────────────────────────────────────
test('T26 the settings block in place on the page', async () => {
  const r = await pageFor({ resolver: fromFixture('gac-s10c4a-rules-dor-warn.json') });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(count(r.body, 'data-gv="settings"'), 1);
  const at = r.body.indexOf('data-gv="settings"');
  const legend = r.body.indexOf('class="gv-legend"');
  assert.ok(legend > at, 'before the legend');
  assert.ok(r.body.indexOf('<svg', legend) > at && r.body.indexOf('Stages in order') > at);
  const gv = r.body.indexOf('<div class="gv">');
  assert.ok(gv !== -1 && gv < at);
  const between = r.body.slice(gv + 1, r.body.lastIndexOf('<', at));
  assert.strictEqual(count(between, '<div') - count(between, '</div>'), 0, 'nearest ancestor is div.gv');
  assert.ok(r.body.indexOf('</div>', r.body.indexOf('</table>', at)) < legend);
  const block = settingsBlock(r.body);
  const rows = rowsOf(block);
  assert.deepStrictEqual([rows[2].organisation, rows[2].force, rows[6].organisation, rows[6].force], ['block', 'In force: your organisation', 'block', 'In force: platform']);
  assert.deepStrictEqual(listUnder(block, 'Rejected').items, ['modes.definition-of-ready: warn is weaker than the platform mode block']);
});

test('T27 the platform column is read from the floors seam', async () => {
  const platform = { floors: { acceptanceCriteriaMinimum: 5, givenWhenThenMinimum: 6 }, platformModes: { discovery: 'block', 'benefit-metric': 'warn', definition: 'warn', 'test-plan': 'warn', 'definition-of-ready': 'block' }, notices: [] };
  const resolver = resolvedFor('file', { hash: HEX_A, settings: { acceptanceCriteriaMinimum: 7, givenWhenThenMinimum: 6, modes: { discovery: 'block', 'benefit-metric': 'warn', definition: 'warn', 'test-plan': 'warn', 'definition-of-ready': 'block' } } });
  const r = await pageFor({ platform, resolver });
  const rows = rowsOf(settingsBlock(r.body));
  assert.deepStrictEqual(rows.map((x) => x.platform), ['5', '6', 'block', 'warn', 'warn', 'warn', 'block']);
  assert.deepStrictEqual(rows.map((x) => x.organisation), ['7', '6', 'block', 'warn', 'warn', 'warn', 'block']);
  assert.deepStrictEqual([rows[0].force, rows[1].force, rows[2].force], ['In force: your organisation', 'In force: platform', 'In force: platform']);
});

test('T28 one resolver call per page, with the viewer own identity', async () => {
  const r = await pageFor({});
  assert.strictEqual(r.resolverCalls.length, 1);
  const a = r.resolverCalls[0];
  assert.strictEqual(a.productId, ALPHA); assert.strictEqual(a.login, 'alice'); assert.strictEqual(a.token, 'tok-CANARY'); assert.strictEqual(a.sessionTenantId, 't1');
  assert.ok(a.journeyTenantId === null || a.journeyTenantId === undefined);
  assert.deepStrictEqual(r.hashCalls, [['t1', ALPHA]]);
});

test('T29 two organisations, two views', async () => {
  const lists = { t1: LISTS.t1, t2: LISTS.t2 };
  const files = {
    t1: resolvedOf('{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":4,"givenWhenThenMinimum":4},"note":"NOTE-ONE-t1"}'),
    t2: resolvedOf('{"schemaVersion":1,"modes":{"discovery":"block","definition-of-ready":"warn"},"note":"NOTE-TWO-t2"}'),
  };
  const resolver = (arg) => { if (!files[arg.sessionTenantId]) throw new Error('unexpected tenant'); return files[arg.sessionTenantId]; };
  const one = await pageFor({ lists, resolver });
  const two = await pageFor({ lists, resolver, session: { tenantId: 't2' } });
  const b1 = settingsBlock(one.body); const b2 = settingsBlock(two.body);
  assert.deepStrictEqual(rowsOf(b1).map((x) => x.organisation), ['4', '4', 'warn', 'warn', 'warn', 'warn', 'block']);
  assert.deepStrictEqual(rowsOf(b2).map((x) => x.organisation), ['3', '3', 'block', 'warn', 'warn', 'warn', 'block']);
  assert.ok(b1.indexOf('NOTE-ONE-t1') !== -1 && b1.indexOf('NOTE-TWO-t2') === -1 && b1.indexOf('Rejected') === -1);
  assert.ok(b2.indexOf('NOTE-TWO-t2') !== -1 && b2.indexOf('NOTE-ONE-t1') === -1 && b2.indexOf('modes.definition-of-ready: warn is weaker') !== -1);
  assert.strictEqual(one.resolverCalls.length, 1); assert.strictEqual(two.resolverCalls.length, 1);
  assert.deepStrictEqual(two.hashCalls, [['t2', OTHER_PRODUCT]]);
});

function realWorld() {
  const { createFakeTestDb } = require(P('src/web-ui/adapters/fake-test-db.js'));
  return createFakeTestDb();
}

test('T30 a person whose own reachability check fails sees no colleague text', async () => {
  const reader = require(P('src/web-ui/adapters/tenant-rules-reader.js'));
  const cache = require(P('src/web-ui/modules/tenant-rules-cache.js'));
  const db = realWorld();
  const ins = await db.query('INSERT INTO products (tenant_id, name) VALUES ($1, $2)', ['t1', 'Real', null, null, null, null, null, null, 'u1']);
  const pid = ins.rows[0].product_id;
  await db.query('UPDATE products SET repo_provider = $1, repo_owner = $2, repo_name = $3 WHERE product_id = $4', ['github', 'acme', 'rules', pid]);
  const text = '{"schemaVersion":1,"modes":{"definition-of-ready":"warn"},"note":"NOTE-CANARY-7f3a"}';
  try {
    cache.resetRulesCache();
    reader.setReadTenantRulesFile(async () => ({ outcome: 'text', text }));
    reader.setCheckRepositoryReadable(async (a) => (a.token === 'tok-bob' ? { outcome: 'unreadable', class: 'repository-not-visible' } : { outcome: 'readable' }));
    const alice = await pageFor({ pool: db, realResolver: true, session: { login: 'alice', accessToken: 'tok-alice' } });
    assert.ok(alice.body.indexOf('NOTE-CANARY-7f3a') !== -1);
    assert.ok(alice.body.indexOf('data-gv-value="organisation"') !== -1);
    assert.ok(alice.body.indexOf('modes.definition-of-ready: warn is weaker than the platform mode block') !== -1);
    const bob = await pageFor({ pool: db, realResolver: true, session: { login: 'bob', accessToken: 'tok-bob' } });
    assert.strictEqual(bob.status, 200);
    assert.ok(bob.body.indexOf('Could not read:') !== -1);
    ['NOTE-CANARY-7f3a', 'data-gv-value="organisation"', 'Rejected', 'In force: your organisation'].forEach((s) => assert.strictEqual(bob.body.indexOf(s), -1, s));
  } finally {
    reader.setReadTenantRulesFile(null); reader.setCheckRepositoryReadable(null); cache.resetRulesCache();
  }
});

test('T31 the hash line through the page, equal and different', async () => {
  const lf = fixtureText('gac-s10c-tenant-rules-raised.json');
  const crlf = lf.replace(/\n/g, '\r\n');
  const same = await pageFor({ resolver: resolvedOf(crlf), hash: { hash: hashRuleText(lf), recordedAt: RECORDED_AT } });
  assert.deepStrictEqual(hashLines(settingsBlock(same.body)), ['Last recorded hash: ' + hashRuleText(lf) + ', recorded ' + RECORDED_AT]);
  assert.strictEqual(same.body.indexOf(CHANGED), -1);
  const diff = await pageFor({ resolver: resolvedOf(crlf), hash: { hash: HEX_A, recordedAt: RECORDED_AT } });
  assert.deepStrictEqual(hashLines(settingsBlock(diff.body)), [CHANGED, 'Last recorded hash: ' + HEX_A + ', recorded ' + RECORDED_AT, 'Hash now in force: ' + hashRuleText(lf)]);
  assert.strictEqual(same.hashCalls.length, 1); assert.deepStrictEqual(diff.hashCalls, [['t1', ALPHA]]);
});

test('T32 the hash query throws: status 200, settings and note, no error text', async () => {
  const r = await pageFor({ hash: new Error('SECRET-DB-MESSAGE') });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(rowsOf(settingsBlock(r.body)).length, 7);
  assert.strictEqual(count(decode(r.body), CI_NOTE), 1);
  assert.deepStrictEqual(hashLines(settingsBlock(r.body)), ['The last recorded hash could not be read.']);
  assert.strictEqual(r.body.indexOf('SECRET-DB-MESSAGE'), -1);
  assert.ok(!/Error: |\n\s+at /.test(r.body));
});

test('T33 an organisation that never confirmed a stage', async () => {
  const r = await pageFor({ hash: null });
  assert.strictEqual(rowsOf(settingsBlock(r.body)).length, 7);
  assert.deepStrictEqual(headings(settingsBlock(r.body)), ['Setting', 'Platform', 'Your organisation']);
  assert.deepStrictEqual(hashLines(settingsBlock(r.body)), ['No result recorded for this product yet']);
});

test('T34 the continuous integration note on every page, once', async () => {
  const cases = [
    ['readable', {}], ['no-repository', { resolver: { state: 'no-repository' } }], ['unreadable', { resolver: { state: 'unreadable', class: 'timeout' } }],
    ['malformed', { resolver: { state: 'malformed', reason: 'bad' } }], ['resolver throws', { resolver: () => { throw new Error('x'); } }],
    ['no product with repo', { lists: { t1: [{ product_id: ALPHA, name: 'Alpha', repo_owner: null, repo_name: null }] } }],
    ['no pool', { pool: null }],
  ];
  for (const [name, o] of cases) {
    const r = await pageFor(o);
    assert.strictEqual(r.status, 200, name);
    assert.strictEqual(count(decode(r.body), CI_NOTE), 1, name);
  }
  const none = await pageFor({ lists: { t1: [{ product_id: ALPHA, name: 'Alpha', repo_owner: null, repo_name: null }] } });
  assert.strictEqual(none.resolverCalls.length, 0); assert.strictEqual(none.hashCalls.length, 0);
  assert.deepStrictEqual(hashLines(settingsBlock(none.body)), []);
  assert.deepStrictEqual(headings(settingsBlock(none.body)), ['Setting', 'Platform']);
});

test('T35 hostile and large text is escaped and the token is absent', async () => {
  const hostile = resolvedOf('{"schemaVersion":1,"hostileKey<img src=x onerror=1>":1,"modes":{"discovery":"<script>alert(1)</script>"}}');
  const r = await pageFor({ resolver: hostile });
  assert.strictEqual(r.body.indexOf('<img src=x'), -1);
  assert.strictEqual(r.body.indexOf('<script>alert'), -1);
  assert.ok(r.body.indexOf('&lt;img src=x onerror=1&gt;') !== -1 && r.body.indexOf('&lt;script&gt;alert(1)&lt;/script&gt;') !== -1);
  const keys = await pageFor({ resolver: fromFixture('gac-s10c4a-rules-unknown-keys.json') });
  assert.deepStrictEqual(listUnder(settingsBlock(keys.body), 'Not recognised').items, ['foo', 'thresholds.foo', 'modes.deploy']);
  const note = await pageFor({ resolver: fromFixture('gac-s10c4a-rules-note.json') });
  assert.ok(note.body.indexOf('&lt;i&gt;&amp;&quot;&#x27;&lt;/i&gt;&lt;i&gt;') !== -1);
  assert.strictEqual(settingsBlock(note.body).indexOf('<i>'), -1);
  [r, keys, note].forEach((p) => assert.strictEqual(p.body.indexOf('tok-CANARY'), -1));
});

test('T36 no false change after an outage', async () => {
  const row = { hash: HEX_A, recordedAt: RECORDED_AT };
  for (const resolver of [{ state: 'unreadable', class: 'timeout' }, { state: 'no-repository' }, resolvedFor('malformed', { reason: 'the file is over 1 MB and cannot be read', hash: 'none' })]) {
    const r = await pageFor({ resolver, hash: row });
    assert.deepStrictEqual(hashLines(settingsBlock(r.body)), ['Last recorded hash: ' + HEX_A + ', recorded ' + RECORDED_AT], resolver.state);
    assert.strictEqual(r.body.indexOf(CHANGED), -1); assert.strictEqual(r.body.indexOf('Hash now in force'), -1);
  }
});

// ── Hygiene and regression ──────────────────────────────────────────────────
test('T37 design tokens: no colour outside the palette in the changed files', () => {
  const { extractDesignTokens, scanFileForNonTokenColors } = require(P('scripts/check-design-tokens.js'));
  const tokens = extractDesignTokens(P('artefacts/2026-09-18-design-system-adoption/reference/DESIGN.md'));
  ['src/web-ui/modules/gates-settings.js', 'src/web-ui/routes/gates.js'].forEach((f) => {
    assert.ok(fs.existsSync(P(f)), f);
    assert.deepStrictEqual(scanFileForNonTokenColors(P(f), tokens), [], f);
  });
});

test('T38 fixtures and the platform values they depend on', () => {
  const pf = JSON.parse(read('governance/platform-floors.json')); const modes = JSON.parse(read('governance/check-modes.json'));
  assert.deepStrictEqual([pf.acceptanceCriteriaMinimum, pf.givenWhenThenMinimum], [3, 3]);
  assert.deepStrictEqual(modes.stages, { discovery: 'warn', 'benefit-metric': 'warn', definition: 'warn', 'test-plan': 'warn', 'definition-of-ready': 'block' });
  const interpret = (name) => interpretTenantRules(fixtureText(name), REAL.floors, REAL.platformModes);
  const all = ['gac-s10c-tenant-rules-raised.json', 'gac-s10a1-gwt-above-criteria.json', 'gac-s10c4a-rules-dor-warn.json', 'gac-s10c4a-rules-unknown-keys.json', 'gac-s10c4a-rules-high.json', 'gac-s10c4a-rules-note.json'];
  all.forEach((n) => { const o = interpret(n); assert.strictEqual(o.state, 'file', n); assert.strictEqual(hashRuleText(fixtureText(n).replace(/\n/g, '\r\n')), o.hash, n + ' CRLF hash'); });
  const m = (o) => Object.assign({ acceptanceCriteriaMinimum: o.settings.acceptanceCriteriaMinimum, givenWhenThenMinimum: o.settings.givenWhenThenMinimum }, o.settings.modes);
  assert.deepStrictEqual(m(interpret(all[0])), { acceptanceCriteriaMinimum: 4, givenWhenThenMinimum: 4, discovery: 'warn', 'benefit-metric': 'warn', definition: 'warn', 'test-plan': 'warn', 'definition-of-ready': 'block' });
  const g = interpret(all[1]);
  assert.deepStrictEqual([g.settings.acceptanceCriteriaMinimum, g.settings.givenWhenThenMinimum], [4, 3]);
  assert.deepStrictEqual(g.rejections.map((r) => [r.setting, r.given, r.floor, r.reason]), [['thresholds.givenWhenThenMinimum', 5, 4, 'is above the acceptance criteria minimum of 4, so no story could meet it']]);
  const d = interpret(all[2]);
  assert.strictEqual(d.settings.modes.discovery, 'block'); assert.strictEqual(d.settings.modes['definition-of-ready'], 'block');
  assert.deepStrictEqual(d.rejections.map((r) => [r.setting, r.given, r.floor, r.reason]), [['modes.definition-of-ready', 'warn', 'block', 'is weaker than the platform mode block']]);
  assert.deepStrictEqual(interpret(all[3]).notRecognised, ['foo', 'thresholds.foo', 'modes.deploy']);
  assert.deepStrictEqual([interpret(all[4]).settings.acceptanceCriteriaMinimum, interpret(all[4]).settings.givenWhenThenMinimum], [10, 10]);
  const note = interpret(all[5]).note;
  assert.strictEqual(Array.from(note).length, 500); assert.strictEqual(note, '<i>&"\'</i>'.repeat(50));
  assert.deepStrictEqual(JSON.parse(fixtureText(all[2])), { schemaVersion: 1, modes: { discovery: 'block', 'definition-of-ready': 'warn' } });
});

test('T39 the check list script still passes', () => {
  const r = spawnSync(process.execPath, [P('scripts/check-gate-list.js')], { cwd: root, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.ok(/^\[check-gate-list\] OK\b/.test(String(r.stdout).trim().split(/\r?\n/).pop()), 'last line is the OK line');
});

test('T40 the gates view and panel tests still pass (opt in: GAC_S10C4A_NESTED=1)', () => {
  if (process.env.GAC_S10C4A_NESTED !== '1') return;
  ['tests/check-gac-s2-gates-view.js', 'tests/check-gac-s3-gate-panel.js', 'tests/check-gac-s10b2b1-gates-view-notices.js'].forEach((f) => {
    const r = spawnSync(process.execPath, [P(f)], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    assert.strictEqual(r.status, 0, f + '\n' + String(r.stdout).split('\n').filter((l) => /FAIL/.test(l)).join('\n'));
  });
});

test('T41 the module interprets nothing, and the route calls the one builder once', () => {
  const m = read('src/web-ui/modules/gates-settings.js'); const g = read('src/web-ui/routes/gates.js');
  assert.strictEqual(typeof settingsMod().buildSettingsView, 'function');
  ['interpretTenantRules(', 'hashRuleText(', 'crypto'].forEach((s) => assert.strictEqual(m.indexOf(s), -1, s));
  assert.ok(/require\([^)]*html-shell/.test(m) && /escHtml/.test(m));
  assert.strictEqual(count(g, 'buildSettingsView('), 1);
  assert.strictEqual(count(g, 'readRulesForView('), 2, 'the definition and one call');
  assert.ok(/gates-settings/.test(g));
});

test('T42 the token field name and no session access in the module', () => {
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((acc, e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return acc.concat(walk(p));
    return /\.js$/.test(e.name) ? acc.concat(p) : acc;
  }, []);
  // Comment lines that name the forbidden field (as a warning) are not uses of it.
  const isUse = (line) => /req\.session\.token[^A]/.test(line) && !/^\s*(\*|\/\/|\/\*)/.test(line);
  const bad = walk(P('src/web-ui')).filter((f) => fs.readFileSync(f, 'utf8').split(/\r?\n/).some(isUse));
  assert.deepStrictEqual(bad, []);
  assert.ok(!/session/.test(read('src/web-ui/modules/gates-settings.js')));
});

test('T43 the default of the hash seam is the real function, called at request time', async () => {
  const store = require(P('src/web-ui/modules/gate-check-results.js'));
  const seen = [];
  const fail = () => { throw new Error('Adapter not wired: gateCheckResultsStore. Call setStore() with a real implementation before use.'); };
  try {
    store.setStore({ insert: fail, select: fail, latestRuleFileHash: async (tenant, product) => { seen.push([tenant, product]); return { hash: HEX_B, recordedAt: RECORDED_AT }; } });
    const r = await pageFor({ noHashSeam: true });
    assert.deepStrictEqual(seen, [['t1', ALPHA]]);
    assert.ok(hashLines(settingsBlock(r.body)).indexOf('Last recorded hash: ' + HEX_B + ', recorded ' + RECORDED_AT) !== -1);
    store.setStore({ insert: fail, select: fail, latestRuleFileHash: async () => null });
    const none = await pageFor({ noHashSeam: true });
    assert.deepStrictEqual(hashLines(settingsBlock(none.body)), ['No result recorded for this product yet']);
    store.setStore({ insert: fail, select: fail, latestRuleFileHash: fail });
    const broken = await pageFor({ noHashSeam: true });
    assert.deepStrictEqual(hashLines(settingsBlock(broken.body)), ['The last recorded hash could not be read.']);
  } finally {
    store.setStore({ insert: fail, select: fail, latestRuleFileHash: fail });
  }
});

// ── Non-functional ──────────────────────────────────────────────────────────
test('N1 performance: one cached read, builder under 100 ms', async () => {
  const reader = require(P('src/web-ui/adapters/tenant-rules-reader.js'));
  const cache = require(P('src/web-ui/modules/tenant-rules-cache.js'));
  const db = realWorld();
  const ins = await db.query('INSERT INTO products (tenant_id, name) VALUES ($1, $2)', ['t1', 'Perf', null, null, null, null, null, null, 'u1']);
  await db.query('UPDATE products SET repo_provider = $1, repo_owner = $2, repo_name = $3 WHERE product_id = $4', ['github', 'acme', 'rules', ins.rows[0].product_id]);
  let reads = 0; let checks = 0;
  try {
    cache.resetRulesCache();
    reader.setReadTenantRulesFile(async () => { reads++; return { outcome: 'text', text: fixtureText('gac-s10c-tenant-rules-raised.json') }; });
    reader.setCheckRepositoryReadable(async () => { checks++; return { outcome: 'readable' }; });
    await pageFor({ pool: db, realResolver: true });
    await pageFor({ pool: db, realResolver: true });
    assert.strictEqual(reads, 1);
    assert.ok(checks <= 2);
  } finally {
    reader.setReadTenantRulesFile(null); reader.setCheckRepositoryReadable(null); cache.resetRulesCache();
  }
  const resolved = RAISED();
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < 100; i++) build({ resolved, hashRow: { hash: resolved.hash, recordedAt: RECORDED_AT } });
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 100;
  assert.ok(ms < 100, 'mean ' + ms + ' ms');
});

test('N2 security: the tenant comes from the session, never the query string', async () => {
  const r = await pageFor({ query: { tenant: 't2' } });
  assert.deepStrictEqual(r.hashCalls, [['t1', ALPHA]]);
  assert.strictEqual(r.resolverCalls[0].sessionTenantId, 't1');
});

test('N3 accessibility: no state lives in a class or style', () => {
  [fromFixture('gac-s10c4a-rules-dor-warn.json'), RAISED(), fromFixture('gac-s10c4a-rules-high.json')].forEach((resolved) => {
    const html = build({ resolved, hashRow: null });
    const bare = html.replace(/ (class|style)="[^"]*"/g, '');
    assert.strictEqual(count(bare, '<th scope="col">'), 3);
    rowsOf(html).forEach((r, i) => assert.ok(/In force: (your organisation|platform)/.test(textOf(bare)) && r.force));
    assert.strictEqual(count(textOf(bare), 'In force: '), 7);
  });
  const faulty = { floors: REAL.floors, platformModes: REAL.platformModes, notices: [{ kind: 'floors-unreadable', text: 'x' }] };
  assert.strictEqual(count(build({ resolved: fromFixture('gac-s10c4a-rules-high.json'), platform: faulty }), 'role="alert"'), 3);
});

test('N4 audit: the recorded hash and time are shown unchanged', async () => {
  const hash = hashRuleText(fixtureText('gac-s10c-tenant-rules-raised.json'));
  const r = await pageFor({ hash: { hash, recordedAt: RECORDED_AT } });
  const line = hashLines(settingsBlock(r.body))[0];
  assert.strictEqual(line, 'Last recorded hash: ' + hash + ', recorded ' + RECORDED_AT);
  assert.strictEqual(hash.length, 64);
});

// ── Added after the independent review (surviving mutations) ────────────────
test('R1 every value that reaches the page is escaped: hash, time, fault text, row values', () => {
  const r = RAISED();
  const html = build({ resolved: r, hashRow: { hash: '<b>x</b>', recordedAt: '<i>t</i>' } });
  assert.strictEqual(html.indexOf('<b>x'), -1); assert.strictEqual(html.indexOf('<i>t'), -1);
  assert.ok(html.indexOf('&lt;b&gt;x&lt;/b&gt;') !== -1 && html.indexOf('&lt;i&gt;t&lt;/i&gt;') !== -1);
  const faulty = { floors: { acceptanceCriteriaMinimum: '<u>3</u>', givenWhenThenMinimum: 3 }, platformModes: REAL.platformModes, notices: [{ kind: 'x', text: '<script>f</script>' }] };
  const mine = resolvedFor('file', { hash: HEX_A, settings: { acceptanceCriteriaMinimum: '<em>4</em>', givenWhenThenMinimum: 3, modes: Object.assign({}, REAL.platformModes, { discovery: '<s>block</s>' }) } });
  const out = build({ resolved: mine, platform: faulty, hashRow: null });
  ['<script>', '<u>', '<em>', '<s>'].forEach((t) => assert.strictEqual(out.indexOf(t), -1, t));
  ['&lt;script&gt;f', '&lt;u&gt;3', '&lt;em&gt;4', '&lt;s&gt;block'].forEach((t) => assert.ok(out.indexOf(t) !== -1, t));
});

test('R2 lists, note and notices belong to the file state only', () => {
  const loaded = { class: 'timeout', note: 'LEAK-NOTE', rejections: [{ setting: 'a', given: 'b', reason: 'c' }], notRecognised: ['LEAK-KEY'], settings: { acceptanceCriteriaMinimum: 12, givenWhenThenMinimum: 12, modes: {} } };
  ['unreadable', 'malformed', 'no-file', 'no-repository', 'not-read-test-mode', 'surprise'].forEach((state) => {
    const html = build({ resolved: resolvedFor(state, loaded), hashRow: null });
    ['LEAK-NOTE', 'LEAK-KEY', 'Rejected', 'Stories need'].forEach((s) => assert.strictEqual(html.indexOf(s), -1, state + ' ' + s));
  });
});

test('R3 odd input never throws and shows nothing wrong', () => {
  assert.strictEqual(hashLines(build({ resolved: resolvedFor('file', { hash: null, settings: platformSettings() }), hashRow: { hash: HEX_A, recordedAt: RECORDED_AT } })).indexOf(CHANGED), -1);
  const odd = resolvedFor('file', { hash: HEX_A, settings: platformSettings(), rejections: [null, 'x', { setting: 's', given: 1, reason: 'r' }] });
  assert.deepStrictEqual(listUnder(build({ resolved: odd, hashRow: null }), 'Rejected').items, ['s: 1 r']);
  const weird = resolvedFor('file', { hash: HEX_A, settings: { acceptanceCriteriaMinimum: '99', givenWhenThenMinimum: NaN, modes: {} } });
  assert.strictEqual(build({ resolved: weird, hashRow: null }).indexOf('Stories need'), -1);
  assert.deepStrictEqual(alertTexts(build({ resolved: null, hashRow: null, platform: { floors: REAL.floors, platformModes: REAL.platformModes, notices: [{ kind: 'x', text: '' }, null, { kind: 'y' }] } })), []);
});

test('R4 the page carries the settings styles, and the styles hold the 768 pixel rule', async () => {
  const css = settingsMod().SETTINGS_CSS;
  assert.ok(css.indexOf('@media (min-width:769px)') !== -1 && css.indexOf('@media (max-width:768px)') !== -1);
  const wide = css.slice(css.indexOf('@media (min-width:769px)'), css.indexOf('@media (max-width:768px)'));
  assert.ok(/clip:rect\(0,0,0,0\)/.test(wide) && /clip-path:inset\(50%\)/.test(wide) && /position:absolute/.test(wide), 'the labels are clipped above 768 pixels');
  const r = await pageFor({});
  assert.ok(r.body.indexOf(css) !== -1, 'SETTINGS_CSS is in the page');
});

test('R5 a hash seam that answers undefined for a product means no row recorded', async () => {
  const r = await pageFor({ hash: () => undefined });
  assert.deepStrictEqual(hashLines(settingsBlock(r.body)), ['No result recorded for this product yet']);
});

test('R6 a platform seam that throws falls back to the real platform values', async () => {
  const r = await pageFor({ deps: { loadPlatformFloors: () => { throw new Error('x'); } } });
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(rowsOf(settingsBlock(r.body)).map((x) => x.platform), PLATFORM_VALUES);
});

(async () => {
  let passed = 0; let failed = 0;
  for (const t of tests) {
    try { await t.fn(); passed++; console.log('  PASS: ' + t.name); } catch (err) { failed++; console.log('  FAIL: ' + t.name + '\n       ' + String((err && err.message) || err).split('\n').slice(0, 4).join('\n       ')); }
  }
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
