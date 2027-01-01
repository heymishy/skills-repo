'use strict';

// gac-s2: GET /gates -- the outer and inner loop diagram and the same content as an ordered list,
// drawn from governance/check-list.json.
// gac-s3: ?gate=<id> selects a gate and shows its panel; GET /gates/rule-file shows a rule file the list cites.

const fs = require('fs');
const path = require('path');

const _posthog = require('../modules/posthog-server');
const { renderShell, escHtml } = require('../utils/html-shell');
const { renderShellWithNav } = require('./products');
const { isOperator } = require('../modules/platform-operator'); // pas-s1
const _csrf = require('../middleware/csrf');
const { buildPicture } = require('../modules/gates-picture');
const { drawWide, drawNarrow, drawMarkKey, DIAGRAM_CSS, MARK_CSS, KIND_LABEL } = require('../modules/gates-svg');
const { gateId, buildPanel, renderPanel, PANEL_CSS, NOT_FOUND } = require('../modules/gates-panel');
const { createRuleFileReader } = require('../modules/rule-file-reader');
const _tenantRules = require('../modules/tenant-rules');
const { refreshTenantRules } = _tenantRules;
const _nonViewer = require('../middleware/require-non-viewer');
const { listProductsWithRepoForTenant, getProductRepoForTenant } = require('../modules/product-repo');
const { renderNotices, NOTICE_CSS } = require('../modules/gates-rule-notices');
const _viewMemo = require('../modules/tenant-rules-view-memo');
const { buildSettingsView, SETTINGS_CSS } = require('../modules/gates-settings');
const { renderDeclaredGuards } = require('../modules/gates-declared-ci');
const { loadPlatformFloors } = require('../../enforcement/platform-floors');
const _gateResults = require('../modules/gate-check-results');
const _journeyStore = require('../modules/journey-store');
const { buildWorkStatus, renderWorkStatus, renderStageResults } = require('../modules/work-status');
const _results = require('../modules/gates-results');
const _proposals = require('../modules/rule-file-proposals'); // gac-s11b
const { buildProposalsBlock } = require('../modules/gates-proposals'); // gac-s11b
const _repoWork = require('../modules/repo-work'); // gac-s17b

const LIST_PATH = path.join(__dirname, '..', '..', '..', 'governance', 'check-list.json');
const REPO_ROOT = path.join(__dirname, '..', '..', '..');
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

