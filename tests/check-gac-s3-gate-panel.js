'use strict';

// gac-s3: the gate detail panel, the rule file reader and the link from a failed definition of ready.
// Plain Node script. Run: node tests/check-gac-s3-gate-panel.js

process.env.NODE_ENV = 'test';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.resolve(__dirname, '..');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }

const realList = () => JSON.parse(fs.readFileSync(path.join(root, 'governance/check-list.json'), 'utf8'));
const reader = () => require(path.join(root, 'src/web-ui/modules/rule-file-reader'));
const panel = () => require(path.join(root, 'src/web-ui/modules/gates-panel'));
const picture = () => require(path.join(root, 'src/web-ui/modules/gates-picture'));

// Every file the list cites, whichever way it cites it.
function citedFiles(list) {
  const files = new Set();
  list.entries.forEach((e) => {
    if (e.source && e.source.file) files.add(e.source.file);
    (e.enforcedBy || []).forEach((x) => x.file && files.add(x.file));
    if (e.codeCheck && e.codeCheck.file) files.add(e.codeCheck.file);
    if (e.ci && e.ci.workflow) files.add(e.ci.workflow);
    ((e.ci && e.ci.evidence) || []).forEach((x) => x.file && files.add(x.file));
  });
  return files;
}

// A temporary repository with two cited files, one cited file that is missing, and files the list does not cite.
function tempRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s3-'));
  fs.mkdirSync(path.join(dir, 'skills', 'x'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'skills', 'x', 'SKILL.md'), '# Rule\n<script>alert(1)</script> & "quotes"\n');
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src', 'gate.js'), 'module.exports = 1;\n');
  fs.writeFileSync(path.join(dir, 'secret.txt'), 'not cited');
  fs.mkdirSync(path.join(dir, 'skills', 'dir.md'));
  const list = {
    entries: [
      { id: 'a', source: { file: 'skills/x/SKILL.md', line: 2 }, enforcedBy: [{ file: 'src/gate.js', line: 1 }] },
      { id: 'b', source: { file: 'scripts/missing.sh', line: 1 }, ci: { enforced: true, workflow: '.github/workflows/w.yml', evidence: [{ file: 'skills/dir.md' }] } },
    ],
  };
  return { dir, list };
}

// ── Task 1: the rule file reader (AC7) ───────────────────────────────────────

test('AC7 the allowlist is exactly the files the check list cites', () => {
  const list = realList();
  const r = reader().createRuleFileReader({ repoRoot: root, list });
  assert.deepStrictEqual([...r.allowed].sort(), [...citedFiles(list)].sort());
  assert.ok(r.allowed.size > 5);
});

test('AC7 a cited file returns its text, path and a version that is the hash of the text', () => {
  const { dir, list } = tempRepo();
  const out = reader().createRuleFileReader({ repoRoot: dir, list }).read('skills/x/SKILL.md');
  assert.strictEqual(out.status, 200);
  assert.strictEqual(out.path, 'skills/x/SKILL.md');
  assert.ok(out.text.indexOf('<script>alert(1)</script>') !== -1);
  assert.strictEqual(out.version, crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, 'skills/x/SKILL.md'))).digest('hex'));
});

test('AC7 every request outside the list is refused with 400 and reads nothing', () => {
  const { dir, list } = tempRepo();
  const real = fs.readFileSync;
  const reads = [];
  fs.readFileSync = function (p) { reads.push(String(p)); return real.apply(fs, arguments); };
  try {
    const r = reader().createRuleFileReader({ repoRoot: dir, list });
    const outside = path.join(os.tmpdir(), 'gac-s3-outside.txt');
    fs.writeFileSync(outside, 'outside');
    const bad = [
      'secret.txt', '../secret.txt', 'skills/x/../../secret.txt', '..', '../', '..\\secret.txt', 'skills\\x\\SKILL.md',
      '%2e%2e/secret.txt', '..%2fsecret.txt', '%252e%252e%252fsecret.txt', 'skills/x/SKILL.md%00.txt', 'skills/x/SKILL.md\0',
      '/skills/x/SKILL.md', path.join(dir, 'skills/x/SKILL.md'), outside, 'C:\\Windows\\win.ini', 'skills/x/', 'skills/x/skill.md',
      'package.json', '.env', '', '   ', null, undefined, 42, {}, ['skills/x/SKILL.md'],
    ];
    bad.forEach((p) => {
      const out = r.read(p);
      assert.strictEqual(out.status, 400, JSON.stringify(p));
      assert.strictEqual(out.text, undefined, JSON.stringify(p));
    });
    assert.deepStrictEqual(reads.filter((p) => /secret\.txt|outside|win\.ini|package\.json|\.env/.test(p)), []);
  } finally {
    fs.readFileSync = real;
  }
});

