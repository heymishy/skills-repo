'use strict';

// gac-s11a: the rows of an organisation's added checks, declared continuous integration checks and rejected entries, shared by the
// proposed rule file check (gac-s11a), the proposals view (gac-s11b) and the gates view (gac-s18d). Pure display: it interprets nothing
// (ADR-013), reads nothing and makes no call; every value arrives from the one reader (interpretTenantRules) or from the resolver.
// Every value is coerced to text, stripped of control characters, cut and escaped (MC-SEC-01): the reader keeps a rejection's `setting`
// as the file's own key text (cut to 100 characters, control characters not removed), `given` as a cut value, and accepts an empty
// `message`, which is shown like null. Requires only escHtml from the shared shell, never a route module (a require cycle).

const { escHtml } = require('../utils/html-shell');

const CHECK_TYPE_WORDS = Object.freeze({
  'heading-present': 'heading present',
  'text-present': 'text present',
  'text-absent': 'text absent',
  'field-filled': 'field filled',
});

const MAX_ROWS = 50;
const VALUE_POINTS = 200;
const SETTING_POINTS = 100;
const CONTROL = /[\u0000-\u001f\u007f]/g;

// Tokens only. A table above 768 pixels; at 768 pixels and below each row is a block whose text labels (in the markup, never CSS content)
// are shown. Above 768 pixels the in-cell labels are visually hidden with a clip rule, so they stay in the reading order.
const CHECK_ROWS_CSS = [
  '.gcr-table{width:100%;border-collapse:collapse;margin:8px 0}',
  '.gcr-table th,.gcr-table td{position:relative;text-align:left;padding:8px 12px;border-bottom:1px solid var(--line);vertical-align:top;overflow-wrap:anywhere}',
  '.gcr-table thead th{color:var(--ink-2);font-weight:600}',
  '.gcr-table tbody th{font-weight:600;color:var(--ink)}',
  '.gcr-rejected{margin:4px 0;padding-left:24px;overflow-wrap:anywhere}',
  '.gcr-more{margin:4px 0;color:var(--ink-2)}',
  '@media (min-width:769px){.gcr-table td>span:first-child{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);clip-path:inset(50%);white-space:nowrap;border:0}}',
  '@media (max-width:768px){',
  '.gcr-table,.gcr-table tbody,.gcr-table tr,.gcr-table th,.gcr-table td{display:block;width:auto}',
  '.gcr-table thead{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);clip-path:inset(50%);white-space:nowrap;border:0}',
  '.gcr-table tr{padding:8px 0;border-bottom:1px solid var(--line)}',
  '.gcr-table th,.gcr-table td{border:0;padding:2px 0}',
  '.gcr-table td>span:first-child{font-weight:600;color:var(--ink-2)}',
  '}',
].join('\n');

// A value as safe, bounded display text: text, no control character, at most n characters (a cut value ends with an ellipsis).
function show(value, n) {
  const text = value === undefined || value === null ? '' : String(value).replace(CONTROL, '�');
  const points = Array.from(text);
  return escHtml(points.length > n ? points.slice(0, n).join('') + '…' : text);
}
const orWords = (value, words, n) => (value === undefined || value === null || value === '' ? words : show(value, n || VALUE_POINTS));
const list = (entries) => (Array.isArray(entries) ? entries.filter((e) => e && typeof e === 'object') : []);

const cell = (label, inner) => '<td data-gcr-cell><span>' + label + ':</span> <span class="gcr-v">' + inner + '</span></td>';
const more = (total) => (total > MAX_ROWS ? '<p class="gcr-more">and ' + (total - MAX_ROWS) + ' more not shown</p>' : '');

function table(kind, heads, rows) {
  return '<table class="gcr-table" data-gcr="' + kind + '"><thead><tr>' + heads.map((h) => '<th scope="col">' + h + '</th>').join('') +
    '</tr></thead><tbody>' + rows + '</tbody></table>';
}

/**
 * The rows of valid added checks as the reader would keep them: name, stage, check type in words, the text it looks for, mode, message.
 * @param {Array<object>} entries  - the reader's `addedChecks`
 * @param {{prefix?: string}} [options]  - prefix: put before each name (gac-s18d shows the id the platform records, org-check:<name>)
 * @returns {string} the HTML of one table, or '' when there is no entry
 */
function renderAddedCheckRows(entries, options) {
  const all = list(entries);
  if (!all.length) return '';
  const prefix = options && typeof options.prefix === 'string' ? options.prefix : '';
  const rows = all.slice(0, MAX_ROWS).map((e) => '<tr data-gcr-row><th scope="row">' + show(prefix + (e.name === undefined || e.name === null ? '' : e.name), VALUE_POINTS) + '</th>' +
    cell('Stage', orWords(e.stage, 'no stage')) +
    cell('Check type', Object.prototype.hasOwnProperty.call(CHECK_TYPE_WORDS, e.type) ? CHECK_TYPE_WORDS[e.type] : orWords(e.type, 'no type')) +
    cell('Looks for', orWords(e.text, 'no text')) +
    cell('Mode', orWords(e.mode, 'warn')) +
    cell('Message', orWords(e.message, 'no message')) + '</tr>').join('');
  return table('added', ['Name', 'Stage', 'Check type', 'Looks for', 'Mode', 'Message'], rows) + more(all.length);
}

/**
 * The rows of declared continuous integration checks (declared only: the platform does not judge them).
 * @param {Array<object>} entries  - the reader's `ciChecks`
 * @returns {string} the HTML of one table, or '' when there is no entry
 */
function renderDeclaredCheckRows(entries) {
  const all = list(entries);
  if (!all.length) return '';
  const rows = all.slice(0, MAX_ROWS).map((e) => '<tr data-gcr-row><th scope="row">' + show(e.name, VALUE_POINTS) + '</th>' +
    cell('Workflow file', orWords(e.workflowFile, 'no file')) +
    cell('Job', orWords(e.job, 'no job')) +
    cell('Guards', orWords(e.guards, 'no stage')) +
    cell('Description', orWords(e.description, 'no description')) + '</tr>').join('');
  return table('declared', ['Name', 'Workflow file', 'Job', 'Guards', 'Description'], rows) + more(all.length);
}

/**
 * Rejected entries and settings as the reader gave them: the setting, the value given and the reason. The setting may hold the file's
 * own key text, so it is cut to 100 characters and escaped.
 * @param {Array<{setting: string, given: *, floor: *, reason: string}>} rejections
 * @returns {string} an HTML list, or '' when there is none
 */
function renderRejectedEntries(rejections) {
  const all = list(rejections);
  if (!all.length) return '';
  const items = all.slice(0, MAX_ROWS).map((r) => '<li data-gcr-rejected><span class="gcr-setting">' + show(r.setting, SETTING_POINTS) + '</span> (value given: <span class="gcr-given">' +
    (r.given === undefined || r.given === null ? 'null' : show(r.given, VALUE_POINTS)) + '</span>): ' + show(r.reason, VALUE_POINTS) + '</li>').join('');
  return '<ul class="gcr-rejected" data-gcr="rejected">' + items + '</ul>' + more(all.length);
}

module.exports = { renderAddedCheckRows, renderDeclaredCheckRows, renderRejectedEntries, CHECK_TYPE_WORDS, CHECK_ROWS_CSS };
