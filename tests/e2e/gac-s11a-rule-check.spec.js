'use strict';

// gac-s11a -- the proposed rule file check (GET and POST /gates/rules/check) in a real browser, at four widths. AC9 is the layout-dependent
// criterion (CLAUDE.md B2): it can only be verified by a browser laying out CSS, so it is classified at definition of ready as this
// automated spec, with geometry assertions (a 2 pixel tolerance on block level elements). RISK-ACCEPT is not chosen.
//
// Test seam, the same as tests/e2e/gac-s19-rule-text-view.spec.js and gac-s20-results-list.spec.js: the page body is rendered with the real
// renderShell and the module's own render functions (the real reader supplies the proposal), served through page.route, with plain
// require and no server change. Elements are located only by the hooks of the modules: div.gpc, data-gpc, data-gpc-row, data-gpc-value,
// data-gcr, data-gcr-row and data-gcr-cell.

const { expect } = require('@playwright/test');
const { withAuth } = require('./fixtures/auth');
const { renderShell } = require('../../src/web-ui/utils/html-shell');
const { interpretTenantRules } = require('../../src/enforcement/tenant-rules');
const { loadPlatformFloors } = require('../../src/enforcement/platform-floors');
const proposal = require('../../src/web-ui/modules/gates-proposal');
const rows = require('../../src/web-ui/modules/gates-check-rows');

const WIDTHS = [320, 767, 768, 1024];
const TOLERANCE = 2;
const PAGE_NAMES = ['form', 'result', 'long'];
const SEL = {
  container: 'div.gpc', compare: '[data-gpc="compare"]', row: '[data-gpc-row]', value: '[data-gpc-value]',
  added: '[data-gcr="added"]', addedRow: '[data-gcr="added"] [data-gcr-row]', addedCell: '[data-gcr-cell]',
  blocks: 'p, li, td, th, div, h1, h2, h3, label',
};
const LONG = 'w'.repeat(200);
const PLATFORM = loadPlatformFloors();

function addedEntry(i) {
  return { name: 'check-' + i, stage: 'definition', type: 'text-present', text: ('t' + i).repeat(60), mode: 'block', message: ('m' + i).repeat(100) };
}
const RESULT_FILE = JSON.stringify({
  schemaVersion: 2, note: 'Our note ' + 'n'.repeat(80), thresholds: { acceptanceCriteriaMinimum: 1, givenWhenThenMinimum: 5 }, modes: { 'definition-of-ready': 'warn', discovery: 'block' },
  addedChecks: Array.from({ length: 10 }, (_, i) => addedEntry(i)).concat([{ name: 'bad', stage: 'nowhere', type: 'regex', text: 'x' }]),
  ciChecks: [{ name: 'build-job', workflowFile: '.github/workflows/' + 'f'.repeat(60) + '.yml', job: 'j'.repeat(80), guards: 'definition-of-ready', description: 'd'.repeat(150) }],
  [LONG]: 1,
});

function view(text, inForce) {
  const proposed = interpretTenantRules(text, PLATFORM.floors, PLATFORM.platformModes);
  return proposal.buildProposalView({ platform: PLATFORM, inForce, proposed });
}
const IN_FORCE = { state: 'file', settings: { acceptanceCriteriaMinimum: 4, givenWhenThenMinimum: 4, modes: { discovery: 'warn', 'benefit-metric': 'warn', definition: 'warn', 'test-plan': 'warn', 'definition-of-ready': 'block' } } };

const built = {};
function pageHtml(name) {
  if (built[name]) return built[name];
  const csrfHtml = '<input type="hidden" name="_csrf" value="abc">';
  let body;
  if (name === 'form') body = proposal.renderCheckPage({ csrfHtml, productId: '11111111-1111-4111-8111-111111111111', text: '', view: '' });
  else if (name === 'result') body = proposal.renderCheckPage({ csrfHtml, productId: '11111111-1111-4111-8111-111111111111', text: RESULT_FILE, view: view(RESULT_FILE, IN_FORCE) });
  else {
    const extra = rows.renderAddedCheckRows([{ name: LONG, stage: 'definition', type: 'text-present', text: LONG, mode: 'warn', message: LONG }]);
    body = proposal.renderCheckPage({ csrfHtml, productId: null, text: LONG, view: view(RESULT_FILE, null) + extra });
  }
  built[name] = renderShell({ title: 'Check a proposed rule file', active: 'gates', user: { login: 'e2e-tester' }, crumbs: ['Gates', 'Check a proposed rule file'], bodyContent: body });
  return built[name];
}

