'use strict';
// check-gac-s10c4b-gates-states.js
// gac-s10c4b: the gates view when there is no organisation column (no file, no repository, unreadable, malformed, a thrown resolver,
// an unknown state, test mode, a tenant with no product with a repository), when a platform file is faulty, and the plain Node parts
// of the layout spec. The tests call the real handleGetGates with doubles only at the seams the story names (the resolver, the hash
// row), and the real resolver and cache with reader doubles for T18 to T20. Corrupt platform files are written only under os.tmpdir().
// Plain Node, no framework. Run: node tests/check-gac-s10c4b-gates-states.js (about a second).

process.env.NODE_ENV = process.env.NODE_ENV || 'test';
const ORIGINAL_NODE_ENV = process.env.NODE_ENV;

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Module = require('module');
const { journeyFixture } = require('./helpers/journey-fixture');

const root = path.resolve(__dirname, '..');
const P = (rel) => path.join(root, rel);
const norm = (s) => String(s).replace(/\r\n/g, '\n').replace(/^﻿/, '');
const read = (rel) => norm(fs.readFileSync(P(rel), 'utf8'));
const gates = () => require(P('src/web-ui/routes/gates.js'));
const notices = () => require(P('src/web-ui/modules/gates-rule-notices.js'));
const posthog = require(P('src/web-ui/modules/posthog-server.js'));
posthog.capture = () => {};
const { interpretTenantRules } = require(P('src/enforcement/tenant-rules.js'));
const platformMod = require(P('src/enforcement/platform-floors.js'));
const { loadPlatformFloors, setPlatformDir, setModesPath, resetPlatformCache, getModesPath } = platformMod;
const viewMemo = require(P('src/web-ui/modules/tenant-rules-view-memo.js'));
const readerMod = require(P('src/web-ui/adapters/tenant-rules-reader.js'));
const cache = require(P('src/web-ui/modules/tenant-rules-cache.js'));

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ── Constants and helpers ────────────────────────────────────────────────────
const LABELS = ['thresholds.acceptanceCriteriaMinimum', 'thresholds.givenWhenThenMinimum', 'modes.discovery', 'modes.benefit-metric', 'modes.definition', 'modes.test-plan', 'modes.definition-of-ready'];
const STAGES = ['discovery', 'benefit-metric', 'definition', 'test-plan', 'definition-of-ready'];
const CI_NOTE = 'Continuous integration only reports organisation rules on a pull request; it does not block the pull request.';
const LINE_PLATFORM = "These are the platform's own values.";
const LINE_NOT_IN_FORCE = "These are the platform's own values. Your organisation's file is not in force.";
const LINE_TEST_MODE = 'Rule files are not read in test mode';
const FLOORS_FAULT = "Platform fault: the platform's own floors file could not be read; the last resort values 3, 3 and block are in force.";
const MODES_FAULT = "Platform fault: the platform's own modes file could not be read; every stage is block.";
const ALPHA = '11111111-1111-4111-8111-111111111111';
const RECORDED_AT = '2026-12-19T10:00:00.000Z';
const HEX = 'c'.repeat(64);
const REAL = loadPlatformFloors();
const REAL_MODES_FILE = P('governance/check-modes.json');
const RAISED_TEXT = read('tests/fixtures/gac-s10c-tenant-rules-raised.json');
// The expected platform values come from the real governance files at run time, never typed in.
const PLATFORM_VALUES = [String(REAL.floors.acceptanceCriteriaMinimum), String(REAL.floors.givenWhenThenMinimum)].concat(STAGES.map((s) => REAL.platformModes[s]));
const ALL_BLOCK = ['3', '3'].concat(STAGES.map(() => 'block'));

function decode(s) {
  return String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}
const segments = (html) => String(html).split(/<[^>]*>/).map((s) => decode(s).replace(/\s+/g, ' ').trim()).filter(Boolean);
const textOf = (html) => segments(html).join(' ');
const count = (hay, needle) => String(hay).split(needle).length - 1;
const cellValue = (cell) => { const v = /<span class="gv-v">([\s\S]*?)<\/span>/.exec(cell); return v ? decode(v[1]) : null; };

// The settings block of a page: from its marker to the end of the continuous integration note's block.
function blockOf(body) {
  const at = body.indexOf('<div class="gv-settings"');
  if (at === -1) return '';
  const end = body.indexOf('gv-ci-note', at);
  return end === -1 ? body.slice(at) : body.slice(at, body.indexOf('</div>', end) + 6);
}
function rowsOf(html) {
  const out = []; const re = /<tr[^>]*data-gv-row[^>]*>([\s\S]*?)<\/tr>/g; let m;
  while ((m = re.exec(html))) {
    const row = m[1];
    const label = /<th scope="row">([\s\S]*?)<\/th>/.exec(row);
    const plat = /<td data-gv-value="platform">([\s\S]*?)<\/td>/.exec(row);
    const org = /<td data-gv-value="organisation">([\s\S]*?)<\/td>/.exec(row);
    out.push({ label: label && decode(label[1]), platform: plat && cellValue(plat[1]), organisation: org ? cellValue(org[1]) : undefined, raw: row });
  }
  return out;
}
const headingsOf = (html) => { const out = []; const re = /<th scope="col">([\s\S]*?)<\/th>/g; let m; while ((m = re.exec(html))) out.push(decode(m[1])); return out; };
const alertTexts = (html) => { const out = []; const re = /<div class="gv-notice" role="alert"><p>([\s\S]*?)<\/p><\/div>/g; let m; while ((m = re.exec(html))) out.push(decode(m[1].replace(/<[^>]*>/g, ''))); return out; };
const leadLines = (html) => segments(html).filter((s) => s.indexOf("These are the platform's own values") === 0);

