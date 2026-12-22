'use strict';

// gac-s11a: the display of a proposed organisation rule file next to the platform's own values and the file in force. Pure display: it
// interprets nothing (ADR-013) and makes no read or call (ADR-012); the proposed values come from interpretTenantRules, the platform
// values from loadPlatformFloors and the in force answer from the gates view's resolver call, all passed in by the route. Nothing is
// stored or logged. Everything that came from the pasted text is escaped (MC-SEC-01) through escHtml of the shared shell, and the
// shared rows (added checks, declared checks, rejected entries) come from gates-check-rows.js, reused by gac-s11b and gac-s18d.

const { escHtml } = require('../utils/html-shell');
const { SETTINGS_ROWS } = require('./gates-settings');
const { renderAddedCheckRows, renderDeclaredCheckRows, renderRejectedEntries, CHECK_ROWS_CSS } = require('./gates-check-rows');

const NOTHING_CHANGED = "Nothing has changed. This takes effect only after a pull request with this file is merged to your repository's default branch and the rule file is refreshed.";
const FORM_SENTENCE = 'Nothing you paste here is saved or sent to your repository.';
const VERSION_2_SENTENCE = 'A file with added checks or declared continuous integration checks needs schemaVersion 2, and an older command line refuses a version 2 file.';
const DECLARED_SENTENCE = 'Declared checks run in your own continuous integration; the platform does not judge them.';
const WOULD_APPLY = 'A rejected setting is not applied: the platform value would apply.';
const NOT_RECOGNISED_MAX = 20;
const NOT_RECOGNISED_POINTS = 100;
const CONTROL = /[\u0000-\u001f\u007f]/g;

// Tokens only. The comparison and the added check lists share the row styles of gates-check-rows.js (a table above 768 pixels, a block
// per row at 768 pixels and below); this adds the page, the notices and the form.
const PROPOSAL_CSS = [
  '.gpc{max-width:1150px;overflow-wrap:anywhere}',
  '.gpc h1{font-size:20px;margin:0 0 4px}.gpc h2{font-size:16px;margin:24px 0 8px}.gpc h3{font-size:14px;margin:12px 0 4px}',
  '.gpc p{margin:4px 0;color:var(--ink-2)}',
  '.gpc code{font-family:var(--mono);overflow-wrap:anywhere}',
  '.gpc .gpc-notice{border:1px solid var(--warn);background:var(--warn-soft);border-radius:8px;padding:10px 14px;margin:12px 0;color:var(--ink)}',
  '.gpc .gpc-notice p{margin:0;color:var(--ink)}',
  '.gpc .gpc-note{color:var(--ink-2)}',
  '.gpc .gpc-note-text{white-space:pre-wrap;color:var(--ink)}',
  '.gpc ul{margin:4px 0;padding-left:24px}',
  '.gpc form{margin:12px 0}',
  '.gpc label{display:block;font-weight:600;color:var(--ink);margin:12px 0 4px}',
  '.gpc textarea{box-sizing:border-box;display:block;width:100%;max-width:100%;min-height:220px;padding:8px 12px;font-family:var(--mono);font-size:13px;color:var(--ink);background:var(--surface-2);border:1px solid var(--line);border-radius:8px}',
  '.gpc textarea:focus-visible,.gpc a:focus-visible{outline:3px solid var(--warn);outline-offset:2px}',
  '.gpc form p{margin:8px 0}',
].join('\n');

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v) => (v === undefined || v === null ? '' : String(v));
const safe = (v, n) => { const p = Array.from(str(v).replace(CONTROL, '�')); return escHtml(p.length > n ? p.slice(0, n).join('') + '…' : p.join('')); };

function platformValue(platform, row) {
  const p = isObject(platform) ? platform : {};
  if (row.kind === 'floor') return isObject(p.floors) ? p.floors[row.key] : undefined;
  return isObject(p.platformModes) ? p.platformModes[row.key] : undefined;
}
function settingValue(settings, row) {
  if (!isObject(settings)) return undefined;
  if (row.kind === 'floor') return settings[row.key];
  return isObject(settings.modes) ? settings.modes[row.key] : undefined;
}

