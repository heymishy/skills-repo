'use strict';

// gac-s20 -- the recorded results page (GET /gates/results) in a real browser, at four widths. AC18 to AC21 are the layout-dependent
// criteria (CLAUDE.md B2): they can only be verified by a browser laying out CSS, so they are classified at definition of ready as this
// automated spec, with geometry assertions (a 2 pixel tolerance on block level elements). RISK-ACCEPT is not chosen.
//
// Test seam, the same as tests/e2e/gac-s10c4b-gates-settings-view.spec.js: the page body is rendered with the real renderShell and the
// module's own render functions, served through page.route('**/gates-results-fixture', ...), with plain require and no server change.
// Elements are located only by the hooks of gates-results.js: div.gr, data-gr="results", data-gr-row and data-gr-cell.

const { expect } = require('@playwright/test');
const { withAuth } = require('./fixtures/auth');
const { renderShell } = require('../../src/web-ui/utils/html-shell');
const results = require('../../src/web-ui/modules/gates-results');

const WIDTHS = [320, 767, 768, 1024];
const TOLERANCE = 2;
const PAGE_NAMES = ['list', 'rows'];
const SEL = { container: 'div.gr', table: '[data-gr="results"]', row: '[data-gr-row]', cell: '[data-gr-cell]', blocks: 'p, li, td, th, div, h1, h2' };
const LONG_HASH = 'ab'.repeat(32); // 64 characters, no break opportunity
const LONG_FEATURE = 'f'.repeat(60);
const T = '2026-12-19T10:00:00.000Z';

function resultRow(o) {
  return Object.assign({
    id: 'id', tenant_id: 't1', feature_slug: 'feature-one', story_id: 'gac-s20', stage: 'definition', check_id: 'H1-acceptance-criteria', result: 'pass', mode: 'warn',
    rule_version: 'v1', actor: 'e2e-tester', recorded_at: T, product_id: null, rule_file_hash: 'none', rule_file_state: 'no-file', applied_settings: null,
  }, o || {});
}
const FEATURES = [
  { feature_slug: 'feature-one', result_count: 6, last_recorded_at: T },
  { feature_slug: LONG_FEATURE, result_count: 2, last_recorded_at: '2026-12-18T10:00:00.000Z' },
  { feature_slug: 'feature-three', result_count: 1, last_recorded_at: '2026-12-01T10:00:00.000Z' },
];
const ROWS = [
  resultRow({ rule_file_state: 'file', rule_file_hash: LONG_HASH, story_id: null }),
  resultRow({ rule_file_hash: null, rule_file_state: null, recorded_at: '2026-12-18T10:00:00.000Z' }),
  resultRow({ rule_file_state: 'no-product', check_id: 'H2-given-when-then', result: 'fail', mode: 'block' }),
  resultRow({ rule_file_state: 'unreadable', stage: 'test-plan' }),
  resultRow({ rule_file_state: 'malformed', stage: 'discovery' }),
  resultRow({ rule_file_state: 'no-repository', stage: 'benefit-metric' }),
];

const built = {};
function pageHtml(name) {
  if (built[name]) return built[name];
  const body = name === 'list'
    ? results.renderFeatureList({ features: FEATURES, page: 1, hasNext: false })
    : results.renderFeatureRows({ feature: LONG_FEATURE, rows: ROWS, page: 1, hasNext: false });
  built[name] = renderShell({ title: 'Recorded check results', active: 'gates', user: { login: 'e2e-tester' }, crumbs: ['Gates', 'Recorded check results'], bodyContent: body });
  return built[name];
}

async function open(page, name, width) {
  const html = pageHtml(name);
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.route('**/gates-results-fixture', (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html }));
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width, height: 1000 });
  await page.goto('/gates-results-fixture');
}

const where = (width, name) => 'at ' + width + 'px on the ' + name + ' page';
const fits = (e) => e.scrollWidth <= e.clientWidth;
const noSidewaysScroll = (page) => page.evaluate(() => {
  const d = document.documentElement;
  return d.scrollWidth <= d.clientWidth && document.body.scrollWidth <= d.clientWidth;
});

// The boxes of the value cells of each result.
const cellBoxes = (page) => page.locator(SEL.row).evaluateAll((rows, sel) => rows.map((r) => Array.from(r.querySelectorAll(sel)).map((c) => {
  const b = c.getBoundingClientRect();
  return { top: b.top, bottom: b.bottom, left: b.left, right: b.right };
})), SEL.cell);

const headerWidth = (page) => page.locator(SEL.table + ' thead th').first().evaluate((e) => e.getBoundingClientRect().width);

