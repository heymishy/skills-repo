'use strict';

// work-status.js -- gac-s5a: the status page of one piece of work. Pure functions only: no store, no file and no network is touched here.
// A stage is called passed only from its recorded results (ADR-002): the stage's name, or the journey's completion record alone, never
// makes it passed. The page reads and displays; it runs no check and interprets no rule file (ADR-013).

const { escHtml } = require('../utils/html-shell');

// The fixed state phrases (the vocabulary of the story). Each stage of the picture shows exactly one of them.
const VOCABULARY = [
  'Current',
  'Passed',
  'Passed with failed checks (warns only)',
  'Blocked',
  'Passed, checks not recorded',
  'Confirmed, no code check at this stage',
  'Still to come',
  'Not part of the web journey',
  'Results could not be read',
  // gac-s17b: the phrases of work read from a connected repository's state file, where a stage is passed only from the field that is its evidence.
  'Not recorded as passed',
  'Not applicable (short track)',
  'No code check at this stage',
];

// gac-s5b: the shape drawn beside each state phrase on the picture, so that a state is told apart without colour. One shape per phrase of
// the vocabulary above and no two alike; a test walks VOCABULARY, so a phrase added later fails there until it is given a shape here.
const MARKS = {
  'Current': 'play',
  'Passed': 'disc',
  'Passed with failed checks (warns only)': 'warning',
  'Blocked': 'square',
  'Passed, checks not recorded': 'ring',
  'Confirmed, no code check at this stage': 'diamond',
  'Still to come': 'dash',
  'Not part of the web journey': 'cross',
  'Results could not be read': 'hexagon',
  'Not recorded as passed': 'open-square',
  'Not applicable (short track)': 'slash',
  'No code check at this stage': 'bar',
};

// The stages of the web journey that appear on the picture. Review has no code check. Everything after definition of ready is not part of it.
const WEB_STAGES = ['discovery', 'benefit-metric', 'definition', 'review', 'test-plan', 'definition-of-ready'];
const NO_CODE_CHECK = 'review';

const LIMITS = { slug: 200, story: 200, actor: 100, check: 80, text: 100 };
const WHOLE_WORK = 'Whole piece of work (no story)';
const BEFORE_RULE_FILES = 'recorded before rule files existed';

const cut = (value, max) => Array.from(String(value === null || value === undefined ? '' : value)).slice(0, max).join('');
const timeOf = (raw) => {
  const t = new Date(raw);
  return Number.isNaN(t.getTime()) ? NaN : t.getTime();
};
const timeText = (raw) => {
  const t = timeOf(raw);
  return Number.isNaN(t) ? cut(raw, LIMITS.text) : new Date(t).toISOString();
};

function isComplete(journey, key) {
  return (journey.completedStages || []).some((s) => (s && typeof s === 'object' ? s.skillName : s) === key);
}

// The newest result of each check: the row with the latest time among rows with the same story, stage and check name.
// A later row in the list wins a tie. Earlier runs are never shown as current.
function newestResults(rows, stage) {
  const byKey = new Map();
  (rows || []).forEach((row) => {
    if (!row || row.stage !== stage) return;
    const key = (row.story_id === null || row.story_id === undefined ? '' : String(row.story_id)) + '\u0000' + row.check_id;
    const have = byKey.get(key);
    const t = timeOf(row.recorded_at);
    if (!have || !(t < have.t)) byKey.set(key, { row, t: Number.isNaN(t) ? -Infinity : t });
  });
  return Array.from(byKey.values()).sort((a, b) => a.t - b.t).map((e) => e.row);
}

function ruleFileText(row) {
  if ((row.rule_file_state === null || row.rule_file_state === undefined) && (row.rule_file_hash === null || row.rule_file_hash === undefined)) return BEFORE_RULE_FILES;
  const state = cut(row.rule_file_state === null || row.rule_file_state === undefined ? 'state not recorded' : row.rule_file_state, LIMITS.text);
  const hash = typeof row.rule_file_hash === 'string' && row.rule_file_hash !== 'none' ? cut(row.rule_file_hash, 12) : '';
  return hash ? state + ', hash ' + hash : state;
}

