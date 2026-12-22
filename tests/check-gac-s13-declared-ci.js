'use strict';
// check-gac-s13-declared-ci.js
// gac-s13: the continuous integration checks an organisation declares in its rule file (ciChecks), shown on the gates view as `declared`: a block in the
// settings block and a `Declared guard: <name>` line under the stage named by `guards`. Display only: nothing declared is run, fetched or compared.
// Unit tests call buildSettingsView and renderGatesBody with resolved objects; tests marked REAL use the real reader (interpretTenantRules) and the real
// resolver with only the repository reader doubled. Plain Node. Run: node tests/check-gac-s13-declared-ci.js

process.env.NODE_ENV = process.env.NODE_ENV || 'test';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { journeyFixture } = require('./helpers/journey-fixture');

const root = path.resolve(__dirname, '..');
const P = (rel) => path.join(root, rel);
const norm = (s) => String(s).replace(/\r\n/g, '\n').replace(/^﻿/, '');
const read = (rel) => norm(fs.readFileSync(P(rel), 'utf8'));
const posthog = require(P('src/web-ui/modules/posthog-server.js'));
posthog.capture = () => {};
const { interpretTenantRules } = require(P('src/enforcement/tenant-rules.js'));
const { loadPlatformFloors } = require(P('src/enforcement/platform-floors.js'));
const { buildSettingsView, SETTINGS_CSS } = require(P('src/web-ui/modules/gates-settings.js'));
const viewMemo = require(P('src/web-ui/modules/tenant-rules-view-memo.js'));
const readerMod = require(P('src/web-ui/adapters/tenant-rules-reader.js'));
const cache = require(P('src/web-ui/modules/tenant-rules-cache.js'));
const tenantRules = require(P('src/web-ui/modules/tenant-rules.js'));
const gatesRoute = () => require(P('src/web-ui/routes/gates.js'));
const MODULE_PATH = 'src/web-ui/modules/gates-declared-ci.js';
const declaredMod = () => require(P(MODULE_PATH));

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

const REAL = loadPlatformFloors();
const ALPHA = '11111111-1111-4111-8111-111111111111';
const BETA = '22222222-2222-4222-8222-222222222222';
const HEADING = 'Declared by your organisation';
const STATEMENT = "These are declared in your organisation's rule file. The platform did not run or check them.";
const NONE = 'No continuous integration checks are declared.';
const REST = 'The rest of the file applies.';
const HOSTILE = '</td><script>alert(1)</script><img src=x onerror=1>"q" & <b>';
const count = (hay, needle) => String(hay).split(needle).length - 1;
const decode = (s) => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const blockOf = (html) => { const m = /<div class="gv-declared-ci"[^>]*data-gv="declared-ci"[^>]*>[\s\S]*?<!--\/declared-ci-->/.exec(String(html)); return m ? m[0] : ''; };
const rowsOf = (block) => String(block).split('<tr data-gcr-row>').slice(1).map((r) => r.split('</tr>')[0]);
const noText = (h) => String(h).replace(/<details[\s\S]*?<\/details>/g, '');

const TWO = [
  { name: 'unit-tests', workflowFile: '.github/workflows/ci.yml', job: 'test', guards: 'definition-of-ready', description: 'Unit test suite' },
  { name: 'lint', workflowFile: '.github/workflows/lint.yaml', job: 'lint' },
];
const V2 = (over) => JSON.stringify(Object.assign({ schemaVersion: 2, ciChecks: TWO }, over || {}));

function resolvedFor(text, over) {
  const o = interpretTenantRules(text, REAL.floors, REAL.platformModes);
  return Object.assign({
    state: o.state, class: null, reason: null, hash: o.hash, schemaVersion: o.schemaVersion, settings: o.state === 'file' ? o.settings : null,
    floors: REAL.floors, rejections: o.rejections, notRecognised: o.notRecognised, notices: o.notices, note: o.note, readAt: 1, appliedToVerdict: false,
    text: norm(text), addedChecks: o.addedChecks || [], ciChecks: o.ciChecks || [],
  }, over || {});
}
const plain = (state, over) => Object.assign({
  state, class: null, reason: null, hash: 'none', schemaVersion: null, settings: null, floors: REAL.floors, rejections: [], notRecognised: [], notices: [],
  note: null, readAt: 1, appliedToVerdict: false, text: null, addedChecks: [], ciChecks: [],
}, over || {});
const SETTINGS = resolvedFor(V2()).settings;
const fileWith = (over) => plain('file', Object.assign({ settings: SETTINGS }, over || {}));
const view = (resolved) => buildSettingsView({ resolved, platform: REAL, hashRow: undefined });
const blockFor = (resolved) => blockOf(view(resolved));

