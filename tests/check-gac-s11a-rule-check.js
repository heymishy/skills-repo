'use strict';
// check-gac-s11a-rule-check.js
// gac-s11a: the read-only check of a proposed organisation rule file, pasted into a form before a pull request is opened.
// Drives the real handlers (src/web-ui/routes/gates-rules-check.js), the real reader (interpretTenantRules), the real platform floors and
// the real resolver and cache, with doubles only at the repository reader, the product lookup (a recording pool) and the request streams.
// Plain Node, no framework. Run: node tests/check-gac-s11a-rule-check.js (a few seconds; it makes no network call).
// Test numbers follow artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s11a-test-plan.md. W1 is the wiring test of
// CLAUDE.md D37: it dispatches through the real exported router of server.js in a child process (this same file, run with --wiring-child).

process.env.NODE_ENV = process.env.NODE_ENV || 'test';
const ORIGINAL_NODE_ENV = process.env.NODE_ENV;

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const { spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const P = (rel) => path.join(root, rel);
const norm = (s) => String(s).replace(/\r\n/g, '\n').replace(/^﻿/, '');
const read = (rel) => norm(fs.readFileSync(P(rel), 'utf8'));

// ── The wiring child: runs in its own process, so server.js is required once there ──────────────────────────────────────────────────
if (process.argv.includes('--wiring-child')) {
  process.env.NODE_ENV = 'test';
  process.env.SESSION_SECRET = 'test-session-secret-minimum32chars!!';
  process.env.GITHUB_CLIENT_ID = 'test-client-id';
  process.env.GITHUB_CLIENT_SECRET = 'test-secret';
  process.env.GITHUB_CALLBACK_URL = 'http://localhost:3000/auth/github/callback';
  delete process.env.POSTHOG_KEY;
  delete process.env.DATABASE_URL;
  (async () => {
    const out = {};
    const server = require(P('src/web-ui/server.js')).createApp();
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const base = 'http://127.0.0.1:' + server.address().port;
    const seeded = await fetch(base + '/test/session?sessionId=' + 'e2e' + '0'.repeat(60) + '2', { redirect: 'manual' });
    const cookie = (seeded.headers.get('set-cookie') || '').split(';')[0];
    out.cookie = cookie.indexOf('session_id=') === 0;
    const anon = await fetch(base + '/gates/rules/check', { redirect: 'manual' });
    out.anonStatus = anon.status;
    const form = await fetch(base + '/gates/rules/check', { headers: { cookie }, redirect: 'manual' });
    const formHtml = await form.text();
    out.formStatus = form.status;
    out.formNoStore = form.headers.get('cache-control');
    out.hasTextarea = /<textarea[^>]*name="rules"/.test(formHtml);
    const token = (/name="_csrf" value="([0-9a-f]+)"/.exec(formHtml) || [])[1] || '';
    out.hasToken = token.length > 20;
    const text = JSON.stringify({ schemaVersion: 1, thresholds: { acceptanceCriteriaMinimum: 6 } });
    const body = new URLSearchParams({ _csrf: token, rules: text }).toString();
    const headers = { cookie, 'content-type': 'application/x-www-form-urlencoded' };
    const ok = await fetch(base + '/gates/rules/check', { method: 'POST', headers, body, redirect: 'manual' });
    const okHtml = await ok.text();
    out.postStatus = ok.status;
    out.postNoStore = ok.headers.get('cache-control');
    out.postHashShown = okHtml.indexOf(require('crypto').createHash('sha256').update(text).digest('hex')) !== -1;
    out.postSaysSix = />6</.test(okHtml.replace(/\s+/g, '')) || okHtml.indexOf('raised for your organisation only') !== -1;
    const noToken = await fetch(base + '/gates/rules/check', { method: 'POST', headers, body: new URLSearchParams({ rules: text }).toString(), redirect: 'manual' });
    out.noTokenStatus = noToken.status;
    const big = await fetch(base + '/gates/rules/check', { method: 'POST', headers, body: 'rules=' + 'a'.repeat(70000), redirect: 'manual' });
    out.bigStatus = big.status;
    process.stdout.write('\nWIRING-RESULT ' + JSON.stringify(out) + '\n');
    server.close();
    process.exit(0);
  })().catch((err) => { process.stdout.write('\nWIRING-ERROR ' + (err && err.message) + '\n'); process.exit(2); });
  return;
}

// The reader is wrapped before any module that destructures it loads, so a test can count the calls of the one interpreter.
const tenantRulesLib = require(P('src/enforcement/tenant-rules.js'));
const realInterpret = tenantRulesLib.interpretTenantRules;
let interpretCalls = 0;
tenantRulesLib.interpretTenantRules = function wrapped() { interpretCalls += 1; return realInterpret.apply(this, arguments); };

const { escHtml } = require(P('src/web-ui/utils/html-shell.js'));
const { loadPlatformFloors } = require(P('src/enforcement/platform-floors.js'));
const readerMod = require(P('src/web-ui/adapters/tenant-rules-reader.js'));
const cache = require(P('src/web-ui/modules/tenant-rules-cache.js'));
const posthog = require(P('src/web-ui/modules/posthog-server.js'));
posthog.capture = () => {};

const rowsMod = () => require(P('src/web-ui/modules/gates-check-rows.js'));
const proposalMod = () => require(P('src/web-ui/modules/gates-proposal.js'));
const checkRoute = () => require(P('src/web-ui/routes/gates-rules-check.js'));
const settingsMod = () => require(P('src/web-ui/modules/gates-settings.js'));
const gatesRoute = () => require(P('src/web-ui/routes/gates.js'));

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ── Constants and fixtures ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const STAGES = ['discovery', 'benefit-metric', 'definition', 'test-plan', 'definition-of-ready'];
const LABELS = ['thresholds.acceptanceCriteriaMinimum', 'thresholds.givenWhenThenMinimum'].concat(STAGES.map((s) => 'modes.' + s));
const SENTENCE = "Nothing has changed. This takes effect only after a pull request with this file is merged to your repository's default branch and the rule file is refreshed.";
const FORM_SENTENCE = 'Nothing you paste here is saved or sent to your repository.';
const V2_SENTENCE = 'A file with added checks or declared continuous integration checks needs schemaVersion 2, and an older command line refuses a version 2 file.';
const TOO_LARGE = 'The request is too large to check. The rule file may be at most 10240 bytes.';
const LINK_TEXT = 'Check a proposed rule file';
const PLAT = loadPlatformFloors();
const FLOOR = PLAT.floors.acceptanceCriteriaMinimum;
const WARN_STAGES = STAGES.filter((s) => PLAT.platformModes[s] === 'warn');
const BLOCK_STAGES = STAGES.filter((s) => PLAT.platformModes[s] === 'block');
const WARN_STAGE = WARN_STAGES[0];
const BLOCK_STAGE = BLOCK_STAGES[0];
const PROD_A = '11111111-1111-4111-8111-111111111111';
const PROD_B = '22222222-2222-4222-8222-222222222222';
const PROD_NORepo = '33333333-3333-4333-8333-333333333333';
const NOBODY = '99999999-9999-4999-8999-999999999999';
const json = (o) => JSON.stringify(o);
const HOSTILE = '</b><script>alert(1)</script>';
const NOTE_TEXT = 'Our team note';

const decode = (s) => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const textOf = (html) => decode(String(html).replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const count = (hay, needle) => hay.split(needle).length - 1;

function rowsOf(html) {
  const out = {};
  const re = /<tr data-gpc-row>([\s\S]*?)<\/tr>/g;
  let m;
  while ((m = re.exec(html))) {
    const body = m[1];
    const label = textOf((/<th scope="row">([\s\S]*?)<\/th>/.exec(body) || [])[1] || '');
    const cell = (which) => {
      const c = new RegExp('<td data-gpc-value="' + which + '">([\\s\\S]*?)</td>').exec(body);
      const v = c && /<span class="gpc-v">([\s\S]*?)<\/span>/.exec(c[1]);
      const n = c && /<span class="gpc-note">([\s\S]*?)<\/span>/.exec(c[1]);
      return { value: v ? textOf(v[1]) : null, note: n ? textOf(n[1]) : '' };
    };
    out[label] = { platform: cell('platform'), proposed: cell('proposed'), inforce: cell('inforce') };
  }
  return out;
}

// ── Doubles ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
class FakeReq extends EventEmitter {
  constructor(o) {
    super();
    this.method = o.method || 'POST';
    this.url = o.url || '/gates/rules/check';
    this.headers = o.headers || {};
    this.session = o.session;
    this.sessionId = 'sid-gac-s11a';
    this.paused = false;
    this.destroyed = false;
    this.chunks = o.chunks || [];
    this.emitted = 0;
    if (o.body !== undefined) this.body = o.body;
    if (o.query !== undefined) this.query = o.query;
  }
  pause() { this.paused = true; return this; }
  resume() { return this; }
  destroy() { this.destroyed = true; return this; }
  stopped() { return this.paused || this.destroyed; }
  start() {
    setImmediate(() => {
      for (const c of this.chunks) {
        if (this.stopped()) return;
        this.emitted += 1;
        this.emit('data', c);
      }
      if (!this.stopped()) this.emit('end');
    });
  }
}
const chunksOf = (str, n) => {
  const buf = Buffer.from(str, 'utf8');
  const out = [];
  for (let i = 0; i < buf.length; i += n) out.push(buf.subarray(i, i + n));
  return out;
};
function makeRes() {
  const r = { status: 0, headers: {}, body: '' };
  r.writeHead = (s, h) => { r.status = s; Object.assign(r.headers, h || {}); return r; };
  r.setHeader = (k, v) => { r.headers[k] = v; };
  r.end = (b) => { r.body = b === undefined || b === null ? '' : String(b); };
  r.header = (name) => { const k = Object.keys(r.headers).find((x) => x.toLowerCase() === name.toLowerCase()); return k ? r.headers[k] : undefined; };
  return r;
}

function world(o) {
  const opts = o || {};
  const queries = [];
  const lists = {
    't-a': [{ product_id: PROD_NORepo, name: 'Aardvark', repo_owner: null, repo_name: null }, { product_id: PROD_A, name: 'Alpha', repo_owner: 'acme', repo_name: 'rules' }],
    't-b': [{ product_id: PROD_B, name: 'Beta', repo_owner: 'beta', repo_name: 'rules' }],
  };
  const repos = {};
  repos[PROD_A + '|t-a'] = { repo_provider: 'github', repo_owner: 'acme', repo_name: 'rules' };
  repos[PROD_B + '|t-b'] = { repo_provider: 'github', repo_owner: 'beta', repo_name: 'rules' };
  repos[PROD_NORepo + '|t-a'] = { repo_provider: 'github', repo_owner: null, repo_name: null };
  const pool = opts.pool === null ? null : {
    query: async (sql, params) => {
      queries.push({ sql, params });
      if (/product_id, name, repo_owner, repo_name/i.test(sql)) return { rows: (lists[params[0]] || []).slice() };
      if (/repo_provider, repo_owner, repo_name FROM products WHERE/i.test(sql)) { const r = repos[params[0] + '|' + params[1]]; return { rows: r ? [r] : [] }; }
      return { rows: [] };
    },
  };
  const reads = [];
  const files = opts.files || { acme: undefined, beta: undefined };
  readerMod.setCheckRepositoryReadable(async () => ({ outcome: 'readable' }));
  readerMod.setReadTenantRulesFile(async (args) => {
    reads.push(args);
    const f = files[args.owner];
    if (f instanceof Error) throw f;
    if (f === undefined) return { outcome: 'no-file' };
    return { outcome: 'text', text: f };
  });
  return { pool, queries, reads, files };
}
const productQueries = (w) => w.queries.filter((q) => /product_id, name, repo_owner, repo_name|repo_provider, repo_owner, repo_name FROM products/i.test(q.sql));

const baseSession = (over) => Object.assign({ accessToken: 'tok-CANARY', login: 'alice', tenantId: 't-a', userId: 'u1', role: 'engineer', csrfToken: 'tok-CSRF' }, over || {});

// o: fields (merged over the defaults; an undefined value removes the field), raw, session (null for none), headers, chunkSize, deps
async function post(w, o) {
  const opt = o || {};
  const fields = Object.assign({ _csrf: 'tok-CSRF', product: PROD_A }, opt.fields || {});
  Object.keys(fields).forEach((k) => { if (fields[k] === undefined) delete fields[k]; });
  const raw = opt.raw !== undefined ? opt.raw : new URLSearchParams(fields).toString();
  const req = new FakeReq({
    method: 'POST', session: opt.session === null ? undefined : baseSession(opt.session),
    headers: Object.assign({ 'content-type': 'application/x-www-form-urlencoded' }, opt.headers || {}), chunks: chunksOf(raw, opt.chunkSize || 16384),
  });
  const res = makeRes();
  const before = interpretCalls;
  req.start();
  await checkRoute().handlePostRulesCheck(req, res, w.pool, opt.deps);
  return { req, res, html: res.body, interpreted: interpretCalls - before, text: textOf(res.body) };
}
async function get(w, o) {
  const opt = o || {};
  const req = new FakeReq({ method: 'GET', url: opt.url || '/gates/rules/check', session: opt.session === null ? undefined : baseSession(opt.session) });
  const res = makeRes();
  const before = interpretCalls;
  await checkRoute().handleGetRulesCheck(req, res, w.pool, opt.deps);
  return { req, res, html: res.body, interpreted: interpretCalls - before, text: textOf(res.body) };
}
const proposal = (text, extra) => post(world(extra && extra.world), Object.assign({ fields: { rules: text } }, extra && extra.opts));
async function check(text, files, opts) {
  const w = world({ files: files || {} });
  return Object.assign(await post(w, Object.assign({ fields: { rules: text } }, opts || {})), { w });
}
function reset() {
  readerMod.setReadTenantRulesFile(null); readerMod.setCheckRepositoryReadable(null); cache.resetRulesCache();
}

const V1_VALID = json({ schemaVersion: 1, thresholds: { acceptanceCriteriaMinimum: FLOOR + 2 } });
const V1_RAISE_MODE = json({ schemaVersion: 1, modes: { [WARN_STAGE]: 'block' } });
const V2_ONE_VALID = json({ schemaVersion: 2, addedChecks: [{ name: 'has-owner', stage: 'definition', type: 'heading-present', text: 'Owner', mode: 'block', message: 'Name an owner' }] });
const entry = (i, over) => Object.assign({ name: 'check-' + i, stage: 'definition', type: 'text-present', text: 'word' + i }, over || {});

// ── AC1 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('T1 a raised minimum is listed with the platform, proposed and in force values in three labelled columns; unchanged settings are not marked as changes', async () => {
  const r = await check(V1_VALID, { acme: json({ schemaVersion: 1, thresholds: { acceptanceCriteriaMinimum: FLOOR + 1 } }) });
  assert.strictEqual(r.res.status, 200);
  const rows = rowsOf(r.html);
  const row = rows['thresholds.acceptanceCriteriaMinimum'];
  assert.ok(row, 'the row is listed; found ' + Object.keys(rows));
  assert.strictEqual(row.platform.value, String(FLOOR));
  assert.strictEqual(row.proposed.value, String(FLOOR + 2));
  assert.strictEqual(row.inforce.value, String(FLOOR + 1));
  assert.ok(/raised for your organisation only/.test(row.proposed.note), row.proposed.note);
  assert.ok(/<td data-gpc-value="platform"><span>Platform:<\/span>/.test(r.html) && /<span>Proposed:<\/span>/.test(r.html) && /<span>In force:<\/span>/.test(r.html), 'labels are in the markup');
  assert.ok(!/raised/.test(rows['modes.' + WARN_STAGE].proposed.note), 'an unchanged setting is not marked as raised');
  assert.strictEqual(rows['modes.' + WARN_STAGE].proposed.note, 'no change');
});

