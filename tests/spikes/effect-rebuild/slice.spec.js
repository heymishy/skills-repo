'use strict';
// Behaviour-parity checks for the slice: sign-up to the first gate confirm (spike criterion 1).
// HTTP only, so the same file runs against the current app and the rebuild.
// Tenant isolation, credits and security checks (criteria 2 to 4) are deliberately not here.
// The building agent must not see this file.

const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');

const RUN = Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
const PASSWORD = 'Slice-Check-Password-1!';
const appDir = process.env.SLICE_APP_DIR;
const email = (label) => `e2e-test-slice-${label}-${RUN}@example.test`;
const chatPath = /^\/skills\/([^/]+)\/sessions\/([^/]+)\/chat$/;

async function csrf(request, page) {
  const res = await request.get(page);
  expect(res.status(), page).toBe(200);
  const match = (await res.text()).match(/name="_csrf" value="([^"]+)"/);
  expect(match, page + ' has a _csrf field').toBeTruthy();
  return match[1];
}

async function postForm(request, url, form) {
  return request.post(url, { form, maxRedirects: 0 });
}

async function signUp(request, label) {
  const res = await postForm(request, '/auth/email/signup', { email: email(label), password: PASSWORD, _csrf: await csrf(request, '/') });
  expect(res.status(), 'sign-up').toBe(302);
  expect(res.headers().location).toBe('/welcome');
}

async function onboard(request, label) {
  await signUp(request, label);
  expect((await request.get('/welcome')).status()).toBe(200);
  expect((await request.post('/test/complete-onboarding')).status()).toBe(200);
}

async function startFeature(request, name) {
  const res = await postForm(request, '/api/journey', { featureName: name, startSkill: 'discovery', _csrf: await csrf(request, '/journey') });
  expect(res.status(), 'start feature').toBe(303);
  const chat = res.headers().location;
  expect(chat).toMatch(chatPath);
  const [, skill, sessionId] = chat.match(chatPath);
  const page = await request.get(chat);
  expect(page.status()).toBe(200);
  const journey = (await page.text()).match(/\/api\/journey\/([0-9a-f-]+)\/gate-confirm/);
  expect(journey, 'chat page exposes the gate-confirm URL').toBeTruthy();
  return { skill, sessionId, journeyId: journey[1] };
}

function artefactDirs(suffix) {
  const dir = path.join(appDir, 'artefacts');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((n) => n.endsWith(suffix)).map((n) => path.join(dir, n));
}

async function modelCalls(request) {
  const res = await request.get('/test/real-llm-call-count');
  expect(res.status()).toBe(200);
  return (await res.json()).count;
}

test.afterAll(() => {
  // Only the folders this run created.
  artefactDirs('-' + RUN).forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
});

test('1. the landing page offers email and password sign-up with a CSRF token', async ({ request }) => {
  const res = await request.get('/');
  expect(res.status()).toBe(200);
  const html = await res.text();
  expect(html).toContain('/auth/email/signup');
  expect(html).toMatch(/name="_csrf" value="[^"]+"/);
  expect(html).toMatch(/name="email"/);
  expect(html).toMatch(/name="password"/);
});

test('2a. sign-up without a CSRF token is refused and creates no account', async ({ request }) => {
  await request.get('/');
  const res = await postForm(request, '/auth/email/signup', { email: email('nocsrf'), password: PASSWORD });
  expect(res.status()).toBe(403);
  const login = await postForm(request, '/auth/email/login', { email: email('nocsrf'), password: PASSWORD, _csrf: await csrf(request, '/') });
  expect(login.status()).toBe(401);
});

test('2b. a signed-up user can log out and log in again, and a wrong password is refused', async ({ request }) => {
  await onboard(request, 'login');
  await request.get('/auth/logout', { maxRedirects: 0 });
  expect((await request.get('/dashboard', { maxRedirects: 0 })).status(), 'signed out').toBe(302);

  const wrong = await postForm(request, '/auth/email/login', { email: email('login'), password: 'not-the-password', _csrf: await csrf(request, '/') });
  expect(wrong.status()).toBe(401);
  expect((await request.get('/dashboard', { maxRedirects: 0 })).status()).toBe(302);

  const right = await postForm(request, '/auth/email/login', { email: email('login'), password: PASSWORD, _csrf: await csrf(request, '/') });
  expect(right.status()).toBe(302);
  expect(right.headers().location).toBe('/dashboard');
  expect((await request.get('/dashboard')).status()).toBe(200);
});

test('3 and 4. an empty dashboard leads to creating a first product, which then appears', async ({ request }) => {
  await onboard(request, 'product');
  const empty = await (await request.get('/dashboard')).text();
  expect(empty).toContain('/products/new');
  expect(empty.toLowerCase()).toContain('create your first product');

  const name = 'Slice Product ' + RUN;
  const draft = await request.post('/products/new', { data: { name, description: 'Slice check.' } });
  expect(draft.status()).toBe(200);
  const res = await postForm(request, '/products/confirm', { name, description: 'Slice check.', _csrf: await csrf(request, '/products/new') });
  expect(res.status()).toBe(302);
  expect(res.headers().location).toMatch(/^\/products\/[^/]+$/);
  const view = await request.get(res.headers().location);
  expect(view.status()).toBe(200);
  expect(await view.text()).toContain(name);
  expect(await (await request.get('/dashboard')).text()).toContain(name);
});

test('5, 6a and 7. first turn, then gate confirm writes the artefact and moves to the next stage', async ({ request }) => {
  const before = await modelCalls(request);
  await onboard(request, 'gate');
  const name = 'slice gate ' + RUN;
  const { skill, sessionId, journeyId } = await startFeature(request, name);
  expect(skill).toBe('discovery');

  const turn = await request.post(`/api/skills/${skill}/sessions/${sessionId}/turn`, { data: { answer: 'Begin the session.' } });
  expect(turn.status()).toBe(200);
  const result = await turn.json();
  expect(result.done).toBe(true);
  expect(result.artefactContent).toBeTruthy();

  const res = await postForm(request, `/api/journey/${journeyId}/gate-confirm`, { _csrf: await csrf(request, '/journey') });
  expect(res.status()).toBe(303);
  expect(res.headers().location).toMatch(chatPath);
  expect(res.headers().location.match(chatPath)[1]).toBe('benefit-metric');

  const dirs = artefactDirs('-slice-gate-' + RUN);
  expect(dirs, 'one artefact folder for this feature').toHaveLength(1);
  expect(fs.readFileSync(path.join(dirs[0], 'discovery.md'), 'utf8')).toBe(result.artefactContent);
  expect(await modelCalls(request), 'no real model calls').toBe(before);
});

test('6b. the streaming turn sends text in pieces and finishes without an error', async ({ request }) => {
  const before = await modelCalls(request);
  await onboard(request, 'stream');
  const { skill, sessionId } = await startFeature(request, 'slice stream ' + RUN);

  const res = await request.post(`/api/skills/${skill}/sessions/${sessionId}/turn-stream`, { data: { answer: 'Begin the session.' } });
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('text/event-stream');
  const events = (await res.text()).split('\n').filter((l) => l.startsWith('data: ')).map((l) => JSON.parse(l.slice(6)));
  expect(events.filter((e) => e.error)).toEqual([]);
  expect(events.filter((e) => typeof e.chunk === 'string').length).toBeGreaterThan(1);
  const final = events.filter((e) => typeof e.done === 'boolean');
  expect(final, 'exactly one completion event').toHaveLength(1);
  expect(events.indexOf(final[0])).toBe(events.length - 1);
  expect(await modelCalls(request), 'no real model calls').toBe(before);
});
