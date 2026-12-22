'use strict';

// gac-s11b: the block "Proposed changes (not in force)" of the gates view. Pure display: it reads nothing and makes no call (ADR-012); the
// list comes from rule-file-proposals.js (which reads through the adapter), the in force answer from the gates view's one resolver call, and
// the proposed values from interpretTenantRules, the one interpreter (ADR-013), through the comparison display of gac-s11a. The platform
// shows what GitHub records and enforces nothing. Every value from GitHub (titles, logins, file text, rejection values) is untrusted: control
// characters are replaced, the text is cut and then escaped (MC-SEC-01). Nothing is logged.

const { escHtml } = require('../utils/html-shell');
const { buildProposalView, PROPOSAL_CSS } = require('./gates-proposal');
const { CHECK_ROWS_CSS } = require('./gates-check-rows');
const { interpretTenantRules, hashRuleText } = require('../../enforcement/tenant-rules');
const { ageWords, mergedByProposer } = require('./rule-file-proposals');

const HEADING = 'Proposed changes (not in force)';
const MARK = 'proposed, not in force';
const ENFORCES_NOTHING = "This block shows what GitHub records and enforces nothing. Whether a change needs an approval is enforced by your organisation's own repository settings, for example required reviewers.";
const NO_APPROVAL = 'no approval recorded';
const PROPOSER_SENTENCE = 'merged by the person who proposed it, with no approval recorded';
const DIRECT_SENTENCE = 'changed by a direct commit; no pull request is recorded';
const REMOVES_SENTENCE = 'this pull request removes the rule file';
const IN_FORCE_SENTENCE = 'this is the file in force';
const NOT_IN_FORCE_SENTENCE = 'this is not the file in force';
const TITLE_POINTS = 120;
const LOGIN_POINTS = 100;
const CONTROL = /[\u0000-\u001f\u007f]/g;
const UNREADABLE_WORDS = Object.freeze({
  'no-access': 'this sign-in has no access to read the pull requests of this repository, or GitHub refused the request',
  'repository-not-visible': 'this repository is not visible to this sign-in',
  'timeout': 'GitHub did not answer in time',
  'fetch-failed': 'the request to GitHub failed',
});

// Tokens only. The summary table follows the row styles of gates-check-rows.js (a table above 768 pixels, a block per row at 768 pixels
// and below); this adds the sections of the block.
const PROPOSALS_CSS = [
  '.gpp{margin:16px 0}',
  '.gpp section{margin:16px 0;padding-top:8px;border-top:1px solid var(--line)}',
  '.gpp .gpp-mark{color:var(--ink-2)}',
  '.gpp h3{overflow-wrap:anywhere}',
].join('\n');

const str = (v) => (v === undefined || v === null ? '' : String(v));
const safe = (v, n) => { const p = Array.from(str(v).replace(CONTROL, '�')); return escHtml(p.length > n ? p.slice(0, n).join('') + '…' : p.join('')); };
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const names = (list, none) => (Array.isArray(list) && list.length ? list.map((l) => safe(l, LOGIN_POINTS)).join(', ') : none);
const person = (login) => (typeof login === 'string' && login ? safe(login, LOGIN_POINTS) : 'unknown');
const cell = (key, label, inner) => '<td data-gpp-cell="' + key + '"><span>' + label + ':</span> <span class="gcr-v">' + inner + '</span></td>';
const num = (n) => (Number.isInteger(n) && n >= 0 ? String(n) : '?');
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

// The comparison of gac-s11a for one proposed file, with its headings one level lower (the block's own heading is the h2).
function comparisonFor(head, a) {
  if (!isObject(head) || head.state === 'removed' || head.state === 'absent') return '<p>' + escHtml(REMOVES_SENTENCE) + '.</p>';
  if (head.state === 'too-large') return '<p>The file at the head of this pull request could not be read: too large.</p>';
  const platform = a.platform;
  let proposed;
  try {
    proposed = interpretTenantRules(str(head.text), platform.floors, platform.platformModes);
  } catch (err) {
    return '<p>The file at the head of this pull request could not be read.</p>';
  }
  return buildProposalView({ platform, inForce: a.inForce, proposed }).replace('<h2>Result of the check</h2>', '').replace(/<h3>/g, '<h4>').replace(/<\/h3>/g, '</h4>');
}

function summaryRow(p) {
  const title = safe(p.title, TITLE_POINTS);
  return '<tr data-gpp-row data-gpp-number="' + num(p.number) + '"><th scope="row">#' + num(p.number) + ' ' + title + '</th>' +
    cell('state', 'State', p.draft ? 'draft' : 'open') + cell('author', 'Author', person(p.author)) +
    cell('approved', 'Approved by', names(p.approvedBy, NO_APPROVAL)) + cell('asked', 'Asked for changes', names(p.changesRequestedBy, 'nobody')) +
    cell('status', 'Status', escHtml(MARK)) + '</tr>';
}

function summaryTable(open) {
  return '<table class="gcr-table" data-gpp="list"><thead><tr><th scope="col">Pull request</th><th scope="col">State</th><th scope="col">Author</th>' +
    '<th scope="col">Approved by</th><th scope="col">Asked for changes</th><th scope="col">Status</th></tr></thead><tbody>' + open.map(summaryRow).join('') + '</tbody></table>';
}

