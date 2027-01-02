'use strict';
// oiso-s1: another tenant is refused on every route that takes a journey or session ID. Real router, stub model,
// a throwaway folder as the app root, no database.
const fs = require('fs'), os = require('os'), path = require('path');
const root = path.resolve(__dirname, '..');
const web = path.join(root, 'src', 'web-ui');
const appRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'oiso-s1-'));
for (const d of ['skills', '.github']) fs.symlinkSync(path.join(root, d), path.join(appRoot, d), 'junction');
Object.assign(process.env, require(path.join(root, 'playwright.config.js')).webServer.env, { CLAUDE_REPO_PATH: appRoot, PLATFORM_TENANT_ID: 'tenant-operator' });
delete process.env.DATABASE_URL;
delete process.env.SKILLS_ARTEFACT_SAVE_ROOT;

const report = process.stdout.write.bind(process.stdout);
const logLines = [];
for (const l of ['log', 'info', 'warn', 'error']) console[l] = (...a) => { logLines.push(a.map(String).join(' ')); };
process.stdout.write = () => true;
process.stderr.write = () => true;
let passed = 0, failed = 0;
function check(name, ok, detail) {
  if (ok) { passed++; return; }
  failed++;
  report('FAIL ' + name + (detail ? ' -- ' + detail : '') + '\n');
}

const server = require(path.join(web, 'server'));
const skills = require(path.join(web, 'routes', 'skills'));
const journeys = require(path.join(web, 'modules', 'journey-store'));
const credits = require(path.join(web, 'modules', 'credits'));
const { requireJourneyAccess, POLICY } = require(path.join(web, 'middleware', 'journey-access'));
const { seedTestSession } = require(path.join(web, 'middleware', 'session'));
const creditStore = require(path.join(web, 'modules', 'test-credit-store')).createTestCreditStore(1000);
credits.setCreditsAdapter(creditStore);

let modelCalls = 0;
skills.setSkillTurnExecutorStreamAdapter(async (sys, hist, content, token, onChunk) => {
  modelCalls++;
  const text = '---ARTEFACT-START---\n# Discovery\n\nPRIVATE-TEXT-OF-ALICE\n---ARTEFACT-END---';
  onChunk(text);
  return { text, usage: null };
});
skills.setSkillTurnExecutorAdapter(async () => { modelCalls++; return 'PRIVATE-TEXT-OF-ALICE'; });

let seq = 0, base = '';
function person(login, tenantId) {
  const cookie = (++seq).toString(16).padStart(64, 'a');
  seedTestSession(cookie, { accessToken: 'tok', userId: seq, login, tenantId, authProvider: 'github', csrfToken: 'csrf-' + seq });
  return { login, tenantId, cookie, csrf: 'csrf-' + seq };
}
async function call(who, method, url, body) {
  const headers = { cookie: 'session_id=' + who.cookie, 'x-csrf-token': who.csrf };
  let payload;
  if (body && body.form) {
    headers['content-type'] = 'application/x-www-form-urlencoded';
    payload = new URLSearchParams(Object.assign({ _csrf: who.csrf }, body.form)).toString();
  } else if (body) {
    headers['content-type'] = 'application/json';
    payload = JSON.stringify(body.json);
  }
  const res = await fetch(base + url, { method, headers, body: payload, redirect: 'manual' });
  // Presence and merge streams never end, so only their status is read.
  if (/(-stream|artefact-merged)$/.test(url) && method === 'GET') { res.body.cancel(); return { status: res.status, text: '' }; }
  return { status: res.status, text: await res.text(), location: res.headers.get('location') || '' };
}

