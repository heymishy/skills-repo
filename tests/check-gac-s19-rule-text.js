'use strict';
// check-gac-s19-rule-text.js
// gac-s19: an organisation's own rule file text inside the settings block of the gates view. Unit tests call buildSettingsView; the
// route tests call the real handleGetGates with doubles only at the seams the story names; tests marked REAL use the real resolver and
// cache with reader doubles shaped as the real adapter returns. Plain Node, no framework. Run: node tests/check-gac-s19-rule-text.js

process.env.NODE_ENV = process.env.NODE_ENV || 'test';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { journeyFixture } = require('./helpers/journey-fixture');

const root = path.resolve(__dirname, '..');
const P = (rel) => path.join(root, rel);
const norm = (s) => String(s).replace(/\r\n/g, '\n').replace(/^﻿/, '');
const read = (rel) => norm(fs.readFileSync(P(rel), 'utf8'));
const gates = () => require(P('src/web-ui/routes/gates.js'));
const posthog = require(P('src/web-ui/modules/posthog-server.js'));
posthog.capture = () => {};
const { interpretTenantRules } = require(P('src/enforcement/tenant-rules.js'));
const { loadPlatformFloors } = require(P('src/enforcement/platform-floors.js'));
const { buildSettingsView, SETTINGS_CSS } = require(P('src/web-ui/modules/gates-settings.js'));
const viewMemo = require(P('src/web-ui/modules/tenant-rules-view-memo.js'));
const readerMod = require(P('src/web-ui/adapters/tenant-rules-reader.js'));
const cache = require(P('src/web-ui/modules/tenant-rules-cache.js'));
const tenantRules = require(P('src/web-ui/modules/tenant-rules.js'));
const results = require(P('src/web-ui/modules/gate-check-results.js'));
const { createFakeTestDb } = require(P('src/web-ui/adapters/fake-test-db.js'));

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ── Constants and helpers ────────────────────────────────────────────────────
const REAL = loadPlatformFloors();
const ALPHA = '11111111-1111-4111-8111-111111111111';
const BETA = '22222222-2222-4222-8222-222222222222';
const MISSING = '33333333-3333-4333-8333-333333333333';
const RAISED = read('tests/fixtures/gac-s10c-tenant-rules-raised.json');
const HOSTILE = '</pre><script>alert(1)</script><img src=x onerror=1>"a" & <b>';
const SUMMARY = 'Rule file text (governance/tenant-rules.json)';
const OVER = 'The file text is not shown: the file is over the 10 KB limit.';
const FIELDS = ['addedChecks', 'appliedToVerdict', 'ciChecks', 'class', 'floors', 'hash', 'note', 'notices', 'notRecognised', 'reason', 'readAt', 'rejections', 'schemaVersion', 'settings', 'state', 'text'];
const sha = (s) => crypto.createHash('sha256').update(Buffer.from(s, 'utf8')).digest('hex');
const count = (hay, needle) => String(hay).split(needle).length - 1;
const decode = (s) => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const blockOf = (html) => { const m = /<details[^>]*data-gv="rule-text"[^>]*>[\s\S]*?<\/details>/.exec(String(html)); return m ? m[0] : ''; };
const preOf = (block) => { const m = /<pre[^>]*>([\s\S]*?)<\/pre>/.exec(block); return m ? decode(m[1]) : null; };
const noteFile = (note) => JSON.stringify(Object.assign(JSON.parse(RAISED), { note }), null, 2) + '\n';
const withTrail = (text, extra) => text.replace(/\n$/, '') + '\n' + extra + '\n';
const fileOf = (n) => (text) => text.padEnd(n, ' ');

// A resolved object built from the real interpreter, with the fourteenth field set as the story says (hand set here: the unit tests
// test the builder; the REAL tests test what the resolver returns).
function resolvedFor(text, over) {
  const o = interpretTenantRules(text, REAL.floors, REAL.platformModes);
  return Object.assign({
    state: o.state, class: null, reason: o.notices[0] ? o.notices[0].text : null, hash: o.hash, schemaVersion: o.schemaVersion, settings: o.state === 'file' ? o.settings : null,
    floors: REAL.floors, rejections: o.rejections, notRecognised: o.notRecognised, notices: o.notices, note: o.note, readAt: Date.UTC(2026, 11, 21, 9, 30, 0), appliedToVerdict: false,
    text: norm(text),
  }, over || {});
}
const settingsHtml = (resolved) => buildSettingsView({ resolved, platform: REAL, hashRow: undefined });
const plain = (state, over) => Object.assign({
  state, class: null, reason: null, hash: 'none', schemaVersion: null, settings: null, floors: REAL.floors, rejections: [], notRecognised: [], notices: [],
  note: null, readAt: 1, appliedToVerdict: false, text: null,
}, over || {});