// What the resolver said about the file in force, as one of three kinds: a file (its settings), the platform values (no file is in force)
// or unknown (it could not be read). A failure is said in words; the other two columns are still shown.
function inForceKind(inForce) {
  const unknown = (why) => ({ kind: 'unknown', note: 'the rule file in force could not be read' + (why ? ' (' + why + ')' : '') });
  if (!isObject(inForce)) return unknown('');
  if (inForce.state === 'file' && isObject(inForce.settings)) return { kind: 'file', settings: inForce.settings };
  if (inForce.state === 'no-file' || inForce.state === 'no-repository' || inForce.state === 'no-product') return { kind: 'platform', note: 'no rule file is in force' };
  if (inForce.state === 'not-read-test-mode') return { kind: 'platform', note: 'rule files are not read in test mode' };
  if (inForce.state === 'malformed') return unknown('it is malformed');
  if (inForce.state === 'unreadable') return unknown(str(inForce.class));
  return unknown('');
}

function buildRow(row, platform, proposed, inForce, rejections) {
  const plat = platformValue(platform, row);
  const proposedValue = settingValue(proposed.settings, row);
  const proposedShown = proposedValue === undefined ? plat : proposedValue;
  const rejected = rejections.some((r) => isObject(r) && r.setting === row.label);
  const ifs = inForceKind(inForce);
  let inForceValue;
  let inForceNote;
  if (ifs.kind === 'file') {
    const given = settingValue(ifs.settings, row);
    inForceValue = given === undefined ? plat : given;
    inForceNote = str(inForceValue) !== str(plat) ? 'set by your organisation' : 'the platform value';
  } else if (ifs.kind === 'platform') {
    inForceValue = plat;
    inForceNote = ifs.note;
  } else {
    inForceValue = undefined;
    inForceNote = ifs.note;
  }
  let note;
  if (rejected) note = 'rejected: the platform value would apply';
  else if (inForceValue !== undefined && str(proposedShown) === str(inForceValue)) note = str(proposedShown) !== str(plat) ? 'already in force for your organisation' : 'no change';
  else if (str(proposedShown) !== str(plat)) note = 'raised for your organisation only';
  else note = inForceValue !== undefined ? "back to the platform value (your organisation's setting is removed)" : 'no change';
  const changes = !rejected && (note === 'raised for your organisation only' || note.indexOf('back to the platform value') === 0);
  const html = '<tr data-gpc-row><th scope="row">' + escHtml(row.label) + '</th>' +
    '<td data-gpc-value="platform"><span>Platform:</span> <span class="gpc-v">' + escHtml(str(plat)) + '</span></td>' +
    '<td data-gpc-value="proposed"><span>Proposed:</span> <span class="gpc-v">' + escHtml(str(proposedShown)) + '</span> <span class="gpc-note">' + escHtml(note) + '</span></td>' +
    '<td data-gpc-value="inforce"><span>In force:</span> <span class="gpc-v">' + (inForceValue === undefined ? 'not known' : escHtml(str(inForceValue))) + '</span> <span class="gpc-note">' + escHtml(inForceNote) + '</span></td></tr>';
  return { html, changes, rejected };
}

function renderTable(rows) {
  return '<table class="gcr-table" data-gpc="compare"><thead><tr><th scope="col">Setting</th><th scope="col">Platform</th><th scope="col">Proposed</th><th scope="col">In force</th></tr></thead><tbody>' +
    rows.map((r) => r.html).join('') + '</tbody></table>';
}

function renderNotRecognised(list) {
  if (!Array.isArray(list) || !list.length) return '';
  const shown = list.slice(0, NOT_RECOGNISED_MAX);
  const more = list.length - shown.length;
  return '<h3>Not recognised</h3><ul>' + shown.map((k) => '<li>' + safe(k, NOT_RECOGNISED_POINTS) + '</li>').join('') + '</ul>' +
    (more > 0 ? '<p>and ' + more + ' more not shown</p>' : '');
}

function renderChecks(proposed) {
  const added = Array.isArray(proposed.addedChecks) ? proposed.addedChecks : [];
  const declared = Array.isArray(proposed.ciChecks) ? proposed.ciChecks : [];
  const rejections = Array.isArray(proposed.rejections) ? proposed.rejections : [];
  const touched = added.length > 0 || declared.length > 0 || rejections.some((r) => isObject(r) && /^(addedChecks|ciChecks)/.test(str(r.setting)));
  let out = '';
  if (added.length) out += '<h3>Added checks</h3><p>Each check as the platform would read it.</p>' + renderAddedCheckRows(added);
  if (declared.length) out += '<h3>Declared continuous integration checks</h3><p>' + escHtml(DECLARED_SENTENCE) + '</p>' + renderDeclaredCheckRows(declared);
  if (proposed.schemaVersion === 2 && touched) out += '<p>' + escHtml(VERSION_2_SENTENCE) + '</p>';
  return out;
}

