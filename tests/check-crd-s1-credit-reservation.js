'use strict';
process.env.PLATFORM_TENANT_ID = 'test-tenant'; // oiso-s1: journeys here have no owner or tenant, so the user is the operator
// crd-s1 -- a credit is reserved before the model is called, and refunded if no response is kept. Before this, the
// balance was read first and deducted afterwards, so simultaneous turns all passed the check and errors were ignored.
// Drives the real router (routes, guard, handlers) with a credit store that applies the conditional update the way
// Postgres does, and a model stub that counts its calls. Run: node tests/check-crd-s1-credit-reservation.js

const assert = require('assert');
const path = require('path');
const http = require('http');
const root = path.resolve(__dirname, '..');
const web = path.join(root, 'src', 'web-ui');

const cfg = require(path.join(root, 'playwright.config.js'));
Object.assign(process.env, cfg.webServer.env, { PLATFORM_OPERATORS: 'github:boss', E2E_STAGING_AUTH_STUB_SECRET: 'crd-secret' });
delete process.env.DATABASE_URL;

const out = console.log.bind(console);
const logged = [];
for (const level of ['log', 'info', 'warn', 'error']) console[level] = (...args) => { logged.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')); };

const server = require(path.join(web, 'server'));
const skills = require(path.join(web, 'routes', 'skills'));
const credits = require(path.join(web, 'modules', 'credits'));
const { seedTestSession } = require(path.join(web, 'middleware', 'session'));

let passed = 0, failed = 0, base = '', seq = 0;
async function test(name, fn) {
  try { await fn(); passed++; out('  ok   ' + name); }
  catch (e) { failed++; out('  FAIL ' + name + ' -- ' + e.message); }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(check) { for (let i = 0; i < 100 && !check(); i++) await sleep(10); }

// ── doubles ────────────────────────────────────────────────────────────────
let calls = 0;
let model = async () => 'ok reply';
skills.setSkillTurnExecutorAdapter(async () => { calls++; await sleep(30); return { text: await model(), usage: null }; });
skills.setSkillTurnExecutorStreamAdapter(async (sys, hist, content, token, onChunk) => {
  calls++;
  await sleep(30);
  const text = await model();
  if (text) onChunk(text);
  return { text, usage: null };
});

let store;
function useStore(balances) {
  const { createTestCreditStore } = require(path.join(web, 'modules', 'test-credit-store'));
  store = createTestCreditStore(0);
  for (const [tenant, n] of Object.entries(balances)) store.balances.set(tenant, n);
  credits.setCreditsAdapter(store);
}
const balance = (tenant) => store.balances.get(tenant);

function person(tenant, extra) {
  const cookie = (++seq).toString(16).padStart(64, 'c');
  seedTestSession(cookie, Object.assign({ accessToken: 'tok', userId: seq, login: tenant, tenantId: tenant, authProvider: 'github' }, extra));
  return { tenant, cookie };
}
function skillSession(extra) {
  const id = 'crd-' + (++seq);
  skills._setHtmlSession(id, Object.assign({ skillName: 'discovery', turns: [], systemPrompt: 'sys', questions: [], answers: [] }, extra));
  return id;
}
async function send(who, kind, sessionId, body, headers) {
  // oiso-s1: a session belongs to someone; here it belongs to whoever first uses it.
  const owned = skills._getHtmlSession(sessionId);
  if (owned && !owned.tenantId) { owned.ownerId = who.tenant; owned.tenantId = who.tenant; }
  const res = await fetch(base + '/api/skills/discovery/sessions/' + sessionId + '/' + kind, {
    method: 'POST',
    headers: Object.assign({ cookie: 'session_id=' + who.cookie, 'content-type': 'application/json' }, headers),
    body: JSON.stringify(body || { answer: 'hello' })
  });
  const text = await res.text();
  await sleep(20); // a refund is made after the response is finished
  return { status: res.status, text };
}
const REFUSED = JSON.stringify({ error: 'Insufficient credits', topUpUrl: '/settings/billing' });
const KINDS = ['turn', 'turn-stream'];

async function main() {
  const app = server.createApp();
  await new Promise((r) => app.listen(0, r));
  base = 'http://localhost:' + app.address().port;

  for (const kind of KINDS) {
    await test('T1/T2 /' + kind + ': five turns at once on one credit call the model once and leave 0', async () => {
      const who = person('race-' + kind); useStore({ [who.tenant]: 1 }); calls = 0; model = async () => 'ok reply';
      const ids = [1, 2, 3, 4, 5].map(() => skillSession());
      const res = await Promise.all(ids.map((id) => send(who, kind, id)));
      assert.strictEqual(res.filter((r) => r.status === 200).length, 1, res.map((r) => r.status).join());
      assert.strictEqual(res.filter((r) => r.status === 402 && r.text === REFUSED).length, 4);
      assert.strictEqual(calls, 1, 'model calls');
      assert.strictEqual(balance(who.tenant), 0);
    });
  }

  await test('T3 a balance below the turn cost is refused and unchanged', async () => {
    const who = person('poor'); useStore({ [who.tenant]: 2 }); calls = 0;
    process.env.TURN_CREDIT_COST = '3';
    try { assert.strictEqual((await send(who, 'turn', skillSession())).status, 402); } finally { delete process.env.TURN_CREDIT_COST; }
    assert.strictEqual(balance(who.tenant), 2);
    assert.strictEqual(calls, 0);
  });

  for (const kind of KINDS) {
    await test('T4/T5 /' + kind + ': a model that throws, or returns nothing, costs nothing', async () => {
      for (const [label, fake] of [['throws', async () => { throw new Error('model down'); }], ['empty', async () => '']]) {
        const who = person(label + '-' + kind); useStore({ [who.tenant]: 5 }); calls = 0; model = fake; logged.length = 0;
        await send(who, kind, skillSession());
        await until(() => balance(who.tenant) === 5);
        assert.ok(calls >= 1, 'model not reached');
        assert.strictEqual(balance(who.tenant), 5, label);
        assert.strictEqual(logged.filter((l) => l.includes('credits_refunded')).length, 1, label + ': one refund');
      }
      model = async () => 'ok reply';
    });
  }

  await test('T6 a browser that disconnects mid-stream is charged once when the response completes', async () => {
    const who = person('gone'); useStore({ [who.tenant]: 5 }); logged.length = 0;
    let release; const held = new Promise((r) => { release = r; });
    model = async () => { await held; return 'late reply'; };
    calls = 0;
    const id = skillSession({ ownerId: who.tenant, tenantId: who.tenant });
    const abort = new AbortController();
    const req = http.request(base + '/api/skills/discovery/sessions/' + id + '/turn-stream', { method: 'POST', headers: { cookie: 'session_id=' + who.cookie, 'content-type': 'application/json' }, signal: abort.signal });
    req.on('error', () => {});
    req.end(JSON.stringify({ answer: 'hello' }));
    await until(() => calls === 1);
    abort.abort();
    await sleep(30);
    release();
    await sleep(100);
    assert.strictEqual(balance(who.tenant), 4);
    assert.strictEqual(logged.filter((l) => l.includes('credits_refunded')).length, 0);
    model = async () => 'ok reply';
  });

  await test('T7 requests that never reach the model cost nothing', async () => {
    const who = person('free'); useStore({ [who.tenant]: 5 }); calls = 0;
    const cases = [
      ['turn-stream', skillSession({ _lastAttempt: { attemptId: 'a1', status: 'complete' } }), { answer: 'x', attemptId: 'a1' }],
      ['turn-stream', skillSession({ _lastAttempt: { attemptId: 'a1', status: 'in-flight', startedAt: Date.now() } }), { answer: 'x', attemptId: 'a2' }],
      ['turn-stream', skillSession({ done: true, artefactContent: 'A' }), { answer: '__init__' }],
      ['turn-stream', skillSession({ precomputedStep1: 'Step one' }), { answer: '__init__' }],
      ['turn', skillSession({ done: true, artefactContent: 'A' }), { answer: '__init__' }],
      ['turn', 'no-such-session', { answer: 'x' }],
      ['turn-stream', 'no-such-session', { answer: 'x' }],
      ['turn', skillSession(), { answer: '' }],
      ['turn-stream', skillSession(), {}]
    ];
    for (const [kind, id, body] of cases) {
      await send(who, kind, id, body);
      assert.strictEqual(balance(who.tenant), 5, kind + ' ' + JSON.stringify(body));
    }
    assert.strictEqual(calls, 0);
  });

  await test('T7 a request refused by the rate limit costs nothing', async () => {
    const who = person('busy'); useStore({ [who.tenant]: 100 });
    const statuses = [];
    for (let i = 0; i < 32; i++) statuses.push((await send(who, 'turn-stream', 'no-such-session', { answer: 'x' })).status);
    assert.ok(statuses.includes(429), 'limit not reached');
    assert.strictEqual(balance(who.tenant), 100);
  });

  await test('T8 if the reservation fails, there is no model call and the failure is logged with the tenant', async () => {
    const who = person('dbdown'); calls = 0; logged.length = 0;
    credits.setCreditsAdapter({ query: async () => { throw new Error('database down'); } });
    for (const kind of KINDS) {
      const res = await send(who, kind, skillSession());
      assert.strictEqual(res.status, 503, kind);
    }
    assert.strictEqual(calls, 0);
    assert.ok(logged.some((l) => l.includes('credits_reserve_failed') && l.includes('dbdown')), 'not logged');
  });

  await test('T9 if the refund fails, it is logged with tenant and amount and the response still completes', async () => {
    const who = person('norefund'); useStore({ [who.tenant]: 5 }); logged.length = 0;
    const real = store.query;
    credits.setCreditsAdapter({ query: async (sql, params) => { if (/INSERT INTO credits/.test(sql)) throw new Error('write failed'); return real(sql, params); } });
    model = async () => { throw new Error('model down'); };
    const res = await send(who, 'turn', skillSession());
    model = async () => 'ok reply';
    assert.strictEqual(res.status, 200);
    await until(() => logged.some((l) => l.includes('credits_refund_failed')));
    const line = logged.find((l) => l.includes('credits_refund_failed')) || '';
    assert.ok(line.includes('norefund') && line.includes('"amount":1'), line);
  });

  await test('T10 the test server\'s credit store really counts and refuses', async () => {
    const { createTestCreditStore } = require(path.join(web, 'modules', 'test-credit-store'));
    const fresh = createTestCreditStore(2);
    credits.setCreditsAdapter(fresh);
    assert.strictEqual(await credits.reserveCredits('t', 1), true);
    assert.strictEqual(await credits.reserveCredits('t', 1), true);
    assert.strictEqual(await credits.reserveCredits('t', 1), false);
    assert.strictEqual(await credits.getBalance('t'), 0);
    await credits.refundCredits('t', 1);
    assert.strictEqual(await credits.getBalance('t'), 1);
    assert.strictEqual(await credits.getBalance('another'), 2);
  });

  await test('T11 two tenants with different balances get different results', async () => {
    const rich = person('rich'); const broke = person('broke'); useStore({ [rich.tenant]: 2, [broke.tenant]: 0 });
    assert.strictEqual((await send(rich, 'turn', skillSession())).status, 200);
    assert.strictEqual((await send(broke, 'turn', skillSession())).status, 402);
    assert.deepStrictEqual([balance('rich'), balance('broke')], [1, 0]);
  });

  await test('T12 the operator and the staging end-to-end bypass are neither checked nor charged', async () => {
    const boss = person('boss'); const e2e = person('e2e-robot'); useStore({ boss: 0, 'e2e-robot': 0 });
    assert.strictEqual((await send(boss, 'turn', skillSession())).status, 200);
    assert.strictEqual((await send(e2e, 'turn', skillSession(), null, { 'x-e2e-test-endpoint-bypass': 'crd-secret' })).status, 200);
    assert.deepStrictEqual([balance('boss'), balance('e2e-robot')], [0, 0]);
  });

  app.close();
  out('[crd-s1] Results: ' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { out(e.stack); process.exit(1); });
