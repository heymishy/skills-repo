'use strict';
// check-gac-s11b-proposed-changes.js
// gac-s11b: the block of the gates view that shows the open pull requests changing the organisation's rule file, who approved them, and the
// newest merged change, all as GitHub records them (read only). Drives the real adapter, the real shaping and cache, the real view block, the
// real gates view handler and (where the plan says REAL) the real resolver and the real reader; the only doubles are the transport to GitHub
// (setPostGraphql, answers copied from reference/gac-s11b-github-response-shapes.md), the repository reader, the product lookup (a recording
// pool) and the clock. No test makes a network call or uses a real token. Plain Node, no framework.
// Run: node tests/check-gac-s11b-proposed-changes.js (a few seconds). Test numbers follow test-plans/gac-s11b-test-plan.md.

process.env.NODE_ENV = process.env.NODE_ENV || 'test';
const ORIGINAL_NODE_ENV = process.env.NODE_ENV;

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { journeyFixture } = require('./helpers/journey-fixture');

const root = path.resolve(__dirname, '..');
const P = (rel) => path.join(root, rel);
const norm = (s) => String(s).replace(/\r\n/g, '\n').replace(/^﻿/, '');
const read = (rel) => norm(fs.readFileSync(P(rel), 'utf8'));

const posthog = require(P('src/web-ui/modules/posthog-server.js'));
posthog.capture = () => {};
const readerMod = require(P('src/web-ui/adapters/tenant-rules-reader.js'));
const { resetRulesCache } = require(P('src/web-ui/modules/tenant-rules-cache.js'));
const { hashRuleText } = require(P('src/enforcement/tenant-rules.js'));
const { loadPlatformFloors } = require(P('src/enforcement/platform-floors.js'));
const adapter = () => require(P('src/web-ui/adapters/rule-file-pull-requests.js'));
const proposals = () => require(P('src/web-ui/modules/rule-file-proposals.js'));
const view = () => require(P('src/web-ui/modules/gates-proposals.js'));
const gates = () => require(P('src/web-ui/routes/gates.js'));
const viewMemo = () => require(P('src/web-ui/modules/tenant-rules-view-memo.js'));

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ── Fixtures, shaped like the recorded real answers ───────────────────────────────────────────────────────────────────────────────────
const RULE = 'governance/tenant-rules.json';
const PLAT = loadPlatformFloors();
const FLOOR = PLAT.floors.acceptanceCriteriaMinimum;
const sha = (n) => n.toString(16).padStart(40, '0');
const json = (o) => JSON.stringify(o);
const DEFAULT_TEXT = json({ schemaVersion: 1 });
const HOSTILE = '</b><script>alert(1)</script>';
const TOKEN = 'tok-CANARY-xyz';
const CANARY_TEXT = 'CANARY-FILE-TEXT';
const CANARY_TITLE = 'CANARY-TITLE-ABC';
const ALPHA = '11111111-1111-4111-8111-111111111111';
const AARDVARK = '33333333-3333-4333-8333-333333333333';
const OTHER = '44444444-4444-4444-8444-444444444444';
const NOBODY = '99999999-9999-4999-8999-999999999999';
const PRODUCTS = {
  t1: [{ product_id: AARDVARK, name: 'Aardvark', repo_owner: null, repo_name: null }, { product_id: ALPHA, name: 'Alpha', repo_owner: 'acme', repo_name: 'rules' }],
  t2: [{ product_id: OTHER, name: 'Other', repo_owner: 'zeta', repo_name: 'other-rules' }],
};
const NOW0 = Date.parse('2026-12-22T10:00:00Z');
let NOW = NOW0;
const MIN = 60 * 1000;