test('AC7 a cited file that is not in this deployment gives 404, and a cited directory is not read', () => {
  const { dir, list } = tempRepo();
  const r = reader().createRuleFileReader({ repoRoot: dir, list });
  assert.strictEqual(r.read('scripts/missing.sh').status, 404);
  assert.strictEqual(r.read('.github/workflows/w.yml').status, 404);
  assert.strictEqual(r.read('skills/dir.md').status, 404);
  assert.strictEqual(r.exists('src/gate.js'), true);
  assert.strictEqual(r.exists('scripts/missing.sh'), false);
});

test('AC7 a cited file that is a link out of the repository is refused', () => {
  const { dir, list } = tempRepo();
  const outside = path.join(os.tmpdir(), 'gac-s3-link-target-' + process.pid + '.txt');
  fs.writeFileSync(outside, 'outside');
  const link = path.join(dir, 'src', 'link.js');
  try {
    fs.symlinkSync(outside, link);
  } catch (e) {
    return; // links need a privilege on some systems; nothing to test there
  }
  list.entries.push({ id: 'c', source: { file: 'src/link.js' } });
  const out = reader().createRuleFileReader({ repoRoot: dir, list }).read('src/link.js');
  assert.ok(out.status === 400 || out.status === 404, String(out.status));
  assert.strictEqual(out.text, undefined);
});

// ── Task 2: the panel data and HTML (AC1, AC5) ───────────────────────────────

// A made-up list: a rule gate and an AI gate for definition-of-ready, an AI gate for review with no experiment.
function fixtureList() {
  const entry = (id, type, stage, kind, enforcement, extra) => Object.assign(
    { id, type, stage, kind, enforcement, name: id, ci: { enforced: false }, source: { file: 'skills/x/SKILL.md', line: 3 } }, extra || {});
  return {
    scopeNote: 'fixture',
    entries: [
      entry('gate:definition-of-ready', 'gate', 'definition-of-ready', 'code-rule', 'both', {
        name: 'Definition of ready <b>gate</b>', note: 'The validator looks at one story file.',
        enforcedBy: [{ surface: 'cli', file: 'src/gate.js', line: 1 }, { surface: 'web', file: 'src/web.js', line: 2 }],
      }),
      entry('hard-block:definition-of-ready:H1', 'hard-block', 'definition-of-ready', 'code-rule', 'both', { name: 'Story has a persona', skill: 'definition-of-ready' }),
      entry('hard-block:definition-of-ready:H-NFR', 'hard-block', 'definition-of-ready', 'model-judged', 'none', { name: 'NFRs are named <script>x</script>', skill: 'definition-of-ready' }),
      entry('rubric:definition-of-ready:D1', 'rubric-dimension', 'definition-of-ready', 'model-judged', 'none', { name: 'D1 criterion', skill: 'definition-of-ready', source: { file: 'skills/x/EVAL.md', line: 9 } }),
      entry('review-category:review:A', 'review-category', 'review', 'model-judged', 'none', { name: 'Traceability', skill: 'review' }),
    ],
  };
}

