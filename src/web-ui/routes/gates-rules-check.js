'use strict';

// gac-s11a: GET and POST /gates/rules/check (behind authGuard in server.js; the viewer role may use them). A read only check of a proposed
// organisation rule file, pasted into a form before a pull request is opened. The platform writes nothing to the organisation's
// repository and stores, logs and caches nothing of the pasted text: it is held only for the length of the request, passed to the one
// reader (interpretTenantRules, ADR-013) with the platform floors, and shown escaped. The page makes no network call of its own: the
// in force column is the gates view's own resolver call (the person's own token, its 1700 ms limit, its 5 minute cache).
//
// The shared csrfGuard reads a request body with no size limit and the app has no body parser, so the POST handler reads the body
// itself first, counting bytes, and answers 413 at 65536 bytes before the CSRF check and before any parsing; it then places the parsed
// body on req.body so csrfGuard takes it from there.

const _csrf = require('../middleware/csrf');
const _rules = require('../../enforcement/tenant-rules');
const { loadPlatformFloors } = require('../../enforcement/platform-floors');
const { listProductsWithRepoForTenant } = require('../modules/product-repo');
const { renderShell } = require('../utils/html-shell');
const { renderShellWithNav } = require('./products');
const { buildProposalView, renderCheckPage } = require('../modules/gates-proposal');
const gates = require('./gates');

const MAX_BODY_BYTES = 65536;
const TOO_LARGE_MESSAGE = 'The request is too large to check. The rule file may be at most 10240 bytes.';
const TITLE = 'Check a proposed rule file';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_STORE = 'no-store';

function parseBody(buffer, contentType) {
  const raw = buffer.toString('utf8');
  try {
    if (String(contentType || '').indexOf('application/json') !== -1) {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    }
    const obj = {};
    new URLSearchParams(raw).forEach((v, k) => { obj[k] = v; });
    return obj;
  } catch (err) {
    return {};
  }
}

// The body of a request, read with a byte count. Resolves { tooLarge: true } once the count passes the limit (reading is stopped), or
// { body } with the parsed fields ({} when the text cannot be parsed). A body already placed on req.body (a test, or a framework that parsed
// it) is measured by its text fields instead of read.
function readBoundedBody(req, limit) {
  return new Promise((resolve) => {
    const contentType = req.headers && req.headers['content-type'];
    if (req.body !== undefined && req.body !== null) {
      let total = 0;
      Object.keys(req.body).forEach((k) => { if (typeof req.body[k] === 'string') total += Buffer.byteLength(req.body[k]); });
      resolve(total > limit ? { tooLarge: true } : { body: req.body });
      return;
    }
    const declared = Number(req.headers && req.headers['content-length']);
    if (Number.isFinite(declared) && declared > limit) {
      if (typeof req.pause === 'function') req.pause();
      resolve({ tooLarge: true });
      return;
    }
    const chunks = [];
    let total = 0;
    let done = false;
    const finish = (result) => {
      if (done) return;
      done = true;
      req.removeListener('data', onData);
      req.removeListener('end', onEnd);
      req.removeListener('error', onError);
      if (result.tooLarge && typeof req.pause === 'function') req.pause();
      resolve(result);
    };
    const onData = (chunk) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
      total += buf.length;
      if (total > limit) { finish({ tooLarge: true }); return; }
      chunks.push(buf);
    };
    const onEnd = () => finish({ body: parseBody(Buffer.concat(chunks), contentType) });
    const onError = () => finish({ body: {} });
    req.on('data', onData);
    req.on('end', onEnd);
    req.on('error', onError);
  });
}

function notFound(res) {
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': NO_STORE });
  res.end('Not found');
}

// The product parameter of a GET: a string, or an array when the parameter is repeated, or undefined.
function queryProduct(req) {
  if (req.query && Object.prototype.hasOwnProperty.call(req.query, 'product')) return req.query.product;
  try {
    const all = new URL(req.url || '/', 'http://localhost').searchParams.getAll('product');
    return all.length > 1 ? all : all[0];
  } catch (err) {
    return undefined;
  }
}

