'use strict';

// gac-s10c4b -- the gates view's settings block in a real browser, at four widths. AC9 to AC12 are the layout-dependent criteria:
// they can only be verified by a browser laying out CSS, so they are classified at definition of ready as this automated spec, with
// geometry assertions (a 2 pixel tolerance on block level elements) rather than a screenshot comparison (owner decision, E4 (b)).
//
// Test seam (owner decision D5, option A): the same as tests/e2e/gac-s2-gates-view.spec.js. The page body is rendered with the real
// renderShell and renderGatesBody, served through page.route('**/gates-fixture', ...), with plain require for the modules and no
// server change. The view is built with the real functions the route calls: buildSettingsView for view.settings and the render
// functions of gates-rule-notices.js for view.notices; the organisation's settings come from the real interpretTenantRules.
// Elements are located only by the hooks gac-s10c4a set: data-gv="settings", data-gv-row, data-gv-value, role="alert" and div.gv.

const fs = require('fs');
const path = require('path');
const { expect } = require('@playwright/test');
const { withAuth } = require('./fixtures/auth');
const { renderShell } = require('../../src/web-ui/utils/html-shell');
const { renderGatesBody } = require('../../src/web-ui/routes/gates');
const { buildPicture } = require('../../src/web-ui/modules/gates-picture');
const { buildSettingsView } = require('../../src/web-ui/modules/gates-settings');
const { renderStateNotice } = require('../../src/web-ui/modules/gates-rule-notices');
const { interpretTenantRules } = require('../../src/enforcement/tenant-rules');
const { loadPlatformFloors } = require('../../src/enforcement/platform-floors');

const WIDTHS = [320, 767, 768, 1024];
const TOLERANCE = 2;
const PAGE_NAMES = ['raised', 'raised-with-fault', 'malformed'];
const SEL = {
  settings: '[data-gv="settings"]',
  row: '[data-gv-row]',
  platform: '[data-gv-value="platform"]',
  organisation: '[data-gv-value="organisation"]',
  alert: '[role="alert"]',
  container: 'div.gv',
  blocks: 'p, li, td, th, div, h2, h3',
};
const LONG_HASH = 'ab'.repeat(32); // 64 characters, no break opportunity
const LONG_WORD = 'w'.repeat(200); // 200 characters, no break opportunity
const LONG_KEY = 'k'.repeat(120);
const RECORDED_AT = '2026-12-19T10:00:00.000Z';
// The wording of the platform's own floors fault, as loadPlatformFloors reports it when the file cannot be read.
const FLOORS_FAULT_TEXT = "the platform's own floors file could not be read; the last resort values 3, 3 and block are in force";

const read = (rel) => fs.readFileSync(path.join(__dirname, '../..', rel), 'utf8').replace(/\r\n/g, '\n').replace(/^﻿/, '');

// The three pages, built once from the real functions. A hand built `resolved` for page 3 is acceptable: the builder is under test, and
// gac-s10c4a's tests cover what the real resolver returns.
const built = {};
function pageHtml(name) {
  if (built[name]) return built[name];
  const platform = loadPlatformFloors();
  let resolved;
  let hashRow;
  let noticeHtml = '';
  if (name === 'malformed') {
    resolved = { state: 'malformed', reason: 'the file holds a duplicate key ' + LONG_WORD, settings: null, hash: 'd'.repeat(64) };
    hashRow = { hash: 'd'.repeat(64), recordedAt: RECORDED_AT };
    noticeHtml = renderStateNotice(resolved, '/products/p1');
  } else {
    const out = interpretTenantRules(read('tests/fixtures/gac-s10c-tenant-rules-raised.json'), platform.floors, platform.platformModes);
    resolved = {
      state: 'file', class: null, reason: null, hash: out.hash, schemaVersion: out.schemaVersion, settings: out.settings, floors: platform.floors,
      rejections: out.rejections, notRecognised: out.notRecognised, notices: out.notices, note: out.note, readAt: 1, appliedToVerdict: false,
    };
    hashRow = { hash: out.hash, recordedAt: RECORDED_AT };
    if (name === 'raised-with-fault') {
      platform.notices = [{ kind: 'floors-unreadable', text: FLOORS_FAULT_TEXT }];
      resolved.notRecognised = [LONG_KEY];
      hashRow = { hash: LONG_HASH, recordedAt: RECORDED_AT }; // differs from the hash in force, so the changed notice and both hashes show
    }
  }
  const settings = buildSettingsView({ resolved, platform, hashRow });
  const body = renderGatesBody(buildPicture(JSON.parse(read('governance/check-list.json'))), { notices: noticeHtml, settings });
  built[name] = renderShell({ title: 'Gates', active: 'gates', user: { login: 'e2e-tester' }, bodyContent: body });
  return built[name];
}