const RESULT_WORDS = { pass: 'pass', fail: 'fail', 'not-run': 'not run' };
const MODE_WORDS = { warn: 'warns only', block: 'blocking' };

function checkOf(row) {
  return {
    name: cut(row.check_id, LIMITS.check),
    result: RESULT_WORDS[row.result] || cut(row.result, LIMITS.text),
    failed: row.result === 'fail',
    mode: MODE_WORDS[row.mode] || cut(row.mode, LIMITS.text),
    blocking: row.mode === 'block',
    time: timeText(row.recorded_at),
    actor: cut(row.actor, LIMITS.actor),
    ruleVersion: cut(row.rule_version, LIMITS.text),
    ruleFile: ruleFileText(row),
  };
}

// The story blocks of one stage: stories in order, results of no story last.
function blocksOf(newest) {
  const order = [];
  const groups = new Map();
  newest.forEach((row) => {
    const id = row.story_id === null || row.story_id === undefined || row.story_id === '' ? null : String(row.story_id);
    if (!groups.has(id)) { groups.set(id, []); order.push(id); }
    groups.get(id).push(row);
  });
  order.sort((a, b) => (a === null ? 1 : b === null ? -1 : a < b ? -1 : a > b ? 1 : 0));
  return order.map((id) => ({ storyId: id === null ? null : cut(id, LIMITS.story), label: id === null ? WHOLE_WORK : null, checks: groups.get(id).map(checkOf) }));
}

function resultsState(blocks) {
  const checks = [].concat.apply([], blocks.map((b) => b.checks));
  if (checks.some((c) => c.failed && c.blocking)) return 'Blocked';
  if (checks.some((c) => c.failed)) return 'Passed with failed checks (warns only)';
  return 'Passed';
}

/**
 * Builds what the page shows.
 * @param {{picture: object, journey: object, rows: object[], readFailed?: boolean}} args
 * @returns {{slug: string, complete: boolean, readFailed: boolean, stages: object[]}}
 */
function buildWorkStatus(args) {
  const journey = args.journey || {};
  const readFailed = args.readFailed === true;
  const stages = ((args.picture && args.picture.stages) || []).map((def) => {
    const stage = { key: def.key, name: def.name, state: '', blocks: [] };
    if (WEB_STAGES.indexOf(def.key) === -1) { stage.state = 'Not part of the web journey'; return stage; }
    if (!isComplete(journey, def.key)) {
      stage.state = journey.complete !== true && journey.activeSkill === def.key ? 'Current' : 'Still to come';
      return stage;
    }
    if (readFailed) { stage.state = 'Results could not be read'; return stage; }
    if (def.key === NO_CODE_CHECK) { stage.state = 'Confirmed, no code check at this stage'; return stage; }
    stage.blocks = blocksOf(newestResults(args.rows, def.key));
    stage.state = stage.blocks.length ? resultsState(stage.blocks) : 'Passed, checks not recorded';
    return stage;
  });
  return { slug: cut(journey.featureSlug, LIMITS.slug), complete: journey.complete === true, readFailed, stages };
}

// Tokens only (DESIGN.md). At and below 768 pixels the details of a check sit under its name; above 768 they share its line.
const WORK_STATUS_CSS = [
  '.ws{max-width:1150px;overflow-wrap:anywhere}',
  '.ws h1{font-size:20px;margin:0 0 4px}.ws h2{font-size:16px;margin:0 0 4px}.ws h3{font-size:14px;margin:12px 0 4px}',
  '.ws p{margin:4px 0;color:var(--ink-2)}',
  '.ws .ws-stages{padding-left:24px;margin:16px 0}',
  '.ws .ws-stages>li{border-bottom:1px solid var(--line);padding:12px 0}',
  '.ws .ws-state{display:block;max-width:100%;font-weight:600;color:var(--ink)}',
  '.ws .ws-checks{list-style:none;margin:4px 0;padding:0}',
  '.ws .ws-checks>li{padding:6px 0;border-top:1px solid var(--line)}',
  '.ws .ws-name{display:block;max-width:100%;color:var(--ink)}',
  '.ws .ws-meta{display:block;max-width:100%;color:var(--ink-2)}',
  '.ws .ws-notice{border:1px solid var(--warn);background:var(--warn-soft);color:var(--ink);border-radius:8px;padding:8px 12px;margin:12px 0}',
  '.ws .ws-blocks{margin:0;padding:0}',
  '.ws .ws-block{margin:8px 0;max-width:100%}',
  '@media (min-width:769px){.ws .ws-name,.ws .ws-meta{display:inline}.ws .ws-meta{margin-left:8px}}',
].join('\n');

