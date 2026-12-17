'use strict';

// gac-s3: the detail panel for one gate on the gates view. It shows only what governance/check-list.json says about the
// gate and the files it cites, plus old experiment results read from workspace/experiments, always labelled old.
// No reliability figure is made up: a gate with no evaluation says "Not measured".

const fs = require('fs');
const path = require('path');
const { escHtml } = require('../utils/html-shell');

const KIND_LABEL = { rule: 'Rule', ai: 'AI verdict' };
const COLLAPSE_ABOVE = 8;
const ROLE_ORDER = ['Where the rule is written', 'Evaluation criteria', 'Code that enforces it', 'CI workflow or script'];

const gateId = (stageKey, kind) => stageKey + '-' + kind;

function gateIds(picture) {
  return [].concat.apply([], picture.stages.map((s) => s.gates.map((g) => gateId(s.key, g.kind))));
}

// Looks a gate up by exact id among the gates the picture draws; anything else is not a gate.
function findGate(picture, id) {
  if (typeof id !== 'string') return null;
  for (const stage of picture.stages) {
    for (const gate of stage.gates) {
      if (gateId(stage.key, gate.kind) === id) return { stage, gate };
    }
  }
  return null;
}

const WHERE = { cli: 'command line', web: 'web', both: 'command line and web', none: 'no code' };
const whereWords = (surfaces) => 'enforced by ' + (WHERE[surfaces] || WHERE.none);

// ── Old experiment results ───────────────────────────────────────────────────

const clean = (value) => String(value || '').replace(/\*\*/g, '').trim();

function parseManifest(text) {
  const fields = {};
  text.split(/\r?\n/).forEach((line) => {
    const m = /^\|\s*([a-z_]+)\s*\|\s*(.*?)\s*\|\s*$/.exec(line);
    if (m && fields[m[1]] === undefined) fields[m[1]] = clean(m[2]);
  });
  return fields;
}

// The skill names a manifest says it swept: "/definition-of-ready, /review" gives two.
const skillsOf = (value) => String(value || '').split(',').map((s) => s.trim().replace(/^\//, '').split(/\s+/)[0]).filter(Boolean);

// Complete experiments only, read from each manifest.md. Nothing is taken from scores or prose.
function readExperiments(dir) {
  let names;
  try {
    names = fs.readdirSync(dir);
  } catch (err) {
    return [];
  }
  const found = [];
  names.forEach((name) => {
    let text;
    try {
      text = fs.readFileSync(path.join(dir, name, 'manifest.md'), 'utf8');
    } catch (err) {
      return;
    }
    const f = parseManifest(text);
    if (!/^complete\b/i.test(f.status || '') || !f.skills_swept) return;
    found.push({
      id: f.experiment_id || name, folder: name, created: f.created || '', status: f.status,
      models: f.models_compared || '', skills: skillsOf(f.skills_swept), manifest: 'workspace/experiments/' + name + '/manifest.md',
    });
  });
  return found.sort((a, b) => (a.created + a.id < b.created + b.id ? -1 : 1));
}

// ── The panel data ───────────────────────────────────────────────────────────

function buildPanel(opts) {
  const found = findGate(opts.picture, opts.id);
  if (!found) return null;
  const { stage, gate } = found;
  const byId = new Map(((opts.list && opts.list.entries) || []).map((e) => [e.id, e]));
  const checks = stage.checks.filter((c) => c.kind === gate.kind);
  // An AI gate's evaluation criteria are not checks, but their file is where the skill's scoring is written.
  const evaluations = gate.kind === 'ai' ? stage.evaluations : [];
  const raw = gate.entries.concat(checks.map((c) => c.id)).map((id) => byId.get(id)).filter(Boolean);

  const files = new Map();
  const cite = (file, role, line) => {
    if (typeof file !== 'string' || !file) return;
    if (!files.has(file)) files.set(file, { path: file, role, line: line || null });
  };
  raw.forEach((e) => e.source && cite(e.source.file, 'Where the rule is written', e.source.line));
  evaluations.map((v) => byId.get(v.id)).filter(Boolean).forEach((e) => e.source && cite(e.source.file, 'Evaluation criteria', e.source.line));
  raw.forEach((e) => {
    (e.enforcedBy || []).forEach((x) => x && cite(x.file, 'Code that enforces it', x.line));
    if (e.codeCheck) cite(e.codeCheck.file, 'Code that enforces it', e.codeCheck.line);
    if (e.ci) {
      cite(e.ci.workflow, 'CI workflow or script');
      (e.ci.evidence || []).forEach((x) => x && cite(x.file, 'CI workflow or script', x.line));
    }
  });
  const ordered = [...files.values()].sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));

  const skills = new Set([stage.key]);
  raw.concat(evaluations.map((v) => byId.get(v.id)).filter(Boolean)).forEach((e) => e.skill && skills.add(e.skill));
  const oldResults = gate.kind === 'ai'
    ? readExperiments(opts.experimentsDir || path.join(opts.repoRoot, 'workspace', 'experiments')).filter((x) => x.skills.some((s) => skills.has(s)))
    : [];

  const reach = gate.statusOnly ? 'recorded status only, ' + whereWords(gate.surfaces) : whereWords(gate.surfaces);
  return {
    id: opts.id, stageKey: stage.key, stageName: stage.name, kind: gate.kind, kindLabel: KIND_LABEL[gate.kind],
    judged: gate.kind === 'rule' ? 'Code checks this.' : 'A model judges this.',
    tests: gate.notes.filter((n, i, all) => !all.some((o, j) => j !== i && o.length >= n.length && o.indexOf(n) !== -1 && (o.length > n.length || j < i))),
    checks: checks.map((c) => ({ id: c.id, name: c.name, where: whereWords(c.surfaces), note: c.note })),
    platformDefault: 'The checks listed here, as the platform ships them: ' + reach + '.',
    reliability: {
      status: 'Not measured',
      text: 'The check list records no evaluation for this gate, so no reliability figure is shown.',
    },
    oldResults,
    files: ordered,
  };
}