async function open(page, name, width) {
  const html = pageHtml(name);
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.route('**/gates-fixture', (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html }));
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width, height: 1000 });
  await page.goto('/gates-fixture');
}

// The comparisons, as the criteria state them. Every one uses the tolerance.
const sameRow = (first, second) => Math.abs(first.top - second.top) <= TOLERANCE && second.left > first.left;
const stacked = (first, second) => second.top >= first.bottom - TOLERANCE && Math.abs(first.left - second.left) <= TOLERANCE;
const fits = (e) => e.scrollWidth <= e.clientWidth;
const where = (width, name) => 'at ' + width + 'px on the ' + name + ' page';

async function rowRects(page) {
  return page.locator(SEL.row).evaluateAll((rows, sel) => rows.map((r) => {
    const pick = (b) => ({ top: b.top, bottom: b.bottom, left: b.left, right: b.right });
    return { platform: pick(r.querySelector(sel.platform).getBoundingClientRect()), organisation: pick(r.querySelector(sel.organisation).getBoundingClientRect()) };
  }), { platform: SEL.platform, organisation: SEL.organisation });
}

const noSidewaysScroll = (page) => page.evaluate(() => {
  const d = document.documentElement;
  return d.scrollWidth <= d.clientWidth && document.body.scrollWidth <= d.clientWidth;
});

// The scroll and client widths of every block level element inside the settings block and inside each alert block.
async function blockWidths(page) {
  return page.evaluate((sel) => {
    const roots = Array.from(document.querySelectorAll(sel.settings)).concat(Array.from(document.querySelectorAll(sel.alert)));
    const seen = new Set();
    const out = [];
    roots.forEach((root) => {
      [root].concat(Array.from(root.querySelectorAll(sel.blocks))).forEach((e) => {
        if (seen.has(e) || !e.matches(sel.blocks)) return;
        // A visually hidden element (the column headings at 768 pixels and below, clipped to one pixel on purpose) is meant to be larger than its box.
        const box = e.getBoundingClientRect();
        if (box.width <= 1 && e.closest('thead')) return;
        seen.add(e);
        out.push({ tag: e.tagName.toLowerCase(), text: (e.textContent || '').trim().slice(0, 40), scrollWidth: e.scrollWidth, clientWidth: e.clientWidth });
      });
    });
    return out;
  }, { settings: SEL.settings, alert: SEL.alert, blocks: SEL.blocks });
}

withAuth('E1 the real page body renders at four widths, with the settings block and the platform fault and notice blocks', async ({ page }) => {
  for (const width of WIDTHS) {
    for (const name of PAGE_NAMES) {
      const documents = [];
      page.on('request', (r) => { if (r.resourceType() === 'document') documents.push(r.url()); });
      await open(page, name, width);
      const at = where(width, name);
      expect(documents.length, at).toBeGreaterThan(0);
      documents.forEach((u) => expect(new URL(u).pathname, at).toBe('/gates-fixture'));
      await expect(page, at).toHaveTitle(/Gates/);
      await expect(page.locator(SEL.settings), at).toHaveCount(1);
      await expect(page.locator(SEL.row), at).toHaveCount(7);
      await expect(page.locator(SEL.organisation), at).toHaveCount(name === 'malformed' ? 0 : 7);
      if (name === 'raised-with-fault') await expect(page.locator(SEL.alert).filter({ hasText: FLOORS_FAULT_TEXT }), at).toHaveCount(1);
      if (name === 'malformed') await expect(page.locator(SEL.alert).filter({ hasText: 'Malformed' }), at).toHaveCount(1);
      page.removeAllListeners('request');
    }
  }
});

withAuth('E2 at 1024 the platform and organisation values of a setting sit on one row', async ({ page }) => {
  for (const name of ['raised', 'raised-with-fault']) {
    await open(page, name, 1024);
    const rows = await rowRects(page);
    expect(rows.length, where(1024, name)).toBe(7);
    rows.forEach((r, i) => expect(sameRow(r.platform, r.organisation), where(1024, name) + ', row ' + i + ': ' + JSON.stringify(r)).toBe(true));
  }
});

withAuth('E3 at 768, 767 and 320 the second value is stacked under the first in the same setting block', async ({ page }) => {
  for (const width of [768, 767, 320]) {
    for (const name of ['raised', 'raised-with-fault']) {
      await open(page, name, width);
      const rows = await rowRects(page);
      expect(rows.length, where(width, name)).toBe(7);
      rows.forEach((r, i) => expect(stacked(r.platform, r.organisation), where(width, name) + ', row ' + i + ': ' + JSON.stringify(r)).toBe(true));
    }
  }
});