async function open(page, name, width) {
  const html = pageHtml(name);
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.route('**/gates-rule-check-fixture', (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html }));
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width, height: 1000 });
  await page.goto('/gates-rule-check-fixture');
}

const where = (width, name) => 'at ' + width + 'px on the ' + name + ' page';
const fits = (e) => e.scrollWidth <= e.clientWidth;
const noSidewaysScroll = (page) => page.evaluate(() => {
  const d = document.documentElement;
  return d.scrollWidth <= d.clientWidth && document.body.scrollWidth <= d.clientWidth;
});

// The boxes of the value cells of each comparison row.
const cellBoxes = (page, rowSel, cellSel) => page.locator(rowSel).evaluateAll((rs, sel) => rs.map((r) => Array.from(r.querySelectorAll(sel)).map((c) => {
  const b = c.getBoundingClientRect();
  return { top: b.top, bottom: b.bottom, left: b.left, right: b.right };
})), cellSel);
const headerWidth = (page, tableSel) => page.locator(tableSel + ' thead th').first().evaluate((e) => e.getBoundingClientRect().width);

withAuth('E1 the three pages render through the real shell: a labelled text area, and the comparison and the added check list on the result', async ({ page }) => {
  await open(page, 'form', 1024);
  await expect(page).toHaveTitle(/Check a proposed rule file/);
  await expect(page.locator('label[for="gpc-text"]')).toBeVisible();
  await expect(page.locator('textarea#gpc-text')).toBeVisible();
  await open(page, 'result', 1024);
  expect(await page.locator(SEL.row).count(), 'seven comparison rows').toBe(7);
  expect(await page.locator(SEL.addedRow).count(), 'ten added check rows').toBe(10);
});

withAuth('E2 at 768, 767 and 320 each comparison row and each added check row is stacked, each value is preceded by its label, and the header row is hidden', async ({ page }) => {
  for (const width of [768, 767, 320]) {
    await open(page, 'result', width);
    expect(await headerWidth(page, SEL.compare), where(width, 'result') + ': the header row is hidden').toBeLessThanOrEqual(1);
    const label = await page.locator(SEL.value).first().locator('span').first().evaluate((e) => ({ text: e.textContent, width: e.getBoundingClientRect().width }));
    expect(label.text.length, where(width, 'result') + ': a label is in the markup').toBeGreaterThan(1);
    expect(label.width, where(width, 'result') + ': the label shows').toBeGreaterThan(10);
    const groups = [[SEL.row, SEL.value], [SEL.addedRow, SEL.addedCell]];
    for (const [rowSel, cellSel] of groups) {
      const rs = await cellBoxes(page, rowSel, cellSel);
      expect(rs.length, where(width, 'result') + ' ' + rowSel).toBeGreaterThan(0);
      rs.forEach((cells, i) => {
        expect(cells.length, rowSel + ' row ' + i).toBeGreaterThan(1);
        for (let k = 1; k < cells.length; k += 1) expect(cells[k].top, where(width, 'result') + ' ' + rowSel + ' row ' + i + ': value ' + k + ' is under value ' + (k - 1)).toBeGreaterThanOrEqual(cells[k - 1].bottom - TOLERANCE);
        cells.forEach((c) => expect(Math.abs(c.left - cells[0].left), where(width, 'result') + ' ' + rowSel + ' row ' + i + ' left edges').toBeLessThanOrEqual(TOLERANCE));
      });
    }
  }
});

