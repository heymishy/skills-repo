'use strict';

// gac-s13 -- the block `Declared by your organisation` and the `Declared guard` line in the gates view, in a real browser, at four widths (AC9, the
// layout-dependent criterion, classified at definition of ready as this automated spec with geometry assertions and a 2 pixel tolerance).
// Layout seam, the same as tests/e2e/gac-s18d-org-checks.spec.js: the page body is rendered with the real renderShell, renderGatesBody and
// buildSettingsView and served through page.route. Real-route cases (R1 to R3) drive the running server in test mode with the sign-in fixture; there
// the resolver answers not-read-test-mode, so they show the block and the guard line are absent (AC5) and the platform parts render.
// Located only by data-gv="declared-ci", data-gcr, data-gcr-row, data-gcr-cell, data-gcr-rejected, .gv-declared-guard and div.gv.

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
  settings: '[data-gv="settings"]', block: '[data-gv="declared-ci"]', table: '[data-gv="declared-ci"] [data-gcr="declared"]',
  row: '[data-gv="declared-ci"] [data-gcr-row]', cell: '[data-gv="declared-ci"] [data-gcr-cell]', rejected: '[data-gv="declared-ci"] [data-gcr-rejected]',
  guard: '.gv-declared-guard', container: 'div.gv', blocks: 'p, li, td, th, div, h2, h3, h4',
};
const LONG = 'w'.repeat(120);

const read = (rel) => fs.readFileSync(path.join(__dirname, '../..', rel), 'utf8').replace(/\r\n/g, '\n').replace(/^﻿/, '');

let html;
function pageHtml() {
  if (html) return html;
  const platform = loadPlatformFloors();
  const stages = ['discovery', 'benefit-metric', 'definition', 'test-plan', 'definition-of-ready'];
  const entries = Array.from({ length: 20 }, (_, i) => ({
    name: 'check-' + i + '-' + 'n'.repeat(60), workflowFile: '.github/workflows/' + 'f'.repeat(60) + i + '.yml', job: 'job-' + i + '-' + 'j'.repeat(80),
    guards: stages[i % 5], description: i === 0 ? LONG + LONG : 'description ' + i + ' ' + 'd'.repeat(120),
  }));
  const text = JSON.stringify({ schemaVersion: 2, note: 'Our note', thresholds: { acceptanceCriteriaMinimum: 4 }, ciChecks: entries }, null, 2) + '\n';
  const out = interpretTenantRules(text, platform.floors, platform.platformModes);
  const rejections = out.rejections.concat([{ setting: 'ciChecks[20].' + LONG, given: LONG + LONG, floor: null, reason: 'the entry ' + LONG }]);
  const resolved = {
    state: 'file', class: null, reason: null, hash: out.hash, schemaVersion: out.schemaVersion, settings: out.settings, floors: platform.floors,
    rejections, notRecognised: out.notRecognised, notices: out.notices, note: out.note, readAt: 1, appliedToVerdict: false, text,
    addedChecks: out.addedChecks, ciChecks: out.ciChecks,
  };
  const settings = buildSettingsView({ resolved, platform, hashRow: { hash: out.hash, recordedAt: '2026-12-19T10:00:00.000Z' } });
  const body = renderGatesBody(buildPicture(JSON.parse(read('governance/check-list.json'))), { notices: '', settings, rules: resolved });
  html = renderShell({ title: 'Gates', active: 'gates', user: { login: 'e2e-tester' }, bodyContent: body });
  return html;
}

async function open(page, width) {
  const body = pageHtml();
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.route('**/gates-declared-fixture', (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body }));
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width, height: 1000 });
  await page.goto('/gates-declared-fixture');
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

