'use strict';

// gac-s5b -- the marked picture on the status page of one piece of work, and the link to it from the stage screens, in a real browser.
// AC9 depends on how a browser lays out CSS, so it is classified at definition of ready as this automated spec: geometry and text checks
// (no screenshot baselines) at 320, 767, 768 and 1024 pixels, plus the layout that applies at 769 pixels (closes review finding L5 of
// gac-s5a, which left the 769 pixel layout unpinned) and the layout of the two pictures at 1099 and 1100 pixels.
//
// Two kinds of case. E1 to E7: the real render functions with made-up data inside the real shell, served through page.route (as
// tests/e2e/gac-s5a-work-status.spec.js does). R1 to R4 (for the browser coverage ratchet): the browser drives the real routes of the
// running test server for a journey seeded with the test-only endpoint. No form is posted, so no product id is seeded.

const { expect } = require('@playwright/test');
const { withAuth } = require('./fixtures/auth');
const { seedApprovalJourney } = require('./fixtures/seed-journey');
const fs = require('fs');
const path = require('path');
const { renderShell } = require('../../src/web-ui/utils/html-shell');
const { buildPicture } = require('../../src/web-ui/modules/gates-picture');
const { buildWorkStatus, VOCABULARY } = require('../../src/web-ui/modules/work-status');
const { buildPanel, renderPanel } = require('../../src/web-ui/modules/gates-panel');
const { renderWorkBody } = require('../../src/web-ui/routes/gates');

const WIDTHS = [320, 767, 768, 1024];
const LONG_SLUG = 'a-very-long-feature-slug-with-no-break-opportunity-' + 'x'.repeat(120);
const root = path.join(__dirname, '../..');
const realList = () => JSON.parse(fs.readFileSync(path.join(root, 'governance/check-list.json'), 'utf8'));
const artefactNames = () => (JSON.parse(fs.readFileSync(path.join(root, 'governance/inner-loop-artefacts.json'), 'utf8')).artefacts || []).map((a) => a.name);

function row(stage, storyId, name, result, mode, i) {
  return {
    id: 'r' + i, tenant_id: 't1', feature_slug: LONG_SLUG, story_id: storyId, stage, check_id: name, result, mode, rule_version: 'abcdef012345',
    actor: 'a-github-login-that-is-quite-long', recorded_at: new Date(Date.UTC(2026, 11, 20, 10, 0, i)).toISOString(),
    product_id: 'p1', rule_file_hash: 'ab'.repeat(32), rule_file_state: 'file', applied_settings: '{}',
  };
}
function madeUpRows() {
  const rows = [];
  let i = 0;
  ['alpha-check', 'beta-check', 'gamma-check'].forEach((n, k) => rows.push(row('definition', 's1', n, k === 1 ? 'fail' : 'pass', 'warn', i++)));
  rows.push(row('definition-of-ready', 's1', 'dor-check', 'fail', 'block', i++));
  return rows;
}
function madeUpJourney() {
  return {
    journeyId: 'j1', featureSlug: LONG_SLUG, tenantId: 't1', ownerId: null, activeSkill: 'test-plan', complete: false,
    completedStages: ['discovery', 'definition', 'review', 'definition-of-ready'].map((s) => ({ skillName: s, artefactPath: 'x', completedAt: '2026-12-20T10:00:00.000Z' })),
  };
}

// The made-up page: the picture of the real check list marked with the real states of a made-up piece of work. With `cycle` every phrase of
// the vocabulary is used (the longest ones included) so that no phrase can hide a clipped label. With `gate` the panel of that gate is open.
function fixtureHtml(opts) {
  opts = opts || {};
  const list = realList();
  const picture = buildPicture(list, artefactNames());
  let status = buildWorkStatus({ picture, journey: madeUpJourney(), rows: madeUpRows() });
  if (opts.cycle) status = Object.assign({}, status, { stages: status.stages.map((s, i) => Object.assign({}, s, { state: VOCABULARY[i % VOCABULARY.length] })) });
  const view = { journeyId: 'j1' };
  if (opts.gate) {
    const data = buildPanel({ list, picture, id: opts.gate, repoRoot: root, evidence: null });
    view.selectedId = data.id;
    view.panelHtml = renderPanel(data, { fileUrl: (f) => '/gates/rule-file?path=' + encodeURIComponent(f), exists: () => true });
  }
  return renderShell({ title: 'Work status', active: 'gates', user: { login: 'e2e-tester' }, bodyContent: renderWorkBody(picture, status, view) });
}