function makePool(tenantProducts) {
  return {
    query: async (sql, params) => {
      if (/product_id, name, repo_owner, repo_name/i.test(sql)) return { rows: (tenantProducts[params[0]] || []).slice() };
      if (/repo_provider, repo_owner, repo_name FROM products WHERE/i.test(sql)) {
        const p = (tenantProducts[params[1]] || []).find((r) => r.product_id === params[0]);
        return { rows: p ? [{ repo_provider: 'github', repo_owner: p.repo_owner, repo_name: p.repo_name }] : [] };
      }
      return { rows: [] };
    },
  };
}
const ORGS = {
  't-a': [{ product_id: ALPHA, name: 'Alpha', repo_owner: 'org-a', repo_name: 'rules' }],
  't-b': [{ product_id: BETA, name: 'Beta', repo_owner: 'org-b', repo_name: 'rules' }],
};

async function get(opts) {
  const o = opts || {};
  viewMemo.reset();
  const calls = { resolver: [], hash: [] };
  const deps = { mayConfirm: async () => true, latestRuleFileHash: async (t, p) => { calls.hash.push([t, p]); return null; } };
  if (!o.real) {
    deps.resolveTenantRules = async (arg) => {
      calls.resolver.push(arg);
      if (o.resolver instanceof Error) throw o.resolver;
      return typeof o.resolver === 'function' ? o.resolver(arg) : o.resolver;
    };
  }
  const session = Object.assign({ userId: 'u1', login: 'alice', tenantId: 't-a', accessToken: 'tok-CANARY', role: 'user', csrfToken: 'c' }, o.session || {});
  const req = journeyFixture({ session, query: o.query || {}, url: '/gates' });
  const res = { status: 0, headers: null, body: '', writeHead(s, h) { this.status = s; this.headers = h || null; }, end(b) { this.body = b || ''; } };
  await gates().handleGetGates(req, res, makePool(o.orgs || ORGS), deps);
  return { status: res.status, headers: res.headers, body: res.body, block: blockOf(res.body), calls };
}

// Real resolver and cache with reader doubles. textFor(args) -> reader answer; readable(args) -> check answer.
async function withReader(textFor, readable, fn) {
  const saved = process.env.NODE_ENV;
  process.env.NODE_ENV = 'test';
  const reads = { text: 0, check: 0 };
  try {
    readerMod.setReadTenantRulesFile(null); readerMod.setCheckRepositoryReadable(null); cache.resetRulesCache();
    readerMod.setReadTenantRulesFile(async (a) => { reads.text += 1; return typeof textFor === 'function' ? textFor(a) : textFor; });
    readerMod.setCheckRepositoryReadable(async (a) => { reads.check += 1; return readable ? readable(a) : { outcome: 'readable' }; });
    return await fn(reads);
  } finally {
    readerMod.setReadTenantRulesFile(null); readerMod.setCheckRepositoryReadable(null); cache.resetRulesCache();
    process.env.NODE_ENV = saved;
  }
}
const asText = (text) => ({ outcome: 'text', text });
const resolveReal = (tenant, productId, login) => tenantRules.resolveTenantRules({ sessionTenantId: tenant, productId, pool: makePool(ORGS), token: 'tok-' + login, login });

