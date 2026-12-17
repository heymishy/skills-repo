'use strict';

// gac-s3 -- the gate detail panel in a real browser: opening by address, selecting a gate, Escape and focus, the rule file
// text inside the view, the unknown gate message, narrow and wide layouts, and the refusal of paths the list does not cite.
// Uses the real check list and the real rule files.

const { test, expect, request } = require('@playwright/test');
const { withAuth } = require('./fixtures/auth');

const noSidewaysScroll = (page) => page.evaluate(() => {
  const d = document.documentElement;
  return d.scrollWidth <= d.clientWidth && document.body.scrollWidth <= d.clientWidth;
});

async function open(page, query, width) {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: width || 1280, height: 1000 });
  await page.goto('/gates' + (query || ''));
}

withAuth('a link naming a gate opens the view with that gate selected and its panel in view (AC2, AC1)', async ({ page }) => {
  await open(page, '?gate=definition-of-ready-ai');
  const panel = page.locator('#gate-panel');
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('heading', { name: 'Selected: Definition of ready, AI verdict gate' })).toBeVisible();
  await expect(panel.getByText('What it tests')).toBeVisible();
  await expect(panel.getByText('Platform default')).toBeVisible();
  await expect(panel.getByText('Not measured', { exact: true })).toBeVisible();
  await expect(panel.getByText('Old result, not current: EXP-004-dor-rubric')).toBeVisible();
  await expect(panel.getByText('claude-haiku-4-5, claude-sonnet-4-6').first()).toBeVisible();
  await expect(panel.getByText('2026-05-14').first()).toBeVisible();
  await expect(page.locator('.gv-wide a.gv-gate[aria-current="true"]')).toHaveCount(1);
  await expect(page.locator('.gv-wide a.gv-gate[aria-current="true"]')).toHaveAttribute('data-gate', 'definition-of-ready-ai');
  await expect(page.getByRole('region', { name: /Selected: Definition of ready/ })).toBeVisible();
});

withAuth('the link a failed definition of ready result carries opens the rule gate (AC6)', async ({ page }) => {
  await open(page, '?gate=definition-of-ready-rule');
  await expect(page.locator('#gate-panel')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Selected: Definition of ready, Rule gate' })).toBeVisible();
  await expect(page.locator('.gv-wide a.gv-gate[aria-current="true"]')).toHaveAttribute('data-gate', 'definition-of-ready-rule');
});

withAuth('a gate that does not exist loads the diagram with nothing selected and says so (AC3)', async ({ page }) => {
  await open(page, '?gate=' + encodeURIComponent('<script>window.__x=1</script>'));
  await expect(page.getByText('Gate not found')).toBeVisible();
  await expect(page.locator('#gate-panel')).toHaveCount(0);
  await expect(page.locator('.gv-wide')).toBeVisible();
  await expect(page.locator('a.gv-gate[aria-current="true"]')).toHaveCount(0);
  expect(await page.evaluate(() => window.__x)).toBeUndefined();
});

withAuth('opening a gate from the keyboard, Escape closes the panel and focus returns to the gate (AC4)', async ({ page }) => {
  await open(page);
  const gate = page.locator('.gv-wide a.gv-gate[data-gate="review-ai"]');
  await gate.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/gate=review-ai/);
  await expect(page.locator('#gate-panel')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#gate-panel')).toHaveCount(0);
  expect(await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-gate'))).toBe('review-ai');
  expect(await page.evaluate(() => document.activeElement.closest('.gv-wide') !== null)).toBe(true);
  await expect(page).toHaveURL(/\/gates$/);
  await expect(page.locator('a.gv-gate[aria-current="true"]')).toHaveCount(0);
});

withAuth('the panel is up within 1 second of selecting a gate (NFR performance)', async ({ page }) => {
  await open(page);
  const gate = page.locator('.gv-wide a.gv-gate[data-gate="definition-of-ready-rule"]');
  const started = Date.now();
  await gate.click();
  await expect(page.locator('#gate-panel')).toBeVisible({ timeout: 1000 });
  expect(Date.now() - started).toBeLessThan(1000);
});

withAuth('a rule file opens inside the view as plain text with its version (AC7)', async ({ page }) => {
  await open(page, '?gate=definition-of-ready-ai');
  await page.locator('#gate-panel a', { hasText: 'skills/definition-of-ready/SKILL.md' }).first().click();
  await expect(page).toHaveURL(/\/gates\/rule-file\?path=skills%2Fdefinition-of-ready%2FSKILL\.md/);
  await expect(page.locator('a.sw-nav-item[href="/gates"]')).toBeVisible();
  await expect(page.locator('pre')).toContainText('definition-of-ready');
  await expect(page.getByText(/Version \(SHA-256 hash of the text\): [0-9a-f]{64}/)).toBeVisible();
  expect(await page.locator('pre').evaluate((e) => e.querySelectorAll('*').length)).toBe(0);
});

withAuth('only cited rule files open; traversal and other paths are refused (AC7, NFR security)', async ({ page }) => {
  for (const p of ['package.json', '../package.json', '..%2Fpackage.json', '%2e%2e%2fpackage.json', '%252e%252e%252fpackage.json', '/etc/passwd', 'C:\\Windows\\win.ini']) {
    const res = await page.request.get('/gates/rule-file?path=' + (/%/.test(p) ? p : encodeURIComponent(p)));
    expect(res.status(), p).toBe(400);
    expect(await res.text(), p).not.toContain('"name"');
  }
  expect((await page.request.get('/gates/rule-file')).status()).toBe(400);
});

test('the rule file route needs sign-in', async () => {
  const ctx = await request.newContext({ baseURL: process.env.E2E_BASE_URL || 'http://localhost:3999' });
  const res = await ctx.get('/gates/rule-file?path=skills%2Fdefinition-of-ready%2FSKILL.md', { maxRedirects: 0 });
  expect([301, 302, 303, 307, 401, 403]).toContain(res.status());
  expect(await res.text()).not.toContain('definition-of-ready');
  await ctx.dispose();
});

for (const width of [390, 1100]) {
  withAuth('at ' + width + 'px the panel fits with no sideways scrolling and its text is readable', async ({ page }) => {
    await open(page, '?gate=definition-of-ready-rule', width);
    await expect(page.locator('#gate-panel')).toBeVisible();
    expect(await noSidewaysScroll(page)).toBe(true);
    const columns = await page.locator('#gate-panel').evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(' ').length);
    expect(columns).toBe(width < 1100 ? 1 : 3);
    const small = await page.locator('#gate-panel p, #gate-panel li').evaluateAll((els) => els.filter((e) => e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 11).length);
    expect(small).toBe(0);
  });
}

withAuth('in the narrow view a gate opens its panel and Escape returns focus to the visible gate', async ({ page }) => {
  await open(page, '', 390);
  const gate = page.locator('.gv-narrow a.gv-gate[data-gate="review-ai"]');
  await gate.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#gate-panel')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#gate-panel')).toHaveCount(0);
  expect(await page.evaluate(() => document.activeElement.closest('.gv-narrow') !== null)).toBe(true);
});
