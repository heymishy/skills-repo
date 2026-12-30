'use strict';
// check-sarm-s2a-reader-merge.js -- sarm-s2a: web pages, adapters and approval lookups under src/
// find an archived feature or story by slug or id, while lists of active work keep hiding archived
// features. Builds throwaway roots in the operating system temporary folder and reads no real state
// file. The web server wiring is loaded in a child process. Source reads are CRLF tolerant and
// nothing freezes a copy of a file another story edits.
//
// Artefacts: artefacts/2026-12-23-state-archive-reader-merge/ (story sarm-s2a, test plan, contract).

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const cp = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const STARTED = Date.now();
const LOOKUP_PATH = path.join(ROOT, 'src', 'enforcement', 'state-archive-lookup.js');
const LOADER_PATH = path.join(ROOT, 'scripts', 'lib', 'pipeline-state-loader.js');
const GUARD_PATH = path.join(ROOT, 'tests', 'check-sarm-s1-reader-merge.js');

let passed = 0;
let failed = 0;
function test(name, fn) {
  const done = (err) => {
    if (err) { failed++; console.error('  [FAIL] ' + name + ' -- ' + (err && err.message ? err.message : err)); }
    else { passed++; console.log('  [PASS] ' + name); }
  };
  try {
    const r = fn();
    if (r && typeof r.then === 'function') return r.then(() => done(), done);
    done();
  } catch (e) { done(e); }
  return Promise.resolve();
}
function assertTrue(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function eq(a, b, msg) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((msg || 'not equal') + ': ' + JSON.stringify(a) + ' vs ' + JSON.stringify(b));
}
function read(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n'); }
function sha(file) { return fs.existsSync(file) ? crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') : 'absent'; }

// ── fixtures ────────────────────────────────────────────────────────────────
const tmpRoots = [];
function writeRoot(dir, active, archive) {
  fs.mkdirSync(path.join(dir, '.github'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.github', 'pipeline-state.json'), JSON.stringify(active, null, 2));
  if (archive !== undefined) {
    const raw = typeof archive === 'string' ? archive : JSON.stringify(archive, null, 2);
    fs.writeFileSync(path.join(dir, '.github', 'pipeline-state-archive.json'), raw);
  }
}
function makeRoot(active, archive) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sarm-s2a-'));
  tmpRoots.push(dir);
  writeRoot(dir, active, archive);
  return dir;
}
function addArtefacts(dir, slug) {
  const base = path.join(dir, 'artefacts', slug);
  fs.mkdirSync(path.join(base, 'stories'), { recursive: true });
  fs.writeFileSync(path.join(base, 'discovery.md'), '# Discovery\n\n## Problem statement\n\nA problem.\n');
  fs.writeFileSync(path.join(base, 'benefit-metric.md'), '# Benefit metric\n');
  fs.writeFileSync(path.join(base, 'stories', 'fx-1.md'), '# story\n');
}
const FA = { slug: 'FA', name: 'Feature A', stage: 'inner-loop', stories: [{ id: 'FA-1', slug: 'FA-1', name: 'A one' }] };
const FX = {
  slug: 'FX', name: 'Feature X', stage: 'definition-of-done',
  stories: [{ id: 'FX-1', slug: 'FX-1', name: 'X one', dodStatus: 'complete' }],
  epics: [{ slug: 'ex', name: 'Epic X', stories: [{ id: 'FX-2', slug: 'FX-2', name: 'X two' }] }]
};
const FP_ACTIVE = { slug: 'FP', name: 'Feature P', stories: [{ id: 'FP-1', slug: 'FP-1', name: 'P one' }] };
const FP_ARCH = { slug: 'FP', name: 'Feature P', completedStories: [{ id: 'FP-2', slug: 'FP-2', name: 'P two', dodStatus: 'complete' }] };
const FQ_ACTIVE = { slug: 'FQ', name: 'Feature Q', stories: [{ id: 'FQ-1', slug: 'FQ-1', name: 'Q one' }] };
const FQ_ARCH = { slug: 'FQ', name: 'Feature Q', stories: [{ id: 'FQ-2', slug: 'FQ-2', name: 'Q two', dodStatus: 'complete' }] };
const clone = (o) => JSON.parse(JSON.stringify(o));
function activeData() { return { version: '1', features: [clone(FA), clone(FP_ACTIVE), clone(FQ_ACTIVE)] }; }
function archiveData() { return { version: '1', features: [clone(FX), clone(FP_ARCH), clone(FQ_ARCH)] }; }
function fixtureRoot() { return makeRoot(activeData(), archiveData()); }
// the same data with feature X in the active file instead (the "as it would a feature in the active file" side)
function equivalentActiveRoot() {
  const a = activeData();
  a.features.push(clone(FX));
  return makeRoot(a, { version: '1', features: [] });
}

function loadFresh(p) { delete require.cache[require.resolve(p)]; return require(p); }

(async () => {
  // ═════════════════════════════════════════════════════════════════════════
  console.log('\n[sarm-s2a] findFeature (AC1)');
  let lookup = null;
  try { lookup = require(LOOKUP_PATH); } catch (e) { console.error('  lookup not loadable: ' + e.message); }
  const lk = (name, ...a) => {
    if (!lookup || typeof lookup.findFeature !== 'function') throw new Error('findFeature is not exported');
    return lookup[name](...a);
  };
  const loader = require(LOADER_PATH);

  await test('T1: an active feature is found with archived false while the archive file is malformed', () => {
    const root = makeRoot(activeData(), '{ not json');
    const r = lk('findFeature', root, 'FA');
    assertTrue(r && r.archived === false && r.feature.slug === 'FA', 'FA not found as active');
  });

  await test('T2: an active hit reads the archive file zero times', () => {
    const root = fixtureRoot();
    const archPath = path.resolve(root, '.github', 'pipeline-state-archive.json');
    const orig = fs.readFileSync;
    let archReads = 0;
    fs.readFileSync = function (p) { if (typeof p === 'string' && path.resolve(p) === archPath) archReads++; return orig.apply(this, arguments); };
    try {
      lk('findFeature', root, 'FA');
      lk('findFeature', root, 'FP');
      eq(archReads, 0, 'archive reads on active hits');
      lk('findFeature', root, 'FX');
    } finally { fs.readFileSync = orig; }
    assertTrue(archReads === 1, 'a miss reads the archive once, got ' + archReads);
  });

  await test('T3: archived-only, partial (both formats) and unknown slugs', () => {
    const root = fixtureRoot();
    const x = lk('findFeature', root, 'FX');
    assertTrue(x && x.archived === true && x.feature.slug === 'FX' && x.feature.epics[0].stories[0].id === 'FX-2', 'FX archived');
    const p = lk('findFeature', root, 'FP');
    const q = lk('findFeature', root, 'FQ');
    assertTrue(p && p.feature.slug === 'FP' && q && q.feature.slug === 'FQ', 'partial features resolve');
    eq(lk('findFeature', root, 'nope'), null);
    eq(lk('findFeature', root, '../etc'), null);
  });

  const archiveVariants = [
    ['absent', undefined],
    ['empty', ''],
    ['invalid json', '{ nope'],
    ['no features', '{"version":"1"}'],
    ['features not a list', '{"features":"x"}'],
    ['null entry', '{"features":[null]}'],
    ['entry with a bad stories value', '{"features":[{"slug":"FA","stories":5}]}']
  ];

  await test('T4: a bad archive is a miss, never an error, and no file changes', () => {
    for (const [label, raw] of archiveVariants) {
      const root = makeRoot(activeData(), raw);
      const a = path.join(root, '.github', 'pipeline-state.json');
      const b = path.join(root, '.github', 'pipeline-state-archive.json');
      const before = [sha(a), sha(b)];
      eq(lk('findFeature', root, 'FX'), null, 'miss for ' + label);
      const hit = lk('findFeature', root, 'FA');
      assertTrue(hit && hit.archived === false, 'active still found for ' + label);
      eq([sha(a), sha(b)], before, 'files unchanged for ' + label);
    }
  });

  await test('T5: parity with findFeature in the scripts loader for every input above', () => {
    const roots = [['fixture', fixtureRoot()]].concat(archiveVariants.map(([l, raw]) => [l, makeRoot(activeData(), raw)]));
    roots.push(['malformed with active', makeRoot(activeData(), '{ not json')]);
    const keys = ['FA', 'FP', 'FQ', 'FX', 'FP-2', 'nope', '', '__proto__', 'constructor'];
    for (const [label, root] of roots) {
      for (const k of keys) {
        const mine = lk('findFeature', root, k);
        const theirs = loader.findFeature(root, k);
        eq(mine, theirs, 'parity for ' + label + ' key ' + JSON.stringify(k));
      }
    }
  });

  // ═════════════════════════════════════════════════════════════════════════
  console.log('\n[sarm-s2a] readers resolve an archived feature (AC2)');

  await test('T6: artefact-trace resolves FX by slug like the active-file equivalent; an unknown slug is as before', () => {
    const { buildArtefactTrace } = loadFresh(path.join(ROOT, 'src', 'web-ui', 'adapters', 'artefact-trace.js'));
    const arch = fixtureRoot(); addArtefacts(arch, 'FX');
    const act = equivalentActiveRoot(); addArtefacts(act, 'FX');
    const a = buildArtefactTrace(arch, 'FX');
    const b = buildArtefactTrace(act, 'FX');
    const norm = (t) => JSON.stringify(Object.assign({}, t, { resolvedDir: 'x' }));
    assertTrue(a.status === 'found' && a.stories.length === 2, 'archived trace has both stories: ' + JSON.stringify(a.stories));
    eq(norm(a), norm(b), 'same output for the same data');
    const none = buildArtefactTrace(arch, 'ZZ');
    assertTrue(none.status === 'not-found', 'unknown slug as before');
  });

  await test('T7: feature-story-structure resolves FX like the active-file equivalent', () => {
    const { getFeatureStoryStructure } = loadFresh(path.join(ROOT, 'src', 'web-ui', 'adapters', 'feature-story-structure.js'));
    const a = getFeatureStoryStructure(fixtureRoot(), 'FX');
    const b = getFeatureStoryStructure(equivalentActiveRoot(), 'FX');
    assertTrue(a !== null, 'archived feature resolves');
    eq(a, b, 'same structure');
    eq(getFeatureStoryStructure(fixtureRoot(), 'ZZ'), null, 'unknown slug as before');
  });

  function mockRes() {
    return { statusCode: null, headers: {}, body: '', writeHead(c, h) { this.statusCode = c; this.headers = h || {}; }, end(b) { this.body = b || ''; } };
  }
  const mockPool = { query: async () => ({ rows: [] }) };

  await test('T8: playback resolves FX (page found, discovery and benefit-metric read); the list stays active-only', async () => {
    const repoRootAdapter = require(path.join(ROOT, 'src', 'web-ui', 'adapters', 'repo-root.js'));
    const playback = loadFresh(path.join(ROOT, 'src', 'web-ui', 'routes', 'playback.js'));
    const root = fixtureRoot(); addArtefacts(root, 'FX'); addArtefacts(root, 'FA');
    fs.mkdirSync(path.join(root, 'artefacts', 'FX', 'playback'), { recursive: true });
    fs.writeFileSync(path.join(root, 'artefacts', 'FX', 'playback', 'walkthrough.md'), 'x');
    fs.mkdirSync(path.join(root, 'artefacts', 'FA', 'playback'), { recursive: true });
    fs.writeFileSync(path.join(root, 'artefacts', 'FA', 'playback', 'walkthrough.md'), 'x');
    repoRootAdapter.setRepoRoot(root);
    try {
      const res = mockRes();
      await playback.handleGetPlaybackReview({ session: { tenantId: 't', login: 'u' } }, res, 'FX', mockPool);
      assertTrue(res.statusCode === 200, 'archived feature page status ' + res.statusCode + ' ' + String(res.body).slice(0, 80));
      const resMissing = mockRes();
      await playback.handleGetPlaybackReview({ session: { tenantId: 't', login: 'u' } }, resMissing, 'ZZ', mockPool);
      assertTrue(resMissing.statusCode === 404, 'unknown slug is still 404');
      const listRes = mockRes();
      await playback.handleGetPlaybackList({ session: { tenantId: 't', login: 'u' } }, listRes, mockPool);
      assertTrue(listRes.statusCode === 200 && String(listRes.body).indexOf('FA') !== -1, 'list shows the active feature');
      assertTrue(String(listRes.body).indexOf('/FX') === -1 && String(listRes.body).indexOf('>FX<') === -1, 'list hides the archived feature');
    } finally { repoRootAdapter.setRepoRoot(null); }
  });

  await test('T9: the journey slug allowlist and backfill accept FX; unknown and path-like slugs are rejected; the non-terminal list hides FX', async () => {
    const journey = loadFresh(path.join(ROOT, 'src', 'web-ui', 'routes', 'journey.js'));
    const root = fixtureRoot();
    journey.setRepoRoot(root);
    try {
      const post = async (slug) => {
        const req = { session: { accessToken: 't', csrfToken: 'c' }, body: { selection: 'existing', featureSlug: slug, _csrf: 'c' } };
        const res = mockRes();
        await journey.handlePostWizardSelection(req, res);
        return { req, res };
      };
      const ok = await post('FX');
      assertTrue(ok.res.statusCode === 302 && ok.req.session.activeFeatureSlug === 'FX', 'archived slug accepted, status ' + ok.res.statusCode);
      const act = await post('FA');
      assertTrue(act.res.statusCode === 302 && act.req.session.activeFeatureSlug === 'FA', 'active slug still accepted');
      for (const bad of ['ZZ', '../FX', 'FX/../..', '..\\FX']) {
        const r = await post(bad);
        assertTrue(r.res.statusCode === 400 && !r.req.session.activeFeatureSlug, 'rejected ' + bad + ' (' + r.res.statusCode + ')');
      }
      const created = [];
      journey.setJourneyStoreModule({
        getJourneyByFeatureSlug: () => null,
        createJourney: (slug) => { created.push(slug); return { journeyId: 'j1' }; },
        completeStage: () => {}, setJourneyFields: () => {}, getJourney: (id) => ({ journeyId: id })
      });
      const bf = journey.backfillJourneyFromPipelineState('FX', root);
      assertTrue(bf && created[0] === 'FX', 'backfill finds the archived feature');
      assertTrue(journey.backfillJourneyFromPipelineState('ZZ', root) === null, 'unknown slug is not backfilled');
      const list = journey._readPipelineFeatures(root).map((f) => f.slug);
      assertTrue(list.indexOf('FA') !== -1 && list.indexOf('FX') === -1, 'the non-terminal list stays active-only: ' + list.join(','));
    } finally { journey.setRepoRoot(null); }
  });

  await test('T10: the products roadmap cross-reference treats an archived feature as registered', async () => {
    const repoRootAdapter = require(path.join(ROOT, 'src', 'web-ui', 'adapters', 'repo-root.js'));
    const products = loadFresh(path.join(ROOT, 'src', 'web-ui', 'routes', 'products.js'));
    const run = async (root) => {
      repoRootAdapter.setRepoRoot(root);
      const pool = { query: async (sql) => (/FROM products/i.test(sql) ? { rows: [{ name: 'P', tenant_id: 't' }] } : { rows: [{ feature_slug: 'FX' }] }) };
      let out = null;
      const res = { json(o) { out = o; } };
      await products.handleGetProductRoadmap({ params: { id: 'p1' }, session: { tenantId: 't', login: 'u' } }, res, null, pool);
      return out;
    };
    try {
      const withArchive = fixtureRoot(); addArtefacts(withArchive, 'FX');
      const without = makeRoot(activeData(), { version: '1', features: [] }); addArtefacts(without, 'FX');
      const none = await run(without);
      assertTrue(none && none.roadmap.some((e) => e.slug === 'FX'), 'control: an unregistered folder is listed');
      const reg = await run(withArchive);
      assertTrue(reg && !reg.roadmap.some((e) => e.slug === 'FX'), 'an archived feature counts as registered');
    } finally { repoRootAdapter.setRepoRoot(null); }
  });

  await test('T11: the teams-adapter story lookup finds FX-1 and FX-2 by id, and an unknown id is not found', () => {
    const teams = loadFresh(path.join(ROOT, 'src', 'approval-channel', 'adapters', 'teams-adapter.js'));
    assertTrue(typeof teams._lookupStory === 'function', '_lookupStory is not exported');
    const root = fixtureRoot();
    const a = teams._lookupStory(root, 'FX-1');
    const b = teams._lookupStory(root, 'FX-2');
    assertTrue(a && a.story.id === 'FX-1' && a.archived === true, 'FX-1');
    assertTrue(b && b.story.id === 'FX-2' && b.archived === true, 'FX-2');
    const c = teams._lookupStory(root, 'FA-1');
    assertTrue(c && c.archived === false, 'active story');
    eq(teams._lookupStory(root, 'nope'), null);
    // the default approval refuses an archived story with a clear message and writes nothing
    const state = path.join(root, '.github', 'pipeline-state.json');
    const arch = path.join(root, '.github', 'pipeline-state-archive.json');
    const before = [sha(state), sha(arch)];
    const old = process.env.PIPELINE_STATE_PATH;
    process.env.PIPELINE_STATE_PATH = state;
    let msg = '';
    try { teams._defaultProcessDorApproval({ storyId: 'FX-2', status: 'signed-off' }); } catch (e) { msg = e.message; } finally {
      if (old === undefined) delete process.env.PIPELINE_STATE_PATH; else process.env.PIPELINE_STATE_PATH = old;
    }
    assertTrue(/archived/i.test(msg), 'message names the archive: ' + msg);
    eq([sha(state), sha(arch)], before, 'nothing written');
  });

  await test('T12: the outer-loop story names include FX-1, FX-2 and FP-2', () => {
    const outer = loadFresh(path.join(ROOT, 'src', 'enforcement', 'cli-outer-loop.js'));
    assertTrue(typeof outer._storyNames === 'function', '_storyNames is not exported');
    const root = fixtureRoot();
    for (const id of ['FX-1', 'FX-2', 'FP-2', 'FA-1']) {
      assertTrue(outer._storyNames(id, root).indexOf(id) !== -1, id + ' named');
    }
    eq(outer._storyNames('nope', root), ['nope'], 'unknown id names only itself');
  });

  // ═════════════════════════════════════════════════════════════════════════
  console.log('\n[sarm-s2a] server.js local-first wiring (AC3), child process');
  const childScript = path.join(os.tmpdir(), 'sarm-s2a-wiring-child-' + process.pid + '.js');
  fs.writeFileSync(childScript, [
    "'use strict';",
    "const path = require('path');",
    "const ROOT = process.argv[2];",
    "const roots = JSON.parse(process.argv[3]);",
    "process.env.NODE_ENV = 'production';",
    "const fl = require(path.join(ROOT, 'src/web-ui/adapters/feature-list.js'));",
    "let captured = null;",
    "const realSet = fl.setFetchPipelineState;",
    "fl.setFetchPipelineState = function (fn) { captured = fn; return realSet(fn); };",
    "let fetchCalls = 0;",
    "global.fetch = async function () { fetchCalls++; return { ok: false, status: 404, json: async () => ({}) }; };",
    "require(path.join(ROOT, 'src/web-ui/server.js'));",
    "(async () => {",
    "  const out = {};",
    "  if (!captured) { console.log(JSON.stringify({ error: 'not wired' })); process.exit(0); }",
    "  process.env.COPILOT_REPO_PATH = roots.full;",
    "  const st = await captured('o', 'r', 't');",
    "  out.slugs = st.features.map(f => f.slug);",
    "  const find = (k) => (typeof st.findFeature === 'function' ? st.findFeature(k) : undefined);",
    "  out.hasFind = typeof st.findFeature === 'function';",
    "  const hit = (k) => { const r = find(k); return r ? { slug: r.feature.slug, archived: r.archived } : null; };",
    "  out.FA = hit('FA'); out.FX = hit('FX'); out.ZZ = hit('ZZ');",
    "  out.json = JSON.stringify(st).indexOf('findFeature') === -1;",
    "  out.enumerable = Object.keys(st).indexOf('findFeature') !== -1 || Object.prototype.propertyIsEnumerable.call(st, 'findFeature');",
    "  out.spread = typeof Object.assign({}, st).findFeature; out.clone = typeof structuredClone(st).findFeature;",
    "  out.cloneSlugs = structuredClone(st).features.map(f => f.slug);",
    "  fl.setValidateRepositoryAccess(async () => true);",
    "  fl.setConfiguredRepositories(() => ['o/r']);",
    "  out.listed = (await fl.listFeatures('tok')).map(f => f.slug);",
    "  require('fs').unlinkSync(require('path').join(roots.full, '.github', 'pipeline-state.json'));",
    "  try { out.afterDelete = st.findFeature('FX'); } catch (e) { out.afterDeleteThrew = String(e && e.message); }",
    "  const before = fetchCalls;",
    "  process.env.COPILOT_REPO_PATH = roots.absent;",
    "  const r1 = await captured('o', 'r', 't');",
    "  out.absentFetches = fetchCalls - before; out.absentResult = r1;",
    "  const b2 = fetchCalls;",
    "  process.env.COPILOT_REPO_PATH = roots.bad;",
    "  const r2 = await captured('o', 'r', 't');",
    "  out.badFetches = fetchCalls - b2; out.badResult = r2;",
    "  console.log('RESULT ' + JSON.stringify(out));",
    "  process.exit(0);",
    "})().catch(e => { console.log('RESULT ' + JSON.stringify({ error: String(e && e.stack || e) })); process.exit(0); });"
  ].join('\n'));
  let wiring = null;
  await test('T13: the real local-first function resolves an active and an archived feature by slug', () => {
    const full = fixtureRoot();
    const absent = fs.mkdtempSync(path.join(os.tmpdir(), 'sarm-s2a-absent-')); tmpRoots.push(absent);
    const bad = makeRoot(activeData()); fs.writeFileSync(path.join(bad, '.github', 'pipeline-state.json'), '{ not json');
    const r = cp.spawnSync(process.execPath, [childScript, ROOT, JSON.stringify({ full, absent, bad })], { encoding: 'utf8', timeout: 100000, env: Object.assign({}, process.env, { NODE_PATH: process.env.NODE_PATH || path.join(ROOT, 'node_modules') }) });
    const line = String(r.stdout || '').split('\n').filter((l) => l.indexOf('RESULT ') === 0).pop();
    assertTrue(line, 'child printed no result; stderr: ' + String(r.stderr).slice(0, 400) + ' stdout: ' + String(r.stdout).slice(0, 300));
    wiring = JSON.parse(line.slice(7));
    assertTrue(!wiring.error, 'child error: ' + wiring.error);
    assertTrue(wiring.hasFind, 'the returned state offers findFeature');
    eq(wiring.FA, { slug: 'FA', archived: false });
    eq(wiring.FX, { slug: 'FX', archived: true });
    eq(wiring.ZZ, null);
  });

  await test('T14: the feature list built from the returned data shows the active features and not the archived one', () => {
    assertTrue(wiring && !wiring.error, 'T13 produced no result');
    assertTrue(wiring.slugs.indexOf('FA') !== -1 && wiring.slugs.indexOf('FX') === -1, 'features: ' + wiring.slugs.join(','));
    assertTrue(wiring.listed.indexOf('FA') !== -1 && wiring.listed.indexOf('FX') === -1, 'listFeatures: ' + wiring.listed.join(','));
    assertTrue(wiring.json, 'the resolver is not part of the serialised state');
  });

  await test('T15: a missing or unparsable local file falls back to the remote fetch exactly as before', () => {
    assertTrue(wiring && !wiring.error, 'T13 produced no result');
    eq(wiring.absentFetches, 1, 'one remote fetch when the file is absent');
    eq(wiring.badFetches, 1, 'one remote fetch when the file is unparsable');
    eq(wiring.absentResult, null);
    eq(wiring.badResult, null);
  });
  try { fs.unlinkSync(childScript); } catch (_) { /* already gone */ }

  // ═════════════════════════════════════════════════════════════════════════
  console.log('\n[sarm-s2a] lists and report (AC4)');

  await test('T16: the status report adds one line with the archived count and is otherwise unchanged', () => {
    const script = path.join(ROOT, 'scripts', 'generate-status-report.js');
    const withArch = fixtureRoot();
    const noArch = makeRoot(activeData());
    const run = (root) => cp.spawnSync(process.execPath, [script, '--root', root], { encoding: 'utf8', timeout: 60000 });
    const a = run(withArch);
    const b = run(noArch);
    assertTrue(a.status === 0 && b.status === 0, 'both runs exit 0: ' + a.stderr + b.stderr);
    assertTrue(/^3 features archived$/m.test(a.stdout), 'archived line present: ' + a.stdout.slice(-200));
    assertTrue(!/features archived/.test(b.stdout), 'no line without an archive file');
    const strip = (s) => s.replace(/^Generated:.*$/m, '').replace(/^3 features archived$/m, '').replace(/\n{2,}/g, '\n').trim();
    eq(strip(a.stdout), strip(b.stdout), 'body unchanged');
  });

  await test('T17: dashboards and the journeys picker read the active file only', () => {
    const files = ['dashboards/artefact-content.js', 'dashboards/canvas.html', 'dashboards/pipeline-adapter.js', 'dashboards/pipeline-viz.html', 'dashboards/pipeline.html', 'dashboards/review.html', 'src/web-ui/routes/journeys.js'];
    for (const f of files) {
      const t = read(f);
      assertTrue(!/pipeline-state-archive|state-archive-lookup|mergeState/.test(t), f + ' must stay active-only');
    }
  });

  await test('T18: no src file this story edits requires anything under scripts/ (older src files outside this story are not scanned)', () => {
    const edited = ['src/enforcement/state-archive-lookup.js', 'src/web-ui/adapters/artefact-trace.js', 'src/web-ui/adapters/feature-story-structure.js', 'src/web-ui/routes/playback.js', 'src/web-ui/routes/journey.js', 'src/web-ui/routes/products.js', 'src/approval-channel/adapters/teams-adapter.js', 'src/enforcement/cli-outer-loop.js', 'src/web-ui/server.js'];
    const bad = edited.filter((f) => /require\(\s*[^)]*scripts[\\/'"][^)]*\)/.test(read(f).replace(/\/\/.*$/gm, '')));
    assertTrue(bad.length === 0, 'src files that require scripts/: ' + bad.join(', '));
  });

  // ═════════════════════════════════════════════════════════════════════════
  console.log('\n[sarm-s2a] guard register (AC5) and unchanged files (AC6)');
  const CONVERTED = ['src/web-ui/adapters/artefact-trace.js', 'src/web-ui/adapters/feature-story-structure.js', 'src/web-ui/routes/playback.js', 'src/web-ui/server.js', 'src/approval-channel/adapters/teams-adapter.js', 'src/enforcement/cli-outer-loop.js', 'src/web-ui/routes/journey.js', 'src/web-ui/routes/products.js'];
  const TOLERANT_LISTED = ['src/web-ui/routes/journeys.js', 'dashboards/artefact-content.js', 'dashboards/canvas.html', 'dashboards/pipeline-adapter.js', 'dashboards/pipeline-viz.html', 'dashboards/pipeline.html', 'dashboards/review.html'];
  function parseRegister(text) {
    const rows = [];
    text.replace(/^\s*\['([^']+)',\s*'([a-z-]+)',\s*'([^']*)'\]/gm, (_, f, c, r) => { rows.push([f, c, r]); return ''; });
    const block = (name) => {
      const m = new RegExp('const ' + name + ' = \\[([\\s\\S]*?)\\];').exec(text);
      return m ? (m[1].match(/'[^']+'/g) || []).map((s) => s.slice(1, -1)) : null;
    };
    return { rows, unscannedPending: block('UNSCANNED_PENDING'), unscannedTolerant: block('UNSCANNED_TOLERANT') };
  }

  await test('T19: the eight converted files are no longer known-pending and the guard passes', () => {
    const reg = parseRegister(read('tests/check-sarm-s1-reader-merge.js'));
    for (const f of CONVERTED) {
      assertTrue(!reg.rows.some((r) => r[0] === f), f + ' is still in the scanned register');
      assertTrue(reg.unscannedPending && reg.unscannedPending.indexOf(f) === -1, f + ' is still in the unscanned pending list');
    }
    const r = cp.spawnSync(process.execPath, [GUARD_PATH], { encoding: 'utf8', timeout: 100000, env: Object.assign({}, process.env, { SARM_S1_SKIP_CHILD_RUNS: '1' }) });
    assertTrue(r.status === 0, 'guard exit ' + r.status + ' ' + String(r.stderr).slice(0, 300) + String(r.stdout).split('\n').filter((l) => /FAIL/.test(l)).join('; '));
  });

  await test('T20: the hidden-list readers are tolerant with the owner decision as reason, and nothing else moved', () => {
    const reg = parseRegister(read('tests/check-sarm-s1-reader-merge.js'));
    const row = (f) => reg.rows.find((r) => r[0] === f);
    const j = row('src/web-ui/routes/journeys.js');
    assertTrue(j && j[1] === 'tolerant' && /owner|hidden|archiv/i.test(j[2]), 'journeys.js tolerant with a reason');
    const rep = row('scripts/generate-status-report.js');
    assertTrue(!rep || (rep[1] === 'tolerant' && /owner|hidden|archiv/i.test(rep[2])), 'status report is tolerant with a reason, or no longer flagged because it names the archive');
    assertTrue(reg.unscannedTolerant, 'an UNSCANNED_TOLERANT list exists');
    for (const f of TOLERANT_LISTED.slice(1)) assertTrue(reg.unscannedTolerant.indexOf(f) !== -1 && reg.unscannedPending.indexOf(f) === -1, f + ' is tolerant');
    // compared with master, only the allowed entries differ (skipped outside a git checkout with origin/master)
    const g = cp.spawnSync('git', ['show', 'origin/master:tests/check-sarm-s1-reader-merge.js'], { cwd: ROOT, encoding: 'utf8' });
    if (g.status !== 0) { console.log('    SKIPPED comparison with master: origin/master is not available here'); return; }
    const base = parseRegister(g.stdout.replace(/\r\n/g, '\n'));
    const allowed = new Set(CONVERTED.concat(TOLERANT_LISTED, ['scripts/generate-status-report.js']));
    const was = new Map(base.rows.map((r) => [r[0], r.join('|')]));
    for (const r of reg.rows) if (!allowed.has(r[0])) assertTrue(was.get(r[0]) === r.join('|'), 'entry changed: ' + r[0]);
    for (const r of base.rows) if (!allowed.has(r[0])) assertTrue(reg.rows.some((x) => x[0] === r[0]), 'entry removed: ' + r[0]);
  });

  await test('T21: the six named files are identical to master', () => {
    const g = cp.spawnSync('git', ['rev-parse', '--verify', 'origin/master'], { cwd: ROOT, encoding: 'utf8' });
    if (g.status !== 0) { console.log('    SKIPPED: origin/master is not available here'); return; }
    // This freeze is about sarm-s2a's own pull request. Once master has this test file, that story is merged
    // and the six files are free to change; comparing them then would fail every later state update.
    const merged = cp.spawnSync('git', ['cat-file', '-e', 'origin/master:tests/check-sarm-s2a-reader-merge.js'], { cwd: ROOT, encoding: 'utf8' });
    if (merged.status === 0) { console.log('    SKIPPED: sarm-s2a is already on master'); return; }
    for (const f of ['.github/pipeline-state.json', '.github/pipeline-state-archive.json', '.github/pipeline-state.schema.json', 'scripts/archive-completed-features.js', 'scripts/lib/pipeline-state-loader.js', 'src/web-ui/modules/repo-work.js']) {
      const m = cp.spawnSync('git', ['show', 'origin/master:' + f], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
      assertTrue(m.status === 0, f + ' not on master');
      assertTrue(m.stdout.replace(/\r\n/g, '\n') === read(f), f + ' differs from master');
    }
  });

  await test('T22: the runner picks the file up by name and it finishes quickly (60 second hang guard)', () => {
    const runner = fs.readFileSync(path.join(ROOT, 'scripts', 'run-all-tests.js'), 'utf8');
    assertTrue(/check-\*\.js/.test(runner), 'runner globs check-*.js');
    assertTrue(/^check-.*\.js$/.test(path.basename(__filename)), 'name matches the pattern');
    assertTrue(Date.now() - STARTED < 60000, 'took ' + (Date.now() - STARTED) + ' ms');
  });

  // ═════════════════════════════════════════════════════════════════════════
  console.log('\n[sarm-s2a] reviewer additions (R1 to R8), written to kill surviving mutants');

  await test('R1: a feature is found by id as well as by slug, in either file, and the archive flag follows', () => {
    const a = activeData(); a.features[0].id = 'fa-id';
    const arch = archiveData(); arch.features[0].id = 'fx-id';
    const root = makeRoot(a, arch);
    const byId = lk('findFeature', root, 'fx-id');
    assertTrue(byId && byId.archived === true && byId.feature.slug === 'FX', 'archived feature found by id');
    const act = lk('findFeature', root, 'fa-id');
    assertTrue(act && act.archived === false && act.feature.slug === 'FA', 'active feature found by id');
    eq(lk('findFeature', root, 'FX').archived, true);
  });

  await test('R2: the page and allowlist readers match a feature by slug only, never by its id', async () => {
    const arch = archiveData(); arch.features[0].id = 'fx-id';
    const root = makeRoot(activeData(), arch); addArtefacts(root, 'FX');
    const trace = loadFresh(path.join(ROOT, 'src', 'web-ui', 'adapters', 'artefact-trace.js'));
    addArtefacts(root, 'fx-id');
    const byId = trace.buildArtefactTrace(root, 'fx-id');
    assertTrue(byId.stories.length === 0 && byId.epics.length === 0, 'artefact-trace by id registers no stories: ' + JSON.stringify(byId.stories));
    assertTrue(trace.buildArtefactTrace(root, 'FX').stories.length === 2, 'control: by slug the archived stories are registered');
    const structure = loadFresh(path.join(ROOT, 'src', 'web-ui', 'adapters', 'feature-story-structure.js'));
    eq(structure.getFeatureStoryStructure(root, 'fx-id'), null, 'feature-story-structure by id');
    const repoRootAdapter = require(path.join(ROOT, 'src', 'web-ui', 'adapters', 'repo-root.js'));
    const playback = loadFresh(path.join(ROOT, 'src', 'web-ui', 'routes', 'playback.js'));
    repoRootAdapter.setRepoRoot(root);
    try {
      const res = mockRes();
      await playback.handleGetPlaybackReview({ session: { tenantId: 't', login: 'u' } }, res, 'fx-id', mockPool);
      assertTrue(res.statusCode === 404, 'playback by id is 404, got ' + res.statusCode);
    } finally { repoRootAdapter.setRepoRoot(null); }
    const journey = loadFresh(path.join(ROOT, 'src', 'web-ui', 'routes', 'journey.js'));
    journey.setRepoRoot(root);
    try {
      const req = { session: { accessToken: 't', csrfToken: 'c' }, body: { selection: 'existing', featureSlug: 'fx-id', _csrf: 'c' } };
      const res = mockRes();
      await journey.handlePostWizardSelection(req, res);
      assertTrue(res.statusCode === 400 && !req.session.activeFeatureSlug, 'journey allowlist by id is 400, got ' + res.statusCode);
      journey.setJourneyStoreModule({ getJourneyByFeatureSlug: () => null, createJourney: () => ({ journeyId: 'j' }), completeStage: () => {}, setJourneyFields: () => {}, getJourney: (i) => ({ journeyId: i }) });
      assertTrue(journey.backfillJourneyFromPipelineState('fx-id', root) === null, 'backfill by id is null');
    } finally { journey.setRepoRoot(null); }
  });

  await test('R3: the journey wizard sets the stage of an archived feature as it does for the same feature in the active file', async () => {
    const journey = loadFresh(path.join(ROOT, 'src', 'web-ui', 'routes', 'journey.js'));
    const stageFor = async (root) => {
      journey.setRepoRoot(root);
      try {
        const req = { session: { accessToken: 't', csrfToken: 'c' }, body: { selection: 'existing', featureSlug: 'FX', _csrf: 'c' } };
        const res = mockRes();
        await journey.handlePostWizardSelection(req, res);
        return req.session.stageIndex;
      } finally { journey.setRepoRoot(null); }
    };
    const fromArchive = await stageFor(fixtureRoot());
    const fromActive = await stageFor(equivalentActiveRoot());
    assertTrue(fromActive > 0, 'control: the active-file stage index is above zero (' + fromActive + ')');
    eq(fromArchive, fromActive, 'stage index for the archived feature');
  });

  await test('R4: the approval refusal names the archive only for an archived story', () => {
    const teams = loadFresh(path.join(ROOT, 'src', 'approval-channel', 'adapters', 'teams-adapter.js'));
    const root = fixtureRoot();
    const state = path.join(root, '.github', 'pipeline-state.json');
    const old = process.env.PIPELINE_STATE_PATH;
    process.env.PIPELINE_STATE_PATH = state;
    const msgFor = (id) => { try { teams._defaultProcessDorApproval({ storyId: id, status: 'signed-off' }); return ''; } catch (e) { return e.message; } };
    try {
      assertTrue(/archived/i.test(msgFor('FX-1')), 'archived story FX-1 is refused as archived');
      const unknown = msgFor('nope');
      assertTrue(unknown && !/archived/i.test(unknown), 'unknown story is not called archived: ' + unknown);
      const active = msgFor('FA-1');
      assertTrue(!/archived/i.test(active), 'an active story is never called archived: ' + active);
    } finally { if (old === undefined) delete process.env.PIPELINE_STATE_PATH; else process.env.PIPELINE_STATE_PATH = old; }
  });

  await test('R5: the outer-loop names of an archived story include its slug when the id and the slug differ, in either direction', () => {
    const outer = loadFresh(path.join(ROOT, 'src', 'enforcement', 'cli-outer-loop.js'));
    const arch = { version: '1', features: [{ slug: 'FZ', name: 'Feature Z', stories: [{ id: 'ARC-9', slug: 'arc-nine', name: 'Nine' }] }] };
    const root = makeRoot(activeData(), arch);
    assertTrue(outer._storyNames('ARC-9', root).indexOf('arc-nine') !== -1, 'id finds the slug');
    assertTrue(outer._storyNames('arc-nine', root).indexOf('ARC-9') !== -1, 'slug finds the id');
    const act = makeRoot({ version: '1', features: [{ slug: 'FZ', stories: [{ id: 'ARC-9', slug: 'arc-nine' }] }] }, { version: '1', features: [] });
    eq(outer._storyNames('ARC-9', act), ['ARC-9', 'ARC-9', 'arc-nine'], 'active-file names are as before (no second lookup)');
  });

  await test('R6: the resolver on the local-first state is not enumerable and does not survive a copy, and a deleted file is a miss', () => {
    assertTrue(wiring && !wiring.error, 'T13 produced no result');
    eq(wiring.enumerable, false, 'findFeature is enumerable');
    eq(wiring.spread, 'undefined', 'Object.assign copy');
    eq(wiring.clone, 'undefined', 'structuredClone copy');
    assertTrue(wiring.cloneSlugs.indexOf('FX') === -1 && wiring.cloneSlugs.indexOf('FA') !== -1, 'a copy lists active features only');
    assertTrue(!wiring.afterDeleteThrew, 'findFeature threw after the file was removed: ' + wiring.afterDeleteThrew);
    eq(wiring.afterDelete, null, 'a vanished state file is a miss');
  });

  await test('R7: the status report gives no archived line for an unusable archive file and gives the line in the weekly report too', () => {
    const script = path.join(ROOT, 'scripts', 'generate-status-report.js');
    const run = (root, extra) => cp.spawnSync(process.execPath, [script, '--root', root].concat(extra || []), { encoding: 'utf8', timeout: 60000 });
    for (const raw of ['{ nope', '{"features":"x"}', '{"version":"1"}', '']) {
      const r = run(makeRoot(activeData(), raw));
      assertTrue(r.status === 0 && !/features archived/.test(r.stdout), 'no line for archive ' + JSON.stringify(raw) + ' (exit ' + r.status + ')');
    }
    const weekly = run(fixtureRoot(), ['--weekly']);
    assertTrue(weekly.status === 0 && /^3 features archived$/m.test(weekly.stdout), 'weekly report has the line: ' + weekly.stdout.slice(-120));
    const weeklyNone = run(makeRoot(activeData()), ['--weekly']);
    assertTrue(weeklyNone.status === 0 && !/features archived/.test(weeklyNone.stdout), 'weekly report has no line without an archive');
  });

  await test('R8: artefact-trace with an injected fs does not fall back to the archive file on the real disk', () => {
    const trace = loadFresh(path.join(ROOT, 'src', 'web-ui', 'adapters', 'artefact-trace.js'));
    const root = fixtureRoot(); addArtefacts(root, 'FX');
    const injected = Object.assign({}, fs);
    const r = trace.buildArtefactTrace(root, 'FX', injected);
    assertTrue(r.stories.length === 0, 'no archived story is registered through an injected fs: ' + JSON.stringify(r.stories));
    assertTrue(trace.buildArtefactTrace(root, 'FX').stories.length === 2, 'control: the real fs resolves the archived feature');
  });

  for (const d of tmpRoots) { try { fs.rmSync(d, { recursive: true, force: true }); } catch (_) { /* best effort */ } }
  console.log('\n[sarm-s2a] ' + passed + ' passed, ' + failed + ' failed (' + (Date.now() - STARTED) + ' ms)');
  process.exit(failed ? 1 : 0);
})();
