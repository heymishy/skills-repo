'use strict';
// check-gac-s10b2a-rule-columns.js
// gac-s10b2a: every recorded check result carries the product, the hash of the rule file in force, the state of the read and the
// settings read (four nullable columns added by an additive migration), and the store can answer the latest hash for a product.
// The migration cannot be run on a real PostgreSQL database here: it is proved by the SQL text sent through a recording pool double
// and by the fake database (which treats ALTER TABLE and CREATE INDEX as no-ops). Plain Node, no framework.
// Run: node tests/check-gac-s10b2a-rule-columns.js

process.env.NODE_ENV = process.env.NODE_ENV || 'test';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { journeyFixture, journeyFixtureRes } = require('./helpers/journey-fixture');

const root = path.resolve(__dirname, '..');
const JOURNEY_PATH = path.join(root, 'src/web-ui/routes/journey.js');
const JOURNEY_STORE_PATH = path.join(root, 'src/web-ui/modules/journey-store.js');
const RESULTS_PATH = path.join(root, 'src/web-ui/modules/gate-check-results.js');
const MODES_FILE = path.join(root, 'governance', 'check-modes.json');
const realValidate = require(path.join(root, 'src/enforcement/cli-outer-loop.js')).validate;
const platformFloors = require(path.join(root, 'src/enforcement/platform-floors.js'));
const { interpretTenantRules, hashRuleText } = require(path.join(root, 'src/enforcement/tenant-rules.js'));
const { createFakeTestDb } = require(path.join(root, 'src/web-ui/adapters/fake-test-db.js'));
const results = require(RESULTS_PATH);
const tenantRules = require(path.join(root, 'src/web-ui/modules/tenant-rules.js'));
const cache = require(path.join(root, 'src/web-ui/modules/tenant-rules-cache.js'));
const reader = require(path.join(root, 'src/web-ui/adapters/tenant-rules-reader.js'));
const exportData = require(path.join(root, 'src/web-ui/adapters/export-data-source.js'));
const commitWriter = require(path.join(root, 'src/web-ui/adapters/artefact-commit-writer.js'));

// Spy on the module export, installed BEFORE journey.js is required.
const runCalls = [];
const realRun = results.runAndRecord;
results.runAndRecord = async function (args) {
  const rec = { args };
  runCalls.push(rec);
  rec.outcome = await realRun.apply(this, arguments);
  return rec.outcome;
};

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const norm = (s) => String(s).replace(/\r\n/g, '\n');
const squash = (s) => String(s).replace(/\s+/g, ' ').trim();

// -- Fixtures -----------------------------------------------------------------
const REFUSAL = 'this refusal stops the move on to the next stage';
const SHIPPED = JSON.parse(fs.readFileSync(MODES_FILE, 'utf8')).stages;
const floors = () => platformFloors.loadPlatformFloors().floors;
const READ_NONE = { outcome: 'no-file' };
const fileOut = (text) => ({ outcome: 'text', text });
const VALID_TEXT = '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":4}}';
const REJECTED_TEXT = '{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":1,"mystery":3},"unknownKey":true}';
const DISCOVERY_BLOCK_TEXT = '{"schemaVersion":1,"modes":{"discovery":"block"}}';

const DISCOVERY_PASS = ['# Discovery', '## Problem Statement', 'People cannot see what ran.', '## Who It Affects', 'Leads.', '## Why Now', 'The audit.',
  '## MVP Scope', 'A view.', '## Out of Scope', 'Switching checks to blocking.', '## Approved By', 'Hamish King, Platform Owner', ''].join('\n');
