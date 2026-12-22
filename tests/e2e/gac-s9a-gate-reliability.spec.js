'use strict';

// gac-s9a -- the gate panel's reliability table in a real browser, at four widths. AC7 and AC8 are the layout-dependent criteria
// (CLAUDE.md B2): they can only be verified by a browser laying out CSS, so they are classified at definition of ready as this automated
// spec, with geometry assertions (a 2 pixel tolerance on block level elements). RISK-ACCEPT is not chosen. E6 covers AC10.
//
// Test seam, the same as tests/e2e/gac-s2-gates-view.spec.js: the page body is rendered with the real renderShell and the real gate view
// and panel functions, served through page.route('**/gates-fixture', ...), with plain require and no server change. The panel is built
// from a made-up repository root (made-up results and labels), never from a model run.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { expect } = require('@playwright/test');
const { withAuth } = require('./fixtures/auth');
const { renderShell } = require('../../src/web-ui/utils/html-shell');
const { renderGatesBody } = require('../../src/web-ui/routes/gates');
const { buildPicture } = require('../../src/web-ui/modules/gates-picture');
const gatesPanel = require('../../src/web-ui/modules/gates-panel');
const evalStore = require('../../src/enforcement/eval-store');

const WIDTHS = [320, 767, 768, 1024];
const TOLERANCE = 2;
const SEL = { panel: '#gate-panel', table: '#gate-panel table', row: '#gate-panel tr[data-ev-row]', blocks: 'p, li, td, th, div, h3' };
const LONG_MODEL = 'm'.repeat(200); // 200 characters, no break opportunity
const NOW = new Date('2026-12-22T12:00:00.000Z');
const CASES = ['skills/review/corpus/c1.md'];
const listFile = path.join(__dirname, '../../governance/check-list.json');

function makeRoot() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gac-s9a-e2e-'));
  const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
  w('skills/review/EVAL.md', '# Review rubric\n');
  w(CASES[0], '# Case 1\n');
  w('governance/eval-refresh-config.json', JSON.stringify({ schemaVersion: 1, passMark: 0.7, trials: 3, judgeModel: 'claude-sonnet-4-6', models: { review: LONG_MODEL } }));
  const covered = (key) => ({ check: 'rubric:review:' + key, status: 'covered', cases: [{ id: 'c1', check: 'rubric:review:' + key, kind: 'corpus', file: CASES[0], role: 'must-fail' }] });
  w('governance/eval-coverage.json', JSON.stringify({ schemaVersion: 1, entries: [covered('D1'), covered('D2'), covered('D3'), { check: 'rubric:review:D4', status: 'uncovered', cases: [], reason: 'none' }] }));
  const base = (key, o) => Object.assign({
    kind: 'result', refreshId: 'refresh-20261212T100000Z', check: 'rubric:review:' + key, skill: 'review', key, model: LONG_MODEL, judgeModel: 'claude-sonnet-4-6',
    date: new Date(NOW.getTime() - 10 * 86400000).toISOString(), passMark: 0.7, casesMapped: 1, casesRun: 1, runs: 6, mustFailRuns: 6, detected: 5, detectionRate: 5 / 6,
    passRuns: 3, falseAlarms: 1, falseAlarmRate: 1 / 3, notScored: 0, inputTokens: 1, outputTokens: 1, costUsd: 0.01,
    casesHash: evalStore.casesHash(dir, CASES), ruleHash: evalStore.ruleHash(dir, 'review'),
  }, o || {});
  const lines = [base('D1'), base('D2', { date: new Date(NOW.getTime() - 100 * 86400000).toISOString() })];
  w('governance/eval-results.jsonl', lines.map((l) => JSON.stringify(l) + '\n').join(''));
  w('governance/judge-labels.jsonl', JSON.stringify({ kind: 'agreement', sampleId: 's1', refreshId: 'refresh-20261212T100000Z', sampleSize: 30, skills: ['a', 'b', 'c', 'd', 'e'], agreed: 24, agreement: 0.8, labellers: ['Ada L.'], date: '2026-12-20T09:00:00.000Z' }) + '\n');
  return dir;
}