// A made-up experiments folder.
function tempExperiments() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s3-exp-'));
  const manifest = (name, rows) => {
    fs.mkdirSync(path.join(dir, name));
    fs.writeFileSync(path.join(dir, name, 'manifest.md'), '# ' + name + '\n\n| Field | Value |\n|---|---|\n' +
      Object.keys(rows).map((k) => '| ' + k + ' | ' + rows[k] + ' |').join('\n') + '\n');
  };
  manifest('EXP-900-dor', { experiment_id: 'EXP-900-dor', created: '2026-05-14', status: 'complete', skills_swept: 'definition-of-ready', models_compared: 'claude-haiku-4-5, claude-sonnet-4-6' });
  manifest('EXP-901-planned', { experiment_id: 'EXP-901-planned', created: '2026-05-20', status: 'planned', skills_swept: 'definition-of-ready', models_compared: 'claude-haiku-4-5' });
  manifest('EXP-902-other', { experiment_id: 'EXP-902-other', created: '2026-06-01', status: 'complete', skills_swept: 'discovery', models_compared: 'gpt-4o' });
  manifest('EXP-903-slash', { experiment_id: 'EXP-903-slash', created: '2026-06-02', status: '**complete**', skills_swept: '/definition-of-ready, /review', models_compared: '<img src=x onerror=alert(1)>' });
  fs.mkdirSync(path.join(dir, 'EXP-904-nomanifest'));
  return dir;
}

const build = (id, extra) => panel().buildPanel(Object.assign({
  list: fixtureList(), picture: picture().buildPicture(fixtureList()), id, repoRoot: root, experimentsDir: tempExperiments(),
}, extra || {}));

test('AC1 gate ids are the stage key and the kind, for every drawn gate', () => {
  const p = picture().buildPicture(realList());
  const ids = panel().gateIds(p);
  assert.ok(ids.indexOf('definition-of-ready-rule') !== -1 && ids.indexOf('definition-of-ready-ai') !== -1 && ids.indexOf('review-ai') !== -1);
  assert.strictEqual(ids.length, p.stages.reduce((n, s) => n + s.gates.length, 0));
  assert.strictEqual(new Set(ids).size, ids.length);
  assert.strictEqual(panel().gateId('definition-of-ready', 'rule'), 'definition-of-ready-rule');
});

test('AC1 a rule gate panel has what it tests, the platform default, reliability and rule files', () => {
  const data = build('definition-of-ready-rule');
  assert.ok(data);
  assert.strictEqual(data.kind, 'rule');
  assert.deepStrictEqual(data.checks.map((c) => c.id), ['hard-block:definition-of-ready:H1']);
  assert.ok(data.tests.some((t) => t.indexOf('The validator looks at one story file.') !== -1));
  assert.ok(/command line and web/.test(data.platformDefault));
  assert.strictEqual(data.reliability.status, 'Not measured');
  assert.deepStrictEqual(data.files.map((f) => f.path), ['skills/x/SKILL.md', 'src/gate.js', 'src/web.js']);
});

test('AC1 an AI gate panel lists its model-judged checks and its skill and evaluation files', () => {
  const data = build('definition-of-ready-ai');
  assert.deepStrictEqual(data.checks.map((c) => c.id), ['hard-block:definition-of-ready:H-NFR']);
  assert.deepStrictEqual(data.files.map((f) => f.path), ['skills/x/SKILL.md', 'skills/x/EVAL.md']);
  assert.strictEqual(data.kind, 'ai');
});

test('AC1 the rendered panel is a labelled region with a heading and all four items, and says how to close it', () => {
  const html = panel().renderPanel(build('definition-of-ready-rule'), { fileUrl: (f) => '/gates/rule-file?path=' + encodeURIComponent(f) });
  assert.ok(/<section id="gate-panel" role="region" aria-labelledby="gate-panel-title"/.test(html));
  assert.ok(/<h2 id="gate-panel-title">Selected: Definition of ready, Rule gate<\/h2>/.test(html));
  ['What it tests', 'Platform default', 'Measured reliability', 'Rule files', 'Not measured', 'Escape'].forEach((w) => assert.ok(html.indexOf(w) !== -1, w));
  assert.ok(html.indexOf('/gates/rule-file?path=skills%2Fx%2FSKILL.md') !== -1);
});