// [method, path, body, status for another tenant]. :j journey, :s session.
const f = (form) => ({ form });
const j = (json) => ({ json });
const JOURNEY_ROUTES = [
  ['GET', '/journey/:j'], ['GET', '/journey/:j/stage-review'], ['GET', '/journey/:j/stage/discovery'],
  ['GET', '/journey/:j/stage/discovery/reopen'], ['GET', '/journey/:j/stage/discovery/confirm-back'],
  ['POST', '/api/journey/:j/stage/discovery/artefact', j({ content: 'x' })],
  ['GET', '/journey/:j/reference'], ['POST', '/api/journey/:j/reference', f({ content: 'x', filename: 'x.md' })],
  ['GET', '/journey/:j/reference-modal'], ['POST', '/api/journey/:j/reference-upload', j({ files: [] })],
  ['GET', '/api/journey/:j/reference-modal/start'], ['POST', '/api/journey/:j/reference-modal/skip', f({})],
  ['POST', '/api/journey/:j/gate-confirm', f({})], ['POST', '/api/journey/:j/approve', f({})],
  ['POST', '/api/journey/:j/regress', f({ targetStage: 'discovery' })],
  ['GET', '/journey/:j/stories'], ['POST', '/api/journey/:j/stories', f({ stories: 'evil.1' })],
  ['GET', '/journey/:j/complete'], ['GET', '/journey/:j/gate-notice'], ['GET', '/api/journey/:j/stage-controls'],
  ['POST', '/api/journey/:j/side-trip/clarify', j({})], ['DELETE', '/api/journey/:j/side-trip'],
  ['POST', '/api/journey/:j/decisions', j({ title: 't', context: 'c', decision: 'd', rationale: 'r' })],
  ['GET', '/api/journey/:j/trace'], ['POST', '/api/journey/:j/estimate', j({ focusHours: 1 })],
  ['POST', '/api/journey/:j/spikes', j({ title: 'probe' })], ['PATCH', '/api/journey/:j/spikes/probe', j({ outcome: 'x' })],
  ['GET', '/api/journey/:j'], ['PUT', '/api/journey/:j/display-name', j({ displayName: 'x' })],
  ['GET', '/api/journey/:j/collaborators-presence'], ['GET', '/api/journey/:j/stage-visibility'],
  ['POST', '/api/journey/:j/heartbeat', j({})], ['GET', '/api/journey/:j/presence-stream'],
  ['GET', '/api/journey/:j/stage/discovery/artefact-merged'], ['POST', '/api/board/journey/:j/advance', j({})],
  ['GET', '/gates/work/:j'], ['DELETE', '/api/journey/:j', f({})]
];
const S = '/skills/discovery/sessions/:s';
const API = '/api/skills/discovery/sessions/:s';
const READ_ROUTES = [
  ['GET', S + '/commit-preview', null, 404], ['GET', S + '/complete', null, 404], ['GET', S + '/result', null, 404],
  ['GET', API + '/state', null, 403]
];
const WRITE_ROUTES = [
  ['GET', S + '/chat', null, 404],
  ['POST', API + '/turn', j({ answer: 'hello' }), 403],
  ['POST', API + '/turn-stream', j({ answer: 'hello' }), 404],
  ['POST', API + '/canvas-edit', j({ pendingReorder: [], pendingAdds: [] }), 404],
  ['POST', API + '/assumption/abcdef01/confirm', j({ action: 'flag' }), 404],
  ['POST', API + '/materiality-action', j({ action: 'flag' }), 404],
  ['POST', API + '/answers', j({ answer: 'x' }), 404],
  ['POST', API + '/commit', f({}), 403],
  ['GET', API + '/resume', null, 404]
];
// Route patterns with a dynamic segment that carry no journey or session ID, or only redirect.
// /journey/X/resume takes a feature slug and is guarded by its handler (checked in T6). /journeys/... are customer-journey
// maps, whose handlers all select by the caller's tenant_id.
const NOT_GUARDED = ['/skills/X/sessions/X/next', '/api/skills/X/sessions/X/answer', '/journey/X/resume'];

function snapshot(journeyId, sessionId) {
  const files = [];
  (function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p); else files.push(p + ':' + fs.readFileSync(p, 'utf8'));
    }
  })(path.join(appRoot, 'artefacts'));
  const s = skills._getHtmlSession(sessionId) || {};
  return JSON.stringify([journeys.getJourney(journeyId), files.sort(), s.turns, s.assumptionCards, s.artefactContent]);
}

async function newFeature(who, name) {
  const res = await call(who, 'POST', '/api/journey', f({ featureName: name, startSkill: 'discovery' }));
  const sessionId = res.location.split('/sessions/')[1].split('/')[0];
  return { sessionId, journeyId: skills._getHtmlSession(sessionId).journeyId };
}

