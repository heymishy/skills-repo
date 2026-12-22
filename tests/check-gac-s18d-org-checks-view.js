'use strict';
// check-gac-s18d-org-checks-view.js
// gac-s18d: the checks an organisation has added, shown in the settings block of the gates view as org-check:<name>, with a rejected entry
// shown once. Unit tests call buildSettingsView and the new module with resolved objects (by hand for the state cases); tests marked REAL use
// the real reader (interpretTenantRules) and the real resolver with only the repository reader doubled. Plain Node. Run: node tests/check-gac-s18d-org-checks-view.js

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
const settingsMod = require(P('src/web-ui/modules/gates-settings.js'));
const { buildSettingsView, SETTINGS_CSS } = settingsMod;
const viewMemo = require(P('src/web-ui/modules/tenant-rules-view-memo.js'));
const readerMod = require(P('src/web-ui/adapters/tenant-rules-reader.js'));
const cache = require(P('src/web-ui/modules/tenant-rules-cache.js'));
const tenantRules = require(P('src/web-ui/modules/tenant-rules.js'));
const gatesRoute = () => require(P('src/web-ui/routes/gates.js'));

const MODULE_PATH = 'src/web-ui/modules/gates-org-checks.js';
const orgChecks = () => require(P(MODULE_PATH));

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

const REAL = loadPlatformFloors();
const ALPHA = '11111111-1111-4111-8111-111111111111';
const BETA = '22222222-2222-4222-8222-222222222222';
const HEADING = "Your organisation's checks";
const NONE = 'Your organisation has added no checks.';
const JUDGED = 'These checks are judged when a stage is confirmed on the web.';
const NOT_JUDGED = 'A check marked "not judged" did not run when the stage was confirmed, and it does not block, even if its mode is block.';
const REST = 'The rest of the file applies.';
const LABEL = "organisation's check";
const HOSTILE = '</td><script>alert(1)</script><img src=x onerror=1>"q" & <b>';
const count = (hay, needle) => String(hay).split(needle).length - 1;
const decode = (s) => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const blockOf = (html) => { const m = /<div class="gv-org-checks"[^>]*data-gv="org-checks"[^>]*>[\s\S]*?<!--\/org-checks-->/.exec(String(html)); return m ? m[0] : ''; };

const TWO = [
  { name: 'security-section', stage: 'definition', type: 'heading-present', text: 'Security', mode: 'warn', message: 'Add a Security section' },
  { name: 'no-todo', stage: 'definition-of-ready', type: 'text-absent', text: 'TODO', mode: 'block' },
];
const V2 = (over) => JSON.stringify(Object.assign({ schemaVersion: 2, addedChecks: TWO }, over || {}));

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
const view = (resolved) => buildSettingsView({ resolved, platform: REAL, hashRow: undefined });
const blockFor = (resolved) => blockOf(view(resolved));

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

async function getPage(resolver, hashRow) {
  viewMemo.reset();
  const deps = { mayConfirm: async () => true, latestRuleFileHash: async () => (hashRow === undefined ? null : hashRow), resolveTenantRules: async () => resolver };
  const session = { userId: 'u1', login: 'alice', tenantId: 't-a', accessToken: 'tok-CANARY', role: 'user', csrfToken: 'c' };
  const req = journeyFixture({ session, query: {}, url: '/gates' });
  const res = { status: 0, body: '', writeHead(s) { this.status = s; }, end(b) { this.body = b || ''; } };
  await gatesRoute().handleGetGates(req, res, makePool(ORGS), deps);
  return res.body;
}

