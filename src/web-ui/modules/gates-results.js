'use strict';

// gac-s20: the recorded results page (GET /gates/results). This module holds the words, the rows and the CSS; the handler in
// routes/gates.js reads the store and calls these functions. Display only: it shows stored columns and decides no rule (ADR-013).
// Every stored value is escaped plain text. It reads no request data. It never shows the product, the stored settings text
// (applied_settings) or an unrecognised stored state. It requires escHtml from the shared shell, never from routes/gates.js
// (that would be a require cycle).

const { escHtml } = require('../utils/html-shell');

const FEATURE_PAGE_SIZE = 25;
const ROW_PAGE_SIZE = 50;
const PATH = '/gates/results';

const LABEL_BEFORE = 'recorded before rule files existed';
const LABEL_NO_PRODUCT = "No product linked: the platform's own values applied.";
const LABEL_FILE = 'Organisation rule file';
const LABEL_HASH_MISSING = 'hash not recorded';
const LABEL_UNKNOWN = 'Rule file state not recognised.';
const STATE_LABELS = {
  'no-file': "No rule file: the platform's own values applied.",
  'no-repository': "No repository connected: the platform's own values applied.",
  unreadable: "Rule file could not be read: the platform's own values applied.",
  malformed: "Rule file malformed: the platform's own values applied.",
  'not-read-test-mode': 'Rule files are not read in test mode.',
};
const NO_RESULTS = 'No check results have been recorded yet.';
const NO_RESULTS_FEATURE = 'No check results have been recorded for this feature.';
const NO_RESULTS_PAGE = 'There are no results on this page.';
const UNREADABLE = 'Recorded results could not be read. Try again in a moment.';
const NO_TIME = 'Time not recorded';
const NO_STORY = 'No story';

// Tokens only. A table above 768 pixels; at 768 pixels and below each result is a block whose text labels (in the page, never CSS content)
// are shown and the header row is visually hidden. Above 768 pixels the labels are visually hidden with a clip rule, so they stay in the
// reading order. Long names and hashes wrap rather than scroll the page.
const RESULTS_CSS = [
  '.gr{max-width:1150px;overflow-wrap:anywhere}',
  '.gr h1{font-size:20px;margin:0 0 4px}.gr h2{font-size:16px;margin:16px 0 8px}',
  '.gr p{margin:4px 0;color:var(--ink-2)}',
  '.gr a{color:var(--accent-ink)}',
  '.gr code{font-family:var(--mono);font-size:12px;overflow-wrap:anywhere;word-break:break-all}',
  '.gr table{width:100%;border-collapse:collapse;margin:12px 0}',
  '.gr th,.gr td{position:relative;text-align:left;padding:8px 12px;border-bottom:1px solid var(--line-2);vertical-align:top;overflow-wrap:anywhere}',
  '.gr thead th{font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);font-weight:600}',
  '.gr .gr-pager{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;margin:12px 0}.gr .gr-pager p{margin:0}',
  '.gr .gr-notice{border:1px solid var(--line);border-radius:8px;padding:8px 12px;margin:12px 0}',
  '@media (min-width:769px){.gr td>span:first-child{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);clip-path:inset(50%);white-space:nowrap;border:0}}',
  '@media (max-width:768px){',
  '.gr table,.gr tbody,.gr tr,.gr th,.gr td{display:block;width:auto}',
  '.gr thead{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);clip-path:inset(50%);white-space:nowrap;border:0}',
  '.gr tr{padding:8px 0;border-bottom:1px solid var(--line-2)}',
  '.gr th,.gr td{border:0;padding:2px 0}',
  '.gr td>span:first-child{font-weight:600;color:var(--ink-2)}',
  '}',
].join('\n');

// One whole number from 1 to 999999 (the credits page rule); anything else, a repeated value included, is page 1.
function parsePage(raw) {
  return typeof raw === 'string' && /^[1-9][0-9]{0,5}$/.test(raw) ? Number(raw) : 1;
}

// ISO 8601 text for a date value or a text time; anything that is not a valid time reads as not recorded.
function timeText(value) {
  if (value === null || value === undefined || value === '') return NO_TIME;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? NO_TIME : d.toISOString();
}

const hasText = (v) => typeof v === 'string' && v !== '';

// The rule file label of one row, as escaped HTML. Decided only by rule_file_hash and rule_file_state; a stored value outside the
// known states is never shown.
function ruleFileLabel(row) {
  const hash = row.rule_file_hash;
  const state = row.rule_file_state;
  if ((hash === null || hash === undefined) && (state === null || state === undefined)) return escHtml(LABEL_BEFORE);
  if (state === 'no-product') return escHtml(LABEL_NO_PRODUCT);
  if (state === 'file') return escHtml(LABEL_FILE) + ' ' + (hasText(hash) ? '<code>' + escHtml(hash) + '</code>' : escHtml(LABEL_HASH_MISSING));
  if (typeof state === 'string' && Object.prototype.hasOwnProperty.call(STATE_LABELS, state)) return escHtml(STATE_LABELS[state]);
  return escHtml(LABEL_UNKNOWN);
}