let cached;
function pageHtml() {
  if (cached) return cached;
  const list = JSON.parse(fs.readFileSync(listFile, 'utf8'));
  const picture = buildPicture(list);
  const data = gatesPanel.buildPanel({ list, picture, id: 'review-ai', repoRoot: makeRoot(), now: () => new Date(NOW.getTime()) });
  const panelHtml = gatesPanel.renderPanel(data, { fileUrl: (f) => '/gates/rule-file?path=' + encodeURIComponent(f), exists: () => true });
  cached = renderShell({ title: 'Gates', active: 'gates', user: { login: 'e2e-tester' }, bodyContent: renderGatesBody(picture, { selectedId: data.id, panelHtml }) });
  return cached;
}

async function open(page, width) {
  const html = pageHtml();
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.route('**/gates-fixture', (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html }));
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width, height: 1000 });
  await page.goto('/gates-fixture');
}

const where = (width) => 'at ' + width + 'px';
const fits = (e) => e.scrollWidth <= e.clientWidth;
const noSidewaysScroll = (page) => page.evaluate(() => {
  const d = document.documentElement;
  return d.scrollWidth <= d.clientWidth && document.body.scrollWidth <= d.clientWidth;
});

// The boxes of the parts of each criterion row: its row header, then its cells.
const partBoxes = (page) => page.locator(SEL.row).evaluateAll((rows) => rows.map((r) => Array.from(r.children).map((c) => {
  const b = c.getBoundingClientRect();
  return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, tag: c.tagName.toLowerCase() };
})));

withAuth('E1 at 1024 the evaluation table is a table with a caption above it and each criterion is one row with aligned tops', async ({ page }) => {
  await open(page, 1024);
  await expect(page.locator(SEL.table)).toHaveCount(1);
  const caption = await page.locator(SEL.table + ' caption').evaluate((c) => { const t = c.closest('table').getBoundingClientRect(); const b = c.getBoundingClientRect(); return { captionBottom: b.bottom, tableTop: t.top, text: c.textContent.trim().length }; });
  expect(caption.text, 'the caption has text').toBeGreaterThan(3);
  expect(caption.captionBottom, 'the caption is above the rows').toBeLessThanOrEqual(await page.locator(SEL.row).first().evaluate((r) => r.getBoundingClientRect().top) + TOLERANCE);
  const rows = await partBoxes(page);
  expect(rows.length).toBeGreaterThanOrEqual(4);
  rows.forEach((cells, i) => {
    expect(cells[0].tag, 'row ' + i + ' starts with its row header').toBe('th');
    cells.forEach((c) => expect(Math.abs(c.top - cells[0].top), where(1024) + ' row ' + i + ': ' + JSON.stringify(cells)).toBeLessThanOrEqual(TOLERANCE));
  });
});

for (const width of [768, 767, 320]) {
  withAuth('E2/E3 at ' + width + ' each criterion is a stacked block with equal left edges', async ({ page }) => {
    await open(page, width);
    const rows = await partBoxes(page);
    expect(rows.length).toBeGreaterThanOrEqual(4);
    rows.forEach((cells, i) => {
      expect(cells.length, where(width) + ' row ' + i).toBeGreaterThan(2);
      cells.slice(1).forEach((c, j) => expect(c.top, where(width) + ' row ' + i + ' part ' + (j + 1) + ' is under the previous part').toBeGreaterThanOrEqual(cells[j].bottom - TOLERANCE));
      cells.forEach((c) => expect(Math.abs(c.left - cells[0].left), where(width) + ' row ' + i + ' left edges').toBeLessThanOrEqual(TOLERANCE));
    });
  });
}

withAuth('E4 at 1024, 768 and 767 the document does not scroll sideways', async ({ page }) => {
  for (const width of [1024, 768, 767]) {
    await open(page, width);
    expect(await noSidewaysScroll(page), where(width)).toBe(true);
  }
});