withAuth('E1 at 1024 and 768 the block holds twenty rows, is a table at 1024, and every cell is inside the container with nothing overflowing', async ({ page }) => {
  await open(page, 1024);
  await expect(page).toHaveTitle(/Gates/);
  expect(await page.locator(SEL.row).count(), 'twenty rows').toBe(20);
  await expect(page.locator(SEL.block)).toContainText('Declared by your organisation');
  await expect(page.locator(SEL.block)).toContainText('The platform did not run or check them');
  expect(await headerWidth(page), 'the header row shows above 768').toBeGreaterThan(10);
  const rs = await cellBoxes(page);
  rs.forEach((cells, i) => cells.forEach((c) => expect(Math.abs(c.top - cells[0].top), '1024 row ' + i).toBeLessThanOrEqual(TOLERANCE)));
  const container = await page.locator(SEL.container).first().evaluate((e) => { const b = e.getBoundingClientRect(); return { left: b.left, right: b.right }; });
  const cells = await page.locator(SEL.cell).evaluateAll((els) => els.map((e) => { const b = e.getBoundingClientRect(); return { left: b.left, right: b.right }; }));
  cells.forEach((c) => { expect(c.left).toBeGreaterThanOrEqual(container.left - TOLERANCE); expect(c.right).toBeLessThanOrEqual(container.right + TOLERANCE); });
  const t = await page.locator(SEL.table).evaluate((e) => ({ scrollWidth: e.scrollWidth, clientWidth: e.clientWidth }));
  expect(fits(t), 'table fits ' + JSON.stringify(t)).toBe(true);
  expect(fs.readFileSync(path.join(__dirname, '../../playwright.config.js'), 'utf8')).not.toContain('gac-s13');
});

withAuth('E2 at 768, 767 and 320 each row is stacked with its labels visible and the header row hidden', async ({ page }) => {
  for (const width of [768, 767, 320]) {
    await open(page, width);
    expect(await headerWidth(page), where(width) + ': header hidden').toBeLessThanOrEqual(1);
    const label = await page.locator(SEL.cell).first().locator('span').first().evaluate((e) => ({ text: e.textContent, width: e.getBoundingClientRect().width }));
    expect(label.text.length).toBeGreaterThan(1);
    expect(label.width, where(width) + ': the label shows').toBeGreaterThan(10);
    const rs = await cellBoxes(page);
    expect(rs.length).toBe(20);
    rs.forEach((cells, i) => { for (let k = 1; k < cells.length; k += 1) expect(cells[k].top, where(width) + ' row ' + i + ' value ' + k).toBeGreaterThanOrEqual(cells[k - 1].bottom - TOLERANCE); });
    const c = await page.locator(SEL.container).first().evaluate((e) => ({ scrollWidth: e.scrollWidth, clientWidth: e.clientWidth }));
    expect(fits(c), where(width) + ': container').toBe(true);
  }
});

withAuth('E3 the word declared is visible in every row at all four widths', async ({ page }) => {
  for (const width of WIDTHS) {
    await open(page, width);
    const labels = await page.locator(SEL.row).evaluateAll((rs) => rs.map((r) => {
      const el = Array.from(r.querySelectorAll('*')).find((e) => e.children.length === 0 && (e.textContent || '').trim() === 'declared');
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { width: b.width, height: b.height };
    }));
    expect(labels.length).toBe(20);
    labels.forEach((l, i) => { expect(l, where(width) + ' row ' + i + ' has the word').not.toBeNull(); expect(l.width, where(width) + ' row ' + i).toBeGreaterThan(10); expect(l.height).toBeGreaterThan(5); });
  }
});