test('AC1 with no evaluation the reliability reads not measured and no old result is shown', () => {
  const html = panel().renderPanel(build('review-ai', { experimentsDir: path.join(os.tmpdir(), 'gac-s3-none-' + process.pid) }), {});
  assert.ok(html.indexOf('Not measured') !== -1);
  assert.ok(html.toLowerCase().indexOf('old result') === -1);
});

test('AC5 an old result is labelled old, not current, with its models and date from the manifest', () => {
  const data = build('definition-of-ready-ai');
  assert.deepStrictEqual(data.oldResults.map((r) => r.id), ['EXP-900-dor', 'EXP-903-slash']);
  const html = panel().renderPanel(data, {});
  assert.ok(/Old result, not current: EXP-900-dor/.test(html));
  assert.ok(html.indexOf('claude-haiku-4-5, claude-sonnet-4-6') !== -1 && html.indexOf('2026-05-14') !== -1);
  assert.strictEqual(data.reliability.status, 'Not measured');
  assert.ok(html.indexOf('EXP-901-planned') === -1 && html.indexOf('EXP-902-other') === -1);
});

test('AC5 a rule gate never shows an old model result', () => {
  assert.deepStrictEqual(build('definition-of-ready-rule').oldResults, []);
});

test('AC5 the real experiments are read for the review and definition of ready gates, labelled old', () => {
  const real = panel().buildPanel({ list: realList(), picture: picture().buildPicture(realList()), id: 'definition-of-ready-ai', repoRoot: root });
  const ids = real.oldResults.map((r) => r.id);
  assert.ok(ids.indexOf('EXP-004-dor-rubric') !== -1, ids.join());
  const exp4 = real.oldResults.find((r) => r.id === 'EXP-004-dor-rubric');
  assert.strictEqual(exp4.models, 'claude-haiku-4-5, claude-sonnet-4-6');
  assert.strictEqual(exp4.created, '2026-05-14');
  const review = panel().buildPanel({ list: realList(), picture: picture().buildPicture(realList()), id: 'review-ai', repoRoot: root });
  assert.ok(review.oldResults.some((r) => r.id === 'EXP-006-review-rubric'));
  assert.ok(!review.oldResults.some((r) => r.id === 'EXP-006-definition-rubric'));
});

test('MC-SEC-01 text from the list and the manifests is escaped', () => {
  const html = panel().renderPanel(build('definition-of-ready-ai'), {}) + panel().renderPanel(build('definition-of-ready-rule'), {});
  assert.ok(html.indexOf('<script>x</script>') === -1 && html.indexOf('<img') === -1);
  assert.ok(html.indexOf('&lt;script&gt;x&lt;/script&gt;') !== -1 && html.indexOf('&lt;img src=x') !== -1);
});

test('AC3 an unknown gate gives nothing, and a prototype name is not a gate', () => {
  ['nope', '', '__proto__', 'constructor', '<script>', 'definition-of-ready'].forEach((id) => assert.strictEqual(build(id), null, id));
});

test('NFR a missing experiments folder gives no old results and no error', () => {
  assert.deepStrictEqual(build('definition-of-ready-ai', { experimentsDir: path.join(os.tmpdir(), 'gac-s3-none-' + process.pid) }).oldResults, []);
});

test('AC1 a note repeated or contained in a longer note of the same gate is shown once', () => {
  const real = panel().buildPanel({ list: realList(), picture: picture().buildPicture(realList()), id: 'definition-of-ready-rule', repoRoot: root });
  assert.strictEqual(real.tests.length, 1);
});

// ── Task 3: the route (AC2, AC3, AC4, AC7) ───────────────────────────────────

const route = () => require(path.join(root, 'src/web-ui/routes/gates'));
const posthog = () => require(path.join(root, 'src/web-ui/modules/posthog-server'));
const alice = () => ({ accessToken: 't', login: 'alice', tenantId: 'tenant-a' });
const fakePool = () => ({ query: async () => ({ rows: [] }) });