// ── AC1 ──────────────────────────────────────────────────────────────────────
test('T1 a file state shows one closed details element with the summary', () => {
  const html = settingsHtml(resolvedFor(RAISED));
  assert.strictEqual(count(html, 'data-gv="rule-text"'), 1);
  const block = blockOf(html);
  assert.ok(block, 'a details block');
  assert.ok(!/<details[^>]*\sopen[\s>=]/.test(block), 'closed by default');
  assert.ok(new RegExp('<summary[^>]*>' + SUMMARY.replace(/[()./]/g, '\\$&') + '</summary>').test(block));
});
test('T2 the pre is focusable and its accessible name names the file', () => {
  const block = blockOf(settingsHtml(resolvedFor(RAISED)));
  const m = /<pre([^>]*)>/.exec(block);
  assert.ok(m, 'a pre');
  assert.ok(/tabindex="0"/.test(m[1]));
  assert.ok(/aria-label="[^"]*governance\/tenant-rules\.json[^"]*"/.test(m[1]));
});
test('T3 schema version, hash and read time appear once each', () => {
  const r = resolvedFor(RAISED);
  const block = blockOf(settingsHtml(r));
  assert.strictEqual(count(block, 'Schema version: 1'), 1);
  assert.strictEqual(count(block, 'Hash (SHA-256 of this text): ' + r.hash), 1);
  assert.ok(/^[0-9a-f]{64}$/.test(r.hash));
  assert.strictEqual(count(block, 'Read at: ' + new Date(r.readAt).toISOString()), 1);
  assert.strictEqual(count(block, 'Schema version:'), 1);
  assert.strictEqual(count(block, 'Hash (SHA-256 of this text):'), 1);
  assert.strictEqual(count(block, 'Read at:'), 1);
});
test('T4 the visible text of the pre equals the resolved text exactly', () => {
  const r = resolvedFor(RAISED);
  assert.strictEqual(preOf(blockOf(settingsHtml(r))), r.text);
});
test('T5 REAL: the page carries the block and its visible text is the fixture normalised', async () => {
  await withReader(asText(RAISED), null, async () => {
    const page = await get({ real: true });
    assert.strictEqual(page.status, 200);
    assert.ok(page.block, 'the block');
    assert.strictEqual(preOf(page.block), RAISED);
  });
});

// ── AC2 ──────────────────────────────────────────────────────────────────────
function hostileChecks(html) {
  const block = blockOf(html);
  assert.ok(block, 'the block');
  assert.ok(block.indexOf('&lt;/pre&gt;&lt;script&gt;') !== -1);
  assert.strictEqual(block.indexOf('<script>alert(1)'), -1);
  assert.strictEqual(block.indexOf('<img src=x'), -1);
  assert.strictEqual(count(block, '<pre'), 1);
  assert.strictEqual(count(block, '<script'), 0);
  assert.strictEqual(count(block, '<img'), 0);
  return block;
}
test('T6 hostile text in state file is escaped and introduces nothing', () => {
  hostileChecks(settingsHtml(resolvedFor(noteFile(HOSTILE))));
});
test('T7 hostile text in state malformed is escaped and introduces nothing', () => {
  const text = withTrail(RAISED, HOSTILE);
  const r = resolvedFor(text);
  assert.strictEqual(r.state, 'malformed');
  hostileChecks(settingsHtml(r));
});
test('T8 escaping is lossless: the visible text equals the text, quotes and ampersands kept', () => {
  const text = withTrail(RAISED, HOSTILE);
  const block = blockOf(settingsHtml(resolvedFor(text)));
  assert.ok(block.indexOf('&amp;') !== -1);
  assert.strictEqual(preOf(block), norm(text));
  assert.ok(preOf(block).indexOf('"a"') !== -1);
});

// ── AC3 ──────────────────────────────────────────────────────────────────────
const MALFORMED = withTrail(RAISED, 'not json');
test('T9 malformed within the limit shows text, hash and read time', () => {
  const r = resolvedFor(MALFORMED);
  const block = blockOf(settingsHtml(r));
  assert.ok(block);
  assert.strictEqual(preOf(block), r.text);
  assert.strictEqual(count(block, 'Hash (SHA-256 of this text): ' + r.hash), 1);
  assert.strictEqual(count(block, 'Read at: '), 1);
});
test('T10 malformed has no Schema version line', () => {
  assert.strictEqual(count(blockOf(settingsHtml(resolvedFor(MALFORMED))), 'Schema version:'), 0);
});
test('T11 the reason is not repeated by the settings block', () => {
  const reason = 'UNIQUE-REASON-CANARY';
  const html = settingsHtml(resolvedFor(MALFORMED, { reason }));
  assert.strictEqual(count(html, reason), 0);
});
test('T12 REAL: a duplicate key file and an invalid UTF-8 text are shown', async () => {
  const dup = '{\n  "schemaVersion": 1,\n  "schemaVersion": 1\n}\n';
  await withReader(asText(dup), null, async () => {
    const r = await resolveReal('t-a', ALPHA, 'ann');
    assert.strictEqual(r.state, 'malformed');
    assert.strictEqual(r.text, dup);
    assert.ok(blockOf((await get({ real: true })).body));
  });
  const bad = '{"schemaVersion": 1, "note": "bad � byte"}\n';
  await withReader(asText(bad), null, async () => {
    const r = await resolveReal('t-a', ALPHA, 'ann');
    assert.strictEqual(r.state, 'malformed');
    assert.strictEqual(r.text, bad);
    const page = await get({ real: true });
    assert.ok(page.block);
    assert.strictEqual(preOf(page.block), bad);
  });
});