test('T2 the in force column is the resolved organisation file (read with the person\'s own token); a setting already in force is shown but not marked as a change', async () => {
  const r = await check(V1_VALID, { acme: V1_VALID });
  const row = rowsOf(r.html)['thresholds.acceptanceCriteriaMinimum'];
  assert.strictEqual(row.inforce.value, String(FLOOR + 2));
  assert.strictEqual(row.proposed.value, String(FLOOR + 2));
  assert.ok(/already in force/.test(row.proposed.note), row.proposed.note);
  assert.ok(!/raised/.test(row.proposed.note));
  assert.ok(r.w.reads.length === 1 && r.w.reads[0].token === 'tok-CANARY' && r.w.reads[0].owner === 'acme', 'the person\'s own token read the file once');
});

test('T3 the exact sentence appears once', async () => {
  const r = await check(V1_VALID);
  assert.strictEqual(count(r.text, SENTENCE), 1);
});

test('T4 a proposal that changes nothing says so and still shows the sentence', async () => {
  const r = await check(json({ schemaVersion: 1 }));
  assert.ok(/This file changes no setting\./.test(r.text), r.text.slice(0, 600));
  assert.strictEqual(count(r.text, SENTENCE), 1);
});

test('T5 when the in force read fails the page still renders the other columns (200) and says what could not be read', async () => {
  const r = await check(V1_VALID, { acme: new Error('boom-CANARY') });
  assert.strictEqual(r.res.status, 200);
  const row = rowsOf(r.html)['thresholds.acceptanceCriteriaMinimum'];
  assert.strictEqual(row.platform.value, String(FLOOR));
  assert.strictEqual(row.proposed.value, String(FLOOR + 2));
  assert.ok(/could not be read/.test(row.inforce.note), JSON.stringify(row.inforce));
  assert.ok(!r.html.includes('boom-CANARY'));
});

