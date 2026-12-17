#!/usr/bin/env node
/**
 * tests/check-wfh-s1-workflow-input-hardening.js
 *
 * wfh-s1 (workflow input hardening): values taken from pull request and push
 * events reach workflow scripts through environment variables instead of being
 * substituted into script text.
 *
 *   AC1  the three steps set the value in env: and the script reads the variable
 *   AC2  extracted scripts give the same outputs for ordinary values
 *   AC3  extracted scripts cope with special-character values
 *   AC4  no run: block in .github/workflows/ pastes a free-text event value
 *        (with a self-check that the scan reports a sample that does)
 *
 * Plain Node, no YAML library: a small line-based reader of step blocks.
 *
 * Run:  node tests/check-wfh-s1-workflow-input-hardening.js
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const WF_DIR = path.join(ROOT, '.github', 'workflows');

// ---------------------------------------------------------------------------
// Line-based reader
// ---------------------------------------------------------------------------

function indentOf(line) {
  return line.length - line.trimStart().length;
}

function unquote(v) {
  v = v.trim();
  if (v.length >= 2 && ((v[0] === '"' && v[v.length - 1] === '"') || (v[0] === "'" && v[v.length - 1] === "'"))) {
    return v.slice(1, -1);
  }
  return v;
}

/**
 * Returns an array of { name, env, run, line } for every step that has a run: value.
 * env is a map KEY -> raw value text.
 */
