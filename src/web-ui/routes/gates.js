'use strict';

// gac-s2: GET /gates -- the outer and inner loop diagram and the same content as an ordered list,
// drawn from governance/check-list.json.

const fs = require('fs');
const path = require('path');

const _posthog = require('../modules/posthog-server');
const { renderShell, escHtml } = require('../utils/html-shell');
const { renderShellWithNav } = require('./products');
const { isEffectivelyAdmin } = require('../modules/impersonation');
const _csrf = require('../middleware/csrf');
const { buildPicture } = require('../modules/gates-picture');
const { drawWide, drawNarrow, DIAGRAM_CSS, KIND_LABEL } = require('../modules/gates-svg');

const LIST_PATH = path.join(__dirname, '..', '..', '..', 'governance', 'check-list.json');
const ARTEFACTS_PATH = path.join(__dirname, '..', '..', '..', 'governance', 'inner-loop-artefacts.json');
const COLLAPSE_ABOVE = 8;

const PAGE_CSS = [
  '.sw-main>main{padding:24px 16px}',
  '.gv{max-width:1150px;overflow-wrap:anywhere}',
  '.gv h1{font-size:20px;margin:0 0 4px}.gv h2{font-size:16px;margin:24px 0 8px}.gv h3{font-size:14px;margin:0 0 4px}',
  '.gv p{margin:4px 0;color:var(--ink-2)}',
  '.gv .gv-legend{display:flex;flex-wrap:wrap;gap:8px 20px;margin:12px 0;padding:0;list-style:none;color:var(--ink-2)}',
  '.gv .gv-legend li{display:inline-flex;align-items:center;gap:6px}',
  '.gv .gv-legend svg{width:32px;height:18px;flex:none}',
  // 908px wide is 750px tall, so the loops fit a laptop screen; the smallest text stays above 11px.
  '.gv svg.gv-wide{max-width:908px;margin:0 auto}',
  '.gv svg.gv-narrow{display:none;max-width:480px;margin:0 auto}',
  '.gv .gl-stages{padding-left:24px}.gv .gl-stages>li{border-bottom:1px solid var(--line);padding:12px 0}',
  '.gv summary{cursor:pointer;color:var(--accent-ink)}.gv summary:focus-visible{outline:3px solid var(--warn);outline-offset:2px}',
  '.gv .gl-note{color:var(--muted)}',
  '@media (max-width:1099px){.gv svg.gv-wide{display:none}.gv svg.gv-narrow{display:block}}',
].join('\n');

const sentence = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const count = (n, one, many) => n + ' ' + (n === 1 ? one : many);

function enforcementInWords(entry) {
  const code = {
    both: 'command line and web refuse to proceed',
    cli: 'command line refuses to proceed',
    web: 'web refuses to proceed',
    none: 'no code refuses to proceed',
  }[entry.surfaces];
  const status = entry.surfaces !== 'none' && /recorded status only/i.test(entry.note || '') ? ' (recorded status only)' : '';
  // A CI job never makes a model's judgement; where one checks something near it, the CI note says what.
  let ci = '';
  if (entry.ci) ci = entry.kind === 'ai' ? '; no CI job makes this judgement' : entry.ciPartial ? '; a CI job checks part of it' : '; a CI job fails';
  return code + status + ci;
}

const note = (text) => (text ? ' <span class="gl-note">' + escHtml(text) + '</span>' : '');
const ciNote = (text) => (text ? note('CI: ' + text) : '');
const kindLabel = (kind) => KIND_LABEL[kind] || 'Kind not recorded';

function entryItem(entry) {
  const warning = entry.type === 'warning' ? ' (warning, does not block)' : '';
  return '<li data-check="' + escHtml(entry.id) + '">' + escHtml(entry.name) + '. <strong>' + kindLabel(entry.kind) + '</strong>' +
    warning + ': ' + escHtml(enforcementInWords(entry)) + '.' + note(entry.note) + ciNote(entry.ciNote) + '</li>';
}

function entryList(entries, id, one, many, tail) {
  if (!entries.length) return '';
  const list = '<ul' + (id ? ' id="' + id + '"' : '') + '>' + entries.map(entryItem).join('') + '</ul>';
  const heading = count(entries.length, one, many);
  if (entries.length > COLLAPSE_ABOVE) return '<details><summary>' + heading + '</summary>' + (tail ? '<p>' + sentence(tail) + '</p>' : '') + list + '</details>';
  return '<p>' + heading + (tail ? ', ' + tail : '') + '</p>' + list;
}

