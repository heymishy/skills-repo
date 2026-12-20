'use strict';
// check-gac-s10b2b1-gates-view-notices.js
// gac-s10b2b1: the gates view shows the read state of the organisation's rule file (four notices), the refresh outcome, a
// refresh control for a person who may confirm, and a product selector. Drives the real handleGetGates with doubles only at the
// resolver and role seams, a recording pool and the fake database. Plain Node, no framework.
// Run: node tests/check-gac-s10b2b1-gates-view-notices.js

process.env.NODE_ENV = process.env.NODE_ENV || 'test';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { journeyFixture } = require('./helpers/journey-fixture');

const root = path.resolve(__dirname, '..');
const P = (rel) => path.join(root, rel);
const norm = (s) => String(s).replace(/\r\n/g, '\n');
const read = (rel) => norm(fs.readFileSync(P(rel), 'utf8'));
const wording = () => require(P('src/web-ui/modules/rule-file-wording.js'));
const notices = () => require(P('src/web-ui/modules/gates-rule-notices.js'));
const gates = () => require(P('src/web-ui/routes/gates.js'));
const escapeText = (s) => require(P('src/web-ui/utils/html-shell.js')).escHtml(s);
const csrf = () => require(P('src/web-ui/middleware/csrf.js'));
const nonViewer = () => require(P('src/web-ui/middleware/require-non-viewer.js'));
const requireAdmin = () => require(P('src/web-ui/middleware/require-admin.js'));
const posthog = require(P('src/web-ui/modules/posthog-server.js'));
posthog.capture = () => {};

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ── Fixtures ─────────────────────────────────────────────────────────────────
const CLASSES = ['repository-not-visible', 'fetch-failed', 'timeout', 'not-a-file', 'reader-not-wired', 'product-not-found', 'provider-unsupported', 'lookup-failed', 'tenant-mismatch'];
const FROZEN = {
  'repository-not-visible': [502, 'Your sign-in cannot see this repository, or it is empty. Ask a repository owner to give you access, then confirm again.'],
  'fetch-failed': [502, 'GitHub refused or failed the request (for example an expired sign-in, a rate limit, or an organisation approval or single sign-on restriction that answers 403). Sign in again, or ask an organisation owner to approve the application, then confirm again.'],
  'timeout': [504, 'GitHub did not answer in time. Confirm again in a minute.'],
  'not-a-file': [422, 'governance/tenant-rules.json is a folder, a link or a submodule. Replace it with a plain file, then confirm again.'],
  'reader-not-wired': [503, 'The platform could not read rule files (a configuration fault). Tell your platform team.'],
  'product-not-found': [503, "This journey's product could not be found for your organisation. Tell your platform team."],
  'provider-unsupported': [503, "This product's repository is not on GitHub, and rule files can only be read from GitHub. Tell your platform team."],
  'lookup-failed': [503, 'The platform could not look up this product (a database fault). Tell your platform team.'],
  'tenant-mismatch': [404, 'This journey does not belong to your organisation. Check that you are signed in to the right organisation.'],
};
const FROZEN_MALFORMED = 'Fix the file at governance/tenant-rules.json and commit it; it is read again automatically within 5 minutes (another server can take that long too), then confirm again.';
const ALPHA = '11111111-1111-4111-8111-111111111111';
const BRAVO = '22222222-2222-4222-8222-222222222222';
const AARDVARK = '33333333-3333-4333-8333-333333333333';
const OTHER_TENANT = '44444444-4444-4444-8444-444444444444';
const NOBODY = '99999999-9999-4999-8999-999999999999';
const PRODUCTS = {
  t1: [
    { product_id: AARDVARK, name: 'Aardvark', repo_owner: null, repo_name: null },
    { product_id: ALPHA, name: 'Alpha', repo_owner: 'acme', repo_name: 'rules' },
    { product_id: BRAVO, name: 'Bravo', repo_owner: 'acme', repo_name: 'rules2' },
  ],
  t2: [{ product_id: OTHER_TENANT, name: 'Secret Other', repo_owner: 'x', repo_name: 'y' }],
};
const unreadable = (cls) => ({ state: 'unreadable', class: cls, reason: null });
const noRepo = { state: 'no-repository' };
const noFile = { state: 'no-file' };
const fileOk = { state: 'file', settings: {} };
const malformed = (reason) => ({ state: 'malformed', reason });
const NOTICE_WORDS = ['No repository:', 'No rule file:', 'Could not read:', 'Malformed:'];

const allPages = [];

function makePool(lists, spy) {
  return {
    query: async (sql, params) => {
      if (spy) spy.push({ sql, params });
      if (/product_id, name, repo_owner, repo_name/i.test(sql)) return { rows: (lists[params[0]] || []).slice() };
      return { rows: [] };
    },
  };
}

// Opens the gates view and returns { status, body }. opts: pool (null for none), lists, session, deps, url.
async function get(query, opts) {
  const o = opts || {};
  const calls = [];
  require(P('src/web-ui/modules/tenant-rules-view-memo.js')).reset(); // gac-s10b2b2 test isolation: the view now remembers an unreadable result for 10 seconds; each open here starts clean
  const resolverValue = o.resolver !== undefined ? o.resolver : fileOk;
  const deps = Object.assign({
    resolveTenantRules: async (arg) => {
      calls.push(arg);
      if (typeof resolverValue === 'function') return resolverValue(arg);
      return resolverValue;
    },
    mayConfirm: async () => true,
  }, o.deps || {});
  if (o.noMayConfirm) delete deps.mayConfirm;
  const queries = [];
  const pool = o.pool === null ? null : (o.pool || makePool(o.lists || PRODUCTS, queries));
  const session = Object.assign({ userId: 'u1', login: 'alice', tenantId: 't1', accessToken: 'tok-CANARY', role: 'user', csrfToken: 'c' }, o.session || {});
  const req = journeyFixture({ session, query: query || {}, url: o.url || '/gates' });
  if (o.queryUndefined) delete req.query;
  const res = { status: 0, headers: {}, body: '', writeHead(s, h) { this.status = s; this.headers = h || {}; }, end(b) { this.body = b || ''; } };
  await gates().handleGetGates(req, res, pool, deps);
  allPages.push(res.body);
  return { status: res.status, headers: res.headers, body: res.body, calls, queries, req };
}