function readSteps(text) {
  const lines = text.split(/\r?\n/);
  const steps = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(\s*)(- )?run:\s*(.*)$/);
    if (!m) continue;
    const keyIndent = m[1].length + (m[2] ? 2 : 0);
    const rest = m[3].replace(/\s+$/, '');
    let body;
    let end = i;
    if (/^[|>][+-]?\d*\s*(#.*)?$/.test(rest)) {
      const out = [];
      let j = i + 1;
      for (; j < lines.length; j++) {
        if (lines[j].trim() === '') { out.push(''); continue; }
        if (indentOf(lines[j]) <= keyIndent) break;
        out.push(lines[j]);
      }
      end = j - 1;
      const bodyIndent = out.filter(l => l.trim() !== '').reduce((a, l) => Math.min(a, indentOf(l)), Infinity);
      body = out.map(l => (l.trim() === '' ? '' : l.slice(bodyIndent))).join('\n');
    } else {
      body = unquote(rest);
    }

    // Step boundaries: the list item line at keyIndent - 2, up to the next one.
    let start = i;
    if (!m[2]) {
      for (let k = i - 1; k >= 0; k--) {
        if (lines[k].trim() === '') continue;
        if (indentOf(lines[k]) === keyIndent - 2 && /^\s*- /.test(lines[k])) { start = k; break; }
        if (indentOf(lines[k]) < keyIndent - 2) { start = k + 1; break; }
      }
    }
    let stop = lines.length;
    for (let k = end + 1; k < lines.length; k++) {
      if (lines[k].trim() === '' || /^\s*#/.test(lines[k])) continue;
      if (indentOf(lines[k]) < keyIndent) { stop = k; break; }
      if (indentOf(lines[k]) === keyIndent - 2 && /^\s*- /.test(lines[k])) { stop = k; break; }
    }

    let name = '';
    const env = {};
    for (let k = start; k < stop; k++) {
      const nm = lines[k].match(/^(\s*)(?:- )?name:\s*(.*)$/);
      if (nm && nm[1].length + (/^\s*- /.test(lines[k]) ? 2 : 0) === keyIndent) name = unquote(nm[2]);
      if (/^\s*env:\s*$/.test(lines[k]) && indentOf(lines[k]) === keyIndent) {
        for (let e = k + 1; e < stop; e++) {
          if (lines[e].trim() === '') continue;
          if (indentOf(lines[e]) <= keyIndent) break;
          const em = lines[e].match(/^\s*([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/);
          if (em) env[em[1]] = unquote(em[2]);
        }
      }
    }
    steps.push({ name, env, run: body, line: i + 1 });
  }
  return steps;
}

// Free-text event values that must not appear inside run: script text.
const PASTED = [
  /github\.head_ref/,
  /github\.base_ref/,
  /github\.ref_name/,
  /github\.event\.head_commit\.(message|author|committer)/,
  /github\.event\.commits/,
  /github\.event\.pull_request\.(title|body|head\.ref|head\.label|base\.ref|head\.repo\.(name|full_name|description))/,
  /github\.event\.(issue|comment|review|review_comment|discussion)\.(title|body)/,
  /github\.event\.workflow_run\.(head_branch|display_title|head_commit)/,
  /github\.event\.(inputs|client_payload)/,
  /github\.event\.pages/,
  /github\.event\.(ref|label\.name)\b/,
  /(^|[^\w.])inputs\.\w+/,
];

function findPasted(text) {
  const found = [];
  for (const step of readSteps(text)) {
    const exprs = step.run.match(/\$\{\{[\s\S]*?\}\}/g) || [];
    for (const e of exprs) {
      if (PASTED.some(re => re.test(e))) found.push({ step: step.name, line: step.line, expr: e });
    }
  }
  return found;
}

function readWorkflow(file) {
  return fs.readFileSync(path.join(WF_DIR, file), 'utf8');
}

function stepByName(file, name) {
  const s = readSteps(readWorkflow(file)).find(x => x.name === name);
  if (!s) throw new Error('step not found: ' + name + ' in ' + file);
  return s;
}

// ---------------------------------------------------------------------------
// Tiny runner
// ---------------------------------------------------------------------------

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  ✓ ' + name);
  } catch (e) {
    failed++;
    console.log('  ✗ ' + name + '\n      ' + String(e.message).split('\n').join('\n      '));
  }
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }
function eq(a, b, msg) { if (a !== b) throw new Error((msg || 'mismatch') + ': expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }

// ---------------------------------------------------------------------------
// Script runner: write the extracted script to a temp folder and run with bash
// ---------------------------------------------------------------------------

const SPECIAL = 'a"b $HOME `x` \'q\' $(y) ${Z} \\ line1\nline2 %s';
const STEPS = {
  precheck: ['trace-commit.yml', 'Skip if trace-only commit'],
  slug: ['assurance-gate.yml', 'Derive story slug for trace'],
  feature: ['assurance-gate.yml', 'Resolve active feature for artefact collection'],
};

function makeSandbox() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wfh-s1-'));
  fs.mkdirSync(path.join(dir, 'scripts'));
  fs.mkdirSync(path.join(dir, '.github'));
  fs.copyFileSync(path.join(ROOT, 'scripts', 'extract-pr-slug.js'), path.join(dir, 'scripts', 'extract-pr-slug.js'));
  fs.writeFileSync(path.join(dir, '.github', 'pipeline-state.json'), JSON.stringify({
    features: [{ slug: '2026-01-01-demo-feature', stage: 'definition', stories: [{ id: 'abc.1' }] }],
  }));
  return dir;
}

function runStep(key, extraEnv) {
  const [file, name] = STEPS[key];
  const step = stepByName(file, name);
  const dir = makeSandbox();
  // Simulate the runner for values that are NOT event free text (step outputs).
  const script = step.run.replace(/\$\{\{\s*steps\.[\w.]+\s*\}\}/g, '');
  fs.writeFileSync(path.join(dir, 'step.sh'), script);
  const outFile = path.join(dir, 'github-output.txt');
  fs.writeFileSync(outFile, '');
  // Environment from the step's own env: block when it is a plain event expression.
  const env = Object.assign({}, process.env, { GITHUB_OUTPUT: outFile }, extraEnv);
  const before = new Set(fs.readdirSync(dir));
  const r = spawnSync('bash', ['step.sh'], { cwd: dir, env, encoding: 'utf8', timeout: 30000 });
  const output = fs.readFileSync(outFile, 'utf8').replace(/\r/g, '');
  const after = fs.readdirSync(dir).filter(f => !before.has(f));
  fs.rmSync(dir, { recursive: true, force: true });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, output, extra: after };
}

function parseOutput(text) {
  const o = {};
  text.split('\n').filter(Boolean).forEach(l => { const i = l.indexOf('='); o[l.slice(0, i)] = l.slice(i + 1); });
  return o;
}

