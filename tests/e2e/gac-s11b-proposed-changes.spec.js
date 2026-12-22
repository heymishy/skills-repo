'use strict';

// gac-s11b -- the block "Proposed changes (not in force)" of the gates view in a real browser. AC11 is the layout-dependent criterion
// (CLAUDE.md B2): it can only be verified by a browser laying out CSS, so it is classified at definition of ready as this automated spec,
// with geometry assertions at 320, 767, 768 and 1024 pixels (a 2 pixel tolerance on block level elements). RISK-ACCEPT is not chosen.
//
// Two kinds of case. E1 to E5: the block is rendered with the real module and the real shell from a made-up answer (the shape the adapter
// returns) and served through page.route, as tests/e2e/gac-s11a-rule-check.spec.js does. R1 to R4 (added for the browser suite's coverage
// ratchet): the browser opens the real gates page of the running test server for a product with a connected repository (seeded with the
// test-only endpoint), so the gates handler, the shaping module and the adapter run in the server process. The adapter is not wired in test
// mode, so the real page shows the block's own message that proposed changes could not be read; no network call is made.

const { expect } = require('@playwright/test');
const { withAuth } = require('./fixtures/auth');
const { getCsrfToken } = require('./fixtures/csrf');
const { renderShell } = require('../../src/web-ui/utils/html-shell');
const { loadPlatformFloors } = require('../../src/enforcement/platform-floors');
const blockModule = require('../../src/web-ui/modules/gates-proposals');

const WIDTHS = [320, 767, 768, 1024];
const TOLERANCE = 2;
const PLATFORM = loadPlatformFloors();
const LONG_TITLE = 'T'.repeat(200);
const LONG_LOGIN = 'l'.repeat(100);
const NOW = Date.parse('2026-12-22T10:00:00Z');
const SEL = {
  block: '[data-gpp="block"]', list: '[data-gpp="list"]', row: '[data-gpp="list"] [data-gpp-row]', cell: '[data-gpp-cell]',
  compare: '[data-gpc="compare"]', section: '[data-gpp-pr]', blocks: 'p, li, td, th, div, h2, h3, h4, label',
};

function headFile(i) {
  return JSON.stringify({
    schemaVersion: 2, note: 'Note ' + 'n'.repeat(60), thresholds: { acceptanceCriteriaMinimum: PLATFORM.floors.acceptanceCriteriaMinimum + (i % 3) },
    addedChecks: [{ name: 'check-' + i, stage: 'definition', type: 'text-present', text: ('t' + i).repeat(40), mode: 'warn', message: 'm'.repeat(80) }],
  });
}
function result() {
  const open = Array.from({ length: 10 }, (_, i) => ({
    number: 100 + i, title: i === 0 ? LONG_TITLE : 'A long proposed change to the rule file number ' + i + ' ' + 'word '.repeat(12), author: i === 0 ? LONG_LOGIN : 'author-' + i, draft: i % 4 === 0,
    approvedBy: i % 2 ? ['approver-one-' + i, 'approver-two-' + i] : [], changesRequestedBy: i % 3 === 0 ? [LONG_LOGIN] : [],
    head: { state: 'text', text: headFile(i) },
  }));
  return {
    outcome: 'list', readAt: NOW - 3 * 60000, fromCache: true, open, moreOpen: 2, uncheckedLarge: 1, unreadableRows: 0,
    merged: { kind: 'pr', committedDate: '2026-12-20T09:00:00Z', number: 90, title: LONG_TITLE, author: LONG_LOGIN, mergedBy: LONG_LOGIN, approvedBy: [], changesRequestedBy: [], file: { state: 'text', text: headFile(1) } },
  };
}
const IN_FORCE = { state: 'file', settings: { acceptanceCriteriaMinimum: 4, givenWhenThenMinimum: 4, modes: { discovery: 'warn' } }, hash: 'a'.repeat(64) };