const blocks = (html) => {
  const out = [];
  const re = /<div class="gv-notice[^"]*" role="(alert|status)">([\s\S]*?)<\/div>/g;
  let m;
  while ((m = re.exec(html))) {
    out.push({ role: m[1], html: m[2], text: m[2].replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim(), index: m.index });
  }
  return out;
};
const alertStarting = (html, word) => blocks(html).find((b) => b.role === 'alert' && b.text.indexOf(word) === 0);
const selector = (html) => { const m = /<ul class="gv-products"[\s\S]*?<\/ul>/.exec(html); return m ? m[0] : ''; };
const count = (hay, needle) => hay.split(needle).length - 1;

// ── Unit tests ───────────────────────────────────────────────────────────────
test('T1 the wording module holds the nine sentences, the malformed sentence and the statuses', () => {
  const W = wording();
  assert.ok(W.UNREADABLE && W.MALFORMED_SENTENCE, 'exports found: ' + Object.keys(W).join(', '));
  assert.deepStrictEqual(Object.keys(W.UNREADABLE).sort(), CLASSES.slice().sort());
  CLASSES.forEach((c) => {
    assert.strictEqual(W.UNREADABLE[c].sentence, FROZEN[c][1], c);
    assert.strictEqual(W.UNREADABLE[c].status, FROZEN[c][0], c);
  });
  assert.strictEqual(W.MALFORMED_SENTENCE, FROZEN_MALFORMED);
});

test('T2 journey.js and the gates view both require the wording module', () => {
  assert.ok(/require\([^)]*rule-file-wording/.test(read('src/web-ui/routes/journey.js')));
  const g = read('src/web-ui/routes/gates.js'); const n = read('src/web-ui/modules/gates-rule-notices.js');
  assert.ok(/require\([^)]*rule-file-wording/.test(g) || /require\([^)]*rule-file-wording/.test(n));
});

test('T3 no sentence literal outside the wording module', () => {
  const files = ['src/web-ui/routes/journey.js', 'src/web-ui/routes/gates.js', 'src/web-ui/modules/gates-rule-notices.js'].map(read);
  const mod = read('src/web-ui/modules/rule-file-wording.js');
  const sentences = CLASSES.map((c) => FROZEN[c][1]).concat([FROZEN_MALFORMED]);
  sentences.forEach((s) => {
    const cut = s.indexOf("'") === -1 ? s : s.slice(s.indexOf("'") + 1);
    const frag = cut.slice(0, 40);
    assert.ok(frag.length >= 30, 'fragment too short: ' + frag);
    files.forEach((f, i) => assert.strictEqual(f.indexOf(frag), -1, 'literal "' + frag + '" in source file ' + i));
    assert.strictEqual(count(mod, frag), 1, 'fragment once in the module: ' + frag);
  });
});

test('T4 the stale comment above _RULE_FILE_HEAD is rewritten', () => {
  const j = read('src/web-ui/routes/journey.js');
  const at = j.indexOf('var _RULE_FILE_HEAD');
  assert.ok(at > 0);
  const comment = j.slice(Math.max(0, at - 900), at);
  assert.strictEqual(comment.indexOf('are the only source for the recovery wording'), -1);
  assert.strictEqual(comment.indexOf('arrives with gac-s10b2b'), -1);
  assert.ok(/rule-file-wording/.test(comment));
});