withAuth('E5 at every width with a 200 character model name no block in the panel overflows, and at 320 the panel container does not', async ({ page }) => {
  for (const width of WIDTHS) {
    await open(page, width);
    const c = await page.locator(SEL.panel).evaluate((e) => ({ scrollWidth: e.scrollWidth, clientWidth: e.clientWidth }));
    expect(c.clientWidth, where(width) + ': the panel was found').toBeGreaterThan(0);
    expect(fits(c), where(width) + ': panel ' + JSON.stringify(c)).toBe(true);
    const blocks = await page.locator(SEL.panel).evaluate((root, sel) => Array.from(root.querySelectorAll(sel)).filter((e) => {
      const b = e.getBoundingClientRect();
      // A visually hidden element (the header row at 768 and below, clipped to one pixel on purpose) is meant to be larger than its box.
      return !(b.width <= 1 && e.closest('thead'));
    }).map((e) => ({ tag: e.tagName.toLowerCase(), text: (e.textContent || '').trim().slice(0, 40), scrollWidth: e.scrollWidth, clientWidth: e.clientWidth })), SEL.blocks);
    expect(blocks.length, where(width) + ': elements checked').toBeGreaterThanOrEqual(10);
    blocks.forEach((b) => expect(fits(b), where(width) + ': ' + b.tag + ' "' + b.text + '" ' + b.scrollWidth + ' > ' + b.clientWidth).toBe(true));
  }
});

withAuth('E6 the table has a caption and header cells, and the panel adds no focusable element beyond the links and the close link', async ({ page }) => {
  await open(page, 1024);
  await expect(page.locator(SEL.table + ' caption')).toHaveCount(1);
  expect(await page.locator(SEL.table + ' th[scope="col"]').count()).toBeGreaterThan(3);
  expect(await page.locator(SEL.table + ' th[scope="row"]').count()).toBeGreaterThanOrEqual(4);
  expect(await page.locator(SEL.table + ' a, ' + SEL.table + ' button, ' + SEL.table + ' input, ' + SEL.table + ' [tabindex]').count(), 'nothing in the table takes focus').toBe(0);
  await expect(page.locator(SEL.row).first()).toContainText(/Current result|Old result, not current|Not run|Uncovered/);
});

withAuth('E7 (reviewer) at 1280 the panel has its three columns and the table sits in its own full-width block below them without sideways scroll', async ({ page }) => {
  await open(page, 1280);
  const g = await page.locator(SEL.panel).evaluate((p) => {
    const box = (e) => { const b = e.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, width: b.width }; };
    const cols = Array.from(p.children).filter((c) => c.tagName === 'DIV' && !c.classList.contains('gp-ev')).map(box);
    const ev = p.querySelector('.gp-ev');
    return { panel: box(p), cols, table: box(p.querySelector('table')), ev: box(ev), d: document.documentElement.scrollWidth <= document.documentElement.clientWidth };
  });
  expect(g.cols.length, 'three columns').toBe(3);
  const tops = g.cols.map((c) => c.top);
  expect(Math.max.apply(null, tops) - Math.min.apply(null, tops), 'the three columns are side by side').toBeLessThanOrEqual(TOLERANCE);
  expect(g.ev.top, 'the table block starts below every column').toBeGreaterThanOrEqual(Math.max.apply(null, g.cols.map((c) => c.bottom)) - TOLERANCE);
  expect(g.table.width, 'the table is as wide as the panel content').toBeGreaterThanOrEqual(g.cols[2].right - g.cols[0].left - TOLERANCE * 2);
  expect(g.d, 'no sideways scroll').toBe(true);
});

withAuth('E8 (reviewer) the per cell label is hidden above 768 (the column heading says it) and visible at 768 and below', async ({ page }) => {
  const labelWidths = () => page.locator(SEL.row + ' td > span:first-child').evaluateAll((spans) => spans.map((e) => e.getBoundingClientRect().width));
  await open(page, 1024);
  let w = await labelWidths();
  expect(w.length).toBeGreaterThan(8);
  w.forEach((x) => expect(x, 'label hidden at 1024').toBeLessThanOrEqual(1));
  await open(page, 768);
  w = await labelWidths();
  w.forEach((x) => expect(x, 'label shown at 768').toBeGreaterThan(5));
});

// Coverage case: the real server and the real gates page, so the evidence reader and the panel code run in the server process. The
// committed results and labels files are empty, so the AI gate must still read Not measured, with no table and no unreadable notice.
withAuth('E7 the real gates page opens an AI gate with the real evidence reader and still reads Not measured', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 1280, height: 1000 });
  for (const gate of ['review-ai', 'definition-of-ready-ai']) {
    await page.goto('/gates?gate=' + gate);
    const panel = page.locator('#gate-panel');
    await expect(panel).toBeVisible();
    await expect(panel.getByText('Not measured', { exact: true })).toBeVisible();
    await expect(panel.locator('table')).toHaveCount(0);
    await expect(panel.getByText('could not be read')).toHaveCount(0);
  }
});