withAuth('E4 the layout switches at the 768 pixel rule: the control for E2 and E3', async ({ page }) => {
  const first = {};
  for (const width of [767, 768, 1024]) {
    await open(page, 'raised', width);
    const [row] = await rowRects(page);
    first[width] = Math.abs(row.platform.top - row.organisation.top);
    const label = await page.locator(SEL.platform).first().locator('span').first().boundingBox();
    expect(await page.locator(SEL.platform).first().locator('span').first().textContent(), 'the text label is in the markup at ' + width).toBe('Platform:');
    if (width <= 768) expect(label.width, 'the label shows at ' + width).toBeGreaterThan(10);
    else expect(label.width, 'the label is visually hidden at ' + width).toBeLessThanOrEqual(1);
  }
  // The column headings are visually hidden when stacked (the row labels say the same) and shown as a table above 768.
  for (const [width, shown] of [[768, false], [1024, true]]) {
    await open(page, 'raised', width);
    const head = await page.locator(SEL.settings + ' thead th').first().boundingBox();
    expect(head.width > 10, 'the column headings ' + (shown ? 'show' : 'are hidden') + ' at ' + width).toBe(shown);
  }
  expect(first[767], 'stacked at 767').toBeGreaterThan(TOLERANCE);
  expect(first[768], 'stacked at 768').toBeGreaterThan(TOLERANCE);
  expect(first[1024], 'one row at 1024').toBeLessThanOrEqual(TOLERANCE);
});

withAuth('E5 at 1024, 768 and 767 the document does not scroll sideways', async ({ page }) => {
  for (const width of [1024, 768, 767]) {
    for (const name of PAGE_NAMES) {
      await open(page, name, width);
      expect(await noSidewaysScroll(page), where(width, name)).toBe(true);
    }
  }
});

withAuth('E6 at 320 the settings block container and each notice block do not scroll sideways', async ({ page }) => {
  // AC11 at 320 is deliberately limited to the settings block's container and the notice blocks, not the whole document: the existing
  // diagrams and legend were never asserted at 320, and asserting the whole document there is a separate later item (owner choice E4 (a)).
  for (const name of PAGE_NAMES) {
    await open(page, name, 320);
    const found = await page.evaluate((sel) => {
      const container = document.querySelector(sel.settings).closest(sel.container);
      return {
        container: { scrollWidth: container.scrollWidth, clientWidth: container.clientWidth },
        notices: Array.from(document.querySelectorAll(sel.alert)).map((e) => ({ scrollWidth: e.scrollWidth, clientWidth: e.clientWidth })),
      };
    }, { settings: SEL.settings, container: SEL.container, alert: SEL.alert });
    expect(found.container.clientWidth, where(320, name) + ': a container was found').toBeGreaterThan(0);
    expect(fits(found.container), where(320, name) + ': the container ' + JSON.stringify(found.container)).toBe(true);
    if (name !== 'raised') expect(found.notices.length, where(320, name) + ': a notice block was counted').toBeGreaterThan(0);
    found.notices.forEach((n) => expect(fits(n), where(320, name) + ': a notice block ' + JSON.stringify(n)).toBe(true));
  }
});

withAuth('E7 at every width no block level element in the settings block or a notice block overflows', async ({ page }) => {
  for (const width of WIDTHS) {
    for (const name of PAGE_NAMES) {
      await open(page, name, width);
      const blocks = await blockWidths(page);
      expect(blocks.length, where(width, name) + ': elements checked').toBeGreaterThanOrEqual(10);
      blocks.filter((b) => !fits(b)).forEach((b) => expect(fits(b), where(width, name) + ': ' + b.tag + ' "' + b.text + '" ' + b.scrollWidth + ' > ' + b.clientWidth).toBe(true));
    }
  }
});

withAuth('E8 long unbroken text wraps inside its box at 320 and 767', async ({ page }) => {
  for (const width of [320, 767]) {
    for (const [name, needle, root] of [['raised-with-fault', LONG_HASH, SEL.settings + ' p'], ['malformed', LONG_WORD, SEL.alert]]) {
      await open(page, name, width);
      const target = page.locator(root).filter({ hasText: needle }).first();
      await expect(target, where(width, name) + ': the long text is shown').toHaveCount(1);
      const found = await target.evaluate((e) => ({ scrollWidth: e.scrollWidth, clientWidth: e.clientWidth, right: e.getBoundingClientRect().right }));
      expect(fits(found), where(width, name) + ': ' + JSON.stringify(found)).toBe(true);
      expect(found.right, where(width, name) + ': right edge inside the viewport').toBeLessThanOrEqual(width + TOLERANCE);
    }
  }
});

module.exports = { WIDTHS, TOLERANCE, PAGE_NAMES, LONG_HASH, LONG_WORD, pageHtml, sameRow, stacked, fits };