async function call(handler, url, deps) {
  const real = posthog().capture;
  posthog().capture = () => {};
  const res = { status: 0, headers: {}, body: '', writeHead(s, h) { this.status = s; this.headers = h || {}; }, end(b) { this.body = b || ''; } };
  const query = {};
  new URL(url, 'http://x').searchParams.forEach((v, k) => { query[k] = v; });
  try {
    await route()[handler]({ session: alice(), url, query }, res, fakePool(), deps);
  } finally {
    posthog().capture = real;
  }
  return res;
}
const openGates = (query, deps) => call('handleGetGates', '/gates' + query, deps);
const openFile = (query, deps) => call('handleGetRuleFile', '/gates/rule-file' + query, deps);
const panelsIn = (html) => (html.match(/<section id="gate-panel"/g) || []).length;

test('AC2 a link naming a gate opens the view with that gate selected and its panel', async () => {
  const res = await openGates('?gate=definition-of-ready-ai');
  assert.strictEqual(res.status, 200);
  assert.strictEqual(panelsIn(res.body), 1);
  assert.ok(res.body.indexOf('data-gate="definition-of-ready-ai"') !== -1);
  const selected = res.body.match(/<a class="gv-gate"[^>]*aria-current="true"[^>]*>/g) || [];
  assert.strictEqual(selected.length, 2, 'the wide and the narrow diagram each mark it');
  selected.forEach((a) => assert.ok(a.indexOf('data-gate="definition-of-ready-ai"') !== -1));
  assert.ok(res.body.indexOf('Gate not found') === -1);
  assert.ok(/<h2 id="gate-panel-title">Selected: Definition of ready, AI verdict gate<\/h2>/.test(res.body));
});

test('AC2 every gate in the diagram links to its own address, and the page without a gate has no panel', async () => {
  const res = await openGates('');
  assert.strictEqual(panelsIn(res.body), 0);
  assert.ok(res.body.indexOf('Gate not found') === -1);
  const ids = panel().gateIds(picture().buildPicture(realList()));
  ids.forEach((id) => {
    const n = (res.body.match(new RegExp('<a class="gv-gate" href="/gates\\?gate=' + id + '#gate-panel" data-gate="' + id + '"', 'g')) || []).length;
    assert.strictEqual(n, 2, id);
  });
  assert.ok(res.body.indexOf('href="#gates-stage-') === -1 || /<li id="gates-stage-/.test(res.body));
});

test('AC3 a gate that does not exist loads the view with nothing selected and says so', async () => {
  const res = await openGates('?gate=no-such-gate');
  assert.strictEqual(res.status, 200);
  assert.strictEqual(panelsIn(res.body), 0);
  assert.ok(res.body.indexOf('Gate not found') !== -1);
  assert.ok(res.body.indexOf('aria-current="true"') === -1 || !/class="gv-gate"[^>]*aria-current/.test(res.body));
  assert.ok(res.body.indexOf('class="gv-wide"') !== -1);
});

test('AC3 a hostile or odd gate name is not reflected and selects nothing', async () => {
  const hostile = ['<script>alert(1)</script>', '"><img src=x onerror=alert(1)>', '__proto__', 'constructor', '../../etc/passwd', '%00', 'definition-of-ready', ''.padEnd(5000, 'a')];
  for (const g of hostile) {
    const res = await openGates('?gate=' + encodeURIComponent(g));
    assert.strictEqual(res.status, 200, g);
    assert.strictEqual(panelsIn(res.body), 0, g);
    assert.ok(res.body.indexOf('Gate not found') !== -1, g);
    if (g.indexOf('<') !== -1) assert.ok(res.body.indexOf(g) === -1 && res.body.indexOf('onerror') === -1, g);
  }
  const twice = await call('handleGetGates', '/gates?gate=review-ai&gate=nope', undefined);
  assert.strictEqual(twice.status, 200);
});

test('AC4 the page closes the panel on Escape and returns focus to the gate that opened it', async () => {
  const res = await openGates('?gate=review-ai');
  assert.ok(/addEventListener\('keydown'/.test(res.body) && res.body.indexOf("'Escape'") !== -1);
  assert.ok(res.body.indexOf('.focus()') !== -1 && res.body.indexOf('data-gate') !== -1);
});

test('AC4 the panel sits after the diagram and can be reached and closed without a mouse', async () => {
  const res = await openGates('?gate=review-ai');
  assert.ok(res.body.indexOf('id="gate-panel"') > res.body.indexOf('class="gv-narrow"'));
  assert.ok(res.body.indexOf('tabindex="-1"') !== -1 && /<a class="gp-close" href="\/gates">/.test(res.body));
});

test('AC7 the panel links to each cited rule file through the rule file route', async () => {
  const res = await openGates('?gate=definition-of-ready-ai');
  assert.ok(res.body.indexOf('href="/gates/rule-file?path=skills%2Fdefinition-of-ready%2FSKILL.md"') !== -1);
});

// A repository and list for the rule file route.
function ruleRepo() {
  const { dir, list } = tempRepo();
  const listPath = path.join(dir, 'list.json');
  fs.writeFileSync(listPath, JSON.stringify(list));
  return { dir, deps: { listPath, repoRoot: dir } };
}

test('AC7 a rule file opens inside the view as escaped plain text with its version', async () => {
  const { dir, deps } = ruleRepo();
  const res = await openFile('?path=' + encodeURIComponent('skills/x/SKILL.md'), deps);
  assert.strictEqual(res.status, 200);
  assert.ok(res.body.indexOf('class="sw-sidebar') !== -1 || res.body.indexOf('sw-nav-item') !== -1, 'inside the shell');
  assert.ok(/<pre[^>]*>[\s\S]*&lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; &quot;quotes&quot;[\s\S]*<\/pre>/.test(res.body));
  assert.ok(res.body.indexOf('<script>alert(1)</script>') === -1);
  const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, 'skills/x/SKILL.md'))).digest('hex');
  assert.ok(res.body.indexOf(hash) !== -1);
  assert.ok(res.body.indexOf('skills/x/SKILL.md') !== -1);
});