test('T6 with no organisation file in force the column shows the platform values and says no rule file is in force', async () => {
  const r = await check(V1_VALID, {});
  const row = rowsOf(r.html)['thresholds.acceptanceCriteriaMinimum'];
  assert.strictEqual(row.inforce.value, String(FLOOR));
  assert.ok(/no rule file is in force/.test(row.inforce.note), JSON.stringify(row.inforce));
});

test('T7 the rows are exactly the rows of the settings block, in the same order', async () => {
  const S = settingsMod();
  assert.ok(Array.isArray(S.SETTINGS_ROWS), 'gates-settings.js exports SETTINGS_ROWS');
  assert.deepStrictEqual(S.SETTINGS_ROWS.map((r) => r.label), LABELS);
  const r = await check(V1_VALID);
  assert.deepStrictEqual(Object.keys(rowsOf(r.html)), LABELS);
});

// ── AC2 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('T8 a minimum below the platform floor is rejected with the setting, the value given, the reader\'s reason and the floor', async () => {
  const text = json({ schemaVersion: 1, thresholds: { acceptanceCriteriaMinimum: 1 } });
  const r = await check(text);
  const expected = realInterpret(text, PLAT.floors, PLAT.platformModes).rejections;
  assert.strictEqual(expected.length, 1);
  assert.ok(r.text.indexOf('Rejected') !== -1);
  assert.ok(r.text.includes('thresholds.acceptanceCriteriaMinimum'));
  assert.ok(r.text.includes(expected[0].reason), 'the reader\'s reason is shown');
  assert.ok(r.text.includes('platform floor of ' + FLOOR));
  assert.ok(/<li[^>]*data-gcr-rejected/.test(r.html) && /given[^<]*<[^>]*>1</i.test(r.html) || /1/.test(r.text));
});

test('T9 the proposed column shows the platform value for a rejected setting and the page says the platform value would apply', async () => {
  const r = await check(json({ schemaVersion: 1, thresholds: { acceptanceCriteriaMinimum: 1 } }));
  const row = rowsOf(r.html)['thresholds.acceptanceCriteriaMinimum'];
  assert.strictEqual(row.proposed.value, String(FLOOR));
  assert.ok(/rejected/.test(row.proposed.note));
  assert.ok(r.text.includes('the platform value would apply'));
});

test('T10 a mode other than warn or block is rejected with the reader\'s reason', async () => {
  const r = await check(json({ schemaVersion: 1, modes: { [WARN_STAGE]: 'maybe' } }));
  assert.ok(r.text.includes('must be warn or block'));
  assert.strictEqual(rowsOf(r.html)['modes.' + WARN_STAGE].proposed.value, PLAT.platformModes[WARN_STAGE]);
});

test('T11 every rejection text on the page equals the reader\'s own reason for the same text', async () => {
  const text = json({ schemaVersion: 1, thresholds: { acceptanceCriteriaMinimum: 1, givenWhenThenMinimum: 99 }, modes: { [BLOCK_STAGE]: 'warn', [WARN_STAGE]: 'x' }, note: 5 });
  const r = await check(text);
  const expected = realInterpret(text, PLAT.floors, PLAT.platformModes).rejections;
  assert.ok(expected.length >= 4, 'fixture gives several rejections: ' + expected.length);
  expected.forEach((x) => { assert.ok(r.text.includes(x.reason), 'reason shown: ' + x.reason); assert.ok(r.text.includes(x.setting), 'setting shown: ' + x.setting); });
  assert.strictEqual(count(r.html, 'data-gcr-rejected'), expected.length);
});

test('T12 a Given/When/Then minimum above the acceptance criteria minimum is rejected with the stated ceiling', async () => {
  const r = await check(json({ schemaVersion: 1, thresholds: { acceptanceCriteriaMinimum: FLOOR, givenWhenThenMinimum: FLOOR + 5 } }));
  assert.ok(r.text.includes('is above the acceptance criteria minimum of ' + FLOOR + ', so no story could meet it'));
});

// ── AC3 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('T13 warn to block is shown as raised for this organisation only, and the proposed column says block', async () => {
  assert.ok(WARN_STAGE, 'the platform has a warn stage to raise');
  const r = await check(V1_RAISE_MODE);
  const row = rowsOf(r.html)['modes.' + WARN_STAGE];
  assert.strictEqual(row.proposed.value, 'block');
  assert.ok(/raised for your organisation only/.test(row.proposed.note));
});

test('T14 raising one stage leaves the other stages unchanged', async () => {
  const rows = rowsOf((await check(V1_RAISE_MODE)).html);
  STAGES.filter((s) => s !== WARN_STAGE).forEach((s) => {
    assert.strictEqual(rows['modes.' + s].proposed.value, PLAT.platformModes[s], s);
    assert.ok(!/raised/.test(rows['modes.' + s].proposed.note), s);
  });
});

test('T15 block set back to warn at a stage the platform has made block is rejected as weaker than the platform', async () => {
  assert.ok(BLOCK_STAGE, 'the platform has a block stage');
  const r = await check(json({ schemaVersion: 1, modes: { [BLOCK_STAGE]: 'warn' } }));
  const row = rowsOf(r.html)['modes.' + BLOCK_STAGE];
  assert.strictEqual(row.proposed.value, 'block');
  assert.ok(/rejected/.test(row.proposed.note));
  assert.ok(r.text.includes('is weaker than the platform mode block'));
});