const picture = () => require(P('src/web-ui/modules/gates-picture.js')).buildPicture(JSON.parse(read('governance/check-list.json')));
const bodyFor = (resolved) => gatesRoute().renderGatesBody(picture(), { notices: '', settings: view(resolved), rules: resolved });
const stageItem = (body, key) => {
  const i = body.indexOf('<li id="gates-stage-' + key + '"');
  if (i < 0) return '';
  const next = body.indexOf('<li id="gates-stage-', i + 10);
  const end = body.indexOf('</ol>', i);
  return body.slice(i, next > -1 && next < end ? next : end);
};
const stageKeys = () => picture().stages.map((s) => s.key);
const guardLines = (html) => (String(html).match(/<[a-z]+ class="gv-declared-guard"[^>]*>[\s\S]*?<\/[a-z]+>/g) || []);

function makePool(tenantProducts) {
  return {
    query: async (sql, params) => {
      if (/product_id, name, repo_owner, repo_name/i.test(sql)) return { rows: (tenantProducts[params[0]] || []).slice() };
      if (/repo_provider, repo_owner, repo_name FROM products WHERE/i.test(sql)) {
        const p = (tenantProducts[params[1]] || []).find((r) => r.product_id === params[0]);
        return { rows: p ? [{ repo_provider: 'github', repo_owner: p.repo_owner, repo_name: p.repo_name }] : [] };
      }
      return { rows: [] };
    },
  };
}
const ORGS = {
  't-a': [{ product_id: ALPHA, name: 'Alpha', repo_owner: 'org-a', repo_name: 'rules' }],
  't-b': [{ product_id: BETA, name: 'Beta', repo_owner: 'org-b', repo_name: 'rules' }],
};
async function withReader(textFor, fn) {
  const saved = process.env.NODE_ENV;
  process.env.NODE_ENV = 'test';
  try {
    readerMod.setReadTenantRulesFile(null); readerMod.setCheckRepositoryReadable(null); cache.resetRulesCache();
    readerMod.setReadTenantRulesFile(async (a) => (typeof textFor === 'function' ? textFor(a) : textFor));
    readerMod.setCheckRepositoryReadable(async () => ({ outcome: 'readable' }));
    return await fn();
  } finally {
    readerMod.setReadTenantRulesFile(null); readerMod.setCheckRepositoryReadable(null); cache.resetRulesCache();
    process.env.NODE_ENV = saved;
  }
}
const asText = (text) => ({ outcome: 'text', text });
const resolveReal = (tenant, productId, login) => tenantRules.resolveTenantRules({ sessionTenantId: tenant, productId, pool: makePool(ORGS), token: 'tok-' + login, login });
async function getPage(resolver) {
  viewMemo.reset();
  const deps = { mayConfirm: async () => true, latestRuleFileHash: async () => null, resolveTenantRules: async () => resolver };
  const session = { userId: 'u1', login: 'alice', tenantId: 't-a', accessToken: 'tok-CANARY', role: 'user', csrfToken: 'c' };
  const req = journeyFixture({ session, query: {}, url: '/gates' });
  const res = { status: 0, body: '', writeHead(s) { this.status = s; }, end(b) { this.body = b || ''; } };
  await gatesRoute().handleGetGates(req, res, makePool(ORGS), deps);
  return res.body;
}