async function open(page, width, opts) {
  const html = fixtureHtml(opts);
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.route('**/work-picture-fixture', (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html }));
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width, height: 1000 });
  await page.goto('/work-picture-fixture');
}

const noSidewaysScroll = (page) => page.evaluate(() => {
  const d = document.documentElement;
  return d.scrollWidth <= d.clientWidth && document.body.scrollWidth <= d.clientWidth;
});
const display = (page, selector) => page.locator(selector).first().evaluate((e) => getComputedStyle(e).display);

withAuth('E1 at 1100 the wide picture shows and the track is hidden', async ({ page }) => {
  await open(page, 1100);
  expect(await display(page, 'svg.gv-wide')).not.toBe('none');
  expect(await display(page, 'svg.gv-narrow')).toBe('none');
  await expect(page.locator('svg.gv-wide [data-mark-stage]')).toHaveCount(13);
});

withAuth('E2 at 1099 the track shows and the wide picture is hidden; the same at 1024 and at 769 (which layout applies at 769)', async ({ page }) => {
  for (const width of [1099, 1024, 769]) {
    await open(page, width);
    expect(await display(page, 'svg.gv-wide'), 'wide at ' + width).toBe('none');
    expect(await display(page, 'svg.gv-narrow'), 'track at ' + width).not.toBe('none');
    await expect(page.locator('svg.gv-narrow [data-mark-stage]')).toHaveCount(13);
  }
});

withAuth('E3 in the page Escape closes the open panel and puts focus back on the gate link', async ({ page }) => {
  await open(page, 1100, { gate: 'definition-of-ready-rule' });
  await expect(page.locator('#gate-panel')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('#gate-panel')).toHaveCount(0);
  const focused = await page.evaluate(() => { const a = document.activeElement; return a && a.getAttribute ? a.getAttribute('data-gate') : null; });
  expect(focused).toBe('definition-of-ready-rule');
  const link = await page.locator('svg.gv-wide a.gv-gate[data-gate="definition-of-ready-rule"]').getAttribute('href');
  expect(link).toBe('/gates/work/j1?gate=definition-of-ready-rule#gate-panel');
});

withAuth('E4 at 390 the document does not scroll sideways, the track shows and every mark has its text', async ({ page }) => {
  await open(page, 390, { cycle: true });
  expect(await noSidewaysScroll(page), 'width 390').toBe(true);
  expect(await display(page, 'svg.gv-narrow')).not.toBe('none');
  const box = await page.locator('svg.gv-narrow').boundingBox();
  expect(box.width).toBeLessThanOrEqual(390);
  await expect(page.locator('svg.gv-narrow [data-mark-stage]')).toHaveCount(13);
});

withAuth('E5 at 320, 767, 768, 769 and 1024 the document does not scroll sideways; the list details sit under the check name up to 768 and beside it from 769', async ({ page }) => {
  for (const width of WIDTHS.concat([769])) {
    await open(page, width, { cycle: true });
    expect(await noSidewaysScroll(page), 'width ' + width).toBe(true);
    const meta = await display(page, '.ws-meta');
    expect(meta, 'details of a check at ' + width).toBe(width >= 769 ? 'inline' : 'block');
  }
});

withAuth('E6 at every width each state phrase in the visible picture is non-empty, inside the picture and not clipped', async ({ page }) => {
  for (const width of [320, 390, 768, 769, 1024, 1100]) {
    await open(page, width, { cycle: true });
    const wide = width >= 1100;
    const bad = await page.locator(wide ? 'svg.gv-wide' : 'svg.gv-narrow').evaluate((svg) => {
      const vb = svg.viewBox.baseVal;
      const out = [];
      svg.querySelectorAll('g.gv-mark text').forEach((t) => {
        const b = t.getBBox();
        const text = (t.textContent || '').trim();
        if (!text || b.width <= 0 || b.height <= 0 || b.x < vb.x - 0.5 || b.y < vb.y - 0.5 || b.x + b.width > vb.x + vb.width + 0.5 || b.y + b.height > vb.y + vb.height + 0.5) out.push({ text, x: b.x, y: b.y, w: b.width, h: b.height, vb: [vb.width, vb.height] });
      });
      return out;
    });
    expect(bad, 'width ' + width).toEqual([]);
    const count = await page.locator(wide ? 'svg.gv-wide g.gv-mark text' : 'svg.gv-narrow g.gv-mark text').count();
    expect(count, 'phrases at ' + width).toBe(13);
    const clipped = await page.locator('[data-ws-state]').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth || e.getBoundingClientRect().height <= 0).map((e) => e.textContent));
    expect(clipped, 'list phrases at ' + width).toEqual([]);
  }
});