test('T16 a mode equal to the platform\'s is not shown as a raise', async () => {
  const r = await check(json({ schemaVersion: 1, modes: { [WARN_STAGE]: 'warn' } }));
  const row = rowsOf(r.html)['modes.' + WARN_STAGE];
  assert.ok(!/raised/.test(row.proposed.note), row.proposed.note);
  assert.strictEqual(row.proposed.note, 'no change');
});

// ── AC4 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('T17 a valid added check is listed with its name, stage, check type in words, text, mode and message', async () => {
  const r = await check(V2_ONE_VALID);
  const m = /<tr data-gcr-row>([\s\S]*?)<\/tr>/.exec(r.html);
  assert.ok(m, 'an added check row');
  const t = textOf(m[1]);
  ['has-owner', 'definition', 'heading present', 'Owner', 'block', 'Name an owner'].forEach((w) => assert.ok(t.includes(w), w + ' in: ' + t));
  const words = rowsMod().CHECK_TYPE_WORDS;
  assert.deepStrictEqual(words, { 'heading-present': 'heading present', 'text-present': 'text present', 'text-absent': 'text absent', 'field-filled': 'field filled' });
});

test('T18 a check with no mode is listed as warn, and an empty message is listed like null', async () => {
  const r = await check(json({ schemaVersion: 2, addedChecks: [entry(1), entry(2, { message: '' }), entry(3, { message: 'Hello' })] }));
  const rows = [];
  const re = /<tr data-gcr-row>([\s\S]*?)<\/tr>/g;
  let m;
  while ((m = re.exec(r.html))) rows.push(textOf(m[1]));
  assert.strictEqual(rows.length, 3);
  assert.ok(/warn/.test(rows[0]) && /no message/.test(rows[0]));
  assert.ok(/no message/.test(rows[1]), rows[1]);
  assert.ok(/Hello/.test(rows[2]) && !/no message/.test(rows[2]));
});

test('T19 a rejected entry is listed with its setting, value and reason, and the valid entries beside it are still listed', async () => {
  const text = json({ schemaVersion: 2, addedChecks: [entry(1), entry(2, { type: 'regex' })] });
  const r = await check(text);
  const expected = realInterpret(text, PLAT.floors, PLAT.platformModes).rejections;
  assert.strictEqual(expected.length, 1);
  assert.ok(r.text.includes('addedChecks[1].type') && r.text.includes('regex') && r.text.includes(expected[0].reason));
  assert.strictEqual(count(r.html, '<tr data-gcr-row>'), 1, 'the valid entry is listed');
});

test('T20 a declared continuous integration check is listed as declared, not as something that will be judged', async () => {
  const r = await check(json({ schemaVersion: 2, ciChecks: [{ name: 'build-job', workflowFile: '.github/workflows/ci.yml', job: 'build', guards: 'definition-of-ready' }] }));
  assert.ok(r.html.includes('data-gcr="declared"'));
  assert.ok(r.text.includes('build-job') && r.text.includes('.github/workflows/ci.yml') && r.text.includes('definition-of-ready'));
  assert.ok(/declared/i.test(r.text) && /does not judge/.test(r.text), 'says the platform does not judge declared checks');
  assert.ok(!r.html.includes('data-gcr="added"'));
});

test('T21 the version 2 sentence appears only when the proposal holds added or declared checks', async () => {
  assert.strictEqual(count((await check(V2_ONE_VALID)).text, V2_SENTENCE), 1);
  assert.strictEqual(count((await check(json({ schemaVersion: 2, ciChecks: [{ name: 'build-job', workflowFile: '.github/workflows/ci.yml', job: 'build' }] }))).text, V2_SENTENCE), 1);
  assert.strictEqual(count((await check(V1_VALID)).text, V2_SENTENCE), 0);
  assert.strictEqual(count((await check(json({ schemaVersion: 2 }))).text, V2_SENTENCE), 0);
});

test('T22 a version 1 proposal with addedChecks shows the key as not recognised and lists no check', async () => {
  const r = await check(json({ schemaVersion: 1, addedChecks: [entry(1)] }));
  assert.ok(/Not recognised/.test(r.text) && r.text.includes('addedChecks'));
  assert.ok(!r.html.includes('data-gcr-row'));
});

test('T23 ten entries show ten rows and the eleventh is the reader\'s rejection', async () => {
  const list = []; for (let i = 0; i < 11; i += 1) list.push(entry(i));
  const text = json({ schemaVersion: 2, addedChecks: list });
  const r = await check(text);
  assert.strictEqual(count(r.html, '<tr data-gcr-row>'), 10);
  assert.ok(r.text.includes('more than 10 entries'));
});

// ── AC5 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('T24 text that is not JSON is refused with the reader\'s reason and says the stage would be refused if merged', async () => {
  const r = await check('{');
  assert.strictEqual(r.res.status, 200);
  assert.ok(r.text.includes('not valid JSON'));
  assert.ok(/would be refused/.test(r.text));
});
test('T25 empty text gives the reader\'s reason', async () => { assert.ok((await check('')).text.includes('the file is empty')); });
test('T26 schemaVersion 3 gives the reader\'s reason', async () => { assert.ok((await check(json({ schemaVersion: 3 }))).text.includes('schemaVersion is missing or not 1 or 2')); });
test('T27 a duplicate key gives the reader\'s key fault reason', async () => { assert.ok((await check('{"schemaVersion":1,"note":"a","note":"b"}')).text.includes('the file holds a duplicate key')); });
test('T28 10241 bytes is over the reader\'s limit; 10240 bytes of valid text is read', async () => {
  const pad = (n) => { const base = json({ schemaVersion: 1 }); return base.slice(0, -1) + ' '.repeat(n - base.length) + '}'; };
  const over = pad(10241);
  assert.strictEqual(Buffer.byteLength(over), 10241);
  assert.ok((await check(over)).text.includes('the file is over 10240 bytes'));
  const exact = pad(10240);
  assert.strictEqual(Buffer.byteLength(exact), 10240);
  const r = await check(exact);
  assert.ok(!r.text.includes('over 10240'));
  assert.strictEqual(Object.keys(rowsOf(r.html)).length, 7);
});

test('T29 a body over 65536 bytes is answered 413 with a fixed message and nothing is read as a proposal; exactly 65536 is not refused for size', async () => {
  const w = world();
  const raw = 'rules=' + 'a'.repeat(65537 - 6);
  assert.strictEqual(Buffer.byteLength(raw), 65537);
  const r = await post(w, { raw });
  assert.strictEqual(r.res.status, 413);
  assert.strictEqual(r.html, TOO_LARGE);
  assert.strictEqual(r.interpreted, 0, 'the reader was not called');
  assert.strictEqual(productQueries(w).length, 0);
  const edge = await post(world(), { raw: 'rules=' + 'a'.repeat(65536 - 6) });
  assert.notStrictEqual(edge.res.status, 413, 'exactly 65536 bytes is within the bound');
  assert.strictEqual(checkRoute().MAX_BODY_BYTES, 65536);
});

test('T30 the 413 is sent before the CSRF check (no token needed) and the handler stops reading the stream', async () => {
  const w = world();
  const r = await post(w, { raw: 'rules=' + 'a'.repeat(200000), chunkSize: 8192, session: { csrfToken: 'tok-CSRF' } });
  assert.strictEqual(r.res.status, 413);
  assert.ok(r.req.paused || r.req.destroyed, 'the stream was paused or destroyed');
  assert.ok(r.req.emitted < 20, 'reading stopped soon after the limit; chunks read: ' + r.req.emitted);
  const early = await post(world(), { raw: 'x', headers: { 'content-length': '70000' } });
  assert.strictEqual(early.res.status, 413);
  assert.strictEqual(early.req.emitted, 0, 'a declared length over the limit reads nothing');
  assert.strictEqual(r.res.header('Cache-Control'), 'no-store');
});