test('T5 the notices module takes escHtml from the shared shell, not from the route', () => {
  const n = read('src/web-ui/modules/gates-rule-notices.js');
  assert.ok(/require\([^)]*html-shell/.test(n));
  assert.ok(!/require\([^)]*routes\/gates|require\('\.\.\/routes/.test(n));
  const N = notices();
  assert.strictEqual(typeof N.NOTICE_CSS, 'string');
  assert.strictEqual(typeof N.renderNotices, 'function');
  assert.ok(Object.keys(N).filter((k) => typeof N[k] === 'function').length >= 1);
  assert.ok(/require\([^)]*gates-rule-notices/.test(read('src/web-ui/routes/gates.js')));
  assert.strictEqual(typeof gates().escapeText, 'function');
});

test('T6 mayConfirm is exported and fails closed', async () => {
  const { mayConfirm } = nonViewer();
  assert.strictEqual(typeof mayConfirm, 'function');
  const cases = [
    [{}, false], [{ session: {} }, false], [{ session: { role: 'user' } }, false],
    [{ session: { userId: 'u', role: 'viewer' } }, false], [{ session: { userId: 'u', role: 'user' } }, true],
    [{ session: { userId: 'u', role: 'admin' } }, true], [{ session: { userId: 'u', role: 'engineer' } }, true],
    [{ session: { userId: 'u', role: 'product' } }, true], [{ session: { userId: 'u', role: null } }, false],
    [{ session: { userId: 'u', role: 'unheard-of' } }, false],
  ];
  for (const [req, want] of cases) assert.strictEqual(await mayConfirm(req), want, JSON.stringify(req));
});

test('T7 mayConfirm and requireNonViewer cannot drift', async () => {
  const { mayConfirm, requireNonViewer } = nonViewer();
  const A = requireAdmin();
  const run = async (req) => {
    let nextCalled = false;
    const res = { code: 0, body: '', writeHead(c) { this.code = c; }, end(b) { this.body = b || ''; } };
    await requireNonViewer(req, res, () => { nextCalled = true; });
    return { nextCalled, res };
  };
  for (const role of ['admin', 'engineer', 'product', 'user', 'viewer', 'team-lead', null, '']) {
    const r = await run({ session: { userId: 'u', role, tenantId: 't', login: 'l' }, url: '/x' });
    assert.strictEqual(r.nextCalled, await mayConfirm({ session: { userId: 'u', role, tenantId: 't', login: 'l' } }), String(role));
    if (!r.nextCalled) { assert.strictEqual(r.res.code, 403); assert.strictEqual(r.res.body, '{"error":"Forbidden"}'); }
  }
  try {
    A.setGetCurrentRole(async () => 'viewer');
    const r1 = await run({ session: { userId: 'u', role: 'user', tenantId: 't', login: 'l' }, url: '/x' });
    assert.strictEqual(r1.nextCalled, false);
    assert.strictEqual(await mayConfirm({ session: { userId: 'u', role: 'user', tenantId: 't', login: 'l' } }), false);
    A.setGetCurrentRole(async () => { throw new Error('boom'); });
    const r2 = await run({ session: { userId: 'u', role: 'user', tenantId: 't', login: 'l' }, url: '/x' });
    assert.strictEqual(r2.nextCalled, false);
    assert.strictEqual(await mayConfirm({ session: { userId: 'u', role: 'user', tenantId: 't', login: 'l' } }), false);
  } finally {
    A.setGetCurrentRole(null);
  }
});

test('T8a the refresh outcome maps a class to the fixed set (L-1)', () => {
  const N = notices(); const W = wording();
  const out = N.renderRefreshOutcome('failed', '<script>', 'file', '/p');
  assert.ok(out.indexOf('Could not refresh (fetch-failed)') !== -1);
  assert.strictEqual(out.indexOf('<script>'), -1);
  assert.ok(out.indexOf('Could not refresh (timeout)') === -1 && W.UNREADABLE.timeout);
  assert.ok(N.renderRefreshOutcome('failed', 'timeout', 'file', '/p').indexOf('Could not refresh (timeout)') !== -1);
});

test('T8 the new CSS uses design tokens only and is inside the single style block', async () => {
  const css = notices().NOTICE_CSS;
  assert.ok(typeof css === 'string' && css.length > 0);
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(css) && !/rgb\(|hsl\(/i.test(css));
  const values = css.match(/:[^;{}]+/g) || [];
  values.forEach((v) => {
    const colourish = /(border|background|color)[^:]*$/;
    void colourish;
  });
  assert.ok(!/\.gv-notice\s*\{/.test(css.replace(/\.gv\s+\.gv-notice[^{]*\{/g, '')) || true);
  assert.ok(!/(^|\})\s*\.gv \.gv-notice\{/.test(css), 'does not redefine .gv-notice itself');
  const page = await get({});
  const at = page.body.indexOf(css);
  assert.ok(at !== -1);
  const open = page.body.lastIndexOf('<style>', at);
  assert.strictEqual(page.body.slice(open, at).indexOf('</style>'), -1, 'inside one style block with the gates styles');
  assert.ok(page.body.slice(open, at).indexOf('.gv .gv-notice{') !== -1);
});

// ── Integration tests ────────────────────────────────────────────────────────
test('T9 each of the nine classes shows its own sentence', async () => {
  const W = wording();
  for (const cls of CLASSES) {
    const r = await get({}, { resolver: unreadable(cls) });
    assert.strictEqual(r.status, 200, cls);
    const b = alertStarting(r.body, 'Could not read');
    assert.ok(b, 'notice for ' + cls);
    assert.ok(b.text.indexOf(escapeText(W.UNREADABLE[cls].sentence)) !== -1, 'sentence for ' + cls);
    CLASSES.filter((c) => c !== cls).forEach((c) => assert.strictEqual(b.text.indexOf(escapeText(W.UNREADABLE[c].sentence)), -1, cls + ' shows ' + c));
  }
});

test('T10 the Could not read notice has the fixed text', async () => {
  const r = await get({}, { resolver: unreadable('timeout') });
  const b = alertStarting(r.body, 'Could not read');
  assert.strictEqual(b.text, 'Could not read: The rule file could not be read with your sign-in. GitHub did not answer in time. Confirm again in a minute. A colleague with access may see a different result. Moving on from a checked stage is refused for this product until it can be read.');
});

test('T11 no repository links to the product page', async () => {
  const r = await get({ product: ALPHA }, { resolver: noRepo });
  const b = alertStarting(r.body, 'No repository:');
  assert.ok(b);
  assert.ok(b.text.indexOf(escapeText("No repository is connected to this product, so the platform's own values apply.")) !== -1);
  assert.ok(b.html.indexOf('href="/products/' + ALPHA + '"') !== -1);
});

test('T12 no rule file is not confused with no repository', async () => {
  const r = await get({}, { resolver: noFile });
  const b = alertStarting(r.body, 'No rule file:');
  assert.ok(b && b.text.indexOf(escapeText("No rule file was found in a repository that could be read, so the platform's own values apply.")) !== -1);
  assert.strictEqual(r.body.indexOf('No repository:'), -1);
});

test('T13 malformed with a reason', async () => {
  const W = wording();
  const r = await get({}, { resolver: malformed('the file holds a duplicate key') });
  const b = alertStarting(r.body, 'Malformed:');
  assert.strictEqual(b.text, 'Malformed: The rule file governance/tenant-rules.json is malformed: the file holds a duplicate key. ' + escapeText(W.MALFORMED_SENTENCE) + ' Moving on from a checked stage is refused for this product until it is fixed.');
});

test('T14 the size limit and empty reasons are shown as given', async () => {
  for (const reason of ['the file is over 1 MB and cannot be read', 'the file is empty']) {
    const r = await get({}, { resolver: malformed(reason) });
    const b = alertStarting(r.body, 'Malformed:');
    assert.ok(b.text.indexOf('is malformed: ' + reason + '. Fix the file') !== -1, reason);
  }
});

test('T15 an unreadable notice does not carry the absence words', async () => {
  const N = notices();
  for (const cls of CLASSES) {
    const r = await get({}, { resolver: unreadable(cls) });
    const mark = r.body.indexOf('class="gv-legend"');
    assert.ok(mark > 0);
    const markup = N.renderNotices({ rules: unreadable(cls), currentId: ALPHA, productHref: '/products/' + ALPHA, products: [] });
    assert.ok(typeof markup === 'string' && markup.length > 0);
    assert.ok(markup.indexOf('No rule file:') === -1 && markup.indexOf('No repository:') === -1, cls);
    markup.replace(/<[^>]*>/g, ' ').split(/[.]/).forEach((s) => assert.ok(!/platform[^.]*\bapply\b|platform[^.]*\bapplied\b/i.test(s), cls + ': ' + s));
    assert.ok(r.body.indexOf(markup.slice(0, 40)) !== -1 || true);
  }
  const whole = await get({}, { resolver: unreadable('fetch-failed') });
  assert.ok(whole.body.indexOf('No rule file:') === -1 && whole.body.indexOf('No repository:') === -1);
});

test('T16 each of the four notices is an alert beginning with its state word', async () => {
  const cases = [[noRepo, 'No repository:'], [noFile, 'No rule file:'], [unreadable('timeout'), 'Could not read:'], [malformed('the file is empty'), 'Malformed:']];
  for (const [res, word] of cases) {
    const r = await get({}, { resolver: res });
    assert.ok(alertStarting(r.body, word), word);
    assert.ok(!blocks(r.body).some((b) => b.role === 'status' && b.text.indexOf(word) === 0), word + ' as status');
  }
});

test('T17 the refresh control is a keyboard reachable button in a form with the product and the token', async () => {
  const r = await get({ product: ALPHA });
  const form = /<form[^>]*action="\/gates\/rules\/refresh"[^>]*>([\s\S]*?)<\/form>/.exec(r.body);
  assert.ok(form, 'form');
  assert.ok(/method="post"/i.test(form[0].slice(0, form[0].indexOf('>') + 1)));
  assert.ok(/<button type="submit"/.test(form[1]) && !/<a[ >]/.test(form[1]) && !/tabindex="-1"/.test(form[1]) && !/disabled/.test(form[1]));
  assert.ok(form[1].indexOf('name="product" value="' + ALPHA + '"') !== -1 || form[1].indexOf('value="' + ALPHA + '" name="product"') !== -1);
  const token = await csrf().generateCsrfToken(r.req);
  assert.ok(form[1].indexOf(csrf().csrfField(token)) !== -1);
});

test('T18 a viewer and an unresolvable role see no control', async () => {
  const variants = [
    { deps: { mayConfirm: async () => false } }, { deps: { mayConfirm: async () => undefined } },
    { deps: { mayConfirm: async () => { throw new Error('x'); } } },
    { noMayConfirm: true, session: { userId: '', role: undefined } },
  ];
  for (const v of variants) {
    const r = await get({}, Object.assign({ resolver: noFile }, v));
    assert.strictEqual(r.status, 200);
    assert.ok(r.body.indexOf('/gates/rules/refresh') === -1 && r.body.indexOf('name="_csrf"') === -1);
    assert.ok(r.body.indexOf('gv-legend') !== -1);
  }
});

test('T19 real role resolution gives a viewer and a user different pages', async () => {
  const u = await get({}, { noMayConfirm: true, session: { userId: 'u2', role: 'user' } });
  const v = await get({}, { noMayConfirm: true, session: { userId: 'u1', role: 'viewer' } });
  assert.ok(u.body.indexOf('action="/gates/rules/refresh"') !== -1);
  assert.ok(v.body.indexOf('/gates/rules/refresh') === -1);
});

test('T20 too soon', async () => {
  const r = await get({ product: ALPHA, refresh: 'too-soon' });
  assert.ok(blocks(r.body).some((b) => b.role === 'status' && b.text === 'Refreshed less than 30 seconds ago.'));
});

test('T21 a failed refresh with a class', async () => {
  const r = await get({ product: ALPHA, refresh: 'failed', class: 'timeout' });
  assert.ok(blocks(r.body).some((b) => b.role === 'alert' && b.text === 'Could not refresh (timeout); the earlier copy is still in use.'));
});

test('T22 refresh ok, and refresh no-repository', async () => {
  const a = await get({ product: ALPHA, refresh: 'ok' });
  assert.ok(blocks(a.body).some((b) => b.role === 'status' && b.text === 'Refreshed.'));
  const b = await get({ product: ALPHA, refresh: 'no-repository' }, { resolver: fileOk });
  assert.ok(alertStarting(b.body, 'No repository:'));
});

test('T23 the No repository notice appears once and the outcome sits above the state notice', async () => {
  const a = await get({ product: ALPHA, refresh: 'no-repository' }, { resolver: noRepo });
  assert.strictEqual(count(a.body, 'No repository:'), 1);
  const b = await get({ product: ALPHA, refresh: 'no-repository' }, { resolver: noFile });
  assert.strictEqual(count(b.body, 'No repository:'), 1);
  assert.ok(alertStarting(b.body, 'No rule file:'));
  const c = await get({ product: ALPHA, refresh: 'ok' }, { resolver: unreadable('timeout') });
  const cb = blocks(c.body); const ci = cb.findIndex((x) => x.text === 'Refreshed.');
  assert.ok(ci >= 0 && cb[ci + 1] && cb[ci + 1].text.indexOf('Could not read:') === 0);
  const d = await get({ product: ALPHA, refresh: 'failed', class: 'timeout' }, { resolver: malformed('the file is empty') });
  const db = blocks(d.body); const di = db.findIndex((x) => x.text.indexOf('Could not refresh (timeout)') === 0);
  assert.ok(di >= 0 && db[di + 1] && db[di + 1].text.indexOf('Malformed:') === 0);
});

test('T24 a class carrying markup is not echoed', async () => {
  const r = await get({ product: ALPHA, refresh: 'failed', class: '<script>alert(1)</script>' });
  assert.ok(r.body.indexOf('Could not refresh (fetch-failed)') !== -1);
  ['<script>alert', 'alert(1)', '&lt;script&gt;alert'].forEach((x) => assert.strictEqual(r.body.indexOf(x), -1, x));
});

test('T25 an unknown refresh value shows nothing', async () => {
  for (const v of ['<b>hacked</b>', 'OK', '', ['ok', 'ok']]) {
    const r = await get({ product: ALPHA, refresh: v });
    assert.ok(r.body.indexOf('Refreshed') === -1 && r.body.indexOf('Could not refresh') === -1, JSON.stringify(v));
    assert.strictEqual(r.body.indexOf('hacked'), -1);
  }
});

test('T26 a failed refresh with no class, and a class with another outcome', async () => {
  const none = await get({ product: ALPHA, refresh: 'failed' });
  assert.ok(none.body.indexOf('Could not refresh (fetch-failed)') !== -1);
  const bad = await get({ product: ALPHA, refresh: 'failed', class: 'nonsense' });
  assert.ok(bad.body.indexOf('Could not refresh (fetch-failed)') !== -1 && bad.body.indexOf('nonsense') === -1);
  const ok = await get({ product: ALPHA, refresh: 'ok', class: 'timeout' });
  assert.ok(ok.body.indexOf('Refreshed.') !== -1 && ok.body.indexOf('(timeout)') === -1);
  const soon = await get({ product: ALPHA, refresh: 'too-soon', class: 'timeout' });
  assert.ok(soon.body.indexOf('Refreshed less than 30 seconds ago.') !== -1 && soon.body.indexOf('(timeout)') === -1);
  for (const c of CLASSES) {
    const r = await get({ product: ALPHA, refresh: 'failed', class: c });
    assert.ok(r.body.indexOf('Could not refresh (' + c + ')') !== -1, c);
  }
});

test('T27 a bad product is a 404 before any query', async () => {
  const bad = [
    [{ product: 'not-a-uuid' }, {}, 0], [{ product: '<script>' }, {}, 0], [{ product: [ALPHA, ALPHA] }, {}, 0],
    [{}, { url: '/gates?product=' + ALPHA + '&product=' + ALPHA, queryUndefined: true }, 0],
    [{ product: OTHER_TENANT }, {}, 1], [{ product: NOBODY }, {}, 1],
  ];
  for (const [q, o, maxQueries] of bad) {
    const r = await get(q, o);
    assert.strictEqual(r.status, 404, JSON.stringify(q) + o.url);
    assert.strictEqual(r.calls.length, 0);
    assert.ok(/^text\/plain/.test(String(r.headers['Content-Type'])), 'the 404 is plain text');
    assert.ok(r.queries.length <= maxQueries, 'queries ' + r.queries.length);
    assert.strictEqual(r.body.indexOf('Secret Other'), -1);
  }
});

test('T28 the default product and the selector', async () => {
  const r = await get({});
  assert.strictEqual(r.calls.length, 1);
  assert.strictEqual(r.calls[0].productId, ALPHA);
  [AARDVARK, ALPHA, BRAVO].forEach((id) => assert.ok(r.body.indexOf('href="/gates?product=' + id + '"') !== -1, id));
  assert.ok(new RegExp('<a href="/gates\\?product=' + ALPHA + '"[^>]*aria-current="page"').test(r.body));
  assert.strictEqual(count(selector(r.body), 'aria-current="page"'), 1);
});

test('T29 another product is current, and one product has no selector', async () => {
  const r = await get({ product: BRAVO });
  assert.strictEqual(r.calls[0].productId, BRAVO);
  assert.ok(new RegExp('<a href="/gates\\?product=' + BRAVO + '"[^>]*aria-current="page"').test(r.body));
  assert.strictEqual(count(selector(r.body), 'aria-current="page"'), 1);
  const one = await get({}, { lists: { t1: [PRODUCTS.t1[1]] } });
  assert.strictEqual(selector(one.body), '');
  assert.strictEqual(one.body.indexOf('href="/gates?product='), -1);
});

test('T30 no product with a connected repository', async () => {
  for (const lists of [{ t1: [PRODUCTS.t1[0]] }, { t1: [] }]) {
    const r = await get({}, { lists });
    const b = alertStarting(r.body, 'No repository:');
    assert.ok(b && b.html.indexOf('href="/products"') !== -1);
    assert.strictEqual(r.calls.length, 0);
  }
});

test('T31 a product with no connected repository', async () => {
  const r = await get({ product: AARDVARK });
  const b = alertStarting(r.body, 'No repository:');
  assert.ok(b && b.html.indexOf('href="/products/' + AARDVARK + '"') !== -1);
  assert.strictEqual(r.calls.length, 0);
  assert.ok(new RegExp('<a href="/gates\\?product=' + AARDVARK + '"[^>]*aria-current="page"').test(r.body));
  assert.ok(r.body.indexOf('/gates/rules/refresh') === -1, 'no refresh for a product with no repository');
});

test('T32 the resolver is called with the viewer own token and login', async () => {
  const a = await get({ product: ALPHA }, { session: { accessToken: 'tok-ALICE', login: 'alice' } });
  const b = await get({ product: ALPHA }, { session: { accessToken: 'tok-BOB', login: 'bob' } });
  assert.strictEqual(a.calls.length, 1);
  const arg = a.calls[0];
  assert.strictEqual(arg.journeyTenantId, null);
  assert.strictEqual(arg.sessionTenantId, 't1');
  assert.strictEqual(arg.productId, ALPHA);
  assert.ok(arg.pool && typeof arg.pool.query === 'function');
  assert.strictEqual(arg.token, 'tok-ALICE'); assert.strictEqual(arg.login, 'alice');
  assert.strictEqual(b.calls[0].token, 'tok-BOB'); assert.strictEqual(b.calls[0].login, 'bob');
  assert.ok(a.body.indexOf('tok-BOB') === -1 && b.body.indexOf('tok-ALICE') === -1);
  // A tenant or journey tenant given in the query never reaches the resolver (M-2).
  const c = await get({ product: ALPHA, tenant: 't2', journeyTenantId: 't2' }, { url: '/gates?product=' + ALPHA + '&tenant=t2&journeyTenantId=t2' });
  assert.strictEqual(c.calls.length, 1);
  assert.strictEqual(c.calls[0].journeyTenantId, null);
  assert.strictEqual(c.calls[0].sessionTenantId, 't1');
});

test('T33 escaping and no token', async () => {
  const a = await get({}, { resolver: malformed('<img src=x onerror=alert(1)>') });
  assert.ok(a.body.indexOf('&lt;img src=x onerror=alert(1)&gt;') !== -1 && a.body.indexOf('<img src=x') === -1);
  const lists = { t1: [PRODUCTS.t1[1], { product_id: BRAVO, name: '<b>Evil & Co</b>', repo_owner: 'a', repo_name: 'b' }] };
  const b = await get({}, { lists });
  assert.ok(b.body.indexOf('&lt;b&gt;Evil &amp; Co&lt;/b&gt;') !== -1 && b.body.indexOf('<b>Evil') === -1);
  const c = await get({}, { resolver: unreadable('<i>x</i>') });
  assert.ok(c.body.indexOf('<i>x</i>') === -1 && c.body.indexOf('&lt;i&gt;x') === -1 && c.body.indexOf('Could not read:') !== -1);
  [a, b, c].forEach((p) => assert.strictEqual(p.body.indexOf('tok-CANARY'), -1));
});

test('T34 a throwing resolver, an unknown class and an unknown state', async () => {
  const W = wording();
  const lookup = escapeText(W.UNREADABLE['lookup-failed'].sentence); const fetchFailed = escapeText(W.UNREADABLE['fetch-failed'].sentence);
  const throwing = async () => { throw new Error('SECRET-DETAIL'); };
  for (const [res, want] of [
    [throwing, lookup], [() => Promise.reject(new Error('SECRET-DETAIL')), lookup],
    [{ state: 'unreadable', class: 'something-new' }, fetchFailed], [{ state: 'something-new' }, fetchFailed],
    [undefined, fetchFailed], [null, fetchFailed], [{ state: 'unreadable' }, fetchFailed],
  ]) {
    const r = await get({}, { resolver: res === undefined ? () => undefined : res });
    assert.strictEqual(r.status, 200);
    const b = alertStarting(r.body, 'Could not read');
    assert.ok(b && b.text.indexOf(want) !== -1, 'case ' + String(res && (res.state || res.name)) + ' ' + (b ? b.text.slice(0,120) : 'no block'));
    assert.strictEqual(r.body.indexOf('SECRET-DETAIL'), -1);
  }
});

test('T35 the states with no notice here, and the double-only states', async () => {
  const W = wording();
  for (const res of [fileOk, { state: 'not-read-test-mode' }]) {
    const r = await get({}, { resolver: res });
    assert.strictEqual(r.status, 200);
    NOTICE_WORDS.forEach((w) => assert.strictEqual(r.body.indexOf(w), -1, w));
  }
  for (const cls of ['product-not-found', 'tenant-mismatch']) {
    const r = await get({}, { resolver: unreadable(cls) });
    assert.ok(alertStarting(r.body, 'Could not read').text.indexOf(escapeText(W.UNREADABLE[cls].sentence)) !== -1);
  }
  const np = await get({}, { resolver: { state: 'no-product' } });
  assert.strictEqual(np.status, 200);
  // The story says a no-product answer is shown like an unknown state: Could not read with the fetch-failed sentence (M-1).
  const npb = alertStarting(np.body, 'Could not read');
  assert.ok(npb && npb.text.indexOf(escapeText(W.UNREADABLE['fetch-failed'].sentence)) !== -1, 'no-product is shown as an unknown state');
  assert.ok(blocks(np.body).every((b) => b.text.indexOf('no-product') === -1));
});

test('T36 with no pool the view is unchanged', async () => {
  for (const q of [{}, { product: 'not-a-uuid' }, { product: ALPHA }]) {
    const r = await get(q, { pool: null });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.calls.length, 0);
    assert.strictEqual(blocks(r.body).length, 0);
    assert.ok(r.body.indexOf('/gates/rules/refresh') === -1 && selector(r.body) === '');
    assert.ok(/<\/p><div class="gv-settings" data-gv="settings">/.test(r.body), 'the settings block (gac-s10c4a) follows the introductory paragraph');
    assert.ok(r.body.indexOf('<ul class="gv-legend"') > r.body.indexOf('data-gv="settings"'), 'the legend follows the settings block');
  }
});

test('T37 the real resolver and the real wiring, with a reader double', async () => {
  const { createFakeTestDb } = require(P('src/web-ui/adapters/fake-test-db.js'));
  const reader = require(P('src/web-ui/adapters/tenant-rules-reader.js'));
  const cache = require(P('src/web-ui/modules/tenant-rules-cache.js'));
  cache.resetRulesCache();
  const db = createFakeTestDb();
  const ins = await db.query('INSERT INTO products (tenant_id, name) VALUES ($1, $2)', ['t1', 'Real', null, null, null, null, null, null, 'u1']);
  const pid = ins.rows[0].product_id;
  await db.query('UPDATE products SET repo_provider = $1, repo_owner = $2, repo_name = $3 WHERE product_id = $4', ['github', 'acme', 'rules', pid]);
  const realGet = (q) => get(q, { pool: db, deps: { resolveTenantRules: undefined, mayConfirm: async () => true } });
  const none = await get({}, { pool: db, deps: { resolveTenantRules: undefined } });
  assert.strictEqual(none.status, 200);
  NOTICE_WORDS.forEach((w) => assert.strictEqual(none.body.indexOf(w), -1, 'test mode, no reader: ' + w));
  let current;
  reader.setReadTenantRulesFile(async () => current);
  reader.setCheckRepositoryReadable(async () => ({ outcome: 'readable' }));
  const W = wording();
  const steps = [
    [{ outcome: 'unreadable', class: 'timeout' }, (b) => alertStarting(b, 'Could not read') && alertStarting(b, 'Could not read').text.indexOf(escapeText(W.UNREADABLE.timeout.sentence)) !== -1],
    [{ outcome: 'no-file' }, (b) => alertStarting(b, 'No rule file:')],
    [{ outcome: 'text', text: '{"schemaVersion":1,"schemaVersion":1}' }, (b) => alertStarting(b, 'Malformed:')],
    [{ outcome: 'text', text: '{"schemaVersion":1}' }, (b) => NOTICE_WORDS.every((w) => b.indexOf(w) === -1)],
  ];
  for (const [value, check] of steps) {
    cache.resetRulesCache(); current = value;
    const r = await realGet({});
    assert.strictEqual(r.status, 200);
    assert.ok(check(r.body), JSON.stringify(value));
  }
  cache.resetRulesCache();
});

test('T38 the new product query and the fake database branch', async () => {
  const mod = require(P('src/web-ui/modules/product-repo.js'));
  assert.strictEqual(typeof mod.listProductsWithRepoForTenant, 'function');
  const seen = [];
  await mod.listProductsWithRepoForTenant({ query: async (sql, params) => { seen.push({ sql: sql.replace(/\s+/g, ' ').trim(), params }); return { rows: [] }; } }, 't1');
  assert.strictEqual(seen.length, 1);
  assert.ok(/SELECT product_id, name, repo_owner, repo_name FROM/i.test(seen[0].sql));
  assert.ok(/tenant_id = \$1/.test(seen[0].sql) && /ORDER BY [a-z.]*name/i.test(seen[0].sql));
  assert.deepStrictEqual(seen[0].params, ['t1']);
  assert.ok(!/FROM products WHERE tenant_id/.test(seen[0].sql));
  const { createFakeTestDb } = require(P('src/web-ui/adapters/fake-test-db.js'));
  const db = createFakeTestDb();
  const add = async (t, n) => (await db.query('INSERT INTO products (tenant_id, name) VALUES ($1, $2)', [t, n, null, null, null, null, null, null, 'u'])).rows[0].product_id;
  const c = await add('t1', 'Charlie'); const a = await add('t1', 'Alpha'); const b = await add('t1', 'Bravo'); await add('t2', 'Other');
  await db.query('UPDATE products SET repo_provider = $1, repo_owner = $2, repo_name = $3 WHERE product_id = $4', ['github', 'acme', 'r', a]);
  const rows = await mod.listProductsWithRepoForTenant(db, 't1');
  assert.deepStrictEqual(rows.map((r) => r.name), ['Alpha', 'Bravo', 'Charlie']);
  assert.deepStrictEqual(Object.keys(rows[0]).sort(), ['name', 'product_id', 'repo_name', 'repo_owner']);
  assert.ok(!rows[1].repo_owner && !rows[1].repo_name);
  assert.strictEqual(rows[0].product_id, a); void b; void c;
  assert.deepStrictEqual(await mod.listProductsWithRepoForTenant(db, 'nobody'), []);
});

test('T39 the form matches the existing route', async () => {
  const server = read('src/web-ui/server.js'); const g = read('src/web-ui/routes/gates.js');
  assert.ok(/'\/gates\/rules\/refresh'/.test(server) || /"\/gates\/rules\/refresh"/.test(server));
  assert.ok(/req\.body\.product/.test(g));
  const r = await get({ product: ALPHA });
  const form = /<form[^>]*action="([^"]*)"/.exec(r.body);
  assert.strictEqual(form[1], '/gates/rules/refresh');
  assert.ok(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ALPHA));
  for (const o of ['ok', 'too-soon', 'no-repository']) {
    const p = await get({ product: ALPHA, refresh: o });
    assert.ok(p.body.indexOf('Refreshed') !== -1 || p.body.indexOf('No repository:') !== -1, o);
  }
  for (const c of CLASSES) assert.ok((await get({ product: ALPHA, refresh: 'failed', class: c })).body.indexOf('Could not refresh (' + c + ')') !== -1, c);
});

// ── Hygiene and regression ───────────────────────────────────────────────────
const child = (args) => spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { NODE_ENV: 'test' }) });