// The product, chosen tenant scoped as the gates view chooses it: a value that is not a UUID, or not a product of this person's own
// organisation, is the same 404 before any resolver call; with no value, the first product with a connected repository.
async function chooseProduct(session, pool, asked) {
  if (asked !== undefined && !(typeof asked === 'string' && UUID_PATTERN.test(asked))) return { notFound: true };
  if (!pool) return asked !== undefined ? { notFound: true } : { current: null };
  let products;
  try {
    products = await listProductsWithRepoForTenant(pool, session.tenantId);
  } catch (err) {
    return { failed: true, current: null };
  }
  const hasRepo = (p) => !!(p.repo_owner && p.repo_name);
  const current = asked !== undefined ? products.find((p) => p.product_id === asked) : products.find(hasRepo);
  if (asked !== undefined && !current) return { notFound: true };
  return { current: current || null, hasRepo: current ? hasRepo(current) : false };
}

// The in force column's input: the gates view's own resolver call for the chosen product, or the reason there is none to ask.
async function readInForce(req, pool, chosen, deps) {
  if (chosen.failed) return { state: 'unreadable', class: 'lookup-failed' };
  if (!chosen.current) return { state: 'no-product' };
  if (!chosen.hasRepo) return { state: 'no-repository' };
  let rules = await gates.readRulesForView(req, pool, chosen.current.product_id, deps);
  if (!rules || typeof rules !== 'object' || Array.isArray(rules)) rules = { state: 'unreadable', class: 'fetch-failed' };
  if (rules.state === 'not-read-test-mode' && process.env.NODE_ENV !== 'test') rules = { state: 'unreadable', class: 'fetch-failed' };
  return rules;
}

async function sendPage(req, res, pool, body) {
  const session = req.session || {};
  const opts = await gates.shellOptions(req, session, pool, TITLE, ['Gates', TITLE], body);
  let html = null;
  if (pool) {
    try {
      html = await renderShellWithNav(pool, session.tenantId, opts);
    } catch (err) {
      console.error('[gates] the sidebar products could not be read');
    }
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': NO_STORE });
  res.end(html || renderShell(opts));
}

const signIn = (res) => { res.writeHead(302, { Location: '/auth/github', 'Cache-Control': NO_STORE }); res.end(); };

/**
 * GET /gates/rules/check?product=<id> (behind authGuard). The form. Nothing is read from the organisation's repository.
 */
async function handleGetRulesCheck(req, res, pool) {
  const session = req.session || {};
  if (!session.accessToken) { signIn(res); return; }
  const chosen = await chooseProduct(session, pool, queryProduct(req));
  if (chosen.notFound) { notFound(res); return; }
  const token = await _csrf.generateCsrfToken(req);
  const body = renderCheckPage({ csrfHtml: _csrf.csrfField(token), productId: chosen.current ? chosen.current.product_id : null, text: '', view: '' });
  await sendPage(req, res, pool, body);
}

/**
 * POST /gates/rules/check (behind authGuard). The result page; no redirect, because nothing is stored to redirect to. Order: sign-in,
 * bounded body (413), CSRF (403), tenant scoped product (404), the in force read, the one reader, the page.
 */
async function handlePostRulesCheck(req, res, pool, deps) {
  const session = req.session || {};
  if (!session.accessToken) { signIn(res); return; }
  const got = await readBoundedBody(req, MAX_BODY_BYTES);
  if (got.tooLarge) {
    res.writeHead(413, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': NO_STORE, Connection: 'close' });
    res.end(TOO_LARGE_MESSAGE);
    return;
  }
  req.body = got.body || {};
  const allowed = await _csrf.csrfGuard(req, res);
  if (!allowed) return;
  const fields = req.body;
  const chosen = await chooseProduct(session, pool, Object.prototype.hasOwnProperty.call(fields, 'product') ? fields.product : undefined);
  if (chosen.notFound) { notFound(res); return; }
  const inForce = await readInForce(req, pool, chosen, deps);
  const text = typeof fields.rules === 'string' ? fields.rules : '';
  const platform = loadPlatformFloors();
  const proposed = _rules.interpretTenantRules(text, platform.floors, platform.platformModes);
  const token = await _csrf.generateCsrfToken(req);
  const body = renderCheckPage({
    csrfHtml: _csrf.csrfField(token), productId: chosen.current ? chosen.current.product_id : null, text,
    view: buildProposalView({ platform, inForce, proposed }),
  });
  await sendPage(req, res, pool, body);
}

module.exports = { handleGetRulesCheck, handlePostRulesCheck, readBoundedBody, MAX_BODY_BYTES, TOO_LARGE_MESSAGE };