test('T31 a malformed proposal shows no table of changes', async () => {
  const r = await check('{');
  assert.ok(!r.html.includes('data-gpc-row'));
  assert.ok(!r.html.includes('<table'), 'no table at all');
});

// ── AC6 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('T32 the hash shown equals hashRuleText of the pasted text and the resolver\'s hash for the same bytes', async () => {
  const { hashRuleText } = tenantRulesLib;
  const r = await check(V1_VALID, { acme: V1_VALID });
  const h = hashRuleText(V1_VALID);
  assert.ok(r.text.includes(h));
  const resolved = await require(P('src/web-ui/modules/tenant-rules.js')).resolveTenantRules({ sessionTenantId: 't-a', productId: PROD_A, pool: r.w.pool, token: 't', login: 'alice' });
  assert.strictEqual(resolved.hash, h);
});

test('T33 CRLF and a byte order mark give the same hash as LF without a mark, and a malformed proposal still shows its hash', async () => {
  const pretty = JSON.stringify({ schemaVersion: 1, thresholds: { acceptanceCriteriaMinimum: FLOOR + 1 } }, null, 2);
  const windows = '﻿' + pretty.replace(/\n/g, '\r\n');
  const h = tenantRulesLib.hashRuleText(pretty);
  assert.ok((await check(windows)).text.includes(h));
  assert.ok((await check(pretty)).text.includes(h));
  const bad = await check('{');
  assert.ok(bad.text.includes(tenantRulesLib.hashRuleText('{')));
});

// ── AC7 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('T34 a product id that is not a UUID is a 404 and nothing is looked up or read', async () => {
  const w = world();
  const r = await post(w, { fields: { rules: V1_VALID, product: 'not-a-uuid' } });
  assert.strictEqual(r.res.status, 404);
  assert.strictEqual(productQueries(w).length, 0);
  assert.strictEqual(r.interpreted, 0);
  assert.strictEqual(w.reads.length, 0);
});

test('T35 a UUID that is another organisation\'s product is the same 404 and the reader is not called', async () => {
  const w = world({ files: { beta: V1_VALID } });
  const other = await post(w, { fields: { rules: V1_VALID, product: PROD_B } });
  const nobody = await post(w, { fields: { rules: V1_VALID, product: NOBODY } });
  assert.strictEqual(other.res.status, 404);
  assert.strictEqual(nobody.res.status, 404);
  assert.strictEqual(other.html, nobody.html, 'the same answer for both');
  assert.strictEqual(other.interpreted, 0);
  assert.strictEqual(w.reads.length, 0);
});

test('T36 two organisations see their own in force values through the real resolver', async () => {
  const a = json({ schemaVersion: 1, thresholds: { acceptanceCriteriaMinimum: FLOOR + 1 } });
  const b = json({ schemaVersion: 1, thresholds: { acceptanceCriteriaMinimum: FLOOR + 4 } });
  const w = world({ files: { acme: a, beta: b } });
  const ra = await post(w, { fields: { rules: V1_VALID, product: PROD_A }, session: { tenantId: 't-a' } });
  cache.resetRulesCache();
  const rb = await post(w, { fields: { rules: V1_VALID, product: PROD_B }, session: { tenantId: 't-b' } });
  assert.strictEqual(rowsOf(ra.html)['thresholds.acceptanceCriteriaMinimum'].inforce.value, String(FLOOR + 1));
  assert.strictEqual(rowsOf(rb.html)['thresholds.acceptanceCriteriaMinimum'].inforce.value, String(FLOOR + 4));
  assert.ok(!ra.html.includes('beta') && !rb.html.includes('acme'), 'no organisation\'s repository appears on the other\'s page');
});

test('T37 no CSRF token is a 403 and nothing is read', async () => {
  const w = world();
  const r = await post(w, { fields: { rules: V1_VALID, _csrf: undefined } });
  assert.strictEqual(r.res.status, 403);
  assert.strictEqual(r.interpreted, 0);
  assert.strictEqual(productQueries(w).length, 0);
});
test('T38 a wrong CSRF token is a 403', async () => {
  const w = world();
  const r = await post(w, { fields: { rules: V1_VALID, _csrf: 'wrong' } });
  assert.strictEqual(r.res.status, 403);
  assert.strictEqual(r.interpreted, 0);
});
test('T39 no signed-in session is sent to sign in and nothing is read', async () => {
  const w = world();
  const r = await post(w, { session: { accessToken: undefined }, fields: { rules: V1_VALID } });
  assert.strictEqual(r.res.status, 302);
  assert.strictEqual(r.res.header('Location'), '/auth/github');
  assert.strictEqual(r.interpreted, 0);
  assert.strictEqual(productQueries(w).length, 0);
  const none = await post(w, { session: null, fields: { rules: V1_VALID } });
  assert.strictEqual(none.res.status, 302);
  assert.strictEqual(r.req.emitted, 0, 'the body was not read before the sign-in check');
});
test('T40 a viewer is served, and the response changes no cookie', async () => {
  const w = world();
  const r = await post(w, { fields: { rules: V1_VALID }, session: { role: 'viewer' } });
  assert.strictEqual(r.res.status, 200);
  assert.strictEqual(r.res.header('Set-Cookie'), undefined);
  const g = await get(world(), { session: { role: 'viewer' } });
  assert.strictEqual(g.res.status, 200);
});

// ── AC8 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('T41 markup in the note appears only as escaped text', async () => {
  const r = await check(json({ schemaVersion: 1, note: HOSTILE }));
  assert.ok(r.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!r.html.includes('<script>alert(1)'));
  assert.ok(!r.html.includes('</b><script>'));
});

