'use strict';
// pas-s1 -- the platform operator is a named account, not "any admin". Every new account is admin of its own tenant
// (tab-s1), so a role check alone opened the cross-tenant admin pages and the credit bypass to every customer.
// Run: node tests/check-pas-s1-platform-operator.js

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const root = path.resolve(__dirname, '..');
const web = path.join(root, 'src', 'web-ui');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + ' -- ' + e.message); }
}
const load = (p) => require(path.join(web, p));
const session = (authProvider, login, extra) => Object.assign({ userId: 1, tenantId: login, login, authProvider, role: 'admin' }, extra || {});
const LIST = { PLATFORM_OPERATORS: ' github:HeyMishy , email:owner@example.test,password:ops@example.test,nonsense,github:' };

function fakeRes() {
  const res = { status: null, body: '' };
  res.writeHead = (s) => { res.status = s; };
  res.end = (b) => { res.body = b || ''; };
  return res;
}

async function unitTests() {
  const op = () => load('modules/platform-operator');

  await test('T5 a github: entry matches a GitHub sign-in, ignoring case', () => {
    assert.strictEqual(op().isOperator(session('github', 'heymishy'), LIST), true);
  });
  await test('T6 an email: entry matches a verified Google or a magic-link sign-in', () => {
    assert.strictEqual(op().isOperator(session('google', 'owner@example.test', { emailVerified: true }), LIST), true);
    assert.strictEqual(op().isOperator(session('magic-link', 'Owner@Example.test'), LIST), true);
  });
  await test('T13 Google without a verified address is refused', () => {
    assert.strictEqual(op().isOperator(session('google', 'owner@example.test'), LIST), false);
    assert.strictEqual(op().isOperator(session('google', 'owner@example.test', { emailVerified: false }), LIST), false);
  });
  await test('T11 unit: a password account never matches a github: or email: entry', () => {
    for (const login of ['heymishy', 'owner@example.test', 'github:heymishy']) {
      assert.strictEqual(op().isOperator(session('password', login), Object.assign({ NODE_ENV: 'test' }, LIST)), false, login);
    }
  });
  await test('T14 a password: entry works only on a test or staging server', () => {
    const s = session('password', 'ops@example.test');
    assert.strictEqual(op().isOperator(s, Object.assign({ NODE_ENV: 'production' }, LIST)), false);
    assert.strictEqual(op().isOperator(s, Object.assign({ NODE_ENV: 'test' }, LIST)), true);
    assert.strictEqual(op().isOperator(s, Object.assign({ NODE_ENV: 'production', E2E_STAGING_AUTH_STUB_SECRET: 'x' }, LIST)), true);
  });
  await test('T8 an unset, empty or malformed list matches nobody', () => {
    for (const env of [{}, { PLATFORM_OPERATORS: '' }, { PLATFORM_OPERATORS: 'heymishy,github:,:x' }]) {
      assert.strictEqual(op().isOperator(session('github', 'heymishy'), env), false);
    }
    assert.strictEqual(op().isOperator(null, LIST), false);
    assert.strictEqual(op().isOperator({ login: 'heymishy', authProvider: 'github' }, LIST), false, 'no userId');
  });
  await test('T8 one startup warning when no operator is configured, none when one is', () => {
    const { warnOnOptionalEnvVars } = load('config/validate-env');
    const warnings = (env) => { const out = []; warnOnOptionalEnvVars(env, { warn: (m) => out.push(m) }); return out.filter((m) => m.includes('PLATFORM_OPERATORS')); };
    assert.strictEqual(warnings({}).length, 1);
    assert.strictEqual(warnings({ PLATFORM_OPERATORS: 'heymishy' }).length, 1);
    assert.strictEqual(warnings(LIST).length, 0);
  });
  await test('T7 an impersonating operator has no operator powers', () => {
    const s = session('github', 'heymishy', { impersonation: { active: true } });
    assert.strictEqual(op().isOperator(s, LIST), false);
  });
  await test('T4/T7 credits: a tenant admin or impersonating operator at zero is blocked, the operator is not', async () => {
    // crd-s1: the reservation (an UPDATE) matches no row when the balance does not cover it, as in Postgres.
    load('modules/credits').setCreditsAdapter({ query: async (sql) => ({ rows: /^UPDATE/.test(sql) ? [] : [{ balance: 0 }] }) });
    const { creditsGuard } = load('middleware/credits-guard');
    const run = async (s) => { const res = fakeRes(); let next = false; await creditsGuard({ session: s, headers: {} }, res, () => { next = true; }); return next ? 'next' : res.status; };
    process.env.PLATFORM_OPERATORS = 'github:heymishy';
    assert.strictEqual(await run(session('password', 'customer@example.test')), 402);
    assert.strictEqual(await run(session('github', 'someone-else')), 402);
    assert.strictEqual(await run(session('github', 'heymishy', { impersonation: { active: true, target: { role: 'admin' } } })), 402);
    assert.strictEqual(await run(session('github', 'heymishy')), 'next');
    delete process.env.PLATFORM_OPERATORS;
  });
  await test('T13 the Google adapter reports whether the address is verified', () => {
    assert.ok(/emailVerified:\s*userinfo\.email_verified === true/.test(fs.readFileSync(path.join(web, 'auth', 'oauth-adapter.js'), 'utf8')));
  });
  await test('T3 settings reads and shows cross-tenant data for the operator only', async () => {
    load('modules/tenant-plan').getPlanState = async () => null;
    load('adapters/impersonation-audit-adapter').listImpersonationAuditRows = async () => [];
    load('modules/credits').setCreditsAdapter({ query: async (sql) => ({ rows: /FROM credits ORDER BY/.test(sql) ? [{ tenant_id: 'victim@example.test', balance: 7 }] : [{ n: 1 }] }) });
    const { createSettingsHandlers } = load('routes/settings');
    const page = async (s) => { const res = fakeRes(); await createSettingsHandlers({ query: async () => ({ rows: [] }) }).handleGetSettings({ session: s, query: {}, headers: {} }, res); assert.strictEqual(res.status, 200); return res.body; };
    process.env.PLATFORM_OPERATORS = 'github:heymishy';
    const tenantAdmin = await page(session('password', 'customer@example.test'));
    assert.ok(!tenantAdmin.includes('victim@example.test'), 'another tenant is shown');
    assert.ok(!tenantAdmin.includes('tab-panel-credits'), 'credits tab present');
    assert.ok(!tenantAdmin.includes('href="/admin/credits"'), 'admin credits link present');
    const operator = await page(session('github', 'heymishy'));
    assert.ok(operator.includes('victim@example.test') && operator.includes('href="/admin/credits"'), 'operator view');
    delete process.env.PLATFORM_OPERATORS;
  });
  await test('T1 every platform route uses the operator gate; tenant routes keep the admin gate', () => {
    const src = fs.readFileSync(path.join(web, 'server.js'), 'utf8');
    const gateFor = (route, method) => {
      const start = src.indexOf("pathname === '" + route + "' && req.method === '" + method + "'");
      assert.ok(start > -1, 'route not found: ' + route);
      const block = src.slice(start, src.indexOf('} else if (pathname', start + 10));
      return (block.match(/await (requireOperator|requireAdmin)\(/) || [])[1];
    };
    for (const [r, m] of [['/admin/credits', 'GET'], ['/api/admin/credits/adjust', 'POST'], ['/api/admin/plan/set', 'POST'], ['/admin/mock-gateway', 'GET'], ['/api/admin/mock-gateway/toggle', 'POST'], ['/admin/impersonate', 'GET'], ['/api/admin/impersonate/start', 'POST'], ['/api/admin/impersonate/audit', 'GET']]) {
      assert.strictEqual(gateFor(r, m), 'requireOperator', m + ' ' + r);
    }
    for (const [r, m] of [['/team/members', 'GET'], ['/api/team/members', 'POST'], ['/api/team/invites', 'POST'], ['/settings/org-repo', 'POST']]) {
      assert.strictEqual(gateFor(r, m), 'requireAdmin', m + ' ' + r);
    }
  });
}

// ── Real server, real sign-in routes ─────────────────────────────────────────
const PORT = 4100 + Math.floor(Math.random() * 400);
const base = 'http://localhost:' + PORT;

function client() {
  let cookie = '';
  const go = async (method, url, form) => {
    const res = await fetch(base + url, { method, redirect: 'manual', headers: Object.assign({ cookie }, form ? { 'content-type': 'application/x-www-form-urlencoded' } : {}), body: form ? new URLSearchParams(form).toString() : undefined });
    const set = res.headers.getSetCookie().filter((c) => c.startsWith('session_id=')).pop();
    if (set) cookie = set.split(';')[0];
    return { status: res.status, text: await res.text(), location: res.headers.get('location') };
  };
  go.github = async (login) => {
    const state = new URL((await go('GET', '/auth/github')).location).searchParams.get('state');
    await go('GET', '/auth/github/callback?code=' + login + '&state=' + state);
  };
  go.signUp = async (email) => {
    // A signed-in session is redirected away from the landing page, so take the token from /journey then.
    const landing = await go('GET', '/');
    const csrf = (landing.status === 200 ? landing : await go('GET', '/journey')).text.match(/name="_csrf" value="([^"]*)"/)[1];
    const res = await go('POST', '/auth/email/signup', { email, password: 'Pas-S1-Password-1!', _csrf: csrf });
    assert.strictEqual(res.status, 302, 'sign-up ' + email);
  };
  return go;
}