function pullRequestSection(p, a) {
  return '<section data-gpp-pr data-gpp-number="' + num(p.number) + '"><h3>#' + num(p.number) + ' ' + safe(p.title, TITLE_POINTS) + '</h3>' +
    '<p class="gpp-mark">' + escHtml(MARK) + (p.draft ? ' (draft)' : '') + '. Proposed by ' + person(p.author) + '.</p>' + comparisonFor(p.head, a) + '</section>';
}

// The hash of the file as the newest change left it, against the hash in force.
function hashLine(file, inForce) {
  if (!isObject(file) || file.state === 'absent') return '<p>The newest change removed the rule file.</p>';
  if (file.state === 'unreadable') return '<p>The newest change could not be read.</p>';
  if (file.state === 'too-large') return '<p>The file as that change left it could not be read: too large.</p>';
  const mine = hashRuleText(file.text);
  const usable = isObject(inForce) && (inForce.state === 'file' || inForce.state === 'malformed') && typeof inForce.hash === 'string' && inForce.hash;
  if (!usable) return '<p data-gpp="hash">The hash in force is not available, so the file as that change left it (hash <code>' + escHtml(mine) + '</code>) cannot be compared with it.</p>';
  if (mine === inForce.hash) return '<p data-gpp="hash">' + escHtml(IN_FORCE_SENTENCE) + '. Hash of the file as that change left it: <code>' + escHtml(mine) + '</code>.</p>';
  return '<p data-gpp="hash">' + escHtml(NOT_IN_FORCE_SENTENCE) + '. Hash of the file as that change left it: <code>' + escHtml(mine) + '</code>. Hash in force: <code>' + escHtml(inForce.hash) + '</code>.</p>';
}

function mergedSection(m, a) {
  const head = '<div data-gpp="merged"><h3>Newest change to the rule file on the default branch</h3>';
  if (!isObject(m) || m.kind === 'never') return head + '<p>The rule file has not been changed on the default branch.</p></div>';
  const when = typeof m.committedDate === 'string' && m.committedDate ? ' on ' + safe(m.committedDate, 40) : '';
  if (m.kind === 'direct') return head + '<p>' + escHtml(DIRECT_SENTENCE) + when + '.</p>' + hashLine(m.file, a.inForce) + '</div>';
  const approvers = names(m.approvedBy, NO_APPROVAL);
  return head + '<p data-gpp="merged-pr">#' + num(m.number) + ' ' + safe(m.title, TITLE_POINTS) + when + '. Proposed by ' + person(m.author) + ', merged by ' + person(m.mergedBy) +
    '. Approved by ' + approvers + '.' + (Array.isArray(m.changesRequestedBy) && m.changesRequestedBy.length ? ' Asked for changes by ' + names(m.changesRequestedBy, '') + '.' : '') + '</p>' +
    (mergedByProposer(m) ? '<p data-gpp="proposer">' + escHtml(PROPOSER_SENTENCE) + '.</p>' : '') + hashLine(m.file, a.inForce) + '</div>';
}

function listBody(r, a) {
  const open = Array.isArray(r.open) ? r.open : [];
  let out = '<p data-gpp="age">This list was ' + escHtml(ageWords(r.readAt, a.now)) + ' and is read again after 5 minutes.</p>';
  if (open.length) out += summaryTable(open) + (r.moreOpen > 0 ? '<p>and ' + plural(r.moreOpen, 'more', 'more') + ' not shown</p>' : '') + open.map((p) => pullRequestSection(p, a)).join('');
  else if (!(r.uncheckedLarge > 0)) out += '<p>No open pull request changes the rule file.</p>';
  if (r.uncheckedLarge > 0) out += '<p data-gpp="large">For ' + plural(r.uncheckedLarge, 'pull request', 'pull requests') + ' of more than 100 changed files, only the first 100 files were checked for the rule file.</p>';
  if (r.unreadableRows > 0) out += '<p data-gpp="rows-unreadable">' + plural(r.unreadableRows, 'pull request', 'pull requests') + ' could not be read.</p>';
  return out + mergedSection(r.merged, a);
}

/**
 * The block of the gates view. Pure.
 * @param {{result: object, inForce: (object|null), platform: object, now: number}} args
 *   result: getProposals() of rule-file-proposals.js; inForce: the resolver's answer for the chosen product; platform: loadPlatformFloors();
 *   now: the time in epoch milliseconds (the age of the list)
 * @returns {string} the HTML, between the comments gpp-start and gpp-end
 */
function buildProposalsBlock(args) {
  const a = args || {};
  const r = isObject(a.result) ? a.result : { outcome: 'unreadable', class: 'fetch-failed' };
  let body;
  if (r.outcome === 'list') body = listBody(r, a);
  else {
    const cls = Object.prototype.hasOwnProperty.call(UNREADABLE_WORDS, r.class) ? r.class : 'fetch-failed';
    body = '<p data-gpp="unreadable" data-gpp-class="' + cls + '">Proposed changes could not be read: ' + escHtml(UNREADABLE_WORDS[cls]) + '. The rest of this page is unchanged.</p>';
  }
  return '<!--gpp-start--><div class="gpc gpp" data-gpp="block"><style>' + PROPOSAL_CSS + '\n' + CHECK_ROWS_CSS + '\n' + PROPOSALS_CSS + '</style><h2>' + escHtml(HEADING) + '</h2>' +
    '<p>' + escHtml(ENFORCES_NOTHING) + '</p>' + body + '</div><!--gpp-end-->';
}

module.exports = { buildProposalsBlock, PROPOSALS_CSS, HEADING, MARK, PROPOSER_SENTENCE, DIRECT_SENTENCE, REMOVES_SENTENCE, UNREADABLE_WORDS };
