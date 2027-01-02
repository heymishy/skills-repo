'use strict';
// oiso-s2: another tenant cannot list or comment on a feature by knowing its name. Real router, stub model, a fake
// comments table, a throwaway folder as the app root.
const fs = require('fs'), os = require('os'), path = require('path');
const root = path.resolve(__dirname, '..');
const web = path.join(root, 'src', 'web-ui');
const appRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'oiso-s2-'));
fs.symlinkSync(path.join(root, 'skills'), path.join(appRoot, 'skills'), 'junction');
fs.mkdirSync(path.join(appRoot, '.github'));
const PLATFORM_SLUG = '2026-01-01-platform-feature';
fs.writeFileSync(path.join(appRoot, '.github', 'pipeline-state.json'), JSON.stringify({ features: [{ slug: PLATFORM_SLUG, name: 'Platform feature', stage: 'definition-of-done' }] }));
function put(rel, text) { fs.mkdirSync(path.dirname(path.join(appRoot, rel)), { recursive: true }); fs.writeFileSync(path.join(appRoot, rel), text); }
put('artefacts/' + PLATFORM_SLUG + '/discovery.md', '# Discovery\n\n## Problem statement\n\nPLATFORM-TEXT\n');
put('artefacts/' + PLATFORM_SLUG + '/benefit-metric.md', '# Benefit metric\n');
put('artefacts/' + PLATFORM_SLUG + '/playback/walkthrough.md', '# Walkthrough\n');
put('artefacts/' + PLATFORM_SLUG + '/playback/s1/screenshots/AC1.png', 'PLATFORM-PNG');
// A stand-in for GitHub that has no files, so artefact pages fall back to the database.
const GITHUB_PORT = 20000 + (process.pid % 20000);
require('http').createServer((req, res) => { res.writeHead(404); res.end('{"message":"Not Found"}'); }).listen(GITHUB_PORT).unref();
Object.assign(process.env, require(path.join(root, 'playwright.config.js')).webServer.env, { CLAUDE_REPO_PATH: appRoot, COPILOT_REPO_PATH: appRoot, PLATFORM_TENANT_ID: 'tenant-operator', GITHUB_API_BASE_URL: 'http://127.0.0.1:' + GITHUB_PORT, GITHUB_REPO: 'o/r' });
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
const journeys = require(path.join(web, 'modules', 'journey-store'));
const { seedTestSession } = require(path.join(web, 'middleware', 'session'));

let seq = 0, base = '';
function person(login, tenantId) {
  const cookie = (++seq).toString(16).padStart(64, 'b');
  seedTestSession(cookie, { accessToken: 'tok', userId: seq, login, tenantId, authProvider: 'github', csrfToken: 'csrf-' + seq });
  return { login, tenantId, cookie, csrf: 'csrf-' + seq };
}
async function call(who, url, json, accept) {
  const headers = { cookie: 'session_id=' + who.cookie, 'x-csrf-token': who.csrf, accept: accept || 'application/json' };
  if (json) headers['content-type'] = 'application/json';
  const res = await fetch(base + url, { method: json ? 'POST' : 'GET', headers, body: json ? JSON.stringify(Object.assign({ _csrf: who.csrf }, json)) : undefined, redirect: 'manual' });
  return { status: res.status, text: await res.text() };
}
function feature(slug, who, doc) {
  const journey = journeys.createJourney(slug, 'default');
  if (who) journeys.setJourneyFields(journey.journeyId, { ownerId: who.login, tenantId: who.tenantId });
  if (doc) put('artefacts/' + slug + '/discovery.md', '# Discovery\n\n' + doc + '\n');
  return journey;
}