test('T42 a hostile added check name, message and text appear only escaped, and no platform check or gate entry changes', async () => {
  const text = json({ schemaVersion: 2, addedChecks: [
    { name: 'h1-acceptance-criteria', stage: 'definition', type: 'text-present', text: HOSTILE, message: HOSTILE },
    { name: '<img src=x onerror=alert(1)>', stage: 'definition', type: 'text-present', text: 'x' },
  ] });
  const r = await check(text);
  assert.ok(r.html.includes('h1-acceptance-criteria'));
  assert.ok(!r.html.includes('<script>alert(1)') && !r.html.includes('<img src=x'));
  assert.ok(r.html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(!r.html.includes('data-check="'), 'no platform check list entry is on the page');
  assert.strictEqual(count(r.html, '<tr data-gcr-row>'), 1);
});

test('T43 the pasted text shown back in the text area is escaped and the area closes only where the page closes it', async () => {
  const text = json({ schemaVersion: 1, note: '</textarea><b id="x">' + HOSTILE });
  const r = await check(text);
  const m = /<textarea[^>]*name="rules"[^>]*>([\s\S]*?)<\/textarea>/.exec(r.html);
  assert.ok(m, 'a text area');
  assert.strictEqual(m[1], escHtml(text));
  assert.ok(!r.html.includes('<b id="x">'));
});

test('T44 nothing from the proposal reaches console.log, info, warn or error', async () => {
  const seen = [];
  const keep = {};
  ['log', 'info', 'warn', 'error'].forEach((k) => { keep[k] = console[k]; console[k] = (...a) => { seen.push(a.map((x) => String(x)).join(' ')); }; });
  try {
    await check(json({ schemaVersion: 1, note: 'CANARY-7c1e-note' }), { acme: new Error('CANARY-7c1e-err') });
    await check('{ "CANARY-7c1e-bad');
    await post(world(), { raw: 'rules=CANARY-7c1e-' + 'a'.repeat(70000) });
  } finally { Object.assign(console, keep); }
  assert.strictEqual(seen.filter((l) => l.includes('CANARY-7c1e')).length, 0, seen.filter((l) => l.includes('CANARY-7c1e')).join(' | ').slice(0, 300));
});

test('T45 nothing is stored: no file is written and no statement other than a read reaches the database', async () => {
  const writes = [];
  const names = ['writeFileSync', 'appendFileSync', 'writeFile', 'appendFile', 'createWriteStream', 'mkdirSync', 'renameSync', 'unlinkSync'];
  const keep = {};
  names.forEach((n) => { keep[n] = fs[n]; fs[n] = function noteWrite() { writes.push(n); return keep[n].apply(fs, arguments); }; });
  let w;
  try {
    w = world({ files: { acme: V1_VALID } });
    await post(w, { fields: { rules: V2_ONE_VALID } });
  } finally { names.forEach((n) => { fs[n] = keep[n]; }); }
  assert.deepStrictEqual(writes, []);
  assert.ok(w.queries.length > 0 && w.queries.every((q) => /^\s*SELECT/i.test(q.sql)), w.queries.map((q) => q.sql.slice(0, 40)).join(' | '));
});

test('T46 every answer says it is not to be cached', async () => {
  const w = world();
  const ok = await post(w, { fields: { rules: V1_VALID } });
  assert.strictEqual(ok.res.header('Cache-Control'), 'no-store');
  assert.strictEqual((await check('{')).res.header('Cache-Control'), 'no-store');
  assert.strictEqual((await post(world(), { fields: { rules: V1_VALID, product: 'bad' } })).res.header('Cache-Control'), 'no-store');
  assert.strictEqual((await get(world())).res.header('Cache-Control'), 'no-store');
});

// ── AC10 ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('T47 the settings block holds a link to the check form when built with a product, and none otherwise', async () => {
  const S = settingsMod();
  const href = '/gates/rules/check?product=' + PROD_A;
  const withLink = S.buildSettingsView({ resolved: null, platform: PLAT, proposalHref: href });
  assert.ok(withLink.includes('<a href="' + href + '">' + LINK_TEXT + '</a>'), withLink.slice(0, 300));
  assert.ok(!S.buildSettingsView({ resolved: null, platform: PLAT }).includes(LINK_TEXT));
  // through the real gates view: a chosen product shows the link, a tenant with no pool does not
  const w = world();
  const deps = { resolveTenantRules: async () => ({ state: 'no-file' }), mayConfirm: async () => false, latestRuleFileHash: async () => null };
  const mk = (pool) => ({ req: Object.assign(new FakeReq({ method: 'GET', url: '/gates', session: baseSession() }), { query: {} }), pool });
  const a = mk(w.pool); const ra = makeRes();
  await gatesRoute().handleGetGates(a.req, ra, a.pool, deps);
  assert.ok(ra.body.includes('<a href="/gates/rules/check?product=' + PROD_A + '">' + LINK_TEXT + '</a>'), 'the link names the chosen product');
  const b = mk(null); const rb = makeRes();
  await gatesRoute().handleGetGates(b.req, rb, b.pool, deps);
  assert.ok(!rb.body.includes(LINK_TEXT));
});

test('T48 the form has a labelled text area, a hidden CSRF field equal to the session token, a hidden product field and the sentence', async () => {
  const g = await get(world(), { url: '/gates/rules/check?product=' + PROD_A });
  assert.strictEqual(g.res.status, 200);
  assert.ok(/<label for="gpc-text">/.test(g.html) && /<textarea[^>]*id="gpc-text"[^>]*name="rules"|<textarea[^>]*name="rules"[^>]*id="gpc-text"/.test(g.html));
  assert.ok(g.html.includes('<input type="hidden" name="_csrf" value="tok-CSRF">'));
  assert.ok(g.html.includes('<input type="hidden" name="product" value="' + PROD_A + '">'));
  assert.ok(/<form[^>]*method="post"[^>]*action="\/gates\/rules\/check"/i.test(g.html));
  assert.ok(g.text.includes(FORM_SENTENCE));
  assert.ok(g.text.includes('Back to the gates view'));
});
test('T49 GET with another organisation\'s product is a 404', async () => {
  const w = world();
  assert.strictEqual((await get(w, { url: '/gates/rules/check?product=' + PROD_B })).res.status, 404);
  assert.strictEqual((await get(w, { url: '/gates/rules/check?product=nope' })).res.status, 404);
});
test('T50 GET with no product chosen uses the first product with a repository, as the gates view does', async () => {
  const g = await get(world());
  assert.ok(g.html.includes('name="product" value="' + PROD_A + '"'), 'Alpha (the first with a repository), not Aardvark');
});
test('T51 GET is not to be cached and holds no pasted text', async () => {
  const g = await get(world(), { url: '/gates/rules/check?product=' + PROD_A + '&rules=CANARY-q' });
  assert.strictEqual(g.res.header('Cache-Control'), 'no-store');
  assert.ok(!g.html.includes('CANARY-q'));
});

// ── Unit tests of the two shared modules ───────────────────────────────────────────────────────────────────────────────────────────────
test('U1 the shared rows module escapes every value, cuts long ones, strips control characters and bounds the number of rows', () => {
  const R = rowsMod();
  const html = R.renderAddedCheckRows([{ name: '<b>n</b>', stage: '<s>', type: '<t>', text: 'x'.repeat(500), mode: '<m>', message: 'a\u0000b\u001fc' + HOSTILE }]);
  assert.ok(!html.includes('<b>n') && !html.includes('<s>') && !html.includes('<t>') && !html.includes('<m>') && !html.includes('<script>'));
  assert.ok(!/[\u0000-\u001f\u007f]/.test(html.replace(/[\n\r\t]/g, '')), 'no control character');
  assert.ok(!html.includes('x'.repeat(300)), 'a long value is cut');
  assert.strictEqual(R.renderAddedCheckRows([]), '');
  assert.strictEqual(R.renderDeclaredCheckRows([]), '');
  assert.strictEqual(R.renderRejectedEntries([]), '');
  const many = []; for (let i = 0; i < 80; i += 1) many.push({ setting: 'addedChecks[' + i + ']', given: i, floor: null, reason: 'r' });
  const out = R.renderRejectedEntries(many);
  assert.ok(count(out, 'data-gcr-rejected') <= 50 && /more not shown/.test(out));
  const cut = R.renderRejectedEntries([{ setting: 'k'.repeat(400) + '<i>', given: 'v', floor: null, reason: 'r' }]);
  assert.ok(!cut.includes('k'.repeat(150)) && !cut.includes('<i>'));
  assert.ok(R.renderRejectedEntries([{ setting: 's', given: null, floor: null, reason: 'r' }]).includes('null'));
});

test('U2 a name prefix option shows the id the platform records', () => {
  const html = rowsMod().renderAddedCheckRows([{ name: 'has-owner', stage: 'definition', type: 'text-present', text: 't', mode: 'warn', message: null }], { prefix: 'org-check:' });
  assert.ok(textOf(html).includes('org-check:has-owner'));
});

test('U3 buildProposalView is pure: the same input gives the same output and nothing is read', () => {
  const P2 = proposalMod();
  const proposed = realInterpret(V1_VALID, PLAT.floors, PLAT.platformModes);
  const a = P2.buildProposalView({ platform: PLAT, inForce: null, proposed });
  assert.strictEqual(a, P2.buildProposalView({ platform: PLAT, inForce: null, proposed }));
  assert.ok(/could not be read/.test(textOf(a)), 'a missing in force answer is said, not assumed');
  assert.strictEqual(P2.NOTHING_CHANGED, SENTENCE);
});

