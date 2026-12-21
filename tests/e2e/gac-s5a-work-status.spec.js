'use strict';

// gac-s5a -- the status page of one piece of work in a real browser, at five widths. AC11 depends on how a browser lays out CSS, so it is
// classified at definition of ready as this automated spec: geometry and text checks (no screenshot baselines), as for gac-s10c4b.
//
// Test seam (the same as tests/e2e/gac-s2-gates-view.spec.js): the page body is the real renderWorkStatus output for made-up journey
// and rows, inside the real renderShell, served through page.route('**/work-fixture', ...), so no server route or seed is added.
// The made-up piece of work has a long feature slug, 10 checks in a stage and two stories.

const { expect } = require('@playwright/test');
const { withAuth } = require('./fixtures/auth');
const fs = require('fs');
const path = require('path');
const { renderShell } = require('../../src/web-ui/utils/html-shell');
const { buildPicture } = require('../../src/web-ui/modules/gates-picture');
const { buildWorkStatus, renderWorkStatus } = require('../../src/web-ui/modules/work-status');

const WIDTHS = [390, 767, 768, 769, 1100];
const LONG_SLUG = 'a-very-long-feature-slug-with-no-break-opportunity-' + 'x'.repeat(120);
const STAGE_KEYS = ['discovery', 'benefit-metric', 'definition', 'review', 'test-plan', 'definition-of-ready'];

const realList = () => JSON.parse(fs.readFileSync(path.join(__dirname, '../../governance/check-list.json'), 'utf8'));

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
  const names = Array.from({ length: 10 }, (_, n) => 'a-made-up-check-with-a-fairly-long-name-' + (n + 1));
  ['s1', 's2'].forEach((story) => names.forEach((n, k) => rows.push(row('definition', story, n, k === 3 && story === 's2' ? 'fail' : 'pass', 'warn', i++))));
  names.slice(0, 3).forEach((n) => rows.push(row('discovery', null, n, 'pass', 'warn', i++)));
  names.slice(0, 3).forEach((n, k) => rows.push(row('definition-of-ready', 's1', n, k === 0 ? 'fail' : 'not-run', 'block', i++)));
  return rows;
}

function madeUpJourney() {
  return {
    journeyId: 'j1', featureSlug: LONG_SLUG, tenantId: 't1', ownerId: null, activeSkill: 'test-plan', complete: false,
    completedStages: ['discovery', 'definition', 'review', 'definition-of-ready'].map((s) => ({ skillName: s, artefactPath: 'x', completedAt: '2026-12-20T10:00:00.000Z' })),
  };
}

async function open(page, width) {
  const status = buildWorkStatus({ picture: buildPicture(realList(), []), journey: madeUpJourney(), rows: madeUpRows() });
  const html = renderShell({ title: 'Work status', active: 'gates', user: { login: 'e2e-tester' }, bodyContent: renderWorkStatus(status) });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.route('**/work-fixture', (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html }));
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width, height: 1000 });
  await page.goto('/work-fixture');
}

const noSidewaysScroll = (page) => page.evaluate(() => {
  const d = document.documentElement;
  return d.scrollWidth <= d.clientWidth && document.body.scrollWidth <= d.clientWidth;
});

withAuth('E1 at 390 the document does not scroll sideways, and the page lists all 13 stages', async ({ page }) => {
  await open(page, 390);
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('ol.ws-stages > li[data-stage]')).toHaveCount(13);
  expect(await noSidewaysScroll(page), 'width 390').toBe(true);
});

withAuth('E2 at 767 the document does not scroll sideways', async ({ page }) => {
  await open(page, 767);
  expect(await noSidewaysScroll(page), 'width 767').toBe(true);
});

withAuth('E3 at 768 the document does not scroll sideways and the list order matches the DOM order', async ({ page }) => {
  await open(page, 768);
  expect(await noSidewaysScroll(page), 'width 768').toBe(true);
  const keys = await page.locator('ol.ws-stages > li[data-stage]').evaluateAll((els) => els.map((e) => e.getAttribute('data-stage')));
  expect(keys.slice(0, 6)).toEqual(STAGE_KEYS);
  const tops = await page.locator('ol.ws-stages > li[data-stage]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
  tops.forEach((t, i) => { if (i) expect(t, 'item ' + i + ' sits below item ' + (i - 1)).toBeGreaterThan(tops[i - 1]); });
});

withAuth('E4 at 769 the document does not scroll sideways', async ({ page }) => {
  await open(page, 769);
  expect(await noSidewaysScroll(page), 'width 769').toBe(true);
});

withAuth('E5 at 1100 the document does not scroll sideways and the made-up stage shows its 20 checks', async ({ page }) => {
  await open(page, 1100);
  expect(await noSidewaysScroll(page), 'width 1100').toBe(true);
  await expect(page.locator('li[data-stage="definition"] [data-ws-check]')).toHaveCount(20);
  await expect(page.locator('li[data-stage="definition"] [data-ws-block]')).toHaveCount(2);
});

withAuth('E6 at every width no state phrase is clipped and each has height', async ({ page }) => {
  for (const width of WIDTHS) {
    await open(page, width);
    const bad = await page.locator('[data-ws-state]').evaluateAll((els) => els.map((e, i) => {
      const r = e.getBoundingClientRect();
      return { i, text: e.textContent, clipped: e.scrollWidth > e.clientWidth, height: r.height };
    }).filter((x) => x.clipped || x.height <= 0));
    expect(bad, 'width ' + width).toEqual([]);
    const names = await page.locator('[data-ws-check-name]').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
    expect(names, 'check names at ' + width).toEqual([]);
  }
});
