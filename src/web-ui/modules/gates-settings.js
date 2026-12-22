'use strict';

// gac-s10c4a: the gates view's settings block. buildSettingsView is the one place the table, the platform fault blocks, the rejection
// and not recognised lists, the note, the high minimum notices, the hash line and the continuous integration note are decided, and it
// returns the HTML string for view.settings. Display only: it computes no rule and no hash (ADR-013); the values come from the
// resolver (the organisation column) and from loadPlatformFloors (the Platform column), and the hash from the recorded row.
// It requires escHtml from the shared shell, never from routes/gates.js (that would be a require cycle). Everything that came from a
// file, a hash or a recorded time is escaped. It reads no request data of any kind.

const { escHtml } = require('../utils/html-shell');
const { renderRuleText, RULE_TEXT_CSS } = require('./gates-rule-text');
const { renderOrgChecks, isAddedChecksRejection, ORG_CHECKS_CSS } = require('./gates-org-checks');
const { renderDeclaredCi, isCiChecksRejection, DECLARED_CI_CSS } = require('./gates-declared-ci');

const STAGES = ['discovery', 'benefit-metric', 'definition', 'test-plan', 'definition-of-ready'];
const ROWS = [
  { label: 'thresholds.acceptanceCriteriaMinimum', kind: 'floor', key: 'acceptanceCriteriaMinimum' },
  { label: 'thresholds.givenWhenThenMinimum', kind: 'floor', key: 'givenWhenThenMinimum' },
].concat(STAGES.map((stage) => ({ label: 'modes.' + stage, kind: 'mode', key: stage })));

const CI_NOTE = 'Continuous integration only reports organisation rules on a pull request; it does not block the pull request.';
const CHANGED_NOTICE = 'The rule file changed since the last confirmation.';
const NO_RESULT = 'No result recorded for this product yet';
// gac-s10c4b: the lines above the table when there is no organisation column, and the test mode line (that one state only, in test mode only).
const LINE_PLATFORM = "These are the platform's own values.";
const LINE_NOT_IN_FORCE = LINE_PLATFORM + " Your organisation's file is not in force.";
const LINE_TEST_MODE = 'Rule files are not read in test mode';
const HASH_UNREADABLE = 'The last recorded hash could not be read.';
const BEFORE_RULE_FILES = 'recorded before rule files existed';
const HIGH_MINIMUM = 10;
const NOT_RECOGNISED_MAX = 20;
const NOT_RECOGNISED_POINTS = 100;
// The states whose hash the resolver really computed or confirmed absent; an over 1 MB malformed file has none and is never compared.
const COMPARABLE_STATES = new Set(['file', 'no-file', 'malformed']);

// Tokens only. A table above 768 pixels; at 768 pixels and below each row is a block whose text labels (in the page, never CSS content)
// are shown. Above 768 pixels the labels are visually hidden with a clip rule, so they stay in the reading order.
const SETTINGS_CSS = [
  '.gv .gv-settings{position:relative;margin:16px 0}',
  '.gv .gv-settings h2{font-size:16px;margin:0 0 8px}.gv .gv-settings h3{font-size:14px;margin:12px 0 4px}',
  '.gv .gv-settings table{width:100%;border-collapse:collapse}',
  '.gv .gv-settings th,.gv .gv-settings td{position:relative;text-align:left;padding:8px 12px;border-bottom:1px solid var(--line);vertical-align:top}',
  '.gv .gv-settings thead th{color:var(--ink-2);font-weight:600}',
  '.gv .gv-settings tbody th{font-weight:600;color:var(--ink)}',
  '.gv .gv-settings .gv-force{color:var(--ink-2)}',
  '.gv .gv-settings ul{margin:4px 0;padding-left:24px}',
  '.gv .gv-settings .gv-note{white-space:pre-wrap;color:var(--ink)}',
  '.gv .gv-settings .gv-hash,.gv .gv-settings .gv-ci-note{margin:12px 0}',
  '@media (min-width:769px){.gv .gv-settings td>span:first-child{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);clip-path:inset(50%);white-space:nowrap;border:0}}',
  '@media (max-width:768px){',
  '.gv .gv-settings table,.gv .gv-settings tbody,.gv .gv-settings tr,.gv .gv-settings th,.gv .gv-settings td{display:block;width:auto}',
  '.gv .gv-settings thead{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);clip-path:inset(50%);white-space:nowrap;border:0}',
  '.gv .gv-settings tr{padding:8px 0;border-bottom:1px solid var(--line)}',
  '.gv .gv-settings th,.gv .gv-settings td{border:0;padding:2px 0}',
  '.gv .gv-settings td>span:first-child{font-weight:600;color:var(--ink-2)}',
  '}',
  RULE_TEXT_CSS,
  ORG_CHECKS_CSS,
  DECLARED_CI_CSS,
].join('\n');