const DISCOVERY_FAIL = DISCOVERY_PASS.replace('The audit.', '');
function makeStory(blankScope) {
  const lines = ['# Story', '## Benefit Linkage', 'Metric 1 moves.', '## Architecture Constraints', 'ADR-013 applies.', '## Dependencies', '**Upstream:** gac-s1', '## Acceptance Criteria'];
  for (let i = 1; i <= 3; i++) lines.push('**AC' + i + ':** Given a, When b, Then c.');
  lines.push('## Out of Scope', blankScope ? '' : 'Switching checks to blocking.', '## Complexity Rating', '**Rating:** 2', '**Scope stability:** Stable', '');
  return lines.join('\n');
}
const STORY_PASS = makeStory(false);
const STORY_BAD_SCOPE = makeStory(true);

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s10b2a-'));
process.on('exit', () => { try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch (_) { /* ignore */ } });
const writeFile = (rel, content) => {
  const abs = path.join(tmpRoot, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
  return rel;
};

const TOKEN = 'tok-CANARY';
const T1 = { tenantId: 't1', productId: '11111111-1111-4111-8111-111111111111', owner: 'acme', repo: 'rules1' };

function makePool(tenant, opts) {
  const o = opts || {};
  return {
    query: async (sql, params) => {
      const text = String(sql);
      if (/^\s*SELECT repo_provider/i.test(text)) {
        if (params[0] !== tenant.productId || params[1] !== tenant.tenantId) return { rows: [] };
        return { rows: [{ repo_provider: 'github', repo_owner: o.noRepo ? null : tenant.owner, repo_name: o.noRepo ? null : tenant.repo }] };
      }
      if (/FROM journeys/i.test(text)) return { rows: [{ product_id: tenant.productId, tenant_id: tenant.tenantId }] };
      if (/FROM products/i.test(text)) return { rows: [{ repo_owner: tenant.owner, repo_name: tenant.repo }] };
      return { rows: [] };
    },
  };
}
const recordingPool = (rowsFor) => {
  const calls = [];
  const pool = { calls, query: async (sql, params) => { calls.push({ sql: squash(sql), params }); return rowsFor ? rowsFor(squash(sql), params) : { rows: [], rowCount: 0 }; } };
  return pool;
};
// A separate instance of the module (its own store), leaving the shared instance in the require cache so journey.js keeps using it.
const freshResults = () => { const key = require.resolve(RESULTS_PATH); const saved = require.cache[key]; delete require.cache[key]; const m = require(RESULTS_PATH); require.cache[key] = saved; return m; };

// A resolved rules object with the thirteen fields, as tenant-rules.js builds them.
function rulesOf(state, over) {
  const platform = interpretTenantRules(null, floors(), SHIPPED);
  return Object.assign({
    state, class: null, reason: null, hash: 'none', schemaVersion: null, settings: platform.settings, floors: floors(), rejections: [],
    notRecognised: [], notices: [], note: null, readAt: null, appliedToVerdict: false,
  }, over || {});
}
function rulesFromText(text, over) {
  const out = interpretTenantRules(text, floors(), SHIPPED);
  return rulesOf('file', Object.assign({
    settings: out.settings, rejections: out.rejections, notRecognised: out.notRecognised, notices: out.notices, hash: out.hash,
    schemaVersion: out.schemaVersion, note: out.note,
  }, over || {}));
}

const okValidate = (n) => () => ({ exitCode: 0, checks: Array.from({ length: n || 3 }, (_, i) => ({ name: 'check-' + (i + 1), result: 'pass', detail: '' })) });
// Unit helper: runs runAndRecord against a fresh fake database and returns the saved rows (raw columns).
async function record(over) {
  const db = createFakeTestDb();
  await results.wireGateCheckResults(db);
  const args = Object.assign({
    stage: 'discovery', absPath: 'x', repoRoot: 'y', validate: okValidate(3), tenantId: 't1', featureSlug: 'f', storyId: 's1', actor: 'alice',
  }, over || {});
  const outcome = await results.runAndRecord(args);
  const rows = await results.readResults({ tenantId: 't1', featureSlug: 'f' });
  return { outcome, rows, applied: rows.map((r) => (r.applied_settings ? JSON.parse(r.applied_settings) : null)) };
}

function freshJourney() {
  delete require.cache[require.resolve(JOURNEY_PATH)];
  delete require.cache[require.resolve(JOURNEY_STORE_PATH)];
  return { journey: require(JOURNEY_PATH), store: require(JOURNEY_STORE_PATH) };
}
function makeRes() {
  const res = journeyFixtureRes();
  res._headers = {}; res._status = null; res._text = '';
  const wh = res.writeHead; const en = res.end;
  res.writeHead = function (status, headers) { res._status = status; Object.assign(res._headers, headers || {}); return wh.call(res, status); };
  res.setHeader = (k, v) => { res._headers[k] = v; };
  res.end = function (b) { res._text += b || ''; return en.call(res, b); };
  return res;
}
async function quietly(fn) {
  const saved = {};
  ['log', 'info', 'warn', 'error', 'debug'].forEach((m) => { saved[m] = console[m]; console[m] = function () {}; });
  try { return await fn(); } finally { Object.keys(saved).forEach((m) => { console[m] = saved[m]; }); }
}

let seq = 0;
// opts: stage, pass (use the passing artefact), read (value or function), noReader, noProduct, noRepo, store (a store to set after wiring),
// accept, artefact (override text), story.
async function confirmWeb(opts) {
  const o = opts || {};
  const stage = o.stage || 'discovery';
  const tenant = T1;
  cache.resetRulesCache();
  runCalls.length = 0;
  const db = createFakeTestDb();
  results.wireGateCheckResults(db);
  if (o.store) results.setStore(o.store);
  const pool = makePool(tenant, { noRepo: o.noRepo });
  exportData.setDbPool(pool);
  commitWriter.setArtefactCommitAdapter(commitWriter.testCommitArtefact);
  const readDouble = o.read !== undefined ? o.read : READ_NONE;
  if (o.noReader) { reader.setReadTenantRulesFile(null); reader.setCheckRepositoryReadable(null); }
  else {
    reader.setReadTenantRulesFile(async (a) => (typeof readDouble === 'function' ? readDouble(a) : readDouble));
    reader.setCheckRepositoryReadable(async () => ({ outcome: 'readable' }));
  }
  const { journey, store } = freshJourney();
  store._clear();
  const j = store.createJourney('feat');
  store.setStoryList(j.journeyId, ['s1']);
  store.setJourneyFields(j.journeyId, { tenantId: tenant.tenantId, productId: o.noProduct ? null : tenant.productId });
  const sid = 'sid-' + (++seq);
  store.setActiveSession(j.journeyId, sid, stage);
  const artefact = o.artefact !== undefined ? o.artefact
    : (stage === 'discovery' ? (o.pass ? DISCOVERY_PASS : DISCOVERY_FAIL) : (stage === 'definition' ? STORY_BAD_SCOPE : DISCOVERY_FAIL));
  writeFile('artefacts/f/stories/s1.md', STORY_PASS);
  const rel = writeFile('artefacts/f/' + stage + '-' + seq + '.md', artefact);
  const session = { skillName: stage, done: true, artefactPath: rel, artefactContent: artefact, journeyId: j.journeyId, turns: [], systemPrompt: 't', _stageDone: true };
  journey.setJourneyStoreModule(store);
  journey.setRegisterHtmlSession(() => {});
  journey.setLinkSessionToJourney(() => {});
  journey.setRepoRoot(tmpRoot);
  journey.setGetHtmlSession((s) => (s === sid ? session : null));
  journey.setValidate(realValidate);
  journey.setPipelineStateWriter(() => {});
  journey.setWriteTrace(() => {});
  const req = journeyFixture({
    session: { accessToken: TOKEN, login: 'alice', tenantId: tenant.tenantId, csrfToken: 'c' },
    headers: o.accept ? { accept: o.accept } : {}, params: { journeyId: j.journeyId }, body: { _csrf: 'c' },
  });
  const res = makeRes();
  await quietly(() => journey.handlePostGateConfirm(req, res));
  let body = null; try { body = JSON.parse(res._text); } catch (_) { /* a redirect or a page */ }
  let page = null;
  if (res._status === 303 && /\/gate-notice$/.test(res._headers.Location || '')) {
    page = makeRes();
    await quietly(() => journey.handleGetGateNotice(req, page));
  }
  const rows = o.store ? [] : (await results.readResults({ tenantId: tenant.tenantId, featureSlug: 'feat' })).filter((x) => x.stage === stage);
  return { status: res._status, text: res._text, body, page: page ? page._text : null, rows, db, runCalls: runCalls.slice(), journeyId: j.journeyId, store };
}
const applied = (row) => JSON.parse(row.applied_settings);

// A store double that keeps rows, for the latest-hash tests, wired through the fake database.
async function wiredFake() { const db = createFakeTestDb(); await results.wireGateCheckResults(db); return db; }
async function seed(rowsSpec) {
  const rows = rowsSpec.map((s, i) => Object.assign(results.buildRows({ checks: [{ name: 'c', result: 'pass' }], mode: 'warn', tenantId: s.tenant, featureSlug: 'f', stage: 'discovery', actor: 'a', productId: s.product, rules: rulesOf('file', { hash: s.hash }) })[0], { recorded_at: s.at }));
  for (const r of rows) await results.saveResults([r]);
}

// -- T1 to T6: the migration (SQL text through a recording pool double) -------
const COLS4 = ['product_id', 'rule_file_hash', 'rule_file_state', 'applied_settings'];
async function migrationCalls() { const p = recordingPool(); await results.migrateGateCheckResultsSchema(p); return p.calls.map((c) => c.sql); }
const alters = (sqls) => sqls.filter((s) => /^ALTER TABLE gate_check_results/i.test(s));
test('T1 AC1 the table is created before the columns, and the indexes come after the columns', async () => {
  const sqls = await migrationCalls();
  assert.ok(/^CREATE TABLE IF NOT EXISTS gate_check_results/i.test(sqls[0]), sqls[0]);
  const firstAlter = sqls.findIndex((s) => /^ALTER TABLE gate_check_results/i.test(s));
  assert.ok(firstAlter > 0, 'there are ALTER TABLE statements after the create');
  sqls.forEach((s, i) => { if (/^ALTER TABLE/i.test(s)) assert.ok(i > 0); });
  sqls.forEach((s, i) => { if (/^CREATE INDEX/i.test(s)) assert.ok(i > sqls.map((x, k) => (/^ALTER TABLE/i.test(x) ? k : -1)).reduce((a, b) => Math.max(a, b), -1), 'index after every ALTER: ' + s); });
});
test('T2 AC1 AC2 each of the four columns is added once, nullable, with IF NOT EXISTS', async () => {
  const a = alters(await migrationCalls());
  assert.strictEqual(a.length, 4, a.join(' | '));
  COLS4.forEach((c) => {
    const m = a.filter((s) => s.indexOf('ADD COLUMN IF NOT EXISTS ' + c + ' ') !== -1);
    assert.strictEqual(m.length, 1, c);
    assert.ok(/ TEXT$/i.test(m[0]), c + ' is text: ' + m[0]);
  });
  a.forEach((s) => { assert.ok(!/NOT NULL/i.test(s) && !/DEFAULT/i.test(s), s); });
});
test('T3 AC1 the migration repeats safely and the fresh run equals the first run', async () => {
  const p = recordingPool();
  await results.migrateGateCheckResultsSchema(p);
  const first = p.calls.map((c) => c.sql);
  await results.migrateGateCheckResultsSchema(p);
  assert.deepStrictEqual(p.calls.slice(first.length).map((c) => c.sql), first);
  assert.deepStrictEqual(await migrationCalls(), first);
  const db = createFakeTestDb();
  await results.migrateGateCheckResultsSchema(db);
  await results.migrateGateCheckResultsSchema(db);
});
test('T4 AC3 the index on tenant, product and time, once, and the old index untouched', async () => {
  const sqls = await migrationCalls();
  const idx = sqls.filter((s) => s === 'CREATE INDEX IF NOT EXISTS gate_check_results_tenant_product ON gate_check_results (tenant_id, product_id, recorded_at)');
  assert.strictEqual(idx.length, 1);
  assert.strictEqual(sqls.filter((s) => s === 'CREATE INDEX IF NOT EXISTS gate_check_results_tenant_feature ON gate_check_results (tenant_id, feature_slug, recorded_at)').length, 1);
});
test('T5 AC2 the migration never updates, deletes, drops or truncates', async () => {
  (await migrationCalls()).forEach((s) => assert.ok(!/\b(UPDATE|DELETE|DROP|TRUNCATE)\b/i.test(s), s));
});
test('T6 AC1 production wiring runs the migration and wires the store', async () => {
  const fresh = freshResults();
  const p = recordingPool();
  await fresh.wireGateCheckResults(p);
  assert.ok(/^CREATE TABLE IF NOT EXISTS gate_check_results/i.test(p.calls[0].sql));
  assert.strictEqual(fresh.isWired(), true);
  const fresh2 = freshResults();
  const bad = { query: async () => { throw new Error('db down'); } };
  await assert.rejects(() => fresh2.wireGateCheckResults(bad), /db down/);
  assert.strictEqual(fresh2.isWired(), true);
});

// -- T7 to T10: fifteen columns, in step ---------------------------------------
const FIFTEEN = ['id', 'tenant_id', 'feature_slug', 'story_id', 'stage', 'check_id', 'result', 'mode', 'rule_version', 'actor', 'recorded_at', 'product_id', 'rule_file_hash', 'rule_file_state', 'applied_settings'];
test('T7 AC2 a row saved without the four values comes back with null in each', async () => {
  const db = await wiredFake();
  const params = ['id1', 't1', 'f', 's1', 'discovery', 'c', 'pass', 'warn', 'rv', 'alice', '2026-01-01T00:00:00.000Z', undefined, undefined, undefined, undefined];
  await db.query('INSERT INTO gate_check_results (' + FIFTEEN.join(', ') + ') VALUES (' + FIFTEEN.map((_, i) => '$' + (i + 1)).join(', ') + ')', params);
  const rows = await results.readResults({ tenantId: 't1', featureSlug: 'f' });
  assert.strictEqual(rows.length, 1);
  COLS4.forEach((c) => { assert.ok(Object.prototype.hasOwnProperty.call(rows[0], c), c); assert.strictEqual(rows[0][c], null, c); });
  assert.strictEqual(rows[0].check_id, 'c');
  assert.strictEqual(rows[0].actor, 'alice');
});
const mkRows = () => results.buildRows({ checks: [{ name: 'a', result: 'pass' }, { name: 'b', result: 'fail' }], mode: 'warn', tenantId: 't1', featureSlug: 'f', storyId: 's1', stage: 'discovery', actor: 'alice', productId: 'p1', rules: rulesFromText(VALID_TEXT) });
test('T8 AC2 the insert lists fifteen columns and reads fifteen parameters per row', async () => {
  const fresh = freshResults();
  const p = recordingPool();
  await fresh.wireGateCheckResults(p);
  p.calls.length = 0;
  await fresh.saveResults(fresh.buildRows({ checks: [{ name: 'a', result: 'pass' }, { name: 'b', result: 'fail' }], mode: 'warn', tenantId: 't1', featureSlug: 'f', stage: 'discovery', actor: 'alice', productId: 'p1', rules: rulesFromText(VALID_TEXT) }));
  assert.strictEqual(p.calls.length, 1);
  const sql = p.calls[0].sql;
  assert.ok(sql.indexOf('INSERT INTO gate_check_results (' + FIFTEEN.join(', ') + ') VALUES ') === 0, sql);
  const groups = sql.slice(sql.indexOf('VALUES ') + 7).split('), (');
  assert.strictEqual(groups.length, 2);
  assert.strictEqual(groups[0], '(' + Array.from({ length: 15 }, (_, i) => '$' + (i + 1)).join(', '));
  assert.strictEqual(groups[1], Array.from({ length: 15 }, (_, i) => '$' + (i + 16)).join(', ') + ')');
  assert.strictEqual(p.calls[0].params.length, 30);
});
test('T9 AC2 two rows keep their own fifteen values on the fake database', async () => {
  await wiredFake();
  const a = Object.assign(mkRows()[0], { product_id: 'pA', rule_file_hash: 'hA', rule_file_state: 'file', applied_settings: '{"a":1}' });
  const b = Object.assign(mkRows()[1], { product_id: 'pB', rule_file_hash: 'none', rule_file_state: 'no-file', applied_settings: '{"b":2}' });
  await results.saveResults([a, b]);
  const rows = await results.readResults({ tenantId: 't1', featureSlug: 'f' });
  assert.strictEqual(rows.length, 2);
  [a, b].forEach((want) => { const got = rows.find((r) => r.id === want.id); FIFTEEN.forEach((c) => assert.strictEqual(got[c], want[c], c)); });
});
test('T10 AC2 the select lists all fifteen columns and returns all fifteen keys', async () => {
  const fresh = freshResults();
  const p = recordingPool();
  await fresh.wireGateCheckResults(p);
  p.calls.length = 0;
  await fresh.readResults({ tenantId: 't1', featureSlug: 'f' });
  assert.ok(p.calls[0].sql.indexOf('SELECT ' + FIFTEEN.join(', ') + ' FROM gate_check_results WHERE tenant_id = $1 AND feature_slug = $2') === 0, p.calls[0].sql);
  await wiredFake();
  await results.saveResults(mkRows());
  const rows = await results.readResults({ tenantId: 't1', featureSlug: 'f' });
  assert.deepStrictEqual(Object.keys(rows[0]).sort(), FIFTEEN.slice().sort());
  assert.strictEqual((await results.readResults({ tenantId: 't2', featureSlug: 'f' })).length, 0);
  assert.strictEqual((await results.readResults({ tenantId: 't1', featureSlug: 'other' })).length, 0);
});

// -- T11 to T17: latestRuleFileHash --------------------------------------------
test('T11 AC13 the exported method exists and passes the tenant then the product', async () => {
  const fresh = freshResults();
  assert.strictEqual(typeof fresh.latestRuleFileHash, 'function');
  const seen = [];
  fresh.setStore({ insert: async () => {}, select: async () => [], latestRuleFileHash: async (t, p) => { seen.push([t, p]); return { hash: 'h', recordedAt: '2026-01-01T00:00:00.000Z' }; } });
  const out = await fresh.latestRuleFileHash('t1', 'p1');
  assert.deepStrictEqual(seen, [['t1', 'p1']]);
  assert.deepStrictEqual(out, { hash: 'h', recordedAt: '2026-01-01T00:00:00.000Z' });
});
test('T12 AC13 unwired and older doubles throw the unwired error', async () => {
  const fresh = freshResults();
  await assert.rejects(async () => fresh.latestRuleFileHash('t1', 'p1'), /Adapter not wired: gateCheckResultsStore/);
  fresh.setStore({ insert: async () => {}, select: async () => [] });
  await assert.rejects(async () => fresh.latestRuleFileHash('t1', 'p1'), /Adapter not wired: gateCheckResultsStore/);
});
test('T13 AC13 the exact statement and parameters', async () => {
  const fresh = freshResults();
  const p = recordingPool();
  await fresh.wireGateCheckResults(p);
  p.calls.length = 0;
  await fresh.latestRuleFileHash('t1', 'p1');
  assert.strictEqual(p.calls.length, 1);
  assert.strictEqual(p.calls[0].sql, 'SELECT rule_file_hash, recorded_at FROM gate_check_results WHERE tenant_id = $1 AND product_id = $2 ORDER BY recorded_at DESC LIMIT 1');
  assert.deepStrictEqual(p.calls[0].params, ['t1', 'p1']);
});
test('T14 AC13 the latest row of that tenant and product only', async () => {
  await wiredFake();
  await seed([
    { tenant: 't1', product: 'p1', hash: 'old', at: '2026-01-01T00:00:00.000Z' }, { tenant: 't1', product: 'p1', hash: 't1p1', at: '2026-01-02T00:00:00.000Z' },
    { tenant: 't2', product: 'p1', hash: 't2p1', at: '2026-01-03T00:00:00.000Z' }, { tenant: 't1', product: 'p2', hash: 't1p2', at: '2026-01-04T00:00:00.000Z' },
  ]);
  assert.deepStrictEqual(await results.latestRuleFileHash('t1', 'p1'), { hash: 't1p1', recordedAt: '2026-01-02T00:00:00.000Z' });
  assert.deepStrictEqual(await results.latestRuleFileHash('t2', 'p1'), { hash: 't2p1', recordedAt: '2026-01-03T00:00:00.000Z' });
  assert.deepStrictEqual(await results.latestRuleFileHash('t1', 'p2'), { hash: 't1p2', recordedAt: '2026-01-04T00:00:00.000Z' });
});
test('T15 AC13 latest by time, not by insertion order', async () => {
  await wiredFake();
  await seed([
    { tenant: 't1', product: 'p1', hash: 'first', at: '2026-01-01T00:00:00.000Z' }, { tenant: 't1', product: 'p1', hash: 'latest', at: '2026-03-01T00:00:00.000Z' },
    { tenant: 't1', product: 'p1', hash: 'middle', at: '2026-02-01T00:00:00.000Z' },
  ]);
  assert.strictEqual((await results.latestRuleFileHash('t1', 'p1')).hash, 'latest');
});
test('T16 AC13 nothing for a product with no rows', async () => {
  await wiredFake();
  await seed([{ tenant: 't2', product: 'p9', hash: 'x', at: '2026-01-01T00:00:00.000Z' }]);
  assert.strictEqual(await results.latestRuleFileHash('t1', 'p9'), null);
  assert.strictEqual(await results.latestRuleFileHash('t1', 'p-none'), null);
  assert.strictEqual(await results.latestRuleFileHash('t1', ''), null);
});
test('T17 AC13 recordedAt is an ISO 8601 string, with exactly two keys', async () => {
  const when = new Date('2026-05-05T05:05:05.123Z');
  const fresh = freshResults();
  await fresh.wireGateCheckResults(recordingPool((sql) => (/^SELECT rule_file_hash/.test(sql) ? { rows: [{ rule_file_hash: 'h', recorded_at: when }] } : { rows: [] })));
  const a = await fresh.latestRuleFileHash('t1', 'p1');
  assert.strictEqual(a.recordedAt, when.toISOString());
  assert.deepStrictEqual(Object.keys(a).sort(), ['hash', 'recordedAt']);
  await wiredFake();
  await seed([{ tenant: 't1', product: 'p1', hash: 'h', at: when.toISOString() }]);
  const b = await results.latestRuleFileHash('t1', 'p1');
  assert.strictEqual(typeof b.recordedAt, 'string');
  assert.strictEqual(b.recordedAt, new Date(b.recordedAt).toISOString());
  assert.deepStrictEqual(Object.keys(b).sort(), ['hash', 'recordedAt']);
});

// -- T18 to T35: recording (unit) ------------------------------------------------
test('T18 AC4 a readable valid file records state file and the file hash', async () => {
  const want = hashRuleText(VALID_TEXT);
  const { rows } = await record({ rules: rulesFromText(VALID_TEXT), productId: 'p1' });
  assert.strictEqual(rows.length, 3);
  rows.forEach((r) => { assert.strictEqual(r.rule_file_state, 'file'); assert.strictEqual(r.rule_file_hash, want); assert.ok(/^[0-9a-f]{64}$/.test(r.rule_file_hash)); });
});
test('T19 AC5 the three confirmed absences record the state and the text none', async () => {
  for (const [state, productId] of [['no-file', 'p1'], ['no-repository', 'p1'], ['no-product', undefined]]) {
    const { rows } = await record({ rules: rulesOf(state, { hash: 'stale-hash' }), productId, validate: okValidate(1) });
    assert.strictEqual(rows[0].rule_file_state, state);
    assert.strictEqual(rows[0].rule_file_hash, 'none', state);
    assert.strictEqual(rows[0].product_id, productId === undefined ? null : productId);
  }
});
test('T20 test mode records not-read-test-mode and none', async () => {
  const { rows } = await record({ rules: rulesOf('not-read-test-mode', { hash: 'stale-hash' }), productId: 'p1', validate: okValidate(1) });
  assert.strictEqual(rows[0].rule_file_state, 'not-read-test-mode');
  assert.strictEqual(rows[0].rule_file_hash, 'none');
});
test('T21 AC6 the product id is on every row', async () => {
  const { rows } = await record({ rules: rulesFromText(VALID_TEXT), productId: 'P', validate: okValidate(5) });
  assert.strictEqual(rows.length, 5);
  rows.forEach((r) => assert.strictEqual(r.product_id, 'P'));
});
test('T22 AC6 the product id never comes from the rules object', async () => {
  const decoy = rulesFromText(VALID_TEXT, { productId: 'DECOY', product_id: 'DECOY' });
  (await record({ rules: decoy, productId: 'P' })).rows.forEach((r) => assert.strictEqual(r.product_id, 'P'));
  (await record({ rules: decoy })).rows.forEach((r) => assert.strictEqual(r.product_id, null));
});
test('T23 AC6b no product is recorded as null at the function', async () => {
  for (const pid of [undefined, null, '']) {
    const { rows } = await record({ rules: rulesOf('no-product'), productId: pid });
    rows.forEach((r) => { assert.strictEqual(r.product_id, null); assert.strictEqual(r.rule_file_state, 'no-product'); });
  }
});
test('T24 AC7 the settings, the rejection, the unknown keys and the schema version are recorded', async () => {
  const rules = rulesFromText(REJECTED_TEXT);
  assert.ok(rules.rejections.length >= 1 && rules.notRecognised.length === 2);
  const { applied: a } = await record({ rules, productId: 'p1', validate: okValidate(1) });
  assert.deepStrictEqual(a[0].settings, JSON.parse(JSON.stringify(rules.settings)));
  assert.deepStrictEqual(a[0].rejections, rules.rejections.map((r) => ({ setting: r.setting, given: r.given, floor: r.floor, reason: r.reason })));
  assert.ok(a[0].notRecognised.indexOf('unknownKey') !== -1 && a[0].notRecognised.indexOf('thresholds.mystery') !== -1);
  assert.strictEqual(a[0].schemaVersion, 1);
});
test('T25 AC7 exactly the six keys, stored as text', async () => {
  const { rows } = await record({ rules: rulesFromText(VALID_TEXT, { note: 'a note', readAt: 5 }), productId: 'p1', validate: okValidate(1) });
  assert.strictEqual(typeof rows[0].applied_settings, 'string');
  const o = JSON.parse(rows[0].applied_settings);
  assert.deepStrictEqual(Object.keys(o).sort(), ['appliedToVerdict', 'notRecognised', 'noticeKinds', 'rejections', 'schemaVersion', 'settings']);
});
test('T26 AC8 notice kinds are recorded, never notice text', async () => {
  const rules = rulesFromText(VALID_TEXT, { notices: [{ kind: 'floors-unreadable', text: 'LONG-NOTICE-TEXT-CANARY' }, { kind: 'modes-unreadable', text: 'OTHER-TEXT-CANARY' }] });
  const { rows, applied: a } = await record({ rules, productId: 'p1', validate: okValidate(1) });
  assert.deepStrictEqual(a[0].noticeKinds, ['floors-unreadable', 'modes-unreadable']);
  assert.ok(rows[0].applied_settings.indexOf('CANARY') === -1);
});
test('T27 AC9 a raised minimum at the definition stage records appliedToVerdict true', async () => {
  const { applied: a } = await record({ stage: 'definition', rules: rulesFromText(VALID_TEXT), productId: 'p1', validate: okValidate(2) });
  a.forEach((x) => assert.strictEqual(x.appliedToVerdict, true));
});
test('T28 AC9 appliedToVerdict is read after the validator call', async () => {
  for (const stage of ['definition', 'definition-of-ready']) {
    const rules = rulesFromText(VALID_TEXT);
    assert.strictEqual(rules.appliedToVerdict, false);
    let during = null;
    const validate = (a, g, r, c, settings) => { during = rules.appliedToVerdict; return { exitCode: 0, checks: [{ name: 'c', result: 'pass', detail: '' }], settingsSeen: settings }; };
    const { applied: a } = await record({ stage, rules, productId: 'p1', validate });
    assert.strictEqual(during, true, 'the flag was already set while the validator ran: ' + stage);
    assert.strictEqual(a[0].appliedToVerdict, true, stage);
    assert.strictEqual(a[0].appliedToVerdict, rules.appliedToVerdict);
  }
  const thrower = () => { throw new Error('boom'); };
  const r = await record({ stage: 'definition', rules: rulesFromText(VALID_TEXT), productId: 'p1', validate: thrower });
  assert.strictEqual(r.rows.length, 0);
});
test('T29 AC9b a stricter mode at discovery is recorded as the mode, not as settings applied to a verdict', async () => {
  const { rows, applied: a } = await record({ stage: 'discovery', rules: rulesFromText(DISCOVERY_BLOCK_TEXT), productId: 'p1' });
  rows.forEach((r) => assert.strictEqual(r.mode, 'block'));
  a.forEach((x) => assert.strictEqual(x.appliedToVerdict, false));
});
test('T30 AC9b the same for benefit-metric and test-plan', async () => {
  for (const stage of ['benefit-metric', 'test-plan']) {
    const text = '{"schemaVersion":1,"modes":{"' + stage + '":"block"}}';
    const { rows, applied: a } = await record({ stage, rules: rulesFromText(text), productId: 'p1' });
    rows.forEach((r) => assert.strictEqual(r.mode, 'block', stage));
    a.forEach((x) => assert.strictEqual(x.appliedToVerdict, false, stage));
  }
});
const manyText = (n, len, note) => JSON.stringify(Object.assign({ schemaVersion: 1 }, Object.fromEntries(Array.from({ length: n }, (_, i) => ['k' + String(i + 1).padStart(2, '0') + 'x'.repeat(len - 3), true])), note ? { note } : {}));
test('T31 AC15 at most 20 unknown keys, each at most 100 code points', async () => {
  const rules = rulesFromText(manyText(30, 200));
  assert.strictEqual(rules.notRecognised.length, 30);
  const { applied: a } = await record({ rules, productId: 'p1', validate: okValidate(1) });
  assert.strictEqual(a[0].notRecognised.length, 20);
  a[0].notRecognised.forEach((e, i) => { assert.ok(Array.from(e).length <= 100); assert.strictEqual(e, rules.notRecognised[i].slice(0, 100)); });
});
test('T32 AC15 truncation is by code point and never splits a pair', async () => {
  const key = '\u{1F600}'.repeat(200);
  const rules = rulesFromText(JSON.stringify({ schemaVersion: 1, [key]: true }));
  const { rows } = await record({ rules, productId: 'p1', validate: okValidate(1) });
  const a = JSON.parse(rows[0].applied_settings);
  assert.strictEqual(a.notRecognised.length, 1);
  assert.strictEqual(Array.from(a.notRecognised[0]).length, 100);
  assert.strictEqual(a.notRecognised[0].length, 200);
  assert.ok(!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(a.notRecognised[0]), 'no lone surrogate');
});
test('T33 AC15 the boundaries: 19, 20, 21 keys, and 100 and 101 code points; first 20 in file order', async () => {
  const keys = (n) => JSON.stringify(Object.assign({ schemaVersion: 1 }, Object.fromEntries(Array.from({ length: n }, (_, i) => ['k' + String(i + 1).padStart(2, '0'), true]))));
  for (const [n, want] of [[19, 19], [20, 20], [21, 20]]) {
    const { applied: a } = await record({ rules: rulesFromText(keys(n)), productId: 'p1', validate: okValidate(1) });
    assert.strictEqual(a[0].notRecognised.length, want, String(n));
    assert.deepStrictEqual(a[0].notRecognised, Array.from({ length: want }, (_, i) => 'k' + String(i + 1).padStart(2, '0')));
    assert.ok(!Object.prototype.hasOwnProperty.call(a[0], 'dropped') && !Object.prototype.hasOwnProperty.call(a[0], 'notRecognisedDropped'));
  }
  const k100 = 'a'.repeat(100); const k101 = 'b'.repeat(101);
  const { applied: b } = await record({ rules: rulesFromText(JSON.stringify({ schemaVersion: 1, [k100]: 1, [k101]: 1 })), productId: 'p1', validate: okValidate(1) });
  assert.deepStrictEqual(b[0].notRecognised, [k100, 'b'.repeat(100)]);
});
test('T34 AC15 the note and the file text are not stored', async () => {
  const text = manyText(30, 200, 'NOTE-CANARY-' + 'n'.repeat(480));
  const rules = rulesFromText(text);
  assert.ok(rules.note && rules.note.indexOf('NOTE-CANARY') === 0, 'the interpreter kept the note');
  const { rows } = await record({ rules, productId: 'p1', validate: okValidate(2) });
  rows.forEach((r) => { assert.ok(r.applied_settings.indexOf('NOTE-CANARY') === -1); assert.ok(JSON.stringify(r).indexOf('NOTE-CANARY') === -1); assert.ok(JSON.stringify(r).indexOf(text.slice(0, 60)) === -1); });
  const bad = rulesFromText(JSON.stringify({ schemaVersion: 1, note: 'REJECTED-NOTE-CANARY' + 'z'.repeat(600) }));
  assert.ok(bad.rejections.some((r) => r.setting === 'note'));
  const { rows: r2 } = await record({ rules: bad, productId: 'p1', validate: okValidate(1) });
  assert.ok(r2[0].applied_settings.indexOf('REJECTED-NOTE-CANARY') === -1, 'a rejected note text is not stored either');
});
test('T35 AC15 control characters in a key are stored as escaped JSON text', async () => {
  const key = 'line\nbreak\tand';
  const rules = rulesFromText(JSON.stringify({ schemaVersion: 1, [key]: true }));
  assert.deepStrictEqual(rules.notRecognised, [key]);
  const { rows } = await record({ rules, productId: 'p1', validate: okValidate(1) });
  assert.ok(!/[\n\t\r]/.test(rows[0].applied_settings));
  assert.deepStrictEqual(JSON.parse(rows[0].applied_settings).notRecognised, [key]);
});

test('T55 AC7 a rules object with no settings still stores exactly the six keys, settings null', async () => {
  const rules = rulesOf('file', { hash: hashRuleText(VALID_TEXT) });
  delete rules.settings;
  const { rows } = await record({ rules, productId: 'p1', validate: okValidate(1) });
  const o = JSON.parse(rows[0].applied_settings);
  assert.deepStrictEqual(Object.keys(o).sort(), ['appliedToVerdict', 'notRecognised', 'noticeKinds', 'rejections', 'schemaVersion', 'settings']);
  assert.strictEqual(o.settings, null);
});
test('T56 AC4 a rules object with no state is recorded as a null state, never as file', async () => {
  const rules = rulesOf(undefined, { hash: hashRuleText(VALID_TEXT) });
  const { rows } = await record({ rules, productId: 'p1', validate: okValidate(1) });
  assert.strictEqual(rows[0].rule_file_state, null);
  assert.strictEqual(rows[0].rule_file_hash, 'none');
});

// -- T36 to T47, T53: through the gate confirm ------------------------------------
test('T36 AC4 the real hash through the gate confirm, CRLF or LF', async () => {
  const lf = VALID_TEXT; const crlf = '{\r\n"schemaVersion":1,\r\n"thresholds":{"acceptanceCriteriaMinimum":4}\r\n}';
  const r = await confirmWeb({ read: fileOut(crlf) });
  assert.ok(r.rows.length >= 1);
  const want = hashRuleText(crlf);
  assert.strictEqual(hashRuleText(crlf), hashRuleText(crlf.replace(/\r\n/g, '\n')));
  r.rows.forEach((x) => { assert.strictEqual(x.rule_file_state, 'file'); assert.strictEqual(x.rule_file_hash, want); });
  assert.notStrictEqual(hashRuleText(lf), 'none');
});
test('T37 AC5 the absences through the gate confirm', async () => {
  const a = await confirmWeb({ read: READ_NONE });
  const b = await confirmWeb({ noRepo: true });
  const c = await confirmWeb({ noProduct: true });
  [[a, 'no-file'], [b, 'no-repository'], [c, 'no-product']].forEach(([r, state]) => {
    assert.ok(r.rows.length >= 1, state);
    r.rows.forEach((x) => { assert.strictEqual(x.rule_file_state, state); assert.strictEqual(x.rule_file_hash, 'none'); });
  });
});
test('T38 AC6 AC6b the product id and no product through the gate confirm', async () => {
  const a = await confirmWeb({ read: READ_NONE });
  assert.ok(a.rows.length >= 1);
  a.rows.forEach((x) => assert.strictEqual(x.product_id, T1.productId));
  const b = await confirmWeb({ noProduct: true });
  assert.ok(b.rows.length >= 1);
  b.rows.forEach((x) => { assert.strictEqual(x.product_id, null); assert.strictEqual(x.rule_file_state, 'no-product'); });
});
test('T39 AC6 the handler passes productId as its own argument', async () => {
  const a = await confirmWeb({ read: READ_NONE });
  assert.strictEqual(a.runCalls.length, 1);
  assert.strictEqual(a.runCalls[0].args.productId, T1.productId);
  assert.ok(!('productId' in a.runCalls[0].args.rules) && !('product_id' in a.runCalls[0].args.rules));
  const b = await confirmWeb({ noProduct: true });
  assert.strictEqual(b.runCalls[0].args.productId, null);
});
test('T40 AC7 the rejected setting and unknown key through the confirm', async () => {
  const r = await confirmWeb({ read: fileOut(REJECTED_TEXT) });
  assert.ok(r.rows.length >= 1);
  const a = applied(r.rows[0]);
  assert.deepStrictEqual(Object.keys(a).sort(), ['appliedToVerdict', 'notRecognised', 'noticeKinds', 'rejections', 'schemaVersion', 'settings']);
  assert.ok(a.rejections.length >= 1 && ['setting', 'given', 'floor', 'reason'].every((k) => k in a.rejections[0]));
  assert.ok(a.notRecognised.indexOf('unknownKey') !== -1);
  assert.strictEqual(a.schemaVersion, 1);
});
test('T41 AC9 a raised minimum at the definition stage through the confirm', async () => {
  const r = await confirmWeb({ stage: 'definition', read: fileOut(VALID_TEXT) });
  assert.ok(r.rows.length >= 1);
  r.rows.forEach((x) => assert.strictEqual(applied(x).appliedToVerdict, true));
});
test('T42 AC9b a stricter mode at discovery through the confirm', async () => {
  const r = await confirmWeb({ read: fileOut(DISCOVERY_BLOCK_TEXT) });
  assert.strictEqual(r.status, 422, r.text);
  assert.ok(r.rows.length >= 1);
  r.rows.forEach((x) => { assert.strictEqual(x.mode, 'block'); assert.strictEqual(applied(x).appliedToVerdict, false); });
});
test('T43 AC10 an unreadable file records nothing', async () => {
  const r = await confirmWeb({ read: { outcome: 'unreadable', class: 'fetch-failed' } });
  assert.strictEqual(r.status, 502, r.text);
  assert.strictEqual(r.rows.length, 0);
  assert.strictEqual(r.runCalls.length, 0);
});
test('T44 AC10 a malformed file records nothing', async () => {
  const r = await confirmWeb({ read: fileOut('{ not json') });
  assert.strictEqual(r.status, 422, r.text);
  assert.strictEqual(r.body.error, 'rule-file-malformed');
  assert.strictEqual(r.rows.length, 0);
  assert.strictEqual(r.runCalls.length, 0);
});
test('T45 AC11 a failed save says Not recorded and not the refusal sentence', async () => {
  const store = { insert: async () => { throw new Error('db down'); }, select: async () => [], latestRuleFileHash: async () => null };
  const r = await confirmWeb({ read: fileOut(VALID_TEXT), store, accept: 'text/html', pass: true });
  assert.strictEqual(r.status, 303, r.text);
  assert.ok(r.page && r.page.indexOf('Not recorded') !== -1, String(r.page).slice(0, 300));
  assert.ok(r.page.indexOf('the results of the rule checks for this stage could not be saved.') !== -1);
  assert.ok(r.page.indexOf(REFUSAL) === -1);
});
test('T46 AC11 a refusal does not say Not recorded and carries the refusal sentence', async () => {
  const blocked = await confirmWeb({ read: fileOut(DISCOVERY_BLOCK_TEXT) });
  assert.strictEqual(blocked.status, 422);
  assert.ok(blocked.text.indexOf(REFUSAL) !== -1 && blocked.text.indexOf('Not recorded') === -1);
  const unreadable = await confirmWeb({ read: { outcome: 'unreadable', class: 'fetch-failed' } });
  assert.ok(unreadable.text.indexOf(REFUSAL) !== -1 && unreadable.text.indexOf('Not recorded') === -1, unreadable.text);
  const malformed = await confirmWeb({ read: fileOut('{ not json') });
  assert.ok(malformed.text.indexOf(REFUSAL) !== -1 && malformed.text.indexOf('Not recorded') === -1, malformed.text);
});
test('T47 AC12 test mode, fake database, no reader', async () => {
  const r = await confirmWeb({ noReader: true });
  assert.ok(r.rows.length >= 1);
  r.rows.forEach((x) => { assert.strictEqual(x.rule_file_state, 'not-read-test-mode'); assert.strictEqual(x.rule_file_hash, 'none'); });
  const fresh = freshResults();
  const out = await fresh.runAndRecord({ stage: 'discovery', absPath: 'x', repoRoot: 'y', validate: okValidate(2), tenantId: 't1', featureSlug: 'f', actor: 'alice', rules: rulesOf('not-read-test-mode') });
  assert.deepStrictEqual(out, { ran: false });
  reader.setReadTenantRulesFile(null);
});
test('T53 results stay append-only', async () => {
  const p = recordingPool();
  const fresh = freshResults();
  await fresh.wireGateCheckResults(p);
  await fresh.saveResults(fresh.buildRows({ checks: [{ name: 'a', result: 'pass' }], mode: 'warn', tenantId: 't1', featureSlug: 'f', stage: 'discovery', actor: 'a', productId: 'p1', rules: rulesOf('no-file') }));
  await fresh.readResults({ tenantId: 't1', featureSlug: 'f' });
  await fresh.latestRuleFileHash('t1', 'p1');
  p.calls.forEach((c) => { assert.ok(/^(SELECT|INSERT|CREATE|ALTER)\b/.test(c.sql), c.sql); assert.ok(!/\b(UPDATE|DELETE|TRUNCATE|DROP)\b/i.test(c.sql), c.sql); });
  Object.keys(fresh).forEach((k) => assert.ok(!/update|delete|remove|truncate/i.test(k), 'no export changes or removes a result: ' + k));
});

// -- T48 to T52: the check list and hygiene ------------------------------------
const child = (args) => spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', env: process.env });
test('T48 AC14 scripts/check-gate-list.js passes', () => {
  const r = child(['scripts/check-gate-list.js']);
  assert.strictEqual(r.status, 0, (r.stdout || '') + (r.stderr || ''));
  assert.ok(/OK/.test(String(r.stdout).trim().split('\n').pop()));
});
function listFailures(overrideText) {
  const list = JSON.parse(fs.readFileSync(path.join(root, 'governance', 'check-list.json'), 'utf8'));
  const bad = []; let journeyEntries = 0; const texts = {};
  const lines = (file) => {
    if (!texts[file]) texts[file] = norm(file === 'src/web-ui/routes/journey.js' && overrideText != null ? overrideText : fs.readFileSync(path.join(root, file), 'utf8')).split('\n');
    return texts[file];
  };
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== 'object') return;
    if (typeof node.file === 'string' && /^src\/web-ui\/(routes\/journey|modules\/gate-check-results)\.js$/.test(node.file) && Number.isInteger(node.line)) {
      if (node.file === 'src/web-ui/routes/journey.js') journeyEntries++;
      const text = String(node.text || node.code || node.cited || '').trim();
      const actual = lines(node.file)[node.line - 1];
      if (text && (actual === undefined || actual.indexOf(text) === -1)) bad.push(node.file + ':' + node.line);
    }
    Object.keys(node).forEach((k) => walk(node[k]));
  };
  walk(list);
  return { bad, journeyEntries };
}
test('T49 AC14 every cited line is still true and at least 14 journey.js entries remain', () => {
  const f = listFailures();
  assert.deepStrictEqual(f.bad, []);
  assert.ok(f.journeyEntries >= 14, String(f.journeyEntries));
});
test('T50 AC14 negative control: a blank line at the top of journey.js makes an entry fail', () => {
  assert.ok(listFailures('\n' + fs.readFileSync(JOURNEY_PATH, 'utf8')).bad.length >= 1);
});
test('T51 AC14 the four neighbouring suites still pass unchanged', () => {
  ['tests/check-gac-s4-web-check-results.js', 'tests/check-gac-s1-check-list.js', 'tests/check-gac-s10c2-web-modes.js', 'tests/check-gac-s10b1c1-confirm-refusal.js'].forEach((f) => {
    const r = child([f]);
    assert.strictEqual(r.status, 0, f + '\n' + String(r.stdout).slice(-600) + String(r.stderr).slice(-300));
  });
});
test('T52 hygiene: every request in this file is built with the journey fixture', () => {
  const r = child(['scripts/check-journey-fixture-usage.js', 'tests/check-gac-s10b2a-rule-columns.js']);
  assert.strictEqual(r.status, 0, (r.stdout || '') + (r.stderr || ''));
});

