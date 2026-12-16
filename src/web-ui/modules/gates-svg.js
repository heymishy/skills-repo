'use strict';

// gac-s2: draws the description from gates-picture.js as server-side SVG (scalable vector graphics):
// a wide view (outer loop with the inner loop inside it) and a narrow one (vertical track).
// Colours come from the shared shell's variables only.

const { escHtml } = require('../utils/html-shell');

const KIND_LABEL = { rule: 'Rule', ai: 'AI verdict' };

const DIAGRAM_CSS = [
  '.gv svg{display:block;width:100%;height:auto;font-family:var(--sans)}',
  '.gv svg text{fill:var(--ink);font-size:15px;text-anchor:middle}',
  '.gv svg text.gv-title{font-size:16px;font-weight:700}',
  '.gv svg text.gv-muted{fill:var(--muted)}',
  '.gv svg text.gv-loop{font-weight:700;letter-spacing:.04em}',
  '.gv-node{fill:var(--surface);stroke:var(--line);stroke-width:1.5}',
  '.gv-box{fill:var(--surface-2);stroke:var(--line);stroke-width:1.5}',
  '.gv-inner-area{fill:var(--surface-2);stroke:var(--success);stroke-width:1.5;opacity:.45}',
  '.gv-rule{fill:var(--surface-2);stroke:var(--ink);stroke-width:2}',
  '.gv-ai{fill:var(--surface);stroke:var(--accent);stroke-width:2}',
  '.gv-usual{fill:none;stroke:var(--muted);stroke-width:2.5;stroke-dasharray:9 7}',
  '.gv-req{fill:none;stroke:var(--ink);stroke-width:4}',
  '.gv-pill{fill:var(--bg);stroke:var(--line)}',
  '.gv-head{fill:var(--ink)}.gv-head-usual{fill:var(--muted)}',
  '.gv a.gv-gate:focus{outline:none}',
  '.gv a.gv-gate:focus-visible .gv-rule,.gv a.gv-gate:focus-visible .gv-ai{stroke:var(--warn);stroke-width:5}',
].join('\n');

const linkAttr = (link) => escHtml(link.from + '>' + link.to);
const checkCount = (n) => n + (n === 1 ? ' check' : ' checks');

// What the gate shape says about where the code acts on it. Short: it has to fit inside the shape.
function reach(gate) {
  if (gate.surfaces === 'none') return gate.ci ? 'CI' : 'not in code';
  if (gate.statusOnly) return 'status only';
  const surface = { cli: 'CLI', web: 'web', both: 'CLI + web' }[gate.surfaces];
  return gate.ci ? surface + ' + CI' : surface;
}

function reachInWords(gate) {
  const words = { cli: 'command line', web: 'web', both: 'command line and web', none: 'no code' }[gate.surfaces];
  return (gate.statusOnly ? 'recorded status only, ' : '') + 'enforced by ' + words + (gate.ci ? ' and a CI job' : '');
}

function gateShape(stage, gate, cx, cy, w, h) {
  const x = cx - w / 2;
  const y = cy - h / 2;
  const shape = gate.kind === 'rule'
    ? '<rect class="gv-rule" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3"/>'
    : '<path class="gv-ai" d="M' + x + ' ' + cy + 'L' + (x + 14) + ' ' + y + 'H' + (x + w - 14) + 'L' + (x + w) + ' ' + cy +
      'L' + (x + w - 14) + ' ' + (y + h) + 'H' + (x + 14) + 'Z"/>';
  const name = stage.name + ': ' + KIND_LABEL[gate.kind] + ' gate, ' + reachInWords(gate);
  return '<a class="gv-gate" href="#gates-stage-' + stage.key + '" data-stage="' + stage.key + '" data-kind="' + gate.kind +
    '" aria-label="' + escHtml(name) + '">' + shape +
    '<text x="' + cx + '" y="' + (cy - 3) + '">' + KIND_LABEL[gate.kind] + '</text>' +
    '<text class="gv-muted" x="' + cx + '" y="' + (cy + 17) + '">' + escHtml(reach(gate)) + '</text></a>';
}

// A count in the diagram opens that stage's list below it. Mouse only: the list's own control is the keyboard way.
function countLink(stage, x, y) {
  if (!stage.checks.length) return '';
  return '<a href="#gates-checks-' + stage.key + '" tabindex="-1" data-count="' + stage.key + '">' +
    '<rect class="gv-pill" x="' + (x - 40) + '" y="' + (y - 14) + '" width="80" height="19" rx="5"/>' +
    '<text class="gv-muted" x="' + x + '" y="' + y + '" text-decoration="underline">' + checkCount(stage.checks.length) + '</text></a>';
}