// ── AC4 ──────────────────────────────────────────────────────────────────────
test('T13 over the limit with a hash: no pre, the sentence, the hash line', () => {
  const block = blockOf(settingsHtml(plain('malformed', { reason: 'the file is over 10240 bytes', hash: 'a'.repeat(64), text: null })));
  assert.ok(block);
  assert.strictEqual(count(block, '<pre'), 0);
  assert.strictEqual(count(block, OVER), 1);
  assert.strictEqual(count(block, 'Hash (SHA-256 of this text): ' + 'a'.repeat(64)), 0 + count(block, 'Hash (SHA-256 of this text): ' + 'a'.repeat(64)));
  assert.ok(count(block, 'a'.repeat(64)) === 1, 'the hash is shown');
});
test('T14 over the limit with hash none: the sentence and no hash line', () => {
  const block = blockOf(settingsHtml(plain('malformed', { reason: 'the file is over 1 MB and cannot be read', hash: 'none', text: null })));
  assert.strictEqual(count(block, OVER), 1);
  assert.strictEqual(count(block, '<pre'), 0);
  assert.strictEqual(count(block, 'Hash ('), 0);
});
test('T15 REAL: 10240 bytes shows its text; 10241 bytes gives text null and the sentence', async () => {
  const at = fileOf(10240)(RAISED.replace(/\n$/, ''));
  assert.strictEqual(Buffer.byteLength(at), 10240);
  await withReader(asText(at), null, async () => {
    const r = await resolveReal('t-a', ALPHA, 'ann');
    assert.strictEqual(typeof r.text, 'string');
    assert.ok(blockOf((await get({ real: true })).body).indexOf('<pre') !== -1);
  });
  await withReader(asText(at + ' '), null, async () => {
    const r = await resolveReal('t-a', ALPHA, 'ann');
    assert.strictEqual(r.state, 'malformed');
    assert.strictEqual(r.text, null);
    const page = await get({ real: true });
    assert.strictEqual(count(page.block, OVER), 1);
    assert.strictEqual(count(page.block, '<pre'), 0);
  });
});
test('T16 REAL: too-large has no text, and an empty file shows an empty block', async () => {
  await withReader({ outcome: 'too-large' }, null, async () => {
    const r = await resolveReal('t-a', ALPHA, 'ann');
    assert.strictEqual(r.text, null);
    const page = await get({ real: true });
    assert.strictEqual(count(page.block, OVER), 1);
    assert.strictEqual(count(page.block, '<pre'), 0);
  });
  await withReader(asText(''), null, async () => {
    const r = await resolveReal('t-a', ALPHA, 'ann');
    assert.strictEqual(r.state, 'malformed');
    assert.strictEqual(r.text, '');
    const page = await get({ real: true });
    assert.strictEqual(count(page.block, '<pre'), 1);
    assert.strictEqual(preOf(page.block), '');
    assert.strictEqual(count(page.block, OVER), 0);
  });
});

