#!/usr/bin/env node
'use strict';
// check-r-utk-batch-2-dialog-fixes.js -- r-utk-batch-2
// Behaviour of the shared dialogs and the error page breadcrumbs, run in jsdom.
// Story: artefacts/2026-12-30-ux-trust-killer-batch-2/stories/r-utk-batch-2.md

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.resolve(__dirname, '..');
const UI = path.join(ROOT, 'src', 'web-ui');
const shell = require(path.join(UI, 'utils', 'html-shell.js'));
const feedbackSrc = fs.readFileSync(path.join(UI, 'public', 'ui-feedback.js'), 'utf8');
const productsSrc = fs.readFileSync(path.join(UI, 'routes', 'products.js'), 'utf8');

let passed = 0;
let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  [PASS]', name); }
  catch (err) { failed++; console.log('  [FAIL]', name, '--', (err && err.message) || err); }
}

function page() {
  const { window } = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' });
  window.eval(feedbackSrc);
  return window;
}

function button(window, label) {
  const found = Array.from(window.document.querySelectorAll('.sw-fb-btn')).find((b) => b.textContent === label);
  assert.ok(found, 'no dialog button labelled ' + label);
  return found;
}

// The rename function as the product page sends it: the string literals in products.js, joined.
function renameFunctionSource() {
  const from = productsSrc.indexOf("'async function pshRenameFeature");
  const to = productsSrc.indexOf("'async function pshTriggerSync");
  assert.ok(from !== -1 && to > from, 'pshRenameFeature not found in products.js');
  return new Function('return ' + productsSrc.slice(from, to).trim().replace(/\+\s*$/, ''))();
}

async function rename(typed, press) {
  const window = page();
  const sent = [];
  window.fetch = async (url, init) => { sent.push({ url, body: JSON.parse(init.body) }); return { ok: false }; };
  window.eval(renameFunctionSource());
  const done = window.pshRenameFeature('j1', 'Old name');
  window.document.querySelector('.sw-fb-input').value = typed;
  button(window, press).click();
  if (window.document.querySelector('.sw-fb-backdrop')) return { sent, stillOpen: true };
  await done;
  return { sent, stillOpen: false };
}

// Every custom property of one theme block in the shell CSS.
function tokens(css, selector) {
  const start = css.indexOf(selector + ' {');
  assert.ok(start !== -1, 'no token block ' + selector);
  const block = css.slice(start, css.indexOf('\n}', start));
  const out = {};
  block.replace(/(--[a-z0-9-]+):\s*([^;]+);/g, (_, k, v) => { out[k] = v.trim(); return ''; });
  return out;
}

function resolve(value, theme) {
  const m = /^var\((--[a-z0-9-]+)(?:,\s*(.+))?\)$/.exec(value.trim());
  if (!m) return value.trim();
  return resolve(theme[m[1]] !== undefined ? theme[m[1]] : m[2], theme);
}

function contrast(a, b) {
  const lum = (hex) => {
    assert.ok(/^#[0-9a-f]{6}$/i.test(hex), 'not a six-digit colour: ' + hex);
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function buttonColours(kind) {
  const window = page();
  window.swConfirm({ title: 't' });
  const css = window.document.getElementById('sw-feedback-styles').textContent;
  const rule = new RegExp('\\.sw-fb-btn--' + kind + '\\{([^}]*)\\}').exec(css);
  assert.ok(rule, 'no rule for ' + kind);
  const decl = (name) => new RegExp('(?:^|;)' + name + ':([^;]+)').exec(rule[1])[1];
  return { color: decl('color'), background: decl('background') };
}

(async function () {
  console.log('\n[r-utk-batch-2] dialog and error page fixes');

  await test('AC3: signed-in error page breadcrumbs show their text, with a link home', () => {
    const html = shell.renderErrorPage({ status: 404, session: { login: 'alice' } });
    const doc = new JSDOM(html).window.document;
    const crumbs = Array.from(doc.querySelectorAll('.sw-crumbs .sw-crumb')).map((c) => c.textContent);
    assert.deepStrictEqual(crumbs, ['Home', 'Page not found']);
    assert.strictEqual(doc.querySelector('.sw-crumbs a.sw-crumb').getAttribute('href'), '/dashboard');
  });

  await test('AC3: plain text breadcrumbs still render, escaped', () => {
    const html = shell.renderShell({ title: 't', bodyContent: '', user: { login: 'a' }, crumbs: ['Products', '<b>x</b>'] });
    const doc = new JSDOM(html).window.document;
    assert.deepStrictEqual(Array.from(doc.querySelectorAll('.sw-crumbs .sw-crumb')).map((c) => c.textContent), ['Products', '<b>x</b>']);
  });

  await test('AC4: saving an empty name sends an empty name, which restores the default', async () => {
    const r = await rename('', 'Save name');
    assert.strictEqual(r.stillOpen, false, 'the dialog refused an empty name');
    assert.deepStrictEqual(r.sent.map((s) => s.body), [{ displayName: '' }]);
  });

  await test('AC4: saving a new name sends it, and Cancel sends nothing', async () => {
    assert.deepStrictEqual((await rename('New name', 'Save name')).sent.map((s) => s.body), [{ displayName: 'New name' }]);
    assert.deepStrictEqual((await rename('', 'Cancel')).sent, []);
  });

  const css = shell.renderErrorPage({ status: 404 });
  const light = tokens(css, ':root');
  const themes = { light, dark: Object.assign({}, light, tokens(css, '[data-theme="dark"]')) };
  for (const kind of ['primary', 'danger']) {
    for (const name of Object.keys(themes)) {
      await test('AC5: ' + kind + ' dialog button text is at least 4.5:1 in ' + name + ' mode', () => {
        const c = buttonColours(kind);
        const ratio = contrast(resolve(c.color, themes[name]), resolve(c.background, themes[name]));
        assert.ok(ratio >= 4.5, 'contrast is ' + ratio.toFixed(2));
      });
    }
  }

  await test('AC6: a destructive dialog starts on Cancel', () => {
    const window = page();
    window.swConfirm({ title: 'Delete?', confirmLabel: 'Delete', danger: true });
    assert.strictEqual(window.document.activeElement, button(window, 'Cancel'));
  });

  await test('AC6: an ordinary dialog still starts on its confirm button', () => {
    const window = page();
    window.swConfirm({ title: 'Sign out?', confirmLabel: 'Sign out' });
    assert.strictEqual(window.document.activeElement, button(window, 'Sign out'));
  });

  console.log('\nPassed:', passed, ' Failed:', failed);
  process.exit(failed > 0 ? 1 : 0);
})();