// ── The HTML ─────────────────────────────────────────────────────────────────

const PANEL_CSS = [
  '.gv .gp{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;padding:20px;margin:12px 0;background:var(--surface);border:1px solid var(--accent);border-radius:12px}',
  '.gv .gp h2{font-size:16px;margin:0 0 4px}.gv .gp h3{font-size:14px;margin:12px 0 4px}',
  '.gv .gp ul{padding-left:20px;margin:4px 0}.gv .gp code{font-family:var(--mono);font-size:12px;overflow-wrap:anywhere}',
  '.gv .gp-warn{color:var(--warn);font-weight:600}',
  '.gv .gp a{color:var(--accent-ink)}.gv .gp a:focus-visible,.gv .gp-close:focus-visible{outline:3px solid var(--warn);outline-offset:2px}',
  '.gv .gp-hint{grid-column:1/-1;margin:0;color:var(--muted)}',
  '.gv .gv-notice{border:1px solid var(--warn);background:var(--warn-soft);border-radius:8px;padding:10px 14px;margin:12px 0;color:var(--ink)}',
  '.gv .gv-notice p{margin:0;color:var(--ink)}',
  '.gv a.gv-gate[aria-current="true"] .gv-rule,.gv a.gv-gate[aria-current="true"] .gv-ai{stroke:var(--accent);stroke-width:5;fill:var(--accent-soft)}',
  '@media (max-width:1099px){.gv .gp{grid-template-columns:1fr;gap:12px}}',
  '@media (max-width:768px){.gv .gp{padding:16px}}',
].join('\n');

function listOf(items, render) {
  if (!items.length) return '';
  const list = '<ul>' + items.map(render).join('') + '</ul>';
  return items.length > COLLAPSE_ABOVE ? '<details><summary>' + items.length + ' items</summary>' + list + '</details>' : list;
}

function renderFile(file, fileUrl, exists) {
  const line = file.line ? ' (cited at line ' + escHtml(file.line) + ')' : '';
  const label = '<code>' + escHtml(file.path) + '</code>';
  const open = !exists || exists(file.path) ? '<a href="' + escHtml(fileUrl(file.path)) + '">' + label + '</a>'
    : label + ' (not included in this deployment)';
  return '<li>' + open + ' <span class="gl-note">' + escHtml(file.role) + line + '</span></li>';
}

/**
 * @param {object} data  from buildPanel
 * @param {{fileUrl?: function, exists?: function}} [opts]
 */
function renderPanel(data, opts) {
  const fileUrl = (opts && opts.fileUrl) || ((f) => '/gates/rule-file?path=' + encodeURIComponent(f));
  const exists = opts && opts.exists;
  const tests = data.tests.map((t) => '<p>' + escHtml(t) + '</p>').join('');
  const checks = listOf(data.checks, (c) => '<li>' + escHtml(c.name) + ' <span class="gl-note">' + escHtml(c.where) + (c.note ? '. ' + escHtml(c.note) : '') + '</span></li>');
  const old = data.oldResults.length
    ? '<h3>Old results, not current</h3><ul>' + data.oldResults.map((r) =>
      '<li>Old result, not current: ' + escHtml(r.id) + '. Models compared: ' + escHtml(r.models || 'not recorded') + '. Created ' +
      escHtml(r.created || 'date not recorded') + '. Status: ' + escHtml(r.status) + '. Recorded in <code>' + escHtml(r.manifest) + '</code>.</li>').join('') + '</ul>'
    : '';
  return '<section id="gate-panel" role="region" aria-labelledby="gate-panel-title" tabindex="-1" data-gate="' + escHtml(data.id) + '" class="gp">' +
    '<div><h2 id="gate-panel-title">Selected: ' + escHtml(data.stageName) + ', ' + escHtml(data.kindLabel) + ' gate</h2>' +
    '<h3>What it tests</h3><p>' + escHtml(data.judged) + ' ' + escHtml(data.checks.length === 1 ? '1 check is listed for this gate.' : data.checks.length + ' checks are listed for this gate.') + '</p>' +
    tests + checks +
    '<h3>Rule files</h3>' + (data.files.length ? '<ul>' + data.files.map((f) => renderFile(f, fileUrl, exists)).join('') + '</ul>' : '<p>The check list cites no file for this gate.</p>') + '</div>' +
    '<div><h3>Platform default</h3><p>' + escHtml(data.platformDefault) + '</p>' +
    '<p>The check list records no setting an organisation can change. Editing is not built.</p></div>' +
    '<div><h3>Measured reliability</h3><p class="gp-warn">' + escHtml(data.reliability.status) + '</p><p>' + escHtml(data.reliability.text) + '</p>' + old + '</div>' +
    '<p class="gp-hint">Press Escape to close this panel. <a class="gp-close" href="/gates">Close</a></p>' +
    '</section>';
}

const NOT_FOUND = '<div class="gv-notice" role="status"><p><strong>Gate not found.</strong> No gate is selected. Choose a gate in the diagram.</p></div>';

module.exports = { gateId, gateIds, findGate, buildPanel, renderPanel, readExperiments, PANEL_CSS, NOT_FOUND };