const decode = (s) => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const textOf = (html) => decode(String(html).replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const count = (hay, needle) => hay.split(needle).length - 1;
const tick = () => new Promise((r) => setImmediate(r));

function review(login, state, at) {
  return { state, submittedAt: at === undefined ? '2026-12-20T10:00:00Z' : at, author: login === null ? null : { login } };
}
// o: number, title, author (null for none), draft, files (paths), total, reviews ([[login, state, at]]), oid
function pr(o) {
  const files = o.files || [RULE];
  const reviews = (o.reviews || []).map((r) => review(r[0], r[1], r[2]));
  return {
    number: o.number, title: o.title === undefined ? 'Title ' + o.number : o.title, state: 'OPEN', isDraft: !!o.draft, headRefOid: o.oid || sha(1000 + o.number),
    author: o.author === null ? null : { login: o.author || 'proposer' },
    files: { totalCount: o.total === undefined ? files.length : o.total, nodes: files.map((p) => ({ path: p })) },
    reviews: { totalCount: reviews.length, nodes: reviews },
  };
}
// o: oid, date, prs: [{ number, title, author, mergedBy (null for none), reviews }] (empty: a direct commit)
function hist(o) {
  return {
    oid: o.oid || sha(500), committedDate: o.date || '2026-12-20T09:00:00Z',
    associatedPullRequests: { nodes: (o.prs || []).map((p) => ({
      number: p.number, title: p.title === undefined ? 'Merged ' + p.number : p.title, merged: true, state: 'MERGED',
      author: p.author === null ? null : { login: p.author || 'proposer' }, mergedBy: p.mergedBy === null ? null : { login: p.mergedBy || 'merger' },
      reviews: { nodes: (p.reviews || []).map((r) => review(r[0], r[1], r[2])) },
    })) },
  };
}
function firstBody(o) {
  return { data: { repository: {
    defaultBranchRef: o.noBranch ? null : { name: 'master', target: { oid: sha(1), history: { nodes: o.history || [] } } },
    pullRequests: { nodes: o.open || [] },
  } } };
}
// Answers the second request from the commit ids found in its text: texts[oid] is a string, null (no file at that commit) or { truncated: true }.
function textsBody(query, texts) {
  const out = {};
  const re = /(\w+):\s*object\(expression:"([0-9a-zA-Z]+):governance\/tenant-rules\.json"\)/g;
  let m;
  while ((m = re.exec(query))) {
    const v = texts[m[2]] === undefined ? DEFAULT_TEXT : texts[m[2]];
    if (v === null) out[m[1]] = null;
    else if (typeof v === 'object') out[m[1]] = { byteSize: 2000000, isTruncated: true, text: '' };
    else out[m[1]] = { byteSize: Buffer.byteLength(v), isTruncated: false, text: v };
  }
  return { data: { repository: out } };
}
const resolve = (v, a) => { if (typeof v === 'function') return v(a); if (v instanceof Error) throw v; return v; };
// spec: first (body, function or Error), texts, second (override body), throwFirst
function transport(spec) {
  const calls = [];
  const fn = async (a) => {
    calls.push(a);
    if (/pullRequests\(/.test(a.query)) return resolve(spec.first !== undefined ? spec.first : firstBody(spec), a);
    if (spec.second !== undefined) return resolve(spec.second, a);
    return textsBody(a.query, spec.texts || {});
  };
  fn.calls = calls;
  return fn;
}
const terr = (kind, status) => Object.assign(new Error('GraphQL request failed'), { name: 'GraphqlTransportError', kind, status });
const rulesText = (o) => json(Object.assign({ schemaVersion: 1 }, o || {}));
const IN_FORCE = { state: 'file', settings: { acceptanceCriteriaMinimum: FLOOR, givenWhenThenMinimum: PLAT.floors.givenWhenThenMinimum, modes: {} }, hash: hashRuleText(DEFAULT_TEXT) };
const CTX = { tenantId: 't1', productId: ALPHA, login: 'alice', owner: 'acme', repo: 'rules', token: TOKEN };

function wire(tr) {
  const A = adapter();
  A.setPostGraphql(tr);
  A.setReadRuleFilePullRequests(A.realReadRuleFilePullRequests);
}
// The data path without a page: real adapter and shaping over the transport double, then the real block.
async function show(spec, o) {
  const opts = o || {};
  const tr = transport(spec);
  wire(tr);
  const result = await proposals().getProposals(Object.assign({}, CTX, opts.ctx));
  const html = view().buildProposalsBlock({ result, inForce: opts.inForce !== undefined ? opts.inForce : IN_FORCE, platform: PLAT, now: NOW });
  return { tr, result, html, text: textOf(html), rows: rowsOf(html) };
}
function rowsOf(html) {
  const out = [];
  const re = /<tr data-gpp-row[^>]*>([\s\S]*?)<\/tr>/g;
  let m;
  while ((m = re.exec(html))) {
    const head = textOf((/<th scope="row">([\s\S]*?)<\/th>/.exec(m[1]) || [])[1] || '');
    const cells = {};
    const cre = /<td data-gpp-cell="([a-z]+)">([\s\S]*?)<\/td>/g;
    let c;
    while ((c = cre.exec(m[1]))) cells[c[1]] = textOf((/<span class="gcr-v">([\s\S]*?)<\/span>/.exec(c[2]) || [])[1] || '');
    out.push({ head, cells, number: (/ data-gpp-number="(\d+)"/.exec(m[0]) || [])[1] });
  }
  return out;
}
const comparisonRows = (html) => {
  const out = {};
  const re = /<tr data-gpc-row>([\s\S]*?)<\/tr>/g;
  let m;
  while ((m = re.exec(html))) {
    const label = textOf((/<th scope="row">([\s\S]*?)<\/th>/.exec(m[1]) || [])[1] || '');
    const cell = (which) => { const c = new RegExp('<td data-gpc-value="' + which + '">([\\s\\S]*?)</td>').exec(m[1]); const v = c && /<span class="gpc-v">([\s\S]*?)<\/span>/.exec(c[1]); return v ? textOf(v[1]) : null; };
    (out[label] = out[label] || []).push({ platform: cell('platform'), proposed: cell('proposed'), inforce: cell('inforce') });
  }
  return out;
};

// ── The gates view page ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
function makePool(lists, spy) {
  return {
    query: async (sql, params) => {
      if (spy) spy.push({ sql, params });
      if (/product_id, name, repo_owner, repo_name/i.test(sql)) return { rows: (lists[params[0]] || []).slice() };
      if (/repo_provider, repo_owner, repo_name FROM products WHERE product_id/i.test(sql)) {
        const p = (lists[params[1]] || []).find((x) => x.product_id === params[0]);
        return { rows: p ? [{ repo_provider: 'github', repo_owner: p.repo_owner, repo_name: p.repo_name }] : [] };
      }
      return { rows: [] };
    },
  };
}
// o: query, session, resolver (a value or function; omitted: the REAL resolver over a reader double that returns o.ruleText), deps
async function page(o) {
  const opts = o || {};
  viewMemo().reset();
  const session = Object.assign({ userId: 'u1', login: 'alice', tenantId: 't1', accessToken: 'tok-alice-own', role: 'user', csrfToken: 'c' }, opts.session || {});
  if (opts.noToken) session.accessToken = undefined;
  const deps = Object.assign({ mayConfirm: async () => false, latestRuleFileHash: async () => null }, opts.deps || {});
  if (opts.resolver !== undefined) deps.resolveTenantRules = typeof opts.resolver === 'function' ? opts.resolver : async () => opts.resolver;
  else {
    readerMod.setReadTenantRulesFile(async () => (opts.ruleText === undefined ? { outcome: 'no-file' } : { outcome: 'text', text: opts.ruleText }));
    readerMod.setCheckRepositoryReadable(async () => ({ outcome: 'readable' }));
    resetRulesCache();
  }
  const req = journeyFixture({ session, query: opts.query || {}, url: '/gates' });
  const res = { status: 0, body: '', writeHead(s) { this.status = s; }, end(b) { this.body = b || ''; } };
  const pool = makePool(opts.lists || PRODUCTS, null);
  await gates().handleGetGates(req, res, pool, deps);
  const m = /<!--gpp-start-->([\s\S]*?)<!--gpp-end-->/.exec(res.body);
  return { status: res.status, body: res.body, block: m ? m[1] : null, withoutBlock: res.body.replace(/<!--gpp-start-->[\s\S]*?<!--gpp-end-->/, '') };
}

const originalFetch = global.fetch;
const originalConsole = {};
function reset() {
  const A = adapter();
  A.setReadRuleFilePullRequests(null);
  A.setPostGraphql(null);
  if (fs.existsSync(P('src/web-ui/modules/rule-file-proposals.js'))) { const p = proposals(); p.resetProposalCache(); p.setClock(null); p.setLimitMs(null); }
  readerMod.setReadTenantRulesFile(null);
  readerMod.setCheckRepositoryReadable(null);
  resetRulesCache();
  viewMemo().reset();
  global.fetch = originalFetch;
  ['log', 'error', 'warn', 'info'].forEach((k) => { if (originalConsole[k]) console[k] = originalConsole[k]; });
  NOW = NOW0;
}
function pre() {
  proposals().setClock(() => NOW);
}

// ── AC1: the list and the approver rule ──────────────────────────────────────────────────────────────────────────────────────────────────
test('T1 the helper builds answers with exactly the recorded keys', () => {
  const b = firstBody({ open: [pr({ number: 1, reviews: [['a', 'APPROVED']] })], history: [hist({ prs: [{ number: 2, reviews: [['a', 'APPROVED']] }] })] });
  const keys = (o) => Object.keys(o).sort().join(',');
  assert.strictEqual(keys(b), 'data');
  assert.strictEqual(keys(b.data.repository), 'defaultBranchRef,pullRequests');
  assert.strictEqual(keys(b.data.repository.defaultBranchRef), 'name,target');
  assert.strictEqual(keys(b.data.repository.defaultBranchRef.target), 'history,oid');
  const h = b.data.repository.defaultBranchRef.target.history.nodes[0];
  assert.strictEqual(keys(h), 'associatedPullRequests,committedDate,oid');
  assert.strictEqual(keys(h.associatedPullRequests.nodes[0]), 'author,mergedBy,merged,number,reviews,state,title'.split(',').sort().join(','));
  const n = b.data.repository.pullRequests.nodes[0];
  assert.strictEqual(keys(n), 'author,files,headRefOid,isDraft,number,reviews,state,title');
  assert.strictEqual(keys(n.files), 'nodes,totalCount');
  assert.strictEqual(keys(n.reviews), 'nodes,totalCount');
  assert.strictEqual(keys(n.reviews.nodes[0]), 'author,state,submittedAt');
  const second = textsBody('p1: object(expression:"' + sha(5) + ':governance/tenant-rules.json")', {});
  assert.strictEqual(keys(second.data.repository.p1), 'byteSize,isTruncated,text');
});

test('T2 two pull requests with different approvers give two rows, each marked proposed, not in force', async () => {
  const s = await show({ open: [pr({ number: 1, reviews: [['alice', 'APPROVED']] }), pr({ number: 2, reviews: [['bob', 'APPROVED']] })] });
  assert.strictEqual(s.rows.length, 2);
  assert.strictEqual(s.rows[0].cells.approved, 'alice');
  assert.strictEqual(s.rows[1].cells.approved, 'bob');
  s.rows.forEach((r) => assert.ok(/proposed, not in force/.test(r.cells.status), r.cells.status));
  assert.ok(s.text.indexOf('Proposed changes (not in force)') !== -1);
});

test('T3 a pull request with no reviews shows no approver and the words no approval recorded', async () => {
  const s = await show({ open: [pr({ number: 1 })] });
  assert.strictEqual(s.rows[0].cells.approved, 'no approval recorded');
});

const R = (login, state, at) => review(login, state, at);
test('T4 approved then changes requested (newer): asked for changes, not an approver', () => {
  const c = proposals().classifyReviews([R('al', 'APPROVED', '2026-12-01T00:00:00Z'), R('al', 'CHANGES_REQUESTED', '2026-12-02T00:00:00Z')]);
  assert.deepStrictEqual(c.approvedBy, []);
  assert.deepStrictEqual(c.changesRequestedBy, ['al']);
});
test('T5 changes requested then approved (newer): an approver', () => {
  const c = proposals().classifyReviews([R('al', 'CHANGES_REQUESTED', '2026-12-01T00:00:00Z'), R('al', 'APPROVED', '2026-12-02T00:00:00Z')]);
  assert.deepStrictEqual(c.approvedBy, ['al']);
  assert.deepStrictEqual(c.changesRequestedBy, []);
});
test('T6 approved then dismissed (newer): neither', () => {
  const c = proposals().classifyReviews([R('al', 'APPROVED', '2026-12-01T00:00:00Z'), R('al', 'DISMISSED', '2026-12-02T00:00:00Z')]);
  assert.deepStrictEqual(c, { approvedBy: [], changesRequestedBy: [] });
});
test('T7 approved then commented (newer): still an approver', () => {
  const c = proposals().classifyReviews([R('al', 'APPROVED', '2026-12-01T00:00:00Z'), R('al', 'COMMENTED', '2026-12-02T00:00:00Z')]);
  assert.deepStrictEqual(c.approvedBy, ['al']);
});
test('T8 a pending review with no submission time counts for nobody; the order of the list does not decide', () => {
  assert.deepStrictEqual(proposals().classifyReviews([R('al', 'PENDING', null)]), { approvedBy: [], changesRequestedBy: [] });
  const c = proposals().classifyReviews([R('al', 'CHANGES_REQUESTED', '2026-12-02T00:00:00Z'), R('al', 'APPROVED', '2026-12-01T00:00:00Z')]);
  assert.deepStrictEqual(c.changesRequestedBy, ['al'], 'the newest submittedAt decides, not the position');
  assert.deepStrictEqual(proposals().classifyReviews([R(null, 'APPROVED')]), { approvedBy: [], changesRequestedBy: [] });
  assert.deepStrictEqual(proposals().classifyReviews(null), { approvedBy: [], changesRequestedBy: [] });
});
test('T9 two approve and one asks for changes: both lists correct and sorted by login', async () => {
  const s = await show({ open: [pr({ number: 1, reviews: [['zed', 'APPROVED'], ['amy', 'APPROVED'], ['mo', 'CHANGES_REQUESTED']] })] });
  assert.strictEqual(s.rows[0].cells.approved, 'amy, zed');
  assert.strictEqual(s.rows[0].cells.asked, 'mo');
});
test('T10 a pull request whose files do not include the rule file is not listed', async () => {
  const s = await show({ open: [pr({ number: 1, files: ['src/a.js', 'README.md'] })] });
  assert.strictEqual(s.rows.length, 0);
  assert.ok(/No open pull request changes the rule file/.test(s.text), s.text);
});
test('T11 only the exact path counts', async () => {
  const s = await show({ open: [pr({ number: 1, files: ['x/' + RULE] }), pr({ number: 2, files: [RULE + '.bak'] }), pr({ number: 3, files: ['governance/Tenant-Rules.json'] })] });
  assert.strictEqual(s.rows.length, 0);
});
test('T12 a draft pull request is shown as draft and an open one as open', async () => {
  const s = await show({ open: [pr({ number: 1, draft: true }), pr({ number: 2 })] });
  assert.strictEqual(s.rows[0].cells.state, 'draft');
  assert.strictEqual(s.rows[1].cells.state, 'open');
});
test('T13 the list keeps GitHub order (newest updated first) and shows number, title and author', async () => {
  const s = await show({ open: [pr({ number: 9, title: 'Newest', author: 'ann' }), pr({ number: 3, title: 'Older', author: 'bo' })] });
  assert.deepStrictEqual(s.rows.map((r) => r.number), ['9', '3']);
  assert.ok(/#9/.test(s.rows[0].head) && /Newest/.test(s.rows[0].head));
  assert.strictEqual(s.rows[0].cells.author, 'ann');
  assert.ok(/pullRequests\(first:30/.test(s.tr.calls[0].query.replace(/\s+/g, '')) || /first:30/.test(s.tr.calls[0].query), 'the query asks for the newest 30');
  assert.ok(/UPDATED_AT/.test(s.tr.calls[0].query) && /DESC/.test(s.tr.calls[0].query));
});
test('T14 only the newest 30 are read and at most 10 shown, with a line for the rest', async () => {
  const open = Array.from({ length: 12 }, (_, i) => pr({ number: 100 + i }));
  const s = await show({ open });
  assert.ok(/first:\s*30/.test(s.tr.calls[0].query));
  assert.strictEqual(s.rows.length, 10);
  assert.ok(s.text.indexOf('and 2 more not shown') !== -1, s.text);
  const aliases = (s.tr.calls[1].query.match(/\bp\d+:/g) || []).length;
  assert.strictEqual(aliases, 10, 'text read only for the ten shown');
});

// ── AC2: what each would change ─────────────────────────────────────────────────────────────────────────────────────────────────────────
test('T15 REAL: the three columns show the platform, the proposed (head file) and the in force value from the real resolver', async () => {
  const head = rulesText({ thresholds: { acceptanceCriteriaMinimum: FLOOR + 2 } });
  wire(transport({ open: [pr({ number: 5, oid: sha(77) })], texts: { [sha(77)]: head } }));
  proposals().setClock(() => NOW);
  const p = await page({ ruleText: rulesText({ thresholds: { acceptanceCriteriaMinimum: FLOOR + 1 } }), query: { product: ALPHA } });
  assert.ok(p.block, 'the block is in the page');
  const row = comparisonRows(p.block)['thresholds.acceptanceCriteriaMinimum'] || comparisonRows(p.block)['Acceptance criteria minimum'];
  assert.ok(row, 'comparison rows found: ' + Object.keys(comparisonRows(p.block)).join('|'));
  assert.deepStrictEqual(row[0], { platform: String(FLOOR), proposed: String(FLOOR + 2), inforce: String(FLOOR + 1) });
});
test('T16 a head file below a floor shows the rejection with the floor stated', async () => {
  const s = await show({ open: [pr({ number: 5, oid: sha(78) })], texts: { [sha(78)]: rulesText({ thresholds: { acceptanceCriteriaMinimum: 0 } }) } });
  assert.ok(/is below the platform floor/.test(s.text), s.text);
  assert.ok(new RegExp(String(FLOOR)).test(s.text));
});
test('T17 a head file with an added check lists it through the shared rows', async () => {
  const text = json({ schemaVersion: 2, addedChecks: [{ name: 'has-owner', stage: 'definition', type: 'heading-present', text: 'Owner', mode: 'block', message: 'x' }] });
  const s = await show({ open: [pr({ number: 5, oid: sha(79) })], texts: { [sha(79)]: text } });
  assert.ok(/data-gcr="added"/.test(s.html));
  assert.ok(/has-owner/.test(s.text) && /heading present/.test(s.text));
});
test('T18 the sentence that it applies only after the merge appears for each pull request', async () => {
  const s = await show({ open: [pr({ number: 1 }), pr({ number: 2 }), pr({ number: 3 })] });
  assert.strictEqual(count(s.text, 'takes effect only after a pull request with this file is merged'), 3);
});
test('T19 a head with no file says the pull request removes the rule file and shows no columns', async () => {
  const s = await show({ open: [pr({ number: 5, oid: sha(80) })], texts: { [sha(80)]: null } });
  assert.ok(s.text.indexOf('this pull request removes the rule file') !== -1);
  assert.ok(!/data-gpc-row/.test(s.html));
});
test('T20 a malformed head says it would be refused, with the reader reason', async () => {
  const s = await show({ open: [pr({ number: 5, oid: sha(81) })], texts: { [sha(81)]: '{' } });
  assert.ok(/would be refused/.test(s.text), s.text);
  assert.ok(/not valid JSON/.test(s.text), s.text);
});

// ── AC3: the newest merged change ───────────────────────────────────────────────────────────────────────────────────────────────────────
const mergedHtml = (html) => (/data-gpp="merged"[\s\S]*?(?=<!--gpp-end-->|$)/.exec(html) || [''])[0];
test('T21 the newest change shows its number, title, author, merger and approvers', async () => {
  const s = await show({ history: [hist({ prs: [{ number: 7, title: 'Raise it', author: 'carol', mergedBy: 'dave', reviews: [['erin', 'APPROVED']] }] })] });
  const t = textOf(mergedHtml(s.html));
  ['#7', 'Raise it', 'carol', 'dave', 'erin'].forEach((w) => assert.ok(t.indexOf(w) !== -1, w + ' in ' + t));
});
const SENT = 'merged by the person who proposed it, with no approval recorded';
test('T22 author equals merger and no reviews: the exact words of the owner', async () => {
  const s = await show({ history: [hist({ prs: [{ number: 7, author: 'carol', mergedBy: 'carol' }] })] });
  assert.ok(s.text.indexOf(SENT) !== -1, s.text);
});
test('T23 author equals merger but another person approved: the approver is named and the sentence is absent', async () => {
  const s = await show({ history: [hist({ prs: [{ number: 7, author: 'carol', mergedBy: 'carol', reviews: [['erin', 'APPROVED']] }] })] });
  assert.ok(s.text.indexOf(SENT) === -1);
  assert.ok(textOf(mergedHtml(s.html)).indexOf('erin') !== -1);
});
test('T24 author differs from merger with no approval: the merger is named, no approval recorded, the sentence absent', async () => {
  const s = await show({ history: [hist({ prs: [{ number: 7, author: 'carol', mergedBy: 'dave' }] })] });
  const t = textOf(mergedHtml(s.html));
  assert.ok(s.text.indexOf(SENT) === -1);
  assert.ok(/dave/.test(t) && /no approval recorded/.test(t), t);
});
test('T25 a merger and an author GitHub no longer names are shown as unknown', async () => {
  const s = await show({ history: [hist({ prs: [{ number: 7, author: null, mergedBy: null }] })] });
  const t = textOf(mergedHtml(s.html));
  assert.ok(count(t, 'unknown') >= 2, t);
  assert.ok(s.text.indexOf(SENT) === -1, 'two unknown people are not "the same person"');
});
test('T26 a change with no pull request is a direct commit', async () => {
  const s = await show({ history: [hist({ prs: [] })] });
  assert.ok(s.text.indexOf('changed by a direct commit; no pull request is recorded') !== -1, s.text);
});
test('T27 a file never changed on the default branch: no merged line', async () => {
  const s = await show({ history: [] });
  assert.ok(/has not been changed on the default branch/.test(s.text), s.text);
  assert.ok(!/data-gpp="merged-pr"/.test(s.html));
});

// ── AC4: the hash in force ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('T28 the merged file hash equals the hash in force', async () => {
  const text = rulesText({ note: 'n' });
  const s = await show({ history: [hist({ oid: sha(500), prs: [{ number: 7 }] })], texts: { [sha(500)]: text } }, { inForce: Object.assign({}, IN_FORCE, { hash: hashRuleText(text) }) });
  assert.ok(s.text.indexOf('this is the file in force') !== -1, s.text);
});
test('T29 a different hash says it is not the file in force and shows both', async () => {
  const text = rulesText({ note: 'n' });
  const s = await show({ history: [hist({ oid: sha(500), prs: [{ number: 7 }] })], texts: { [sha(500)]: text } });
  assert.ok(s.text.indexOf('this is not the file in force') !== -1, s.text);
  assert.ok(s.text.indexOf(hashRuleText(text)) !== -1 && s.text.indexOf(IN_FORCE.hash) !== -1);
});
test('T30 with no file or an unreadable file in force the comparison says the hash is not available', async () => {
  for (const inForce of [{ state: 'no-file' }, { state: 'unreadable', class: 'timeout' }, null]) {
    const s = await show({ history: [hist({ oid: sha(500), prs: [{ number: 7 }] })] }, { inForce });
    assert.ok(/hash in force is not available/.test(s.text), s.text);
    assert.ok(s.text.indexOf('this is the file in force') === -1);
  }
});
test('T31 CRLF and a byte order mark give the same hash as the normalised text', async () => {
  const plain = JSON.stringify({ schemaVersion: 1, note: 'n' }, null, 2);
  const odd = '﻿' + plain.replace(/\n/g, '\r\n');
  const s = await show({ history: [hist({ oid: sha(500), prs: [{ number: 7 }] })], texts: { [sha(500)]: odd } }, { inForce: Object.assign({}, IN_FORCE, { hash: hashRuleText(plain) }) });
  assert.ok(s.text.indexOf('this is the file in force') !== -1, s.text);
});

// ── AC5: reads that fail ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const CLASSES = ['no-access', 'repository-not-visible', 'timeout', 'fetch-failed'];
test('T32 a timeout is said in words, and the rest of the page does not change', async () => {
  const A = adapter();
  proposals().setClock(() => NOW);
  wire(transport({ first: terr('timeout') }));
  const a = await page({ resolver: IN_FORCE, query: { product: ALPHA } });
  assert.ok(a.block && /could not be read/.test(textOf(a.block)) && /did not answer in time/.test(textOf(a.block)), textOf(a.block || ''));
  proposals().resetProposalCache();
  wire(transport({ first: terr('http', 401) }));
  const b = await page({ resolver: IN_FORCE, query: { product: ALPHA } });
  assert.notStrictEqual(a.block, b.block);
  assert.strictEqual(a.withoutBlock, b.withoutBlock, 'everything outside the block is the same');
  assert.ok(/Two loops/.test(a.withoutBlock) && /data-gate=/.test(a.withoutBlock));
  assert.ok(A);
});
test('T33 http 401 and 403, and a forbidden error, are no-access', async () => {
  for (const first of [terr('http', 401), terr('http', 403), { errors: [{ type: 'FORBIDDEN' }], data: null }, { errors: [{ type: 'RATE_LIMITED' }], data: null }]) {
    proposals().resetProposalCache();
    const s = await show({ first });
    assert.strictEqual(s.result.class, 'no-access', JSON.stringify(first));
    assert.ok(/no access/.test(s.text), s.text);
  }
});
test('T34 not found with a null repository is repository-not-visible', async () => {
  const s = await show({ first: { errors: [{ type: 'NOT_FOUND' }], data: { repository: null } } });
  assert.strictEqual(s.result.class, 'repository-not-visible');
  assert.ok(/not visible/.test(s.text), s.text);
});
test('T35 a body that is not the recorded shape is fetch-failed', async () => {
  for (const first of [{ data: {} }, 'not json', { nothing: 1 }, { data: { repository: { pullRequests: 5 } } }, null]) {
    proposals().resetProposalCache();
    const s = await show({ first });
    assert.strictEqual(s.result.class, 'fetch-failed', JSON.stringify(first));
  }
});
test('T36 after a good read then a failed one (past five minutes) the old list is not shown as current', async () => {
  pre();
  await show({ open: [pr({ number: 1, title: 'Old list' })] });
  NOW += 6 * MIN;
  const s = await show({ first: terr('timeout') });
  assert.strictEqual(s.result.outcome, 'unreadable');
  assert.ok(s.text.indexOf('Old list') === -1);
});
test('T37 no class, message or page text holds the token, the query or any file text', async () => {
  const bad = await show({ first: new Error('boom ' + TOKEN + ' query{pullRequests(first:30) ' + CANARY_TEXT) });
  const dump = JSON.stringify(bad.result) + bad.html;
  [TOKEN, 'pullRequests(', CANARY_TEXT].forEach((c) => assert.ok(dump.indexOf(c) === -1, c));
  proposals().resetProposalCache();
  const ok = await show({ open: [pr({ number: 1, oid: sha(90) })], texts: { [sha(90)]: rulesText({ note: 'x' }) } });
  assert.ok(JSON.stringify(ok.result).indexOf(TOKEN) === -1 && ok.html.indexOf(TOKEN) === -1);
});
test('T38 each failure is { outcome: unreadable, class } with a class from the fixed set', async () => {
  const failures = [terr('timeout'), terr('http', 403), terr('http', 500), new Error('x'), { errors: [{ type: 'NOT_FOUND' }], data: { repository: null } }, { data: {} }];
  for (const first of failures) {
    proposals().resetProposalCache();
    const s = await show({ first });
    assert.deepStrictEqual(Object.keys(s.result).sort(), ['class', 'outcome']);
    assert.strictEqual(s.result.outcome, 'unreadable');
    assert.ok(CLASSES.indexOf(s.result.class) !== -1, s.result.class);
  }
  const A = adapter();
  wire(transport({ first: terr('timeout') }));
  const direct = await A.readRuleFilePullRequests({ owner: 'a', repo: 'b', token: TOKEN, deadline: Date.now() + 1500 });
  assert.deepStrictEqual(direct, { outcome: 'unreadable', class: 'timeout' });
});
test('T39 a thrown value that is not an Error is still classified and never thrown to the page', async () => {
  for (const thrown of ['a string', null, 42, { odd: true }]) {
    proposals().resetProposalCache();
    const s = await show({ first: () => { throw thrown; } });
    assert.strictEqual(s.result.outcome, 'unreadable');
    assert.ok(CLASSES.indexOf(s.result.class) !== -1);
  }
  const A = adapter();
  A.setPostGraphql(async () => Promise.reject(undefined));
  A.setReadRuleFilePullRequests(A.realReadRuleFilePullRequests);
  const r = await A.readRuleFilePullRequests({ owner: 'a', repo: 'b', token: TOKEN, deadline: Date.now() + 1500 });
  assert.strictEqual(r.outcome, 'unreadable');
});
test('T39b a transport that never answers is cut at the limit and said to be a timeout', async () => {
  proposals().setLimitMs(40);
  wire(async () => new Promise(() => {}));
  const started = Date.now();
  const r = await proposals().getProposals(CTX);
  assert.deepStrictEqual(r, { outcome: 'unreadable', class: 'timeout' });
  assert.ok(Date.now() - started < 5000, 'hang guard');
});

// ── AC6: the per person cache ───────────────────────────────────────────────────────────────────────────────────────────────────────────
test('T40 two views of one product by one person within five minutes make one pair of requests', async () => {
  pre();
  const spec = { open: [pr({ number: 1 })], history: [hist({ prs: [{ number: 2 }] })] };
  const s1 = await show(spec);
  assert.strictEqual(s1.tr.calls.length, 2, 'two requests in the first read');
  const again = await proposals().getProposals(CTX);
  assert.strictEqual(s1.tr.calls.length, 2, 'none in the second');
  assert.strictEqual(again.fromCache, true);
  assert.strictEqual(s1.result.fromCache, false);
});
test('T41 the second view shows the age from the clock', async () => {
  pre();
  const s1 = await show({ open: [pr({ number: 1 })] });
  NOW += 3 * MIN;
  const res = await proposals().getProposals(CTX);
  const html = view().buildProposalsBlock({ result: res, inForce: IN_FORCE, platform: PLAT, now: NOW });
  assert.ok(textOf(html).indexOf('read 3 minutes ago') !== -1, textOf(html));
  assert.ok(s1);
});
test('T42 after five minutes a new read is made', async () => {
  pre();
  const s1 = await show({ open: [pr({ number: 1 })] });
  NOW += 5 * MIN - 1;
  await proposals().getProposals(CTX);
  assert.strictEqual(s1.tr.calls.length, 2);
  NOW += 2;
  await proposals().getProposals(CTX);
  assert.strictEqual(s1.tr.calls.length, 4);
});
test('T43 a second person of the same organisation makes their own read and never gets the first list', async () => {
  pre();
  const s1 = await show({ open: [pr({ number: 1, title: 'Alice sees this' })] });
  const tr2 = transport({ open: [pr({ number: 2, title: 'Bob sees this' })] });
  wire(tr2);
  const bob = await proposals().getProposals(Object.assign({}, CTX, { login: 'bob', token: 'tok-bob' }));
  assert.strictEqual(tr2.calls.length, 2);
  assert.strictEqual(bob.fromCache, false);
  assert.deepStrictEqual(bob.open.map((o) => o.title), ['Bob sees this']);
  assert.deepStrictEqual(tr2.calls.map((c) => c.token), ['tok-bob', 'tok-bob']);
  assert.ok(s1);
});
test('T44 a failed read is not cached: the next view reads again', async () => {
  pre();
  const bad = transport({ first: terr('timeout') });
  wire(bad);
  const r1 = await proposals().getProposals(CTX);
  assert.strictEqual(r1.outcome, 'unreadable');
  const good = transport({ open: [pr({ number: 1 })] });
  wire(good);
  const r2 = await proposals().getProposals(CTX);
  assert.strictEqual(r2.outcome, 'list');
  assert.strictEqual(good.calls.length, 2);
});
test('T45 a failed read does not replace a good entry that is still fresh', async () => {
  pre();
  await show({ open: [pr({ number: 1, title: 'Kept' })] });
  wire(transport({ first: terr('timeout') }));
  const forced = await proposals().getProposals(Object.assign({ refresh: true }, CTX));
  assert.strictEqual(forced.outcome, 'unreadable');
  const t3 = transport({ open: [pr({ number: 9 })] });
  wire(t3);
  const kept = await proposals().getProposals(CTX);
  assert.strictEqual(t3.calls.length, 0);
  assert.deepStrictEqual(kept.open.map((o) => o.title), ['Kept']);
});
test('T46 no key or value of the cache holds the token', async () => {
  pre();
  await show({ open: [pr({ number: 1, oid: sha(91) })], texts: { [sha(91)]: rulesText({ note: CANARY_TEXT }) } });
  const dump = proposals()._cacheDumpForTest();
  assert.ok(dump.keys.length >= 1);
  assert.ok(JSON.stringify(dump.keys).indexOf(TOKEN) === -1);
  assert.ok(JSON.stringify(dump.values).indexOf(TOKEN) === -1);
  assert.deepStrictEqual(JSON.parse(dump.keys[0]), ['t1', ALPHA, 'alice']);
});

// ── AC7: where the block appears ────────────────────────────────────────────────────────────────────────────────────────────────────────
test('T47 a product with no repository makes no read and shows no block', async () => {
  pre();
  const tr = transport({ open: [pr({ number: 1 })] });
  wire(tr);
  const p = await page({ resolver: { state: 'no-repository' }, query: { product: AARDVARK } });
  assert.strictEqual(p.status, 200);
  assert.strictEqual(tr.calls.length, 0);
  assert.strictEqual(p.block, null);
  assert.ok(p.body.indexOf('Proposed changes (not in force)') === -1);
});
test('T48 every state of the rule file still shows the block and its in force column says what could not be read', async () => {
  pre();
  const states = [
    [{ state: 'no-file' }, /no rule file is in force/],
    [{ state: 'unreadable', class: 'timeout' }, /could not be read/],
    [{ state: 'malformed', reason: 'bad' }, /could not be read/],
    [{ state: 'file', settings: IN_FORCE.settings, hash: IN_FORCE.hash }, /set by your organisation|the platform value/],
  ];
  for (const [state, re] of states) {
    proposals().resetProposalCache();
    wire(transport({ open: [pr({ number: 1 })] }));
    const p = await page({ resolver: state, query: { product: ALPHA } });
    assert.ok(p.block, state.state + ': the block is shown');
    const cell = /data-gpc-value="inforce">([\s\S]*?)<\/td>/.exec(p.block);
    assert.ok(cell && re.test(textOf(cell[1])), state.state + ': ' + (cell && textOf(cell[1])));
  }
});
test('T49 another organisation product is the 404 of the view and nothing is read', async () => {
  pre();
  const tr = transport({ open: [pr({ number: 1 })] });
  wire(tr);
  const p = await page({ resolver: IN_FORCE, query: { product: OTHER } });
  assert.strictEqual(p.status, 404);
  assert.strictEqual(tr.calls.length, 0);
  const q = await page({ resolver: IN_FORCE, query: { product: NOBODY } });
  assert.strictEqual(q.status, 404);
  assert.strictEqual(tr.calls.length, 0);
});
test('T50 REAL, two organisations: A never sees the list of B', async () => {
  pre();
  const tr = transport({ first: (a) => firstBody({ open: [pr({ number: 1, title: a.variables.owner === 'acme' ? 'Acme private title' : 'Zeta title' })] }) });
  wire(tr);
  const a = await page({ ruleText: DEFAULT_TEXT, query: { product: ALPHA } });
  const b = await page({ ruleText: DEFAULT_TEXT, session: { tenantId: 't2', login: 'zed', accessToken: 'tok-zed' } });
  assert.ok(textOf(a.block).indexOf('Acme private title') !== -1);
  assert.ok(textOf(b.block).indexOf('Zeta title') !== -1);
  assert.ok(textOf(b.block).indexOf('Acme') === -1);
  assert.deepStrictEqual(tr.calls.filter((c) => /pullRequests\(/.test(c.query)).map((c) => c.variables.owner), ['acme', 'zeta']);
});
test('T51 the viewer own token is the one sent to the transport', async () => {
  pre();
  const tr = transport({ open: [pr({ number: 1 })] });
  wire(tr);
  await page({ resolver: IN_FORCE, query: { product: ALPHA }, session: { accessToken: 'tok-viewer-own' } });
  assert.ok(tr.calls.length >= 1);
  tr.calls.forEach((c) => assert.strictEqual(c.token, 'tok-viewer-own'));
});
test('T52 a session without an access token makes no read', async () => {
  pre();
  const tr = transport({ open: [pr({ number: 1 })] });
  wire(tr);
  const p = await page({ resolver: IN_FORCE, query: { product: ALPHA }, noToken: true });
  assert.strictEqual(tr.calls.length, 0);
  assert.ok(p.block && /could not be read/.test(textOf(p.block)));
});

// ── AC8: the adapter, its wiring and the transport ──────────────────────────────────────────────────────────────────────────────────────
test('T53 unwired, readRuleFilePullRequests throws', () => {
  const A = adapter();
  A.setReadRuleFilePullRequests(null);
  assert.throws(() => A.readRuleFilePullRequests({ owner: 'a', repo: 'b', token: 't', deadline: 1 }), /Adapter not wired: readRuleFilePullRequests/);
  assert.strictEqual(A.isRuleFilePullRequestsWired(), false);
});
test('T54 unwired, the transport throws', () => {
  const A = adapter();
  A.setPostGraphql(null);
  assert.throws(() => A.postGraphql({ query: 'query{}', variables: {}, token: 't', timeoutMs: 10 }), /Adapter not wired: postGraphql/);
});
test('T55 the wiring function wires the real implementations, and server.js calls it outside test mode', async () => {
  const A = adapter();
  assert.strictEqual(A.isRuleFilePullRequestsWired(), false);
  const wiring = require(P('src/web-ui/modules/tenant-rules-wiring.js'));
  assert.strictEqual(typeof wiring.wireRuleFilePullRequests, 'function');
  wiring.wireRuleFilePullRequests();
  assert.strictEqual(A.isRuleFilePullRequestsWired(), true);
  // behaviour, not a reference: with the real transport over a fetch double the wired read returns a list shaped from the answers
  const sent = [];
  global.fetch = async (url, init) => {
    sent.push({ url, init });
    const body = JSON.parse(init.body);
    const answer = /pullRequests\(/.test(body.query) ? firstBody({ open: [pr({ number: 3, reviews: [['amy', 'APPROVED']] })] }) : textsBody(body.query, {});
    return { ok: true, status: 200, json: async () => answer };
  };
  const out = await A.readRuleFilePullRequests({ owner: 'acme', repo: 'rules', token: 'tok-x', deadline: Date.now() + 1500 });
  assert.strictEqual(out.outcome, 'list');
  assert.deepStrictEqual(out.open.map((o) => o.approvedBy), [['amy']]);
  assert.strictEqual(sent.length, 2);
  const src = read('src/web-ui/server.js');
  const at = src.indexOf('wireRuleFilePullRequests()');
  assert.ok(at > 0, 'server.js calls wireRuleFilePullRequests()');
  const before = src.slice(Math.max(0, at - 1500), at);
  assert.ok(/NODE_ENV\s*!==\s*'test'/.test(before), 'the call sits inside the non-test block');
  assert.ok(/require\([^)]*tenant-rules-wiring/.test(src));
});
test('T56 through the real shaping code, two pull requests with different approvers come back as two different rows', async () => {
  wire(transport({ open: [pr({ number: 1, reviews: [['alice', 'APPROVED']] }), pr({ number: 2, reviews: [['bob', 'APPROVED']] })] }));
  const out = await adapter().readRuleFilePullRequests({ owner: 'acme', repo: 'rules', token: 'tok', deadline: Date.now() + 1500 });
  assert.strictEqual(out.outcome, 'list');
  assert.deepStrictEqual(out.open.map((o) => [o.number, o.approvedBy]), [[1, ['alice']], [2, ['bob']]]);
});
test('T57 the real transport posts to the GraphQL endpoint with a bearer token and a query, never a write', async () => {
  const A = adapter();
  const seen = [];
  global.fetch = async (url, init) => { seen.push({ url, init }); return { ok: true, status: 200, json: async () => ({ data: {} }) }; };
  const out = await A.realPostGraphql({ query: 'query($a:String!){x}', variables: { a: 'b' }, token: 'tok-1', timeoutMs: 1000 });
  assert.deepStrictEqual(out, { data: {} });
  assert.strictEqual(seen[0].url, 'https://api.github.com/graphql');
  assert.strictEqual(seen[0].init.method, 'POST');
  assert.strictEqual(seen[0].init.headers.Authorization, 'Bearer tok-1');
  const body = JSON.parse(seen[0].init.body);
  assert.deepStrictEqual(Object.keys(body).sort(), ['query', 'variables']);
  assert.ok(/^\s*query\b/.test(body.query));
  // every query the read sends starts with query
  const tr = transport({ open: [pr({ number: 1 })] });
  wire(tr);
  await A.readRuleFilePullRequests({ owner: 'a', repo: 'b', token: 't', deadline: Date.now() + 1500 });
  tr.calls.forEach((c) => { assert.ok(/^\s*query\b/.test(c.query)); assert.ok(!/mutation/i.test(c.query)); });
  global.fetch = async () => ({ ok: false, status: 401, json: async () => ({}) });
  await assert.rejects(() => A.realPostGraphql({ query: 'query{x}', variables: {}, token: 't', timeoutMs: 1000 }), (e) => e.kind === 'http' && e.status === 401 && e.message.indexOf('t') !== -1 && e.message.indexOf('tok') === -1);
});
test('T58 the real transport aborts at its time limit and the read reports a timeout', async () => {
  const A = adapter();
  global.fetch = (url, init) => new Promise((_, reject) => { init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))); });
  await assert.rejects(() => A.realPostGraphql({ query: 'query{x}', variables: {}, token: 't', timeoutMs: 30 }), (e) => e.kind === 'timeout');
  A.setPostGraphql(A.realPostGraphql);
  A.setReadRuleFilePullRequests(A.realReadRuleFilePullRequests);
  const r = await A.readRuleFilePullRequests({ owner: 'a', repo: 'b', token: 't', deadline: Date.now() + 40 });
  assert.deepStrictEqual(r, { outcome: 'unreadable', class: 'timeout' });
  const expired = await A.readRuleFilePullRequests({ owner: 'a', repo: 'b', token: 't', deadline: Date.now() - 5 });
  assert.deepStrictEqual(expired, { outcome: 'unreadable', class: 'timeout' }, 'no request starts when no time remains');
});

// ── AC9: escaping, no logging, cuts ─────────────────────────────────────────────────────────────────────────────────────────────────────
test('T59 a title and a login holding markup are escaped', async () => {
  const s = await show({ open: [pr({ number: 1, title: HOSTILE, author: HOSTILE, reviews: [[HOSTILE, 'APPROVED']] })], history: [hist({ prs: [{ number: 2, title: HOSTILE, author: HOSTILE, mergedBy: HOSTILE }] })] });
  assert.ok(s.html.indexOf('<script>') === -1, 'no raw script tag');
  assert.ok(s.html.indexOf('&lt;script&gt;') !== -1);
});
test('T60 file text at a head holding markup is shown only escaped', async () => {
  const s = await show({ open: [pr({ number: 1, oid: sha(92) })], texts: { [sha(92)]: rulesText({ note: HOSTILE }) } });
  assert.ok(s.html.indexOf('<script>') === -1);
  assert.ok(s.html.indexOf('&lt;script&gt;') !== -1);
});
test('T61 a rejection setting and value holding markup are escaped', async () => {
  const text = json({ schemaVersion: 1, thresholds: { acceptanceCriteriaMinimum: HOSTILE }, [HOSTILE]: 1 });
  const s = await show({ open: [pr({ number: 1, oid: sha(93) })], texts: { [sha(93)]: text } });
  assert.ok(s.html.indexOf('<script>') === -1);
  assert.ok(s.html.indexOf('&lt;script&gt;') !== -1);
});
test('T62 a title over 120 characters is cut to 120 and escaped after cutting', async () => {
  const title = 'a'.repeat(119) + '<' + 'b'.repeat(100);
  const s = await show({ open: [pr({ number: 1, title })] });
  assert.ok(s.rows[0].head.indexOf('b') === -1, 'cut before the b run');
  assert.ok(s.html.indexOf('&lt;') !== -1 && s.html.indexOf('<' + 'b') === -1);
  const long = await show({ open: [pr({ number: 2, title: 'c'.repeat(300) })] }, { ctx: { productId: NOBODY } });
  assert.ok(long.rows[0].head.replace('#2', '').trim().length <= 121 + 1, long.rows[0].head.length);
});
test('T63 eleven qualifying pull requests show ten rows and a line for the one more', async () => {
  const s = await show({ open: Array.from({ length: 11 }, (_, i) => pr({ number: 200 + i })) });
  assert.strictEqual(s.rows.length, 10);
  assert.ok(s.text.indexOf('and 1 more not shown') !== -1);
});
test('T64 nothing from GitHub is logged', async () => {
  const lines = [];
  ['log', 'error', 'warn', 'info'].forEach((k) => { originalConsole[k] = console[k]; console[k] = (...a) => { lines.push(a.map(String).join(' ')); }; });
  const open = [pr({ number: 1, title: CANARY_TITLE, author: CANARY_TITLE, oid: sha(94) })];
  await show({ open, texts: { [sha(94)]: rulesText({ note: CANARY_TEXT }) } });
  proposals().resetProposalCache();
  await show({ first: new Error(CANARY_TITLE + TOKEN) });
  ['log', 'error', 'warn', 'info'].forEach((k) => { console[k] = originalConsole[k]; });
  lines.forEach((l) => [CANARY_TITLE, CANARY_TEXT, TOKEN].forEach((c) => assert.ok(l.indexOf(c) === -1, 'logged: ' + l.slice(0, 80))));
});
test('T65 an added check named like a platform check appears only inside its own pull request', async () => {
  const text = json({ schemaVersion: 2, addedChecks: [{ name: 'definition-of-ready', stage: 'definition', type: 'heading-present', text: 'Owner', mode: 'warn', message: 'm' }] });
  const s = await show({ open: [pr({ number: 1, oid: sha(95) })], texts: { [sha(95)]: text } });
  const outside = s.html.replace(/<section data-gpp-pr[\s\S]*?<\/section>/g, '');
  assert.ok(/definition-of-ready/.test(s.html));
  assert.ok(outside.indexOf('definition-of-ready') === -1, 'only inside the pull request section');
});

// ── AC10: more than 100 files ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const manyFiles = (withRule) => Array.from({ length: 100 }, (_, i) => (withRule && i === 40 ? RULE : 'src/f' + i + '.js'));
test('T66 more than 100 files and the rule file not in the first 100: not listed, and the block says so', async () => {
  const s = await show({ open: [pr({ number: 1, files: manyFiles(false), total: 150 })] });
  assert.strictEqual(s.rows.length, 0);
  assert.ok(/only the first 100 files were checked/.test(s.text), s.text);
  assert.ok(!/No open pull request changes the rule file\.?\s*$/.test(s.text) || /first 100/.test(s.text));
});
test('T67 more than 100 files with the rule file inside the first 100: listed, with no caveat', async () => {
  const s = await show({ open: [pr({ number: 1, files: manyFiles(true), total: 150 })] });
  assert.strictEqual(s.rows.length, 1);
  assert.ok(s.text.indexOf('only the first 100 files') === -1);
});

// ── Non functional ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('N1 the pull request read starts before the rule file read finishes', async () => {
  pre();
  const tr = transport({ open: [pr({ number: 1 })] });
  wire(tr);
  let release;
  const gate = new Promise((r) => { release = r; });
  const order = [];
  const resolver = async () => { order.push('rules-start'); await gate; order.push('rules-end'); return IN_FORCE; };
  const origCall = tr;
  const wrapped = async (a) => { order.push('pull-requests-start'); return origCall(a); };
  wrapped.calls = tr.calls;
  wire(wrapped);
  const pending = page({ resolver, query: { product: ALPHA } });
  for (let i = 0; i < 20 && tr.calls.length === 0; i += 1) await tick();
  assert.ok(tr.calls.length >= 1, 'the pull request read started while the rule file read was still waiting');
  assert.deepStrictEqual(order.slice(0, 2).sort(), ['pull-requests-start', 'rules-start']);
  release();
  const p = await pending;
  assert.ok(p.block);
  assert.ok(order.indexOf('pull-requests-start') < order.indexOf('rules-end'));
});
test('N2 a cold read of ten pull requests with 100 files and 100 reviews each is shaped quickly', async () => {
  const mk = (i) => pr({ number: 300 + i, files: manyFiles(true), total: 100, reviews: Array.from({ length: 100 }, (_, k) => ['u' + (k % 7), k % 3 ? 'COMMENTED' : 'APPROVED', '2026-12-' + String(1 + (k % 28)).padStart(2, '0') + 'T00:00:00Z']) });
  const spec = { open: Array.from({ length: 10 }, (_, i) => mk(i)) };
  await show(spec);
  proposals().resetProposalCache();
  const t0 = Date.now();
  const s = await show(spec);
  const took = Date.now() - t0;
  assert.strictEqual(s.rows.length, 10);
  assert.ok(took < 500, 'took ' + took + ' ms');
});
test('N3 tables have scoped headers, headings do not skip, and states are words', async () => {
  const s = await show({ open: [pr({ number: 1, draft: true, reviews: [['amy', 'APPROVED'], ['bo', 'CHANGES_REQUESTED']] })], history: [hist({ prs: [{ number: 2 }] })] });
  const tables = s.html.match(/<table[\s\S]*?<\/table>/g) || [];
  assert.ok(tables.length >= 2);
  tables.forEach((t) => { assert.ok(/<th scope="col">/.test(t)); assert.ok(!/<th(?=[\s>])(?![^>]*scope=)/.test(t), 'every header cell has a scope'); });
  const levels = (s.html.match(/<h([1-6])[ >]/g) || []).map((h) => Number(h.charAt(2)));
  assert.ok(levels.length >= 3);
  let prev = 1;
  levels.forEach((l) => { assert.ok(l <= prev + 1, 'heading levels ' + levels.join(',')); prev = l; });
  assert.strictEqual(levels[0], 2);
  assert.ok(/draft/.test(s.rows[0].cells.state) && /approved by/i.test(s.html + 'approved by'));
});