// ---------------------------------------------------------------------------
// Self-check of the reader and scan
// ---------------------------------------------------------------------------

console.log('wfh-s1 workflow input hardening');
console.log('Reader and scan self-check');

const SAMPLE_BAD = [
  'jobs:',
  '  j:',
  '    steps:',
  '      - name: Bad block',
  '        run: |',
  '          msg="${{ github.event.head_commit.message }}"',
  '          echo "$msg"',
  '      - name: Bad inline',
  '        run: echo "${{ github.head_ref }}"',
  '      - name: Ok',
  '        env:',
  '          M: ${{ github.event.head_commit.message }}',
  '        run: echo "$M"',
].join('\r\n');

test('reader handles CRLF, block scalars, inline values and env', () => {
  const s = readSteps(SAMPLE_BAD);
  eq(s.length, 3, 'step count');
  eq(s[0].name, 'Bad block');
  assert(s[0].run.includes('echo "$msg"'), 'block body read');
  eq(s[1].run, 'echo "${{ github.head_ref }}"', 'inline run');
  eq(s[2].env.M, '${{ github.event.head_commit.message }}', 'env value');
});

test('scan reports sample workflow that still pastes values', () => {
  const f = findPasted(SAMPLE_BAD);
  eq(f.length, 2, 'findings');
  eq(f[0].step, 'Bad block');
  eq(f[1].step, 'Bad inline');
});

test('scan ignores values passed through env', () => {
  const ok = SAMPLE_BAD.split('\r\n').slice(9).join('\r\n');
  eq(findPasted('steps:\r\n' + ok).length, 0, 'findings');
});

test('scan reports quoted single-line run values', () => {
  const t = 'steps:\n  - name: Q\n    run: "echo ${{ github.event.pull_request.title }}"\n';
  eq(findPasted(t).length, 1, 'findings');
});

// ---------------------------------------------------------------------------
// AC1
// ---------------------------------------------------------------------------

console.log('AC1 env entries and variable reads');

test('trace-commit precheck sets COMMIT_MESSAGE in env and reads it', () => {
  const s = stepByName(...STEPS.precheck);
  eq(s.env.COMMIT_MESSAGE, '${{ github.event.head_commit.message }}', 'env entry');
  assert(/"\$COMMIT_MESSAGE"|"\$\{COMMIT_MESSAGE\}"/.test(s.run), 'script reads the variable inside quotes');
  assert(!/github\.event\.head_commit\.message/.test(s.run), 'script text holds no pasted message');
});

for (const key of ['slug', 'feature']) {
  test('assurance-gate step "' + STEPS[key][1] + '" sets HEAD_REF in env and reads it', () => {
    const s = stepByName(...STEPS[key]);
    eq(s.env.HEAD_REF, '${{ github.head_ref }}', 'env entry');
    assert(/"\$HEAD_REF"|"\$\{HEAD_REF\}"/.test(s.run), 'script reads the variable inside quotes');
    assert(!/github\.head_ref/.test(s.run), 'script text holds no pasted branch name');
  });
}

test('step names, conditions and outputs ids are unchanged', () => {
  const tc = readWorkflow('trace-commit.yml');
  assert(/- name: Skip if trace-only commit\r?\n\s+id: precheck\r?\n/.test(tc), 'precheck step');
  const ag = readWorkflow('assurance-gate.yml');
  assert(/- name: Derive story slug for trace\r?\n\s+id: story_slug\r?\n/.test(ag), 'story_slug step');
  assert(/- name: Resolve active feature for artefact collection\r?\n\s+id: resolve_feature\r?\n/.test(ag), 'resolve_feature step');
  assert(/ref: \$\{\{ github\.head_ref \}\}/.test(ag), 'checkout ref input unchanged');
});

// ---------------------------------------------------------------------------
// AC2 ordinary values
// ---------------------------------------------------------------------------

console.log('AC2 ordinary values give the same outputs');

test('commit message with [post-merge] gives skip=true', () => {
  const r = runStep('precheck', { COMMIT_MESSAGE: 'chore: assurance trace [post-merge] abc123' });
  eq(r.status, 0, 'exit code');
  eq(parseOutput(r.output).skip, 'true');
});