/**
 * The HTML of the result: what the proposed file would read as. Pure.
 * @param {{platform: object, inForce: (object|null), proposed: object}} args
 *   platform: loadPlatformFloors(); inForce: the resolver's answer for the chosen product, or null when it could not be asked;
 *   proposed: interpretTenantRules(pastedText, platform.floors, platform.platformModes).
 */
function buildProposalView(args) {
  const a = args || {};
  const proposed = isObject(a.proposed) ? a.proposed : {};
  const notice = '<div class="gpc-notice" role="status"><p>' + escHtml(NOTHING_CHANGED) + '</p></div>';
  const hash = typeof proposed.hash === 'string' && proposed.hash && proposed.hash !== 'none'
    ? '<p data-gpc="hash">Hash of this text (SHA-256): <code>' + escHtml(proposed.hash) + '</code>. After the merge, the rule file in force shows the same hash.</p>' : '';
  if (proposed.state === 'malformed') {
    const reason = Array.isArray(proposed.notices) && proposed.notices[0] ? str(proposed.notices[0].text) : 'the file could not be read';
    return '<div data-gpc="result"><h2>Result of the check</h2>' + notice +
      '<div class="gpc-notice" role="alert"><p><strong>This file would be refused.</strong> The reason: ' + escHtml(reason) + '. If this file were merged, the stage would be refused until the file is fixed.</p></div>' +
      hash + '</div>';
  }
  const rejections = Array.isArray(proposed.rejections) ? proposed.rejections : [];
  const rows = SETTINGS_ROWS.map((row) => buildRow(row, a.platform, proposed, a.inForce, rejections));
  const changed = rows.filter((r) => r.changes).length;
  const summary = changed === 0 ? 'This file changes no setting.' : 'This file changes ' + changed + (changed === 1 ? ' setting.' : ' settings.');
  return '<div data-gpc="result"><h2>Result of the check</h2>' + notice +
    '<h3>Settings</h3><p>' + escHtml(summary) + '</p>' + renderTable(rows) +
    (rejections.length ? '<h3>Rejected</h3><p>' + escHtml(WOULD_APPLY) + '</p>' + renderRejectedEntries(rejections) : '') +
    renderNotRecognised(proposed.notRecognised) +
    (typeof proposed.note === 'string' && proposed.note ? '<h3>Note from your organisation</h3><p class="gpc-note-text">' + escHtml(proposed.note) + '</p>' : '') +
    renderChecks(proposed) + hash + '</div>';
}

/**
 * The form: a labelled text area, the CSRF field, the product and the sentence that nothing is saved or sent.
 * @param {{csrfHtml: string, productId: (string|null), text: string}} args  csrfHtml: csrfField(token) from the shared guard
 */
function renderCheckForm(args) {
  const a = args || {};
  return '<h2>Paste the rule file you propose</h2><form method="post" action="/gates/rules/check">' + str(a.csrfHtml) +
    (a.productId ? '<input type="hidden" name="product" value="' + escHtml(a.productId) + '">' : '') +
    '<label for="gpc-text">Proposed rule file (the text of governance/tenant-rules.json)</label>' +
    '<textarea id="gpc-text" name="rules" rows="14" spellcheck="false">' + escHtml(str(a.text)) + '</textarea>' +
    '<p>' + escHtml(FORM_SENTENCE) + '</p>' +
    '<button type="submit" class="sw-btn sw-btn--primary">Check this file</button></form>';
}

/** The whole page body: style, heading, the result (when there is one), the form and the way back. */
function renderCheckPage(args) {
  const a = args || {};
  const back = a.productId ? '/gates?product=' + encodeURIComponent(a.productId) : '/gates';
  return '<style>' + PROPOSAL_CSS + '\n' + CHECK_ROWS_CSS + '</style><div class="gpc"><h1>Check a proposed rule file</h1>' +
    "<p>Paste the rule file you intend to propose. The platform reads it with the same reader it uses for your organisation's rule file and shows what would be in force and what would be rejected. It changes nothing.</p>" +
    str(a.view) + renderCheckForm(a) + '<p><a href="' + escHtml(back) + '">Back to the gates view</a></p></div>';
}

module.exports = { buildProposalView, renderCheckForm, renderCheckPage, PROPOSAL_CSS, NOTHING_CHANGED, FORM_SENTENCE, VERSION_2_SENTENCE };
