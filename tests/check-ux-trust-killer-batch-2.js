#!/usr/bin/env node
'use strict';

// check-ux-trust-killer-batch-2.js — contract tests for the shared accessible
// feedback helper (toast / confirm modal / input modal) and branded error page.
// Verifies that the native alert()/confirm()/prompt() dialogs were removed from
// user-facing UI code and that renderShell loads and wires the replacement.

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const UI = path.join(ROOT, 'src', 'web-ui');
const SHELL_PATH = path.join(UI, 'utils', 'html-shell.js');
const SERVER_PATH = path.join(UI, 'server.js');
const FEEDBACK_PATH = path.join(UI, 'public', 'ui-feedback.js');
const DIALOG_FILES = [
  'utils/html-shell.js',
  'routes/products.js',
  'routes/features.js',
  'views/kanban-view.js'
];

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  [PASS]', name); }
  catch (err) { failed++; console.log('  [FAIL]', name, '--', (err && err.message) || err); }
}

const shell = require(SHELL_PATH);
const serverSrc = fs.readFileSync(SERVER_PATH, 'utf8');
const feedbackSrc = fs.readFileSync(FEEDBACK_PATH, 'utf8');

console.log('\n[ux-trust-killer-batch-2] shared feedback helper + branded error page');

test('no native alert()/confirm()/prompt() calls remain in user-facing UI files', () => {
  const callRe = /(^|[^.\w$])(alert|confirm|prompt)\s*\(/gm;
  DIALOG_FILES.forEach((rel) => {
    const src = fs.readFileSync(path.join(UI, rel), 'utf8')
      .split('\n')
      .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
      .join('\n');
    const hits = [];
    let m;
    while ((m = callRe.exec(src))) hits.push(m[0].trim());
    assert.strictEqual(hits.length, 0, rel + ': found native dialog calls ' + JSON.stringify(hits));
  });
});

test('server.js registers /public/ui-feedback.js as a literal static asset route', () => {
  assert.ok(serverSrc.indexOf("pathname === '/public/ui-feedback.js' && req.method === 'GET'") !== -1);
  assert.ok(serverSrc.indexOf("'public', 'ui-feedback.js'") !== -1);
});

test('ui-feedback.js exposes toast, confirm, prompt and inserts all user text via textContent', () => {
  ['window.swToast = toast', 'window.swConfirm = confirm', 'window.swPrompt = prompt', 'window.swFeedback ='].forEach((s) => {
    assert.ok(feedbackSrc.indexOf(s) !== -1, 'missing export: ' + s);
  });
  assert.strictEqual(/\.innerHTML\s*=/.test(feedbackSrc), false, 'must never assign innerHTML');
  new vm.Script(feedbackSrc, { filename: 'ui-feedback.js' });
});

test('renderShell loads the shared helper and gates sign-out behind swConfirm()', () => {
  const html = shell.renderShell({ title: 'Dashboard', bodyContent: '<h1>Hi</h1>', user: { login: 'alice' } });
  assert.ok(html.indexOf('<script src="/public/ui-feedback.js"></script>') !== -1);
  assert.ok(html.indexOf('onclick="return swSignOutConfirm(event)"') !== -1);
  assert.ok(html.indexOf('window.swConfirm({title:"Sign out of Skills Platform?"') !== -1);
  assert.ok(html.indexOf('window.swToast("Failed to exit impersonation","error")') !== -1);
  // Extract and syntax-check SHELL_JS
  const scripts = html.match(/<script>([\s\S]*?)<\/script>/g) || [];
  const shellJs = scripts[scripts.length - 1].replace(/^<script>/, '').replace(/<\/script>$/, '');
  new vm.Script(shellJs, { filename: 'SHELL_JS' });
});

test('renderErrorPage renders a branded signed-in page with escaped path detail', () => {
  const html = shell.renderErrorPage({ status: 404, detail: '/<img src=x onerror=alert(1)>', session: { login: 'alice' } });
  assert.ok(html.indexOf('HTTP 404') !== -1);
  assert.ok(html.indexOf('Page not found') !== -1);
  assert.ok(html.indexOf('<a class="sw-btn sw-btn--primary" href="/dashboard">Back to dashboard</a>') !== -1);
  assert.ok(html.indexOf('&lt;img src=x onerror=alert(1)&gt;') !== -1);
  assert.strictEqual(html.indexOf('<img src=x'), -1);
  assert.ok(html.indexOf('class="sw-sidebar"') !== -1, 'signed-in error page keeps nav');
});

test('renderErrorPage renders a standalone branded page for signed-out users', () => {
  const html = shell.renderErrorPage({ status: 500, title: 'Service unavailable', message: 'Try again shortly' });
  assert.ok(html.indexOf('HTTP 500') !== -1);
  assert.ok(html.indexOf('Service unavailable') !== -1);
  assert.ok(html.indexOf('Try again shortly') !== -1);
  assert.ok(html.indexOf('<a class="sw-btn sw-btn--primary" href="/login">Go to sign in</a>') !== -1);
  assert.ok(html.indexOf('<script src="/public/ui-feedback.js"></script>') !== -1);
  assert.strictEqual(html.indexOf('class="sw-sidebar"'), -1);
});

console.log('\nPassed:', passed, ' Failed:', failed);
process.exit(failed > 0 ? 1 : 0);
