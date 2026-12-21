'use strict';

// gac-s19 -- the rule file text block of the gates view in a real browser, at four widths (AC9, the layout-dependent criterion,
// classified at definition of ready as this automated spec with geometry assertions and a 2 pixel tolerance). Same seam as
// tests/e2e/gac-s10c4b-gates-settings-view.spec.js: the page body is rendered with the real renderShell and renderGatesBody and served
// through page.route('**/gates-fixture', ...); no server change. Located only by data-gv="settings", data-gv="rule-text", pre and div.gv.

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
const SEL = { settings: '[data-gv="settings"]', block: '[data-gv="rule-text"]', pre: '[data-gv="rule-text"] pre', container: 'div.gv', blocks: 'p, li, td, th, div, h2, h3' };
const LONG_LINE = 'L'.repeat(400); // no break opportunity

const read = (rel) => fs.readFileSync(path.join(__dirname, '../..', rel), 'utf8').replace(/\r\n/g, '\n').replace(/^﻿/, '');

let html;
function pageHtml() {
  if (html) return html;
  const platform = loadPlatformFloors();
  const file = JSON.parse(read('tests/fixtures/gac-s10c-tenant-rules-raised.json'));
  file.note = LONG_LINE;
  const text = JSON.stringify(file, null, 2) + '\n';
  const out = interpretTenantRules(text, platform.floors, platform.platformModes);
  const resolved = {
    state: 'file', class: null, reason: null, hash: out.hash, schemaVersion: out.schemaVersion, settings: out.settings, floors: platform.floors,
    rejections: out.rejections, notRecognised: out.notRecognised, notices: out.notices, note: out.note, readAt: 1, appliedToVerdict: false, text,
  };
  const settings = buildSettingsView({ resolved, platform, hashRow: { hash: out.hash, recordedAt: '2026-12-19T10:00:00.000Z' } });
  const body = renderGatesBody(buildPicture(JSON.parse(read('governance/check-list.json'))), { notices: '', settings });
  html = renderShell({ title: 'Gates', active: 'gates', user: { login: 'e2e-tester' }, bodyContent: body });
  return html;
}

async function open(page, width) {
  const body = pageHtml();
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.route('**/gates-fixture', (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body }));
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width, height: 1000 });
  await page.goto('/gates-fixture');
  await page.evaluate((sel) => { document.querySelector(sel).open = true; }, SEL.block);
}

const where = (width) => 'at ' + width + 'px';
const noSidewaysScroll = (page) => page.evaluate(() => {
  const d = document.documentElement;
  return d.scrollWidth <= d.clientWidth && document.body.scrollWidth <= d.clientWidth;
});

withAuth('E1 the real page body renders with the text block, and the spec needs no server or config change', async ({ page }) => {
  const own = fs.readFileSync(__filename, 'utf8');
  expect(own).not.toMatch(/require\([^)]*(server\.js|playwright\.config)/);
  const documents = [];
  page.on('request', (r) => { if (r.resourceType() === 'document') documents.push(r.url()); });
  await open(page, 1024);
  expect(documents.length).toBeGreaterThan(0);
  documents.forEach((u) => expect(new URL(u).pathname).toBe('/gates-fixture'));
  await expect(page.locator(SEL.settings)).toHaveCount(1);
  await expect(page.locator(SEL.block)).toHaveCount(1);
  await expect(page.locator(SEL.pre)).toHaveCount(1);
});

withAuth('E2 at 1024 the page does not scroll sideways and the pre sits inside the container', async ({ page }) => {
  await open(page, 1024);
  expect(await noSidewaysScroll(page), where(1024)).toBe(true);
  const f = await page.evaluate((sel) => ({
    pre: document.querySelector(sel.pre).getBoundingClientRect().right,
    box: document.querySelector(sel.pre).closest(sel.container).getBoundingClientRect().right,
  }), SEL);
  expect(f.pre, where(1024)).toBeLessThanOrEqual(f.box + TOLERANCE);
});

withAuth('E3 at 768 and 767 the same, and the pre is not collapsed', async ({ page }) => {
  for (const width of [768, 767]) {
    await open(page, width);
    expect(await noSidewaysScroll(page), where(width)).toBe(true);
    const f = await page.evaluate((sel) => {
      const pre = document.querySelector(sel.pre);
      const r = pre.getBoundingClientRect();
      return { right: r.right, height: r.height, box: pre.closest(sel.container).getBoundingClientRect().right, line: parseFloat(getComputedStyle(pre).lineHeight) || parseFloat(getComputedStyle(pre).fontSize) };
    }, SEL);
    expect(f.right, where(width)).toBeLessThanOrEqual(f.box + TOLERANCE);
    expect(f.height, where(width)).toBeGreaterThanOrEqual(f.line);
  }
});

withAuth('E4 at 320 the settings block container and the pre are not wider than their parents', async ({ page }) => {
  // The whole document at 320 is deliberately not asserted (owner choice, as gac-s10c4b).
  await open(page, 320);
  const f = await page.evaluate((sel) => {
    const container = document.querySelector(sel.settings).closest(sel.container);
    const pre = document.querySelector(sel.pre);
    const parent = pre.parentElement.getBoundingClientRect();
    const box = pre.getBoundingClientRect();
    return { container: { scrollWidth: container.scrollWidth, clientWidth: container.clientWidth }, preRight: box.right, parentRight: parent.right, preWidth: box.width, parentWidth: parent.width };
  }, SEL);
  expect(f.container.clientWidth).toBeGreaterThan(0);
  expect(f.container.scrollWidth, JSON.stringify(f)).toBeLessThanOrEqual(f.container.clientWidth);
  expect(f.preRight, JSON.stringify(f)).toBeLessThanOrEqual(f.parentRight + TOLERANCE);
  expect(f.preWidth, JSON.stringify(f)).toBeLessThanOrEqual(f.parentWidth + TOLERANCE);
});

withAuth('E5 at every width no block level element in the settings block overflows, and the summary opens from the keyboard', async ({ page }) => {
  for (const width of WIDTHS) {
    await open(page, width);
    const bad = await page.evaluate((sel) => Array.from(document.querySelector(sel.settings).querySelectorAll(sel.blocks)).filter((e) => {
      const b = e.getBoundingClientRect();
      if (b.width <= 1 && e.closest('thead')) return false;
      return e.scrollWidth > e.clientWidth;
    }).map((e) => e.tagName.toLowerCase() + ' ' + e.scrollWidth + '>' + e.clientWidth), SEL);
    expect(bad, where(width)).toEqual([]);
    // Keyboard: close it, focus the summary and press Enter.
    await page.evaluate((sel) => { document.querySelector(sel).open = false; }, SEL.block);
    await page.locator(SEL.block + ' summary').focus();
    await expect(page.locator(SEL.block + ' summary'), where(width)).toBeFocused();
    await page.keyboard.press('Enter');
    expect(await page.evaluate((sel) => document.querySelector(sel).open, SEL.block), where(width)).toBe(true);
  }
});
