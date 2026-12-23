'use strict';
// check-sarm-s1-reader-merge.js -- sarm-s1: every reader of the pipeline state file sees archived
// features and stories as well. Covers the shared loader (scripts/lib/pipeline-state-loader.js),
// the guard that lists every reader of the active file that does not use the loader, and the
// five known readers. Loader tests build throwaway roots in a temporary folder and read no real
// state file. Guard tests read source files live (CRLF normalised) and freeze nothing.
//
// Artefacts: artefacts/2026-12-23-state-archive-reader-merge/ (story, test plan, reader inventory).

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const cp = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const LOADER_PATH = path.join(ROOT, 'scripts', 'lib', 'pipeline-state-loader.js');
const INVENTORY_PATH = path.join(ROOT, 'artefacts', '2026-12-23-state-archive-reader-merge', 'reference', 'reader-inventory.md');
const STARTED = Date.now();

let passed = 0;
let failed = 0;
function ok(cond, name) {
  if (cond) { passed++; console.log('  [PASS] ' + name); }
  else { failed++; console.error('  [FAIL] ' + name); }
}
function test(name, fn) {
  try { fn(); passed++; console.log('  [PASS] ' + name); }
  catch (e) { failed++; console.error('  [FAIL] ' + name + ' -- ' + (e && e.message ? e.message : e)); }
}
function assertTrue(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function eq(a, b, msg) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((msg || 'not equal') + ': ' + JSON.stringify(a) + ' vs ' + JSON.stringify(b)); }