let built = null;
function pageHtml() {
  if (built) return built;
  const block = blockModule.buildProposalsBlock({ result: result(), inForce: IN_FORCE, platform: PLATFORM, now: NOW });
  built = renderShell({ title: 'Gates', active: 'gates', user: { login: 'e2e-tester' }, crumbs: ['Gates'], bodyContent: '<div class="gv">' + block + '</div>' });
  return built;
}
async function open(page, width) {
  const html = pageHtml();
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.route('**/gates-proposals-fixture', (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html }));
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width, height: 1000 });
  await page.goto('/gates-proposals-fixture');
}
const where = (width) => 'at ' + width + 'px';
const fits = (e) => e.scrollWidth <= e.clientWidth;
const noSidewaysScroll = (page) => page.evaluate(() => { const d = document.documentElement; return d.scrollWidth <= d.clientWidth && document.body.scrollWidth <= d.clientWidth; });
const cellBoxes = (page) => page.locator(SEL.row).evaluateAll((rs, sel) => rs.map((r) => Array.from(r.querySelectorAll(sel)).map((c) => {
  const b = c.getBoundingClientRect();
  return { top: b.top, bottom: b.bottom, left: b.left, right: b.right };
})), SEL.cell);
const headerWidth = (page) => page.locator(SEL.list + ' thead th').first().evaluate((e) => e.getBoundingClientRect().width);

withAuth('E1 the block renders ten long rows through the real shell with its heading, summary table and comparisons', async ({ page }) => {
  await open(page, 1024);
  await expect(page.locator('h2', { hasText: 'Proposed changes (not in force)' })).toBeVisible();
  expect(await page.locator(SEL.row).count(), 'ten rows').toBe(10);
  expect(await page.locator(SEL.section).count(), 'ten pull request sections').toBe(10);
  expect(await page.locator(SEL.compare).count(), 'ten comparisons').toBe(10);
  await expect(page.locator(SEL.block)).toContainText('merged by the person who proposed it, with no approval recorded');
});

withAuth('E2 at 768, 767 and 320 each row is a block with its labels, stacked under one another, and the header row is hidden', async ({ page }) => {
  for (const width of [768, 767, 320]) {
    await open(page, width);
    expect(await headerWidth(page), where(width) + ': the header row is hidden').toBeLessThanOrEqual(1);
    const label = await page.locator(SEL.cell).first().locator('span').first().evaluate((e) => ({ text: e.textContent, width: e.getBoundingClientRect().width }));
    expect(label.text.length, where(width) + ': a label is in the markup').toBeGreaterThan(1);
    expect(label.width, where(width) + ': the label shows').toBeGreaterThan(10);
    const rows = await cellBoxes(page);
    expect(rows.length).toBe(10);
    rows.forEach((cells, i) => {
      expect(cells.length, 'row ' + i).toBeGreaterThan(2);
      for (let k = 1; k < cells.length; k += 1) expect(cells[k].top, where(width) + ' row ' + i + ': cell ' + k + ' is under cell ' + (k - 1)).toBeGreaterThanOrEqual(cells[k - 1].bottom - TOLERANCE);
      cells.forEach((c) => expect(Math.abs(c.left - cells[0].left), where(width) + ' row ' + i + ' left edges').toBeLessThanOrEqual(TOLERANCE));
    });
  }
});

withAuth('E3 at 1024 the list is a table whose cells share one row, with the in-cell labels hidden', async ({ page }) => {
  await open(page, 1024);
  expect(await headerWidth(page), 'the header row shows').toBeGreaterThan(10);
  const labelWidths = await page.locator(SEL.row + ' td > span:first-child').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
  expect(Math.max.apply(null, labelWidths), 'in-cell labels are hidden').toBeLessThanOrEqual(2);
  const rows = await cellBoxes(page);
  expect(rows.length).toBe(10);
  rows.forEach((cells, i) => cells.forEach((c) => expect(Math.abs(c.top - cells[0].top), 'row ' + i + ': ' + JSON.stringify(cells)).toBeLessThanOrEqual(TOLERANCE)));
});