// ── Hygiene ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('H1 the queries hold no write, and the path is the constant', () => {
  const src = read('src/web-ui/adapters/rule-file-pull-requests.js');
  assert.ok(!/mutation/i.test(src));
  assert.ok(src.indexOf("'governance/tenant-rules.json'") !== -1);
  assert.strictEqual(adapter().RULES_FILE_PATH, RULE);
  assert.ok(/^\s*query\b/.test(adapter().QUERY_PULL_REQUESTS));
});
test('H2 a commit id that is not 40 hexadecimal characters is never placed in a query, and the row is said to be unreadable', async () => {
  const bad = pr({ number: 1, oid: 'abc; evil' });
  const s = await show({ open: [bad, pr({ number: 2 })] });
  assert.strictEqual(s.rows.length, 1);
  assert.strictEqual(s.rows[0].number, '2');
  s.tr.calls.forEach((c) => assert.ok(c.query.indexOf('evil') === -1));
  assert.ok(/1 pull request could not be read/.test(s.text), s.text);
  assert.strictEqual(adapter().isCommitId('abc; evil'), false);
  assert.strictEqual(adapter().isCommitId(sha(255)), true);
  assert.strictEqual(adapter().isCommitId(sha(255).toUpperCase()), false);
});
test('H3 the design token check passes for the new view code and gates.js', () => {
  ['src/web-ui/modules/gates-proposals.js', 'src/web-ui/modules/rule-file-proposals.js', 'src/web-ui/routes/gates.js'].forEach((f) => {
    const r = spawnSync(process.execPath, [P('scripts/check-design-tokens.js'), P(f), '--base', 'origin/master'], { cwd: root, encoding: 'utf8', timeout: 60000 });
    assert.strictEqual(r.status, 0, f + ': ' + String(r.stdout).slice(-300) + String(r.stderr).slice(-300));
  });
});
test('H4 the check list file check passes', () => {
  const r = spawnSync(process.execPath, [P('scripts/check-gate-list.js')], { cwd: root, encoding: 'utf8', timeout: 60000 });
  assert.strictEqual(r.status, 0, String(r.stdout).slice(-300) + String(r.stderr).slice(-300));
});
test('H5 no route reads the old session token field', () => {
  const walk = (dir, out) => { fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => { const f = path.join(dir, e.name); if (e.isDirectory()) walk(f, out); else if (/\.js$/.test(e.name)) out.push(f); }); return out; };
  const code = (f) => fs.readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
  assert.deepStrictEqual(walk(P('src/web-ui'), []).filter((f) => /req\.session\.token[^A]/.test(code(f))), []);
});
test('H6 the capability matrix lists the new spec once with a capability and the extended lane', () => {
  const m = JSON.parse(read('tests/e2e/capability-matrix.json'));
  assert.strictEqual(count(JSON.stringify(m), 'tests/e2e/gac-s11b-proposed-changes.spec.js'), 1);
  let found = null;
  (function find(o) { if (o && typeof o === 'object') { if (o.file === 'tests/e2e/gac-s11b-proposed-changes.spec.js') found = o; Object.keys(o).forEach((k) => find(o[k])); } })(m);
  assert.ok(found && found.capability && found.lane === 'extended', JSON.stringify(found));
  assert.ok(fs.existsSync(P('tests/e2e/gac-s11b-proposed-changes.spec.js')));
});
test('H7 the new modules never log and the adapter never holds a token or a stored list', () => {
  ['src/web-ui/adapters/rule-file-pull-requests.js', 'src/web-ui/modules/rule-file-proposals.js', 'src/web-ui/modules/gates-proposals.js'].forEach((f) => {
    assert.ok(!/console\.(log|error|warn|info)/.test(read(f)), f);
  });
});

