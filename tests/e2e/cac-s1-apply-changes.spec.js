// cac-s1 — "Apply changes" must still send after a redraw, and keep pending
// changes when the server cannot apply them (the seeded session has no saved artefact).
'use strict';

const { expect } = require('@playwright/test');
const { withAuth } = require('./fixtures/auth');

withAuth('cac-s1 AC5/AC4: redrawn Apply button sends; a failed apply keeps pending changes', async ({ page }) => {
  const seed = await page.request.post('/test/seed-definition-session');
  const { sessionId } = await seed.json();
  await page.goto(`/skills/definition/sessions/${sessionId}/chat`);

  await page.locator('.add-story-btn').first().click();
  await page.locator('.add-story-input').fill('Added in the browser');
  await page.locator('.add-story-input').press('Enter');
  const apply = page.locator('#dm-apply-btn');
  await expect(apply).toBeEnabled();

  // A redraw replaces the button node, which drops any listener bound to it.
  await page.evaluate(() => {
    const b = document.getElementById('dm-apply-btn');
    b.replaceWith(b.cloneNode(true));
  });

  const sent = page.waitForRequest((r) => r.url().includes('/canvas-edit') && r.method() === 'POST', { timeout: 5000 });
  await apply.click();
  await sent;
  await expect(page.locator('#dm-apply-err')).toContainText('no saved artefact');
  await expect(apply).toContainText('1 pending');
});