withAuth('E1 at 1024 each result is one table row under a header row, with its cell tops aligned', async ({ page }) => {
  for (const name of PAGE_NAMES) {
    await open(page, name, 1024);
    expect(await headerWidth(page), where(1024, name) + ': the header row shows').toBeGreaterThan(10);
    const rows = await cellBoxes(page);
    expect(rows.length, where(1024, name)).toBeGreaterThan(0);
    // reviewer addition: above 768 the in-cell labels are visually hidden (header row carries the labels), so no label is drawn twice
    const labelWidths = await page.locator(SEL.row + " td > span:first-child").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
    expect(Math.max.apply(null, labelWidths), where(1024, name) + ": in-cell labels are hidden").toBeLessThanOrEqual(2);
    rows.forEach((cells, i) => {
      expect(cells.length, where(1024, name) + ' row ' + i).toBeGreaterThan(1);
      cells.forEach((c) => expect(Math.abs(c.top - cells[0].top), where(1024, name) + ' row ' + i + ': ' + JSON.stringify(cells)).toBeLessThanOrEqual(TOLERANCE));
    });
  }
});

withAuth('E2 at 768, 767 and 320 each result is stacked, each value is preceded by its label, and the header row is hidden', async ({ page }) => {
  for (const width of [768, 767, 320]) {
    for (const name of PAGE_NAMES) {
      await open(page, name, width);
      expect(await headerWidth(page), where(width, name) + ': the header row is hidden').toBeLessThanOrEqual(1);
      const label = await page.locator(SEL.cell).first().locator('span').first().evaluate((e) => ({ text: e.textContent, width: e.getBoundingClientRect().width }));
      expect(label.text.length, where(width, name) + ': a label is in the markup').toBeGreaterThan(1);
      expect(label.width, where(width, name) + ': the label shows').toBeGreaterThan(10);
      const rows = await cellBoxes(page);
      rows.forEach((cells, i) => {
        expect(cells[1].top, where(width, name) + ' row ' + i + ': the second value is under the first').toBeGreaterThanOrEqual(cells[0].bottom - TOLERANCE);
        cells.forEach((c) => expect(Math.abs(c.left - cells[0].left), where(width, name) + ' row ' + i + ' left edges').toBeLessThanOrEqual(TOLERANCE));
      });
    }
  }
});

withAuth('E3 at 1024, 768 and 767 the document does not scroll sideways; at 320 the page container does not', async ({ page }) => {
  for (const width of [1024, 768, 767]) {
    for (const name of PAGE_NAMES) {
      await open(page, name, width);
      expect(await noSidewaysScroll(page), where(width, name)).toBe(true);
    }
  }
  // AC20 at 320 is limited to the page's own container, not the whole document: the shell was never asserted at 320 (the same scope as
  // gac-s10c4b, accepted by the owner on 2026-12-19).
  for (const name of PAGE_NAMES) {
    await open(page, name, 320);
    const c = await page.locator(SEL.container).evaluate((e) => ({ scrollWidth: e.scrollWidth, clientWidth: e.clientWidth }));
    expect(c.clientWidth, where(320, name) + ': a container was found').toBeGreaterThan(0);
    expect(fits(c), where(320, name) + ': ' + JSON.stringify(c)).toBe(true);
  }
});

withAuth('E4 at every width no block level element in the container overflows', async ({ page }) => {
  for (const width of WIDTHS) {
    for (const name of PAGE_NAMES) {
      await open(page, name, width);
      const blocks = await page.locator(SEL.container).evaluate((root, sel) => [root].concat(Array.from(root.querySelectorAll(sel))).filter((e) => {
        const b = e.getBoundingClientRect();
        // A visually hidden element (the header row at 768 and below, clipped to one pixel on purpose) is meant to be larger than its box.
        return !(b.width <= 1 && e.closest('thead'));
      }).map((e) => ({ tag: e.tagName.toLowerCase(), text: (e.textContent || '').trim().slice(0, 40), scrollWidth: e.scrollWidth, clientWidth: e.clientWidth })), SEL.blocks);
      expect(blocks.length, where(width, name) + ': elements checked').toBeGreaterThanOrEqual(8);
      blocks.forEach((b) => expect(fits(b), where(width, name) + ': ' + b.tag + ' "' + b.text + '" ' + b.scrollWidth + ' > ' + b.clientWidth).toBe(true));
    }
  }
});

withAuth('E5 the fixture pages show the feature names as links and the older row label', async ({ page }) => {
  await open(page, 'list', 1024);
  await expect(page).toHaveTitle(/Recorded check results/);
  for (const f of FEATURES) await expect(page.locator('a[href="/gates/results?feature=' + encodeURIComponent(f.feature_slug) + '"]')).toHaveCount(1);
  await open(page, 'rows', 1024);
  await expect(page.locator(SEL.table)).toContainText('recorded before rule files existed');
  await expect(page.locator(SEL.table)).toContainText(LONG_HASH);
});