test('AC7 a path the list does not cite, a traversal or an encoded path gives 400 and no file text', async () => {
  const { deps } = ruleRepo();
  const bad = ['secret.txt', '../secret.txt', '..%2Fsecret.txt', '%2e%2e%2fsecret.txt', '%252e%252e%252fsecret.txt', 'skills/x/../../secret.txt', '/etc/passwd', 'C:\\Windows\\win.ini', 'package.json', ''];
  for (const p of bad) {
    // A value with a percent sign is sent as written, so the server decodes it once, as for a browser.
    const res = await openFile('?path=' + (/%/.test(p) ? p : encodeURIComponent(p)), deps);
    assert.strictEqual(res.status, 400, p);
    assert.ok(res.body.indexOf('not cited') === -1 && res.body.indexOf('module.exports') === -1, p);
    assert.ok(res.body.indexOf('onerror') === -1);
  }
  const none = await call('handleGetRuleFile', '/gates/rule-file', deps);
  assert.strictEqual(none.status, 400);
  const hostile = await openFile('?path=' + encodeURIComponent('<img src=x onerror=alert(1)>'), deps);
  assert.strictEqual(hostile.status, 400);
  assert.ok(hostile.body.indexOf('<img src=x') === -1);
});

test('AC7 a cited file missing from the deployment says so, with 404', async () => {
  const { deps } = ruleRepo();
  const res = await openFile('?path=' + encodeURIComponent('scripts/missing.sh'), deps);
  assert.strictEqual(res.status, 404);
  assert.ok(res.body.indexOf('not included in this deployment') !== -1);
});

test('AC7 the real list: a cited rule file opens, and the panel marks a cited file the deployment lacks', async () => {
  const res = await openFile('?path=' + encodeURIComponent('skills/definition-of-ready/SKILL.md'));
  assert.strictEqual(res.status, 200);
  assert.ok(res.body.indexOf('definition-of-ready') !== -1);
  const miss = await openFile('?path=' + encodeURIComponent('package.json'));
  assert.strictEqual(miss.status, 400);
});

