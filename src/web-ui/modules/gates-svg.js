'use strict';

// gac-s2: draws the description from gates-picture.js as server-side SVG (scalable vector graphics):
// a wide view (outer loop with the inner loop inside it) and a narrow one (vertical track).
// Colours come from the shared shell's variables only.

const { escHtml } = require('../utils/html-shell');
const { VOCABULARY, MARKS } = require('./work-status');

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

// gac-s5b: styles of the marks, used by the work status page only (the plain gates view does not include them).
const MARK_CSS = [
  '.gv svg .gv-mk{fill:var(--ink);stroke:var(--ink);stroke-width:1.5}',
  '.gv svg .gv-mk-open{fill:var(--surface);stroke:var(--ink);stroke-width:2.5}',
  '.gv svg .gv-mk-line{fill:none;stroke:var(--ink);stroke-width:3;stroke-linecap:round}',
  '.gv svg.gv-wide text.gv-mark-text{font-size:14px}',
  '.gv svg.gv-narrow text.gv-mark-text{font-size:13px}',
  '.gv .gv-markkey{display:flex;flex-wrap:wrap;gap:8px 20px;margin:12px 0;padding:0;list-style:none;color:var(--ink-2)}',
  '.gv .gv-markkey li{display:inline-flex;align-items:center;gap:6px}',
  '.gv .gv-markkey svg{width:24px;height:18px;flex:none}',
].join('\n');

const linkAttr = (link) => escHtml(link.from + '>' + link.to);
const checkCount = (n) => n + (n === 1 ? ' check' : ' checks');

// What the gate shape says about where the code acts on it. Short: it has to fit inside the shape.
function reach(gate) {
  const surface = { cli: 'CLI', web: 'web', both: 'CLI + web' }[gate.surfaces];
  // No CI job makes a model's judgement, whatever else it checks near it.
  if (gate.kind === 'ai') return !surface ? 'not in code' : gate.statusOnly ? 'status only' : surface;
  const ci = gate.ciLimits.length ? 'part CI' : 'CI';
  if (!surface) return gate.ci ? ci : 'not in code';
  if (gate.statusOnly) return 'status only';
  return gate.ci ? surface + (gate.ciLimits.length ? ', ' : ' + ') + ci : surface;
}