withAuth('E7 the key is shown, and every gate link of the visible picture can be reached from the keyboard', async ({ page }) => {
  await open(page, 1100);
  await expect(page.locator('[data-mark-key] li')).toHaveCount(VOCABULARY.length);
  const links = page.locator('svg.gv-wide a.gv-gate');
  const n = await links.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    await links.nth(i).focus();
    const same = await links.nth(i).evaluate((e) => document.activeElement === e && e.tabIndex >= 0);
    expect(same, 'gate link ' + i).toBe(true);
  }
});

// ── Real routes of the running test server ───────────────────────────────────────────────────────────────────────────────────────────
withAuth('R1 the stage review page of a seeded journey holds the status link in its bar; the keyboard opens the real status page with both pictures', async ({ page }) => {
  const seeded = await seedApprovalJourney(page.request, { stage: 'discovery' });
  const response = await page.goto('/journey/' + seeded.journeyId + '/stage-review');
  expect(response.status()).toBe(200);
  const link = page.locator('nav.sn-bar a', { hasText: 'Status of this work' });
  await expect(link).toHaveCount(1);
  expect(await link.getAttribute('href')).toBe('/gates/work/' + encodeURIComponent(seeded.journeyId));
  await link.focus();
  await page.keyboard.press('Enter');
  await page.waitForURL('**/gates/work/' + seeded.journeyId);
  await expect(page.locator('h1')).toContainText('Work status');
  await expect(page.locator('svg.gv-wide')).toHaveCount(1);
  await expect(page.locator('svg.gv-narrow')).toHaveCount(1);
  await expect(page.locator('[data-mark-key] li')).toHaveCount(VOCABULARY.length);
});

withAuth('R2 the live session page of a seeded journey holds the status link in its bar', async ({ page }) => {
  const seeded = await seedApprovalJourney(page.request, { stage: 'discovery' });
  const response = await page.goto('/skills/discovery/sessions/' + seeded.sessionId + '/chat');
  expect(response.status()).toBe(200);
  const link = page.locator('nav.sn-bar a', { hasText: 'Status of this work' });
  await expect(link).toHaveCount(1);
  expect(await link.getAttribute('href')).toBe('/gates/work/' + encodeURIComponent(seeded.journeyId));
});

withAuth('R3 the real status page selects a gate, shows its panel with this work\'s results, and Escape returns to the work address', async ({ page }) => {
  const seeded = await seedApprovalJourney(page.request, { stage: 'discovery', completedStages: [{ skillName: 'discovery' }] });
  const base = '/gates/work/' + seeded.journeyId;
  const response = await page.goto(base + '?gate=definition-of-ready-rule#gate-panel');
  expect(response.status()).toBe(200);
  await expect(page.locator('#gate-panel')).toHaveCount(1);
  await expect(page.locator('[data-ws-gate-results="definition-of-ready"]')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('#gate-panel')).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe(base);
  const gone = await page.goto(base + '?gate=not-a-gate');
  expect(gone.status()).toBe(200);
  await expect(page.locator('body')).toContainText('Gate not found.');
  await expect(page.locator('#gate-panel')).toHaveCount(0);
});

withAuth('R4 the plain gates page has no mark and no key, and a journey that does not exist has no status page', async ({ page }) => {
  const response = await page.goto('/gates');
  expect(response.status()).toBe(200);
  await expect(page.locator('g.gv-mark')).toHaveCount(0);
  await expect(page.locator('[data-mark-key]')).toHaveCount(0);
  const missing = await page.goto('/gates/work/no-such-journey-id');
  expect(missing.status()).toBe(404);
});