const cell = (name, label, valueHtml) => '<td data-gr-cell="' + name + '"><span>' + escHtml(label) + ':</span> <span class="gr-v">' + valueHtml + '</span></td>';
const head = (labels) => '<thead><tr>' + labels.map((l) => '<th scope="col">' + escHtml(l) + '</th>').join('') + '</tr></thead>';

function pageHref(feature, page) {
  if (feature === null) return page > 1 ? PATH + '?page=' + page : PATH;
  return PATH + '?feature=' + encodeURIComponent(feature) + (page > 1 ? '&page=' + page : '');
}

function pager(feature, page, size, shownCount, hasNext) {
  const first = (page - 1) * size + 1;
  const links = [];
  if (page > 1) links.push('<a href="' + escHtml(pageHref(feature, page - 1)) + '">Previous</a>');
  if (hasNext) links.push('<a href="' + escHtml(pageHref(feature, page + 1)) + '">Next</a>');
  return '<nav class="gr-pager" aria-label="Result pages"><p>Showing ' + first + ' to ' + (first + shownCount - 1) + '</p>' + links.join(' ') + '</nav>';
}

const top = (extra) => '<h1>Recorded check results</h1>' + extra + '<p><a href="/gates">Back to the gates view</a></p>';
const wrap = (inner) => '<style>' + RESULTS_CSS + '</style><div class="gr">' + inner + '</div>';

// The features of the organisation: `features` are the rows shown (at most 25), `page` the page number, `hasNext` whether a next page exists.
function renderFeatureList(args) {
  const features = args.features || [];
  const rows = features.map((f) => '<tr data-gr-row>' +
    cell('feature', 'Feature', '<a data-gr-feature href="' + escHtml(pageHref(String(f.feature_slug), 1)) + '">' + escHtml(f.feature_slug) + '</a>') +
    cell('count', 'Results', escHtml(Number.isFinite(Number(f.result_count)) ? String(Number(f.result_count)) : '0')) +
    cell('latest', 'Latest recorded', escHtml(timeText(f.last_recorded_at))) + '</tr>').join('');
  return wrap(top('<p>Each feature with recorded check results, most recent first.</p>') +
    '<table data-gr="results">' + head(['Feature', 'Results', 'Latest recorded']) + '<tbody>' + rows + '</tbody></table>' +
    pager(null, args.page, FEATURE_PAGE_SIZE, features.length, args.hasNext));
}

// One feature's rows: `rows` are the rows shown (at most 50), newest first.
function renderFeatureRows(args) {
  const rows = (args.rows || []).map((r) => '<tr data-gr-row>' +
    cell('time', 'Recorded', escHtml(timeText(r.recorded_at))) +
    cell('stage', 'Stage', escHtml(r.stage)) +
    cell('story', 'Story', escHtml(hasText(r.story_id) ? r.story_id : NO_STORY)) +
    cell('check', 'Check', escHtml(r.check_id)) +
    cell('result', 'Result', escHtml(r.result)) +
    cell('mode', 'Mode', escHtml(r.mode)) +
    cell('actor', 'Confirmed by', escHtml(r.actor)) +
    cell('rule', 'Rule file', ruleFileLabel(r)) + '</tr>').join('');
  return wrap(top('<p><a href="' + PATH + '">All features</a></p><h2>' + escHtml(args.feature) + '</h2>') +
    '<table data-gr="results">' + head(['Recorded', 'Stage', 'Story', 'Check', 'Result', 'Mode', 'Confirmed by', 'Rule file']) + '<tbody>' + rows + '</tbody></table>' +
    pager(args.feature, args.page, ROW_PAGE_SIZE, (args.rows || []).length, args.hasNext));
}

// Nothing to list. `kind` is 'list' or 'feature' on the first page; any later page past the last says so with a link to page 1. The feature
// name is never echoed, so a feature that nobody has and one only another organisation has give the same page.
function renderEmpty(kind, page, feature) {
  if (page > 1) return wrap(top('') + '<p>' + escHtml(NO_RESULTS_PAGE) + '</p><p><a href="' + escHtml(pageHref(kind === 'feature' ? feature : null, 1)) + '">Go to page 1</a></p>');
  return wrap(top('') + '<p>' + escHtml(kind === 'feature' ? NO_RESULTS_FEATURE : NO_RESULTS) + '</p>');
}

function renderUnreadable() {
  return wrap(top('') + '<div class="gr-notice" role="alert"><p>' + escHtml(UNREADABLE) + '</p></div>');
}

module.exports = {
  FEATURE_PAGE_SIZE, ROW_PAGE_SIZE, RESULTS_CSS, parsePage, timeText, ruleFileLabel, renderFeatureList, renderFeatureRows, renderEmpty, renderUnreadable,
};