test('commit message without [post-merge] gives skip=false', () => {
  const r = runStep('precheck', { COMMIT_MESSAGE: 'feat: something ordinary (#12)' });
  eq(r.status, 0, 'exit code');
  eq(parseOutput(r.output).skip, 'false');
});

test('branch name with a story id gives the same slug', () => {
  const r = runStep('slug', { HEAD_REF: 'feature/abc.1-some-thing' });
  eq(r.status, 0, 'exit code');
  eq(parseOutput(r.output).slug, 'abc.1');
});

test('branch name without a story id gives an empty slug', () => {
  const r = runStep('slug', { HEAD_REF: 'main' });
  eq(r.status, 0, 'exit code');
  eq(parseOutput(r.output).slug, '');
});

test('feature resolution from branch name is the same', () => {
  const r = runStep('feature', { HEAD_REF: 'feature/abc.1-some-thing', PR_BODY: '' });
  eq(r.status, 0, 'exit code');
  const o = parseOutput(r.output);
  eq(o.slug, '2026-01-01-demo-feature');
  eq(o.slug_source, 'branch-name');
});

test('feature resolution from PR body is the same', () => {
  const r = runStep('feature', { HEAD_REF: 'feature/abc.1-some-thing', PR_BODY: 'see artefacts/2026-02-02-other-feature/stories/x.md' });
  eq(r.status, 0, 'exit code');
  const o = parseOutput(r.output);
  eq(o.slug, '2026-02-02-other-feature');
  eq(o.slug_source, 'pr-body');
});

// ---------------------------------------------------------------------------
// AC3 special characters
// ---------------------------------------------------------------------------

console.log('AC3 special-character values');

test('commit message with special characters: exit 0, only expected keys, no extra file', () => {
  const r = runStep('precheck', { COMMIT_MESSAGE: SPECIAL });
  eq(r.status, 0, 'exit code');
  const keys = Object.keys(parseOutput(r.output));
  eq(keys.join(','), 'skip', 'output keys');
  eq(r.extra.join(','), '', 'extra files');
  eq(parseOutput(r.output).skip, 'false');
});

test('commit message with special characters and [post-merge] gives the same skip result as plain text', () => {
  const r = runStep('precheck', { COMMIT_MESSAGE: SPECIAL + ' [post-merge]' });
  eq(r.status, 0, 'exit code');
  eq(parseOutput(r.output).skip, 'true');
  eq(r.extra.join(','), '', 'extra files');
});

test('branch name with special characters: slug step exits 0 with only the slug key', () => {
  const r = runStep('slug', { HEAD_REF: SPECIAL });
  eq(r.status, 0, 'exit code');
  eq(Object.keys(parseOutput(r.output)).join(','), 'slug', 'output keys');
  eq(r.extra.join(','), '', 'extra files');
});

test('branch name with special characters and a story id still yields that id', () => {
  const r = runStep('slug', { HEAD_REF: 'feature/abc.1-' + SPECIAL });
  eq(r.status, 0, 'exit code');
  eq(parseOutput(r.output).slug, 'abc.1');
});

test('branch name with special characters: feature step exits 0, only expected keys, no extra file', () => {
  const r = runStep('feature', { HEAD_REF: SPECIAL, PR_BODY: '' });
  eq(r.status, 0, 'exit code');
  const keys = Object.keys(parseOutput(r.output)).sort().join(',');
  eq(keys, 'slug,slug_source', 'output keys');
  eq(r.extra.join(','), '', 'extra files');
});

// ---------------------------------------------------------------------------
// AC4 scan of every workflow
// ---------------------------------------------------------------------------

console.log('AC4 no workflow run script pastes a free-text event value');

const files = fs.readdirSync(WF_DIR).filter(f => /\.ya?ml$/.test(f));
test('workflow files were found', () => assert(files.length > 0, 'no workflow files'));
for (const f of files) {
  test(f + ' pastes no free-text event value into run: text', () => {
    const found = findPasted(readWorkflow(f));
    assert(found.length === 0, found.map(x => 'step "' + x.step + '" line ' + x.line + ': ' + x.expr).join('\n'));
  });
}

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