async function refused(label, who, route, ids, want) {
  const [method, template, body] = route;
  const url = template.replace(':j', ids.journeyId).replace(':s', ids.sessionId);
  const before = snapshot(ids.journeyId, ids.sessionId);
  const calls = modelCalls;
  const balance = await credits.getBalance(who.tenantId);
  const res = await call(who, method, url, body);
  const name = label + ' ' + method + ' ' + template;
  check(name + ' status', res.status === want, 'got ' + res.status);
  check(name + ' leaks nothing', res.text.indexOf('PRIVATE-TEXT') === -1);
  check(name + ' changes nothing', snapshot(ids.journeyId, ids.sessionId) === before);
  check(name + ' no model call', modelCalls === calls);
  check(name + ' no credit taken', (await credits.getBalance(who.tenantId)) === balance);
}
// The owner's identical request must get past the guard: any answer but its refusal.
async function reaches(label, who, route, ids) {
  const [method, template, body] = route;
  const url = template.replace(':j', ids.journeyId).replace(':s', ids.sessionId);
  logLines.length = 0;
  const res = await call(who, method, url, body);
  const blocked = logLines.some((l) => l.indexOf('access_refused') !== -1);
  check(label + ' ' + method + ' ' + template + ' reaches the handler', !blocked && (res.status !== 403 || /\/state$/.test(template)), 'got ' + res.status);
}