withAuth('E4 the Declared guard line wraps inside its stage item, no sideways scroll, no block overflows, at every width', async ({ page }) => {
  for (const width of WIDTHS) {
    await open(page, width);
    expect(await noSidewaysScroll(page), where(width)).toBe(true);
    const guards = await page.locator(SEL.guard).evaluateAll((els) => els.map((e) => {
      const li = e.closest('li[id^="gates-stage-"]'); const b = e.getBoundingClientRect(); const p = li ? li.getBoundingClientRect() : null;
      return { text: (e.textContent || '').slice(0, 16), scrollWidth: e.scrollWidth, clientWidth: e.clientWidth, inside: !!p && b.left >= p.left - 2 && b.right <= p.right + 2 };
    }));
    expect(guards.length, 'twenty guard lines').toBe(20);
    guards.forEach((g) => { expect(g.text).toBe('Declared guard: '); expect(g.inside, where(width) + ': inside the stage item').toBe(true); expect(fits(g), where(width) + ': guard line').toBe(true); });
    const cells = await page.locator(SEL.cell).evaluateAll((els) => els.map((e) => ({ scrollWidth: e.scrollWidth, clientWidth: e.clientWidth, text: (e.textContent || '').slice(0, 20) })));
    expect(cells.length).toBe(80);
    cells.forEach((c) => expect(fits(c), where(width) + ': cell "' + c.text + '"').toBe(true));
    const rej = await page.locator(SEL.rejected).evaluateAll((els) => els.map((e) => ({ scrollWidth: e.scrollWidth, clientWidth: e.clientWidth })));
    expect(rej.length).toBeGreaterThanOrEqual(1);
    rej.forEach((c) => expect(fits(c), where(width) + ': rejected entry').toBe(true));
    const blocks = await page.locator(SEL.block).evaluate((root, sel) => [root].concat(Array.from(root.querySelectorAll(sel))).filter((e) => {
      const b = e.getBoundingClientRect();
      return !(b.width <= 1 && e.closest('thead'));
    }).map((e) => ({ tag: e.tagName.toLowerCase(), text: (e.textContent || '').trim().slice(0, 40), scrollWidth: e.scrollWidth, clientWidth: e.clientWidth })), SEL.blocks);
    blocks.forEach((b) => expect(fits(b), where(width) + ': ' + b.tag + ' "' + b.text + '"').toBe(true));
  }
});

withAuth('E5 the keyboard reaches the page in reading order with no trap: tab moves forward past the block', async ({ page }) => {
  await open(page, 1024);
  const seen = [];
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press('Tab');
    seen.push(await page.evaluate(() => { const a = document.activeElement; return a ? a.tagName + ':' + (a.textContent || '').trim().slice(0, 20) : 'none'; }));
  }
  expect(new Set(seen).size, 'focus moves on each press: ' + seen.join(' | ')).toBeGreaterThan(3);
  expect(seen[seen.length - 1]).not.toBe('BODY:');
  expect(await page.locator(SEL.block + ' [tabindex]').count(), 'the block adds no tab stop').toBe(0);
});

// ── Real routes (for the coverage ratchet): GET /gates on the running server in test mode with the sign-in fixture. ─────────────────────────────
withAuth('R1 the real gates view opens in test mode with the settings block and no declared block and no guard line', async ({ page }) => {
  const response = await page.goto('/gates');
  expect(response.status()).toBe(200);
  await expect(page.locator(SEL.settings)).toBeVisible();
  expect(await page.locator(SEL.block).count(), 'no declared block in test mode').toBe(0);
  expect(await page.locator(SEL.guard).count(), 'no guard line in test mode').toBe(0);
  await expect(page.locator('body')).not.toContainText('Declared by your organisation');
});

withAuth('R2 the platform parts of the real page are present with the block absent: the stage list and the check list', async ({ page }) => {
  await page.goto('/gates');
  const text = (await page.locator('body').innerText()).toLowerCase();
  expect(text).toContain('stages in order');
  expect(text).toContain('checks that apply across stages');
  expect(await page.locator('li[id^="gates-stage-"]').count()).toBeGreaterThanOrEqual(5);
  expect(await page.locator('body').innerHTML()).not.toContain('Declared guard');
});

withAuth('R3 the real page is the same on a second visit and holds no script from any declared field', async ({ page }) => {
  await page.goto('/gates');
  const first = await page.locator(SEL.settings).innerHTML();
  await page.goto('/gates');
  expect(await page.locator(SEL.settings).innerHTML()).toBe(first);
  expect(first).not.toContain('<script');
});
