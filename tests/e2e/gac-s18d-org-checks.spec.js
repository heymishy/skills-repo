'use strict';

// gac-s18d -- the block of an organisation's added checks in the settings block of the gates view, in a real browser, at four widths (AC7, the
// layout-dependent criterion, classified at definition of ready as this automated spec with geometry assertions and a 2 pixel tolerance).
// Layout seam, the same as tests/e2e/gac-s19-rule-text-view.spec.js: the page body is rendered with the real renderShell, renderGatesBody and
// buildSettingsView and served through page.route; no server or config change. Real-route cases (R1 to R3, added for the coverage ratchet) drive
// the running server in test mode with the sign-in fixture. In test mode the resolver answers not-read-test-mode, so those cases show the block
// is absent there (AC3) and that the settings block and the platform parts render; the block's own rows are covered by the layout cases and the Node test.
// Located only by data-gv="org-checks", data-gcr, data-gcr-row, data-gcr-cell, data-gcr-rejected and div.gv.

const fs = require('fs');
const path = require('path');
const { expect } = require('@playwright/test');
const { withAuth } = require('./fixtures/auth');
const { renderShell } = require('../../src/web-ui/utils/html-shell');
const { renderGatesBody } = require('../../src/web-ui/routes/gates');
const { buildPicture } = require('../../src/web-ui/modules/gates-picture');
const { buildSettingsView } = require('../../src/web-ui/modules/gates-settings');
const { interpretTenantRules } = require('../../src/enforcement/tenant-rules');
const { loadPlatformFloors } = require('../../src/enforcement/platform-floors');

const WIDTHS = [320, 767, 768, 1024];
const TOLERANCE = 2;
const SEL = {
  settings: '[data-gv="settings"]', block: '[data-gv="org-checks"]', table: '[data-gv="org-checks"] [data-gcr="added"]',
  row: '[data-gv="org-checks"] [data-gcr-row]', cell: '[data-gv="org-checks"] [data-gcr-cell]', rejected: '[data-gv="org-checks"] [data-gcr-rejected]',
  container: 'div.gv', blocks: 'p, li, td, th, div, h2, h3, h4',
};
const LONG = 'w'.repeat(120);
const MESSAGE = 'm'.repeat(200);

const read = (rel) => fs.readFileSync(path.join(__dirname, '../..', rel), 'utf8').replace(/\r\n/g, '\n').replace(/^﻿/, '');

let html;
function pageHtml() {
  if (html) return html;
  const platform = loadPlatformFloors();
  const entries = Array.from({ length: 10 }, (_, i) => ({
    name: 'check-' + i + '-' + 'n'.repeat(20), stage: 'definition', type: ['heading-present', 'text-present', 'text-absent', 'field-filled'][i % 4],
    text: i === 0 ? LONG : 'looks for ' + i + ' ' + 't'.repeat(60), mode: i % 2 ? 'block' : 'warn', message: i === 0 ? MESSAGE : 'message ' + i + ' ' + 'x'.repeat(100),
  }));
  entries.push({ name: 'bad-one', stage: 'definition', type: 'regex', text: 'x' });
  const text = JSON.stringify({ schemaVersion: 2, note: 'Our note', thresholds: { acceptanceCriteriaMinimum: 4 }, addedChecks: entries, [LONG]: 1 }, null, 2) + '\n';
  const out = interpretTenantRules(text, platform.floors, platform.platformModes);
  const rejections = out.rejections.concat([{ setting: 'addedChecks[11].' + LONG, given: LONG + LONG, floor: null, reason: 'the entry ' + MESSAGE }]);
  const resolved = {
    state: 'file', class: null, reason: null, hash: out.hash, schemaVersion: out.schemaVersion, settings: out.settings, floors: platform.floors,
    rejections, notRecognised: out.notRecognised, notices: out.notices, note: out.note, readAt: 1, appliedToVerdict: false, text,
    addedChecks: out.addedChecks, ciChecks: out.ciChecks,
  };
  const settings = buildSettingsView({ resolved, platform, hashRow: { hash: out.hash, recordedAt: '2026-12-19T10:00:00.000Z' } });
  const body = renderGatesBody(buildPicture(JSON.parse(read('governance/check-list.json'))), { notices: '', settings });
  html = renderShell({ title: 'Gates', active: 'gates', user: { login: 'e2e-tester' }, bodyContent: body });
  return html;
}