async function withServer(operators, fn) {
  const cfg = require(path.join(root, 'playwright.config.js'));
  const env = Object.assign({}, process.env, cfg.webServer.env, { PORT: String(PORT), PLATFORM_OPERATORS: operators });
  delete env.DATABASE_URL;
  delete env.NODE_V8_COVERAGE;
  const server = spawn(process.execPath, [path.join(web, 'server.js')], { cwd: root, env, stdio: 'ignore' });
  try {
    for (let i = 0; i < 200; i++) { try { await fetch(base + '/health'); break; } catch (_) { await new Promise((r) => setTimeout(r, 100)); } }
    const seeded = await fetch(base + '/test/seed-multi-user-roles', { method: 'POST', body: JSON.stringify({ sharedOrg: 'e2e-shared-org' }) });
    assert.strictEqual(seeded.status, 200, 'seed roles');
    await fn();
  } finally { server.kill('SIGKILL'); await new Promise((r) => server.once('exit', r)); }
}

const PAGES = ['/admin/credits', '/admin/mock-gateway'];
async function statuses(go) { const out = []; for (const p of PAGES) out.push((await go('GET', p)).status); return out; }

async function serverTests() {
  await withServer('', async () => {
    await test('T1/T10 with no list, a tenant admin is refused on the platform pages', async () => {
      const admin = client(); await admin.github('e2e-alice');
      assert.deepStrictEqual(await statuses(admin), [403, 403]);
    });
  });

  await withServer('github:e2e-alice,github:heymishy,password:ops@example.test', async () => {
    await test('T5/T10 the listed GitHub account reaches the platform pages', async () => {
      const go = client(); await go.github('e2e-alice');
      assert.deepStrictEqual(await statuses(go), [200, 200]);
    });
    await test('T10 a different signed-in person does not', async () => {
      const go = client(); await go.github('e2e-bob');
      assert.deepStrictEqual(await statuses(go), [403, 403]);
    });
    await test('T11 a password account named like an operator is refused', async () => {
      // shot-s1: a name that is not an email address can no longer be signed up at all.
      for (const email of ['heymishy', 'e2e-alice', 'github:heymishy']) {
        const go = client(); await assert.rejects(go.signUp(email), /sign-up/, email);
        assert.ok(!(await statuses(go)).includes(200), email);
      }
    });
    await test('T12 GitHub then password sign-up in one session is judged on the latest sign-in', async () => {
      const go = client(); await go.github('e2e-alice'); await go.signUp('second-account@example.test');
      assert.deepStrictEqual(await statuses(go), [403, 403]);
      await go.github('e2e-bob'); await go.signUp('heymishy2@example.test');
      assert.deepStrictEqual(await statuses(go), [403, 403]);
    });
    await test('T14 the listed password account works on a test server', async () => {
      const go = client(); await go.signUp('ops@example.test');
      assert.deepStrictEqual(await statuses(go), [200, 200]);
    });
    await test('T9 a tenant admin is not refused on team management', async () => {
      const go = client(); await go.github('e2e-alice');
      assert.notStrictEqual((await go('GET', '/team/members')).status, 403);
    });
  });
}

(async () => {
  await unitTests();
  await serverTests();
  console.log('[pas-s1] Results: ' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.log('[pas-s1] crashed: ' + e.message); process.exit(1); });
