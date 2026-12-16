'use strict';

// gac-s2: GET /gates -- the outer and inner loop diagram and the same content as an ordered list,
// drawn from governance/check-list.json.

const fs = require('fs');
const path = require('path');

const _posthog = require('../modules/posthog-server');
const { renderShell, escHtml } = require('../utils/html-shell');
const { renderShellWithNav } = require('./products');
const { buildPicture } = require('../modules/gates-picture');
const { drawWide, drawNarrow, DIAGRAM_CSS, KIND_LABEL } = require('../modules/gates-svg');

const LIST_PATH = path.join(__dirname, '..', '..', '..', 'governance', 'check-list.json');
const COLLAPSE_ABOVE = 8;

const PAGE_CSS = [
  '.sw-main>main{padding:24px 16px}',
  '.gv{max-width:1150px;overflow-wrap:anywhere}',
  '.gv h1{font-size:20px;margin:0 0 4px}.gv h2{font-size:16px;margin:24px 0 8px}.gv h3{font-size:14px;margin:0 0 4px}',
  '.gv p{margin:4px 0;color:var(--ink-2)}',
  '.gv .gv-legend{display:flex;flex-wrap:wrap;gap:8px 20px;margin:12px 0;padding:0;list-style:none;color:var(--ink-2)}',
  '.gv .gv-legend li{display:inline-flex;align-items:center;gap:6px}',
  '.gv .gv-legend svg{width:32px;height:18px;flex:none}',
  '.gv svg.gv-narrow{display:none;max-width:480px;margin:0 auto}',
  '.gv .gl-stages{padding-left:24px}.gv .gl-stages>li{border-bottom:1px solid var(--line);padding:12px 0}',
  '.gv summary{cursor:pointer;color:var(--accent-ink)}.gv summary:focus-visible{outline:3px solid var(--warn);outline-offset:2px}',
  '.gv .gl-note{color:var(--muted)}',
  '@media (max-width:1099px){.gv svg.gv-wide{display:none}.gv svg.gv-narrow{display:block}}',
].join('\n');

const count = (n, one, many) => n + ' ' + (n === 1 ? one : many);

function enforcementInWords(entry) {
  const code = {
    both: 'command line and web refuse to proceed',
    cli: 'command line refuses to proceed',
    web: 'web refuses to proceed',
    none: 'no code refuses to proceed',
  }[entry.surfaces];
  const status = entry.surfaces !== 'none' && /recorded status only/i.test(entry.note || '') ? ' (recorded status only)' : '';
  return code + status + (entry.ci ? '; a CI job fails' : '');
}

const note = (text) => (text ? ' <span class="gl-note">' + escHtml(text) + '</span>' : '');

function entryItem(entry) {
  const warning = entry.type === 'warning' ? ' (warning, does not block)' : '';
  return '<li data-check="' + escHtml(entry.id) + '">' + escHtml(entry.name) + '. <strong>' + KIND_LABEL[entry.kind] + '</strong>' +
    warning + ': ' + escHtml(enforcementInWords(entry)) + '.' + note(entry.note) + '</li>';
}

function entryList(entries, id, one, many, tail) {
  if (!entries.length) return '';
  const list = '<ul' + (id ? ' id="' + id + '"' : '') + '>' + entries.map(entryItem).join('') + '</ul>';
  const heading = count(entries.length, one, many);
  if (entries.length > COLLAPSE_ABOVE) return '<details><summary>' + heading + '</summary>' + (tail ? '<p>' + tail + '</p>' : '') + list + '</details>';
  return '<p>' + heading + (tail ? ', ' + tail : '') + '</p>' + list;
}

function gateItem(gate) {
  const words = enforcementInWords({ surfaces: gate.surfaces, ci: gate.ci, note: gate.statusOnly ? 'recorded status only' : '' });
  const judged = gate.kind === 'rule' ? 'code checks' : 'a model judges';
  return '<li class="gl-gate"><strong>' + KIND_LABEL[gate.kind] + ' gate</strong>: ' + judged + '; ' + escHtml(words) + '.' +
    gate.notes.map(note).join('') + '</li>';
}

