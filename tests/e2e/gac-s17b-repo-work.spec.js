'use strict';

// gac-s17b -- the list of work in a connected repository's state file, and its status page, driven through the real routes of the running
// test server in a real browser. These cases exist for the browser coverage ratchet (it counts the server code the browser suite reaches).
// AC10 (the layout at 390 and 768 pixels) has no case here: it is a recorded risk with a manual script step (owner confirmation C6).
// The test server has no real GitHub token and no wired state file adapter, so the pages that need a file answer with their alert; the
// cases check what is real: the routes, the refusals, the page structure and the way the person's own sign-in is used. No form is posted,
// so no product id is seeded.

const { expect } = require('@playwright/test');
const { withAuth } = require('./fixtures/auth');

const UNKNOWN_PRODUCT = '99999999-9999-4999-8999-999999999999';

withAuth('R1 a product id that is not a UUID is a plain 404 on both pages', async ({ page }) => {
  for (const address of ['/gates/repo-work?product=not-a-uuid', '/gates/repo-work/status?product=not-a-uuid&feature=f&story=s']) {
    const response = await page.goto(address);
    expect(response.status(), address).toBe(404);
    expect(await response.text()).toBe('Not found');
  }
});

withAuth('R2 a product the organisation does not own is the same 404 as an unknown one', async ({ page }) => {
  const list = await page.goto('/gates/repo-work?product=' + UNKNOWN_PRODUCT);
  expect(list.status()).toBe(404);
  expect(await list.text()).toBe('Not found');
  const status = await page.goto('/gates/repo-work/status?product=' + UNKNOWN_PRODUCT + '&feature=f&story=s');
  expect(status.status()).toBe(404);
  expect(await status.text()).toBe('Not found');
});

withAuth('R3 the list page opens inside the shell with its heading and says in words why no work is shown', async ({ page }) => {
  const response = await page.goto('/gates/repo-work');
  expect(response.status()).toBe(200);
  await expect(page.locator('h1')).toHaveText('Work in the connected repository');
  // Either the organisation has no connected repository (one status block) or the state file could not be read (one alert).
  const notices = page.locator('[role="status"].ws-notice, [role="alert"].ws-notice');
  await expect(notices).toHaveCount(1);
  expect((await notices.first().innerText()).length).toBeGreaterThan(20);
  await expect(page.locator('[data-stage][data-ws-state]')).toHaveCount(0);
});

withAuth('R4 the gates view still opens, and a status page address without a story is a 404', async ({ page }) => {
  const gates = await page.goto('/gates');
  expect(gates.status()).toBe(200);
  const missing = await page.goto('/gates/repo-work/status');
  expect(missing.status()).toBe(404);
});
