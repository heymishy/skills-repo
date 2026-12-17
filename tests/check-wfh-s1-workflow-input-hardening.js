#!/usr/bin/env node
/**
 * tests/check-wfh-s1-workflow-input-hardening.js
 *
 * wfh-s1 (workflow input hardening): values taken from pull request and push
 * events, and values derived from earlier steps, reach workflow scripts
 * through environment variables instead of being substituted into script text.
 *
 *   AC1  trace-commit and assurance-gate steps set the value in env: and read the variable
 *   AC2  extracted scripts give the same outputs for ordinary values
 *   AC3  extracted scripts cope with special-character values
 *   AC4  no run: / script: text in .github/workflows/ pastes a free-text value
 *   AC6  derived values (override and resolved slug) reach their scripts through env:
 *   AC7  the node -e program gets an end-of-options marker before the branch name
 *   AC8  the widened scan reports every kind of pasted value, with an explicit allow-list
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

function isBlank(line) {
  return line.trim() === '' || /^\s*#/.test(line);
}

function unquote(v) {
  v = v.trim();
  if (v.length >= 2 && ((v[0] === '"' && v[v.length - 1] === '"') || (v[0] === "'" && v[v.length - 1] === "'"))) {
    return v.slice(1, -1);
  }
  return v;
}

/**
 * Reads the value of a key whose text after the colon is `rest`, found on line i
 * with key indent keyIndent. Handles block scalars, single and multi-line quoted
 * scalars and plain multi-line scalars. Returns { value, next } where next is the
 * index of the first unconsumed line.
 */