function reachInWords(gate) {
  const words = { cli: 'command line', web: 'web', both: 'command line and web', none: 'no code' }[gate.surfaces];
  const ci = gate.kind === 'rule' && gate.ci ? (gate.ciLimits.length ? ' and a CI job that checks part of it' : ' and a CI job') : '';
  return (gate.statusOnly ? 'recorded status only, ' : '') + 'enforced by ' + words + ci;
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
    '" aria-label="' + escHtml(name) + '">' +
    (gate.kind === 'rule' && gate.ciLimits.length ? '<title>CI limits: ' + escHtml(gate.ciLimits.join(' ')) + '</title>' : '') + shape +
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

// A label of one or more lines, centred on x, with its top at y.
function pill(x, y, lines) {
  const w = Math.max.apply(null, lines.map((t) => t.length)) * 7.6 + 12;
  return '<rect class="gv-pill" x="' + (x - w / 2) + '" y="' + y + '" width="' + w + '" height="' + (lines.length * 18 + 6) + '" rx="5"/>' +
    lines.map((t, i) => '<text x="' + x + '" y="' + (y + 17 + i * 18) + '">' + escHtml(t) + '</text>').join('');
}

// Every solid line carries its own words: what it needs, where that holds and on what condition.
const lineLabel = (link, x, y, lines) => '<g class="gv-label" data-label="' + linkAttr(link) + '">' + pill(x, y, lines) + '</g>';

// ── Marks (gac-s5b): where a piece of work is, as a shape and the state phrase under a stage ──────────────────────────────────

// One shape per kind of mark, drawn with absolute coordinates around (x, y). Nothing here comes from a person.
function markShape(shape, x, y) {
  const p = (d, cls) => '<path class="' + cls + '" d="' + d + '"/>';
  switch (shape) {
    case 'play': return p('M' + (x - 5) + ' ' + (y - 7) + 'L' + (x + 7) + ' ' + y + 'L' + (x - 5) + ' ' + (y + 7) + 'Z', 'gv-mk');
    case 'disc': return '<circle class="gv-mk" cx="' + x + '" cy="' + y + '" r="7"/>';
    case 'warning': return p('M' + x + ' ' + (y - 8) + 'L' + (x + 8) + ' ' + (y + 7) + 'L' + (x - 8) + ' ' + (y + 7) + 'Z', 'gv-mk');
    case 'square': return '<rect class="gv-mk" x="' + (x - 7) + '" y="' + (y - 7) + '" width="14" height="14"/>';
    case 'ring': return '<circle class="gv-mk-open" cx="' + x + '" cy="' + y + '" r="6"/>';
    case 'diamond': return p('M' + x + ' ' + (y - 8) + 'L' + (x + 8) + ' ' + y + 'L' + x + ' ' + (y + 8) + 'L' + (x - 8) + ' ' + y + 'Z', 'gv-mk');
    case 'dash': return '<rect class="gv-mk" x="' + (x - 8) + '" y="' + (y - 2) + '" width="16" height="4"/>';
    case 'cross': return p('M' + (x - 6) + ' ' + (y - 6) + 'L' + (x + 6) + ' ' + (y + 6) + 'M' + (x + 6) + ' ' + (y - 6) + 'L' + (x - 6) + ' ' + (y + 6), 'gv-mk-line');
    case 'hexagon': return p('M' + (x - 8) + ' ' + y + 'L' + (x - 4) + ' ' + (y - 7) + 'L' + (x + 4) + ' ' + (y - 7) + 'L' + (x + 8) + ' ' + y + 'L' + (x + 4) + ' ' + (y + 7) + 'L' + (x - 4) + ' ' + (y + 7) + 'Z', 'gv-mk');
    case 'open-square': return '<rect class="gv-mk-open" x="' + (x - 6) + '" y="' + (y - 6) + '" width="12" height="12"/>';
    case 'slash': return p('M' + (x - 6) + ' ' + (y + 7) + 'L' + (x + 6) + ' ' + (y - 7), 'gv-mk-line');
    case 'bar': return '<rect class="gv-mk" x="' + (x - 2) + '" y="' + (y - 8) + '" width="4" height="16"/>';
    default: return '<circle class="gv-mk" cx="' + x + '" cy="' + y + '" r="3"/>';
  }
}
const shapeOf = (phrase) => (Object.prototype.hasOwnProperty.call(MARKS, phrase) ? MARKS[phrase] : 'unknown');

// The state phrase the status gives a stage, or null.
function stateOf(status, key) {
  if (!status || !Array.isArray(status.stages)) return null;
  const found = status.stages.find((s) => s && s.key === key);
  return found && typeof found.state === 'string' && found.state ? found.state : null;
}

// The mark of one stage: a small label (shape and phrase as text) centred on cx, with its top at top, kept inside a picture width wide.
function markLabel(stageKey, state, cx, top, width, charW, at) {
  const textW = state.length * charW;
  const w = 34 + textW;
  let left = cx - w / 2;
  if (at && typeof at.left === 'number') left = at.left;
  if (at && typeof at.right === 'number') left = at.right - w;
  left = Math.max(4, Math.min(left, width - w - 4));
  return '<g class="gv-mark" data-mark-stage="' + escHtml(stageKey) + '" data-state="' + escHtml(state) + '" data-shape="' + shapeOf(state) + '">' +
    '<rect class="gv-pill" x="' + left + '" y="' + top + '" width="' + w + '" height="24" rx="6"/>' +
    markShape(shapeOf(state), left + 16, top + 12) +
    '<text class="gv-mark-text" x="' + (left + 28 + textW / 2) + '" y="' + (top + 17) + '">' + escHtml(state) + '</text></g>';
}

/** The key of the marks: every phrase of the vocabulary with its shape. */
function drawMarkKey() {
  return '<ul class="gv-markkey" data-mark-key>' + VOCABULARY.map((p) => '<li data-state="' + escHtml(p) + '" data-shape="' + shapeOf(p) + '">' +
    '<svg viewBox="0 0 24 18" aria-hidden="true" focusable="false">' + markShape(shapeOf(p), 12, 9) + '</svg><span>' + escHtml(p) + '</span></li>').join('') + '</ul>';
}

// ── Wide view ───────────────────────────────────────────────────────────────

const WIDE_AT = {
  discovery: [575, 100], 'benefit-metric': [855, 180], definition: [1028, 335], review: [1028, 505], 'test-plan': [915, 690],
  'definition-of-ready': [755, 850], 'branch-plan': [720, 330], build: [760, 500], verify: [680, 655],
  'branch-complete': [410, 560], 'definition-of-done': [300, 850], release: [125, 630], 'measure-learn': [175, 240],
};

// Where a mark sits when the default (centred under the stage) would cover a line's words or the end of an arrow. Marks are only drawn when a
// status is given, so none of this changes the plain picture. left and right are the edges of the mark; top is its top.
const WIDE_MARK_AT = {
  definition: { right: 1018, top: 399 },
  review: { right: 996, top: 569 },
  'test-plan': { right: 940, top: 596 },
  release: { left: 130, top: 668 },
  'branch-complete': { top: 472 },
  'measure-learn': { left: 272, top: 228 },
  'branch-plan': { top: 268 },
  'definition-of-done': { top: 944 },
};
const WIDE_MARKED_HEIGHT = 975;

const WIDE_PATHS = {
  'discovery>benefit-metric': 'M687 100Q780 95 815 122',
  'benefit-metric>definition': 'M967 190Q1030 215 1030 277',
  'definition>review': 'M1028 393V447',
  'review>test-plan': 'M1005 563Q1000 605 960 632',
  'test-plan>definition-of-ready': 'M840 748V790',
  'definition-of-ready>branch-plan': 'M787 792V610C787 560 890 560 885 450C880 390 855 345 812 340',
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

// Where each solid line's label sits: centre and top.
const WIDE_LABELS = {
  'review>test-plan': [1073, 572],
  'review>definition-of-ready': [1022, 878],
  'test-plan>definition-of-ready': [953, 752],
  'definition-of-ready>branch-complete': [530, 712],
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

function drawWide(picture, status) {
  const paths = picture.links.map((link) => {
    const a = WIDE_AT[link.from];
    const b = WIDE_AT[link.to];
    return linkPath('gvw-', link, WIDE_PATHS[link.from + '>' + link.to] || 'M' + a.join(' ') + 'L' + b.join(' '));
  }).join('');
  const labels = picture.links.filter((l) => l.type === 'required').map((l) => {
    const at = WIDE_LABELS[l.from + '>' + l.to] || [(WIDE_AT[l.from][0] + WIDE_AT[l.to][0]) / 2, (WIDE_AT[l.from][1] + WIDE_AT[l.to][1]) / 2];
    return lineLabel(l, at[0], at[1], l.lines);
  }).join('');
  const done = picture.stages.find((s) => s.key === 'definition-of-done');
  const marked = status && Array.isArray(status.stages) && status.stages.length > 0;
  return '<svg class="gv-wide" viewBox="0 0 1150 ' + (marked ? WIDE_MARKED_HEIGHT : 950) + '" role="group" aria-label="' + escHtml(describe(picture)) + '">' +
    markers('gvw-') +
    '<circle class="gv-inner-area" cx="575" cy="490" r="210"/>' +
    '<text class="gv-loop" x="565" y="24">OUTER LOOP: define, release, learn</text>' +
    '<text class="gv-loop" x="595" y="430">INNER LOOP</text><text class="gv-muted" x="595" y="452">repeats for each story</text>' +
    paths + labels +
    picture.stages.map(wideNode).join('') +
    picture.stages.map((stage) => {
      const state = stateOf(status, stage.key);
      if (!state) return '';
      const at = WIDE_MARK_AT[stage.key] || {};
      return markLabel(stage.key, state, WIDE_AT[stage.key][0], typeof at.top === 'number' ? at.top : WIDE_AT[stage.key][1] + (stage.gates.length ? 58 : 32) + 6, 1150, 7.6, at);
    }).join('') +
    done.conditions.map((c) => '<text class="gv-muted" x="345" y="936">' + escHtml(c + ', command line only') + '</text>').join('') +
    '</svg>';
}

// ── Narrow view: a vertical track

const ROW = 140;
const TOP = 34;

// The words written above a stage: one label for each solid line that arrives there, then any other condition.
function arrivals(picture, stage) {
  const names = new Map(picture.stages.map((s) => [s.key, s.name]));
  const labels = picture.links.filter((l) => l.type === 'required' && l.to === stage.key).map((l) => ({
    link: l,
    from: 'From ' + names.get(l.from) + ':',
    lines: [l.lines[0], l.lines[1]].concat(l.lines.length > 2 ? [l.lines.slice(2).join(' ')] : []),
  }));
  return labels.concat(stage.conditions.length ? [{ link: null, lines: ['Needs: merged PR recorded', 'command line only'] }] : []);
}

function drawNarrow(picture, status) {
  // A marked track has room under each stage for its mark, so the next row's words never meet it.
  const rowHeight = status && Array.isArray(status.stages) && status.stages.length > 0 ? ROW + 30 : ROW;
  const index = new Map(picture.stages.map((s, i) => [s.key, i]));
  // Words about what a stage needs sit on the solid line that runs into it. Where the line on the track is dashed they sit
  // under the stage's title instead, so the dashed line is never read as the requirement.
  const rows = [];
  let y = TOP;
  picture.stages.forEach((stage) => {
    const onSolid = picture.links.some((l) => l.type === 'required' && l.to === stage.key && index.get(l.from) === index.get(stage.key) - 1);
    const labels = arrivals(picture, stage).map((label) => {
      if (!label.link) return label;
      // Under a title the source takes its own line, to stay clear of the lines down the sides.
      const lines = onSolid ? [label.from + ' ' + label.lines[0]].concat(label.lines.slice(1)) : [label.from].concat(label.lines);
      return { link: label.link, lines };
    });
    const block = labels.reduce((h, l) => h + l.lines.length * 18 + 12, 0);
    const above = onSolid ? block + 6 : 0;
    const under = onSolid ? 0 : block;
    const top = y + above;
    rows.push({ stage, labels, start: y, top, under });
    y = top + under + rowHeight;
  });
  const row = (key) => rows[index.get(key)];
  const height = y;
  const inner = rows.filter((r) => r.stage.loop === 'inner');
  const areaTop = inner[0].start - 24;
  const area = '<rect class="gv-inner-area" x="4" y="' + areaTop + '" width="350" height="' +
    (inner[inner.length - 1].top + inner[inner.length - 1].under + rowHeight - 8 - areaTop) + '" rx="12"/><text class="gv-loop" x="95" y="' + (inner[0].start - 6) + '">INNER LOOP</text>' +
    '<text class="gv-muted" x="268" y="' + (inner[0].start - 6) + '">repeats per story</text>';

  const paths = picture.links.map((link) => {
    const from = row(link.from).top;
    const to = row(link.to).top;
    const i = index.get(link.from);
    const j = index.get(link.to);
    if (j === i + 1) return linkPath('gvn-', link, 'M179 ' + (from + 100 + row(link.from).under) + 'V' + (to - 2));
    // The loop back to the start runs up the right-hand edge.
    if (j < i) return linkPath('gvn-', link, 'M250 ' + (from + 50 + row(link.from).under) + 'H352V' + (to + 12) + 'H291');
    // A requirement that skips stages runs down one side, so it is not read as part of the track.
    const left = link.from === 'review';
    const edge = left ? 12 : 346;
    const inward = left ? 24 : 334;
    return linkPath('gvn-', link, 'M' + inward + ' ' + (from + 50 + row(link.from).under) + 'H' + edge + 'V' + (to + 14) + 'H' + inward);
  }).join('');

  const drawn = rows.map(({ stage, labels, start, top, under }) => {
    let at = under ? top + 32 : start;
    const words = labels.map((label) => {
      const out = label.link ? lineLabel(label.link, 179, at, label.lines) : '<g class="gv-cond">' + pill(179, at, label.lines) + '</g>';
      at += label.lines.length * 18 + 12;
      return out;
    }).join('');
    const title = escHtml((stage.number ? stage.number + ' ' : '') + stage.name);
    const stateText = stateOf(status, stage.key);
    const mark = stateText ? markLabel(stage.key, stateText, 179, top + under + (stage.gates.length ? 110 : 84), 358, 7) : '';
    const header = '<rect class="gv-pill" x="69" y="' + top + '" width="220" height="26" rx="6"/>' +
      '<text class="gv-title" x="179" y="' + (top + 18) + '">' + title + '</text>';
    if (!stage.gates.length) {
      return words + '<g class="gv-step" data-stage="' + stage.key + '">' + header + '<rect class="gv-box" x="89" y="' + (top + under + 34) +
        '" width="180" height="40" rx="8"/><text class="gv-muted" x="179" y="' + (top + under + 59) + '">' + escHtml(stage.noGateMark) + '</text></g>' + mark;
    }
    const places = stage.gates.length === 1 ? [179] : [103, 255];
    const gates = stage.gates.map((g, i) => gateShape(stage, g, places[i], top + under + 58, 136, 52)).join('');
    return words + '<g data-node="' + stage.key + '">' + header + gates + countLink(stage, 179, top + under + 102) + '</g>' + mark;
  }).join('');

  return '<svg class="gv-narrow" viewBox="0 0 358 ' + height + '" role="group" aria-label="' +
    escHtml('Vertical track of stages from top to bottom. The same content follows as a list.') + '">' +
    markers('gvn-') + area + paths + drawn + '</svg>';
}

module.exports = { drawWide, drawNarrow, drawMarkKey, DIAGRAM_CSS, MARK_CSS, KIND_LABEL };