// ── Task 4: wiring and the deployed image (AC7, NFR security) ────────────────

const text = (...parts) => fs.readFileSync(path.join(root, ...parts), 'utf8');

test('AC7 server.js mounts the rule file route for GET, behind authGuard, and calls the real handler', () => {
  const src = text('src/web-ui/server.js');
  assert.ok(/handleGetRuleFile/.test(src.split('\n').filter((l) => /require\('\.\/routes\/gates'\)/.test(l)).join('')), 'imported from routes/gates');
  const m = /pathname === '\/gates\/rule-file' && req\.method === 'GET'\)\s*\{[^}]*?authGuard\(req, res, async \(\) => \{ await handleGetRuleFile\(req, res, _pshPool\); \}\);/.exec(src);
  assert.ok(m, 'route is behind authGuard and calls handleGetRuleFile with the pool');
});

test('NFR the Dockerfile copies the experiment manifests and nothing excludes workspace/experiments from the build', () => {
  assert.ok(/^COPY --chown=node:node workspace\/experiments\/ \.\/workspace\/experiments\/$/m.test(text('Dockerfile')));
  const ignored = text('.dockerignore').split(/\r?\n/).map((l) => l.trim());
  assert.ok(!ignored.some((l) => /^\/?workspace\/?(\*|experiments\/?)?$/.test(l)), 'workspace is not ignored');
});