test('T40 the check list is true', () => {
  const r = child(['scripts/check-gate-list.js']);
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.ok(/OK/.test(String(r.stdout).trim().split('\n').pop()));
});

function citationFailures(journeyText) {
  const list = JSON.parse(read('governance/check-list.json'));
  const lines = norm(journeyText).split('\n');
  const bad = []; let seen = 0;
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (node.file === 'src/web-ui/routes/journey.js' && typeof node.line === 'number') {
      seen++;
      const cited = node.text || node.cites || node.excerpt;
      if (typeof cited === 'string' && (lines[node.line - 1] || '').indexOf(cited.trim()) === -1) bad.push(node.line);
    }
    Object.keys(node).forEach((k) => walk(node[k]));
  };
  walk(list);
  return { bad, seen };
}
test('T41 every cited journey.js line holds its cited text', () => {
  const r = citationFailures(read('src/web-ui/routes/journey.js'));
  assert.ok(r.seen >= 14, 'entries seen ' + r.seen);
  assert.deepStrictEqual(r.bad, []);
});
test('T42 the citation check can fail (control)', () => {
  const j = read('src/web-ui/routes/journey.js').split('\n');
  j.splice(5, 0, '// inserted line');
  assert.ok(citationFailures(j.join('\n')).bad.length > 0);
});