withAuth('E3 at 1024 the comparison is a table whose three value columns are on one row, with the in-cell labels hidden', async ({ page }) => {
  await open(page, 'result', 1024);
  expect(await headerWidth(page, SEL.compare), 'the header row shows').toBeGreaterThan(10);
  const labelWidths = await page.locator(SEL.row + ' td > span:first-child').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
  expect(Math.max.apply(null, labelWidths), 'in-cell labels are hidden').toBeLessThanOrEqual(2);
  const rs = await cellBoxes(page, SEL.row, SEL.value);
  expect(rs.length).toBe(7);
  rs.forEach((cells, i) => {
    expect(cells.length, 'row ' + i).toBe(3);
    cells.forEach((c) => expect(Math.abs(c.top - cells[0].top), 'row ' + i + ': ' + JSON.stringify(cells)).toBeLessThanOrEqual(TOLERANCE));
  });
  const added = await cellBoxes(page, SEL.addedRow, SEL.addedCell);
  expect(added.length).toBeGreaterThan(0);
  added.forEach((cells, i) => cells.forEach((c) => expect(Math.abs(c.top - cells[0].top), 'added row ' + i).toBeLessThanOrEqual(TOLERANCE)));
});

withAuth('E4 at 1024, 768 and 767 the document does not scroll sideways; at 320 the page container does not; no block level element in the container overflows', async ({ page }) => {
  for (const width of [1024, 768, 767]) {
    for (const name of PAGE_NAMES) {
      await open(page, name, width);
      expect(await noSidewaysScroll(page), where(width, name)).toBe(true);
    }
  }
  for (const width of WIDTHS) {
    for (const name of PAGE_NAMES) {
      await open(page, name, width);
      const c = await page.locator(SEL.container).evaluate((e) => ({ scrollWidth: e.scrollWidth, clientWidth: e.clientWidth }));
      expect(c.clientWidth, where(width, name) + ': a container was found').toBeGreaterThan(0);
      expect(fits(c), where(width, name) + ': the container ' + JSON.stringify(c)).toBe(true);
      const blocks = await page.locator(SEL.container).evaluate((root, sel) => [root].concat(Array.from(root.querySelectorAll(sel))).filter((e) => {
        const b = e.getBoundingClientRect();
        // A visually hidden element (the header row at 768 and below, clipped to one pixel on purpose) is meant to be larger than its box.
        return !(b.width <= 1 && e.closest('thead'));
      }).map((e) => ({ tag: e.tagName.toLowerCase(), text: (e.textContent || '').trim().slice(0, 40), scrollWidth: e.scrollWidth, clientWidth: e.clientWidth })), SEL.blocks);
      expect(blocks.length, where(width, name) + ': elements checked').toBeGreaterThanOrEqual(5);
      blocks.forEach((b) => expect(fits(b), where(width, name) + ': ' + b.tag + ' "' + b.text + '" ' + b.scrollWidth + ' > ' + b.clientWidth).toBe(true));
    }
  }
});

withAuth('E5 a long unbroken value wraps inside its own cell at every width, and the text area stays inside the container', async ({ page }) => {
  for (const width of WIDTHS) {
    await open(page, 'long', width);
    const cells = await page.locator(SEL.addedCell).evaluateAll((els) => els.map((e) => ({ scrollWidth: e.scrollWidth, clientWidth: e.clientWidth, text: (e.textContent || '').slice(0, 20) })));
    expect(cells.length, where(width, 'long')).toBeGreaterThan(0);
    cells.forEach((c) => expect(fits(c), where(width, 'long') + ': cell "' + c.text + '" ' + c.scrollWidth + ' > ' + c.clientWidth).toBe(true));
    const area = await page.locator('textarea#gpc-text').evaluate((e) => {
      const b = e.getBoundingClientRect();
      const root = document.querySelector('div.gpc').getBoundingClientRect();
      return { left: b.left, right: b.right, rootLeft: root.left, rootRight: root.right };
    });
    expect(area.right, where(width, 'long') + ': the text area right edge').toBeLessThanOrEqual(area.rootRight + TOLERANCE);
    expect(area.left, where(width, 'long') + ': the text area left edge').toBeGreaterThanOrEqual(area.rootLeft - TOLERANCE);
  }
});