// ── AC1 ──────────────────────────────────────────────────────────────────────
test('T1 two declared checks produce one block headed Declared by your organisation, with two rows', () => {
  const block = blockFor(resolvedFor(V2()));
  assert.ok(block, 'a block');
  assert.strictEqual(count(decode(block), HEADING), 1);
  assert.strictEqual(rowsOf(block).length, 2);
});
test('T2 each row holds the name, workflow file, job and the word declared', () => {
  const rows = rowsOf(blockFor(resolvedFor(V2()))).map(decode);
  assert.ok(rows[0].includes('unit-tests') && rows[0].includes('.github/workflows/ci.yml') && rows[0].includes('>test<'));
  assert.ok(rows[1].includes('lint') && rows[1].includes('.github/workflows/lint.yaml') && rows[1].includes('>lint<'));
  rows.forEach((r) => assert.ok(/>declared</.test(r), 'the word declared as text in the row'));
});
test('T3 the description appears when given, and a row without one shows a words value, never an empty cell', () => {
  const rows = rowsOf(blockFor(resolvedFor(V2()))).map(decode);
  assert.ok(rows[0].includes('Unit test suite'));
  assert.ok(rows[1].includes('no description'));
  assert.ok(!rows[0].includes('no description'));
  assert.ok(!/<span class="gcr-v"><\/span>/.test(rows[1]), 'no empty value');
});
test('T4 the statement appears once, as written', () => {
  const { escHtml } = require(P('src/web-ui/utils/html-shell.js'));
  const block = blockFor(resolvedFor(V2()));
  assert.strictEqual(count(block, escHtml(STATEMENT)), 1);
  assert.strictEqual(count(decode(block), STATEMENT), 1);
});
test('T5 the order is the file order', () => {
  const d = decode(blockFor(resolvedFor(V2())));
  assert.ok(d.indexOf('unit-tests') > -1 && d.indexOf('unit-tests') < d.indexOf('lint'));
});
test('T6 REAL: a version 2 file through the real reader and resolver gives the rows', async () => {
  await withReader(asText(V2()), async () => {
    const resolved = await resolveReal('t-a', ALPHA, 'alice');
    assert.strictEqual(resolved.state, 'file');
    const d = decode(blockFor(resolved));
    assert.ok(d.includes('unit-tests') && d.includes('.github/workflows/lint.yaml') && d.includes(STATEMENT));
    assert.ok(count(guardLines(bodyFor(resolved)).join(''), 'Declared guard: unit-tests') === 1);
  });
});

// ── AC2 ──────────────────────────────────────────────────────────────────────
const noneSentence = (r) => { const b = decode(blockFor(r)); assert.strictEqual(count(b, NONE), 1); assert.strictEqual(rowsOf(b).length, 0); assert.ok(!b.includes('<table')); };
test('T7 a version 2 file with no ciChecks says none are declared', () => noneSentence(resolvedFor(JSON.stringify({ schemaVersion: 2 }))));
test('T8 an empty list says none are declared', () => noneSentence(resolvedFor(V2({ ciChecks: [] }))));
test('T9 a version 1 file that holds the key says none are declared (the resolver gives an empty list)', () => {
  const r = resolvedFor(JSON.stringify({ schemaVersion: 1, ciChecks: TWO }));
  assert.deepStrictEqual(r.ciChecks, []);
  noneSentence(r);
});
test('T10 state no-file says none are declared and shows no row', () => noneSentence(plain('no-file')));

