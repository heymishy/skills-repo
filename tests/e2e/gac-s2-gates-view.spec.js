'use strict';

// gac-s2 -- the gates view in a real browser: both loops, the vertical track, keyboard order, long check lists and
// screenshots. Navigation, layout and keyboard tests use the real list; counts and screenshots use a made-up list
// rendered through the real render functions, so they do not move when the real list does.

const fs = require('fs');
const path = require('path');
const { expect } = require('@playwright/test');
const { withAuth } = require('./fixtures/auth');
const { renderShell } = require('../../src/web-ui/utils/html-shell');
const { renderGatesBody } = require('../../src/web-ui/routes/gates');
const { buildPicture } = require('../../src/web-ui/modules/gates-picture');

const realList = () => JSON.parse(fs.readFileSync(path.join(__dirname, '../../governance/check-list.json'), 'utf8'));

function fixtureList() {
  const entry = (id, type, stage, kind, enforcement, extra) => Object.assign(
    { id, type, stage, kind, enforcement, name: id, ci: { enforced: false } }, extra || {});
  const checks = (stage, n) => Array.from({ length: n }, (_, i) => entry(
    'other-check:' + stage + ':' + i, 'other-check', stage, i % 2 ? 'model-judged' : 'code-rule', i % 2 ? 'none' : 'cli',
    { name: stage + ' made-up check ' + (i + 1) }));
  return {
    scopeNote: 'fixture',
    entries: [
      entry('gate:discovery', 'gate', 'discovery', 'code-rule', 'cli'),
      entry('gate:benefit-metric', 'gate', 'benefit-metric', 'code-rule', 'cli'),
      entry('gate:definition', 'gate', 'definition', 'code-rule', 'cli'),
      entry('gate:test-plan', 'gate', 'test-plan', 'code-rule', 'cli'),
      entry('gate:definition-of-done', 'gate', 'definition-of-done', 'code-rule', 'cli'),
      entry('stage:branch-complete', 'gated-stage', 'branch-complete', 'code-rule', 'cli'),
      entry('gate:review', 'gate', 'review', 'model-judged', 'cli', { note: 'Recorded status only.' }),
      entry('gate:definition-of-ready', 'gate', 'definition-of-ready', 'code-rule', 'both'),
      entry('hard-block:definition-of-ready:H-NFR', 'hard-block', 'definition-of-ready', 'model-judged', 'none'),
      entry('gate:verify-completion', 'gate', 'verify-completion', 'model-judged', 'cli'),
      entry('check:cli:gate-order', 'other-check', 'all stages', 'code-rule', 'cli', { note: 'Covers test-plan-complete, dor-signed-off, branch-complete and definition-of-done.' }),
    ].concat(checks('review', 9), checks('definition-of-ready', 7)),
  };
}

async function openReal(page, width) {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width, height: 1000 });
  await page.goto('/gates');
}

async function openFixture(page, width) {
  const html = renderShell({ title: 'Gates', active: 'gates', user: { login: 'e2e-tester' }, bodyContent: renderGatesBody(buildPicture(fixtureList())) });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.route('**/gates-fixture', (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html }));
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width, height: 1000 });
  await page.goto('/gates-fixture');
}

async function overlaps(page, selector) {
  return page.locator(selector).evaluateAll((elements) => {
    const boxes = elements.map((e) => e.getBoundingClientRect());
    const found = [];
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b, j) => {
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) found.push([i, i + 1 + j]);
    }));
    return found;
  });
}

const noSidewaysScroll = (page) => page.evaluate(() => {
  const d = document.documentElement;
  return d.scrollWidth <= d.clientWidth && document.body.scrollWidth <= d.clientWidth;
});

withAuth('the navigation entry opens both loops with distinct, labelled, non-overlapping gates', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto('/dashboard');
  await page.locator('a.sw-nav-item[href="/gates"]').click();
  await expect(page).toHaveURL(/\/gates$/);
  await expect(page.locator('.gv-wide')).toBeVisible();
  await expect(page.locator('.gv-narrow')).toBeHidden();
  await expect(page.locator('.gv-wide').getByText('OUTER LOOP')).toBeVisible();
  await expect(page.locator('.gv-wide').getByText('INNER LOOP')).toBeVisible();
  const gates = page.locator('.gv-wide a.gv-gate');
  expect(await gates.count()).toBeGreaterThan(5);
  for (const gate of await gates.all()) {
    const kind = await gate.getAttribute('data-kind');
    await expect(gate.locator(kind === 'rule' ? 'rect.gv-rule' : 'path.gv-ai')).toBeVisible();
    await expect(gate.getByText(kind === 'rule' ? 'Rule' : 'AI verdict', { exact: true })).toBeVisible();
  }
  expect(await overlaps(page, '.gv-wide .gv-rule, .gv-wide .gv-ai')).toEqual([]);
  expect(await overlaps(page, '.gv-wide .gv-node, .gv-wide .gv-box')).toEqual([]);
  expect(await overlaps(page, '.gv-wide .gv-node, .gv-wide .gv-box, .gv-wide .gv-label > rect')).toEqual([]);
  expect(await noSidewaysScroll(page)).toBe(true);
});