function stageItem(picture, stage, guards) {
  const names = new Map(picture.stages.map((s) => [s.key, s.name]));
  const requires = picture.links.filter((l) => l.type === 'required' && l.to === stage.key).map((l) =>
    '<li>' + escHtml(names.get(l.from) + ': ' + l.lines[0] + ' (' + l.lines[1] + '). ' + l.detail + '.') + '</li>')
    .concat(stage.conditions.map((c) => '<li>' + escHtml(c + ' (command line only).') + '</li>'));
  return '<li id="gates-stage-' + stage.key + '"><h3>' + escHtml(stage.name) + (stage.loop === 'inner' ? ' (inner loop)' : '') + '</h3>' +
    ((guards && guards[stage.key]) || '') +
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
    'The command gate-advance writes the fields of the gate named, plus stage, health, blocker and date, and, when the gate passes, the record of its checks (gateChecks). Except at branch ' +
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

// Each gate in the diagram opens its own address, so a gate can be linked to; the selected one is marked.
// gac-s5b: `base` is the page the gate addresses belong to ('/gates' unless a piece of work is shown).
function linkGates(svg, selectedId, base) {
  const page = base || '/gates';
  return svg.replace(/<a class="gv-gate" href="#gates-stage-([a-z-]+)" data-stage="\1" data-kind="(rule|ai)"/g, (all, stage, kind) => {
    const id = gateId(stage, kind);
    return '<a class="gv-gate" href="' + page + '?gate=' + id + '#gate-panel" data-gate="' + id + '"' + (id === selectedId ? ' aria-current="true"' : '') +
      ' data-stage="' + stage + '" data-kind="' + kind + '"';
  });
}

// Escape closes the panel and puts focus back on the gate that opened it (the one of the two diagrams that is showing).
// gac-s5b: the address it puts back is a parameter; with the default the script is the one the gates view has always had.
function panelScript(back) {
  const to = typeof back === 'string' && /^\/[A-Za-z0-9_%\/-]*$/.test(back) ? back : '/gates';
  return '<script>(function(){' +
  "var p=document.getElementById('gate-panel');" +
  "if(p&&location.hash==='#gate-panel')p.focus();" +
  "document.addEventListener('keydown',function(e){" +
  "if(e.key!=='Escape')return;var panel=document.getElementById('gate-panel');if(!panel)return;" +
  "var id=panel.getAttribute('data-gate');panel.parentNode.removeChild(panel);" +
  "if(window.history&&history.replaceState)history.replaceState(null,'','" + to + "');" +
  "var links=document.querySelectorAll('a.gv-gate[data-gate]'),target=null;" +
  "for(var i=0;i<links.length;i++){if(links[i].getAttribute('data-gate')===id){links[i].removeAttribute('aria-current');if(links[i].getClientRects().length)target=links[i];}}" +
  "if(target)target.focus();});" +
  '})();</script>';
}
const PANEL_SCRIPT = panelScript('/gates');

function renderGatesBody(picture, view) {
  view = view || {};
  const guards = renderDeclaredGuards(view.rules); // gac-s13: the `Declared guard` lines, only in state file
  const across = entryList(picture.acrossChecks, null, 'check', 'checks');
  const offLoop = picture.offLoopGates.length
    ? '<h2>Gates with no place on either loop</h2><ul>' + picture.offLoopGates.map(entryItem).join('') + '</ul>' : '';
  return '<style>' + DIAGRAM_CSS + '\n' + PAGE_CSS + '\n' + PANEL_CSS + '\n' + NOTICE_CSS + '\n' + SETTINGS_CSS + '</style><div class="gv">' +
    '<h1>Two loops, and the gates recorded on them</h1>' +
    '<p><strong>This list is not complete.</strong> Continuous integration (CI) jobs that run tests, lint, the build and end-to-end ' +
    'tests are not included, and the records behind the solid lines can be written without passing the step before. ' +
    'See Limits, below the diagram.</p>' +
    '<p><a href="/gates/results">Recorded check results</a></p>' + (view.repoWorkLink || '') +
    (view.notices || '') + (view.settings || '') + LEGEND + linkGates(drawWide(picture), view.selectedId) + linkGates(drawNarrow(picture), view.selectedId) +
    (view.notFound ? NOT_FOUND : '') + (view.panelHtml || '') +
    limits(picture) +
    '<h2>Stages in order</h2><ol class="gl-stages">' + picture.stages.map((s) => stageItem(picture, s, guards)).join('') + '</ol>' +
    (across ? '<h2>Checks that apply across stages</h2>' + across : '') + offLoop +
    (picture.scopeNote ? '<h2>What the list file says it holds</h2><p>' + escHtml(picture.scopeNote) + '</p>' : '') +
    '</div>' + PANEL_SCRIPT;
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

// The query value of one parameter, or undefined; a repeated parameter is not a single value.
function queryValue(req, name) {
  let value;
  if (req.query && Object.prototype.hasOwnProperty.call(req.query, name)) value = req.query[name];
  else {
    try {
      const all = new URL(req.url || '/', 'http://localhost').searchParams.getAll(name);
      value = all.length ? all[all.length - 1] : undefined;
    } catch (err) {
      value = undefined;
    }
  }
  return value;
}

/**
 * gac-s5b: the body of the status page of one piece of work: the marked pictures with their key, the panel of the selected gate (with this
 * work's recorded results for that stage under it) or the gate-not-found notice, then the ordered list of gac-s5a.
 * @param {object} picture  - from buildPicture
 * @param {object} status   - from buildWorkStatus
 * @param {{journeyId: string, selectedId?: string, selectedStageKey?: string, panelHtml?: string, notFound?: boolean}} view
 */
function renderWorkBody(picture, status, view) {
  view = view || {};
  const base = '/gates/work/' + encodeURIComponent(view.journeyId);
  const results = view.panelHtml ? renderStageResults(status.stages.find((st) => st.key === view.selectedStageKey)) : '';
  const panel = view.panelHtml ? view.panelHtml.replace('href="/gates">Close</a>', 'href="' + escHtml(base) + '">Close</a>') + results : '';
  // The list below carries data-stage for each stage; the pictures use another name so that each stage is found once on the page.
  const drawn = (svg) => linkGates(svg, view.selectedId, base).replace(/ data-stage="/g, ' data-picture-stage="');
  const pictures = '<style>' + DIAGRAM_CSS + '\n' + PAGE_CSS + '\n' + PANEL_CSS + '\n' + MARK_CSS + '</style><div class="gv" data-work-picture>' +
    '<h2>Where this work is on the two loops</h2>' +
    '<p>Each stage is marked with its state, as a shape and in words. The list below the pictures says the same, stage by stage.</p>' +
    drawMarkKey() + LEGEND + drawn(drawWide(picture, status)) + drawn(drawNarrow(picture, status)) +
    (view.notFound ? NOT_FOUND : '') + panel + '</div>' + panelScript(base);
  return renderWorkStatus(status, { beforeList: pictures });
}

async function shellOptions(req, session, pool, title, crumbs, bodyContent) {
  const imp = session.impersonation;
  return {
    title,
    active: 'gates',
    user: { login: session.login || '' },
    crumbs,
    isAdmin: isOperator(session), // pas-s1: gates the platform menu entries
    impersonation: (imp && imp.active && imp.target)
      ? { active: true, targetLogin: imp.target.login, targetTenantId: imp.target.tenantId, csrfToken: await _csrf.generateCsrfToken(req) }
      : null,
    bodyContent,
  };
}

async function sendPage(req, res, pool, status, opts) {
  let html = null;
  if (pool) {
    try {
      html = await renderShellWithNav(pool, (req.session || {}).tenantId, opts);
    } catch (err) {
      // The page does not depend on the product list: serve it without the sidebar's products.
      console.error('[gates] the sidebar products could not be read: ' + err.message);
    }
  }
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
  res.end(html || renderShell(opts));
}

const ruleFileUrl = (file) => '/gates/rule-file?path=' + encodeURIComponent(file);

/**
 * GET /gates (behind authGuard). With ?gate=<id> that gate is selected and its panel shown.
 * @param {object} req
 * @param {object} res
 * @param {object|null} pool  - database pool for the sidebar's product list
 * @param {{listPath?: string, repoRoot?: string, experimentsDir?: string}} [deps]
 */
async function handleGetGates(req, res, pool, deps) {
  const session = req.session || {};
  let notices = '';
  let chosen = null;
  let rules = null;
  let proposalsRead = null;
  if (pool) {
    chosen = await chooseProduct(req, res, pool, session);
    if (chosen.answered) return;
    proposalsRead = startProposals(session, chosen); // gac-s11b: runs beside the rule file read
    const built = await buildNotices(req, pool, session, deps, chosen);
    notices = built.html;
    rules = built.rules;
  }
  const repoRoot = (deps && deps.repoRoot) || REPO_ROOT;
  const list = readList((deps && deps.listPath) || LIST_PATH);
  let body;
  if (list) {
    const picture = buildPicture(list, artefactNames());
    const platformBox = {};
    const settingsHtml = await buildSettingsHtml(session, deps, chosen, rules, platformBox);
    const view = { notices, rules, settings: settingsHtml + (await buildProposalsHtml(proposalsRead, rules, platformBox)) };
    // gac-s17b: one link to the work in the connected repository, only for a product that has one.
    if (chosen && chosen.current && chosen.hasRepo) view.repoWorkLink = '<p><a href="' + escHtml(_repoWork.listAddress(chosen.current.product_id)) + '">Work in the connected repository</a></p>';
    const asked = queryValue(req, 'gate');
    if (asked !== undefined) {
      const data = buildPanel({ list, picture, id: asked, repoRoot, experimentsDir: deps && deps.experimentsDir, evidence: deps && deps.evidence, now: deps && deps.now });
      if (data) {
        const reader = createRuleFileReader({ repoRoot, list });
        view.selectedId = data.id;
        view.panelHtml = renderPanel(data, { fileUrl: ruleFileUrl, exists: reader.exists });
      } else {
        view.notFound = true;
      }
    }
    body = renderGatesBody(picture, view);
  } else {
    body = '<h1>Gates</h1><p>The list of gates and checks is not available on this server.</p>';
  }
  await sendPage(req, res, pool, 200, await shellOptions(req, session, pool, 'Gates', ['Gates'], body));
  if (list) {
    const distinctId = String(session.login || session.userId || session.tenantId || 'anonymous');
    _posthog.capture(distinctId, 'gates_view_opened', { tenant_id: session.tenantId }, { company: session.tenantId });
  }
}

// Every value of one query parameter, as a list (a repeated parameter has several), from req.query or else the address.
function paramValues(req, name) {
  if (req.query && Object.prototype.hasOwnProperty.call(req.query, name)) return [].concat(req.query[name]);
  try {
    return new URL(req.url || '/', 'http://localhost').searchParams.getAll(name);
  } catch (err) {
    return [];
  }
}

/**
 * GET /gates/results (gac-s20, behind authGuard). Read only. Without a parameter it lists the organisation's features, 25 a page; with
 * ?feature=<name> it lists that feature's recorded rows, 50 a page, newest first. The organisation is only ever the session's own.
 * Each request issues one SELECT that reads one row more than it shows, which says whether a next page exists.
 */
async function handleGetGateResults(req, res, pool) {
  const session = req.session || {};
  const asked = paramValues(req, 'feature');
  if (asked.length > 1 || (asked.length === 1 && (typeof asked[0] !== 'string' || asked[0] === '' || asked[0].length > 200))) {
    notFoundText(res);
    return;
  }
  const feature = asked.length ? asked[0] : null;
  const pages = paramValues(req, 'page');
  const page = pages.length === 1 ? _results.parsePage(pages[0]) : 1;
  const size = feature === null ? _results.FEATURE_PAGE_SIZE : _results.ROW_PAGE_SIZE;
  const kind = feature === null ? 'list' : 'feature';
  let body;
  try {
    let rows = [];
    if (session.tenantId) {
      const window = { limit: size + 1, offset: (page - 1) * size };
      rows = feature === null
        ? await _gateResults.listFeatureSummaries(session.tenantId, window)
        : await _gateResults.readResultsPage(session.tenantId, feature, window);
    }
    const shown = rows.slice(0, size);
    if (!shown.length) body = _results.renderEmpty(kind, page, feature);
    else if (feature === null) body = _results.renderFeatureList({ features: shown, page, hasNext: rows.length > size });
    else body = _results.renderFeatureRows({ feature, rows: shown, page, hasNext: rows.length > size });
  } catch (err) {
    // No row data, statement or message is logged or shown.
    console.error('[gates] recorded results could not be read: ' + ((err && err.code) || 'error'));
    body = _results.renderUnreadable();
  }
  await sendPage(req, res, pool, 200, await shellOptions(req, session, pool, 'Recorded check results', ['Gates', 'Recorded check results'], body));
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The product parameter: a string, or an array when the parameter is repeated (never a single value), or undefined.
function productParam(req) {
  if (req.query && Object.prototype.hasOwnProperty.call(req.query, 'product')) return req.query.product;
  try {
    const all = new URL(req.url || '/', 'http://localhost').searchParams.getAll('product');
    return all.length > 1 ? all : all[0];
  } catch (err) {
    return undefined;
  }
}

function notFoundText(res) {
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
  res.end('Not found');
}

// Which product the view shows (gac-s10b2b1). A value that is not a UUID is a 404 before any query; a UUID that is not a product of
// this person's own tenant is a 404 before any resolver call. With no parameter, the first product by name with a connected repository.
async function chooseProduct(req, res, pool, session, listFn) {
  const asked = productParam(req);
  if (asked !== undefined && !(typeof asked === 'string' && UUID_PATTERN.test(asked))) { notFoundText(res); return { answered: true }; }
  let products;
  try {
    products = await (listFn || listProductsWithRepoForTenant)(pool, session.tenantId);
  } catch (err) {
    console.error('[gates] the product list could not be read: ' + err.message);
    return { answered: false, failed: true, products: [] };
  }
  const hasRepo = (p) => !!(p.repo_owner && p.repo_name);
  let current;
  if (asked !== undefined) {
    current = products.find((p) => p.product_id === asked);
    if (!current) { notFoundText(res); return { answered: true }; }
  } else {
    current = products.find(hasRepo);
  }
  return { answered: false, products, current, hasRepo: current ? hasRepo(current) : false };
}

// The view's time limit on the resolver (gac-s10b2b2): the merged resolver only hands its 1500 millisecond deadline to the reader, so a
// reader that never answers would otherwise hold the page. A lost race is class timeout; a late answer is ignored.
const DEFAULT_RESOLVE_TIMEOUT_MS = 1700;
const LOST_RACE = Symbol('lost-race');

// The one place the resolver is called, so the time limit wraps one place. The viewer's own token, never a colleague's.
async function readRulesForView(req, pool, productId, deps) {
  const session = req.session || {};
  const resolveTenantRules = (deps && deps.resolveTenantRules) || _tenantRules.resolveTenantRules;
  const limit = deps && Number.isFinite(deps.resolveTimeoutMs) && deps.resolveTimeoutMs > 0 ? deps.resolveTimeoutMs : DEFAULT_RESOLVE_TIMEOUT_MS;
  const setTimer = (deps && typeof deps.setTimer === 'function') ? deps.setTimer : setTimeout;
  const clearTimer = (deps && typeof deps.clearTimer === 'function') ? deps.clearTimer : clearTimeout;
  // `read` never rejects, so an answer that arrives after the race is lost is ignored and cannot become an unhandled rejection.
  const read = (async () => {
    try {
      return await resolveTenantRules({ journeyTenantId: null, sessionTenantId: session.tenantId || null, productId, pool, token: session.accessToken, login: session.login });
    } catch (err) {
      return { state: 'unreadable', class: 'lookup-failed' };
    }
  })();
  let handle;
  const lost = new Promise((resolve) => { handle = setTimer(() => resolve(LOST_RACE), limit); });
  try {
    const out = await Promise.race([read, lost]);
    return out === LOST_RACE ? { state: 'unreadable', class: 'timeout' } : out;
  } finally {
    clearTimer(handle);
  }
}

async function mayShowControl(req, deps) {
  try {
    return (await ((deps && deps.mayConfirm) || _nonViewer.mayConfirm)(req)) === true;
  } catch (err) {
    return false;
  }
}

async function buildNotices(req, pool, session, deps, chosen) {
  // The product list could not be read: the notice and the settings block both say the organisation's file is not in force.
  if (chosen.failed) { const failed = { state: 'unreadable', class: 'lookup-failed' }; return { html: renderNotices({ rules: failed }), rules: failed }; }
  const refreshValue = queryValue(req, 'refresh');
  const classValue = queryValue(req, 'class');
  const base = {
    products: chosen.products, currentId: chosen.current && chosen.current.product_id,
    productHref: chosen.current ? '/products/' + encodeURIComponent(chosen.current.product_id) : '/products',
    refresh: typeof refreshValue === 'string' ? refreshValue : undefined,
    cls: typeof classValue === 'string' && REFRESH_CLASSES.has(classValue) ? classValue : 'fetch-failed',
  };
  if (!chosen.current || !chosen.hasRepo) return { html: renderNotices(Object.assign(base, { noRepository: true })), rules: null };
  // gac-s10b2b2: an unreadable result is remembered for 10 seconds for this person and product (the view only; never the confirm path).
  const remembered = _viewMemo.get(session.tenantId, chosen.current.product_id, session.login);
  let rules;
  if (remembered) {
    rules = { state: 'unreadable', class: remembered, reason: null };
  } else {
    rules = await readRulesForView(req, pool, chosen.current.product_id, deps);
    if (rules && rules.state === 'unreadable') _viewMemo.set(session.tenantId, chosen.current.product_id, session.login, rules.class);
  }
  // gac-s10c4b: an answer that is not an object (a resolver that returned nothing or text) is an unreadable file, for the notice and the settings alike.
  if (!rules || typeof rules !== 'object' || Array.isArray(rules)) rules = { state: 'unreadable', class: 'fetch-failed', reason: null };
  // gac-s10c4b: the test mode answer exists only in test mode; anywhere else it is an unreadable file (after the memo, which never holds it).
  if (rules && rules.state === 'not-read-test-mode' && process.env.NODE_ENV !== 'test') rules = { state: 'unreadable', class: 'fetch-failed', reason: null };
  let control = null;
  if (await mayShowControl(req, deps)) {
    try { control = _csrf.csrfField(await _csrf.generateCsrfToken(req)); } catch (err) { control = null; }
  }
  // The same resolved object also feeds the settings block: one resolver call per page (gac-s10c4a).
  return { html: renderNotices(Object.assign(base, { rules, control })), rules };
}

// The settings block (gac-s10c4a). The Platform column comes from loadPlatformFloors, the organisation column from the one resolved
// object of this page, and the hash line from the last recorded row for this tenant and product. The hash seam defaults to the real
// exported function, looked up when the request is served so a store wired later is seen. A failed query shows its fallback line.
async function buildSettingsHtml(session, deps, chosen, rules, platformBox) {
  let platform;
  try {
    platform = ((deps && deps.loadPlatformFloors) || loadPlatformFloors)();
  } catch (err) {
    platform = loadPlatformFloors();
  }
  if (platformBox) platformBox.platform = platform; // gac-s11b: the proposed changes block reuses the one platform read of the page
  const args = { resolved: rules, platform };
  if (chosen && chosen.current) {
    args.proposalHref = '/gates/rules/check?product=' + encodeURIComponent(chosen.current.product_id); // gac-s11a
    try {
      const row = await ((deps && deps.latestRuleFileHash) || _gateResults.latestRuleFileHash)(session.tenantId, chosen.current.product_id);
      args.hashRow = row === undefined ? null : row;
    } catch (err) {
      args.hashError = true;
      console.error('[gates] the last recorded hash could not be read: ' + ((err && err.code) || 'error'));
    }
  }
  return buildSettingsView(args);
}

// gac-s11b: the read of the pull requests that change the rule file starts as soon as the product is chosen (so it runs beside the rule file
// read) and only for a product with a connected repository; it uses the signed-in person's own token and never rejects.
function startProposals(session, chosen) {
  if (!chosen || !chosen.current || !chosen.hasRepo) return null;
  return Promise.resolve().then(() => _proposals.getProposals({
    tenantId: session.tenantId, productId: chosen.current.product_id, login: session.login,
    owner: chosen.current.repo_owner, repo: chosen.current.repo_name, token: session.accessToken,
  })).catch(() => ({ outcome: 'unreadable', class: 'fetch-failed' }));
}

async function buildProposalsHtml(proposalsRead, rules, platformBox) {
  if (!proposalsRead) return '';
  const result = await proposalsRead;
  const platform = platformBox.platform || loadPlatformFloors();
  try {
    return buildProposalsBlock({ result, inForce: rules, platform, now: _proposals.now() });
  } catch (err) {
    return buildProposalsBlock({ result: { outcome: 'unreadable', class: 'fetch-failed' }, inForce: null, platform, now: _proposals.now() });
  }
}

// gac-s5a: the id in the address, from the route parameters or, failing that, the path. Anything that is not a plain id is no journey.
function workJourneyId(req) {
  let raw = req.params && typeof req.params.journeyId === 'string' ? req.params.journeyId : null;
  if (raw === null) {
    try { raw = decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname.slice('/gates/work/'.length)); } catch (err) { raw = ''; }
  }
  return raw.length > 0 && raw.length <= 100 && /^[A-Za-z0-9_-]+$/.test(raw) ? raw : null;
}

/**
 * GET /gates/work/<journey id> (behind authGuard). The status page of one piece of work: each stage's state from its recorded results,
 * the checks of the newest run and the rule file in force (gac-s5a). Read only. The organisation is the journey's own: a journey is shown
 * only to a signed-in person whose session names the same organisation, and every other case is the same plain 404 before any result is
 * read (requireJourneyAccess alone would let any signed-in person open a journey that has no owner).
 * @param {object} req
 * @param {object} res
 * @param {object|null} pool  - database pool for the sidebar's product list
 * @param {{getJourney?: Function, readResults?: Function}} [deps]
 */
async function handleGetWorkStatus(req, res, pool, deps) {
  const session = req.session || {};
  const id = workJourneyId(req);
  const journey = id ? ((deps && deps.getJourney) || _journeyStore.getJourney)(id) : null;
  if (!journey || !session.tenantId || !journey.tenantId || journey.tenantId !== session.tenantId) { notFoundText(res); return; }
  let rows = [];
  let readFailed = false;
  try {
    rows = await ((deps && deps.readResults) || _gateResults.readResults)({ tenantId: journey.tenantId, featureSlug: journey.featureSlug });
  } catch (err) {
    readFailed = true;
    console.error('[gates] the recorded results could not be read: ' + ((err && /^[A-Za-z0-9_-]{1,40}$/.test(String(err.code))) ? err.code : 'error'));
  }
  const list = readList((deps && deps.listPath) || LIST_PATH);
  const picture = buildPicture(list || { entries: [] }, list ? artefactNames() : []);
  const status = buildWorkStatus({ picture, journey, rows: Array.isArray(rows) ? rows : [], readFailed });
  let body;
  if (list) {
    // gac-s5b: the picture is marked, and a gate of it can be selected. The gate id is matched against the picture's own gates and never echoed.
    const view = { journeyId: id };
    const asked = queryValue(req, 'gate');
    if (asked !== undefined) {
      const repoRoot = (deps && deps.repoRoot) || REPO_ROOT;
      const data = buildPanel({ list, picture, id: asked, repoRoot, experimentsDir: deps && deps.experimentsDir, evidence: deps && deps.evidence, now: deps && deps.now });
      if (data) {
        const reader = createRuleFileReader({ repoRoot, list });
        view.selectedId = data.id;
        view.selectedStageKey = data.stageKey;
        view.panelHtml = renderPanel(data, { fileUrl: ruleFileUrl, exists: reader.exists });
      } else {
        view.notFound = true;
      }
    }
    body = renderWorkBody(picture, status, view);
  } else {
    body = renderWorkStatus(status);
  }
  const title = 'Work status';
  await sendPage(req, res, pool, 200, await shellOptions(req, session, pool, title, ['Gates', 'Work status'], body));
  const distinctId = String(session.login || session.userId || session.tenantId || 'anonymous');
  _posthog.capture(distinctId, 'gates_work_status_opened', { tenant_id: session.tenantId }, { company: session.tenantId });
}

// gac-s17b: the marked pictures of the status page of one story. The states come from the evidence table; the gates of the pictures open
// the plain gates view. Tokens only (the same styles as the status page of a web journey).
function renderRepoPictures(picture, stages) {
  const status = { stages: stages.map((s) => ({ key: s.key, state: s.state })) };
  const drawn = (svg) => linkGates(svg, undefined, '/gates').replace(/ data-stage="/g, ' data-picture-stage="');
  return '<style>' + DIAGRAM_CSS + '\n' + PAGE_CSS + '\n' + PANEL_CSS + '\n' + MARK_CSS + '</style><div class="gv" data-work-picture>' +
    '<h2>Where this work is on the two loops</h2>' +
    '<p>Each stage is marked with its state, as a shape and in words. The list below the pictures says the same, stage by stage.</p>' +
    drawMarkKey() + LEGEND + drawn(drawWide(picture, status)) + drawn(drawNarrow(picture, status)) + '</div>';
}

// gac-s17b: the product the page is about and the state of its connected repository, read with the signed-in person's own token.
// Returns { answered: true } after a 404, { html } for a page that needs no read, or { product, state } with the checked state file.
async function openRepoState(req, res, pool, session, deps) {
  const chosen = await chooseProduct(req, res, pool, session, deps && deps.listProducts);
  if (chosen.answered) return chosen;
  if (chosen.failed) return { html: _repoWork.renderUnreadable({ class: 'lookup-failed', productName: '' }) };
  if (!chosen.current || !chosen.hasRepo) return { noRepository: true, html: _repoWork.renderNoRepository() };
  const product = chosen.current;
  let repo;
  try {
    repo = await ((deps && deps.getProductRepo) || getProductRepoForTenant)(pool, session.tenantId, product.product_id);
  } catch (err) {
    console.error('[gates] the product repository could not be read');
    return { html: _repoWork.renderUnreadable({ class: 'lookup-failed', productName: product.name }) };
  }
  if (!repo) { notFoundText(res); return { answered: true }; }
  if (repo.repo_provider !== null && repo.repo_provider !== undefined && String(repo.repo_provider).toLowerCase() !== 'github') {
    return { html: _repoWork.renderUnreadable({ class: 'provider-unsupported', productName: product.name }) };
  }
  const out = await _repoWork.readRepoState({
    owner: repo.repo_owner || product.repo_owner, repo: repo.repo_name || product.repo_name, token: session.accessToken, productId: product.product_id,
    fetchState: deps && deps.fetchState, adapters: deps && deps.adapters, setTimer: deps && deps.setTimer, clearTimer: deps && deps.clearTimer,
    timeoutMs: deps && deps.timeoutMs,
  });
  if (!out.ok) {
    // Only the class name is logged, never the token, the repository text or the file.
    console.error('[gates] the repository state file could not be read: ' + out.class);
    return { html: _repoWork.renderUnreadable({ class: out.class, productName: product.name }) };
  }
  return { product, state: out.state };
}

/**
 * GET /gates/repo-work (gac-s17b, behind authGuard). Lists the features and stories of the pipeline state file of a product's connected
 * repository, each story linking to its status page. Read only; the viewer's own token; the product is one of the person's own organisation.
 * @param {{listProducts?: Function, getProductRepo?: Function, fetchState?: Function, adapters?: object, setTimer?: Function, clearTimer?: Function, timeoutMs?: number}} [deps]
 */
async function handleGetRepoWork(req, res, pool, deps) {
  const session = req.session || {};
  const opened = await openRepoState(req, res, pool, session, deps);
  if (opened.answered) return;
  const body = opened.html || _repoWork.renderList({ productId: opened.product.product_id, productName: opened.product.name, model: _repoWork.listWork(opened.state) });
  await sendPage(req, res, pool, 200, await shellOptions(req, session, pool, 'Work in the connected repository', ['Gates', 'Work in the connected repository'], body));
}

// One value of a query parameter that must be a single piece of text of 1 to 200 characters, or null.
function singleText(req, name) {
  const all = paramValues(req, name);
  return all.length === 1 && typeof all[0] === 'string' && all[0].length >= 1 && all[0].length <= 200 ? all[0] : null;
}

/**
 * GET /gates/repo-work/status?product=<id>&feature=<slug>&story=<id> (gac-s17b, behind authGuard). The stages of one story of the state file
 * with the state of each decided only by the evidence table, and the checks recorded for each gate that has evidence.
 */
async function handleGetRepoWorkStatus(req, res, pool, deps) {
  const session = req.session || {};
  const featureSlug = singleText(req, 'feature');
  const storyId = singleText(req, 'story');
  const opened = await openRepoState(req, res, pool, session, deps);
  if (opened.answered) return;
  if (opened.noRepository || featureSlug === null || storyId === null) { notFoundText(res); return; }
  let body = opened.html;
  if (!body) {
    const found = _repoWork.findStory(opened.state, featureSlug, storyId);
    if (!found) { notFoundText(res); return; }
    const list = readList((deps && deps.listPath) || LIST_PATH);
    const picture = buildPicture(list || { entries: [] }, list ? artefactNames() : []);
    const stages = _repoWork.storyStages(found.feature, found.story, picture.stages.map((s) => ({ key: s.key, name: s.name })));
    body = _repoWork.renderStatus({
      productId: opened.product.product_id, productName: opened.product.name, feature: found.feature, story: found.story, stages,
      beforeList: list ? renderRepoPictures(picture, stages) : '',
    });
  }
  await sendPage(req, res, pool, 200, await shellOptions(req, session, pool, 'Work status', ['Gates', 'Work in the connected repository'], body));
}

const RULE_FILE_MESSAGE = {
  400: 'That is not a rule file the check list cites, so it cannot be opened.',
  404: 'The check list cites this file, but it is not included in this deployment.',
};

/**
 * GET /gates/rule-file?path=<file> (behind authGuard). Shows the text of a file the check list cites, as plain text
 * inside the view, with its version (a hash of the text). Any other path is refused before a file is read.
 */
async function handleGetRuleFile(req, res, pool, deps) {
  const session = req.session || {};
  const list = readList((deps && deps.listPath) || LIST_PATH);
  const reader = createRuleFileReader({ repoRoot: (deps && deps.repoRoot) || REPO_ROOT, list });
  const out = reader.read(queryValue(req, 'path'));
  const back = '<p><a href="/gates">Back to the gates view</a></p>';
  let body;
  if (out.status === 200) {
    body = '<style>' + PAGE_CSS + '\n.gv pre{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--surface-2);border:1px solid var(--line);border-radius:8px;padding:12px;font-family:var(--mono);font-size:12px;color:var(--ink)}</style>' +
      '<div class="gv"><h1>Rule file</h1><p><code>' + escHtml(out.path) + '</code></p>' +
      '<p>Version (SHA-256 hash of the text): <code>' + escHtml(out.version) + '</code></p>' +
      (out.truncated ? '<p>Only the first megabyte is shown.</p>' : '') + back +
      '<pre tabindex="0" aria-label="Text of ' + escHtml(out.path) + '">' + escHtml(out.text) + '</pre></div>';
  } else {
    body = '<div class="gv"><h1>Rule file</h1><div class="gv-notice" role="status"><p>' + escHtml(RULE_FILE_MESSAGE[out.status] || RULE_FILE_MESSAGE[400]) + '</p></div>' + back + '</div>' +
      '<style>' + PAGE_CSS + '\n' + PANEL_CSS + '</style>';
  }
  await sendPage(req, res, pool, out.status, await shellOptions(req, session, pool, 'Rule file', ['Gates', 'Rule file'], body));
}

// The fixed class names a failed refresh may name in the redirect; anything else is shown as fetch-failed, never echoed.
const REFRESH_CLASSES = new Set(['repository-not-visible', 'fetch-failed', 'timeout', 'not-a-file', 'reader-not-wired', 'tenant-mismatch', 'product-not-found', 'lookup-failed', 'provider-unsupported']);

function redirectTo(res, location) {
  res.writeHead(303, { Location: location });
  res.end();
}

/**
 * POST /gates/rules/refresh (gac-s10b1b; behind authGuard and requireNonViewer in server.js). Re-reads a product's
 * rule file at once, with this person's own token, limited to one refresh per product per 30 seconds. The product id
 * arrives in the form field `product`. Every outcome is a 303 redirect to /gates?product=<id>&refresh=<outcome>, except a
 * product id that is not a UUID or not this tenant's product (404, the same answer for both).
 */
async function handlePostRulesRefresh(req, res, pool) {
  if (!req.session || !req.session.accessToken) {
    res.writeHead(302, { Location: '/auth/github' });
    res.end();
    return;
  }
  const csrfOk = await _csrf.csrfGuard(req, res);
  if (!csrfOk) return;
  const session = req.session;
  const raw = req.body && typeof req.body.product === 'string' ? req.body.product : '';
  const notFound = () => {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
    res.end('Not found');
  };
  if (!UUID_PATTERN.test(raw)) { notFound(); return; }
  let out;
  try {
    out = await refreshTenantRules({ pool, sessionTenantId: session.tenantId, productId: raw, token: session.accessToken, login: session.login });
  } catch (_) {
    out = { outcome: 'failed', class: 'fetch-failed' };
  }
  if (out.outcome === 'not-found') { notFound(); return; }
  // gac-s10b2b2: every other outcome clears this person's remembered result for this product, before the redirect, so the view that follows reads fresh.
  _viewMemo.clear(session.tenantId, raw, session.login);
  const base = '/gates?product=' + raw + '&refresh=';
  if (out.outcome === 'failed') {
    redirectTo(res, base + 'failed&class=' + (REFRESH_CLASSES.has(out.class) ? out.class : 'fetch-failed'));
    return;
  }
  redirectTo(res, base + (out.outcome === 'ok' || out.outcome === 'too-soon' || out.outcome === 'no-repository' ? out.outcome : 'failed&class=fetch-failed'));
}

module.exports = { handleGetGates, handleGetGateResults, handleGetWorkStatus, handleGetRuleFile, handlePostRulesRefresh, renderGatesBody, escapeText: escHtml, DIAGRAM_CSS };

// gac-s11a: the gates view's own resolver call and shell options, reused by routes/gates-rules-check.js (kept apart from the export line above so other stories can add handlers to it).
Object.assign(module.exports, { readRulesForView, shellOptions, renderWorkBody });

// gac-s17b: the work in a connected repository's state file (kept apart from the lines above so other stories can add handlers to them).
Object.assign(module.exports, { handleGetRepoWork, handleGetRepoWorkStatus });