// ── AC3 ──────────────────────────────────────────────────────────────────────
test('T11 a check with guards shows Declared guard under that stage item and nowhere else in the stage list', () => {
  const body = bodyFor(resolvedFor(V2()));
  const item = stageItem(body, 'definition-of-ready');
  assert.ok(item, 'the stage item');
  assert.strictEqual(count(decode(item), 'Declared guard: unit-tests'), 1);
  stageKeys().filter((k) => k !== 'definition-of-ready').forEach((k) => assert.ok(!stageItem(body, k).includes('Declared guard'), k));
  assert.strictEqual(count(decode(body), 'Declared guard:'), 1);
});
test('T12 two checks on one stage both show, in file order', () => {
  const list = [TWO[0], { name: 'second', workflowFile: '.github/workflows/b.yml', job: 'b', guards: 'definition-of-ready' }];
  const item = decode(stageItem(bodyFor(resolvedFor(V2({ ciChecks: list }))), 'definition-of-ready'));
  assert.ok(item.indexOf('Declared guard: unit-tests') > -1 && item.indexOf('Declared guard: unit-tests') < item.indexOf('Declared guard: second'));
});
test('T13 a check with no guards is in the block only and in no stage item', () => {
  const body = bodyFor(resolvedFor(V2({ ciChecks: [TWO[1]] })));
  assert.ok(decode(blockOf(body)).includes('lint'));
  assert.strictEqual(count(body, 'Declared guard'), 0);
  stageKeys().forEach((k) => assert.ok(!decode(stageItem(body, k)).includes('lint')));
});
test('T14 the stage list text for every stage is unchanged apart from the added line', () => {
  const withG = bodyFor(resolvedFor(V2()));
  const without = bodyFor(resolvedFor(V2({ ciChecks: [] })));
  stageKeys().forEach((k) => {
    const a = stageItem(withG, k).replace(/<[a-z]+ class="gv-declared-guard"[^>]*>[\s\S]*?<\/[a-z]+>/g, '');
    assert.strictEqual(a, stageItem(without, k), k);
  });
});
test('T15 no new drawing element exists: the diagram markup is the same with and without declared checks', () => {
  const svgs = (h) => (h.match(/<svg[\s\S]*?<\/svg>/g) || []).join('\n');
  const withG = bodyFor(resolvedFor(V2()));
  const without = bodyFor(resolvedFor(V2({ ciChecks: [] })));
  assert.ok(svgs(withG).length > 100);
  assert.strictEqual(svgs(withG), svgs(without));
  assert.ok(!/gates-svg|gates-picture/.test(read(MODULE_PATH)));
});

// ── AC4 ──────────────────────────────────────────────────────────────────────
const BAD = { name: 'outside', workflowFile: 'scripts/x.yml', job: 'j' };
const REJ = () => resolvedFor(V2({ ciChecks: [TWO[0], BAD] }));
test('T16 a rejected entry shows under Rejected entries with setting, value given and reason', () => {
  const r = REJ();
  const rej = r.rejections.find((x) => /^ciChecks/.test(x.setting));
  assert.ok(rej, 'the reader rejected it: ' + JSON.stringify(r.rejections));
  const block = blockFor(r);
  assert.ok(block.includes('Rejected entries'));
  const d = decode(block);
  assert.ok(d.includes(rej.setting) && d.includes('scripts/x.yml') && d.includes(String(rej.reason).slice(0, 30)));
});
test('T17 the sentence that the rest of the file applies appears once', () => assert.strictEqual(count(decode(blockFor(REJ())), REST), 1));
test('T18 with only rejected entries the block says none declared and lists the rejections', () => {
  const r = resolvedFor(V2({ ciChecks: [BAD] }));
  assert.strictEqual(r.ciChecks.length, 0);
  const d = decode(blockFor(r));
  assert.strictEqual(count(d, NONE), 1);
  assert.ok(d.includes('Rejected entries') && d.includes('scripts/x.yml'));
});
test('T19 more than 20 entries: the surplus shows as rejected', () => {
  const many = Array.from({ length: 22 }, (_, i) => ({ name: 'c' + i, workflowFile: '.github/workflows/w' + i + '.yml', job: 'j' + i }));
  const r = resolvedFor(V2({ ciChecks: many }));
  assert.strictEqual(r.ciChecks.length, 20);
  const rej = r.rejections.filter((x) => /^ciChecks/.test(x.setting));
  assert.ok(rej.length >= 1, 'the reader rejects the surplus');
  const block = blockFor(r);
  assert.strictEqual(rowsOf(block).length, 20);
  assert.ok(block.includes('Rejected entries'));
  assert.strictEqual(count(block, 'data-gcr-rejected'), rej.length);
});

// ── AC5 ──────────────────────────────────────────────────────────────────────
const nothing = (state, extra) => {
  const r = plain(state, Object.assign({ ciChecks: TWO }, extra || {}));
  const body = bodyFor(r);
  assert.ok(!body.includes('data-gv="declared-ci"') && !decode(body).includes(HEADING) && !body.includes('Declared guard'), state);
};
test('T20 state no-repository shows no block and no guard line', () => nothing('no-repository'));
test('T21 state unreadable shows none', () => nothing('unreadable'));
test('T22 state malformed shows none', () => nothing('malformed'));
test('T23 state not-read-test-mode shows none', () => nothing('not-read-test-mode'));
test('T24 no resolver answer shows none, and an unknown state shows none', () => {
  const body = gatesRoute().renderGatesBody(picture(), { notices: '', settings: view(null), rules: null });
  assert.ok(!body.includes('data-gv="declared-ci"') && !body.includes('Declared guard'));
  nothing('something-new');
});

