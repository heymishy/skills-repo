'use strict';

// gac-s18d: the checks an organisation has added, shown in the settings block of the gates view as org-check:<name>, labelled as the
// organisation's and apart from the platform's, with the entries the reader rejected shown once. Pure display (ADR-013): it interprets nothing,
// reads nothing and makes no call; every value arrives in the one resolved object (addedChecks, rejections, hash, state, settings). Every value
// goes through the shared row display (gates-check-rows.js), which strips control characters, cuts and escapes it (MC-SEC-01). Requires only
// escHtml from the shared shell and the id builder of src/enforcement/added-checks.js, never a route module (a require cycle).

const { escHtml } = require('../utils/html-shell');
const { buildOrgCheckId } = require('../../enforcement/added-checks');
const rows = require('./gates-check-rows');

const HEADING = "Your organisation's checks";
const NONE = 'Your organisation has added no checks.';
const HASH_LABEL = 'Hash of the file in force:';
const JUDGED = 'These checks are judged when a stage is confirmed on the web.';
// The owner's fixed sentence of 2026-12-22 (decisions.md): a check that could not be judged did not run and does not block, whatever its mode.
const NOT_JUDGED = 'A check marked "not judged" did not run when the stage was confirmed, and it does not block, even if its mode is block.';
const REST = 'The rest of the file applies.';
const LABEL = "organisation's check";
const CONTROL = /[\u0000-\u001f\u007f]/g;
const HASH_POINTS = 100;
const END = '<!--/org-checks-->';

const ORG_CHECKS_CSS = [
  rows.CHECK_ROWS_CSS,
  '.gv .gv-org-checks{margin:12px 0}',
  '.gv .gv-org-checks h3{font-size:14px;margin:12px 0 4px}.gv .gv-org-checks h4{font-size:14px;margin:12px 0 4px}',
  '.gv .gv-org-checks p{margin:4px 0;overflow-wrap:anywhere}',
  '.gv .gv-org-label{display:inline-block;margin-left:8px;padding:0 6px;border:1px solid var(--line);color:var(--ink-2);font-weight:400}',
].join('\n');

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** True for a rejection that belongs to this block: its setting is `addedChecks` or starts `addedChecks[`. */
function isAddedChecksRejection(r) {
  return isObject(r) && typeof r.setting === 'string' && (r.setting === 'addedChecks' || r.setting.startsWith('addedChecks['));
}

// The id the results record, or the name as it is when it cannot build one (it is escaped by the row display either way).
function withIds(entries) {
  return entries.filter(isObject).map((e) => {
    let name = e.name;
    try { name = buildOrgCheckId(e.name); } catch (_) { /* shown as text, without the prefix */ }
    return Object.assign({}, e, { name });
  });
}

// The words of the label are text in the name cell of each row (the shared row display has no such option).
function labelled(tableHtml) {
  const label = ' <span class="gv-org-label">' + escHtml(LABEL) + '</span>';
  return tableHtml.replace(/(<tr data-gcr-row><th scope="row">[\s\S]*?)<\/th>/g, (m, head) => head + label + '</th>');
}

function hashText(hash) {
  const text = hash === undefined || hash === null ? '' : String(hash).replace(CONTROL, '');
  return escHtml(Array.from(text).slice(0, HASH_POINTS).join(''));
}

/**
 * The block of the organisation's added checks, or '' when the view has no usable file (state other than file, no settings, no object).
 * @param {object|null} resolved  the resolver's one answer
 * @returns {string} HTML
 */
function renderOrgChecks(resolved) {
  if (!isObject(resolved) || resolved.state !== 'file' || !isObject(resolved.settings)) return '';
  const added = Array.isArray(resolved.addedChecks) ? resolved.addedChecks.filter(isObject) : [];
  const mine = (Array.isArray(resolved.rejections) ? resolved.rejections : []).filter(isAddedChecksRejection);
  let out = '<div class="gv-org-checks" data-gv="org-checks"><h3>' + escHtml(HEADING) + '</h3>';
  if (added.length) {
    out += labelled(rows.renderAddedCheckRows(withIds(added))) +
      '<p>' + escHtml(JUDGED) + '</p><p>' + escHtml(NOT_JUDGED) + '</p>';
  } else {
    out += '<p>' + escHtml(NONE) + '</p>';
  }
  out += '<p>' + escHtml(HASH_LABEL) + ' <code>' + hashText(resolved.hash) + '</code></p>';
  if (mine.length) out += '<h4>Rejected entries</h4>' + rows.renderRejectedEntries(mine) + '<p>' + escHtml(REST) + '</p>';
  return out + '</div>' + END;
}

module.exports = { renderOrgChecks, isAddedChecksRejection, ORG_CHECKS_CSS };