function readValue(lines, i, keyIndent, rest, limit) {
  rest = rest.replace(/\s+$/, '');
  if (/^[|>][+-]?\d*\s*(#.*)?$/.test(rest)) {
    const out = [];
    let j = i + 1;
    for (; j < limit; j++) {
      if (lines[j].trim() === '') { out.push(''); continue; }
      if (indentOf(lines[j]) <= keyIndent) break;
      out.push(lines[j]);
    }
    const bodyIndent = out.filter(l => l.trim() !== '').reduce((a, l) => Math.min(a, indentOf(l)), Infinity);
    return { value: out.map(l => (l.trim() === '' ? '' : l.slice(bodyIndent))).join('\n'), next: j };
  }
  if (rest[0] === '"' || rest[0] === "'") {
    const q = rest[0];
    let text = rest.slice(1);
    let j = i + 1;
    const close = (s) => {
      for (let k = 0; k < s.length; k++) {
        if (q === '"' && s[k] === '\\') { k++; continue; }
        if (q === "'" && s[k] === "'" && s[k + 1] === "'") { k++; continue; }
        if (s[k] === q) return k;
      }
      return -1;
    };
    let c = close(text);
    while (c === -1 && j < limit) {
      text += '\n' + lines[j].trim();
      j++;
      c = close(text);
    }
    return { value: c === -1 ? text : text.slice(0, c), next: j };
  }
  let value = rest;
  let j = i + 1;
  for (; j < limit; j++) {
    if (lines[j].trim() === '' || indentOf(lines[j]) <= keyIndent) break;
    value += '\n' + lines[j].trim();
  }
  return { value, next: j };
}

/** Splits the inside of a flow mapping at top-level commas (quotes and braces respected). */
function splitFlow(s) {
  const parts = [];
  let depth = 0;
  let q = null;
  let cur = '';
  for (let k = 0; k < s.length; k++) {
    const ch = s[k];
    if (q) {
      cur += ch;
      if (ch === '\\' && q === '"') { cur += s[++k] || ''; continue; }
      if (ch === q) q = null;
      continue;
    }
    if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
    if (ch === '{') depth++;
    if (ch === '}') depth--;
    if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur);
  return parts;
}

function parseFlowStep(inner, line) {
  const step = { name: '', id: '', uses: '', env: {}, with: {}, run: null, script: null, line };
  for (const part of splitFlow(inner)) {
    const m = part.match(/^\s*([A-Za-z_-]+)\s*:\s*([\s\S]*)$/);
    if (!m) continue;
    const key = m[1];
    const val = unquote(m[2]);
    if (key === 'env' || key === 'with') {
      const sub = m[2].trim().replace(/^\{/, '').replace(/\}$/, '');
      for (const p of splitFlow(sub)) {
        const mm = p.match(/^\s*([A-Za-z_-]+)\s*:\s*([\s\S]*)$/);
        if (mm) step[key][mm[1]] = unquote(mm[2]);
      }
    } else if (key === 'run') step.run = val;
    else if (key in step) step[key] = val;
  }
  if (/actions\/github-script/.test(step.uses) && step.with.script != null) step.script = step.with.script;
  return step;
}

/**
 * Returns an array of steps { name, id, uses, env, with, run, script, line }.
 * `run` is the run: text, `script` the github-script script: text (both may be null).
 */
function readSteps(text) {
  const lines = text.split(/\r?\n/);
  const steps = [];
  for (let i = 0; i < lines.length; i++) {
    const sm = lines[i].match(/^(\s*)steps:\s*$/);
    if (!sm) continue;
    const s = sm[1].length;
    let end = i + 1;
    for (; end < lines.length; end++) {
      if (isBlank(lines[end])) continue;
      const ind = indentOf(lines[end]);
      if (ind < s || (ind === s && !/^\s*- /.test(lines[end]))) break;
    }
    // item lines
    let itemIndent = -1;
    const items = [];
    for (let k = i + 1; k < end; k++) {
      if (isBlank(lines[k])) continue;
      if (itemIndent === -1) itemIndent = indentOf(lines[k]);
      if (indentOf(lines[k]) === itemIndent && /^\s*- /.test(lines[k])) items.push(k);
    }
    items.forEach((start, idx) => {
      const stop = idx + 1 < items.length ? items[idx + 1] : end;
      const first = lines[start].slice(itemIndent + 2);
      if (/^\s*\{/.test(first)) {
        // flow-style step, possibly spread over several lines
        let buf = first.trim();
        let k = start + 1;
        while (!/\}\s*$/.test(buf) && k < stop) { buf += ' ' + lines[k].trim(); k++; }
        steps.push(parseFlowStep(buf.replace(/^\{/, '').replace(/\}\s*$/, ''), start + 1));
        return;
      }
      const keyIndent = itemIndent + 2;
      const step = { name: '', id: '', uses: '', env: {}, with: {}, run: null, script: null, line: start + 1 };
      let k = start;
      while (k < stop) {
        let content;
        if (k === start) content = ' '.repeat(keyIndent) + first;
        else content = lines[k];
        if (isBlank(content) || indentOf(content) !== keyIndent) { k++; continue; }
        const km = content.trim().match(/^([A-Za-z_-]+):\s*(.*)$/);
        if (!km) { k++; continue; }
        const key = km[1];
        const rest = km[2];
        if ((key === 'env' || key === 'with') && rest.trim() === '') {
          let c = k + 1;
          while (c < stop) {
            if (isBlank(lines[c])) { c++; continue; }
            if (indentOf(lines[c]) <= keyIndent) break;
            const ci = indentOf(lines[c]);
            const cm = lines[c].trim().match(/^([A-Za-z_][A-Za-z0-9_-]*):\s*(.*)$/);
            if (!cm) { c++; continue; }
            const r = readValue(lines, c, ci, cm[2], stop);
            step[key][cm[1]] = r.value;
            c = r.next;
          }
          k = c;
          continue;
        }
        const r = readValue(lines, k, keyIndent, rest, stop);
        if (key === 'run') step.run = r.value;
        else if (key === 'name' || key === 'id' || key === 'uses') step[key] = unquote(r.value);
        k = r.next;
      }
      if (/actions\/github-script/.test(step.uses) && step.with.script != null) step.script = step.with.script;
      steps.push(step);
    });
    i = end - 1;
  }
  return steps;
}

// ---------------------------------------------------------------------------
// Scan: every expression pasted into run: or github-script script: text must
// be on the allow-list below (everything else is reported).
// ---------------------------------------------------------------------------

// Explicit allow-list: an expression is accepted in script text only when its
// reference path matches an entry. Each entry states why.
const ALLOWED = [
  { re: /^github\.(run_id|run_number|run_attempt)$/, reason: 'numeric run identifiers set by the runner' },
  { re: /^github\.(sha|event\.pull_request\.head\.sha|event\.pull_request\.base\.sha|event\.before|event\.after)$/, reason: 'hex commit ids' },
  { re: /^github\.(repository|repository_owner|repository_id)$/, reason: 'repository name set by the platform, not event text' },
  { re: /^github\.(event\.pull_request\.number|event\.number|event\.workflow_run\.id|event\.workflow_run\.run_number)$/, reason: 'numeric pull request and workflow run numbers' },
  { re: /^github\.(server_url|api_url|graphql_url|workspace|event_name|run_url)$/, reason: 'fixed platform values (urls, workspace path, event kind)' },
  { re: /^github\.token$/, reason: 'workflow token, masked, not event text' },
  { re: /^secrets\.[\w-]+$/, reason: 'stored secrets are masked and are not event text' },
  { re: /^runner\.[\w-]+$/, reason: 'runner properties set by the platform' },
  { re: /^matrix\.[\w-]+$/, reason: 'values from the workflow file own matrix definition' },
  { re: /^(vars|env)\.[\w-]+$/, reason: 'repository variables and workflow-level env set by maintainers' },
  { re: /^steps\.resolve_feature\.outputs\.slug_source$/, reason: 'fixed set (override, pr-body, branch-name, auto-resolved) written by the deriving step', file: 'assurance-gate.yml' },
  { re: /^steps\.find\.outputs\.run_id$/, reason: 'numeric: the deriving step writes String(run.id) of a workflow run', file: 'trace-commit.yml' },
];
// Expressions that never reach script text are skipped because they are not
// scanned at all: ref: inputs under with:, env: values, and if: conditions.

const REF_RE = /\b(github|steps|needs|inputs|matrix|env|vars|secrets|runner|job|jobs|strategy|context)\b((?:\.[A-Za-z0-9_*-]+|\[\s*'[^']*'\s*\]|\[\s*"[^"]*"\s*\])*)/g;

function normaliseRef(name, tail) {
  const t = tail.replace(/\[\s*['"]([^'"]*)['"]\s*\]/g, '.$1');
  return name + t;
}

function referencesOf(expr) {
  const inner = expr.replace(/^\$\{\{|\}\}$/g, '');
  const refs = [];
  let m;
  REF_RE.lastIndex = 0;
  while ((m = REF_RE.exec(inner)) !== null) refs.push(normaliseRef(m[1], m[2]));
  return refs;
}

function isAllowed(ref, file) {
  return ALLOWED.some(a => a.re.test(ref) && (!a.file || a.file === file));
}

function scriptTextsOf(step) {
  const out = [];
  if (step.run != null) out.push({ kind: 'run', text: step.run });
  if (step.script != null) out.push({ kind: 'script', text: step.script });
  return out;
}

function findPasted(text, file) {
  const found = [];
  for (const step of readSteps(text)) {
    for (const st of scriptTextsOf(step)) {
      const exprs = st.text.match(/\$\{\{[\s\S]*?\}\}/g) || [];
      for (const e of exprs) {
        const bad = referencesOf(e).filter(r => !isAllowed(r, file));
        if (bad.length) found.push({ file, step: step.name, line: step.line, kind: st.kind, expr: e, refs: bad });
      }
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
    console.log('  \u2713 ' + name);
  } catch (e) {
    failed++;
    console.log('  \u2717 ' + name + '\n      ' + String(e.message).split('\n').join('\n      '));
  }
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }
function eq(a, b, msg) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((msg || 'mismatch') + ': expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }

// ---------------------------------------------------------------------------
// Script runner: write the extracted script to a temp folder and run with bash
// ---------------------------------------------------------------------------

const SPECIAL = 'a"b $HOME `x` \'q\' $(y) ${Z} \\ line1\nline2 %s';
const SPECIAL_ONE_LINE = 'a"b $HOME `x` \'q\' $(y) ${Z} \\ line1 line2 %s';
const STEPS = {
  precheck: ['trace-commit.yml', 'Skip if trace-only commit'],
  slug: ['assurance-gate.yml', 'Derive story slug for trace'],
  feature: ['assurance-gate.yml', 'Resolve active feature for artefact collection'],
  collect: ['assurance-gate.yml', 'Collect governed artefacts'],
  comment: ['assurance-gate.yml', 'Post governed artefact chain comment'],
};

const STUB_EXTRACT = [
  "'use strict';",
  'module.exports = {',
  "  extractFeatureSlugFromBranchName: (b) => 'B:' + b,",
  '};',
  "if (require.main === module) process.stdout.write('');",
].join('\n');

function makeSandbox(stubExtract) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wfh-s1-'));
  fs.mkdirSync(path.join(dir, 'scripts'));
  fs.mkdirSync(path.join(dir, '.github'));
  if (stubExtract) fs.writeFileSync(path.join(dir, 'scripts', 'extract-pr-slug.js'), STUB_EXTRACT);
  else fs.copyFileSync(path.join(ROOT, 'scripts', 'extract-pr-slug.js'), path.join(dir, 'scripts', 'extract-pr-slug.js'));
  // stub for the collecting program: prints its arguments as JSON
  fs.writeFileSync(path.join(dir, 'scripts', 'trace-report.js'), 'process.stdout.write(JSON.stringify(process.argv.slice(2)));');
  fs.writeFileSync(path.join(dir, '.github', 'pipeline-state.json'), JSON.stringify({
    features: [{ slug: '2026-01-01-demo-feature', stage: 'definition', stories: [{ id: 'abc.1' }] }],
  }));
  return dir;
}

function runStep(key, extraEnv, opts) {
  const [file, name] = STEPS[key];
  const step = stepByName(file, name);
  const dir = makeSandbox(opts && opts.stubExtract);
  fs.writeFileSync(path.join(dir, 'step.sh'), step.run);
  const outFile = path.join(dir, 'github-output.txt');
  fs.writeFileSync(outFile, '');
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
  const f = findPasted(SAMPLE_BAD, 'sample.yml');
  eq(f.length, 2, 'findings');
  eq(f[0].step, 'Bad block');
  eq(f[1].step, 'Bad inline');
});

test('scan ignores values passed through env', () => {
  const ok = SAMPLE_BAD.split('\r\n').slice(9).join('\r\n');
  eq(findPasted('steps:\r\n' + ok, 'sample.yml').length, 0, 'findings');
});

test('scan reports quoted single-line run values', () => {
  const t = 'steps:\n  - name: Q\n    run: "echo ${{ github.event.pull_request.title }}"\n';
  eq(findPasted(t, 'sample.yml').length, 1, 'findings');
});

// ---------------------------------------------------------------------------
// AC8 samples: one sample workflow per kind of pasted value
// ---------------------------------------------------------------------------

console.log('AC8 scan samples');

function wf(stepLines) {
  return 'jobs:\n  j:\n    steps:\n' + stepLines.map(l => '      ' + l).join('\n') + '\n';
}

const MUST_REPORT = {
  'github-script script text (block)': wf([
    '- name: S', '  uses: actions/github-script@v7', '  with:', '    script: |', "      const a = '${{ steps.x.outputs.slug }}';"]),
  'github-script script text (inline quoted)': wf([
    '- name: S', '  uses: actions/github-script@v7', '  with:', '    script: "const a = \'${{ github.head_ref }}\';"']),
  'step output in run text': wf(['- name: S', '  run: echo ${{ steps.x.outputs.value }}']),
  'needs output in run text': wf(['- name: S', '  run: echo ${{ needs.build.outputs.value }}']),
  'bracket-style head_ref': wf(['- name: S', "  run: echo \"${{ github['head_ref'] }}\""]),
  'bracket-style pull request title': wf(['- name: S', "  run: echo \"${{ github.event.pull_request['title'] }}\""]),
  'bracket-style with double quotes': wf(['- name: S', '  run: echo "${{ github["head_ref"] }}"']),
  'toJSON(github.event)': wf(['- name: S', '  run: echo \'${{ toJSON(github.event) }}\'']),
  'flow-style step': wf(['- { name: S, run: "echo ${{ github.head_ref }}" }']),
  'flow-style step with a comma in the text': wf(['- { name: S, run: "echo a, ${{ github.event.pull_request.title }}, b" }']),
  'multi-line double-quoted run scalar': wf(['- name: S', '  run: "echo one', '    ${{ github.event.pull_request.body }}', '    echo two"']),
  'multi-line single-quoted run scalar': wf(['- name: S', "  run: 'echo one", '    ${{ github.event.pull_request.body }}', "    echo two'"]),
  'plain multi-line run scalar': wf(['- name: S', '  run: echo one', '    ${{ github.event.pull_request.body }}', '    two']),
  'github.actor': wf(['- name: S', '  run: echo ${{ github.actor }}']),
  'github.ref': wf(['- name: S', '  run: echo ${{ github.ref }}']),
  'github.ref_name': wf(['- name: S', '  run: echo ${{ github.ref_name }}']),
  'release body': wf(['- name: S', '  run: echo ${{ github.event.release.body }}']),
  'release name': wf(['- name: S', '  run: echo ${{ github.event.release.name }}']),
  'head commit message': wf(['- name: S', '  run: echo ${{ github.event.head_commit.message }}']),
  'workflow input': wf(['- name: S', '  run: echo ${{ inputs.value }}']),
  'expression inside a condition expression': wf(['- name: S', "  run: echo ${{ github.event_name == 'push' && github.head_ref || 'x' }}"]),
};

for (const name of Object.keys(MUST_REPORT)) {
  test('scan reports: ' + name, () => {
    const f = findPasted(MUST_REPORT[name], 'sample.yml');
    assert(f.length >= 1, 'not reported');
    assert(f[0].step === 'S' && f[0].file === 'sample.yml', 'finding names file and step');
  });
}

const MUST_NOT_REPORT = {
  'ref: input under with:': wf(['- name: S', '  uses: actions/checkout@v4', '  with:', '    ref: ${{ github.head_ref }}']),
  'env: values': wf(['- name: S', '  env:', '    A: ${{ github.head_ref }}', '    B: ${{ steps.x.outputs.slug }}', '  run: echo "$A" "$B"']),
  'github-script reading process.env': wf(['- name: S', '  uses: actions/github-script@v7', '  env:', '    SLUG: ${{ steps.x.outputs.slug }}', '  with:', '    script: |', '      const slug = process.env.SLUG;']),
  'if: condition': wf(['- name: S', '  if: github.head_ref == \'x\' && steps.a.outputs.b != \'\'', '  run: echo hi']),
  'allow-listed run id, sha, repository, run number': wf(['- name: S', '  run: echo ${{ github.run_id }} ${{ github.sha }} ${{ github.repository }} ${{ github.run_number }}']),
  'allow-listed pull request number': wf(['- name: S', '  run: echo ${{ github.event.pull_request.number }}']),
  'secret token in run text': wf(['- name: S', '  run: echo ${{ secrets.GITHUB_TOKEN }}']),
};

for (const name of Object.keys(MUST_NOT_REPORT)) {
  test('scan does not report: ' + name, () => {
    eq(findPasted(MUST_NOT_REPORT[name], 'sample.yml').length, 0, 'findings');
  });
}

test('scan accepts allow-listed step output only in its own file', () => {
  const t = wf(['- name: S', '  run: echo ${{ steps.find.outputs.run_id }}']);
  eq(findPasted(t, 'trace-commit.yml').length, 0, 'in own file');
  eq(findPasted(t, 'sample.yml').length, 1, 'elsewhere');
});

test('every allow-list entry states a reason', () => {
  assert(ALLOWED.every(a => typeof a.reason === 'string' && a.reason.length > 10), 'missing reason');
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
  assert(/- name: Collect governed artefacts\r?\n\s+id: collect\r?\n\s+if: steps\.ci_attach_cfg\.outputs\.ci_attachment == 'true' && steps\.resolve_feature\.outputs\.slug != ''\r?\n/.test(ag), 'collect step and condition');
  assert(/ref: \$\{\{ github\.head_ref \}\}/.test(ag), 'checkout ref input unchanged');
  assert(/slug_source=branch-name|slug_source=override/.test(readSteps(ag).find(s => s.name === STEPS.feature[1]).run), 'slug_source output kept');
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
  const r = runStep('feature', { HEAD_REF: 'feature/abc.1-some-thing', PR_BODY: '', FEATURE_SLUG_OVERRIDE: '' });
  eq(r.status, 0, 'exit code');
  const o = parseOutput(r.output);
  eq(o.slug, '2026-01-01-demo-feature');
  eq(o.slug_source, 'branch-name');
});

test('feature resolution from PR body is the same', () => {
  const r = runStep('feature', { HEAD_REF: 'feature/abc.1-some-thing', PR_BODY: 'see artefacts/2026-02-02-other-feature/stories/x.md', FEATURE_SLUG_OVERRIDE: '' });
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
  eq(Object.keys(parseOutput(r.output)).join(','), 'skip', 'output keys');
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
  const r = runStep('feature', { HEAD_REF: SPECIAL, PR_BODY: '', FEATURE_SLUG_OVERRIDE: '' });
  eq(r.status, 0, 'exit code');
  eq(Object.keys(parseOutput(r.output)).sort().join(','), 'slug,slug_source', 'output keys');
  eq(r.extra.join(','), '', 'extra files');
});

// ---------------------------------------------------------------------------
// AC6 derived values
// ---------------------------------------------------------------------------

console.log('AC6 derived values reach scripts through env');

test('feature step reads the override from env, not from script text', () => {
  const s = stepByName(...STEPS.feature);
  eq(s.env.FEATURE_SLUG_OVERRIDE, '${{ steps.ci_attach_cfg.outputs.feature_slug_override }}', 'env entry');
  assert(/"\$FEATURE_SLUG_OVERRIDE"|"\$\{FEATURE_SLUG_OVERRIDE\}"/.test(s.run), 'quoted variable read');
  assert(!/steps\.ci_attach_cfg/.test(s.run), 'no pasted override');
});

test('Collect governed artefacts reads the slug from env as a quoted variable', () => {
  const s = stepByName(...STEPS.collect);
  eq(s.env.FEATURE_SLUG, '${{ steps.resolve_feature.outputs.slug }}', 'env entry');
  assert(/--feature "\$FEATURE_SLUG"|--feature "\$\{FEATURE_SLUG\}"/.test(s.run), 'quoted variable read');
  assert(!/steps\.resolve_feature/.test(s.run), 'no pasted slug');
});

test('github-script step reads the slug through process.env, not the JS source', () => {
  const s = stepByName(...STEPS.comment);
  eq(s.env.FEATURE_SLUG, '${{ steps.resolve_feature.outputs.slug }}', 'env entry');
  assert(/process\.env\.FEATURE_SLUG/.test(s.script), 'reads process.env');
  assert(!/steps\.resolve_feature\.outputs\.slug\b(?!_)/.test(s.script), 'no pasted slug');
});

test('override: ordinary value gives slug and slug_source=override', () => {
  const r = runStep('feature', { HEAD_REF: 'feature/abc.1-x', PR_BODY: '', FEATURE_SLUG_OVERRIDE: 'my-override' });
  eq(r.status, 0, 'exit code');
  const o = parseOutput(r.output);
  eq(o.slug, 'my-override');
  eq(o.slug_source, 'override');
});

test('override: special characters give exit 0, expected keys, value kept, no extra file', () => {
  const r = runStep('feature', { HEAD_REF: 'feature/abc.1-x', PR_BODY: '', FEATURE_SLUG_OVERRIDE: SPECIAL_ONE_LINE });
  eq(r.status, 0, 'exit code');
  const o = parseOutput(r.output);
  eq(Object.keys(o).sort().join(','), 'slug,slug_source', 'output keys');
  eq(o.slug, SPECIAL_ONE_LINE);
  eq(r.extra.join(','), '', 'extra files');
});

test('override: special characters with a newline give exit 0 and no extra file', () => {
  const r = runStep('feature', { HEAD_REF: 'feature/abc.1-x', PR_BODY: '', FEATURE_SLUG_OVERRIDE: SPECIAL });
  eq(r.status, 0, 'exit code');
  eq(r.extra.join(','), '', 'extra files');
});

test('collect: ordinary slug is passed as one argument as before', () => {
  const r = runStep('collect', { FEATURE_SLUG: '2026-01-01-demo-feature' });
  eq(r.status, 0, 'exit code');
  eq(JSON.parse(r.stdout), ['--collect', '--feature', '2026-01-01-demo-feature']);
});

test('collect: special characters are passed as one argument, no extra file', () => {
  const r = runStep('collect', { FEATURE_SLUG: SPECIAL });
  eq(r.status, 0, 'exit code');
  eq(JSON.parse(r.stdout), ['--collect', '--feature', SPECIAL]);
  eq(r.extra.join(','), '', 'extra files');
});

function evalSlugLines(slugEnv) {
  const s = stepByName(...STEPS.comment);
  const lines = s.script.split('\n');
  const slugLine = lines.find(l => /^\s*const slug\s*=/.test(l));
  const srcLine = lines.find(l => /^\s*const slugSource\s*=/.test(l));
  assert(slugLine && srcLine, 'slug lines found');
  const src = srcLine.replace(/\$\{\{\s*steps\.resolve_feature\.outputs\.slug_source\s*\}\}/, 'branch-name');
  const body = slugLine + '\n' + src + '\nreturn { slug, slugSource };';
  return new Function('process', body)({ env: { FEATURE_SLUG: slugEnv } });
}

test('github-script: ordinary slug is read from process.env', () => {
  eq(evalSlugLines('2026-01-01-demo-feature'), { slug: '2026-01-01-demo-feature', slugSource: 'branch-name' });
});

test('github-script: special characters are read as the same value', () => {
  eq(evalSlugLines(SPECIAL).slug, SPECIAL);
});

test('github-script: an unset slug reads as an empty string', () => {
  eq(evalSlugLines(undefined).slug, '');
});

// ---------------------------------------------------------------------------
// AC7 end-of-options marker
// ---------------------------------------------------------------------------

console.log('AC7 end-of-options marker before the branch name');

test('node -e call in the feature step has -- directly before the branch name', () => {
  const s = stepByName(...STEPS.feature);
  assert(/"\s+--\s+"\$HEAD_REF"/.test(s.run), 'marker before "$HEAD_REF"');
});

test('ordinary branch name: same slug as before (stubbed lookup sees the name)', () => {
  const r = runStep('feature', { HEAD_REF: 'feature/abc.1-x', PR_BODY: '', FEATURE_SLUG_OVERRIDE: '' }, { stubExtract: true });
  eq(r.status, 0, 'exit code');
  eq(parseOutput(r.output).slug, 'B:feature/abc.1-x');
});

test('dash-leading branch name is read as the branch name', () => {
  const r = runStep('feature', { HEAD_REF: '-x y', PR_BODY: '', FEATURE_SLUG_OVERRIDE: '' }, { stubExtract: true });
  eq(r.status, 0, 'exit code');
  const o = parseOutput(r.output);
  eq(o.slug, 'B:-x y');
  eq(o.slug_source, 'branch-name');
});

// ---------------------------------------------------------------------------
// AC4 / AC8 scan of every workflow
// ---------------------------------------------------------------------------

console.log('AC4 and AC8 no workflow script text pastes a free-text value');

const files = fs.readdirSync(WF_DIR).filter(f => /\.ya?ml$/.test(f));
test('workflow files were found', () => assert(files.length > 0, 'no workflow files'));
for (const f of files) {
  test(f + ' pastes no free-text value into run: or script: text', () => {
    const found = findPasted(readWorkflow(f), f);
    assert(found.length === 0, found.map(x => x.file + ' step "' + x.step + '" line ' + x.line + ' (' + x.kind + '): ' + x.expr).join('\n'));
  });
}

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
