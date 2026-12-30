#!/usr/bin/env node
'use strict';
// check-ihsi-s1-escape-names-in-page-script.js -- ihsi-s1
// Names typed by a user (features, journey stages) reach page script. They must arrive as data, never run as code.
// Story: artefacts/2026-12-30-inline-handler-script-injection/stories/ihsi-s1-escape-names-in-page-script.md

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { JSDOM } = require('jsdom');

const products = require('../src/web-ui/routes/products');
const features = require('../src/web-ui/routes/features');
const journeys = require('../src/web-ui/routes/journeys');
const scanner = require('../src/web-ui/adapters/persona-scanner');
const repoRoot = require('../src/web-ui/adapters/repo-root');

const NAMES = [
  "Bob's feature",
  'The "new" checkout',
  "x');window.PWNED=1;//",
  '&#39;);window.PWNED=1;//',
  'Q&A <b>bold</b> \\ backslash'
];
const BREAKOUT = '</script><script>window.PWNED=1</script>';

let passed = 0;
let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  [PASS]', name); }
  catch (err) { failed++; console.log('  [FAIL]', name, '--', (err && err.message) || err); }
}

function parse(html) { return new JSDOM(html).window.document; }
function scripts(doc) { return Array.from(doc.querySelectorAll('script')).map((s) => s.textContent); }
function assertNoInjectedScript(doc) {
  assert.ok(!scripts(doc).some((s) => s.trim() === 'window.PWNED=1'), 'the name opened a script element of its own');
}

// Runs a button's onclick the way a browser would and returns what reached the handler.
function click(html, selector, fnName) {
  const button = parse(html).querySelector(selector);
  assert.ok(button, 'expected ' + selector);
  const window = {};
  let args = null;
  new Function('window', fnName, button.getAttribute('onclick'))(window, (...a) => { args = a; });
  assert.notStrictEqual(window.PWNED, 1, 'code inside the name ran');
  assert.ok(args, fnName + ' was not called');
  return args;
}

function row(name) {
  return products._renderPvcItemRow({ journeyId: 'j1', slug: 'f1', name: name }, false, false, {}, 'p1');
}

async function featurePage(displayName) {
  features.setListArtefacts(async () => ({ artefacts: [{ path: 'artefacts/x/discovery.md', type: 'Discovery' }], grouped: {}, noArtefacts: false }));
  features.setJourneyStoreModule({
    getJourneyByFeatureSlug: () => ({ journeyId: 'j1', featureSlug: 'x', displayName: displayName, completedStages: [] }),
    getArtefactsForJourney: async () => []
  });
  const res = { body: '', writeHead() {}, end(b) { this.body += b || ''; } };
  await features.handleGetFeatureArtefacts({ session: { accessToken: 'tok', login: 'user' }, headers: { accept: 'text/html' } }, res, 'x', { query: async () => ({ rows: [] }) });
  return res.body;
}

async function canvasPage(opts) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ihsi-s1-'));
  fs.mkdirSync(path.join(root, '.github'));
  fs.writeFileSync(path.join(root, '.github', 'pipeline-state.json'),
    JSON.stringify({ features: [{ slug: 'f1', name: 'F1', metricKeys: opts.metricKeys || [] }] }));
  repoRoot.setRepoRoot(root);
  const realScan = scanner.scanForFieldSuggestions;
  scanner.scanForFieldSuggestions = () => opts.suggestions || [];
  const pool = {
    query: async (sql) => {
      if (/FROM customer_journeys\b/.test(sql)) return { rows: [{ id: 'cj1', name: 'Journey', description: '', product_id: 'p1', persona_name: 'P' }] };
      if (/FROM customer_journey_stages\b/.test(sql)) return { rows: opts.stages || [] };
      return { rows: [] };
    }
  };
  const res = { body: '', writeHead() {}, end(b) { this.body += b || ''; } };
  try {
    await journeys.handleGetJourneyCanvas({ session: { tenantId: 't1', login: 'user', accessToken: 'tok' }, params: { id: 'cj1' }, headers: {}, query: {}, url: '/journeys/cj1' }, res, null, pool);
  } finally {
    scanner.scanForFieldSuggestions = realScan;
    repoRoot.setRepoRoot(null);
    fs.rmSync(root, { recursive: true, force: true });
  }
  return res.body;
}

// Returns the JSON literal that directly follows `marker` in any script on the page.
function literalAfter(doc, marker) {
  for (const src of scripts(doc)) {
    const at = src.indexOf(marker);
    if (at === -1) continue;
    const rest = src.slice(at + marker.length);
    for (let end = 2; end <= rest.length; end++) {
      try { return JSON.parse(rest.slice(0, end)); } catch (_) { /* keep extending */ }
    }
  }
  throw new Error('no JSON literal found after ' + marker);
}

(async function () {
  console.log('\n[ihsi-s1] names reach page script as data');

  for (const name of NAMES) {
    await test('AC1: Rename button passes ' + JSON.stringify(name) + ' unchanged', () => {
      assert.deepStrictEqual(click(row(name), '.pvc-rename-btn', 'pshRenameFeature'), ['j1', name]);
    });
    await test('AC2: Assign pods button passes ' + JSON.stringify(name) + ' unchanged', () => {
      assert.deepStrictEqual(click(row(name), '.pvc-pods-btn', 'ep4s1OpenPodsModal'), ['p1', 'j1', name]);
    });
  }

  await test('AC3: feature page delete prompt cannot be broken out of by the feature name', async () => {
    const doc = parse(await featurePage(BREAKOUT));
    assertNoInjectedScript(doc);
    const message = literalAfter(doc, 'title:"Delete this feature?",message:');
    assert.ok(message.indexOf(BREAKOUT) !== -1, 'the prompt should show the name exactly as typed');
  });

  await test('AC4: journey canvas, stage name and stage fields', async () => {
    const doc = parse(await canvasPage({ stages: [{ id: 's1', name: BREAKOUT, position: 0, pain_points: BREAKOUT, position_x: 0, position_y: 0 }] }));
    assertNoInjectedScript(doc);
    const marker = scripts(doc).join('\n').match(/(\[\{"id":"s1"[\s\S]*?\}\])\.forEach\(function\(s\)\{stageData/);
    assert.ok(marker, 'expected the stage data literal');
    assert.strictEqual(JSON.parse(marker[1])[0].name, BREAKOUT);
    assert.strictEqual(JSON.parse(marker[1])[0].pain_points, BREAKOUT);
  });

  await test('AC4: journey canvas, field suggestions', async () => {
    const doc = parse(await canvasPage({ suggestions: [{ featureSlug: 'f1', problemText: BREAKOUT }] }));
    assertNoInjectedScript(doc);
    assert.strictEqual(literalAfter(doc, 'var fieldSuggestions=')[0].problemText, BREAKOUT);
  });

  await test('AC4: journey canvas, feature metric keys', async () => {
    const doc = parse(await canvasPage({ metricKeys: [BREAKOUT] }));
    assertNoInjectedScript(doc);
    assert.deepStrictEqual(literalAfter(doc, 'var featureMetricKeys=').f1, [BREAKOUT]);
  });

  await test('AC5: an ordinary name still shows as typed on the row and its labels', () => {
    const doc = parse(row('Checkout redesign'));
    assert.strictEqual(doc.querySelector('.pvc-rename-btn').getAttribute('aria-label'), 'Rename Checkout redesign');
    assert.ok(doc.body.textContent.indexOf('Checkout redesign') !== -1);
  });

  console.log('\nPassed:', passed, ' Failed:', failed);
  process.exit(failed > 0 ? 1 : 0);
})();
