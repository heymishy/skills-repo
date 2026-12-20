'use strict';

// gac-s10b2b1: the render functions for the gates view's rule file block: the four state notices, the refresh outcome, the
// product selector and the refresh control. Display only: it computes no rule (ADR-013), it shows what the resolver returned.
// It requires escHtml from the shared shell, never from routes/gates.js (that would be a require cycle). Everything derived from a
// file, an error, a product or a request value is escaped; the wording of the class sentences is the shared module's.

const { escHtml } = require('../utils/html-shell');
const wording = require('./rule-file-wording');

const KNOWN_STATES = new Set(['file', 'no-repository', 'no-file', 'unreadable', 'malformed', 'not-read-test-mode']);
const REFRESH_OUTCOMES = new Set(['ok', 'too-soon', 'failed', 'no-repository']);

// Reuses .gv-notice from the gates panel styles; adds only the selector, the control and the status variant. Tokens only.
const NOTICE_CSS = [
  '.gv .gv-notice a{color:var(--accent-ink)}',
  '.gv .gv-notice[role="status"]{border-color:var(--line);background:var(--surface-2)}',
  '.gv .gv-products{display:flex;flex-wrap:wrap;gap:8px 16px;margin:12px 0;padding:0;list-style:none}',
  '.gv .gv-products a{color:var(--accent-ink)}',
  '.gv .gv-products a[aria-current="page"]{color:var(--ink);font-weight:600;text-decoration:none}',
  '.gv .gv-refresh{margin:12px 0}',
  '.gv .gv-refresh button{min-height:36px;padding:6px 14px;border:1px solid var(--line);border-radius:8px;background:var(--surface-2);color:var(--ink);cursor:pointer}',
  '.gv .gv-refresh button:focus-visible{outline:3px solid var(--warn);outline-offset:2px}',
  '@media (max-width:768px){.gv .gv-products{flex-direction:column;gap:8px}.gv .gv-refresh button{width:100%}}',
].join('\n');

const alertBlock = (inner) => '<div class="gv-notice" role="alert"><p>' + inner + '</p></div>';
const statusBlock = (inner) => '<div class="gv-notice" role="status"><p>' + inner + '</p></div>';

// What the resolver returned, made safe to show: a value that is not an object or has an unknown state is shown as an unreadable
// file (fail closed, never an empty block); an unknown class is shown as fetch-failed. { state: 'no-product' } is unknown here.
function normaliseRules(rules) {
  if (!rules || typeof rules !== 'object' || !KNOWN_STATES.has(rules.state)) return { state: 'unreadable', class: 'fetch-failed' };
  if (rules.state === 'unreadable') {
    const cls = Object.prototype.hasOwnProperty.call(wording.UNREADABLE, rules.class) ? rules.class : 'fetch-failed';
    return { state: 'unreadable', class: cls };
  }
  if (rules.state === 'malformed') return { state: 'malformed', reason: typeof rules.reason === 'string' && rules.reason ? rules.reason : 'the file is not valid' };
  return { state: rules.state };
}

const repoLink = (href) => ' <a href="' + escHtml(href) + '">Connect a repository on the product page</a>';

function renderNoRepository(productHref) {
  return alertBlock('<strong>No repository:</strong> ' + escHtml('No repository is connected to this product, so the platform\'s own values apply.') + repoLink(productHref));
}

function renderStateNotice(rules, productHref) {
  const r = normaliseRules(rules);
  if (r.state === 'no-repository') return renderNoRepository(productHref);
  if (r.state === 'no-file') return alertBlock('<strong>No rule file:</strong> ' + escHtml('No rule file was found in a repository that could be read, so the platform\'s own values apply.'));
  if (r.state === 'unreadable') {
    return alertBlock('<strong>Could not read:</strong> The rule file could not be read with your sign-in. ' + escHtml(wording.UNREADABLE[r.class].sentence) +
      ' A colleague with access may see a different result. Moving on from a checked stage is refused for this product until it can be read.');
  }
  if (r.state === 'malformed') {
    return alertBlock('<strong>Malformed:</strong> The rule file governance/tenant-rules.json is malformed: ' + escHtml(r.reason) + '. ' + escHtml(wording.MALFORMED_SENTENCE) +
      ' Moving on from a checked stage is refused for this product until it is fixed.');
  }
  return '';
}

// The refresh outcome the redirect carries. `cls` is mapped to the fixed set by the caller; nothing from the request is echoed.
function renderRefreshOutcome(refresh, cls, state, productHref) {
  if (!REFRESH_OUTCOMES.has(refresh)) return '';
  if (refresh === 'ok') return statusBlock('Refreshed.');
  if (refresh === 'too-soon') return statusBlock('Refreshed less than 30 seconds ago.');
  if (refresh === 'failed') {
    const shown = Object.prototype.hasOwnProperty.call(wording.UNREADABLE, cls) ? cls : 'fetch-failed';
    return alertBlock('Could not refresh (' + shown + '); the earlier copy is still in use.');
  }
  // no-repository: never a second copy of the notice the state already shows.
  return state === 'no-repository' ? '' : renderNoRepository(productHref);
}

function renderSelector(products, currentId) {
  if (!Array.isArray(products) || products.length < 2) return '';
  return '<ul class="gv-products" aria-label="Products">' + products.map((p) =>
    '<li><a href="/gates?product=' + encodeURIComponent(p.product_id) + '"' + (p.product_id === currentId ? ' aria-current="page"' : '') + '>' + escHtml(p.name) + '</a></li>').join('') + '</ul>';
}

function renderRefreshControl(productId, csrfHtml) {
  return '<form class="gv-refresh" method="post" action="/gates/rules/refresh"><input type="hidden" name="product" value="' + escHtml(productId) + '">' +
    csrfHtml + '<button type="submit">Refresh the rule file now</button></form>';
}

// The whole block, in order: selector, refresh outcome, state notice, refresh control. An empty string when there is nothing to show.
// opts: { products, currentId, productHref, state ('no-repository' when the product has no connected repository, else the resolver's
// answer in `rules`), rules, refresh, cls, control (the CSRF field html when the control may be shown, else null) }.
function renderNotices(opts) {
  const o = opts || {};
  const hasRules = Object.prototype.hasOwnProperty.call(o, 'rules');
  const state = hasRules ? normaliseRules(o.rules).state : undefined;
  const effective = o.noRepository ? 'no-repository' : state;
  const stateHtml = o.noRepository ? renderNoRepository(o.productHref) : (hasRules ? renderStateNotice(o.rules, o.productHref) : '');
  return renderSelector(o.products, o.currentId) +
    (o.currentId ? renderRefreshOutcome(o.refresh, o.cls, effective, o.productHref) : '') +
    stateHtml +
    (o.control && o.currentId ? renderRefreshControl(o.currentId, o.control) : '');
}

module.exports = { renderNotices, renderStateNotice, renderRefreshOutcome, renderSelector, renderRefreshControl, normaliseRules, NOTICE_CSS };
