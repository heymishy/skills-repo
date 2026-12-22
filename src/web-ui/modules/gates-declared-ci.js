'use strict';

// gac-s13: the continuous integration checks an organisation declares in its rule file (ciChecks), shown in the gates view as `declared`: a block in the
// settings block, and a `Declared guard: <name>` line under the stage a check names in `guards`. Display only (ADR-013): it interprets nothing, reads
// nothing and makes no call; nothing declared is run, fetched or compared, and nothing here says a declared check passed, failed or was verified.
// Every value arrives in the one resolved object (ciChecks, rejections, state) and goes through the shared row display (gates-check-rows.js), which strips
// control characters, cuts and escapes it (MC-SEC-01). Requires only escHtml from the shared shell and the shared rows, never a route module (a require cycle).

const { escHtml } = require('../utils/html-shell');
const rows = require('./gates-check-rows');

const HEADING = 'Declared by your organisation';
const STATEMENT = "These are declared in your organisation's rule file. The platform did not run or check them.";
const NONE = 'No continuous integration checks are declared.';
const REST = 'The rest of the file applies.';
const LABEL = 'declared';
const GUARD = 'Declared guard: ';
const CONTROL = /[\u0000-\u001f\u007f]/g;
const GUARD_POINTS = 100;
const END = '<!--/declared-ci-->';

const DECLARED_CI_CSS = [
  rows.CHECK_ROWS_CSS,
  '.gv .gv-declared-ci{margin:12px 0}',
  '.gv .gv-declared-ci h3{font-size:14px;margin:12px 0 4px}.gv .gv-declared-ci h4{font-size:14px;margin:12px 0 4px}',
  '.gv .gv-declared-ci p{margin:4px 0;overflow-wrap:anywhere}',
  '.gv .gv-declared-label{display:inline-block;margin-left:8px;padding:0 6px;border:1px solid var(--line);color:var(--ink-2);font-weight:400}',
  '.gv .gv-declared-guard{margin:4px 0;color:var(--ink-2);overflow-wrap:anywhere}',
].join('\n');

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const shownState = (resolved) => isObject(resolved) && (resolved.state === 'file' || resolved.state === 'no-file');

/** True for a rejection that belongs to this block: its setting is `ciChecks` or starts `ciChecks[` (so `ciChecksX` is not ours). */
function isCiChecksRejection(r) {
  return isObject(r) && typeof r.setting === 'string' && (r.setting === 'ciChecks' || r.setting.startsWith('ciChecks['));
}

// The word `declared` is text in the name cell of each row (the shared row display has no such option).
function labelled(tableHtml) {
  const label = ' <span class="gv-declared-label">' + escHtml(LABEL) + '</span>';
  return tableHtml.replace(/(<tr data-gcr-row><th scope="row">[\s\S]*?)<\/th>/g, (m, head) => head + label + '</th>');
}

/**
 * The block of declared checks, or '' when the view has no usable answer (state other than file and no-file).
 * @param {object|null} resolved  the resolver's one answer
 * @returns {string} HTML
 */
function renderDeclaredCi(resolved) {
  if (!shownState(resolved)) return '';
  const declared = Array.isArray(resolved.ciChecks) ? resolved.ciChecks.filter(isObject) : [];
  const mine = (Array.isArray(resolved.rejections) ? resolved.rejections : []).filter(isCiChecksRejection);
  let out = '<div class="gv-declared-ci" data-gv="declared-ci"><h3>' + escHtml(HEADING) + '</h3>';
  out += declared.length ? labelled(rows.renderDeclaredCheckRows(declared)) + '<p>' + escHtml(STATEMENT) + '</p>' : '<p>' + escHtml(NONE) + '</p>';
  if (mine.length) out += '<h4>Rejected entries</h4>' + rows.renderRejectedEntries(mine) + '<p>' + escHtml(REST) + '</p>';
  return out + '</div>' + END;
}

function guardName(name) {
  const text = name === undefined || name === null ? '' : String(name).replace(CONTROL, '�');
  const points = Array.from(text);
  return escHtml(points.length > GUARD_POINTS ? points.slice(0, GUARD_POINTS).join('') + '…' : text);
}

/**
 * The guard lines for the stage list: an object from stage key to HTML, built only in state file, from checks that name a stage in `guards`.
 * @param {object|null} resolved  the resolver's one answer
 * @returns {Object<string,string>}
 */
function renderDeclaredGuards(resolved) {
  const out = Object.create(null);
  if (!isObject(resolved) || resolved.state !== 'file' || !Array.isArray(resolved.ciChecks)) return out;
  resolved.ciChecks.filter((c) => isObject(c) && typeof c.guards === 'string' && c.guards).forEach((c) => {
    out[c.guards] = (out[c.guards] || '') + '<p class="gv-declared-guard">' + escHtml(GUARD) + guardName(c.name) + '</p>';
  });
  return out;
}

module.exports = { renderDeclaredCi, renderDeclaredGuards, isCiChecksRejection, DECLARED_CI_CSS };