withAuth('E4 the document does not scroll sideways at any width, and no block level element of the block overflows', async ({ page }) => {
  for (const width of WIDTHS) {
    await open(page, width);
    expect(await noSidewaysScroll(page), where(width)).toBe(true);
    const c = await page.locator(SEL.block).evaluate((e) => ({ scrollWidth: e.scrollWidth, clientWidth: e.clientWidth }));
    expect(c.clientWidth, where(width) + ': the block was found').toBeGreaterThan(0);
    expect(fits(c), where(width) + ': the block ' + JSON.stringify(c)).toBe(true);
    const blocks = await page.locator(SEL.block).evaluate((root, sel) => Array.from(root.querySelectorAll(sel)).filter((e) => {
      const b = e.getBoundingClientRect();
      return !(b.width <= 1 && e.closest('thead'));
    }).map((e) => ({ tag: e.tagName.toLowerCase(), text: (e.textContent || '').trim().slice(0, 40), scrollWidth: e.scrollWidth, clientWidth: e.clientWidth })), SEL.blocks);
    expect(blocks.length, where(width) + ': elements checked').toBeGreaterThanOrEqual(10);
    blocks.forEach((b) => expect(fits(b), where(width) + ': ' + b.tag + ' "' + b.text + '" ' + b.scrollWidth + ' > ' + b.clientWidth).toBe(true));
  }
});

withAuth('E5 a 200 character unbroken title and a 100 character login wrap inside their cells at every width', async ({ page }) => {
  for (const width of WIDTHS) {
    await open(page, width);
    const cells = await page.locator(SEL.row + ' ' + SEL.cell).evaluateAll((els) => els.map((e) => ({ scrollWidth: e.scrollWidth, clientWidth: e.clientWidth, text: (e.textContent || '').slice(0, 20) })));
    expect(cells.length, where(width)).toBeGreaterThan(0);
    cells.forEach((c) => expect(fits(c), where(width) + ': cell "' + c.text + '" ' + c.scrollWidth + ' > ' + c.clientWidth).toBe(true));
    const heads = await page.locator(SEL.row + ' th[scope="row"]').evaluateAll((els) => els.map((e) => ({ scrollWidth: e.scrollWidth, clientWidth: e.clientWidth })));
    heads.forEach((h) => expect(fits(h), where(width) + ': row header ' + JSON.stringify(h)).toBe(true));
  }
});

// ── Real routes (added for the coverage ratchet): the running test server, the sign-in fixture and a seeded product. ────────────────────
async function seedProduct(page) {
  const name = 'gac-s11b-' + Date.now();
  const draft = await page.request.post('/products/new', { data: { name, description: 'gac-s11b E2E fixture product.' }, headers: { 'Content-Type': 'application/json' } });
  expect(draft.status(), 'product draft').toBe(200);
  const csrf = await getCsrfToken(page.request, '/products/new', 'products/new page');
  const confirm = await page.request.post('/products/confirm', { form: { name, description: 'gac-s11b E2E fixture product.', _csrf: csrf }, maxRedirects: 0 });
  expect(confirm.status(), 'product confirm redirects').toBe(302);
  const productId = confirm.headers()['location'].split('/products/')[1];
  const seeded = await page.request.post('/test/seed-product-repo', { data: { productId }, headers: { 'Content-Type': 'application/json' } });
  expect(seeded.status(), 'repository seed').toBe(200);
  return productId;
}

withAuth('R1 the real gates page of a product with a connected repository shows the block, and says proposed changes could not be read when the adapter is not wired', async ({ page }) => {
  await seedProduct(page);
  // The test database's product ids are not UUIDs, so the view's own product choice (the first product with a connected repository) is used.
  const response = await page.goto('/gates');
  expect(response.status()).toBe(200);
  await expect(page.locator('h2', { hasText: 'Proposed changes (not in force)' })).toBeVisible();
  await expect(page.locator(SEL.block)).toContainText('could not be read');
  await expect(page.locator('body')).toContainText('Two loops, and the gates recorded on them');
});

withAuth('R2 the block says GitHub records the approval and the platform enforces nothing', async ({ page }) => {
  await seedProduct(page);
  await page.goto('/gates');
  await expect(page.locator(SEL.block)).toContainText('enforces nothing');
});

withAuth('R3 a product that is not in this organisation is a plain 404 and no block is shown', async ({ page }) => {
  const response = await page.goto('/gates?product=99999999-9999-4999-8999-999999999999');
  expect(response.status()).toBe(404);
  expect(await page.content()).not.toContain('Proposed changes (not in force)');
});

withAuth('R4 the gates page with no product chosen still opens, and the block is shown only for a product with a connected repository', async ({ page }) => {
  const response = await page.goto('/gates');
  expect(response.status()).toBe(200);
  await expect(page.locator('body')).toContainText('Two loops, and the gates recorded on them');
  await seedProduct(page);
  await page.goto('/gates');
  expect(await page.locator(SEL.block).count()).toBe(1);
});
