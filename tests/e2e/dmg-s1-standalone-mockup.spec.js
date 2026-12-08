'use strict';
// dmg-s1 AC6 and AC11: the recorded, approved mock-up opened from disk in a real browser.
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { test, expect } = require('@playwright/test');

const RUN = path.join(__dirname, '..', 'fixtures', 'design-mockup', 'recorded-run');

function approvedFile() {
  const record = fs.readFileSync(path.join(RUN, 'approval.md'), 'utf8');
  return path.join(RUN, /Approved file:\s*(\S+\.html)/.exec(record)[1]);
}

test('the standalone mock-up loads nothing but itself and runs without errors', async ({ page }) => {
  const url = pathToFileURL(approvedFile()).href;
  const requests = [];
  const errors = [];
  page.on('request', (r) => requests.push(r.url()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.waitForLoadState('load');
  expect(requests.filter((r) => !r.startsWith('data:'))).toEqual([url]);
  expect(errors).toEqual([]);
});

test('each width view works from the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto(pathToFileURL(approvedFile()).href);
  const buttons = page.locator('#mk-widths button');
  await expect(buttons).toHaveCount(3);
  // Narrowest first, so every press has to change the width.
  for (const i of [2, 1, 0]) {
    await buttons.nth(i).focus();
    await page.keyboard.press('Enter');
    const declared = Number(await buttons.nth(i).getAttribute('data-width'));
    const box = await page.locator('#mk-preview').boundingBox();
    expect(Math.round(box.width)).toBe(declared);
  }
});