const part = (label, value) => '<span>' + escHtml(label) + ' ' + escHtml(value) + '</span>';

function renderCheck(c) {
  return '<li data-ws-check><span class="ws-name" data-ws-check-name>' + escHtml(c.name) + '</span> ' +
    '<span class="ws-meta">' + escHtml(': ' + c.result + ' (' + c.mode + '). ') +
    escHtml('Confirmed ' + c.time + ' by ' + c.actor + '. Rule version ' + c.ruleVersion + '. Rule file: ' + c.ruleFile + '.') + '</span></li>';
}

function renderBlock(b) {
  const heading = b.storyId === null ? b.label : 'Story ' + b.storyId;
  return '<div class="ws-block" data-ws-block><h3>' + escHtml(heading) + '</h3><ul class="ws-checks">' + b.checks.map(renderCheck).join('') + '</ul></div>';
}

function renderStage(s) {
  return '<li data-stage="' + escHtml(s.key) + '"><h2>' + escHtml(s.name) + '</h2><p class="ws-state" data-ws-state>' + escHtml(s.state) + '</p>' +
    (s.blocks.length ? '<div class="ws-blocks">' + s.blocks.map(renderBlock).join('') + '</div>' : '') + '</li>';
}

/**
 * gac-s5b: the recorded results of one stage of this piece of work, for the panel of a selected gate: the stage's state phrase, and the same
 * story blocks as the list holds. A stage with no recorded checks (or not part of the web journey) holds its state phrase only.
 */
function renderStageResults(stage) {
  const s = stage || { key: '', name: '', state: '', blocks: [] };
  return '<div class="ws-gate-results" data-ws-gate-results="' + escHtml(s.key) + '"><h2>Recorded results for ' + escHtml(s.name) + '</h2>' +
    '<p class="ws-state" data-ws-gate-state>' + escHtml(s.state) + '</p>' +
    (s.blocks && s.blocks.length ? '<div class="ws-blocks">' + s.blocks.map(renderBlock).join('') + '</div>' : '') + '</div>';
}

/**
 * gac-s5b: the link to the status page of one piece of work, for the navigator bar of every stage screen. The id is encoded. A value that is
 * not a non-empty string gives no link (and never an error), so a page that has no journey id has no link.
 */
function statusLink(journeyId) {
  if (typeof journeyId !== 'string' || journeyId.length === 0) return '';
  return '<a class="sn-status-link" href="/gates/work/' + encodeURIComponent(journeyId) + '" style="margin-left:auto;flex-shrink:0;font-size:11px;color:var(--muted);' +
    'text-decoration:underline;padding:0 12px;white-space:nowrap;border-left:1px solid var(--line)">Status of this work</a>';
}

/** The page body (with its styles) for a status built by buildWorkStatus. Every value is escaped. `view.beforeList` is markup placed before the ordered list. */
function renderWorkStatus(status, view) {
  const alert = status.readFailed
    ? '<div class="ws-notice" role="alert"><p>The recorded results could not be read, so no check is shown for any stage. Try again later.</p></div>' : '';
  return '<style>' + WORK_STATUS_CSS + '</style><div class="ws"><h1>Work status: ' + escHtml(status.slug) + '</h1>' +
    '<p>' + (status.complete ? 'This piece of work is complete.' : 'This piece of work is in progress.') +
    ' Each state is read from the results recorded when a stage was confirmed. <a href="/gates">Back to the gates view</a></p>' +
    alert + ((view && view.beforeList) || '') + '<ol class="ws-stages">' + status.stages.map(renderStage).join('') + '</ol></div>';
}

module.exports = { VOCABULARY, MARKS, WEB_STAGES, buildWorkStatus, renderWorkStatus, renderStageResults, statusLink, WORK_STATUS_CSS };