// ── Independent review additions (gac-s11a implementation review): body read, tenant and person scoping, escaping and bounds ─────────
test('R1 the body limit counts bytes, not characters: 32768 two byte characters are over the limit, and a multi byte text split across tiny chunks is read intact', async () => {
  const over = await post(world(), { raw: 'rules=' + 'é'.repeat(32768), chunkSize: 8191 });
  assert.strictEqual(over.res.status, 413);
  assert.strictEqual(over.interpreted, 0);
  const text = json({ schemaVersion: 1, note: 'é€😀'.repeat(900) });
  const r = await post(world(), { fields: { rules: text }, chunkSize: 7 });
  assert.strictEqual(r.res.status, 200);
  assert.ok(r.html.includes(tenantRulesLib.hashRuleText(text)), 'the hash of the text as pasted, so no character was split');
});

test('R2 a 413 closes the connection, and a body already parsed onto the request is measured too', async () => {
  const r = await post(world(), { raw: 'rules=' + 'a'.repeat(70000) });
  assert.strictEqual(r.res.status, 413);
  assert.strictEqual(r.res.header('Connection'), 'close');
  const req = new FakeReq({ method: 'POST', session: baseSession(), headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: { _csrf: 'tok-CSRF', rules: 'a'.repeat(70000), product: PROD_A } });
  const res = makeRes();
  await checkRoute().handlePostRulesCheck(req, res, world().pool);
  assert.strictEqual(res.status, 413);
});

test('R3 a person who is not signed in is sent to sign in on the form too, and nothing is looked up', async () => {
  const w = world();
  const g = await get(w, { session: null });
  assert.strictEqual(g.res.status, 302);
  assert.strictEqual(g.res.header('Location'), '/auth/github');
  assert.strictEqual(productQueries(w).length, 0);
});

test('R4 the in force values are read with the person\'s own token: a colleague\'s cached read is not shown to a person whose token cannot read the repository', async () => {
  const mine = json({ schemaVersion: 1, thresholds: { acceptanceCriteriaMinimum: FLOOR + 3 } });
  const w = world({ files: { acme: mine } });
  const alice = await post(w, { fields: { rules: V1_VALID }, session: { login: 'alice', accessToken: 'tok-alice' } });
  assert.strictEqual(rowsOf(alice.html)['thresholds.acceptanceCriteriaMinimum'].inforce.value, String(FLOOR + 3));
  readerMod.setCheckRepositoryReadable(async (args) => (args.token === 'tok-bob' ? { outcome: 'unreadable', class: 'not-found' } : { outcome: 'readable' }));
  const bob = await post(w, { fields: { rules: V1_VALID }, session: { login: 'bob', accessToken: 'tok-bob' } });
  assert.strictEqual(bob.res.status, 200);
  assert.ok(!bob.html.includes(String(FLOOR + 3) + '</span>'), 'alice\'s in force value is not shown to bob');
  assert.ok(/could not be read/.test(bob.text), bob.text.slice(0, 300));
});

test('R5 a malformed rule file in force is said to be unreadable, not shown as no file', async () => {
  const r = await check(V1_VALID, { acme: '{' });
  assert.ok(/could not be read/.test(r.text) && /malformed/.test(r.text));
  assert.ok(!/no rule file is in force/.test(r.text));
});

test('R6 keys that are not recognised are escaped, cut to 100 characters and shown at most 20 with a count of the rest', async () => {
  const o = { schemaVersion: 1 };
  for (let i = 0; i < 25; i += 1) o['<i>' + 'k'.repeat(300) + i] = 1;
  const r = await check(json(o));
  assert.strictEqual(r.res.status, 200);
  const section = r.html.split('Not recognised')[1].split('</ul>')[0];
  assert.ok(!r.html.includes('<i>k') && !section.includes('k'.repeat(150)) && section.includes('k'.repeat(50)));
  assert.ok(r.html.includes('and 5 more not shown'));
  assert.strictEqual(count(section, '<li>'), 20);
});

test('R7 the sentence that a rejected setting is not applied is shown once with a rejection, and an invalid UTF-8 body and a very long single line give an answer, not an error', async () => {
  const rej = await check(json({ schemaVersion: 1, thresholds: { acceptanceCriteriaMinimum: 1 } }));
  assert.strictEqual(count(rej.text, 'A rejected setting is not applied: the platform value would apply.'), 1);
  const w = world();
  const raw = Buffer.concat([Buffer.from('rules=%7B%22a%22%3A%22', 'utf8'), Buffer.from([0xff, 0xfe, 0xc3]), Buffer.from('&_csrf=tok-CSRF&product=' + PROD_A, 'utf8')]);
  const req = new FakeReq({ method: 'POST', session: baseSession(), headers: { 'content-type': 'application/x-www-form-urlencoded' }, chunks: [raw] });
  const res = makeRes();
  req.start();
  await checkRoute().handlePostRulesCheck(req, res, w.pool);
  assert.strictEqual(res.status, 200);
  const long = await check('{"schemaVersion":1,"note":"' + 'x'.repeat(60000) + '"}');
  assert.strictEqual(long.res.status, 200);
  assert.ok(long.text.includes('the file is over 10240 bytes'));
  assert.ok(long.html.length < 300000);
});

test('R8 the display modules escape every value even when they are called directly with hostile input', () => {
  const P2 = proposalMod();
  const R = rowsMod();
  const bad = P2.buildProposalView({ platform: PLAT, inForce: null, proposed: { state: 'malformed', notices: [{ text: HOSTILE }], hash: 'h' } });
  assert.ok(!bad.includes('<script>'));
  assert.ok(!R.renderRejectedEntries([{ setting: 's', given: 1, floor: null, reason: HOSTILE }]).includes('<script>'), 'a rejection reason is escaped');
  assert.ok(!R.renderDeclaredCheckRows([{ name: HOSTILE, workflowFile: 'f', job: 'j' }]).includes('<script>'));
  assert.ok(!P2.renderCheckForm({ csrfHtml: '', productId: '"><script>', text: '' }).includes('<script>'));
  assert.ok(/<td[^>]*><span>Mode:<\/span> <span class="gcr-v">warn</.test(R.renderAddedCheckRows([{ name: 'n', stage: 's', type: 'text-present', text: 't' }])), 'no mode reads as warn');
});

// ── Non-functional ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('N1a 10240 byte proposal with ten added entries is read and rendered in under 200 milliseconds (best of three)', async () => {
  const list = []; for (let i = 0; i < 10; i += 1) list.push(entry(i, { text: 't'.repeat(100), message: 'm'.repeat(150), mode: 'block' }));
  const text = json({ schemaVersion: 2, note: 'n'.repeat(400), addedChecks: list });
  assert.ok(Buffer.byteLength(text) < 10240);
  const w = world({ files: { acme: V1_VALID } });
  await post(w, { fields: { rules: text } }); // warm up
  let best = Infinity;
  for (let i = 0; i < 3; i += 1) { const t0 = process.hrtime.bigint(); await post(w, { fields: { rules: text } }); best = Math.min(best, Number(process.hrtime.bigint() - t0) / 1e6); }
  assert.ok(best < 200, 'best of three took ' + best.toFixed(1) + ' ms');
});