// ── AC6 ──────────────────────────────────────────────────────────────────────
test('T25 every declared field with hostile text is escaped, none raw', () => {
  const evil = { name: HOSTILE, workflowFile: '.github/workflows/' + HOSTILE + '.yml', job: HOSTILE, guards: 'definition-of-ready', description: HOSTILE };
  const body = bodyFor(fileWith({ ciChecks: [evil], rejections: [{ setting: 'ciChecks[1]' + HOSTILE + '\u0003', given: HOSTILE, floor: null, reason: HOSTILE }] }));
  const block = blockOf(body);
  assert.ok(block.includes('&lt;script&gt;'));
  assert.ok(!/<script/i.test(block) && !/<img/i.test(block) && !/<b>/.test(block) && !/[\u0000-\u0008\u000b-\u001f]/.test(block));
  const item = stageItem(body, 'definition-of-ready');
  assert.ok(item.includes('Declared guard: ') && !/<script/i.test(item) && !/<img/i.test(item) && !item.includes('<b>'));
  assert.strictEqual(count(body.slice(body.indexOf('<div class="gv">')).replace(/<script>\(function[\s\S]*$/, ''), '<script>alert(1)'), 0);
});
test('T26 a name that looks like a platform gate shows only in the declared block and changes no gate item', () => {
  const name = 'hard-block-definition-of-ready-H4';
  const body = bodyFor(resolvedFor(V2({ ciChecks: [{ name, workflowFile: '.github/workflows/ci.yml', job: 'j' }] })));
  const without = bodyFor(resolvedFor(V2({ ciChecks: [{ name, workflowFile: '.github/workflows/ci.yml', job: 'j' }] }), { ciChecks: [] }));
  assert.ok(decode(blockOf(body)).includes(name));
  const strip = (h) => noText(h.replace(blockOf(h), ''));
  assert.ok(!decode(strip(body)).includes(name));
  assert.strictEqual(strip(body), strip(without));
});
test('T27 nothing is logged with the file text while the view is built', () => {
  const saved = { log: console.log, error: console.error, warn: console.warn };
  const seen = [];
  console.log = (...a) => seen.push(a.join(' ')); console.error = (...a) => seen.push(a.join(' ')); console.warn = (...a) => seen.push(a.join(' '));
  try { bodyFor(resolvedFor(V2({ ciChecks: [{ name: 'secret-name-canary', workflowFile: '.github/workflows/ci.yml', job: 'job-canary', description: 'desc-canary' }] }))); } finally { Object.assign(console, saved); }
  assert.ok(!seen.join('\n').includes('canary'), seen.join('\n'));
});

// ── AC7 ──────────────────────────────────────────────────────────────────────
test('T28 REAL: two organisations see only their own declared checks', async () => {
  const mk = (n, g) => JSON.stringify({ schemaVersion: 2, ciChecks: [{ name: n, workflowFile: '.github/workflows/' + n + '.yml', job: 'job-' + n, guards: g }] });
  const fileA = mk('alpha-only', 'definition'); const fileB = mk('beta-only', 'test-plan');
  await withReader((a) => asText(JSON.stringify(a).includes('org-a') ? fileA : fileB), async () => {
    const ra = await resolveReal('t-a', ALPHA, 'alice');
    const rb = await resolveReal('t-b', BETA, 'bob');
    const a = bodyFor(ra); const b = bodyFor(rb);
    assert.ok(blockOf(a).includes('alpha-only') && !a.includes('beta-only'));
    assert.ok(blockOf(b).includes('beta-only') && !b.includes('alpha-only'));
  });
});
test('T29 the guard lines are per organisation, and the module holds no state between calls', () => {
  const a = resolvedFor(V2()); const b = resolvedFor(V2({ ciChecks: [{ name: 'other', workflowFile: '.github/workflows/o.yml', job: 'o', guards: 'discovery' }] }));
  const first = bodyFor(a);
  const second = bodyFor(b);
  assert.ok(decode(stageItem(second, 'discovery')).includes('Declared guard: other') && !second.includes('unit-tests'));
  assert.strictEqual(bodyFor(a), first);
});

// ── AC8 ──────────────────────────────────────────────────────────────────────
const platformPart = (body) => noText(body.replace(blockOf(body), '')).replace(/<[a-z]+ class="gv-declared-guard"[^>]*>[\s\S]*?<\/[a-z]+>/g, '');
test('T30 the diagram, the check list and the stage list (minus guard lines) are the same with and without declared checks', () => {
  const withG = bodyFor(resolvedFor(V2()));
  const without = bodyFor(resolvedFor(V2(), { ciChecks: [] })); // the same file text and hash, only the declared list differs
  assert.ok(withG.includes('Declared guard') && !without.includes('Declared guard'));
  assert.strictEqual(platformPart(withG), platformPart(without));
  const afterStages = (h) => h.slice(h.indexOf('</ol>'));
  assert.strictEqual(afterStages(withG), afterStages(without).replace(blockOf(without), ''));
});
test('T31 the platform column of the settings table is unchanged', () => {
  const table = (h) => /<table>[\s\S]*?<\/table>/.exec(h)[0];
  assert.strictEqual(table(view(resolvedFor(V2()))), table(view(resolvedFor(V2({ ciChecks: [] })))));
});
test('T32 the four neighbouring gates view tests exist (the builder runs them alone, unchanged)', () => {
  ['check-gac-s2-gates-view.js', 'check-gac-s3-gate-panel.js', 'check-gac-s10c4a-gates-settings.js', 'check-gac-s10c4b-gates-states.js'].forEach((f) => assert.ok(fs.existsSync(P('tests/' + f)), f));
});

// ── AC10 ─────────────────────────────────────────────────────────────────────
test('T33 no status word and no check mark glyph appears in the block text or the guard lines', () => {
  const body = bodyFor(resolvedFor(V2()));
  const text = decode((blockOf(body) + guardLines(body).join(' ')).replace(/<[^>]*>/g, ' '));
  assert.ok(text.length > 100);
  assert.ok(!/\b(pass|passed|passes|fail|failed|fails|verified|verify|running|runs|ok|success|succeeded)\b/i.test(text), text);
  assert.ok(!/[✓✔✅✗✘❌]/.test(text));
});
test('T34 no class named for success or failure is used in the block', () => {
  const body = bodyFor(resolvedFor(V2({ ciChecks: TWO.concat([BAD]) })));
  const markup = blockOf(body) + guardLines(body).join('');
  const tokens = (markup.match(/class="[^"]*"/g) || []).join(' ').replace(/class=|"/g, ' ').split(/[\s-]+/);
  assert.ok(!tokens.some((t) => /^(pass|passed|fail|failed|success|error|ok|green|red|verified)$/i.test(t)), tokens.join(','));
});
test('T35 the word declared is present once for each entry (as the label in its row)', () => {
  const block = blockFor(resolvedFor(V2()));
  const rows = rowsOf(block);
  assert.strictEqual(rows.length, 2);
  rows.forEach((r) => assert.strictEqual(count(r.replace(/<[^>]*>/g, ' '), 'declared'), 1));
});

// ── The rejection list (contract amendment of 2026-12-22) ────────────────────
test('T36 a rejected declared check is listed once, in the new block; other rejections stay in the old list; ciChecksX stays in the old list', () => {
  const r = fileWith({ rejections: [
    { setting: 'ciChecks[1].workflowFile', given: 'scripts/x.yml', floor: null, reason: 'must be under workflows' },
    { setting: 'thresholds.acceptanceCriteriaMinimum', given: 1, floor: 3, reason: 'below the floor' },
    { setting: 'ciChecksX', given: 1, floor: null, reason: 'odd key' }] });
  const html = view(r); const block = blockOf(html);
  assert.ok(block, 'block');
  assert.strictEqual(count(html, 'ciChecks[1].workflowFile'), 1);
  assert.ok(block.includes('Rejected entries') && block.includes('ciChecks[1].workflowFile') && block.includes('scripts/x.yml') && block.includes('must be under workflows'));
  const outside = html.replace(block, '');
  assert.ok(outside.includes('<h3>Rejected</h3>'));
  assert.ok(!outside.includes('ciChecks[1]') && !outside.includes('must be under workflows'));
  assert.ok(outside.includes('thresholds.acceptanceCriteriaMinimum') && !block.includes('thresholds.acceptanceCriteriaMinimum'));
  assert.ok(outside.includes('ciChecksX') && !block.includes('ciChecksX') && !block.includes('odd key'));
  const m = declaredMod();
  assert.ok(m.isCiChecksRejection({ setting: 'ciChecks' }) && m.isCiChecksRejection({ setting: 'ciChecks[0].job' }));
  assert.ok(!m.isCiChecksRejection({ setting: 'ciChecksX' }) && !m.isCiChecksRejection({ setting: 'addedChecks[0]' }) && !m.isCiChecksRejection(null));
});

// ── The page through the real handler, hygiene ───────────────────────────────
test('R1 the real handler shows the block and the guard line for a file state, the rejected entry once', async () => {
  const r = REJ();
  const body = await getPage(r);
  assert.strictEqual(count(decode(body), HEADING), 1);
  assert.strictEqual(count(decode(body), 'Declared guard: unit-tests'), 1);
  const rej = r.rejections.find((x) => /^ciChecks/.test(x.setting));
  assert.strictEqual(count(decode(body), rej.setting), 1);
});
test('R2 the real handler shows no block and no guard line when no resolver answer is given', async () => {
  const body = await getPage(null);
  assert.ok(!body.includes('data-gv="declared-ci"') && !body.includes('Declared guard'));
  assert.ok(body.includes('data-gv="settings"'));
});
test('H1 design tokens pass on the new module and the edited files', () => {
  const { spawnSync } = require('child_process');
  [MODULE_PATH, 'src/web-ui/modules/gates-settings.js'].forEach((f) => {
    const r = spawnSync(process.execPath, [P('scripts/check-design-tokens.js'), f], { cwd: root, encoding: 'utf8' });
    assert.strictEqual(r.status, 0, f + ': ' + (r.stdout || '') + (r.stderr || ''));
  });
});
test('H2 the module calls no network, reads no file and imports no drawing module', () => {
  const src = read(MODULE_PATH);
  assert.ok(!/\bfetch\s*\(|require\(['"](https?|fs|child_process|net)['"]\)|process\.env|github/i.test(src.replace(/\/\/.*$/gm, '')));
  assert.ok(!/require\([^)]*gates-(svg|picture)/.test(src));
});
test('H3 the capability matrix lists the new spec once and the spec exists', () => {
  assert.strictEqual(count(read('tests/e2e/capability-matrix.json'), 'tests/e2e/gac-s13-declared-ci.spec.js'), 1);
  assert.ok(fs.existsSync(P('tests/e2e/gac-s13-declared-ci.spec.js')));
});
test('C1 the settings css carries the block css, tokens only, one 768px breakpoint', () => {
  const css = declaredMod().DECLARED_CI_CSS;
  assert.ok(SETTINGS_CSS.includes(css));
  assert.ok(!/#[0-9a-fA-F]{3,6}\b|rgb\(/.test(css));
  assert.ok(!/@media[^{]*(max|min)-width:\s*(?!768px|769px)\d+/.test(css));
});
test('C2 the page css carries the guard line rule', () => {
  assert.ok(/gv-declared-guard/.test(declaredMod().DECLARED_CI_CSS));
});

// Independent review additions (mutation survivors).
test('K1 a file with both addedChecks and ciChecks rejections: each appears once, in its own block, and other rejections stay in the old list', () => {
  const r = fileWith({ rejections: [
    { setting: 'addedChecks[0].text', given: 'AAA', floor: null, reason: 'added reason' },
    { setting: 'ciChecks[0].job', given: 'JJJ', floor: null, reason: 'declared reason' },
    { setting: 'x.other', given: 'OOO', floor: null, reason: 'other reason' },
    { setting: 'y.other', given: 'PPP', floor: null, reason: 'second reason' }] });
  const html = view(r);
  ['added reason', 'declared reason', 'other reason', 'second reason'].forEach((w) => assert.strictEqual(count(html, w), 1, w));
  const declared = blockOf(html);
  assert.ok(declared.includes('declared reason') && !declared.includes('added reason'));
  const orgM = /<div class="gv-org-checks"[\s\S]*?<!--\/org-checks-->/.exec(html);
  if (orgM) assert.ok(orgM[0].includes('added reason') && !orgM[0].includes('declared reason'));
  const old = html.slice(html.indexOf('<h3>Rejected</h3>'));
  assert.ok(old.includes('other reason') && old.includes('second reason') && !old.includes('added reason') && !old.includes('declared reason'));
});
test('K2 the none-declared sentence is absent when checks are declared', () => {
  const block = blockFor(fileWith({ ciChecks: TWO }));
  assert.ok(block.includes('did not run or check them') && !block.includes(NONE));
});
test('K3 heading levels: the block is an h3, its rejected list an h4, no h2 or h5 inside', () => {
  const block = blockFor(fileWith({ rejections: [{ setting: 'ciChecks[0].job', given: 'j', floor: null, reason: 'r' }] }));
  assert.ok(block.includes('<h3>' + HEADING + '</h3>') && block.includes('<h4>Rejected entries</h4>'));
  assert.ok(!/<h[1256]/.test(block));
});
test('K4 guard lines: control characters replaced, long names cut at 100 characters, an empty guard makes no line', () => {
  const out = declaredMod().renderDeclaredGuards(fileWith({ ciChecks: [
    { name: 'a\u0001b', guards: 'definition' },
    { name: 'n'.repeat(300), guards: 'discovery' },
    { name: 'empty', guards: '' }] }));
  assert.ok(!/[\u0000-\u0008\u000b-\u001f]/.test(out.definition));
  assert.ok(out.definition.includes('a�b'));
  const shown = out.discovery.replace(/<[^>]*>/g, '').replace('Declared guard: ', '');
  assert.strictEqual(Array.from(shown).length, 101);
  assert.ok(shown.endsWith('…'));
  assert.deepStrictEqual(Object.keys(out).sort(), ['definition', 'discovery']);
});
test('K5 guards that name a missing stage or a prototype key are held as own keys only and never reach a stage', () => {
  const out = declaredMod().renderDeclaredGuards(fileWith({ ciChecks: [
    { name: 'p', guards: '__proto__' }, { name: 'c', guards: 'constructor' }, { name: 't', guards: 'toString' }, { name: 'z', guards: 'no-such-stage' }] }));
  ['constructor', 'toString', 'no-such-stage'].forEach((k) => assert.strictEqual(out[k], '<p class="gv-declared-guard">Declared guard: ' + { constructor: 'c', toString: 't', 'no-such-stage': 'z' }[k] + '</p>'));
  assert.strictEqual(Object.getPrototypeOf(out), null);
  const body = bodyFor(fileWith({ ciChecks: [{ name: 'p', guards: '__proto__' }, { name: 'c', guards: 'constructor' }] }));
  assert.ok(!body.includes('Declared guard:') && !body.includes('[object'));
});
test('K6 the block css module css carries the shared row css itself', () => {
  assert.ok(declaredMod().DECLARED_CI_CSS.includes(require(P('src/web-ui/modules/gates-check-rows.js')).CHECK_ROWS_CSS));
});

(async () => {
  const started = Date.now();
  let passed = 0; let failed = 0;
  const saved = console.log;
  for (const t of tests) {
    try {
      console.log = () => {};
      await t.fn();
      console.log = saved;
      passed += 1;
      console.log('  PASS ' + t.name);
    } catch (err) {
      console.log = saved;
      failed += 1;
      console.log('  FAIL ' + t.name + '\n       ' + String(err && err.message).split('\n').slice(0, 4).join('\n       '));
    }
  }
  console.log('\n' + passed + ' passed, ' + failed + ' failed, ' + tests.length + ' tests, ' + ((Date.now() - started) / 1000).toFixed(1) + ' seconds');
  process.exit(failed ? 1 : 0);
})();