function gateItem(gate) {
  const words = enforcementInWords({
    kind: gate.kind, surfaces: gate.surfaces, ci: gate.ci, ciPartial: gate.ciLimits.length > 0, note: gate.statusOnly ? 'recorded status only' : '',
  });
  const judged = gate.kind === 'rule' ? 'code checks' : 'a model judges';
  return '<li class="gl-gate"><strong>' + kindLabel(gate.kind) + ' gate</strong>: ' + judged + '; ' + escHtml(words) + '.' +
    gate.notes.map(note).join('') + gate.ciNotes.map(ciNote).join('') + '</li>';
}

function stageItem(picture, stage) {
  const names = new Map(picture.stages.map((s) => [s.key, s.name]));
  const requires = picture.links.filter((l) => l.type === 'required' && l.to === stage.key).map((l) =>
    '<li>' + escHtml(names.get(l.from) + ': ' + l.lines[0] + ' (' + l.lines[1] + '). ' + l.detail + '.') + '</li>')
    .concat(stage.conditions.map((c) => '<li>' + escHtml(c + ' (command line only).') + '</li>'));
  return '<li id="gates-stage-' + stage.key + '"><h3>' + escHtml(stage.name) + (stage.loop === 'inner' ? ' (inner loop)' : '') + '</h3>' +
    (stage.gates.length ? '<ul>' + stage.gates.map(gateItem).join('') + '</ul>' : '<p>' + escHtml(sentence(stage.noGateMark)) + '</p>') +
    (requires.length ? '<p>Required first:</p><ul>' + requires.join('') + '</ul>' : '') +
    stage.notes.map((n) => '<p>' + escHtml(n) + '</p>').join('') +
    (stage.undrawnGates.length ? '<p>The list also defines a gate here, not drawn because no code judges this step:</p><ul>' +
      stage.undrawnGates.map(entryItem).join('') + '</ul>' : '') +
    entryList(stage.checks, 'gates-checks-' + stage.key, 'check', 'checks') +
    entryList(stage.evaluations, null, 'evaluation criterion', 'evaluation criteria', 'scored in hand-run model sweeps, not at the gate') +
    '</li>';
}

const LEGEND = '<ul class="gv-legend" aria-label="Key">' +
  '<li><svg viewBox="0 0 32 18" aria-hidden="true"><path class="gv-ai" d="M1 9L8 1H24L31 9L24 17H8Z"/></svg>AI verdict: a model judges</li>' +
  '<li><svg viewBox="0 0 32 18" aria-hidden="true"><rect class="gv-rule" x="3" y="1" width="26" height="16"/></svg>Rule: code checks</li>' +
  '<li><svg viewBox="0 0 32 18" aria-hidden="true"><path class="gv-req" d="M0 9H32"/></svg>Solid: code refuses the later step, only as the words on the line say</li>' +
  '<li><svg viewBox="0 0 32 18" aria-hidden="true"><path class="gv-usual" d="M0 9H32"/></svg>Dashed: usual order, not drawn as enforced</li>' +
  '<li>Work goes clockwise round the outer loop, and each story round the inner one</li>' +
  '<li>CLI: command line. Part CI: a CI job checks only some of it; the limits are in the list below</li>' +
  '</ul>';

// What the diagram leaves out, and the ways round what it draws. Each claim is proved in tests/check-gac-s2-gates-view.js.
function limits(picture) {
  const off = picture.offLoopGates.filter((g) => g.type === 'gate').map((g) => g.name);
  const undrawn = picture.stages.filter((s) => s.undrawnGates.length).map((s) => s.name);
  const items = [
    'Written instructions have been read for checks in these skills only: ' + (picture.auditedSkills.join(', ') || 'none') + '.',
    (off.length ? 'Not on the loops: ' + off.join(', ') + ' (listed below). ' : '') +
      (undrawn.length ? 'Defined in the list but not drawn as gates: ' + undrawn.join(', ') + '.' : ''),
    'The solid lines from Review and Definition of ready read only what the state file records, and hold on the command line only. ' +
      'The line from Test plan looks for the test plan file, only when the readiness file names the story; on the command line, ' +
      'gate-advance also wants a recorded test plan status, of any value.',
    'The command gate-advance writes only the fields of the gate named, plus stage, health, blocker and date. Except at branch ' +
      'complete, it does not check that the file belongs to the story. So once a gate\'s own order check is met, it can still record ' +
      'a test plan status (test plan gate) or sign-off (definition of ready gate, which passes a readiness file that names no story). ' +
      'The branch complete gate can record the pull request as merged when nothing was merged.',
    'Confirming definition of ready in the web runs the readiness checks but no order check, records sign-off, and records the ' +
      'stage branch-complete without calling the branch complete gate.',
    'The command bin/skills advance writes any field or stage with no gate check, including review status and short-track.',
    'The order check is skipped when the story is not found in the state file, and short-track work skips review.',
    'Nothing checks that verification was run: the branch complete gate reads the verify status written in its own record.',
  ];
  return '<h2>Limits</h2><ul>' + items.filter(Boolean).map((t) => '<li>' + escHtml(t) + '</li>').join('') + '</ul>';
}