const str = (v) => (v === undefined || v === null ? '' : String(v));
const cutPoints = (v, n) => Array.from(str(v)).slice(0, n).join('');
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

function platformValue(platform, row) {
  const p = isObject(platform) ? platform : {};
  if (row.kind === 'floor') return isObject(p.floors) ? p.floors[row.key] : undefined;
  return isObject(p.platformModes) ? p.platformModes[row.key] : undefined;
}

// The effective organisation value, or undefined when the resolver gave no value for the row (the platform value then stands).
function organisationValue(settings, row) {
  if (row.kind === 'floor') return settings[row.key];
  return isObject(settings.modes) ? settings.modes[row.key] : undefined;
}

// What the table's lead says. `usable` is the one state with an organisation column (no lead). No resolver result (a tenant with no product with
// a repository) and the states no-file and no-repository say the platform values apply; every other answer, including one this view does not know,
// is shown as an unreadable file, so the organisation column is never shown without a usable result.
function renderLead(resolved, usable) {
  if (usable) return '';
  const line = (text) => '<p class="gv-lead">' + escHtml(text) + '</p>';
  const state = isObject(resolved) ? resolved.state : null;
  if (resolved === null || state === 'no-file' || state === 'no-repository') return line(LINE_PLATFORM);
  if (state === 'not-read-test-mode' && process.env.NODE_ENV === 'test') return line(LINE_PLATFORM) + line(LINE_TEST_MODE);
  return line(LINE_NOT_IN_FORCE);
}

function renderFaults(platform) {
  const notices = isObject(platform) && Array.isArray(platform.notices) ? platform.notices : [];
  return notices.filter((n) => isObject(n) && typeof n.text === 'string' && n.text).map((n) =>
    '<div class="gv-notice" role="alert"><p>' + escHtml('Platform fault: ' + n.text + '.') + '</p></div>').join('');
}

function renderTable(platform, settings) {
  const withColumn = !!settings;
  const head = '<thead><tr><th scope="col">Setting</th><th scope="col">Platform</th>' + (withColumn ? '<th scope="col">Your organisation</th>' : '') + '</tr></thead>';
  const body = ROWS.map((row) => {
    const plat = platformValue(platform, row);
    let cells = '<th scope="row">' + escHtml(row.label) + '</th>' +
      '<td data-gv-value="platform"><span>Platform:</span> <span class="gv-v">' + escHtml(str(plat)) + '</span></td>';
    if (withColumn) {
      const given = organisationValue(settings, row);
      const effective = given === undefined ? plat : given;
      const own = str(effective) !== str(plat);
      cells += '<td data-gv-value="organisation"><span>Your organisation:</span> <span class="gv-v">' + escHtml(str(effective)) + '</span> ' +
        '<span class="gv-force">' + (own ? 'In force: your organisation' : 'In force: platform') + '</span></td>';
    }
    return '<tr data-gv-row>' + cells + '</tr>';
  }).join('');
  return '<table>' + head + '<tbody>' + body + '</tbody></table>';
}

function renderHighMinimums(settings) {
  const out = [];
  const criteria = settings.acceptanceCriteriaMinimum;
  const gwt = settings.givenWhenThenMinimum;
  if (Number.isFinite(criteria) && criteria >= HIGH_MINIMUM) out.push('Stories need ' + criteria + ' acceptance criteria to pass, and stories with fewer will fail');
  if (Number.isFinite(gwt) && gwt >= HIGH_MINIMUM) out.push('Stories need ' + gwt + ' Given/When/Then criteria to pass, and stories with fewer will fail');
  return out.map((t) => '<div class="gv-notice" role="alert"><p>' + escHtml(t) + '</p></div>').join('');
}

function renderRejections(resolved) {
  // gac-s18d and gac-s13: the rejections of added checks and of declared checks are shown once, in their own blocks.
  const list = Array.isArray(resolved.rejections) ? resolved.rejections.filter((r) => isObject(r) && !isAddedChecksRejection(r) && !isCiChecksRejection(r)) : [];
  if (!list.length) return '';
  return '<h3>Rejected</h3><ul>' + list.map((r) => '<li>' + escHtml(str(r.setting) + ': ' + str(r.given) + ' ' + str(r.reason)) + '</li>').join('') + '</ul>';
}