function stageItem(picture, stage) {
  const names = new Map(picture.stages.map((s) => [s.key, s.name]));
  const requires = picture.links.filter((l) => l.type === 'required' && l.to === stage.key).map((l) =>
    names.get(l.from) + ': ' + l.label + ' (' + (l.surfaces === 'both' ? 'command line and web' : l.surfaces === 'cli' ? 'command line only' : 'web only') + ')')
    .concat(stage.conditions.map((c) => c + ' (command line only)'));
  return '<li id="gates-stage-' + stage.key + '"><h3>' + escHtml(stage.name) + (stage.loop === 'inner' ? ' (inner loop)' : '') + '</h3>' +
    (stage.gates.length ? '<ul>' + stage.gates.map(gateItem).join('') + '</ul>' : '<p>' + escHtml(stage.noGateMark) + '</p>') +
    (requires.length ? '<p>Required first: ' + escHtml(requires.join('; ')) + '.</p>' : '') +
    (stage.undrawnGates.length ? '<p>The list also defines a gate here, not drawn because no code judges this step:</p><ul>' +
      stage.undrawnGates.map(entryItem).join('') + '</ul>' : '') +
    entryList(stage.checks, 'gates-checks-' + stage.key, 'check', 'checks') +
    entryList(stage.evaluations, null, 'evaluation criterion', 'evaluation criteria', 'scored in hand-run model sweeps, not at the gate') +
    '</li>';
}

const LEGEND = '<ul class="gv-legend" aria-label="Key">' +
  '<li><svg viewBox="0 0 32 18" aria-hidden="true"><path class="gv-ai" d="M1 9L8 1H24L31 9L24 17H8Z"/></svg>AI verdict: a model judges</li>' +
  '<li><svg viewBox="0 0 32 18" aria-hidden="true"><rect class="gv-rule" x="3" y="1" width="26" height="16"/></svg>Rule: code checks</li>' +
  '<li><svg viewBox="0 0 32 18" aria-hidden="true"><path class="gv-req" d="M0 9H32"/></svg>Solid: the code refuses the later step without the earlier one</li>' +
  '<li><svg viewBox="0 0 32 18" aria-hidden="true"><path class="gv-usual" d="M0 9H32"/></svg>Dashed: usual order, nothing in the list enforces it</li>' +
  '</ul>';

function renderGatesBody(picture) {
  const across = entryList(picture.acrossChecks, null, 'check', 'checks');
  const offLoop = picture.offLoopGates.length
    ? '<h2>Gates with no place on either loop</h2><ul>' + picture.offLoopGates.map(entryItem).join('') + '</ul>' : '';
  return '<style>' + DIAGRAM_CSS + '\n' + PAGE_CSS + '</style><div class="gv">' +
    '<h1>Two loops, and every gate on them</h1>' +
    '<p>Work goes clockwise round the outer loop, and each story goes round the inner one. At a gate a model judges, code checks, or both.</p>' +
    '<p>CLI is the command line (skills gate-advance) and CI is continuous integration. A solid line holds only where it says: ' +
    'writing state directly with bin/skills advance is not checked, and short-track work skips review.</p>' +
    LEGEND + drawWide(picture) + drawNarrow(picture) +
    '<h2>Stages in order</h2><ol class="gl-stages">' + picture.stages.map((s) => stageItem(picture, s)).join('') + '</ol>' +
    (across ? '<h2>Checks that apply across stages</h2>' + across : '') + offLoop +
    (picture.scopeNote ? '<h2>Limits of this list</h2><details><summary>What the list holds and leaves out</summary><p>' +
      escHtml(picture.scopeNote) + '</p></details>' : '') +
    '</div>';
}

function readList(listPath) {
  try {
    return JSON.parse(fs.readFileSync(listPath, 'utf8').replace(/^﻿/, ''));
  } catch (err) {
    console.error('[gates] the check list could not be read: ' + err.code);
    return null;
  }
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
  const opts = {
    title: 'Gates',
    active: 'gates',
    user: { login: session.login || '' },
    crumbs: ['Gates'],
    bodyContent: list
      ? renderGatesBody(buildPicture(list))
      : '<h1>Gates</h1><p>The list of gates and checks is not available on this server.</p>',
  };
  const html = pool ? await renderShellWithNav(pool, session.tenantId, opts) : renderShell(opts);
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
  if (list) {
    const distinctId = String(session.login || session.userId || session.tenantId || 'anonymous');
    _posthog.capture(distinctId, 'gates_view_opened', { tenant_id: session.tenantId });
  }
}

module.exports = { handleGetGates, renderGatesBody, DIAGRAM_CSS };