// -- Non-functional ---------------------------------------------------------------
test('N1 performance: the lookup filters and orders on exactly the index columns', async () => {
  const sqls = await migrationCalls();
  const idx = sqls.find((s) => /gate_check_results_tenant_product/.test(s));
  const cols = /\(([^)]*)\)$/.exec(idx)[1].split(',').map((x) => x.trim());
  const fresh = freshResults();
  const p = recordingPool();
  await fresh.wireGateCheckResults(p);
  p.calls.length = 0;
  await fresh.latestRuleFileHash('t1', 'p1');
  const q = p.calls[0].sql;
  const where = /WHERE (.*) ORDER BY (\w+)/.exec(q);
  assert.deepStrictEqual(where[1].split(' AND ').map((x) => x.split(' = ')[0]), cols.slice(0, 2));
  assert.strictEqual(where[2], cols[2]);
});
test('N2 security: tenant scope, and neither the token nor the file text is stored', async () => {
  const text = manyText(3, 20, 'NOTE-CANARY-xyz');
  const r = await confirmWeb({ read: fileOut(text) });
  assert.ok(r.rows.length >= 1);
  r.rows.forEach((x) => { const s = JSON.stringify(x); assert.ok(s.indexOf(TOKEN) === -1 && s.indexOf('NOTE-CANARY') === -1 && s.indexOf(text) === -1); });
  const fresh = freshResults();
  const p = recordingPool();
  await fresh.wireGateCheckResults(p);
  p.calls.length = 0;
  await fresh.latestRuleFileHash('tX', 'pX');
  assert.ok(p.calls[0].sql.indexOf('tenant_id = $1') !== -1 && p.calls[0].params[0] === 'tX');
});
test('N3 audit: every row of a file run is fully described', async () => {
  const r = await confirmWeb({ read: fileOut(VALID_TEXT), pass: true });
  assert.ok(r.rows.length >= 1);
  r.rows.forEach((x) => {
    assert.ok(x.product_id && x.rule_file_hash && x.rule_file_hash !== 'none' && x.rule_file_state === 'file');
    assert.doesNotThrow(() => JSON.parse(x.applied_settings));
    assert.ok(x.rule_version && x.actor);
  });
});

(async () => {
  let passed = 0; let failed = 0;
  for (const t of tests) {
    try { await t.fn(); passed++; console.log('  PASS: ' + t.name); } catch (err) { failed++; console.log('  FAIL: ' + t.name + '\n       ' + String(err && err.stack || err).split('\n').slice(0, 4).join('\n       ')); }
  }
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