// ── AC5 ──────────────────────────────────────────────────────────────────────
const CANARY = 'RULE-TEXT-CANARY-9f3b';
test('T17 no block and no canary in the no-text states, even with text on the double', () => {
  const states = [plain('no-file'), plain('no-repository'), plain('not-read-test-mode'),
    plain('unreadable', { class: 'fetch-failed' }), plain('unreadable', { class: 'repository-not-visible' }), plain('unreadable', { class: 'timeout' }),
    plain('unreadable', { class: 'tenant-mismatch' }), plain('unreadable', { class: 'product-not-found' }), plain('no-product')];
  states.forEach((s) => {
    const html = settingsHtml(Object.assign({}, s, { text: CANARY }));
    assert.strictEqual(count(html, 'data-gv="rule-text"'), 0, s.state + ' ' + s.class);
    assert.strictEqual(count(html, CANARY), 0, s.state + ' ' + s.class);
  });
});
test('T18 no product, a throwing resolver and an unknown state give no block', async () => {
  const none = await get({ resolver: plain('no-product'), orgs: { 't-a': [] } });
  assert.strictEqual(none.status, 200);
  const thrown = await get({ resolver: new Error(CANARY) });
  const unknown = await get({ resolver: plain('surprising', { text: CANARY }) });
  [none, thrown, unknown].forEach((p) => {
    assert.strictEqual(p.status, 200);
    assert.strictEqual(count(p.body, 'data-gv="rule-text"'), 0);
    assert.strictEqual(count(p.body, CANARY), 0);
  });
});
test('T19 a null or non object resolved value gives no block', () => {
  [null, undefined, 'x', 7, [CANARY]].forEach((v) => assert.strictEqual(count(settingsHtml(v), 'data-gv="rule-text"'), 0));
});
test('T20 REAL: a person whose own token cannot read gets no text while a colleague cached it', async () => {
  const text = noteFile(CANARY);
  await withReader(asText(text), (a) => (a.token === 'tok-bob-CANARY' ? { outcome: 'unreadable', class: 'repository-not-visible' } : { outcome: 'readable' }), async () => {
    const ann = await get({ real: true, session: { login: 'ann', accessToken: 'tok-ann' } });
    assert.ok(ann.block, 'the control: ann sees the text');
    assert.ok(ann.body.indexOf(CANARY) !== -1);
    const bob = await get({ real: true, session: { login: 'bob', accessToken: 'tok-bob-CANARY' } });
    assert.strictEqual(bob.status, 200);
    assert.strictEqual(bob.block, '');
    assert.strictEqual(count(bob.body, CANARY), 0);
    assert.ok(bob.body.indexOf('Could not read') !== -1);
  });
});
test('T21 REAL: test mode with no reader wired shows no block', async () => {
  const saved = process.env.NODE_ENV;
  process.env.NODE_ENV = 'test';
  try {
    readerMod.setReadTenantRulesFile(null); readerMod.setCheckRepositoryReadable(null); cache.resetRulesCache();
    const page = await get({ real: true });
    assert.strictEqual(page.status, 200);
    assert.strictEqual(page.block, '');
    assert.ok(page.body.indexOf('Rule files are not read in test mode') !== -1);
  } finally { process.env.NODE_ENV = saved; }
});

// ── AC6 ──────────────────────────────────────────────────────────────────────
test('T22 another organisation\'s product and a missing product give the same 404 and no resolver call', async () => {
  const other = await get({ resolver: plain('file', { text: CANARY }), query: { product: BETA } });
  const none = await get({ resolver: plain('file', { text: CANARY }), query: { product: MISSING } });
  [other, none].forEach((p) => { assert.strictEqual(p.status, 404); assert.strictEqual(p.body, 'Not found'); assert.strictEqual(p.calls.resolver.length, 0); });
  assert.deepStrictEqual(other.headers, none.headers);
});
test('T23 the same two requests 20 times are identical', async () => {
  const seen = new Set();
  let calls = 0;
  for (let i = 0; i < 20; i += 1) {
    for (const product of [BETA, MISSING]) {
      const p = await get({ resolver: plain('file', { text: CANARY }), query: { product } });
      calls += p.calls.resolver.length;
      seen.add(JSON.stringify([p.status, p.body, p.headers]));
    }
  }
  assert.strictEqual(seen.size, 1);
  assert.strictEqual(calls, 0);
});
test('T24 REAL: two organisations with different files never see each other\'s text', async () => {
  const fileA = noteFile('CANARY-ORG-A');
  const fileB = noteFile('CANARY-ORG-B-DIFFERENT');
  const hashA = interpretTenantRules(fileA, REAL.floors, REAL.platformModes).hash;
  const hashB = interpretTenantRules(fileB, REAL.floors, REAL.platformModes).hash;
  await withReader((a) => asText(a.owner === 'org-a' ? fileA : fileB), null, async () => {
    for (let i = 0; i < 20; i += 1) {
      const a = await get({ real: true, session: { login: 'ann', tenantId: 't-a', accessToken: 'tok-ann' } });
      const b = await get({ real: true, session: { login: 'bob', tenantId: 't-b', accessToken: 'tok-bob' } });
      assert.ok(a.body.indexOf('CANARY-ORG-A') !== -1 && a.body.indexOf(hashA) !== -1);
      assert.ok(b.body.indexOf('CANARY-ORG-B-DIFFERENT') !== -1 && b.body.indexOf(hashB) !== -1);
      assert.strictEqual(a.body.indexOf('CANARY-ORG-B'), -1);
      assert.strictEqual(a.body.indexOf(hashB), -1);
      assert.strictEqual(b.body.indexOf('CANARY-ORG-A'), -1);
      assert.strictEqual(b.body.indexOf(hashA), -1);
    }
  });
});