const resolvedOf = (state, over) => Object.assign({
  state, class: null, reason: null, hash: 'none', schemaVersion: null, settings: null, floors: REAL.floors, rejections: [], notRecognised: [],
  notices: [], note: null, readAt: 1, appliedToVerdict: false,
}, over || {});
// A decoy in the double of every state with no organisation column: a view that renders any of it fails.
const DECOY = { note: 'DECOY-NOTE-CANARY', rejections: [{ setting: 'modes.discovery', given: 'warn', reason: 'DECOY-REJECTION-CANARY' }], notRecognised: ['DECOY-KEY-CANARY'],
  settings: { acceptanceCriteriaMinimum: 9, givenWhenThenMinimum: 9, modes: { discovery: 'block' } } };
const withDecoy = (state, over) => resolvedOf(state, Object.assign({}, DECOY, over || {}));
function usableState() {
  const o = interpretTenantRules(RAISED_TEXT, REAL.floors, REAL.platformModes);
  return resolvedOf('file', { settings: o.settings, rejections: o.rejections, notRecognised: o.notRecognised, notices: o.notices, hash: o.hash, schemaVersion: o.schemaVersion, note: o.note });
}

// The notice a state must show, made by the module's own render function from the same input (never typed here).
const noticeFor = (resolved, productHref) => textOf(notices().renderStateNotice(resolved, productHref || '/products/' + ALPHA));
const NO_REPO_NOTICE = () => textOf(notices().renderNotices({ noRepository: true, productHref: '/products' }));

function makePool(rows, repoRow) {
  return {
    query: async (sql) => {
      if (/product_id, name, repo_owner, repo_name/i.test(sql)) return { rows: rows.slice() };
      if (/repo_provider, repo_owner, repo_name FROM products WHERE/i.test(sql)) return { rows: repoRow ? [repoRow] : [] };
      return { rows: [] };
    },
  };
}
const ONE_PRODUCT = [{ product_id: ALPHA, name: 'Alpha', repo_owner: 'acme', repo_name: 'rules' }];
const REPO_ROW = { repo_provider: 'github', repo_owner: 'acme', repo_name: 'rules' };

// Opens the page. opts: resolver (a value, a function or an Error to throw), products (rows), hash, realResolver, session.
async function get(opts) {
  const o = opts || {};
  viewMemo.reset();
  const calls = { resolver: [], hash: [], platform: 0 };
  const deps = { mayConfirm: async () => true };
  if (!o.realResolver) {
    deps.resolveTenantRules = async (arg) => {
      calls.resolver.push(arg);
      const v = o.resolver;
      if (v instanceof Error) throw v;
      return typeof v === 'function' ? v(arg) : v;
    };
  }
  deps.latestRuleFileHash = async (tenant, product) => { calls.hash.push([tenant, product]); return o.hash === undefined ? null : o.hash; };
  if (o.countPlatform) deps.loadPlatformFloors = () => { calls.platform += 1; return loadPlatformFloors(); };
  const rows = o.products || ONE_PRODUCT;
  const pool = makePool(rows, o.repoRow === undefined ? REPO_ROW : o.repoRow);
  const session = Object.assign({ userId: 'u1', login: 'alice', tenantId: 't1', accessToken: 'tok-CANARY', role: 'user', csrfToken: 'c' }, o.session || {});
  const req = journeyFixture({ session, query: o.query || {}, url: '/gates' });
  const res = { status: 0, body: '', writeHead(s) { this.status = s; }, end(b) { this.body = b || ''; } };
  await gates().handleGetGates(req, res, pool, deps);
  return { status: res.status, body: res.body, block: blockOf(res.body), calls };
}

