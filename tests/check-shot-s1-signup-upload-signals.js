'use strict';
// shot-s1 -- signup takes email addresses only; reference uploads stay in their own feature's folder and tenant; the
// signals data is for the platform operator only. Drives the real router. Run: node tests/check-shot-s1-signup-upload-signals.js

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const root = path.resolve(__dirname, '..');
const web = path.join(root, 'src', 'web-ui');
const appRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'shot-s1-'));
for (const d of ['skills', '.github']) fs.symlinkSync(path.join(root, d), path.join(appRoot, d));

const cfg = require(path.join(root, 'playwright.config.js'));
Object.assign(process.env, cfg.webServer.env, { PLATFORM_OPERATORS: 'github:boss', CLAUDE_REPO_PATH: appRoot });
delete process.env.DATABASE_URL;

const out = console.log.bind(console);
for (const level of ['log', 'info', 'warn', 'error']) console[level] = () => {};

const server = require(path.join(web, 'server'));
const auth = require(path.join(web, 'routes', 'auth-email'));
const credits = require(path.join(web, 'modules', 'credits'));
const journeys = require(path.join(web, 'modules', 'journey-store'));
const signals = require(path.join(web, 'routes', 'signals'));
const { seedTestSession } = require(path.join(web, 'middleware', 'session'));

let passed = 0, failed = 0, base = '', seq = 0;
async function test(name, fn) {
  try { await fn(); passed++; out('  ok   ' + name); }
  catch (e) { failed++; out('  FAIL ' + name + ' -- ' + e.message); }
}

const queries = [];
const users = new Map();
const userDb = { query: async (sql, params) => {
  queries.push(sql);
  if (/INSERT INTO users/.test(sql)) { users.set(params[0], { id: users.size + 1, email: params[0], password_hash: params[1] }); return { rows: [{ id: users.size }] }; }
  if (/FROM users WHERE email/.test(sql)) return { rows: users.has(params[0]) ? [users.get(params[0])] : [] };
  return { rows: [] };
} };

function person(name, extra) {
  const cookie = (++seq).toString(16).padStart(64, 'b');
  seedTestSession(cookie, Object.assign({ accessToken: 'tok', userId: seq, login: name, tenantId: name, authProvider: 'github', csrfToken: 'csrf' }, extra));
  return { name, cookie };
}
const anonymous = () => { const cookie = (++seq).toString(16).padStart(64, 'b'); seedTestSession(cookie, { csrfToken: 'csrf' }); return { cookie }; };
function call(who, url, opts = {}) {
  return fetch(base + url, Object.assign({ redirect: 'manual' }, opts, { headers: Object.assign(who ? { cookie: 'session_id=' + who.cookie } : {}, opts.headers) }));
}
const form = (who, url, fields) => call(who, url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(Object.assign({ _csrf: 'csrf' }, fields)).toString() });
const upload = (who, journeyId, names) => call(who, '/api/journey/' + journeyId + '/reference-upload', {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ files: names.map((name) => ({ name, contentBase64: Buffer.from('# text').toString('base64') })) })
});
function journeyFor(who, slug) {
  const { journeyId } = journeys.createJourney(slug, 'default');
  journeys.setJourneyFields(journeyId, { ownerId: who.name, tenantId: who.name });
  return journeyId;
}
const files = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true }).map(String) : []);
const written = () => files(path.join(appRoot, 'artefacts')).filter((f) => f.endsWith('.md')).sort();