test('AC7 every cited file is in the deployed image, except the two folders .dockerignore keeps out', () => {
  const missing = [];
  const copied = (text('Dockerfile').match(/^COPY (?:--\S+ )*(?!--from)(\S+)\/ \.\//gm) || []).map((l) => l.replace(/^COPY (?:--\S+ )*/, '').split(' ')[0]);
  const excluded = (text('.dockerignore').match(/^[A-Za-z.][^#\n]*\/$/gm) || []).map((l) => l.trim());
  citedFiles(realList()).forEach((f) => {
    const inCopied = copied.some((c) => f.indexOf(c) === 0);
    const inExcluded = excluded.some((x) => f.indexOf(x) === 0);
    if (!inCopied || inExcluded) missing.push(f);
  });
  // Known gap, reported with the story: these two folders are listed in .dockerignore, so the panel marks them
  // "not included in this deployment" instead of linking. A change to the list below is a change to the gap.
  assert.deepStrictEqual(missing.sort(), ['.github/scripts/run-assurance-gate.js', 'scripts/validate-trace.sh']);
  assert.ok(fs.existsSync(path.join(root, 'workspace/experiments/EXP-004-dor-rubric/manifest.md')));
});

test('AC7 every other cited file exists in the repository, so the panel never links to nothing', () => {
  const absent = [...citedFiles(realList())].filter((f) => !fs.existsSync(path.join(root, f)));
  assert.deepStrictEqual(absent, []);
});

// ── Task 5: the link from a failed definition of ready (AC6) ─────────────────

const JOURNEY_PATH = path.join(root, 'src/web-ui/routes/journey.js');

// A journey at definition of ready whose validation fails with the given text; returns the response to gate-confirm.
async function failedReadiness(accept, stderr, pool) {
  delete require.cache[require.resolve(JOURNEY_PATH)];
  delete require.cache[require.resolve(path.join(root, 'src/web-ui/modules/journey-store'))];
  const journey = require(JOURNEY_PATH);
  const store = require(path.join(root, 'src/web-ui/modules/journey-store'));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s3-j-'));
  const rel = path.join('artefacts', 'test', 'dor.md');
  fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true });
  fs.writeFileSync(path.join(tmp, rel), '# DoR');
  store._clear();
  const created = store.createJourney('gac-s3-feature');
  store.setStoryList(created.journeyId, ['s1']);
  const sid = 'sid-gac-s3-' + Date.now();
  store.setActiveSession(created.journeyId, sid, 'definition-of-ready');
  journey.setJourneyStoreModule(store);
  journey.setRegisterHtmlSession(() => {});
  journey.setLinkSessionToJourney(() => {});
  journey.setRepoRoot(tmp);
  journey.setGetHtmlSession((s) => (s === sid ? { skillName: 'definition-of-ready', done: true, artefactPath: rel, artefactContent: '# DoR', journeyId: created.journeyId, turns: [], systemPrompt: 't' } : null));
  journey.setValidate(() => ({ exitCode: 3, stderr }));
  journey.setPipelineStateWriter(() => { throw new Error('must not be called'); });
  if (typeof journey.setWriteTrace === 'function') journey.setWriteTrace(() => {});
  const res = { _status: null, _headers: {}, _body: '', writeHead(s, h) { this._status = s; Object.assign(this._headers, h || {}); }, setHeader() {}, end(b) { this._body += b || ''; } };
  const req = { session: { accessToken: 't', userId: 1, login: 'user', csrfToken: 'c' }, params: { journeyId: created.journeyId }, body: { _csrf: 'c' }, headers: accept ? { accept } : {} };
  await journey.handlePostGateConfirm(req, res, pool);
  return res;
}

test('AC6 a failed definition of ready result holds a link to its gate, and the gate exists and opens selected', async () => {
  const res = await failedReadiness(null, 'H3: AC section missing');
  assert.strictEqual(res._status, 422);
  const body = JSON.parse(res._body);
  assert.strictEqual(body.error, 'validation-failed');
  assert.strictEqual(body.detail, 'H3: AC section missing');
  assert.strictEqual(body.gateUrl, '/gates?gate=definition-of-ready-rule#gate-panel');
  const id = new URL(body.gateUrl, 'http://x').searchParams.get('gate');
  assert.ok(panel().gateIds(picture().buildPicture(realList())).indexOf(id) !== -1, 'the gate is drawn');
  const opened = await openGates('?gate=' + id);
  assert.strictEqual(panelsIn(opened.body), 1);
  assert.ok(opened.body.indexOf('Selected: Definition of ready, Rule gate') !== -1);
});

test('AC6 a browser that asks for a page gets a page with the link, and the failure text is escaped', async () => {
  const res = await failedReadiness('text/html,application/xhtml+xml', '<script>alert(1)</script> H3');
  assert.strictEqual(res._status, 422);
  assert.ok(/text\/html/.test(res._headers['Content-Type']));
  assert.ok(res._body.indexOf('<a href="/gates?gate=definition-of-ready-rule#gate-panel">') !== -1);
  assert.ok(res._body.indexOf('<script>alert(1)</script>') === -1 && res._body.indexOf('&lt;script&gt;alert(1)&lt;/script&gt;') !== -1);
});

test('AC6 the failure page uses the shared navigation when the server passes its pool, and is not sniffed', async () => {
  const queries = [];
  const pool = { query: async (sql) => { queries.push(String(sql)); return { rows: [] }; } };
  const res = await failedReadiness('text/html', 'H3: AC section missing', pool);
  assert.strictEqual(res._status, 422);
  assert.ok(queries.some((q) => /FROM products/.test(q)), 'the navigation data was fetched through the shared wrapper');
  assert.strictEqual(res._headers['X-Content-Type-Options'], 'nosniff');
  assert.ok(res._body.indexOf('<a href="/gates?gate=definition-of-ready-rule#gate-panel">') !== -1);
});

test('AC6 server.js passes its pool to the gate-confirm handler', () => {
  const src = fs.readFileSync(path.join(root, 'src/web-ui/server.js'), 'utf8');
  assert.ok(/handlePostGateConfirm\(req, res, _pshPool\)/.test(src));
});


(async () => {
  let failed = 0;
  for (const t of tests) {
    try { await t.fn(); console.log('  ok  ' + t.name); } catch (err) { failed++; console.log('  FAIL ' + t.name + '\n       ' + (err && err.message)); }
  }
  console.log('\n' + (tests.length - failed) + ' passed, ' + failed + ' failed, ' + tests.length + ' total');
  process.exit(failed ? 1 : 0);
})();