// ── AC1 ──────────────────────────────────────────────────────────────────────
test('T1 state file with two added checks: the block is headed and lists two rows', () => {
  const block = blockFor(resolvedFor(V2()));
  assert.ok(block, 'a block');
  assert.strictEqual(count(decode(block), HEADING), 1);
  assert.strictEqual(count(block, 'data-gcr-row'), 2);
});
test('T2 each row shows the id, stage, check type in words, text, mode and message', () => {
  const rows = blockFor(resolvedFor(V2())).split('<tr data-gcr-row>').slice(1);
  const a = decode(rows[0]); const b = decode(rows[1]);
  assert.ok(a.includes('org-check:security-section') && a.includes('definition') && a.includes('heading present') && a.includes('Security') && a.includes('warn') && a.includes('Add a Security section'));
  assert.ok(b.includes('org-check:no-todo') && b.includes('definition-of-ready') && b.includes('text absent') && b.includes('TODO') && b.includes('block'));
});
test('T3 an entry with no message shows no message', () => {
  const rows = blockFor(resolvedFor(V2())).split('<tr data-gcr-row>').slice(1);
  assert.ok(rows[1].includes('no message'));
  assert.ok(!rows[0].includes('no message'));
});
test('T4 a message that is the empty string shows no message', () => {
  const block = blockFor(plain('file', { settings: resolvedFor(V2()).settings, addedChecks: [{ name: 'empty-msg', stage: 'definition', type: 'text-present', text: 'x', mode: 'warn', message: '' }] }));
  assert.ok(block.includes('no message'));
});
test('T5 REAL: a version 2 file through the real reader and resolver gives the rows in file order', async () => {
  await withReader(asText(V2()), async () => {
    const resolved = await resolveReal('t-a', ALPHA, 'alice');
    assert.strictEqual(resolved.state, 'file');
    const block = decode(blockFor(resolved));
    assert.ok(block.indexOf('org-check:security-section') > -1 && block.indexOf('org-check:security-section') < block.indexOf('org-check:no-todo'));
    assert.ok(block.includes('heading present') && block.includes('text absent'));
  });
});
test('T6 every row holds the words organisation\'s check', () => {
  const block = blockFor(resolvedFor(V2()));
  const rows = block.split('<tr data-gcr-row>').slice(1);
  assert.strictEqual(rows.length, 2);
  rows.forEach((r) => assert.ok(decode(r).includes(LABEL), 'label in row'));
});
test('T7 the label is text in the row, outside any attribute', () => {
  const block = blockFor(resolvedFor(V2()));
  const outsideTags = decode(block.replace(/<[^>]*>/g, ' '));
  assert.strictEqual((outsideTags.match(/organisation's check(?!s)/g) || []).length, 2);
  assert.ok(!/(class|title|aria-label|data-[a-z-]+)="[^"]*organisation(&#x27;|')s check/.test(block), 'not only in an attribute');
});
test('T8 the block says the hash of the file in force', () => {
  const r = resolvedFor(V2());
  const block = blockFor(r);
  assert.ok(block.includes('Hash of the file in force:'));
  assert.ok(block.includes(r.hash) && /^[0-9a-f]{64}$/.test(r.hash));
});
test('T9 the block says the fixed sentence that checks are judged when a stage is confirmed on the web, and nothing about the command line or CI', () => {
  const block = blockFor(resolvedFor(V2()));
  assert.strictEqual(count(block, JUDGED), 1);
  assert.ok(!/command line|continuous integration/i.test(block));
});
test('T9a the not judged sentence appears once, escaped as written, directly under the T9 sentence, and only when the block lists checks', () => {
  const { escHtml } = require(P('src/web-ui/utils/html-shell.js'));
  const block = blockFor(resolvedFor(V2()));
  assert.strictEqual(count(block, escHtml(NOT_JUDGED)), 1);
  assert.ok(block.includes('&quot;not judged&quot;'));
  assert.ok(!block.includes('"not judged"'), 'the quotes are not raw');
  const a = block.indexOf(JUDGED);
  const b = block.indexOf(escHtml(NOT_JUDGED));
  assert.ok(a > -1 && b > a);
  assert.ok(/^<\/p>\s*<p[^>]*>$/.test(block.slice(a + JUDGED.length, b)), 'next paragraph, nothing between');
  assert.strictEqual(count(blockFor(resolvedFor(V2({ addedChecks: [] }))), 'not judged'), 0, 'absent when no checks are listed');
  assert.strictEqual(blockFor(plain('no-file')), '');
  assert.ok(!view(plain('unreadable')).includes('did not run when the stage was confirmed'));
  assert.ok(!view(null).includes('did not run when the stage was confirmed'));
});
test('T10 the block sits after the settings table and before the rejected list, the note and the rule file text', () => {
  const r = resolvedFor(V2({ note: 'Our note' }), {});
  const html = view(r);
  const at = html.indexOf('data-gv="org-checks"');
  assert.ok(at > html.indexOf('</table>'));
  assert.ok(at < html.indexOf('Note from your organisation'));
  assert.ok(at < html.indexOf('data-gv="rule-text"'));
  assert.ok(at < html.indexOf('gv-ci-note'));
});

// ── AC2 ──────────────────────────────────────────────────────────────────────
test('T11 state file with an empty list: exactly the sentence and no table', () => {
  const block = blockFor(resolvedFor(V2({ addedChecks: [] })));
  assert.strictEqual(count(decode(block), NONE), 1);
  assert.ok(!block.includes('<table'));
  assert.strictEqual(count(block, JUDGED), 0);
});
test('T12 a version 1 file, and a resolver object without addedChecks, say the same and do not throw', () => {
  const v1 = JSON.stringify({ schemaVersion: 1, note: 'n' });
  assert.strictEqual(count(decode(blockFor(resolvedFor(v1))), NONE), 1);
  const noField = resolvedFor(v1); delete noField.addedChecks; delete noField.ciChecks;
  assert.strictEqual(count(decode(blockFor(noField)), NONE), 1);
});

// ── AC3 ──────────────────────────────────────────────────────────────────────
test('T13 no block in no-file, no-repository, unreadable and malformed', () => {
  ['no-file', 'no-repository', 'unreadable', 'malformed'].forEach((s) => {
    const html = view(plain(s, { addedChecks: TWO }));
    assert.ok(!html.includes('data-gv="org-checks"') && !html.includes('Rejected entries') && !decode(html).includes(HEADING), s);
  });
});
test('T14 no block in test mode or for no resolver answer', () => {
  assert.ok(!view(plain('not-read-test-mode')).includes('data-gv="org-checks"'));
  assert.ok(!view(null).includes('data-gv="org-checks"'));
});
test('T15 an unknown state gives no block', () => {
  assert.ok(!view(plain('something-new', { addedChecks: TWO })).includes('data-gv="org-checks"'));
  assert.ok(!view(plain('file', { settings: null, addedChecks: TWO })).includes('data-gv="org-checks"'));
});
test('T16 those states still render the settings lead exactly as the block-free output does', () => {
  ['no-file', 'unreadable', 'malformed', 'something-new'].forEach((s) => {
    assert.strictEqual(view(plain(s, { addedChecks: TWO })), view(plain(s)));
  });
  assert.strictEqual(count(view(plain('no-file')), "These are the platform&#x27;s own values."), 1);
});

// ── AC4 ──────────────────────────────────────────────────────────────────────
const REJ = JSON.stringify({ schemaVersion: 2, thresholds: { acceptanceCriteriaMinimum: 1 }, addedChecks: [TWO[0], { name: 'bad-type', stage: 'definition', type: 'regex', text: 'x' }] });
test('T17 a rejected added check is listed under Rejected entries with setting, value and reason, and the rest of the file applies', () => {
  const r = resolvedFor(REJ);
  const rej = r.rejections.find((x) => /^addedChecks/.test(x.setting));
  assert.ok(rej, 'the reader rejected the entry: ' + JSON.stringify(r.rejections));
  const block = blockFor(r);
  assert.ok(block.includes('Rejected entries'));
  const d = decode(block);
  assert.ok(d.includes(rej.setting) && d.includes('regex') && d.includes(String(rej.reason).slice(0, 30)));
  assert.strictEqual(count(d, REST), 1);
});
test('T18 that rejection appears exactly once in the whole settings string', () => {
  const r = resolvedFor(REJ);
  const rej = r.rejections.find((x) => /^addedChecks/.test(x.setting));
  assert.strictEqual(count(decode(view(r)), rej.setting), 1);
});
test('T19 a rejection of another setting stays in the old Rejected list and not in the block', () => {
  const r = resolvedFor(REJ);
  const html = view(r);
  const block = blockOf(html);
  assert.ok(html.includes('<h3>Rejected</h3>'));
  assert.strictEqual(count(html, 'thresholds.acceptanceCriteriaMinimum: 1'), 1);
  assert.ok(!block.includes('thresholds.acceptanceCriteriaMinimum'));
  const rest = html.replace(block, '').replace(/<details[\s\S]*?<\/details>/, '');
  assert.ok(!rest.includes('addedChecks'), 'nothing of ours outside the block and the file text');
});
test('T20 setting exactly addedChecks is ours; addedChecksX is not', () => {
  const r = plain('file', { settings: resolvedFor(V2()).settings, rejections: [
    { setting: 'addedChecks', given: 'text', floor: null, reason: 'must be a list' },
    { setting: 'addedChecksX', given: 1, floor: null, reason: 'odd key' }] });
  const html = view(r); const block = blockOf(html);
  assert.ok(block.includes('must be a list') && !block.includes('odd key'));
  assert.ok(html.replace(block, '').includes('addedChecksX') && !html.replace(block, '').includes('must be a list'));
  assert.ok(typeof orgChecks().isAddedChecksRejection === 'function');
  assert.ok(orgChecks().isAddedChecksRejection({ setting: 'addedChecks[3].name' }) && !orgChecks().isAddedChecksRejection({ setting: 'ciChecks[0].job' }));
});
test('T21 a ciChecks rejection is not in the added checks block and appears once (in the declared block, gac-s13)', () => {
  const r = plain('file', { settings: resolvedFor(V2()).settings, rejections: [{ setting: 'ciChecks[0].job', given: 'x', floor: null, reason: 'ci reason' }] });
  const html = view(r); const block = blockOf(html);
  assert.ok(!block.includes('ci reason') && !block.includes('Rejected entries'));
  assert.strictEqual(count(html, 'ciChecks[0].job'), 1);
});
test('T22 a long setting is cut and escaped, the given value is escaped, no raw control character', () => {
  const setting = 'addedChecks[' + '9'.repeat(150) + ']\u0007<i>';
  const r = plain('file', { settings: resolvedFor(V2()).settings, rejections: [{ setting, given: '<b>g\u0001</b>', floor: null, reason: 'r\u0002' }] });
  const block = blockFor(r);
  assert.ok(!/[\u0000-\u0008\u000b-\u001f\u007f]/.test(block), 'no raw control character');
  assert.ok(!block.includes('<i>') && !block.includes('<b>g'));
  assert.ok(block.includes('…'), 'cut');
  assert.ok(!block.includes('9'.repeat(150)));
});

// ── AC5 ──────────────────────────────────────────────────────────────────────
test('T23 hostile text and message appear escaped and the block holds no script tag', () => {
  const block = blockFor(plain('file', { settings: resolvedFor(V2()).settings, addedChecks: [{ name: 'okay-name', stage: 'definition', type: 'text-present', text: HOSTILE, mode: 'warn', message: HOSTILE }] }));
  assert.ok(block.includes('&lt;script&gt;') && !/<script/i.test(block) && !/<img/i.test(block));
});
test('T24 a hostile rejection setting and value are escaped, the control character not raw', () => {
  const r = plain('file', { settings: resolvedFor(V2()).settings, rejections: [{ setting: 'addedChecks[0]' + HOSTILE + '\u0003', given: HOSTILE, floor: null, reason: 'bad' }] });
  const block = blockFor(r);
  assert.ok(!/<script/i.test(block) && !/<img/i.test(block) && !/[\u0000-\u0008\u000b-\u001f]/.test(block));
  assert.ok(block.includes('&lt;script&gt;'));
});
test('T25 a name like a platform check shows with the prefix and only in the block', () => {
  const html = view(resolvedFor(V2()));
  const block = blockOf(html);
  assert.ok(decode(block).includes('org-check:no-todo'));
  assert.ok(!decode(html.replace(block, '')).includes('org-check:'));
});
test('T26 a name that cannot build an id is shown as escaped text without the prefix and the page still renders', () => {
  const block = blockFor(plain('file', { settings: resolvedFor(V2()).settings, addedChecks: [{ name: '<b>Bad Name</b>', stage: 'definition', type: 'text-present', text: 'x', mode: 'warn', message: null }, TWO[0]] }));
  assert.ok(block.includes('&lt;b&gt;Bad Name&lt;/b&gt;') && !block.includes('org-check:&lt;b&gt;') && !block.includes('<b>'));
  assert.ok(block.includes('org-check:security-section'));
});
test('T27 REAL: platform check ids as names show exactly what the reader accepted and rejected', () => {
  const text = JSON.stringify({ schemaVersion: 2, addedChecks: [
    { name: 'definition-of-ready', stage: 'definition', type: 'text-present', text: 'x', mode: 'warn' },
    { name: 'Upper Case', stage: 'definition', type: 'text-present', text: 'x', mode: 'warn' }] });
  const r = resolvedFor(text);
  const d = decode(blockFor(r));
  r.addedChecks.forEach((e) => assert.ok(d.includes('org-check:' + e.name)));
  assert.strictEqual(count(blockFor(r), 'data-gcr-row'), r.addedChecks.length);
  r.rejections.filter((x) => /^addedChecks/.test(x.setting)).forEach((x) => assert.ok(d.includes(x.setting)));
});
test('T28 REAL: the platform check ids are listed nowhere in the block', () => {
  const ids = JSON.parse(read('governance/check-list.json'));
  const entries = Array.isArray(ids) ? ids : (ids.checks || ids.entries || []);
  const d = decode(blockFor(resolvedFor(V2())));
  entries.map((e) => e && (e.id || e.name)).filter((s) => typeof s === 'string' && s.length > 3).forEach((s) => {
    if (s === 'no-todo') return;
    assert.ok(!d.includes(s), 'platform id ' + s + ' is not in the block');
  });
  assert.ok(entries.length > 0, 'the check list was read');
});

// ── AC6 ──────────────────────────────────────────────────────────────────────
test('T29 REAL: two organisations with two files each see only their own names', async () => {
  const fileA = JSON.stringify({ schemaVersion: 2, addedChecks: [{ name: 'alpha-only', stage: 'definition', type: 'text-present', text: 'A', mode: 'warn' }] });
  const fileB = JSON.stringify({ schemaVersion: 2, addedChecks: [{ name: 'beta-only', stage: 'definition', type: 'text-present', text: 'B', mode: 'block' }] });
  await withReader((a) => asText(JSON.stringify(a).includes('org-a') ? fileA : fileB), async () => {
    const ra = await resolveReal('t-a', ALPHA, 'alice');
    const rb = await resolveReal('t-b', BETA, 'bob');
    const a = blockFor(ra); const b = blockFor(rb);
    assert.ok(a.includes('alpha-only') && !a.includes('beta-only'));
    assert.ok(b.includes('beta-only') && !b.includes('alpha-only'));
  });
});
test('T30 the module holds no state between calls', () => {
  const a = resolvedFor(V2()); const b = resolvedFor(V2({ addedChecks: [TWO[0]] }));
  const first = blockFor(a); blockFor(b);
  assert.strictEqual(blockFor(a), first);
});

// ── AC8 ──────────────────────────────────────────────────────────────────────
const picture = () => require(P('src/web-ui/modules/gates-picture.js')).buildPicture(JSON.parse(read('governance/check-list.json')));
const bodyWith = (settings) => gatesRoute().renderGatesBody(picture(), { notices: '', settings });
test('T31 renderGatesBody differs only inside the settings block', () => {
  const withChecks = bodyWith(view(resolvedFor(V2())));
  const without = bodyWith(view(plain('no-file')));
  const cut = (h) => { const i = h.indexOf('data-gv="settings"'); return [h.slice(0, i), h.slice(h.indexOf('<p class="gv-ci-note">', i))]; };
  const [a1, a2] = cut(withChecks); const [b1, b2] = cut(without);
  assert.strictEqual(a1, b1);
  assert.strictEqual(a2, b2);
});
test('T32 the diagram, stage list and check list are the same with and without settings', () => {
  const none = gatesRoute().renderGatesBody(picture(), { notices: '', settings: '' });
  const withChecks = bodyWith(view(resolvedFor(V2())));
  const strip = (h) => h.replace(/<div class="gv-settings"[\s\S]*<\/div>(?=\s*$)/, '');
  const i = withChecks.indexOf('<div class="gv-settings"');
  assert.ok(i > -1);
  assert.ok(withChecks.startsWith(none.slice(0, i)) || strip(withChecks).length > 0);
  assert.strictEqual(withChecks.slice(0, i), none.slice(0, none.indexOf('<div class="gv-settings"') > -1 ? none.indexOf('<div class="gv-settings"') : i));
});
test('T33 the settings string with checks equals the no-checks string plus the new block (string subtraction)', () => {
  const base = JSON.stringify({ schemaVersion: 2, thresholds: { acceptanceCriteriaMinimum: 1 } });
  const withBoth = resolvedFor(JSON.stringify({ schemaVersion: 2, thresholds: { acceptanceCriteriaMinimum: 1 }, addedChecks: TWO.concat([{ name: 'bad', stage: 'nope', type: 'regex', text: 'x' }]) }));
  const baseline = resolvedFor(base);
  const html = view(withBoth);
  const block = blockOf(html);
  assert.ok(block);
  const without = html.replace(block, '');
  // the same hash line aside, the rest equals the settings string of a file with no added checks and with the same other rejections
  const baseHtml = view(Object.assign({}, baseline, { hash: withBoth.hash, text: withBoth.text, rejections: withBoth.rejections.filter((r) => !/^addedChecks/.test(r.setting)) }));
  const baseBlock = blockOf(baseHtml);
  assert.strictEqual(without, baseHtml.replace(baseBlock, ''));
});
test('T34 building the view leaves the check list and the picture unchanged', () => {
  const before = JSON.stringify(JSON.parse(read('governance/check-list.json')));
  const picBefore = JSON.stringify(picture());
  view(resolvedFor(V2()));
  assert.strictEqual(JSON.stringify(JSON.parse(read('governance/check-list.json'))), before);
  assert.strictEqual(JSON.stringify(picture()), picBefore);
});

// ── The page, through the real handler ───────────────────────────────────────
test('R1 the real handler shows the block for a file state and the rejected entry once', async () => {
  const r = resolvedFor(REJ);
  const body = await getPage(r);
  assert.strictEqual(count(decode(body), HEADING), 1);
  assert.strictEqual(count(body, 'org-check:security-section'), 1);
  const rej = r.rejections.find((x) => /^addedChecks/.test(x.setting));
  assert.strictEqual(count(decode(body), rej.setting), 1);
  assert.ok(body.includes(escapeNot()));
});
function escapeNot() { return require(P('src/web-ui/utils/html-shell.js')).escHtml(NOT_JUDGED); }
test('R2 the real handler shows no block when no resolver answer is given', async () => {
  const body = await getPage(null);
  assert.ok(!body.includes('data-gv="org-checks"'));
  assert.ok(body.includes('data-gv="settings"'));
});

// ── Non-functional and hygiene ───────────────────────────────────────────────
test('N1 heading levels do not skip, every table has scoped header cells, mode and label are words', () => {
  const block = blockFor(resolvedFor(REJ));
  const levels = (block.match(/<h([1-6])/g) || []).map((s) => Number(s[2]));
  assert.ok(levels.length >= 2);
  let prev = 2; levels.forEach((l) => { assert.ok(l <= prev + 1, 'no skipped level'); prev = Math.max(prev, l); });
  const ths = block.match(/<th(?![a-z])[^>]*>/g) || [];
  assert.ok(ths.length > 0 && ths.every((t) => /scope="(col|row)"/.test(t)));
  assert.ok(/>(warn|block)</.test(block) || /(warn|block)<\/span>/.test(block));
});
test('H1 design tokens pass on the two view files', () => {
  const { spawnSync } = require('child_process');
  ['src/web-ui/modules/gates-org-checks.js', 'src/web-ui/modules/gates-settings.js'].forEach((f) => {
    const r = spawnSync(process.execPath, [P('scripts/check-design-tokens.js'), f], { cwd: root, encoding: 'utf8' });
    assert.strictEqual(r.status, 0, f + ': ' + (r.stdout || '') + (r.stderr || ''));
  });
});
test('H2 the gate list check passes', () => {
  const { spawnSync } = require('child_process');
  const r = spawnSync(process.execPath, [P('scripts/check-gate-list.js')], { cwd: root, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, (r.stdout || '') + (r.stderr || ''));
});
test('H3 the new module calls no network and reads no file', () => {
  const src = read(MODULE_PATH);
  assert.ok(!/\bfetch\s*\(|require\(['"](https?|fs|child_process|net)['"]\)|process\.env/.test(src));
});
test('H5 the capability matrix lists the new spec once', () => {
  const m = read('tests/e2e/capability-matrix.json');
  assert.strictEqual(count(m, 'tests/e2e/gac-s18d-org-checks.spec.js'), 1);
  assert.ok(fs.existsSync(P('tests/e2e/gac-s18d-org-checks.spec.js')));
});
test('H6 the enforcement files are not edited by this story (read live, a text check of their exports)', () => {
  assert.ok(typeof require(P('src/enforcement/added-checks.js')).buildOrgCheckId === 'function');
  assert.ok(!/gates-org-checks/.test(read('src/enforcement/tenant-rules.js') + read('src/enforcement/added-checks.js')));
});
test('C1 the settings css carries the new block css, tokens only, one 768px breakpoint', () => {
  assert.ok(SETTINGS_CSS.includes(orgChecks().ORG_CHECKS_CSS));
  assert.ok(!/#[0-9a-fA-F]{3,6}\b|rgb\(/.test(orgChecks().ORG_CHECKS_CSS));
  assert.ok(!/@media[^{]*(max|min)-width:\s*(?!768px|769px)\d+/.test(orgChecks().ORG_CHECKS_CSS));
});

// ── Added by the independent review (mutation survivors) ─────────────────────
test('K1 the block sits after the high minimum notices and before the old Rejected list', () => {
  const r = resolvedFor(V2({ thresholds: { acceptanceCriteriaMinimum: 12 } }), {});
  r.rejections = r.rejections.concat([{ setting: 'thresholds.other', given: 1, floor: null, reason: 'other reason' }]);
  const html = view(r);
  const notice = html.indexOf('Stories need 12 acceptance criteria');
  const at = html.indexOf('data-gv="org-checks"');
  const old = html.indexOf('<h3>Rejected</h3>');
  assert.ok(notice > -1 && at > notice, 'after the notices');
  assert.ok(old > -1 && at < old, 'before the old list');
});
test('K2 a state other than file shows no block even when a settings object is present', () => {
  ['unreadable', 'no-file', 'malformed', 'not-read-test-mode', 'no-repository'].forEach((state) => {
    assert.strictEqual(orgChecks().renderOrgChecks(plain(state, { settings: resolvedFor(V2()).settings, addedChecks: TWO })), '', state);
  });
});
test('K3 state file without a settings object shows no block', () => {
  assert.strictEqual(orgChecks().renderOrgChecks(plain('file', { settings: null, addedChecks: TWO })), '');
  assert.strictEqual(orgChecks().renderOrgChecks(plain('file', { settings: [], addedChecks: TWO })), '');
});
test('K4 a rejection whose setting is missing or not text does not crash and stays out of the block', () => {
  const r = plain('file', { settings: resolvedFor(V2()).settings, rejections: [
    { given: 1, reason: 'no setting' }, { setting: 7, given: 1, reason: 'number setting' }, { setting: null, reason: 'null setting' }, null, 'text'] });
  let html;
  assert.doesNotThrow(() => { html = view(r); });
  assert.ok(!blockOf(html).includes('no setting') && !blockOf(html).includes('Rejected entries'));
});
test('K5 the hash is control-character stripped, cut to 100 points and escaped', () => {
  const hash = '<b>' + String.fromCharCode(7) + 'x'.repeat(300) + '"';
  const block = orgChecks().renderOrgChecks(plain('file', { settings: resolvedFor(V2()).settings, addedChecks: TWO, hash }));
  const code = /<code>([\s\S]*?)<\/code>/.exec(block)[1];
  assert.ok(code.startsWith('&lt;b&gt;x') && !/[\u0000-\u001f]/.test(code));
  assert.strictEqual(Array.from(decode(code)).length, 100);
  assert.ok(!block.includes('<b>'));
  const nul = orgChecks().renderOrgChecks(plain('file', { settings: resolvedFor(V2()).settings, addedChecks: TWO, hash: null }));
  assert.ok(/<code><\/code>/.test(nul), 'a missing hash shows nothing, not the word null');
});
test('K6 a list of entries that are not objects counts as no added checks', () => {
  const block = orgChecks().renderOrgChecks(plain('file', { settings: resolvedFor(V2()).settings, addedChecks: [null, 'x', 7] }));
  assert.ok(block.includes(NONE) && !block.includes(JUDGED) && !block.includes('did not run'));
});
test('K7 the module css carries the shared row css and the block rules', () => {
  const css = orgChecks().ORG_CHECKS_CSS;
  assert.ok(css.includes(require(P('src/web-ui/modules/gates-check-rows.js')).CHECK_ROWS_CSS));
  assert.ok(/gv-org-checks h4/.test(css) && /gv-org-label/.test(css) && /gv-org-checks p\{[^}]*overflow-wrap:anywhere/.test(css));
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