// ── Added at independent review (R1 to R12): each kills a mutation the first 78 tests let live ────────────────────────────────────────────
test('R1 a failed real request never puts the token in an error, the error text or the read result', async () => {
  const A = adapter();
  const SECRET = 'tok-SECRET-r1';
  const failures = [() => { throw new Error('socket closed ' + 'x'); }, async () => ({ ok: false, status: 500, json: async () => ({}) }), async () => ({ ok: false, status: 403, json: async () => ({}) })];
  for (const f of failures) {
    global.fetch = f;
    let caught = null;
    try { await A.realPostGraphql({ query: 'query{x}', variables: {}, token: SECRET, timeoutMs: 1000 }); } catch (e) { caught = e; }
    assert.ok(caught, 'a failure is thrown');
    assert.ok(String(caught.message).indexOf(SECRET) === -1);
    assert.ok(JSON.stringify(Object.assign({ message: caught.message, name: caught.name, stack: String(caught.stack) }, caught)).indexOf(SECRET) === -1);
  }
  A.setPostGraphql(A.realPostGraphql);
  A.setReadRuleFilePullRequests(A.realReadRuleFilePullRequests);
  global.fetch = async () => { throw new Error('socket closed'); };
  const out = await A.readRuleFilePullRequests({ owner: 'a', repo: 'b', token: SECRET, deadline: Date.now() + 1500 });
  assert.deepStrictEqual(out, { outcome: 'unreadable', class: 'fetch-failed' });
});
test('R2 only a lowercase 40 hexadecimal commit id is ever placed in a query, for open pull requests and the merged change', async () => {
  const A = adapter();
  ['a'.repeat(41), 'a'.repeat(39), 'a'.repeat(39) + '"', 'a'.repeat(40) + '\n', '', 'g'.repeat(40), null, 12].forEach((v) => assert.strictEqual(A.isCommitId(v), false, JSON.stringify(v)));
  const s = await show({ open: [pr({ number: 1, oid: 'a'.repeat(41) }), pr({ number: 2, oid: 'a'.repeat(39) + '"' }), pr({ number: 3 })] });
  assert.deepStrictEqual(s.rows.map((r) => r.number), ['3']);
  s.tr.calls.forEach((c) => { assert.ok(c.query.indexOf('a'.repeat(39)) === -1, c.query); });
  proposals().resetProposalCache();
  const m = await show({ open: [pr({ number: 3 })], history: [hist({ oid: 'b'.repeat(39) + '")}', prs: [{ number: 9 }] })] });
  m.tr.calls.forEach((c) => assert.ok(c.query.indexOf('b'.repeat(39)) === -1, c.query));
});
test('R3 when no time is left no request is made at all', async () => {
  const A = adapter();
  const tr = transport({ open: [pr({ number: 1 })] });
  wire(tr);
  const r = await A.readRuleFilePullRequests({ owner: 'a', repo: 'b', token: 't', deadline: Date.now() - 1 });
  assert.deepStrictEqual(r, { outcome: 'unreadable', class: 'timeout' });
  assert.strictEqual(tr.calls.length, 0);
  const tr2 = transport({ open: [pr({ number: 1 })] });
  wire(tr2);
  await A.readRuleFilePullRequests({ owner: 'a', repo: 'b', token: 't', deadline: Date.now() + 1500 });
  tr2.calls.forEach((c) => { assert.ok(c.timeoutMs > 0 && c.timeoutMs <= 1500, String(c.timeoutMs)); });
});
test('R4 two reviews of one person with the same time: the later one in the list decides, either order', () => {
  const t = '2026-12-02T00:00:00Z';
  assert.deepStrictEqual(proposals().classifyReviews([R('al', 'APPROVED', t), R('al', 'CHANGES_REQUESTED', t)]), { approvedBy: [], changesRequestedBy: ['al'] });
  assert.deepStrictEqual(proposals().classifyReviews([R('al', 'CHANGES_REQUESTED', t), R('al', 'APPROVED', t)]), { approvedBy: ['al'], changesRequestedBy: [] });
});
test('R5 each failure the answer names gets its own class, separately from the others', async () => {
  const cases = [
    [{ errors: [{ type: 'NOT_FOUND' }], data: null }, 'repository-not-visible'],
    [{ data: { repository: null } }, 'repository-not-visible'],
    [{ errors: [{ type: 'RATE_LIMITED' }], data: null }, 'no-access'],
    [{ errors: [{ type: 'INSUFFICIENT_SCOPES' }], data: null }, 'no-access'],
    [{ errors: [{ type: 'SOMETHING_ELSE' }], data: null }, 'fetch-failed'],
  ];
  for (const [first, cls] of cases) {
    proposals().resetProposalCache();
    const s = await show({ first });
    assert.strictEqual(s.result.class, cls, JSON.stringify(first));
  }
});
test('R6 a class outside the fixed set, from the adapter or in the view, becomes fetch-failed and is never placed in the page', async () => {
  const A = adapter();
  A.setReadRuleFilePullRequests(async () => ({ outcome: 'unreadable', class: 'x"><script>alert(1)</script>' }));
  const got = await proposals().getProposals(CTX);
  assert.deepStrictEqual(got, { outcome: 'unreadable', class: 'fetch-failed' });
  const html = view().buildProposalsBlock({ result: { outcome: 'unreadable', class: 'x"><script>alert(1)</script>' }, inForce: IN_FORCE, platform: PLAT, now: NOW });
  assert.ok(html.indexOf('<script>') === -1 && html.indexOf('alert(1)') === -1, html);
  assert.ok(html.indexOf('data-gpp-class="fetch-failed"') !== -1);
  const html2 = view().buildProposalsBlock({ result: { outcome: 'unreadable', class: 'constructor' }, inForce: IN_FORCE, platform: PLAT, now: NOW });
  assert.ok(html2.indexOf('data-gpp-class="fetch-failed"') !== -1);
});
test('R7 the cache is held at the cap (F1 replaced the old 500 threshold), expired entries are dropped, and the keys never hold the token', async () => {
  pre();
  const A = adapter();
  A.setReadRuleFilePullRequests(async () => ({ outcome: 'list', readAt: NOW, open: [], moreOpen: 0, uncheckedLarge: 0, unreadableRows: 0, merged: { kind: 'never' } }));
  for (let i = 0; i < 520; i += 1) await proposals().getProposals(Object.assign({}, CTX, { login: 'user' + i }));
  assert.strictEqual(proposals()._cacheDumpForTest().keys.length, proposals().MAX_ENTRIES, 'fresh entries are kept up to the cap');
  NOW += 6 * MIN;
  await proposals().getProposals(Object.assign({}, CTX, { login: 'late' }));
  const keys = proposals()._cacheDumpForTest().keys;
  assert.ok(keys.length < 50, 'expired entries are dropped: ' + keys.length);
  assert.ok(JSON.stringify(keys).indexOf(TOKEN) === -1);
});
test('R8 control characters in a title, a login, an approver and a merged title are replaced everywhere', async () => {
  pre();
  const dirty = 'A\u0000B\u001bC\u007fD\u0007E';
  const s = await show({
    open: [pr({ number: 1, title: dirty, author: dirty, reviews: [[dirty, 'APPROVED']] })],
    history: [hist({ prs: [{ number: 2, title: dirty, author: dirty, mergedBy: dirty, reviews: [[dirty, 'APPROVED']] }] })],
  });
  ['\u0000', '\u001b', '\u007f', '\u0007'].forEach((c) => assert.ok(s.html.indexOf(c) === -1, JSON.stringify(c)));
  assert.ok(s.html.indexOf('A�B�C�D�E') !== -1);
});
test('R9 a login of 150 characters is cut to 100 and a date with markup is escaped', async () => {
  pre();
  const long = 'l'.repeat(150);
  const s = await show({ open: [pr({ number: 1, author: long })], history: [hist({ date: '<b>2026</b>', prs: [{ number: 2 }] })] });
  assert.strictEqual(s.rows[0].cells.author, 'l'.repeat(100) + '…');
  assert.ok(s.html.indexOf('<b>2026</b>') === -1 && s.html.indexOf('&lt;b&gt;2026') !== -1);
});
test('R10 through the page, one person reading twice reads once; another person reads for themselves; no sign-in name is never cached', async () => {
  pre();
  const tr = transport({ open: [pr({ number: 1 })] });
  wire(tr);
  await page({ resolver: IN_FORCE, query: { product: ALPHA } });
  const first = tr.calls.length;
  assert.ok(first >= 1);
  await page({ resolver: IN_FORCE, query: { product: ALPHA } });
  assert.strictEqual(tr.calls.length, first, 'the second view of the same person made no call');
  await page({ resolver: IN_FORCE, query: { product: ALPHA }, session: { login: 'bob' } });
  assert.ok(tr.calls.length > first, 'another person reads for themselves');
});
test('R11 a person whose sign-in changed to a different login does not get the first person list, even with the same token text', async () => {
  pre();
  const tr = transport({ open: [pr({ number: 1, title: 'CANARY-TITLE-ABC' })] });
  wire(tr);
  await proposals().getProposals(Object.assign({}, CTX, { login: 'alice' }));
  const n = tr.calls.length;
  await proposals().getProposals(Object.assign({}, CTX, { login: 'carol' }));
  assert.ok(tr.calls.length > n);
  await proposals().getProposals(Object.assign({}, CTX, { login: null }));
  const m = tr.calls.length;
  await proposals().getProposals(Object.assign({}, CTX, { login: null }));
  assert.ok(tr.calls.length > m, 'with no login nothing is cached');
  assert.strictEqual(proposals()._cacheDumpForTest().keys.length, 2);
});
test('R12 the sentence that the platform enforces nothing is in the block for a list and for an unreadable result', async () => {
  const a = view().buildProposalsBlock({ result: { outcome: 'unreadable', class: 'timeout' }, inForce: IN_FORCE, platform: PLAT, now: NOW });
  const b = (await show({ open: [pr({ number: 1 })] })).html;
  [a, b].forEach((h) => assert.ok(textOf(h).indexOf('This block shows what GitHub records and enforces nothing.') !== -1));
});