for (const width of [390, 1099]) {
  withAuth('at ' + width + 'px the vertical track shows with no sideways scrolling', async ({ page }) => {
    await openReal(page, width);
    await expect(page.locator('.gv-narrow')).toBeVisible();
    await expect(page.locator('.gv-wide')).toBeHidden();
    expect(await noSidewaysScroll(page)).toBe(true);
    expect(await overlaps(page, '.gv-narrow .gv-rule, .gv-narrow .gv-ai, .gv-narrow .gv-box, .gv-narrow .gv-pill')).toEqual([]);
  });
}

withAuth('at 1100px the loops show', async ({ page }) => {
  await openReal(page, 1100);
  await expect(page.locator('.gv-wide')).toBeVisible();
  await expect(page.locator('.gv-narrow')).toBeHidden();
  expect(await noSidewaysScroll(page)).toBe(true);
});

withAuth('Tab visits every gate in pipeline order with a visible focus ring and a name', async ({ page }) => {
  await openReal(page, 1280);
  const expected = buildPicture(realList()).stages.flatMap((s) => s.gates.map((g) => s.key + ':' + g.kind));
  const visited = [];
  for (let i = 0; i < 80 && visited.length < expected.length; i++) {
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => {
      const e = document.activeElement;
      if (!e || !e.classList || !e.classList.contains('gv-gate')) return null;
      return {
        id: e.getAttribute('data-stage') + ':' + e.getAttribute('data-kind'),
        name: e.getAttribute('aria-label'),
        ring: getComputedStyle(e.querySelector('.gv-rule, .gv-ai')).strokeWidth,
      };
    });
    if (!focused) continue;
    expect(focused.ring).toBe('5px');
    expect(focused.name).toMatch(/: (Rule|AI verdict) gate/);
    visited.push(focused.id);
  }
  expect(visited).toEqual(expected);
});

withAuth('a count on the diagram opens that stage\'s checks', async ({ page }) => {
  await openReal(page, 1280);
  const list = page.locator('#gates-checks-definition-of-ready');
  await expect(list).toBeHidden();
  await page.locator('.gv-wide a[data-count="definition-of-ready"]').click();
  await expect(list).toBeVisible();
});

withAuth('nine checks show as a count that opens and closes, eight are listed at once', async ({ page }) => {
  await openFixture(page, 1280);
  const nine = page.locator('#gates-checks-review');
  const summary = page.locator('#gates-stage-review summary');
  await expect(summary).toHaveText('9 checks');
  await expect(page.locator('.gv-wide a[data-count="review"]')).toHaveText('9 checks');
  await expect(nine).toBeHidden();
  await summary.click();
  await expect(nine).toBeVisible();
  await expect(nine.locator('li')).toHaveCount(9);
  for (const item of await nine.locator('li').all()) await expect(item.locator('strong')).toHaveText(/^(Rule|AI verdict)$/);
  await summary.click();
  await expect(nine).toBeHidden();
  await expect(summary).toBeVisible();
  await expect(page.locator('#gates-stage-definition-of-ready details')).toHaveCount(0);
  await expect(page.locator('#gates-checks-definition-of-ready li')).toHaveCount(8);
  await expect(page.locator('#gates-checks-definition-of-ready')).toBeVisible();
});

// Screenshot baselines differ by operating system (font rendering), so each platform needs its own. Where none is
// committed for this platform the comparison is skipped; make one with --update-snapshots and check it by eye
// against artefacts/2026-12-14-gates-audit-configurable-checks/reference/mockup-gates-map/chosen-v1.html.
for (const [width, view, name] of [[1280, '.gv-wide', 'loops-1280.png'], [390, '.gv-narrow', 'track-390.png']]) {
  withAuth('the diagram at ' + width + 'px matches its screenshot', async ({ page }) => {
    const info = withAuth.info();
    const updating = ['all', 'changed'].includes(info.config.updateSnapshots);
    withAuth.skip(!updating && !fs.existsSync(info.snapshotPath(name)), 'no screenshot baseline committed for ' + process.platform);
    await openFixture(page, width);
    await expect(page.locator(view)).toHaveScreenshot(name, { maxDiffPixelRatio: 0.01 });
  });
}

withAuth('at 1440px wide the loops are no taller than 750px and the smallest text is at least 11px', async ({ page }) => {
  await openReal(page, 1440);
  const svg = page.locator('.gv-wide');
  const box = await svg.boundingBox();
  expect(box.height).toBeLessThanOrEqual(751);
  const smallest = await svg.evaluate((e) => Math.min(...Array.from(e.querySelectorAll('text'))
    .map((t) => parseFloat(getComputedStyle(t).fontSize))) * (e.getBoundingClientRect().width / e.viewBox.baseVal.width));
  expect(smallest).toBeGreaterThanOrEqual(11);
});

for (const [width, view] of [[1280, '.gv-wide'], [390, '.gv-narrow']]) {
  withAuth('at ' + width + 'px each solid line label is shown inside the diagram', async ({ page }) => {
    await openReal(page, width);
    const labels = page.locator(view + ' .gv-label');
    await expect(labels).toHaveCount(4);
    const outer = await page.locator(view).boundingBox();
    for (const label of await labels.all()) {
      await expect(label).toContainText('command line');
      const b = await label.boundingBox();
      expect(b.x).toBeGreaterThanOrEqual(outer.x);
      expect(b.x + b.width).toBeLessThanOrEqual(outer.x + outer.width + 1);
    }
  });
}