async function open(page, width) {
  const body = pageHtml();
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.route('**/gates-org-fixture', (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body }));
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width, height: 1000 });
  await page.goto('/gates-org-fixture');
}

const where = (width) => 'at ' + width + 'px';
const fits = (e) => e.scrollWidth <= e.clientWidth + TOLERANCE;
const noSidewaysScroll = (page) => page.evaluate(() => {
  const d = document.documentElement;
  return d.scrollWidth <= d.clientWidth && document.body.scrollWidth <= d.clientWidth;
});
const cellBoxes = (page) => page.locator(SEL.row).evaluateAll((rs) => rs.map((r) => Array.from(r.querySelectorAll('[data-gcr-cell]')).map((c) => {
  const b = c.getBoundingClientRect();
  return { top: b.top, bottom: b.bottom, left: b.left, right: b.right };
})));
const headerWidth = (page) => page.locator(SEL.table + ' thead th').first().evaluate((e) => e.getBoundingClientRect().width);

withAuth('E1 the real page body renders with the block, ten rows, the rejected entries and the fixed sentences, and the spec needs no server or config change', async ({ page }) => {
  await open(page, 1024);
  await expect(page).toHaveTitle(/Gates/);
  expect(await page.locator(SEL.row).count(), 'ten rows').toBe(10);
  expect(await page.locator(SEL.rejected).count(), 'two rejected entries').toBe(2);
  await expect(page.locator(SEL.block)).toContainText("Your organisation's checks");
  await expect(page.locator(SEL.block)).toContainText('did not run when the stage was confirmed');
  await expect(page.locator(SEL.block)).toContainText("organisation's check");
  expect(fs.readFileSync(path.join(__dirname, '../../playwright.config.js'), 'utf8')).not.toContain('gac-s18d');
});

withAuth('E2 at 320 each row is a block, its values are stacked under one another with their labels visible, and the header row is hidden', async ({ page }) => {
  for (const width of [320]) {
    await open(page, width);
    expect(await headerWidth(page), where(width) + ': header hidden').toBeLessThanOrEqual(1);
    const label = await page.locator(SEL.cell).first().locator('span').first().evaluate((e) => ({ text: e.textContent, width: e.getBoundingClientRect().width }));
    expect(label.text.length).toBeGreaterThan(1);
    expect(label.width, where(width) + ': the label shows').toBeGreaterThan(10);
    const rs = await cellBoxes(page);
    expect(rs.length).toBe(10);
    rs.forEach((cells, i) => {
      expect(cells.length, 'row ' + i).toBe(5);
      for (let k = 1; k < cells.length; k += 1) expect(cells[k].top, where(width) + ' row ' + i + ': value ' + k + ' under value ' + (k - 1)).toBeGreaterThanOrEqual(cells[k - 1].bottom - TOLERANCE);
    });
  }
});

withAuth('E3 at 767 the same', async ({ page }) => {
  await open(page, 767);
  expect(await headerWidth(page)).toBeLessThanOrEqual(1);
  const rs = await cellBoxes(page);
  expect(rs.length).toBe(10);
  rs.forEach((cells, i) => { for (let k = 1; k < cells.length; k += 1) expect(cells[k].top, 'row ' + i + ' value ' + k).toBeGreaterThanOrEqual(cells[k - 1].bottom - TOLERANCE); });
});