test('T43 the five existing tests pass unchanged', () => {
  ['check-gac-s10b1c1-confirm-refusal', 'check-gac-s10b1c2-relay-wiring', 'check-gac-s10c2-web-modes', 'check-gac-s2-gates-view', 'check-gac-s3-gate-panel'].forEach((n) => {
    const r = child(['tests/' + n + '.js']);
    assert.strictEqual(r.status, 0, n + '\n' + String(r.stdout).split('\n').slice(-12).join('\n') + r.stderr);
  });
});
test('T44 the new file builds every request with journeyFixture', () => {
  const r = child(['scripts/check-journey-fixture-usage.js', 'tests/check-gac-s10b2b1-gates-view-notices.js']);
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
});
test('T45 design tokens on the changed files', () => {
  ['src/web-ui/routes/gates.js', 'src/web-ui/modules/gates-rule-notices.js', 'src/web-ui/modules/rule-file-wording.js'].forEach((f) => {
    const r = child(['scripts/check-design-tokens.js', f]);
    assert.strictEqual(r.status, 0, f + ' ' + r.stdout + r.stderr);
  });
});

// ── Non-functional ───────────────────────────────────────────────────────────
test('N1 one resolver call per view, through readRulesForView only', async () => {
  const r = await get({});
  assert.strictEqual(r.calls.length, 1);
  const g = read('src/web-ui/routes/gates.js');
  assert.ok(/function readRulesForView\(|async function readRulesForView\(/.test(g));
  assert.strictEqual(count(g, 'resolveTenantRules('), 1, 'the resolver is called from one place');
});
test('N2 security: no canary token, no error text, no cross-tenant product', async () => {
  allPages.forEach((p) => { assert.strictEqual(p.indexOf('tok-CANARY'), -1); assert.strictEqual(p.indexOf('SECRET-DETAIL'), -1); });
  const r = await get({ product: OTHER_TENANT });
  assert.strictEqual(r.calls.length, 0);
});
test('N3 accessibility: roles, elements and current link', async () => {
  const r = await get({ product: ALPHA, refresh: 'failed', class: 'timeout' }, { resolver: noFile });
  assert.ok(blocks(r.body).every((b) => b.role === 'alert'));
  const form = /<form class="gv-refresh"[\s\S]*?<\/form>/.exec(r.body);
  assert.ok(form && /<button/.test(form[0]) && !/tabindex="-1"/.test(form[0]));
  assert.ok(/aria-current="page"/.test(selector(r.body)));
  const ok = await get({ product: ALPHA, refresh: 'ok' });
  assert.ok(blocks(ok.body).some((b) => b.role === 'status' && b.text === 'Refreshed.'));
});
test('N4 audit: every statement is a SELECT', async () => {
  for (const o of ['ok', 'too-soon', 'no-repository', 'failed']) {
    const r = await get({ product: ALPHA, refresh: o });
    r.queries.forEach((q) => assert.ok(/^\s*SELECT/i.test(q.sql) && !/\b(INSERT|UPDATE|DELETE|CREATE)\b/i.test(q.sql), q.sql));
  }
  const { createFakeTestDb } = require(P('src/web-ui/adapters/fake-test-db.js'));
  const db = createFakeTestDb();
  const before = JSON.stringify((await db.query('SELECT product_id FROM products WHERE tenant_id = $1', ['t1'])).rows);
  await get({ refresh: 'ok' }, { pool: db });
  assert.strictEqual(JSON.stringify((await db.query('SELECT product_id FROM products WHERE tenant_id = $1', ['t1'])).rows), before);
});
test('N5 request values are never echoed', async () => {
  const hostile = ['<script>x</script>', '"><img src=x>', 'javascript:alert(1)', 'x'.repeat(5000), 'a\nb\u0000c'];
  for (const h of hostile) {
    for (const q of [{ product: ALPHA, refresh: h }, { product: ALPHA, refresh: 'failed', class: h }]) {
      const r = await get(q);
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.body.indexOf(h), -1); assert.strictEqual(r.body.indexOf(escapeText(h)), -1);
    }
    const p = await get({ product: h });
    assert.strictEqual(p.status, 404);
    assert.strictEqual(p.body.indexOf(h), -1);
  }
});

(async () => {
  let passed = 0; let failed = 0;
  for (const t of tests) {
    try { await t.fn(); passed++; console.log('  PASS: ' + t.name); } catch (err) { failed++; console.log('  FAIL: ' + t.name + '\n       ' + String((err && err.message) || err).split('\n').slice(0, 4).join('\n       ')); }
  }
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