function renderNotRecognised(resolved) {
  const list = Array.isArray(resolved.notRecognised) ? resolved.notRecognised : [];
  if (!list.length) return '';
  const shown = list.slice(0, NOT_RECOGNISED_MAX);
  const more = list.length - shown.length;
  return '<h3>Not recognised</h3><ul>' + shown.map((k) => '<li>' + escHtml(cutPoints(k, NOT_RECOGNISED_POINTS)) + '</li>').join('') + '</ul>' +
    (more > 0 ? '<p class="gv-more">and ' + more + ' more not shown</p>' : '');
}

function renderNote(resolved) {
  if (typeof resolved.note !== 'string' || !resolved.note) return '';
  return '<h3>Note from your organisation</h3><p class="gv-note">' + escHtml(resolved.note) + '</p>';
}

// The hash line. `hashRow` is { hash, recordedAt }, null for no row, or undefined when there is no product.
function renderHashLine(resolved, hashRow, hashError) {
  const line = (text) => '<p>' + escHtml(text) + '</p>';
  if (hashError) return '<div class="gv-hash">' + line(HASH_UNREADABLE) + '</div>';
  if (hashRow === undefined) return '';
  if (hashRow === null) return '<div class="gv-hash">' + line(NO_RESULT) + '</div>';
  if (!isObject(hashRow) || (hashRow.hash !== null && typeof hashRow.hash !== 'string')) return '<div class="gv-hash">' + line(HASH_UNREADABLE) + '</div>';
  if (hashRow.hash === null) return '<div class="gv-hash">' + line('Last recorded hash: ' + BEFORE_RULE_FILES) + '</div>';
  const when = typeof hashRow.recordedAt === 'string' && hashRow.recordedAt ? ', recorded ' + hashRow.recordedAt : '';
  const recorded = line('Last recorded hash: ' + hashRow.hash + when);
  const state = isObject(resolved) ? resolved.state : null;
  const now = isObject(resolved) ? resolved.hash : null;
  const comparable = COMPARABLE_STATES.has(state) && typeof now === 'string' && now && !(state === 'malformed' && now === 'none');
  if (comparable && now !== hashRow.hash) return '<div class="gv-hash">' + line(CHANGED_NOTICE) + recorded + line('Hash now in force: ' + now) + '</div>';
  return '<div class="gv-hash">' + recorded + '</div>';
}

// gac-s11a: the one link to the proposed rule file check, shown only when the caller gives its address (a product is chosen).
function renderCheckLink(href) {
  if (typeof href !== 'string' || !href) return '';
  return '<p class="gv-check-link"><a href="' + escHtml(href) + '">Check a proposed rule file</a></p>';
}

/**
 * The HTML string for view.settings.
 * @param {{resolved: object|null, platform: object, hashRow?: ({hash: (string|null), recordedAt: string}|null), hashError?: boolean}} args
 *   resolved: the resolver's one answer for the selected product, or null when no resolver call was made;
 *   platform: loadPlatformFloors() ({ floors, platformModes, notices });
 *   hashRow: the last recorded row, null for no row, undefined when there is no product; hashError: the hash query threw.
 */
function buildSettingsView(args) {
  const a = args || {};
  const resolved = isObject(a.resolved) ? a.resolved : null;
  const usable = !!resolved && resolved.state === 'file' && isObject(resolved.settings);
  const settings = usable ? resolved.settings : null;
  return '<div class="gv-settings" data-gv="settings"><h2>Settings</h2>' +
    renderFaults(a.platform) +
    renderLead(resolved, usable) +
    renderTable(a.platform, settings) +
    (usable ? renderHighMinimums(settings) + renderOrgChecks(resolved) : '') +
    renderDeclaredCi(resolved) +
    (usable ? renderRejections(resolved) + renderNotRecognised(resolved) + renderNote(resolved) : '') +
    renderRuleText(resolved) +
    renderHashLine(resolved, a.hashRow, a.hashError === true) +
    renderCheckLink(a.proposalHref) +
    '<p class="gv-ci-note">' + escHtml(CI_NOTE) + '</p></div>';
}

module.exports = { buildSettingsView, SETTINGS_CSS, CI_NOTE, SETTINGS_ROWS: ROWS };