// A corrupt platform file in a temporary folder, set and always restored.
async function withCorrupt(spec, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s10c4b-'));
  try {
    if (spec.floorsText !== undefined) {
      fs.mkdirSync(path.join(dir, 'governance'));
      fs.writeFileSync(path.join(dir, 'governance', 'platform-floors.json'), spec.floorsText);
      setPlatformDir(dir);
      setModesPath(REAL_MODES_FILE); // setPlatformDir moves the default modes path too; keep the real modes file for a floors-only fault
    }
    if (spec.modesText !== undefined) {
      const f = path.join(dir, 'check-modes.json');
      fs.writeFileSync(f, spec.modesText);
      setModesPath(f);
    }
    resetPlatformCache();
    return await fn();
  } finally {
    setPlatformDir(null); setModesPath(null); resetPlatformCache();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function withEnv(value, fn) {
  const saved = process.env.NODE_ENV;
  try { process.env.NODE_ENV = value; return await fn(); } finally { process.env.NODE_ENV = saved; }
}
async function withRealResolver(wired, fn) {
  const saved = process.env.NODE_ENV;
  process.env.NODE_ENV = 'test';
  try {
    readerMod.setReadTenantRulesFile(null); readerMod.setCheckRepositoryReadable(null); cache.resetRulesCache();
    if (wired) {
      readerMod.setReadTenantRulesFile(async () => ({ outcome: 'text', text: RAISED_TEXT }));
      readerMod.setCheckRepositoryReadable(async () => ({ outcome: 'readable' }));
    }
    return await fn();
  } finally {
    readerMod.setReadTenantRulesFile(null); readerMod.setCheckRepositoryReadable(null); cache.resetRulesCache();
    process.env.NODE_ENV = saved;
  }
}

// The checks every platform-only page shares: headings, seven rows, platform values, no organisation cell, no In force.
function assertPlatformOnly(page, line, expected) {
  const b = page.block;
  assert.strictEqual(page.status, 200);
  assert.ok(b, 'a settings block');
  assert.deepStrictEqual(headingsOf(b), ['Setting', 'Platform']);
  const rows = rowsOf(b);
  assert.deepStrictEqual(rows.map((r) => r.label), LABELS);
  assert.deepStrictEqual(rows.map((r) => r.platform), expected || PLATFORM_VALUES);
  rows.forEach((r) => { assert.strictEqual(count(r.raw, 'data-gv-value="platform"'), 1); assert.strictEqual(r.organisation, undefined); });
  assert.strictEqual(count(b, 'data-gv-value="organisation"'), 0);
  assert.strictEqual(count(b, 'In force:'), 0);
  assert.strictEqual(count(b, '>Your organisation<'), 0, 'no organisation heading');
  assert.strictEqual(count(b, 'Your organisation:'), 0, 'no organisation label');
  if (line) assert.deepStrictEqual(leadLines(b), [line]);
}
const assertNoDecoy = (page) => {
  ['DECOY-NOTE-CANARY', 'DECOY-REJECTION-CANARY', 'DECOY-KEY-CANARY', 'Note from your organisation', 'Rejected', 'Not recognised'].forEach((w) => assert.strictEqual(page.body.indexOf(w), -1, w));
  rowsOf(page.block).forEach((r) => assert.ok(!/^9$/.test(String(r.platform)), 'no decoy value'));
};

// ── Unit tests: the states with no organisation column ───────────────────────
test('T1 no-file: platform values only, the platform line, the notice, no organisation column', async () => {
  const page = await get({ resolver: withDecoy('no-file') });
  assertPlatformOnly(page, LINE_PLATFORM);
  assert.strictEqual(count(page.body, "Your organisation&#39;s file is not in force") + count(page.body, "Your organisation's file is not in force"), 0);
  assert.ok(textOf(page.body).includes(noticeFor(resolvedOf('no-file'))), 'the no-file notice of gac-s10b2b1');
  assert.strictEqual(page.calls.resolver.length, 1);
  assertNoDecoy(page);
});

test('T2 no-repository: platform values only, the platform line, the notice', async () => {
  const page = await get({ resolver: withDecoy('no-repository') });
  assertPlatformOnly(page, LINE_PLATFORM);
  assert.ok(textOf(page.body).includes(noticeFor(resolvedOf('no-repository'))));
  assert.ok(textOf(page.body).includes('No repository:'), 'the opening words as a floor');
  assertNoDecoy(page);
});

test('T3 a tenant with no product with a repository: platform values, No repository notice, no resolver call', async () => {
  const page = await get({ resolver: withDecoy('file'), products: [] });
  assertPlatformOnly(page, LINE_PLATFORM);
  assert.strictEqual(page.calls.resolver.length, 0);
  assert.ok(textOf(page.body).includes(NO_REPO_NOTICE()));
  assert.ok(textOf(page.body).includes('No repository:'));
  const noRepoProduct = await get({ resolver: withDecoy('file'), products: [{ product_id: ALPHA, name: 'Alpha', repo_owner: null, repo_name: null }] });
  assertPlatformOnly(noRepoProduct, LINE_PLATFORM);
  assert.strictEqual(noRepoProduct.calls.resolver.length, 0);
  // A product chosen by its address that has no repository (a second product has one): still no resolver call.
  const OTHER = '22222222-2222-4222-8222-222222222222';
  const chosen = await get({ resolver: withDecoy('file'), query: { product: OTHER }, products: [ONE_PRODUCT[0], { product_id: OTHER, name: 'Zed', repo_owner: null, repo_name: null }] });
  assertPlatformOnly(chosen, LINE_PLATFORM);
  assert.strictEqual(chosen.calls.resolver.length, 0);
  assert.ok(textOf(chosen.body).includes('No repository:'));
});

test('T4 unreadable: platform values, the not in force line, the notice, no note, rejection or organisation value', async () => {
  const r = withDecoy('unreadable', { class: 'fetch-failed' });
  const page = await get({ resolver: r });
  assertPlatformOnly(page, LINE_NOT_IN_FORCE);
  assert.ok(textOf(page.body).includes(noticeFor(r)));
  assert.ok(textOf(page.body).includes('Could not read'));
  assertNoDecoy(page);
});

test('T5 malformed: platform values, the not in force line, the notice with its reason', async () => {
  const r = withDecoy('malformed', { reason: 'the file holds a duplicate key', hash: HEX });
  const page = await get({ resolver: r, hash: { hash: HEX, recordedAt: RECORDED_AT } });
  assertPlatformOnly(page, LINE_NOT_IN_FORCE);
  assert.ok(textOf(page.body).includes(noticeFor(r)));
  assert.ok(textOf(page.body).includes('the file holds a duplicate key'));
  assertNoDecoy(page);
});

test('T6 a resolver that throws: status 200, platform values, the not in force line, no leak of the error', async () => {
  const page = await get({ resolver: new Error('boom CANARY') });
  assertPlatformOnly(page, LINE_NOT_IN_FORCE);
  assert.ok(textOf(page.body).includes('Could not read'));
  assert.strictEqual(page.body.indexOf('boom CANARY'), -1);
});

test('T7 an unknown state and an unknown class', async () => {
  for (const r of [withDecoy('mystery-state'), withDecoy('unreadable', { class: 'mystery-class' })]) {
    const page = await get({ resolver: r });
    assertPlatformOnly(page, LINE_NOT_IN_FORCE);
    assert.ok(textOf(page.body).includes('Could not read'));
    assertNoDecoy(page);
  }
});

test('T7b a resolver that returns nothing or text instead of an object is shown as unreadable, with the full not in force line', async () => {
  for (const r of [undefined, null, 'garbage', []]) {
    const page = await get({ resolver: r });
    assertPlatformOnly(page, LINE_NOT_IN_FORCE);
    assert.ok(textOf(page.body).includes('Could not read'));
  }
});

test('T8 product-not-found, tenant-mismatch and no-product are shown as unreadable', async () => {
  const doubles = [withDecoy('unreadable', { class: 'product-not-found' }), withDecoy('tenant-mismatch'), withDecoy('no-product'), withDecoy('unreadable', { class: 'tenant-mismatch' })];
  for (const r of doubles) {
    const page = await get({ resolver: r });
    assertPlatformOnly(page, LINE_NOT_IN_FORCE);
    assert.ok(textOf(page.body).includes('Could not read'), r.state + ' ' + r.class);
    assert.strictEqual(page.body.indexOf(LINE_TEST_MODE), -1);
    assertNoDecoy(page);
  }
});

test('T9 no state with no organisation column shows In force; the usable state does (the control)', async () => {
  const states = [withDecoy('no-file'), withDecoy('no-repository'), withDecoy('unreadable', { class: 'timeout' }), withDecoy('malformed', { reason: 'x' }), withDecoy('mystery-state'),
    withDecoy('no-product'), withDecoy('tenant-mismatch'), withDecoy('not-read-test-mode')];
  for (const r of states) {
    const page = await get({ resolver: r });
    assert.strictEqual(page.status, 200);
    ['In force: your organisation', 'In force: platform', 'In force:'].forEach((w) => assert.strictEqual(page.body.indexOf(w), -1, r.state + ': ' + w));
  }
  const zero = await get({ resolver: usableState(), products: [] });
  assert.strictEqual(zero.body.indexOf('In force:'), -1);
  const control = await get({ resolver: usableState() });
  assert.ok(control.block.indexOf('In force: your organisation') !== -1, 'the control shows the label');
  assert.deepStrictEqual(headingsOf(control.block), ['Setting', 'Platform', 'Your organisation']);
  assert.deepStrictEqual(leadLines(control.block), [], 'a usable state has no platform only line');
});

// ── Unit tests: platform faults ──────────────────────────────────────────────
const alertsWith = (page, sentence) => alertTexts(page.body).filter((t) => t === sentence).length;

test('T10 a floors file that is not valid JSON: the floors fault once, as an alert; the platform thresholds read 3 and 3', async () => {
  await withCorrupt({ floorsText: '{ not json' }, async () => {
    const page = await get({ resolver: resolvedOf('no-file') });
    assert.strictEqual(count(textOf(page.body), FLOORS_FAULT), 1);
    assert.strictEqual(alertsWith(page, FLOORS_FAULT), 1);
    assert.strictEqual(count(textOf(page.body), MODES_FAULT), 0);
    assert.deepStrictEqual(rowsOf(page.block).slice(0, 2).map((r) => r.platform), ['3', '3']);
  });
});

test('T11 a floors file holding a value below 3: the floors fault once, the last resort values in force', async () => {
  await withCorrupt({ floorsText: '{"acceptanceCriteriaMinimum":2,"givenWhenThenMinimum":3}' }, async () => {
    const page = await get({ resolver: resolvedOf('no-file') });
    assert.strictEqual(count(textOf(page.body), FLOORS_FAULT), 1);
    assert.strictEqual(alertsWith(page, FLOORS_FAULT), 1);
    assert.deepStrictEqual(rowsOf(page.block).slice(0, 2).map((r) => r.platform), ['3', '3']);
    assert.strictEqual(count(textOf(page.body), MODES_FAULT), 0);
  });
});

test('T12 a modes file that is not valid JSON: the modes fault once, as an alert', async () => {
  await withCorrupt({ modesText: '{ not json' }, async () => {
    const page = await get({ resolver: resolvedOf('no-file') });
    assert.strictEqual(count(textOf(page.body), MODES_FAULT), 1);
    assert.strictEqual(alertsWith(page, MODES_FAULT), 1);
    assert.strictEqual(count(textOf(page.body), FLOORS_FAULT), 0);
  });
});

const NO_DOR_MODES = '{"version":1,"stages":{"discovery":"warn","benefit-metric":"warn","definition":"warn","test-plan":"warn"}}';
test('T13 a modes file that lacks a mode for a stage: the modes fault once, as an alert', async () => {
  await withCorrupt({ modesText: NO_DOR_MODES }, async () => {
    const page = await get({ resolver: resolvedOf('no-file') });
    assert.strictEqual(count(textOf(page.body), MODES_FAULT), 1);
    assert.strictEqual(alertsWith(page, MODES_FAULT), 1);
  });
});

test('T14 a corrupt modes file with no-file: every stage mode reads block, not the cached warn values', async () => {
  const good = await get({ resolver: resolvedOf('no-file') }); // loads and caches the real values first
  assert.deepStrictEqual(rowsOf(good.block).map((r) => r.platform), PLATFORM_VALUES);
  for (const text of ['{ not json', NO_DOR_MODES]) {
    await withCorrupt({ modesText: text }, async () => {
      const page = await get({ resolver: resolvedOf('no-file') });
      assert.deepStrictEqual(rowsOf(page.block).map((r) => r.platform), ALL_BLOCK);
    });
  }
});

test('T15 a corrupt floors file with a usable state: the alert and the full table together', async () => {
  await withCorrupt({ floorsText: '{ not json' }, async () => {
    const page = await get({ resolver: usableState() });
    assert.strictEqual(alertsWith(page, FLOORS_FAULT), 1);
    assert.deepStrictEqual(headingsOf(page.block), ['Setting', 'Platform', 'Your organisation']);
    assert.strictEqual(rowsOf(page.block).length, 7);
  });
});

test('T16 a corrupt modes file with a usable state: the alert and the full table together', async () => {
  await withCorrupt({ modesText: '{ not json' }, async () => {
    const page = await get({ resolver: usableState() });
    assert.strictEqual(alertsWith(page, MODES_FAULT), 1);
    assert.deepStrictEqual(headingsOf(page.block), ['Setting', 'Platform', 'Your organisation']);
  });
});

test('T17 both faults, every state: each sentence once and as an alert', async () => {
  await withCorrupt({ floorsText: '{ not json', modesText: '{ not json' }, async () => {
    const doubles = [resolvedOf('no-file'), resolvedOf('no-repository'), resolvedOf('unreadable', { class: 'timeout' }), resolvedOf('malformed', { reason: 'r' }), resolvedOf('mystery-state'),
      resolvedOf('not-read-test-mode'), usableState(), new Error('x')];
    const pages = [];
    for (const d of doubles) pages.push(await get({ resolver: d }));
    pages.push(await get({ resolver: resolvedOf('no-file'), products: [] }));
    pages.forEach((page, i) => {
      assert.strictEqual(count(textOf(page.body), FLOORS_FAULT), 1, 'floors fault, page ' + i);
      assert.strictEqual(count(textOf(page.body), MODES_FAULT), 1, 'modes fault, page ' + i);
      assert.strictEqual(alertsWith(page, FLOORS_FAULT), 1);
      assert.strictEqual(alertsWith(page, MODES_FAULT), 1);
    });
  });
});

// ── Unit tests: test mode with the real resolver ─────────────────────────────
test('T18 test mode, no reader wired, the real resolver: platform values, the platform line and the test mode line', async () => {
  await withRealResolver(false, async () => {
    const page = await get({ realResolver: true });
    assertPlatformOnly(page, LINE_PLATFORM);
    assert.strictEqual(count(textOf(page.block), LINE_TEST_MODE), 1);
    assert.strictEqual(segments(page.block).filter((s) => s === LINE_TEST_MODE).length, 1, 'the line is a whole line of its own');
    assert.strictEqual(page.body.indexOf('Could not read'), -1);
  });
});

test('T19 the same page with a wired reader double shows the organisation column and no test mode line', async () => {
  await withRealResolver(true, async () => {
    const page = await get({ realResolver: true });
    assert.deepStrictEqual(headingsOf(page.block), ['Setting', 'Platform', 'Your organisation']);
    assert.strictEqual(page.body.indexOf(LINE_TEST_MODE), -1);
  });
});

test('T20 the raised fixture through the real resolver: 4 and 4 beside 3 and 3 in one page', async () => {
  await withRealResolver(true, async () => {
    const page = await get({ realResolver: true });
    const rows = rowsOf(page.block);
    assert.deepStrictEqual(rows.slice(0, 2).map((r) => r.organisation), ['4', '4']);
    assert.deepStrictEqual(rows.slice(0, 2).map((r) => r.platform), [String(REAL.floors.acceptanceCriteriaMinimum), String(REAL.floors.givenWhenThenMinimum)]);
    rows.slice(0, 2).forEach((r) => assert.ok(r.raw.indexOf('In force: your organisation') !== -1));
  });
});

test('T21 the test mode line appears only for the test mode state', async () => {
  const others = [resolvedOf('no-file'), resolvedOf('no-repository'), resolvedOf('unreadable', { class: 'timeout' }), resolvedOf('malformed', { reason: 'r' }), resolvedOf('mystery-state'), resolvedOf('no-product'), usableState()];
  for (const r of others) assert.strictEqual((await get({ resolver: r })).body.indexOf(LINE_TEST_MODE), -1, r.state);
  assert.strictEqual((await get({ resolver: new Error('x') })).body.indexOf(LINE_TEST_MODE), -1);
  assert.strictEqual((await get({ resolver: resolvedOf('no-file'), products: [] })).body.indexOf(LINE_TEST_MODE), -1);
  const page = await get({ resolver: resolvedOf('not-read-test-mode', { settings: { acceptanceCriteriaMinimum: 9, givenWhenThenMinimum: 9, modes: {} } }) });
  assertPlatformOnly(page, LINE_PLATFORM);
  assert.strictEqual(count(textOf(page.block), LINE_TEST_MODE), 1);
});

test('T22 the hash line and the continuous integration note stay where gac-s10c4a puts them', async () => {
  const row = { hash: HEX, recordedAt: RECORDED_AT };
  const states = [resolvedOf('no-file'), resolvedOf('unreadable', { class: 'timeout' }), resolvedOf('malformed', { reason: 'r', hash: 'd'.repeat(64) }), resolvedOf('no-repository'), resolvedOf('not-read-test-mode')];
  for (const r of states) {
    const page = await get({ resolver: r, hash: row });
    assert.strictEqual(count(textOf(page.block), CI_NOTE), 1, r.state);
    assert.ok(textOf(page.block).includes('Last recorded hash: ' + HEX), r.state);
  }
  for (const r of [states[1], states[3], states[4]]) {
    const text = textOf((await get({ resolver: r, hash: row })).block);
    assert.strictEqual(text.indexOf('The rule file changed since the last confirmation.'), -1, r.state);
    assert.strictEqual(text.indexOf('Hash now in force'), -1, r.state);
  }
  const zero = await get({ resolver: resolvedOf('no-file'), products: [], hash: row });
  assert.strictEqual(count(textOf(zero.block), CI_NOTE), 1);
  assert.strictEqual(textOf(zero.block).indexOf('Last recorded hash'), -1);
  assert.strictEqual(zero.calls.hash.length, 0);
});

test('T23 seven rows in order, one platform cell each, in every platform only state', async () => {
  const pages = [await get({ resolver: resolvedOf('no-file') }), await get({ resolver: resolvedOf('no-repository') }), await get({ resolver: resolvedOf('unreadable', { class: 'timeout' }) }),
    await get({ resolver: resolvedOf('malformed', { reason: 'r' }) }), await get({ resolver: new Error('x') }), await get({ resolver: resolvedOf('mystery-state') }),
    await get({ resolver: resolvedOf('no-file'), products: [] })];
  pages.forEach((page) => {
    assert.strictEqual(count(page.block, 'data-gv-row'), 7);
    assertPlatformOnly(page, null);
  });
});

test('T24 a test mode answer outside test mode is shown as unreadable, with the Could not read notice', async () => {
  await withEnv('production', async () => {
    const page = await get({ resolver: withDecoy('not-read-test-mode') });
    assertPlatformOnly(page, LINE_NOT_IN_FORCE);
    assert.strictEqual(page.body.indexOf(LINE_TEST_MODE), -1);
    assert.ok(textOf(page.body).includes('Could not read'));
  });
});

test('T24b the builder itself refuses the test mode line outside test mode', async () => {
  const { buildSettingsView } = require(P('src/web-ui/modules/gates-settings.js'));
  const args = { platform: REAL, resolved: resolvedOf('not-read-test-mode') };
  const inTest = await withEnv('test', async () => buildSettingsView(args));
  assert.deepStrictEqual(segments(inTest).filter((s) => s === LINE_TEST_MODE), [LINE_TEST_MODE]);
  const elsewhere = await withEnv('production', async () => buildSettingsView(args));
  assert.strictEqual(elsewhere.indexOf(LINE_TEST_MODE), -1);
  assert.deepStrictEqual(leadLines(elsewhere), [LINE_NOT_IN_FORCE]);
});

test('T25 a product list that cannot be read shows the platform values with the not in force line and the notice', async () => {
  viewMemo.reset();
  const req = journeyFixture({ session: { tenantId: 't1', login: 'alice' }, query: {}, url: '/gates' });
  const res = { status: 0, body: '', writeHead(s) { this.status = s; }, end(b) { this.body = b || ''; } };
  const pool = { query: async () => { throw new Error('db down'); } };
  const saved = console.error; console.error = () => {};
  try { await gates().handleGetGates(req, res, pool, { resolveTenantRules: async () => { throw new Error('must not be called'); }, latestRuleFileHash: async () => null, mayConfirm: async () => true }); } finally { console.error = saved; }
  assert.strictEqual(res.status, 200);
  const page = { status: res.status, body: res.body, block: blockOf(res.body) };
  assertPlatformOnly(page, LINE_NOT_IN_FORCE);
  assert.ok(textOf(res.body).includes('Could not read'));
});

// ── Hygiene and regression ───────────────────────────────────────────────────
test('H1 design tokens: no colour outside the palette in the changed files', () => {
  const { extractDesignTokens, scanFileForNonTokenColors } = require(P('scripts/check-design-tokens.js'));
  const tokens = extractDesignTokens(P('artefacts/2026-09-18-design-system-adoption/reference/DESIGN.md'));
  ['src/web-ui/modules/gates-settings.js', 'src/web-ui/routes/gates.js', 'tests/e2e/gac-s10c4b-gates-settings-view.spec.js'].forEach((f) => {
    assert.ok(fs.existsSync(P(f)), f + ' must exist');
    assert.deepStrictEqual(scanFileForNonTokenColors(P(f), tokens), [], f);
  });
});

test('H2 the fault sentences equal the platform module constants', () => {
  const src = read('src/enforcement/platform-floors.js');
  const f = /const FLOORS_UNREADABLE = "([^"]+)"/.exec(src); const m = /const MODES_UNREADABLE = "([^"]+)"/.exec(src);
  assert.ok(f && m, 'both constants found');
  assert.strictEqual('Platform fault: ' + f[1] + '.', FLOORS_FAULT);
  assert.strictEqual('Platform fault: ' + m[1] + '.', MODES_FAULT);
});

test('H3 the platform loader and the environment are restored after the corrupt file tests', async () => {
  // Runs last in file order; the tests above ran their finally blocks.
  resetPlatformCache();
  const now = loadPlatformFloors();
  assert.deepStrictEqual(now.notices, []);
  assert.deepStrictEqual(now.floors, REAL.floors);
  assert.deepStrictEqual(now.platformModes, JSON.parse(read('governance/check-modes.json')).stages);
  assert.ok(getModesPath().replace(/\\/g, '/').endsWith('governance/check-modes.json'));
  assert.strictEqual(process.env.NODE_ENV, ORIGINAL_NODE_ENV);
  assert.strictEqual(readerMod.isReaderWired(), false, 'the reader seam is unwired again');
});

test('H4 the file does not need journey.js, and writes only under the temporary folder', () => {
  const src = read('tests/check-gac-s10c4b-gates-states.js');
  assert.ok(!/require\([^)]*routes\/journey/.test(src));
  const writes = src.match(/fs\.(writeFileSync|mkdirSync|mkdtempSync|appendFileSync|rmSync)\([^;]*/g) || [];
  writes.forEach((w) => assert.ok(/dir|tmpdir|\bf\b/.test(w), 'a write outside the temporary folder: ' + w));
  const { scanFileForHandRolledFixture } = require(P('scripts/check-journey-fixture-usage.js'));
  assert.deepStrictEqual(scanFileForHandRolledFixture(P('tests/check-gac-s10c4b-gates-states.js')), []);
});

// ── The spec: its source (H5) and its pages built in plain Node (P1, P2) ─────
const SPEC = 'tests/e2e/gac-s10c4b-gates-settings-view.spec.js';
test('H5 the spec uses only the hooks, the fixed widths and the tolerance, and changes no server file', () => {
  const src = read(SPEC);
  assert.ok(/const WIDTHS = \[320, 767, 768, 1024\];/.test(src));
  assert.ok(/const TOLERANCE = 2;/.test(src));
  const gotos = src.match(/page\.goto\(([^)]*)\)/g) || [];
  assert.ok(gotos.length >= 1 && gotos.every((g) => g === "page.goto('/gates-fixture')"), gotos.join(' | '));
  assert.ok(src.indexOf("page.route('**/gates-fixture'") !== -1);
  ['renderShell', 'renderGatesBody', 'buildSettingsView', 'gates-rule-notices', 'interpretTenantRules'].forEach((w) => assert.ok(src.indexOf(w) !== -1, w));
  assert.ok(!/require\([^)]*server(\.js)?['"]/.test(src) && src.indexOf('playwright.config') === -1);
  assert.ok(src.indexOf('toHaveScreenshot') === -1);
  const allowed = new Set(['[data-gv="settings"]', '[data-gv-row]', '[data-gv-value="platform"]', '[data-gv-value="organisation"]', '[role="alert"]', 'div.gv', 'p', 'li', 'td', 'th', 'div', 'h2', 'h3', 'p, li, td, th, div, h2, h3']);
  const used = (src.match(/SEL\.[a-zA-Z]+\s*=|\bSEL = \{[^}]*\}/g) || []);
  assert.ok(used.length >= 1, 'the selectors are declared in one SEL object');
  const decl = /const SEL = \{([^}]*)\};/.exec(src);
  assert.ok(decl, 'SEL object');
  (decl[1].match(/'([^']*)'/g) || []).forEach((s) => assert.ok(allowed.has(s.slice(1, -1)), 'a selector outside the hooks: ' + s));
});

function loadSpecInNode() {
  // The spec needs @playwright/test and the auth fixture, neither of which exists here: stub both, then require the spec for its exports.
  const origResolve = Module._resolveFilename; const origLoad = Module._load;
  const stubs = { '@playwright/test': { expect: () => ({}) }, './fixtures/auth': { withAuth: Object.assign(() => {}, { info: () => ({}), skip: () => {} }) } };
  Module._load = function (request, parent, isMain) { return Object.prototype.hasOwnProperty.call(stubs, request) ? stubs[request] : origLoad.call(this, request, parent, isMain); };
  Module._resolveFilename = function (request, parent, isMain, options) { return Object.prototype.hasOwnProperty.call(stubs, request) ? request : origResolve.call(this, request, parent, isMain, options); };
  try { return require(P(SPEC)); } finally { Module._load = origLoad; Module._resolveFilename = origResolve; }
}

test('P1 the three spec pages are built by the real functions and hold the elements E1 expects', () => {
  const spec = loadSpecInNode();
  assert.deepStrictEqual(spec.PAGE_NAMES, ['raised', 'raised-with-fault', 'malformed']);
  const html = {}; spec.PAGE_NAMES.forEach((n) => { html[n] = spec.pageHtml(n); });
  ['raised', 'raised-with-fault'].forEach((n) => {
    assert.strictEqual(count(html[n], 'data-gv="settings"'), 1, n);
    assert.strictEqual(count(html[n], 'data-gv-row'), 7, n);
    assert.strictEqual(count(html[n], 'data-gv-value="organisation"'), 7, n);
    assert.strictEqual(count(html[n], 'data-gv-value="platform"'), 7, n);
  });
  assert.strictEqual(count(html.malformed, 'data-gv="settings"'), 1);
  assert.strictEqual(count(html.malformed, 'data-gv-row'), 7);
  assert.strictEqual(count(html.malformed, 'data-gv-value="organisation"'), 0);
  assert.strictEqual(count(textOf(html['raised-with-fault']), FLOORS_FAULT), 1);
  assert.strictEqual(count(textOf(html.raised), FLOORS_FAULT), 0);
  assert.ok(alertTexts(html['raised-with-fault']).includes(FLOORS_FAULT));
  assert.ok(textOf(html.malformed).includes(noticeFor({ state: 'malformed', reason: spec.LONG_WORD }, '/products')) || textOf(html.malformed).includes('Malformed:'));
  assert.ok(textOf(html.malformed).includes(spec.LONG_WORD) && spec.LONG_WORD.length === 200 && !/\s/.test(spec.LONG_WORD));
  assert.ok(textOf(html['raised-with-fault']).includes(spec.LONG_HASH) && spec.LONG_HASH.length === 64);
  assert.ok(html.raised.indexOf('<div class="gv">') !== -1, 'the page container');
  // Raised values: 4 and 4 beside 3 and 3, so the page is the real usable state, not a hand built table.
  assert.deepStrictEqual(rowsOf(blockOf(html.raised)).slice(0, 2).map((r) => [r.platform, r.organisation]), [['3', '4'], ['3', '4']]);
});

test('P2 the spec geometry helpers decide as the criteria say (a controlled check of the comparison functions)', () => {
  const spec = loadSpecInNode();
  assert.deepStrictEqual(spec.WIDTHS, [320, 767, 768, 1024]);
  assert.strictEqual(spec.TOLERANCE, 2);
  assert.strictEqual(spec.sameRow({ top: 10, left: 0 }, { top: 12, left: 300 }), true);
  assert.strictEqual(spec.sameRow({ top: 10, left: 0 }, { top: 13, left: 300 }), false);
  assert.strictEqual(spec.sameRow({ top: 10, left: 300 }, { top: 10, left: 0 }), false, 'the organisation value must sit to the right');
  assert.strictEqual(spec.stacked({ top: 0, bottom: 20, left: 5 }, { top: 18, left: 6 }), true);
  assert.strictEqual(spec.stacked({ top: 0, bottom: 20, left: 5 }, { top: 17, left: 6 }), false);
  assert.strictEqual(spec.stacked({ top: 0, bottom: 20, left: 5 }, { top: 30, left: 9 }), false);
  assert.strictEqual(spec.fits({ scrollWidth: 100, clientWidth: 100 }), true);
  assert.strictEqual(spec.fits({ scrollWidth: 101, clientWidth: 100 }), false);
});

// ── Non-functional tests ─────────────────────────────────────────────────────
test('N1 security: escaped text, no token, tenant scope, no file text', async () => {
  const bad = '<script>alert(1)</script>"x"';
  const page = await get({ resolver: resolvedOf('malformed', { reason: bad, hash: HEX }) });
  assert.strictEqual(page.body.indexOf('<script>alert(1)'), -1);
  assert.ok(page.body.indexOf('&lt;script&gt;alert(1)&lt;/script&gt;') !== -1);
  assert.strictEqual(page.body.indexOf('tok-CANARY'), -1);
  const usable = usableState(); usable.note = '<img src=x onerror=1>';
  const second = await get({ resolver: usable });
  assert.strictEqual(second.body.indexOf('<img src=x'), -1);
  assert.ok(second.body.indexOf('&lt;img src=x onerror=1&gt;') !== -1);
  assert.strictEqual(second.body.indexOf('tok-CANARY'), -1);
  const arg = page.calls.resolver[0];
  assert.strictEqual(arg.sessionTenantId, 't1');
  assert.strictEqual(arg.token, 'tok-CANARY');
  assert.strictEqual(arg.login, 'alice');
  assert.strictEqual(arg.productId, ALPHA);
});

test('N2 accessibility: notices are alerts with their words, headings are column headers, no colour only state', async () => {
  const pages = [await get({ resolver: resolvedOf('unreadable', { class: 'timeout' }) }), await get({ resolver: resolvedOf('no-file') }), await get({ resolver: resolvedOf('no-file'), products: [] }),
    await get({ resolver: resolvedOf('malformed', { reason: 'r' }) })];
  await withCorrupt({ modesText: '{ not json' }, async () => { pages.push(await get({ resolver: resolvedOf('no-file') })); });
  const openers = /^(Platform fault:|Could not read|No repository:|No rule file:|Malformed:)/;
  pages.forEach((p) => {
    const alerts = alertTexts(p.body);
    assert.ok(alerts.length >= 1);
    alerts.forEach((a) => assert.ok(openers.test(a), a));
    assert.ok(p.block.indexOf('<th scope="col">Setting</th>') !== -1);
    assert.ok(count(p.block, 'class="gv-v"') >= 7, 'values are text');
  });
  const usable = await get({ resolver: usableState() });
  assert.ok(/<span class="gv-force">In force: (your organisation|platform)<\/span>/.test(usable.block), 'the state is in words beside any class');
});

test('N3 performance: one resolver call, at most one hash query and one platform read per page', async () => {
  const page = await get({ resolver: resolvedOf('no-file'), countPlatform: true });
  assert.strictEqual(page.calls.resolver.length, 1);
  assert.ok(page.calls.hash.length <= 1);
  assert.ok(page.calls.platform <= 1);
  const zero = await get({ resolver: resolvedOf('no-file'), products: [], countPlatform: true });
  assert.strictEqual(zero.calls.resolver.length, 0);
  assert.ok(zero.calls.platform <= 1);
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