async function main() {
  const app = server.createApp();
  await new Promise((r) => app.listen(0, r));
  base = 'http://localhost:' + app.address().port;
  auth.setUserDb(userDb);
  credits.setCreditsAdapter(require(path.join(web, 'modules', 'test-credit-store')).createTestCreditStore(0));

  const NOT_EMAILS = ['some-login', 'some-org', '1234567890', 'a@b', 'two@at@example.test', 'has space@example.test'];

  await test('AC1 signup with anything but an email address is refused and creates nothing', async () => {
    for (const value of NOT_EMAILS) {
      queries.length = 0;
      const res = await form(anonymous(), '/auth/email/signup', { email: value, password: 'Password-123' });
      assert.strictEqual(res.status, 400, value + ' -> ' + res.status);
      assert.strictEqual(queries.length, 0, value + ' reached the database');
      assert.strictEqual(res.headers.get('set-cookie'), null, value + ' got a session');
    }
  });

  await test('AC2 an account already made with a name that is not an email cannot log in', async () => {
    users.set('old-login', { id: 99, email: 'old-login', password_hash: await require(path.join(web, "modules", "password")).hashPassword('Password-123') });
    const res = await form(anonymous(), '/auth/email/login', { email: 'old-login', password: 'Password-123' });
    assert.strictEqual(res.status, 401);
  });

  await test('AC3 a normal email address signs up and logs in', async () => {
    const signup = await form(anonymous(), '/auth/email/signup', { email: 'New.Person@Example.test', password: 'Password-123' });
    assert.strictEqual(signup.status, 302);
    const login = await form(anonymous(), '/auth/email/login', { email: 'new.person@example.test', password: 'Password-123' });
    assert.strictEqual(login.status, 302);
  });

  await test('AC4 an upload name that is not a plain file name is refused and nothing is written', async () => {
    const alice = person('alice');
    const id = journeyFor(alice, '2027-01-02-alice-feature');
    for (const name of ['../x.md', '../../../skills-x.md', 'sub/x.md', '/tmp/shot-s1.md', '..\\x.md', '..', '.hidden/../x.md']) {
      const before = written();
      const res = await upload(alice, id, ['fine.md', name]);
      assert.strictEqual(res.status, 400, name + ' -> ' + res.status);
      assert.deepStrictEqual(written(), before, name + ' wrote a file');
    }
    assert.strictEqual((await upload(alice, id, ['fine.md'])).status, 200);
    assert.ok(written().some((f) => f.endsWith(path.join('2027-01-02-alice-feature', 'reference', 'fine.md'))));
  });

  await test('AC5 another tenant cannot add reference files to a journey, by either route', async () => {
    const owner = person('carol'), other = person('mallory');
    const id = journeyFor(owner, '2027-01-02-carol-feature');
    const before = written();
    assert.strictEqual((await upload(other, id, ['planted.md'])).status, 404);
    assert.strictEqual((await form(other, '/api/journey/' + id + '/reference', { filename: 'planted', content: 'x' })).status, 404);
    assert.deepStrictEqual(written(), before);
    assert.strictEqual((await form(owner, '/api/journey/' + id + '/reference', { filename: 'notes', content: 'x' })).status, 303);
  });

  await test('AC6 the signals data and page are for the platform operator only', async () => {
    let reads = 0;
    signals.setSignalsAggregator(() => { reads++; return [{ id: 'a', text: 'SECRET-DECISION' }]; });
    for (const who of [null, anonymous(), person('dave')]) {
      const res = await call(who, '/api/signals');
      assert.ok(res.status === 403 || res.status === 302, 'api -> ' + res.status);
      assert.ok(!(await res.text()).includes('SECRET-DECISION'));
    }
    assert.strictEqual(reads, 0, 'signals were read for a refused caller');
    for (const url of ['/signals', '/signals/dismiss', '/signals/undismiss']) {
      const res = await (url === '/signals' ? call(person('dave'), url) : form(person('dave'), url, { signalId: 'a' }));
      assert.strictEqual(res.status, 403, url + ' -> ' + res.status);
    }
    const boss = person('boss');
    const res = await call(boss, '/api/signals');
    assert.strictEqual(res.status, 200);
    assert.ok((await res.text()).includes('SECRET-DECISION'));
    assert.strictEqual((await call(boss, '/signals')).status, 200);
  });

  app.close();
  fs.rmSync(appRoot, { recursive: true, force: true });
  out('\n[shot-s1] ' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { out(e.stack); process.exit(1); });