// ── fixtures ────────────────────────────────────────────────────────────────
const tmpRoots = [];
function makeRoot(active, archive) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sarm-s1-'));
  tmpRoots.push(dir);
  fs.mkdirSync(path.join(dir, '.github'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.github', 'pipeline-state.json'), JSON.stringify(active, null, 2));
  if (archive !== undefined) {
    const raw = typeof archive === 'string' ? archive : JSON.stringify(archive, null, 2);
    fs.writeFileSync(path.join(dir, '.github', 'pipeline-state-archive.json'), raw);
  }
  return dir;
}
function sha(file) {
  return fs.existsSync(file) ? crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') : 'absent';
}
const F1 = {
  slug: 'feat-one', name: 'Feature one', stage: 'inner-loop',
  stories: [{ id: 's1', slug: 's1-slug', name: 'Story one' }],
  epics: [{ slug: 'e1', stories: ['s2', { id: 's2', slug: 's2-slug', name: 'Story two' }] }]
};
const F2 = { slug: 'feat-two', name: 'Feature two', stage: 'definition-of-done', health: 'green', stories: [{ id: 's3', slug: 's3-slug', name: 'Story three', dodStatus: 'complete' }] };
const activeOnly = () => ({ version: '1', features: [JSON.parse(JSON.stringify(F1))] });
const archiveWithF2 = () => ({ version: '1', features: [JSON.parse(JSON.stringify(F2))] });

// ── the guard's scanning function ───────────────────────────────────────────
const SCAN_DIRS = ['src', 'scripts', 'bin', '.github/scripts', 'tests'];
function walk(dir, out) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git' || e.name === '.worktrees') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.js$/.test(e.name)) out.push(p);
  }
}
// A file is flagged when it names the active state file, calls a read, looks something up,
// and does not reference the loader, mergeState or the archive file. A test that builds its own
// state in a temporary folder (and does not point at the real file) is not flagged.
function scanForActiveOnlyReaders(root, dirs) {
  const files = [];
  for (const d of dirs || SCAN_DIRS) walk(path.join(root, d), files);
  const flagged = [];
  for (const f of files) {
    const t = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
    if (!/pipeline-state\.json/.test(t)) continue;
    if (!/\b(readFileSync|readFile|createReadStream)\s*\(|require\([^)]*pipeline-state\.json/.test(t)) continue;
    if (/pipeline-state-loader|state-archive-lookup|mergeState|pipeline-state-archive|archive-completed-features/.test(t)) continue;
    const buildsOwn = /mkdtemp|tmpdir/.test(t) && /writeFileSync/.test(t) &&
      !/^.*(__dirname|ROOT|REPO_ROOT|process\.cwd\(\)|\.\.\/).*pipeline-state\.json.*$/m.test(t);
    if (buildsOwn) continue;
    if (!/\.(find|findIndex|some|filter)\s*\(|\.slug\b|\.id\s*===|\[\s*(slug|id)\s*\]/.test(t)) continue;
    flagged.push(path.relative(root, f).split(path.sep).join('/'));
  }
  return flagged.sort();
}

// Register: every flagged file has a class and a one-line reason. Classes: known-pending (story
// sarm-s2 converts it), tolerant (an archived feature does not matter to it), not-a-lookup (the
// name appears in text, a mock or a path list), out-of-scope (other repositories, one-off scripts).
const REGISTER = [
  // known-pending: converted by sarm-s2
  ['src/enforcement/cli-advance.js', 'known-pending', 'sarm-s2: feature lookup, and it writes (owner question 4)'],
  ['src/enforcement/cli-gate-advance.js', 'known-pending', 'sarm-s2: findInState lookup, and it writes'],
  ['src/enforcement/cli-init.js', 'known-pending', 'sarm-s2: duplicate slug check'],
  ['src/enforcement/cli-outer-loop.js', 'known-pending', 'sarm-s2: story id and slug lookup for skip decisions'],
  ['src/web-ui/adapters/artefact-trace.js', 'known-pending', 'sarm-s2: feature lookup by slug'],
  ['src/web-ui/adapters/feature-story-structure.js', 'known-pending', 'sarm-s2: feature and story structure by slug'],
  ['src/web-ui/adapters/pipeline-state-writer.js', 'known-pending', 'sarm-s2: follows the cli-advance decision'],
  ['src/web-ui/routes/journeys.js', 'known-pending', 'sarm-s2: feature picker list (owner question 3)'],
  ['src/web-ui/routes/playback.js', 'known-pending', 'sarm-s2: feature list and feature lookup'],
  ['src/web-ui/server.js', 'known-pending', 'sarm-s2: local-first pipeline state wiring'],
  ['scripts/ci-audit-comment.js', 'known-pending', 'sarm-s2: slug lookup in the state its caller supplies'],
  ['scripts/generate-status-report.js', 'known-pending', 'sarm-s2: report over all features (owner question 3)'],
  ['scripts/review-server.js', 'known-pending', 'sarm-s2: lookup by slug then write'],
  ['tests/check-bfl-s2-real-ci-failures.js', 'known-pending', 'sarm-s2: reads the real state'],
  ['tests/check-gac-s22-state-integrity-gatechecks.js', 'known-pending', 'sarm-s2: verify at build; reads the real state'],
  ['tests/check-gpa-sc05-skills-init.js', 'known-pending', 'sarm-s2: reads the real state to compare'],
  ['tests/check-ilce-s4-dod-handoff-reconciliation.js', 'known-pending', 'sarm-s2: verify at build; reconciliation over every real story'],
  ['tests/check-p4-enf-decision.js', 'known-pending', 'sarm-s2: reads the real state for phase 4 features'],
  ['tests/check-p4-spike-a.js', 'known-pending', 'sarm-s2: reads the real state'],
  ['tests/check-p4-spike-b1.js', 'known-pending', 'sarm-s2: reads the real state'],
  ['tests/check-p4-spike-b2.js', 'known-pending', 'sarm-s2: reads the real state'],
  ['tests/check-p4-spike-c.js', 'known-pending', 'sarm-s2: reads the real state'],
  ['tests/check-p4-spike-d.js', 'known-pending', 'sarm-s2: reads the real state'],
  // tolerant: archived (finished) features do not matter to them
  ['scripts/check-pipeline-state-integrity.js', 'tolerant', 'validates the active file itself (owner question 6)'],
  ['scripts/check-source-issue-closure.js', 'tolerant', 'archived stories are definition-of-done complete'],
  ['scripts/detect-programme-candidates.js', 'tolerant', 'scans active features; archived ones are finished'],
  ['src/web-ui/routes/features.js', 'tolerant', 'labels come from feature-story-structure.js (sarm-s2 converts that)'],
  ['tests/check-detect-programme-candidates.js', 'tolerant', 'scans the real state for candidates; archived are finished'],
  ['tests/check-gac-s10c1b-cli-thresholds.js', 'tolerant', 'hashes or compares the real file before and after a run'],
  // not-a-lookup: name in text, a mock, a path list or a write-side adapter
  ['src/web-ui/modules/roadmap-scan.js', 'not-a-lookup', 'mentions the file name only'],
  ['src/web-ui/routes/playback-evidence.js', 'not-a-lookup', 'mentions the file name only'],
  ['src/web-ui/routes/skills.js', 'not-a-lookup', 'mentions the file name only'],
  ['.github/scripts/check-skill-contracts.js', 'not-a-lookup', 'mentions the file name only (path list)'],
  ['.github/scripts/run-assurance-gate.js', 'not-a-lookup', 'only checks the file is valid JSON'],
  ['tests/check-bkn-s1-bookkeeping-push-noise.js', 'not-a-lookup', 'path list for bookkeeping'],
  ['tests/check-ciw-s2-deprecated-workflows.js', 'not-a-lookup', 'workflow header text'],
  ['tests/check-cnsf-s1-canvas-node-token-styling.js', 'not-a-lookup', 'stubbed file system returns a fixture'],
  ['tests/check-definition-skill.js', 'not-a-lookup', 'name in sample acceptance criterion text'],
  ['tests/check-dor-approval.js', 'not-a-lookup', 'mock fetch of a squad file'],
  ['tests/check-dviz2-pages-workflow.js', 'not-a-lookup', 'workflow path filter text'],
  ['tests/check-emss-s1-select-story-for-saas-export.js', 'not-a-lookup', 'mock fetch response'],
  ['tests/check-ep2-s1-feature-picker.js', 'not-a-lookup', 'stubbed file system returns a fixture'],
  ['tests/check-ep2-s2-feature-mapping-save.js', 'not-a-lookup', 'stubbed file system returns a fixture'],
  ['tests/check-ep2-s3-delivery-view.js', 'not-a-lookup', 'stubbed file system returns a fixture'],
  ['tests/check-fpd-s5-close-the-real-capture-loop.js', 'not-a-lookup', 'in-memory store fixture'],
  ['tests/check-i1.1-orient-skill.js', 'not-a-lookup', 'checks a skill file mentions the name'],
  ['tests/check-jae-s5-delivery-swimlane-grid.js', 'not-a-lookup', 'stubbed file system returns a fixture'],
  ['tests/check-jcx-s1-placeholder-feature.js', 'not-a-lookup', 'stubbed file system returns a fixture'],
  ['tests/check-mtrr-s1-tenant-scoped-repo-resolution.js', 'not-a-lookup', 'mock fetch response'],
  ['tests/check-psbf-s1-blob-fallback.js', 'not-a-lookup', 'name in a comment'],
  ['tests/check-rb-s4-saas-connected-bootstrap.js', 'not-a-lookup', 'mock fetch response and a temporary folder'],
  ['tests/check-sdsb-s1-staging-deploy-paths-ignore.js', 'not-a-lookup', 'workflow path filter text'],
  // out-of-scope: other repositories and one-off historic scripts
  ['scripts/fleet-aggregator.js', 'out-of-scope', 'fetches other squads files by URL'],
  ['scripts/advance-psh-branch-complete.js', 'out-of-scope', 'one-off historic bookkeeping script'],
  ['scripts/advance-psh-dod.js', 'out-of-scope', 'one-off historic bookkeeping script'],
  ['scripts/advance-psh-s10-branch-complete.js', 'out-of-scope', 'one-off historic bookkeeping script'],
  ['scripts/advance-psh-verify-completion.js', 'out-of-scope', 'one-off historic bookkeeping script'],
  ['scripts/advance-story-subagent-execution.js', 'out-of-scope', 'one-off historic bookkeeping script'],
  ['scripts/fix-psh-dod-status.js', 'out-of-scope', 'one-off historic bookkeeping script'],
  ['scripts/update-psh-implementation-plan-state.js', 'out-of-scope', 'one-off historic bookkeeping script'],
  ['src/web-ui/modules/signals-aggregator.js', 'out-of-scope', 'reads a connected repository checkout through an injected adapter']
];
const CLASSES = ['known-pending', 'tolerant', 'not-a-lookup', 'out-of-scope'];

// sarm-s2 readers the textual scan cannot see (the state is handed in by a caller, the file is not
// a .js file, or it is a dashboard or workflow). Checked for existence only, so the list cannot go stale.
const UNSCANNED_PENDING = [
  '.github/workflows/assurance-gate.yml',
  'scripts/extract-pr-slug.js',
  'scripts/validate-trace.ps1',
  'scripts/validate-trace.sh',
  'src/approval-channel/adapters/teams-adapter.js',
  'src/web-ui/routes/journey.js',
  'src/web-ui/routes/products.js',
  'scripts/confirm-incident-fix.js',
  'dashboards/artefact-content.js',
  'dashboards/canvas.html',
  'dashboards/pipeline-adapter.js',
  'dashboards/pipeline-viz.html',
  'dashboards/pipeline.html',
  'dashboards/review.html',
  'tests/check-enfr-s1-journey-merge-nfr-coverage.js',
  'tests/e2e/fpd-s1-walkthrough-capture.spec.js'
];

function checkRegister(flagged, register, root) {
  const reg = new Set(register.map(r => r[0]));
  const flaggedSet = new Set(flagged);
  return {
    unregistered: flagged.filter(f => !reg.has(f)),
    stale: register.map(r => r[0]).filter(f => !fs.existsSync(path.join(root, f)) || !flaggedSet.has(f)),
    badClass: register.filter(r => CLASSES.indexOf(r[1]) === -1 || !r[2]).map(r => r[0])
  };
}

// ════════════════════════════════════════════════════════════════════════════
console.log('\n[sarm-s1] loader (AC1 to AC4)');
let loader = null;
try { loader = require(LOADER_PATH); } catch (e) { console.error('  loader not loadable: ' + e.message); }
ok(loader && ['loadActive', 'loadMerged', 'findFeature', 'findStory'].every(k => typeof loader[k] === 'function'), 'loader exports loadActive, loadMerged, findFeature, findStory');
loader = loader || { loadActive() { throw new Error('no loader'); }, loadMerged() { throw new Error('no loader'); }, findFeature() { throw new Error('no loader'); }, findStory() { throw new Error('no loader'); } };

test('T1: active hits are found with archived false and a malformed archive is never needed', () => {
  const root = makeRoot(activeOnly(), '{ this is not json');
  const f = loader.findFeature(root, 'feat-one');
  assertTrue(f && f.archived === false && f.feature.slug === 'feat-one', 'feature');
  const s1 = loader.findStory(root, 's1');
  assertTrue(s1 && s1.archived === false && s1.story.id === 's1' && s1.feature.slug === 'feat-one', 'flat story');
  const s2 = loader.findStory(root, 's2');
  assertTrue(s2 && s2.archived === false && s2.story.id === 's2', 'epic-nested story');
});

test('T2: an active hit reads the archive file zero times', () => {
  const root = makeRoot(activeOnly(), archiveWithF2());
  const archPath = path.join(root, '.github', 'pipeline-state-archive.json');
  let archReads = 0;
  const readFile = (p, enc) => { if (path.resolve(p) === path.resolve(archPath)) archReads++; return fs.readFileSync(p, enc); };
  loader.findFeature(root, 'feat-one', { readFile });
  loader.findStory(root, 's1', { readFile });
  loader.findStory(root, 's2', { readFile });
  eq(archReads, 0, 'archive reads on active hits');
  loader.findFeature(root, 'feat-two', { readFile });
  assertTrue(archReads === 1, 'a miss reads the archive once, got ' + archReads);
});

test('T2b: findStory matches by slug and by id when they differ', () => {
  const root = makeRoot(activeOnly());
  const byId = loader.findStory(root, 's1');
  const bySlug = loader.findStory(root, 's1-slug');
  assertTrue(byId && bySlug && byId.story.id === 's1' && bySlug.story.id === 's1', 'both find s1');
  const nested = loader.findStory(root, 's2-slug');
  assertTrue(nested && nested.story.id === 's2', 'epic story by slug');
});

test('T3: a fully archived feature and its story are found with archived true', () => {
  const root = makeRoot(activeOnly(), archiveWithF2());
  const f = loader.findFeature(root, 'feat-two');
  assertTrue(f && f.archived === true && f.feature.slug === 'feat-two', 'feature');
  const s = loader.findStory(root, 's3');
  assertTrue(s && s.archived === true && s.story.id === 's3' && s.feature.slug === 'feat-two', 'story');
});

function partialCase(key) {
  const active = { version: '1', features: [{ slug: 'feat-p', name: 'Partial', stories: [{ id: 'live', slug: 'live', name: 'Live' }] }] };
  const arch = { version: '1', features: [{ slug: 'feat-p', name: 'Partial' }] };
  arch.features[0][key] = [{ id: 'done', slug: 'done', name: 'Done', dodStatus: 'complete' }];
  const root = makeRoot(active, arch);
  const s = loader.findStory(root, 'done');
  assertTrue(s && s.archived === true && s.story.id === 'done', 'archived story found');
  const ids = (s.feature.stories || []).map(x => x.id).sort();
  eq(ids, ['done', 'live'], 'the merged feature holds both stories');
  const live = loader.findStory(root, 'live');
  assertTrue(live && live.archived === false, 'the active story is not archived');
}
test('T4: old-style partial archive (completedStories)', () => partialCase('completedStories'));
test('T5: new-style partial archive (stories)', () => partialCase('stories'));

test('T6: an id in neither file returns null for both helpers', () => {
  const root = makeRoot(activeOnly(), archiveWithF2());
  eq(loader.findFeature(root, 'nope'), null);
  eq(loader.findStory(root, 'nope'), null);
});

test('T7: no export modifies either file', () => {
  const root = makeRoot(activeOnly(), archiveWithF2());
  const a = path.join(root, '.github', 'pipeline-state.json');
  const b = path.join(root, '.github', 'pipeline-state-archive.json');
  const before = [sha(a), sha(b)];
  loader.loadActive(root); loader.loadMerged(root);
  loader.findFeature(root, 'feat-two'); loader.findFeature(root, 'feat-one');
  loader.findStory(root, 's3'); loader.findStory(root, 's1'); loader.findStory(root, 'nope');
  eq([sha(a), sha(b)], before, 'hashes');
});

test('T8: changing a returned object does not change a later call', () => {
  const root = makeRoot(activeOnly(), archiveWithF2());
  const m = loader.loadMerged(root);
  const snapshot = JSON.stringify(loader.loadMerged(root));
  m.features.push({ slug: 'junk' }); m.features[0].name = 'changed';
  const f = loader.findFeature(root, 'feat-two'); f.feature.name = 'changed';
  const s = loader.findStory(root, 's3'); s.story.name = 'changed';
  const a = loader.loadActive(root); a.features.length = 0;
  eq(JSON.stringify(loader.loadMerged(root)), snapshot, 'merged view');
  eq(loader.findFeature(root, 'feat-one').feature.slug, 'feat-one');
});

test('T9: an absent, empty, invalid or feature-less archive never throws and is a miss', () => {
  const cases = { absent: undefined, empty: '', invalid: '{ nope', nofeatures: { version: '1' } };
  Object.keys(cases).forEach(k => {
    const root = makeRoot(activeOnly(), cases[k]);
    eq(loader.findFeature(root, 'feat-two'), null, k + ' findFeature');
    eq(loader.findStory(root, 's3'), null, k + ' findStory');
    eq(loader.loadMerged(root), loader.loadActive(root), k + ' loadMerged equals active');
    assertTrue(loader.findFeature(root, 'feat-one').archived === false, k + ' active hit');
  });
});

// ════════════════════════════════════════════════════════════════════════════
console.log('\n[sarm-s1] known readers (AC5, AC6)');
const READERS = [
  'tests/check-kfd1-kanban-card-and-detail-page-cx.js',
  'tests/check-psh-s1-schema.js',
  'tests/check-sri-s1-story-registration-integrity.js',
  'tests/check-cat-s6-regression-verification.js'
];
test('T9b: the four reader tests pass on this checkout (run as child processes, one at a time)', () => {
  if (process.env.SARM_S1_SKIP_CHILD_RUNS) { console.log('  SKIPPED T9b child runs (SARM_S1_SKIP_CHILD_RUNS is set)'); return; }
  READERS.forEach(rel => {
    const r = cp.spawnSync(process.execPath, [path.join(ROOT, rel)], { cwd: ROOT, encoding: 'utf8', timeout: 120000, env: Object.assign({}, process.env, { SARM_S1_SKIP_CHILD_RUNS: '1' }) });
    assertTrue(r.status === 0, rel + ' exited ' + r.status + ': ' + String(r.stdout || '').split('\n').filter(l => /FAIL/.test(l)).slice(0, 2).join(' | '));
  });
});
// T9c (the trial-branch run) is scenario 4 of the verification script, run by hand.
test('T9d: kfd1, psh-s1 and sri-s1 look up through the loader and do not parse the active file for it', () => {
  ['tests/check-kfd1-kanban-card-and-detail-page-cx.js', 'tests/check-psh-s1-schema.js', 'tests/check-sri-s1-story-registration-integrity.js'].forEach(rel => {
    const t = fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
    assertTrue(/pipeline-state-loader/.test(t), rel + ' does not require the loader');
    assertTrue(!/JSON\.parse\([^)]*readFileSync\([^)]*pipeline-state\.json/.test(t), rel + ' still parses the active file directly');
  });
});
test('T9e: checkHGates skips a signed-off story that sits only in the archive file', () => {
  const gp = require('../src/enforcement/governance-package');
  const arch = { version: '1', features: [{ slug: 'feat-arch', stage: 'definition-of-done', health: 'green', stories: [{ id: 'arch-s1', slug: 'arch-s1', dorStatus: 'signed-off', dodStatus: 'complete' }] }] };
  const root = makeRoot(activeOnly(), arch);
  const r = gp.checkHGates('arch-s1', root);
  assertTrue(r.exitCode === 0 && /SKIP/.test(r.stdout), 'exit ' + r.exitCode + ' ' + (r.stdout + r.stderr).slice(0, 100));
});
test('T9f: the same story in the active file takes the same skip path', () => {
  const gp = require('../src/enforcement/governance-package');
  const act = activeOnly();
  act.features[0].stories.push({ id: 'live-s1', slug: 'live-s1', dorStatus: 'signed-off' });
  const root = makeRoot(act, archiveWithF2());
  const r = gp.checkHGates('live-s1', root);
  assertTrue(r.exitCode === 0 && /SKIP/.test(r.stdout), 'exit ' + r.exitCode);
});
test('T9g: check-gpa-sc03 reads its signed-off story through the loader', () => {
  const t = fs.readFileSync(path.join(ROOT, 'tests/check-gpa-sc03-cli-validate-ci.js'), 'utf8').replace(/\r\n/g, '\n');
  assertTrue(/pipeline-state-loader/.test(t), 'sc03 does not require the loader');
  if (process.env.SARM_S1_SKIP_CHILD_RUNS) { console.log('  SKIPPED T9g child run of check-gpa-sc03 (SARM_S1_SKIP_CHILD_RUNS is set)'); return; }
  const r = cp.spawnSync(process.execPath, [path.join(ROOT, 'tests/check-gpa-sc03-cli-validate-ci.js')], { cwd: ROOT, encoding: 'utf8', timeout: 120000, env: Object.assign({}, process.env, { SARM_S1_SKIP_CHILD_RUNS: '1' }) });
  assertTrue(r.status === 0, 'sc03 exited ' + r.status);
});

// ════════════════════════════════════════════════════════════════════════════
console.log('\n[sarm-s1] guard (AC7, AC8)');
let realFlagged = [];
test('T10: the real repository has no unregistered or stale reader, and the register matches the inventory', () => {
  realFlagged = scanForActiveOnlyReaders(ROOT);
  const res = checkRegister(realFlagged, REGISTER, ROOT);
  assertTrue(res.unregistered.length === 0, 'unregistered readers of the active file (add each to REGISTER with a class from ' + CLASSES.join(', ') + '): ' + res.unregistered.join(', '));
  assertTrue(res.stale.length === 0, 'stale register entries: ' + res.stale.join(', '));
  assertTrue(res.badClass.length === 0, 'entries with no valid class or reason: ' + res.badClass.join(', '));
  const inv = fs.readFileSync(INVENTORY_PATH, 'utf8').replace(/\r\n/g, '\n');
  const pending = [];
  inv.replace(/^\|\s*`([^`]+)`\s*\|[^|]*\|\s*sarm-s2\s*\|/gm, (_, f) => { pending.push(f); return ''; });
  assertTrue(pending.length >= 20, 'inventory sarm-s2 rows not found (' + pending.length + ')');
  const known = new Set(REGISTER.filter(r => r[1] === 'known-pending').map(r => r[0]).concat(UNSCANNED_PENDING));
  const missing = pending.filter(f => !known.has(f));
  assertTrue(missing.length === 0, 'inventory sarm-s2 readers missing from the register: ' + missing.join(', '));
  const unscannedGone = UNSCANNED_PENDING.filter(f => !fs.existsSync(path.join(ROOT, f)));
  assertTrue(unscannedGone.length === 0, 'unscanned readers that no longer exist: ' + unscannedGone.join(', '));
});
test('T11: removing a register entry makes the guard name that file', () => {
  const flagged = scanForActiveOnlyReaders(ROOT);
  assertTrue(flagged.length > 0, 'nothing flagged');
  const victim = REGISTER[0][0];
  const res = checkRegister(flagged, REGISTER.slice(1), ROOT);
  assertTrue(res.unregistered.indexOf(victim) !== -1, 'victim not reported: ' + res.unregistered.join(','));
});
test('T12: a missing file and a no-longer-reading file are reported as stale', () => {
  const flagged = scanForActiveOnlyReaders(ROOT);
  const reg = REGISTER.concat([['scripts/does-not-exist-sarm.js', 'tolerant', 'x'], ['scripts/lib/pipeline-state-loader.js', 'tolerant', 'x']]);
  const res = checkRegister(flagged, reg, ROOT);
  assertTrue(res.stale.indexOf('scripts/does-not-exist-sarm.js') !== -1, 'missing file not reported');
  assertTrue(res.stale.indexOf('scripts/lib/pipeline-state-loader.js') !== -1, 'non-reading file not reported');
});

function scratch(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sarm-s1-scan-'));
  tmpRoots.push(dir);
  Object.keys(files).forEach(rel => {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), files[rel]);
  });
  return dir;
}
test('T13: a planted active-file reader is flagged and a loader user is not', () => {
  const dir = scratch({
    'scripts/a.js': "const fs = require('fs');\nconst s = JSON.parse(fs.readFileSync('.github/pipeline-state.json', 'utf8'));\nconst f = s.features.find(x => x.slug === process.argv[2]);\n",
    'scripts/b.js': "const { findFeature } = require('./lib/pipeline-state-loader');\nconst f = findFeature(process.cwd(), process.argv[2]); // reads .github/pipeline-state.json via the loader\nconst fs = require('fs'); fs.readFileSync('x', 'utf8');\n"
  });
  const flagged = scanForActiveOnlyReaders(dir, ['scripts']);
  eq(flagged, ['scripts/a.js']);
});
test('T14: a file that only mentions the name in a comment or message is not flagged', () => {
  const dir = scratch({ 'scripts/c.js': "// see .github/pipeline-state.json for the shape\nconsole.log('wrote .github/pipeline-state.json');\nconst x = [1].find(v => v === 1);\n" });
  eq(scanForActiveOnlyReaders(dir, ['scripts']), []);
});
test('T14b: a test that writes its own state in a temporary folder and reads it is not flagged', () => {
  const dir = scratch({ 'tests/check-own.js': "const fs = require('fs'); const os = require('os'); const path = require('path');\nconst d = fs.mkdtempSync(path.join(os.tmpdir(), 'x-'));\nfs.writeFileSync(path.join(d, 'pipeline-state.json'), '{}');\nconst s = JSON.parse(fs.readFileSync(path.join(d, 'pipeline-state.json'), 'utf8'));\ns.features = []; s.features.find(f => f.slug === 'a');\n" });
  eq(scanForActiveOnlyReaders(dir, ['tests']), []);
});

// ════════════════════════════════════════════════════════════════════════════
console.log('\n[sarm-s1] reuse and registration (AC9, AC10)');
test('T15: the loader reuses mergeState, copies none of it, and never writes', () => {
  const src = fs.readFileSync(LOADER_PATH, 'utf8').replace(/\r\n/g, '\n');
  assertTrue(/require\('\.\.\/archive-completed-features'\)/.test(src), 'does not require the archive script');
  assertTrue(!/function mergeState/.test(src) && !/activeSlugs/.test(src), 'copies mergeState logic');
  assertTrue(!/writeFile|appendFile|unlink|rename\(|rmSync|mkdirSync|copyFile/.test(src), 'contains a write call');
  const arch = require('../scripts/archive-completed-features');
  assertTrue(typeof arch.mergeState === 'function', 'archive script no longer exports mergeState');
});
test('T16: the runner picks this file up by its name pattern', () => {
  const runner = fs.readFileSync(path.join(ROOT, 'scripts', 'run-all-tests.js'), 'utf8');
  assertTrue(/tests\/check-\*\.js/.test(runner) || /check-\*\.js/.test(runner), 'runner has no check-*.js pattern');
  assertTrue(/^check-.*\.js$/.test(path.basename(__filename)), 'file name does not match');
});

// ════════════════════════════════════════════════════════════════════════════
// Added by the independent review (mutation survivors): behaviours the first 25 tests did not pin.
console.log('\n[sarm-s1] review additions');
test('R1: a feature is found by id as well as by slug, in either file, and only by an exact match', () => {
  const root = makeRoot({ version: '1', features: [{ slug: 'live-f', id: 'live-id', stories: [] }] }, { version: '1', features: [{ slug: 'old-f', id: 'old-id', stories: [] }] });
  assertTrue(loader.findFeature(root, 'live-id') && loader.findFeature(root, 'live-id').feature.slug === 'live-f', 'active by id');
  const old = loader.findFeature(root, 'old-id');
  assertTrue(old && old.archived === true && old.feature.slug === 'old-f', 'archive by id');
  ['stories', 'slug', 'id', 'toString', 'hasOwnProperty'].forEach(k => {
    eq(loader.findFeature(root, k), null, 'feature key ' + k);
    eq(loader.findStory(root, k), null, 'story key ' + k);
  });
});
test('R2: prototype-named slugs are exact matches only and nothing global changes', () => {
  const evil = '{"version":"1","features":[{"slug":"__proto__","stories":[{"id":"__proto__","slug":"constructor"}]},{"slug":"constructor","stories":[]}]}';
  const root = makeRoot(activeOnly(), evil);
  const f = loader.findFeature(root, '__proto__');
  assertTrue(f && f.archived === true && Object.prototype.hasOwnProperty.call(f.feature, 'slug') && f.feature.slug === '__proto__', 'own __proto__ slug found');
  eq(loader.findFeature(root, 'toString'), null, 'inherited name is not a slug');
  assertTrue(loader.findStory(root, 'constructor') !== null, 'story with that slug found by its slug');
  eq(Object.keys({}).length, 0, 'Object.prototype gained a key');
  eq(({}).slug, undefined, 'Object.prototype gained slug');
  eq(loader.findFeature(activeOnlyRoot(), '__proto__'), null, 'absent in both files is null');
});
function activeOnlyRoot() { return makeRoot(activeOnly(), archiveWithF2()); }
test('R3: loadMerged with an archive holds archived features and the stories of a partial archive', () => {
  const act = { version: '1', features: [{ slug: 'feat-p', stories: [{ id: 'live' }] }] };
  const arch = { version: '1', features: [{ slug: 'feat-p', completedStories: [{ id: 'done' }] }, JSON.parse(JSON.stringify(F2))] };
  const m = loader.loadMerged(makeRoot(act, arch));
  eq(m.features.map(f => f.slug).sort(), ['feat-p', 'feat-two'], 'features');
  eq(m.features.find(f => f.slug === 'feat-p').stories.map(s => s.id).sort(), ['done', 'live'], 'stories');
});
test('R4: an archive whose features are not a list of objects never throws and is a miss', () => {
  ['{"features":{"a":1}}', '{"features":"abc"}', '[]', 'null', '{"features":3}'].forEach(raw => {
    const root = makeRoot(activeOnly(), raw);
    eq(loader.findFeature(root, 'feat-two'), null, raw + ' findFeature');
    eq(loader.findStory(root, 's3'), null, raw + ' findStory');
    eq(loader.loadMerged(root), loader.loadActive(root), raw + ' loadMerged');
  });
});
test('R5: a slug in both files resolves to the active feature, and a story id in both resolves to the active story', () => {
  const root = makeRoot({ version: '1', features: [{ slug: 'dup', name: 'ACTIVE', stories: [{ id: 'x', name: 'live' }] }] }, { version: '1', features: [{ slug: 'dup', name: 'ARCHIVE', completedStories: [{ id: 'x', name: 'old' }] }] });
  const f = loader.findFeature(root, 'dup');
  assertTrue(f.feature.name === 'ACTIVE' && f.archived === false, 'feature precedence');
  const s = loader.findStory(root, 'x');
  assertTrue(s.story.name === 'live' && s.archived === false, 'story precedence');
});
test('R6: the guard flags a planted reader that uses require of the json, or readFile, or a CRLF file that also builds a temporary file', () => {
  const dir = scratch({
    'scripts/req.js': "const s = require('../.github/pipeline-state.json');\nconst f = s.features.find(x => x.slug === 'a');\n",
    'scripts/rf.js': "require('fs').promises.readFile('.github/pipeline-state.json', 'utf8').then(t => JSON.parse(t).features.find(f => f.slug === 'a'));\n",
    'tests/check-crlf.js': "const fs = require('fs'), os = require('os'), path = require('path');\r\nconst d = fs.mkdtempSync(path.join(os.tmpdir(), 'x'));\r\nfs.writeFileSync(path.join(d, 'a'), '1');\r\nconst s = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '.github', 'pipeline-state.json'), 'utf8'));\r\ns.features.find(f => f.slug === 'a');\r\n"
  });
  eq(scanForActiveOnlyReaders(dir, ['scripts', 'tests']), ['scripts/req.js', 'scripts/rf.js', 'tests/check-crlf.js']);
});
test('R7: a register entry with an unknown class or an empty reason is reported', () => {
  const res = checkRegister([], [['x.js', 'bogus', 'reason'], ['y.js', 'tolerant', '']], ROOT);
  eq(res.badClass, ['x.js', 'y.js'], 'badClass');
});

tmpRoots.forEach(d => { try { fs.rmSync(d, { recursive: true, force: true }); } catch (_) { /* best effort */ } });
const elapsed = Date.now() - STARTED;
test('M1: an archive holding a null or non-object entry is a miss with no throw and no file text leaked', () => {
  ['{"features":[null]}', '{"features":[null,null]}', '{"features":[null,{"slug":"feat-two","stories":[{"id":"s3"}]}]}'].forEach(raw => {
    const root = makeRoot(activeOnly(), raw);
    let a, b, c;
    try { a = loader.findFeature(root, 'feat-two'); b = loader.findStory(root, 's3'); c = loader.loadMerged(root); } catch (e) { throw new Error(raw + ' threw: ' + String(e.message).slice(0, 80)); }
    eq(a, null, raw + ' findFeature'); eq(b, null, raw + ' findStory'); eq(c, loader.loadActive(root), raw + ' loadMerged');
  });
});
test('H1: the signed-off skip works in a layout that has src/enforcement but no scripts folder', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sarm-s1-nolib-'));
  tmpRoots.push(dir);
  fs.cpSync(path.join(ROOT, 'src', 'enforcement'), path.join(dir, 'src', 'enforcement'), { recursive: true });
  assertTrue(!fs.existsSync(path.join(dir, 'scripts')), 'scripts folder present');
  const act = activeOnly();
  act.features[0].stories.push({ id: 'live-s1', slug: 'live-s1', dorStatus: 'signed-off' });
  const arch = { version: '1', features: [{ slug: 'feat-arch', stories: [{ id: 'arch-s1', slug: 'arch-s1', dorStatus: 'signed-off' }] }] };
  fs.mkdirSync(path.join(dir, '.github'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.github', 'pipeline-state.json'), JSON.stringify(act));
  fs.writeFileSync(path.join(dir, '.github', 'pipeline-state-archive.json'), JSON.stringify(arch));
  const code = "const g=require(process.argv[1]);const a=g.checkHGates('live-s1',process.argv[2]);const b=g.checkHGates('arch-s1',process.argv[2]);process.stdout.write(JSON.stringify([a.exitCode,/SKIP/.test(a.stdout),b.exitCode,/SKIP/.test(b.stdout)]));";
  const r = cp.spawnSync(process.execPath, ['-e', code, path.join(dir, 'src', 'enforcement', 'governance-package.js'), dir], { encoding: 'utf8', timeout: 60000 });
  eq(JSON.parse(r.stdout || 'null'), [0, true, 0, true], 'child said ' + (r.stderr || '').slice(0, 120));
});
test('H1b: the self-contained lookup agrees with the shared loader on every archive shape', () => {
  const lookup = require('../src/enforcement/state-archive-lookup');
  const act = activeOnly();
  const arch = { version: '1', features: [
    F2 && JSON.parse(JSON.stringify(F2)),
    { slug: 'feat-one', completedStories: [{ id: 'old-s1', slug: 'old-s1' }] },
    { slug: 'feat-one', stories: [{ id: 'new-s1', slug: 'new-s1' }] },
    { slug: 'feat-epic', epics: [{ slug: 'e', stories: [{ id: 'ep-s1', slug: 'ep-s1' }] }] },
    { slug: 'feat-cs-only', completedStories: [{ id: 'cs-s1' }] }
  ] };
  const root = makeRoot(act, arch);
  ['s1', 's2', 's3', 's3-slug', 'old-s1', 'new-s1', 'ep-s1', 'cs-s1', 'nope'].forEach(k => {
    const a = loader.findStory(root, k); const b = lookup.findStory(root, k);
    eq(b && { story: b.story, archived: b.archived }, a && { story: a.story, archived: a.archived }, 'story ' + k);
  });
});
test('T16b: hang guard, finished within 60 seconds', () => assertTrue(elapsed < 60000, 'took ' + elapsed + ' ms'));
console.log('\n[sarm-s1] Results: ' + passed + ' passed, ' + failed + ' failed (' + elapsed + ' ms)');
if (failed > 0) process.exit(1);