function renderGatesBody(picture) {
  const across = entryList(picture.acrossChecks, null, 'check', 'checks');
  const offLoop = picture.offLoopGates.length
    ? '<h2>Gates with no place on either loop</h2><ul>' + picture.offLoopGates.map(entryItem).join('') + '</ul>' : '';
  return '<style>' + DIAGRAM_CSS + '\n' + PAGE_CSS + '</style><div class="gv">' +
    '<h1>Two loops, and the gates recorded on them</h1>' +
    '<p><strong>This list is not complete.</strong> Continuous integration (CI) jobs that run tests, lint, the build and end-to-end ' +
    'tests are not included, and the records behind the solid lines can be written without passing the step before. ' +
    'See Limits, below the diagram.</p>' +
    LEGEND + drawWide(picture) + drawNarrow(picture) +
    limits(picture) +
    '<h2>Stages in order</h2><ol class="gl-stages">' + picture.stages.map((s) => stageItem(picture, s)).join('') + '</ol>' +
    (across ? '<h2>Checks that apply across stages</h2>' + across : '') + offLoop +
    (picture.scopeNote ? '<h2>What the list file says it holds</h2><p>' + escHtml(picture.scopeNote) + '</p>' : '') +
    '</div>';
}

function readList(listPath) {
  try {
    return JSON.parse(fs.readFileSync(listPath, 'utf8').replace(/^﻿/, ''));
  } catch (err) {
    console.error('[gates] ' + path.basename(listPath) + ' could not be read: ' + err.code);
    return null;
  }
}

// What the branch complete gate asks for, read from the file the gate itself reads.
function artefactNames() {
  const file = readList(ARTEFACTS_PATH);
  return ((file && file.artefacts) || []).map((a) => a.name);
}

/**
 * GET /gates (behind authGuard).
 * @param {object} req
 * @param {object} res
 * @param {object|null} pool  - database pool for the sidebar's product list
 * @param {{listPath?: string}} [deps]
 */
async function handleGetGates(req, res, pool, deps) {
  const session = req.session || {};
  const list = readList((deps && deps.listPath) || LIST_PATH);
  const imp = session.impersonation;
  const opts = {
    title: 'Gates',
    active: 'gates',
    user: { login: session.login || '' },
    crumbs: ['Gates'],
    isAdmin: !!isEffectivelyAdmin(session),
    impersonation: (imp && imp.active && imp.target)
      ? { active: true, targetLogin: imp.target.login, targetTenantId: imp.target.tenantId, csrfToken: await _csrf.generateCsrfToken(req) }
      : null,
    bodyContent: list
      ? renderGatesBody(buildPicture(list, artefactNames()))
      : '<h1>Gates</h1><p>The list of gates and checks is not available on this server.</p>',
  };
  let html = null;
  if (pool) {
    try {
      html = await renderShellWithNav(pool, session.tenantId, opts);
    } catch (err) {
      // The page does not depend on the product list: serve it without the sidebar's products.
      console.error('[gates] the sidebar products could not be read: ' + err.message);
    }
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html || renderShell(opts));
  if (list) {
    const distinctId = String(session.login || session.userId || session.tenantId || 'anonymous');
    _posthog.capture(distinctId, 'gates_view_opened', { tenant_id: session.tenantId }, { company: session.tenantId });
  }
}

module.exports = { handleGetGates, renderGatesBody, escapeText: escHtml, DIAGRAM_CSS };