(async () => {
  const app = server.createApp();
  await new Promise((r) => app.listen(0, r));
  base = 'http://localhost:' + app.address().port;
  const alice = person('alice', 'tenant-alice'), carol = person('carol', 'tenant-alice'), bob = person('bob', 'tenant-bob');
  const operator = person('op', 'tenant-operator');

  const slug = '2027-01-02-pricing-page';
  feature(slug, alice, 'PRIVATE-TEXT-OF-ALICE');
  const resource = slug + '/discovery';
  const q = '/api/artefact-comments?resourceType=artefact&resourceId=' + encodeURIComponent(resource);

  // AC1, AC2, AC6: comments belong to the writer's tenant.
  check('alice posts', (await call(alice, '/api/artefact-comments', { resourceId: resource, body: 'ALICE-COMMENT' })).status === 200);
  check('alice reads own comment', (await call(alice, q)).text.includes('ALICE-COMMENT'));
  check('same tenant member reads it', (await call(carol, q)).text.includes('ALICE-COMMENT'));
  check('other tenant does not read it', !(await call(bob, q)).text.includes('ALICE-COMMENT'));
  await call(bob, '/api/artefact-comments', { resourceId: resource, body: 'BOB-COMMENT' });
  check('alice does not see bob comment', !(await call(alice, q)).text.includes('BOB-COMMENT'));
  // A row from before this change has no tenant: the platform tenant alone reads it.
  const comments = require(path.join(web, 'modules', 'artefact-comments'));
  const seen = [];
  const recording = { query: async (sql, params) => { seen.push({ sql, params }); return { rows: [] }; } };
  await comments.listCommentsForResource(recording, 'artefact', resource, 'tenant-alice');
  await comments.listCommentsForResource(recording, 'artefact', resource, 'tenant-operator');
  await comments.listCommentsForResource(recording, 'artefact', resource, undefined);
  check('tenant query excludes rows with no tenant', seen[0].params[2] === 'tenant-alice' && seen[0].params[3] === false);
  check('platform query includes rows with no tenant', seen[1].params[3] === true);
  check('no tenant reads nothing', seen.length === 2, seen.length);

  // AC3, AC6: feature and artefact pages.
  const missing = await call(bob, '/features/2027-01-02-no-such-feature');
  for (const [accept, label] of [['application/json', 'json'], ['text/html', 'html']]) {
    const own = await call(alice, '/features/' + slug, null, accept);
    check('owner feature ' + label, own.status === 200 && own.text.includes('discovery'), own.status);
    check('member feature ' + label, (await call(carol, '/features/' + slug, null, accept)).status === 200);
    const other = await call(bob, '/features/' + slug, null, accept);
    check('other tenant feature ' + label, other.status === 404 && !other.text.includes('discovery.md'), other.status);
    check('same answer as a missing name ' + label, other.status === missing.status);
  }
  check('trailing slash is no way round', (await call(operator, '/features/' + slug + '/')).status === 404);
  check('other tenant artefact', (await call(bob, '/artefact/' + slug + '/discovery')).status === 404);
  const journeyRows = async () => [{ skill_name: 'discovery', artefact_path: 'artefacts/' + slug + '/discovery.md', content: '# D\n\nPRIVATE-PG-OF-ALICE\n' }];
  const realRows = journeys.getArtefactsForJourney;
  journeys.getArtefactsForJourney = async (id) => (journeys.getJourney(id).tenantId === 'tenant-alice' ? journeyRows()
    : [{ skill_name: 'discovery', artefact_path: 'artefacts/' + slug + '/bob-only.md', content: '# D\n\nPRIVATE-PG-OF-BOB\n' }]);
  const aliceDoc = await call(alice, '/artefact/' + slug + '/discovery', null, 'text/html');
  check('owner artefact from the database', aliceDoc.status === 200 && aliceDoc.text.includes('PRIVATE-PG-OF-ALICE'), aliceDoc.status);

  // AC4: two tenants, one name: each gets its own records, whichever was created last.
  feature(slug, bob);
  for (const [who, own, other] of [[alice, 'PRIVATE-PG-OF-ALICE', 'PRIVATE-PG-OF-BOB'], [bob, 'PRIVATE-PG-OF-BOB', 'PRIVATE-PG-OF-ALICE']]) {
    const doc = await call(who, '/artefact/' + slug + '/discovery', null, 'text/html');
    check(who.login + ' gets own database document', doc.text.includes(own) && !doc.text.includes(other), doc.status);
    const list = await call(who, '/features/' + slug);
    check(who.login + ' lists own records', list.status === 200 && list.text.includes('bob-only.md') === (who === bob));
  }
  journeys.getArtefactsForJourney = realRows;

  // AC5: no journey, or a journey with no tenant: platform only.
  feature('2026-01-02-tenantless', null, 'TENANTLESS');
  for (const s of [PLATFORM_SLUG, '2026-01-02-tenantless']) {
    check('tenant refused ' + s, (await call(bob, '/features/' + s)).status === 404);
    check('tenant refused artefact ' + s, (await call(bob, '/artefact/' + s + '/discovery')).status === 404);
    check('platform opens ' + s, (await call(operator, '/features/' + s)).status === 200);
  }
  const media = '/playback-media/' + encodeURIComponent('artefacts/' + PLATFORM_SLUG + '/playback/s1/screenshots/AC1.png');
  check('platform playback list', (await call(operator, '/playback')).text.includes('Platform feature'));
  check('tenant playback list is empty', !(await call(bob, '/playback')).text.includes('Platform feature'));
  check('platform playback page', (await call(operator, '/playback/' + PLATFORM_SLUG)).status === 200);
  check('tenant playback page', (await call(bob, '/playback/' + PLATFORM_SLUG)).status === 404);
  check('platform media', (await call(operator, media)).text === 'PLATFORM-PNG');
  const refusedMedia = await call(bob, media);
  check('tenant media', refusedMedia.status === 404 && !refusedMedia.text.includes('PLATFORM-PNG'), refusedMedia.status);

  // AC7: every server.js route that takes a feature or artefact name is classified.
  const source = fs.readFileSync(path.join(web, 'server.js'), 'utf8');
  const prefixes = [...source.matchAll(/pathname\.startsWith\('([^']+\/)'\)/g)].map((m) => m[1]);
  const GATED = ['/features/', '/playback/', '/playback-media/'];
  // /gates/work/ takes a journey ID (oiso-s1); /api/artefacts/ writes with the caller's own GitHub credential.
  const NO_NAME = ['/gates/work/', '/api/artefacts/', '/auth/', '/public/', '/test/', '/api/'];
  for (const p of prefixes) check('prefix route ' + p + ' is classified', GATED.includes(p) || NO_NAME.includes(p), p);
  const names = [...source.matchAll(/pathname\.match\(\/(\^.*?\$)\/\)/g)].map((m) => m[1].replace(/\\\//g, '/'))
    .filter((re) => /artefact|feature|playback|export/.test(re) && !/journey|sessions\//.test(re));
  const CLASSIFIED = [
    '^/artefact/[^/]+/[^/]+$',                    // gated
    '^/api/export/[^/]+$',                        // the caller's own bearer credential, never the session
    '^/products/'                                 // product routes check the product's tenant
  ];
  check('name patterns were found', names.length > 3, names.length);
  for (const re of names) check('route ' + re + ' is classified', CLASSIFIED.some((c) => re === c || (c === '^/products/' && re.startsWith(c))), re);

  // AC8: refusals are logged with route and tenants, without content.
  logLines.length = 0;
  await call(bob, '/features/' + PLATFORM_SLUG);
  const line = logLines.find((l) => l.includes('access_refused')) || '';
  check('refusal log', line.includes('/features/') && line.includes('tenant-bob') && !line.includes('PLATFORM-TEXT'), line);

  report('oiso-s2: ' + passed + ' passed, ' + failed + ' failed\n');
  process.exit(failed ? 1 : 0);
})().catch((e) => { report(String(e.stack || e) + '\n'); process.exit(1); });