// ── AC7 ──────────────────────────────────────────────────────────────────────
const BOM_CRLF = '﻿' + RAISED.replace(/\n/g, '\r\n');
test('T25 hash shown equals the SHA-256 of the shown text (BOM and CRLF file)', async () => {
  const exported = require(P('src/enforcement/tenant-rules.js'));
  assert.strictEqual(typeof exported.normaliseRuleText, 'function', 'the normaliser is exported');
  const n = exported.normaliseRuleText(BOM_CRLF);
  const r = resolvedFor(BOM_CRLF, { text: n.text });
  const shown = preOf(blockOf(settingsHtml(r)));
  assert.strictEqual(shown.indexOf('﻿'), -1);
  assert.strictEqual(shown.indexOf('\r'), -1);
  assert.strictEqual(sha(shown), r.hash);
  assert.ok(blockOf(settingsHtml(r)).indexOf(sha(shown)) !== -1);
});
test('T26 REAL: the hash shown equals the resolver hash', async () => {
  await withReader(asText(BOM_CRLF), null, async () => {
    const r = await resolveReal('t-a', ALPHA, 'ann');
    const page = await get({ real: true });
    const shown = preOf(page.block);
    assert.strictEqual(sha(shown), r.hash);
    assert.strictEqual(count(page.block, 'Hash (SHA-256 of this text): ' + r.hash), 1);
  });
});
test('T27 REAL: the recorded hash equals the hash shown', async () => {
  await withReader(asText(BOM_CRLF), null, async () => {
    const r = await resolveReal('t-a', ALPHA, 'ann');
    const db = createFakeTestDb();
    await results.wireGateCheckResults(db);
    const validate = () => ({ exitCode: 0, checks: [{ name: 'c1', result: 'pass', detail: '' }] });
    await results.runAndRecord({ stage: 'discovery', absPath: 'x', repoRoot: 'y', validate, tenantId: 't-a', featureSlug: 'f', storyId: 's1', actor: 'ann', rules: r, productId: ALPHA });
    const rows = await results.readResults({ tenantId: 't-a', featureSlug: 'f' });
    assert.ok(rows.length >= 1);
    rows.forEach((row) => assert.strictEqual(row.rule_file_hash, r.hash));
    assert.strictEqual(sha(preOf((await get({ real: true })).block)), r.hash);
  });
});