function markers(prefix) {
  const head = (id, cls) => '<marker id="' + prefix + id + '" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="10" ' +
    'markerHeight="10" markerUnits="userSpaceOnUse" orient="auto"><path class="' + cls + '" d="M0 0L10 5L0 10z"/></marker>';
  return '<defs>' + head('req', 'gv-head') + head('usual', 'gv-head-usual') + '</defs>';
}

function linkPath(prefix, link, d) {
  const required = link.type === 'required';
  return '<path class="gv-' + (required ? 'req' : 'usual') + '" data-link="' + linkAttr(link) + '" d="' + d +
    '" marker-end="url(#' + prefix + (required ? 'req' : 'usual') + ')"/>';
}

function pill(x, y, text) {
  const w = text.length * 7.6 + 16;
  return '<rect class="gv-pill" x="' + (x - w / 2) + '" y="' + (y - 14) + '" width="' + w + '" height="20" rx="5"/>' +
    '<text x="' + x + '" y="' + y + '">' + escHtml(text) + '</text>';
}

// ── Wide view ───────────────────────────────────────────────────────────────

const WIDE_AT = {
  discovery: [575, 100], 'benefit-metric': [855, 180], definition: [1028, 335], review: [1028, 505], 'test-plan': [975, 690],
  'definition-of-ready': [755, 850], 'branch-plan': [720, 330], build: [760, 500], verify: [680, 655],
  'branch-complete': [410, 560], 'definition-of-done': [300, 850], release: [125, 630], 'measure-learn': [175, 240],
};

const WIDE_PATHS = {
  'discovery>benefit-metric': 'M687 100Q780 95 815 122',
  'benefit-metric>definition': 'M967 190Q1030 215 1030 277',
  'definition>review': 'M1028 393V447',
  'review>test-plan': 'M1028 563Q1030 600 1005 632',
  'test-plan>definition-of-ready': 'M945 748Q925 815 868 832',
  'definition-of-ready>branch-plan': 'M840 792C850 650 930 420 812 340',
  'branch-plan>build': 'M756 362Q800 405 780 468',
  'build>verify': 'M775 532Q775 590 736 623',
  'verify>branch-complete': 'M590 665Q510 668 472 620',
  'branch-complete>definition-of-done': 'M340 618L315 792',
  'definition-of-done>release': 'M188 850Q120 800 115 664',
  'release>measure-learn': 'M105 598Q80 420 140 274',
  'measure-learn>discovery': 'M200 208Q300 90 461 95',
  'review>definition-of-ready': 'M1140 535C1150 760 1050 880 869 880',
  'definition-of-ready>branch-complete': 'M660 792C620 740 470 720 420 620',
};

const WIDE_PILLS = {
  'review>test-plan': [1085, 604],
  'review>definition-of-ready': [1070, 795],
  'test-plan>definition-of-ready': [930, 826],
  'definition-of-ready>branch-complete': [530, 728],
  'verify>branch-complete': [505, 671],
};

function wideNode(stage) {
  const [cx, cy] = WIDE_AT[stage.key];
  const title = escHtml((stage.number ? stage.number + ' ' : '') + stage.name);
  if (!stage.gates.length) {
    return '<g class="gv-step" data-stage="' + stage.key + '"><rect class="gv-box" x="' + (cx - 90) + '" y="' + (cy - 32) +
      '" width="180" height="64" rx="10"/><text class="gv-title" x="' + cx + '" y="' + (cy - 5) + '">' + title +
      '</text><text class="gv-muted" x="' + cx + '" y="' + (cy + 19) + '">' + escHtml(stage.noGateMark) + '</text></g>';
  }
  const offsets = stage.gates.length === 1 ? [0] : [-54, 54];
  return '<g data-node="' + stage.key + '"><rect class="gv-node" x="' + (cx - 112) + '" y="' + (cy - 58) +
    '" width="224" height="116" rx="12"/><text class="gv-title" x="' + cx + '" y="' + (cy - 36) + '">' + title + '</text>' +
    stage.gates.map((g, i) => gateShape(stage, g, cx + offsets[i], cy + 1, 104, 52)).join('') +
    countLink(stage, cx, cy + 49) + '</g>';
}

function describe(picture) {
  return 'Outer loop of stages with the inner build loop for each story inside it. ' +
    picture.stages.length + ' stages in order; the same content follows as a list.';
}