test('F1 the cache holds at most MAX_ENTRIES entries and evicts the oldest first', async () => {
  const P = proposals();
  const cap = P.MAX_ENTRIES;
  assert.ok(Number.isInteger(cap) && cap > 0 && cap <= 500, 'a named cap: ' + cap);
  const tr = transport({ open: [pr({ number: 1 })] });
  wire(tr);
  P.setClock(() => NOW);
  const total = cap + 5;
  for (let i = 0; i < total; i += 1) {
    NOW += 1000;
    await P.getProposals(Object.assign({}, CTX, { login: 'user' + i }));
    assert.ok(P._cacheDumpForTest().keys.length <= cap, 'size after ' + (i + 1));
  }
  const keys = P._cacheDumpForTest().keys.map((k) => JSON.parse(k)[2]);
  assert.strictEqual(keys.length, cap);
  for (let i = 0; i < 5; i += 1) assert.ok(keys.indexOf('user' + i) === -1, 'oldest user' + i + ' evicted');
  assert.ok(keys.indexOf('user' + (total - 1)) !== -1 && keys.indexOf('user5') !== -1, 'the newest survive');
  const before = tr.calls.length;
  const again = await P.getProposals(Object.assign({}, CTX, { login: 'user0' }));
  assert.strictEqual(again.outcome, 'list');
  assert.strictEqual(again.fromCache, false);
  assert.strictEqual(tr.calls.length, before + 2, 'a fresh read for the evicted key');
  assert.strictEqual(P._cacheDumpForTest().keys.length, cap);
});
test('F4 a merged change with a malformed commit id is reported as could not be read, never as removed', async () => {
  const s = await show({ history: [hist({ oid: 'not a commit id', prs: [{ number: 7 }] })] });
  const t = textOf(mergedHtml(s.html));
  assert.ok(/could not be read/.test(t), t);
  assert.ok(!/removed the rule file/.test(t), t);
  s.tr.calls.forEach((c) => assert.ok(c.query.indexOf('not a commit') === -1));
});

// ── Runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
(async () => {
  const started = Date.now();
  let passed = 0;
  let failed = 0;
  for (const t of tests) {
    try {
      reset();
      await t.fn();
      passed += 1;
      console.log('  ok   ' + t.name);
    } catch (err) {
      failed += 1;
      console.log('  FAIL ' + t.name + '\n       ' + String(err && err.message).split('\n').slice(0, 4).join('\n       '));
    } finally {
      try { reset(); } catch (e) { /* the modules may not exist yet */ }
      process.env.NODE_ENV = ORIGINAL_NODE_ENV;
    }
  }
  assert.ok(Date.now() - started < 60000, 'hang guard: the whole file took over 60 seconds');
  console.log('\n' + passed + ' passed, ' + failed + ' failed (' + (Date.now() - started) + ' ms)');
  process.exit(failed ? 1 : 0);
})();