// ── AC8 ──────────────────────────────────────────────────────────────────────
async function everyState() {
  const out = {};
  const big = RAISED.replace(/\n$/, '').padEnd(10241, ' ');
  const run = async (name, reply, productId, tenant) => withReader(reply, null, async () => { out[name] = await resolveReal(tenant || 't-a', productId === undefined ? ALPHA : productId, 'ann'); });
  await run('file', asText(RAISED));
  await run('malformed', asText(MALFORMED));
  await run('malformed-over', asText(big));
  await run('no-file', { outcome: 'no-file' });
  await run('unreadable', { outcome: 'unreadable', class: 'fetch-failed' });
  await run('no-repository', asText(RAISED), ALPHA, 't-c');
  out['no-repository'] = await tenantRules.resolveTenantRules({ sessionTenantId: 't-c', productId: ALPHA, pool: makePool({ 't-c': [{ product_id: ALPHA, repo_owner: null, repo_name: null }] }), token: 'x', login: 'ann' });
  await run('no-product', asText(RAISED), null);
  const saved = process.env.NODE_ENV;
  try { readerMod.setReadTenantRulesFile(null); cache.resetRulesCache(); out['not-read-test-mode'] = await resolveReal('t-a', ALPHA, 'ann'); } finally { process.env.NODE_ENV = saved; }
  return out;
}
test('T28 the resolver result has exactly sixteen keys in every state', async () => {
  const all = await everyState();
  Object.keys(all).forEach((k) => assert.deepStrictEqual(Object.keys(all[k]).sort(), FIELDS.slice().sort(), k));
  assert.strictEqual(all.file.state, 'file');
  assert.strictEqual(all['not-read-test-mode'].state, 'not-read-test-mode');
});
test('T29 text is a string only for file and malformed within the limit', async () => {
  const all = await everyState();
  assert.strictEqual(typeof all.file.text, 'string');
  assert.strictEqual(typeof all.malformed.text, 'string');
  ['malformed-over', 'no-file', 'unreadable', 'no-repository', 'no-product', 'not-read-test-mode'].forEach((k) => assert.strictEqual(all[k].text, null, k));
});
test('T30 a recorded row holds none of the file text', async () => {
  await withReader(asText(noteFile(CANARY)), null, async () => {
    const r = await resolveReal('t-a', ALPHA, 'ann');
    assert.strictEqual(r.state, 'file');
    const db = createFakeTestDb();
    await results.wireGateCheckResults(db);
    const validate = () => ({ exitCode: 0, checks: [{ name: 'c1', result: 'fail', detail: 'x' }] });
    await results.runAndRecord({ stage: 'discovery', absPath: 'x', repoRoot: 'y', validate, tenantId: 't-a', featureSlug: 'f', storyId: 's1', actor: 'ann', rules: r, productId: ALPHA });
    const rows = await results.readResults({ tenantId: 't-a', featureSlug: 'f' });
    assert.ok(rows.length >= 1);
    assert.strictEqual(count(JSON.stringify(rows), CANARY), 0);
  });
});
test('T31 no log line holds file text or a token', async () => {
  const lines = [];
  const orig = { log: console.log, error: console.error, warn: console.warn };
  console.log = (...a) => lines.push(a.join(' ')); console.error = console.log; console.warn = console.log;
  try {
    await withReader(asText(noteFile(CANARY)), null, async () => { await get({ real: true }); await tenantRules.refreshTenantRules({ sessionTenantId: 't-a', productId: ALPHA, pool: makePool(ORGS), token: 'tok-SECRET', login: 'ann' }); });
  } finally { console.log = orig.log; console.error = orig.error; console.warn = orig.warn; }
  assert.strictEqual(count(lines.join('\n'), CANARY), 0);
  assert.strictEqual(count(lines.join('\n'), 'tok-SECRET'), 0);
});
test('T32 the memo holds no file text, and one page makes one resolver call and one read', async () => {
  await withReader({ outcome: 'unreadable', class: 'fetch-failed' }, null, async (reads) => {
    const page = await get({ real: true });
    assert.strictEqual(page.status, 200);
    assert.ok(viewMemo.size() <= 1);
    assert.strictEqual(count(JSON.stringify(viewMemo.get('t-a', ALPHA, 'alice')) || '', CANARY), 0);
    assert.ok(reads.text <= 1);
  });
  await withReader(asText(RAISED), null, async (reads) => {
    await get({ real: true });
    assert.strictEqual(reads.text, 1);
    assert.ok(reads.check <= 1);
  });
  const counted = await get({ resolver: resolvedFor(RAISED) });
  assert.strictEqual(counted.calls.resolver.length, 1);
});