function drawWide(picture) {
  const paths = picture.links.map((link) => {
    const a = WIDE_AT[link.from];
    const b = WIDE_AT[link.to];
    return linkPath('gvw-', link, WIDE_PATHS[link.from + '>' + link.to] || 'M' + a.join(' ') + 'L' + b.join(' '));
  }).join('');
  const pills = picture.links.filter((l) => l.type === 'required' && WIDE_PILLS[l.from + '>' + l.to])
    .map((l) => pill(WIDE_PILLS[l.from + '>' + l.to][0], WIDE_PILLS[l.from + '>' + l.to][1], l.label)).join('');
  const done = picture.stages.find((s) => s.key === 'definition-of-done');
  return '<svg class="gv-wide" viewBox="0 0 1150 950" role="group" aria-label="' + escHtml(describe(picture)) + '">' +
    markers('gvw-') +
    '<circle class="gv-inner-area" cx="575" cy="490" r="210"/>' +
    '<text class="gv-loop" x="565" y="24">OUTER LOOP: define, release, learn</text>' +
    '<text class="gv-loop" x="595" y="430">INNER LOOP</text><text class="gv-muted" x="595" y="452">repeats for each story</text>' +
    paths + pills +
    picture.stages.map(wideNode).join('') +
    done.conditions.map((c) => '<text class="gv-muted" x="330" y="936">' + escHtml(c) + '</text>').join('') +
    '</svg>';
}

// ── Narrow view: a vertical track ───────────────────────────────────────────

const ROW = 142;
const TOP = 34;

function drawNarrow(picture) {
  const index = new Map(picture.stages.map((s, i) => [s.key, i]));
  const rowTop = (key) => TOP + index.get(key) * ROW;
  const height = TOP + picture.stages.length * ROW;
  const inner = picture.stages.filter((s) => s.loop === 'inner');
  const area = '<rect class="gv-inner-area" x="4" y="' + (rowTop(inner[0].key) - 24) + '" width="350" height="' +
    (inner.length * ROW + 16) + '" rx="12"/><text class="gv-loop" x="95" y="' + (rowTop(inner[0].key) - 6) + '">INNER LOOP</text>' +
    '<text class="gv-muted" x="268" y="' + (rowTop(inner[0].key) - 6) + '">repeats per story</text>';

  const paths = picture.links.map((link) => {
    const from = rowTop(link.from);
    const to = rowTop(link.to);
    const i = index.get(link.from);
    const j = index.get(link.to);
    if (j === i + 1) return linkPath('gvn-', link, 'M179 ' + (from + 100) + 'V' + (to - 2));
    // The loop back to the start runs up the right-hand edge.
    if (j < i) return linkPath('gvn-', link, 'M250 ' + (from + 50) + 'H352V' + (to + 12) + 'H262');
    // A requirement that skips stages runs down one side, so it is not read as part of the track.
    const left = link.from === 'review';
    const edge = left ? 12 : 346;
    const inward = left ? 24 : 334;
    return linkPath('gvn-', link, 'M' + inward + ' ' + (from + 50) + 'H' + edge + 'V' + (to + 14) + 'H' + inward);
  }).join('');

  const rows = picture.stages.map((stage) => {
    const top = rowTop(stage.key);
    const title = escHtml((stage.number ? stage.number + ' ' : '') + stage.name);
    const needs = picture.links.filter((l) => l.type === 'required' && l.to === stage.key).map((l) => l.label)
      .filter((label, i, all) => all.indexOf(label) === i);
    const notes = (needs.length ? ['needs: ' + needs.join(', ')] : [])
      .concat(stage.conditions.length ? ['needs: merged PR recorded'] : []);
    const header = '<rect class="gv-pill" x="69" y="' + top + '" width="220" height="26" rx="6"/>' +
      '<text class="gv-title" x="179" y="' + (top + 18) + '">' + title + '</text>';
    let body;
    if (!stage.gates.length) {
      body = '<rect class="gv-box" x="89" y="' + (top + 34) + '" width="180" height="40" rx="8"/><text class="gv-muted" x="179" y="' +
        (top + 59) + '">' + escHtml(stage.noGateMark) + '</text>';
      return '<g class="gv-step" data-stage="' + stage.key + '">' + header + body + '</g>';
    }
    const places = stage.gates.length === 1 ? [179] : [103, 255];
    body = stage.gates.map((g, i) => gateShape(stage, g, places[i], top + 58, 136, 52)).join('');
    const count = countLink(stage, 179, top + 102);
    const text = notes.map((n, i) => pill(179, top + (count ? 120 : 102) + i * 18, n)).join('');
    return '<g data-node="' + stage.key + '">' + header + body + count + text + '</g>';
  }).join('');

  return '<svg class="gv-narrow" viewBox="0 0 358 ' + height + '" role="group" aria-label="' +
    escHtml('Vertical track of stages from top to bottom. The same content follows as a list.') + '">' +
    markers('gvn-') + area + paths + rows + '</svg>';
}

module.exports = { drawWide, drawNarrow, DIAGRAM_CSS, KIND_LABEL };