(async () => {
  const app = server.createApp();
  await new Promise((r) => app.listen(0, r));
  base = 'http://localhost:' + app.address().port;
  const alice = person('alice', 'tenant-alice');
  const mate = person('mate', 'tenant-alice');
  const bob = person('bob', 'tenant-bob');
  const twin = person('alice', 'tenant-twin'); // same login, another tenant
  const noTenant = person('alice', null);
  const operator = person('op', 'tenant-operator');

  const a = await newFeature(alice, 'Alice pricing');
  await call(alice, 'POST', '/api/skills/discovery/sessions/' + a.sessionId + '/turn-stream', j({ answer: 'go' }));
  skills._getHtmlSession(a.sessionId).assumptionCards = { abcdef01: { state: 'open' } };

  // T1, T2, T4: other tenant, same login elsewhere, and no tenant.
  for (const [label, who] of [['other tenant', bob], ['same login', twin], ['no tenant', noTenant]]) {
    for (const route of JOURNEY_ROUTES) await refused(label, who, route, a, 404);
    for (const route of READ_ROUTES.concat(WRITE_ROUTES)) await refused(label, who, route, a, route[3]);
  }
  check('encoded session id is refused', (await call(bob, 'GET', '/skills/discovery/sessions/%' + a.sessionId.charCodeAt(0).toString(16) + a.sessionId.slice(1) + '/complete')).status === 404);

  // T3: the owner reaches every route; a team member reads sessions but cannot change them.
  for (const route of READ_ROUTES) { await reaches('owner', alice, route, a); await reaches('member', mate, route, a); }
  for (const route of WRITE_ROUTES) await refused('member', mate, route, a, route[3]);
  for (const route of WRITE_ROUTES) await reaches('owner', alice, route, a);
  for (const route of JOURNEY_ROUTES) {
    const fresh = await newFeature(alice, 'Route ' + (++seq));
    await reaches('owner', alice, route, fresh);
  }

  // T5: a launcher session has no journey; it records its owner and tenant, and keeps them through Redis.
  const redis = new Map();
  skills.setSkillSessionRedisAdapter({ read: async (id) => redis.get(id) || null, write: async (id, d) => { redis.set(id, JSON.parse(JSON.stringify(d))); } });
  const launched = await call(alice, 'POST', '/api/skills/discovery/sessions', f({}));
  const sid = (launched.location.split('/sessions/')[1] || '').split('/')[0];
  const launcher = skills._getHtmlSession(sid);
  check('launcher session records owner and tenant', !!launcher && launcher.ownerId === 'alice' && launcher.tenantId === 'tenant-alice');
  const ids = { sessionId: sid, journeyId: 'none' };
  for (const route of READ_ROUTES.concat(WRITE_ROUTES)) await refused('launcher other tenant', bob, route, ids, route[3]);
  await reaches('launcher owner', alice, WRITE_ROUTES[0], ids);
  redis.set(sid, JSON.parse(JSON.stringify(Object.assign({}, launcher, { systemPrompt: undefined }))));
  skills._evictHtmlSession(sid);
  const restored = await call(bob, 'GET', WRITE_ROUTES[0][1].replace(':s', sid));
  check('restored session refuses another tenant', restored.status === 404 && restored.text.indexOf('PRIVATE-TEXT') === -1, 'got ' + restored.status);
  await reaches('restored owner', alice, WRITE_ROUTES[0], ids);
  skills.setSkillSessionRedisAdapter(null);

  // T6: records with no owner or no tenant.
  const subject = (ownerId, tenantId) => ({ ownerId, tenantId });
  const who = (login, tenantId) => ({ accessToken: 't', login, tenantId });
  const allows = (s, w) => { try { requireJourneyAccess(s, w, POLICY.TENANT); return true; } catch (_) { return false; } };
  check('ownerless and tenantless refused to a tenant', !allows(subject(null, null), who('bob', 'tenant-bob')));
  check('ownerless and tenantless open to the operator', allows(subject(null, null), who('op', 'tenant-operator')));
  check('ownerless tenant record refused to another tenant', !allows(subject(null, 'tenant-alice'), who('bob', 'tenant-bob')));
  check('ownerless tenant record open to its tenant', allows(subject(null, 'tenant-alice'), who('mate', 'tenant-alice')));
  check('tenantless record open to its owner', allows(subject('alice', null), who('alice', 'tenant-alice')));
  check('tenantless record refused to another login', !allows(subject('alice', null), who('bob', 'tenant-bob')));
  const platformId = journeys.createJourney('2027-01-01-platform-thing', 'default', { skipDisk: true }).journeyId;
  check('ownerless journey cannot be deleted by a tenant', (await call(bob, 'DELETE', '/api/journey/' + platformId)).status === 404 && !!journeys.getJourney(platformId));
  fs.mkdirSync(path.join(appRoot, 'artefacts', '2027-01-01-platform-only'), { recursive: true });
  fs.unlinkSync(path.join(appRoot, '.github'));
  fs.mkdirSync(path.join(appRoot, '.github'));
  fs.writeFileSync(path.join(appRoot, '.github', 'pipeline-state.json'), JSON.stringify({ features: [{ slug: '2027-01-01-platform-only', name: 'p', stage: 'discovery' }] }));
  const count = journeys.listJourneys(appRoot).length;
  check('a tenant cannot resume a platform feature', (await call(bob, 'GET', '/journey/2027-01-01-platform-only/resume')).status === 404);
  check('and no journey is backfilled for them', journeys.listJourneys(appRoot).length === count);

  // T7: every server.js route pattern with a journey or session ID is in a table above.
  const source = fs.readFileSync(path.join(web, 'server.js'), 'utf8');
  const listed = JOURNEY_ROUTES.concat(READ_ROUTES, WRITE_ROUTES).map((r) => r[1].replace(/:[js]/g, 'X')).concat(NOT_GUARDED);
  const patterns = [...source.matchAll(/pathname\.match\(\/(\^.*?\$)\/\)/g)].map((m) => new RegExp(m[1]))
    .filter((re) => /journey|sessions\\\//.test(re.source) && !/^\^\\\/journeys\\\//.test(re.source));
  check('route patterns were found in server.js', patterns.length > 40, 'found ' + patterns.length);
  for (const re of patterns) {
    if (/sessions\$$/.test(re.source)) continue; // creates a session; takes no ID
    check('route ' + re.source + ' is covered by this test', listed.some((p) => re.test(p)));
  }

  // T8: a refusal is logged with the route and both tenants, without content.
  logLines.length = 0;
  await call(bob, 'GET', '/journey/' + a.journeyId + '/stage-review');
  const line = logLines.find((l) => l.indexOf('access_refused') !== -1) || '';
  check('refusal log names route and tenants', ['/stage-review', 'tenant-bob', 'tenant-alice'].every((s) => line.indexOf(s) !== -1), line);
  check('refusal log holds no content', line.indexOf('PRIVATE-TEXT') === -1);

  report('oiso-s1: ' + passed + ' passed, ' + failed + ' failed\n');
  process.exit(failed ? 1 : 0);
})().catch((e) => { report(String(e.stack || e) + '\n'); process.exit(1); });