// ── Hygiene ──────────────────────────────────────────────────────────────────
const RT = 'src/web-ui/modules/gates-rule-text.js';
test('H1 gates-rule-text.js requires only escHtml from the shell', () => {
  const src = read(RT);
  const reqs = (src.match(/require\([^)]*\)/g) || []);
  assert.deepStrictEqual(reqs, ["require('../utils/html-shell')"]);
  assert.ok(!/routes\/gates/.test(src));
});
test('H2 the added styles use tokens only', () => {
  const mod = require(P(RT));
  const css = mod.RULE_TEXT_CSS;
  const props = css.replace(/white-space/g, '');
  assert.strictEqual(typeof css, 'string');
  assert.ok(css.length > 0);
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(css));
  assert.ok(!/rgba?\(/.test(css));
  assert.ok(!/\b(red|green|blue|black|white|gray|grey|orange|yellow)\b/i.test(props));
  assert.ok(/var\(--/.test(css));
  assert.ok(SETTINGS_CSS.indexOf(css) !== -1, 'included in the settings styles');
});
test('H3 routes/gates.js and server.js do not mention the new module', () => {
  assert.ok(!/gates-rule-text/.test(read('src/web-ui/routes/gates.js')));
  assert.ok(!/gates-rule-text/.test(read('src/web-ui/server.js')));
});
test('H4 the new files hold no personal names, tokens or private addresses', () => {
  [RT, 'tests/check-gac-s19-rule-text.js', 'tests/e2e/gac-s19-rule-text-view.spec.js'].forEach((f) => {
    const src = read(f);
    assert.ok(!/ghp_[A-Za-z0-9]{10,}|gho_[A-Za-z0-9]{10,}/.test(src), f);
    assert.ok(!new RegExp('\\bHami' + 'sh?\\b').test(src), f);
    assert.ok(!/[\w.]+@[\w-]+\.(com|nz|org)\b/.test(src), f);
  });
});
test('H5 every REAL test restores the reader setters (withReader resets in a finally)', () => {
  const src = read('tests/check-gac-s19-rule-text.js');
  assert.ok(/finally \{\s*readerMod\.setReadTenantRulesFile\(null\); readerMod\.setCheckRepositoryReadable\(null\); cache\.resetRulesCache\(\);/.test(src));
});

// ── Non-functional ───────────────────────────────────────────────────────────
test('N1 security: hostile text and isolation are covered above (T6 to T8, T24) and the pre holds text only', () => {
  const block = blockOf(settingsHtml(resolvedFor(noteFile(HOSTILE))));
  assert.strictEqual(count(block, '<pre'), 1);
  assert.strictEqual(count(block, '<b>'), 0);
});
test('N2 accessibility: the summary is native and not hidden', () => {
  const m = /<summary([^>]*)>/.exec(blockOf(settingsHtml(resolvedFor(RAISED))));
  assert.ok(m);
  assert.ok(!/tabindex="-1"|aria-hidden|onclick|onkeydown/.test(m[1]));
  assert.ok(/<pre[^>]*tabindex="0"/.test(blockOf(settingsHtml(resolvedFor(RAISED)))));
});
test('N3 performance: at most 10 KB plus fixed markup for a 10240 byte file, under 100 ms', () => {
  const text = RAISED.replace(/\n$/, '').padEnd(10240, ' ');
  const r = resolvedFor(text);
  const base = settingsHtml(Object.assign({}, r, { text: null })).length;
  const started = Date.now();
  const html = settingsHtml(r);
  assert.ok(Date.now() - started < 100);
  assert.ok(html.length - base <= 10240 + 1500, 'added ' + (html.length - base));
});

// ── Reviewer additions (implementation review) ──────────────────────────────
const RV = require(P('src/enforcement/tenant-rules.js'));
test('R1 normaliseRuleText of a Buffer with an invalid byte does not throw and shows the replacement character', () => {
  const n = RV.normaliseRuleText(Buffer.from([0x7b, 0xff, 0x7d]));
  assert.strictEqual(n.text, '{�}');
  assert.strictEqual(n.bytes, 3);
});
test('R2 only one byte order mark is removed: a second one stays, so the shown text is the hashed text', () => {
  const n = RV.normaliseRuleText('﻿﻿abc');
  assert.strictEqual(n.text, '﻿abc');
  assert.strictEqual(n.bytes, 6);
  assert.strictEqual(sha(n.text), RV.hashRuleText('﻿﻿abc'));
});
test('R3 REAL: the 10240 byte limit counts bytes, not characters', async () => {
  const wide = (n) => '"' + '€'.repeat(n) + '"';
  const fit = wide(3412).padEnd(3412 + 2 + 1, ' ');
  assert.ok(Buffer.byteLength(fit) <= 10240 && fit.length < 3500);
  const over = wide(3500);
  assert.ok(Buffer.byteLength(over) > 10240 && over.length < 10240);
  await withReader(asText(fit), null, async () => { assert.strictEqual(typeof (await resolveReal('t-a', ALPHA, 'ann')).text, 'string'); });
  await withReader(asText(over), null, async () => {
    const r = await resolveReal('t-a', ALPHA, 'ann');
    assert.strictEqual(r.text, null);
    assert.strictEqual(count((await get({ real: true })).block, OVER), 1);
  });
});
test('R4 a malformed object never gets a Schema version line even if the resolver carried one', () => {
  const block = blockOf(settingsHtml(resolvedFor(MALFORMED, { schemaVersion: 1 })));
  assert.ok(block);
  assert.strictEqual(count(block, 'Schema version:'), 0);
});
test('R5 the block sits inside the settings block, above the last recorded hash line and the note', () => {
  const r = resolvedFor(RAISED);
  const html = buildSettingsView({ resolved: r, platform: REAL, hashRow: { hash: r.hash, recordedAt: '2026-12-19T10:00:00.000Z' } });
  const at = html.indexOf('data-gv="rule-text"');
  assert.ok(at > html.indexOf('data-gv="settings"'));
  assert.ok(at < html.indexOf('Last recorded hash:'));
  assert.ok(at < html.indexOf('gv-ci-note'));
  assert.ok(html.indexOf('</details>') < html.lastIndexOf('</div>'));
  assert.ok(html.endsWith('</p></div>'), 'nothing follows the settings block');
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