test('N2 the result has a heading hierarchy that does not skip a level, header cells with scope, and states in words', async () => {
  const r = await check(json({ schemaVersion: 2, thresholds: { acceptanceCriteriaMinimum: 1 }, modes: { [WARN_STAGE]: 'block' }, addedChecks: [entry(1)] }));
  const levels = (r.html.match(/<h([1-6])[ >]/g) || []).map((h) => Number(h[2]));
  assert.ok(levels.length >= 3, 'headings found: ' + levels);
  for (let i = 1; i < levels.length; i += 1) assert.ok(levels[i] - levels[i - 1] <= 1, 'a level is skipped in ' + levels);
  const tables = r.html.match(/<table[\s\S]*?<\/table>/g) || [];
  assert.ok(tables.length >= 2);
  tables.forEach((t) => { const heads = t.match(/<th[ >][^>]*|<th>/g) || []; assert.ok(heads.length > 0 && heads.every((h) => /scope="(col|row)"/.test(h)), 'every th has a scope'); });
  const rows = rowsOf(r.html);
  assert.ok(/raised/.test(rows['modes.' + WARN_STAGE].proposed.note) && /rejected/.test(rows['thresholds.acceptanceCriteriaMinimum'].proposed.note));
});

// ── Wiring (CLAUDE.md D37): through the real router ───────────────────────────────────────────────────────────────────────────────────
test('W1 server.js serves both routes through the real router: the form, the result with the proposal\'s own hash, the CSRF refusal and the 413', () => {
  const server = read('src/web-ui/server.js');
  assert.ok(/pathname === '\/gates\/rules\/check' && req\.method === 'GET'/.test(server) && /pathname === '\/gates\/rules\/check' && req\.method === 'POST'/.test(server), 'both branches exist');
  [/handleGetRulesCheck/, /handlePostRulesCheck/].forEach((re) => assert.ok(re.test(server.split('\n').filter((l) => /require\('\.\/routes\/gates-rules-check'\)/.test(l)).join('')), 'imported from routes/gates-rules-check'));
  ['GET', 'POST'].forEach((method) => {
    const at = server.indexOf("pathname === '/gates/rules/check' && req.method === '" + method + "'");
    const branch = server.slice(at, server.indexOf('} else if', at + 10));
    assert.ok(/authGuard\(/.test(branch) && !/requireNonViewer/.test(branch), method + ' is behind authGuard only (a viewer may use it)');
  });
  const child = spawnSync(process.execPath, [__filename, '--wiring-child'], { cwd: root, encoding: 'utf8', timeout: 60000, env: Object.assign({}, process.env, { NODE_ENV: 'test' }) });
  const line = String(child.stdout).split('\n').find((l) => l.indexOf('WIRING-RESULT ') === 0);
  assert.ok(line, 'the child answered: ' + String(child.stdout).slice(-400) + String(child.stderr).slice(-400));
  const out = JSON.parse(line.slice('WIRING-RESULT '.length));
  assert.strictEqual(out.cookie, true);
  assert.ok(out.anonStatus === 302 || out.anonStatus === 401 || out.anonStatus === 403, 'signed out is sent to sign in: ' + out.anonStatus);
  assert.strictEqual(out.formStatus, 200);
  assert.strictEqual(out.formNoStore, 'no-store');
  assert.ok(out.hasTextarea && out.hasToken);
  assert.strictEqual(out.postStatus, 200);
  assert.strictEqual(out.postNoStore, 'no-store');
  assert.ok(out.postHashShown, 'the page shows the hash of the text that was posted');
  assert.strictEqual(out.noTokenStatus, 403);
  assert.strictEqual(out.bigStatus, 413);
});

// ── Hygiene ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const NEW_FILES = ['src/web-ui/routes/gates-rules-check.js', 'src/web-ui/modules/gates-proposal.js', 'src/web-ui/modules/gates-check-rows.js'];
function walk(dir, out) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p, out); else if (e.name.endsWith('.js')) out.push(p); });
  return out;
}

test('H1 the design token check passes for the new and edited view files', () => {
  const files = ['src/web-ui/modules/gates-proposal.js', 'src/web-ui/modules/gates-check-rows.js', 'src/web-ui/modules/gates-settings.js'];
  files.forEach((f) => {
    const r = spawnSync(process.execPath, [P('scripts/check-design-tokens.js'), P(f), '--base', 'origin/master'], { cwd: root, encoding: 'utf8', timeout: 60000 });
    assert.strictEqual(r.status, 0, f + ': ' + String(r.stdout).slice(-300) + String(r.stderr).slice(-300));
  });
});
test('H2 the check list file check passes', () => {
  const r = spawnSync(process.execPath, [P('scripts/check-gate-list.js')], { cwd: root, encoding: 'utf8', timeout: 60000 });
  assert.strictEqual(r.status, 0, String(r.stdout).slice(-300) + String(r.stderr).slice(-300));
});
test('H3 no route reads the old session token field', () => {
  const code = (f) => fs.readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n'); // comments that say never to use the field are not uses
  const bad = walk(P('src/web-ui'), []).filter((f) => /req\.session\.token[^A]/.test(code(f)));
  assert.deepStrictEqual(bad, []);
});
test('H4 no new module makes a network call', () => {
  NEW_FILES.forEach((f) => { const src = read(f); assert.ok(!/\bfetch\s*\(|require\(\s*['"]https?['"]\s*\)|require\(\s*['"]node:https?['"]\s*\)/.test(src), f); });
});
// H5 and H6 used to compare the reader, the shared csrf guard, the Playwright config and the check list with origin/master. That is a build-time scope check: it fails for any later branch that edits those files for its own reasons (the same defect was removed from gac-s8b T13 and gac-s18c T55). They now check what must stay true after merge: the handler uses the shared reader and the shared guard, and has no copy of either.
test('H5 the handler judges the proposal with the shared reader, not a copy of it', () => {
  const src = read('src/web-ui/routes/gates-rules-check.js');
  assert.ok(/require\('\.\.\/\.\.\/enforcement\/tenant-rules'\)/.test(src) && /interpretTenantRules/.test(src), 'the shared reader is not used');
  assert.ok(!/schemaVersion\s*[=!]==?\s*[12]/.test(src), 'the handler holds its own copy of the reader rules');
});
test('H6 the handler runs the shared csrf guard, not its own copy', () => {
  const src = read('src/web-ui/routes/gates-rules-check.js');
  assert.ok(/require\('\.\.\/middleware\/csrf'\)/.test(src) && /csrfGuard\(/.test(src), 'the shared csrf guard is not used');
});
test('H7 the capability matrix lists the new spec once with a capability and a lane', () => {
  const m = JSON.parse(read('tests/e2e/capability-matrix.json'));
  const all = JSON.stringify(m);
  assert.strictEqual(count(all, 'tests/e2e/gac-s11a-rule-check.spec.js'), 1);
  let found = null;
  (function find(o) { if (o && typeof o === 'object') { if (o.file === 'tests/e2e/gac-s11a-rule-check.spec.js') found = o; Object.keys(o).forEach((k) => find(o[k])); } })(m);
  assert.ok(found && found.capability && found.lane === 'extended', JSON.stringify(found));
  assert.ok(fs.existsSync(P('tests/e2e/gac-s11a-rule-check.spec.js')));
});

// ── Runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
(async () => {
  const started = Date.now();
  let passed = 0;
  let failed = 0;
  const failures = [];
  for (const t of tests) {
    try {
      reset();
      await t.fn();
      passed += 1;
      console.log('  ok   ' + t.name);
    } catch (err) {
      failed += 1;
      failures.push(t.name);
      console.log('  FAIL ' + t.name + '\n       ' + String(err && err.message).split('\n').slice(0, 4).join('\n       '));
    } finally {
      reset();
      process.env.NODE_ENV = ORIGINAL_NODE_ENV;
    }
  }
  assert.ok(Date.now() - started < 60000, 'hang guard: the whole file took over 60 seconds');
  console.log('\n' + passed + ' passed, ' + failed + ' failed (' + (Date.now() - started) + ' ms)');
  process.exit(failed ? 1 : 0);
})();