withAuth('E4 at 768 the rows are stacked, and at 1024 they are a table whose value columns share one row with nothing overflowing', async ({ page }) => {
  await open(page, 768);
  expect(await headerWidth(page), 'stacked at 768: header hidden').toBeLessThanOrEqual(1);
  let rs = await cellBoxes(page);
  rs.forEach((cells, i) => { for (let k = 1; k < cells.length; k += 1) expect(cells[k].top, '768 row ' + i + ' value ' + k).toBeGreaterThanOrEqual(cells[k - 1].bottom - TOLERANCE); });
  await open(page, 1024);
  expect(await headerWidth(page), 'the header row shows above 768').toBeGreaterThan(10);
  const labelWidths = await page.locator(SEL.cell + ' > span:first-child').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
  expect(Math.max.apply(null, labelWidths), 'in-cell labels hidden').toBeLessThanOrEqual(2);
  rs = await cellBoxes(page);
  expect(rs.length).toBe(10);
  rs.forEach((cells, i) => cells.forEach((c) => expect(Math.abs(c.top - cells[0].top), '1024 row ' + i).toBeLessThanOrEqual(TOLERANCE)));
  const t = await page.locator(SEL.table).evaluate((e) => ({ scrollWidth: e.scrollWidth, clientWidth: e.clientWidth }));
  expect(fits(t), 'table fits ' + JSON.stringify(t)).toBe(true);
});

withAuth('E5 long unbroken text and message wrap inside their cells, no block level element overflows and the page does not scroll sideways, at every width', async ({ page }) => {
  for (const width of WIDTHS) {
    await open(page, width);
    expect(await noSidewaysScroll(page), where(width)).toBe(true);
    const cells = await page.locator(SEL.cell).evaluateAll((els) => els.map((e) => ({ scrollWidth: e.scrollWidth, clientWidth: e.clientWidth, text: (e.textContent || '').slice(0, 20) })));
    expect(cells.length).toBe(50);
    cells.forEach((c) => expect(fits(c), where(width) + ': cell "' + c.text + '" ' + c.scrollWidth + ' > ' + c.clientWidth).toBe(true));
    const rej = await page.locator(SEL.rejected).evaluateAll((els) => els.map((e) => ({ scrollWidth: e.scrollWidth, clientWidth: e.clientWidth })));
    rej.forEach((c) => expect(fits(c), where(width) + ': rejected entry').toBe(true));
    const blocks = await page.locator(SEL.block).evaluate((root, sel) => [root].concat(Array.from(root.querySelectorAll(sel))).filter((e) => {
      const b = e.getBoundingClientRect();
      return !(b.width <= 1 && e.closest('thead'));
    }).map((e) => ({ tag: e.tagName.toLowerCase(), text: (e.textContent || '').trim().slice(0, 40), scrollWidth: e.scrollWidth, clientWidth: e.clientWidth })), SEL.blocks);
    expect(blocks.length).toBeGreaterThanOrEqual(10);
    blocks.forEach((b) => expect(fits(b), where(width) + ': ' + b.tag + ' "' + b.text + '" ' + b.scrollWidth + ' > ' + b.clientWidth).toBe(true));
    const c = await page.locator(SEL.container).first().evaluate((e) => ({ scrollWidth: e.scrollWidth, clientWidth: e.clientWidth }));
    expect(fits(c), where(width) + ': container').toBe(true);
  }
});

// ── Real routes (added for the coverage ratchet): the browser drives GET /gates on the running server in test mode with the sign-in fixture, so
// the handler, the settings block builder, the new module and the filtered rejection list run in the server process. ─────────────────────────
withAuth('R1 the real gates view opens in test mode with the settings block and no block of added checks', async ({ page }) => {
  const response = await page.goto('/gates');
  expect(response.status()).toBe(200);
  await expect(page.locator(SEL.settings)).toBeVisible();
  expect(await page.locator(SEL.block).count(), 'no block of added checks in test mode').toBe(0);
  await expect(page.locator('body')).not.toContainText('Rejected entries');
  await expect(page.locator('body')).not.toContainText('did not run when the stage was confirmed');
});

withAuth('R2 the platform parts of the real page are present with the block absent: the stage list and the check list', async ({ page }) => {
  await page.goto('/gates');
  const text = (await page.locator('body').innerText()).toLowerCase();
  expect(text).toContain('checks that apply across stages');
  expect(text).toContain('gates with no place on either loop');
  expect(await page.locator('body').innerHTML()).not.toContain('org-check:');
});

withAuth('R3 the real page holds no script or markup from any added check field and is the same on a second visit', async ({ page }) => {
  await page.goto('/gates');
  const first = await page.locator(SEL.settings).innerHTML();
  await page.goto('/gates');
  expect(await page.locator(SEL.settings).innerHTML()).toBe(first);
  expect(first).not.toContain('<script');
});
