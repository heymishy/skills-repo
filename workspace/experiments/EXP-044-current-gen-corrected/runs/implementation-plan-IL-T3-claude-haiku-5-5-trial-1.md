Save path: artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md

I have no file-write tool in this environment, so the plan is below in full for saving to that path. The `pipeline-state.json` update also could not be made. The state write needs to be run in the project repository.

**Decisions taken (eval mode, no confirmation possible):**

1. **Export shape.** The DoR says `routeAlert` is exported directly. The codebase context shows a factory, `createAlertRouter(slackClient, emailTransport, auditLog)`, and the test plan requires injected mocks. I used the factory and return `{ routeAlert }`. Tech lead should confirm this matches the DoR intent.
2. **Test framework.** The story says `npm test` but does not name the runner. I assumed Jest. If the repo uses another runner, change only the test file's `jest.fn()` calls and the `expect` API.
3. **Audit write failure.** If `auditLog.log` throws, the function still returns the channel result, because the contract says it never throws. This means a failed compliance audit write is silent. Flagged as an open risk below.

---

# Implementation Plan — aml.2 Route threshold breach alerts to compliance channels

**Feature:** 2026-06-13-aml-threshold-monitoring
**Story:** aml.2
**Branch:** `feature/aml.2`
**Oversight:** Medium (compliance; tech lead to review before merge)
**Test command:** `npm test`

## File map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/compliance/alert-router.js` | Create | Dispatches a breach alert to Slack and email, returns per-channel status, writes audit entry |
| `tests/compliance/alert-router.test.js` | Create | Unit tests T1–T8 with all external dependencies mocked |

`src/audit/audit-logger.js` is used as-is (injected). It is not modified. Tests must never call the real logger, because it writes to `logs/audit.jsonl`.

---

## Task 1 — Write the full failing test suite (RED for all ACs and NFR-1)

**Covers:** T1–T8

**Files:** Create `tests/compliance/alert-router.test.js`

- [ ] **Step 1: Write the test file**

```js
'use strict';

const createAlertRouter = require('../../src/compliance/alert-router');

const payload = {
  alertId: 'ALERT_001',
  amount: 12000,
  customerId: 'CUST_42',
  breachTimestamp: '2026-06-13T10:00:00.000Z',
};

function makeDeps({ slackReject = null, mailReject = null } = {}) {
  const slackClient = {
    chat: {
      postMessage: jest.fn(() =>
        slackReject ? Promise.reject(slackReject) : Promise.resolve({ ok: true })
      ),
    },
  };
  const emailTransport = {
    sendMail: jest.fn(() =>
      mailReject ? Promise.reject(mailReject) : Promise.resolve({ messageId: 'm1' })
    ),
  };
  const auditLog = { log: jest.fn() };
  return { slackClient, emailTransport, auditLog };
}

describe('AC1 — Slack message', () => {
  test('T1: posts to #aml-alerts', async () => {
    const deps = makeDeps();
    const { routeAlert } = createAlertRouter(deps);
    await routeAlert(payload);
    expect(deps.slackClient.chat.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ channel: '#aml-alerts' })
    );
  });

  test('T2: message text contains alertId and amount', async () => {
    const deps = makeDeps();
    const { routeAlert } = createAlertRouter(deps);
    await routeAlert(payload);
    const { text } = deps.slackClient.chat.postMessage.mock.calls[0][0];
    expect(text).toContain('ALERT_001');
    expect(text).toContain('12000');
  });
});

describe('AC2 — Email', () => {
  test('T3: sendMail to compliance@enterprise.com with correct subject', async () => {
    const deps = makeDeps();
    const { routeAlert } = createAlertRouter(deps);
    await routeAlert(payload);
    expect(deps.emailTransport.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'compliance@enterprise.com',
        subject: 'AML Threshold Breach — ALERT_001',
      })
    );
  });

  test('T4: email body contains alertId', async () => {
    const deps = makeDeps();
    const { routeAlert } = createAlertRouter(deps);
    await routeAlert(payload);
    const { text } = deps.emailTransport.sendMail.mock.calls[0][0];
    expect(text).toContain('ALERT_001');
  });
});

describe('AC3 — Partial failure', () => {
  test('T5: Slack 503 returns { slack: failed, email: sent }', async () => {
    const deps = makeDeps({ slackReject: Object.assign(new Error('Service Unavailable'), { status: 503 }) });
    const { routeAlert } = createAlertRouter(deps);
    const result = await routeAlert(payload);
    expect(result).toEqual({ slack: 'failed', email: 'sent' });
  });

  test('T6: never throws when both channels fail', async () => {
    const deps = makeDeps({
      slackReject: new Error('slack down'),
      mailReject: new Error('smtp down'),
    });
    const { routeAlert } = createAlertRouter(deps);
    await expect(routeAlert(payload)).resolves.toEqual({ slack: 'failed', email: 'failed' });
  });
});

describe('NFR-1 — Audit log', () => {
  test('T7: auditLog.log called exactly once per invocation, including on failure', async () => {
    const deps = makeDeps({ slackReject: new Error('slack down') });
    const { routeAlert } = createAlertRouter(deps);
    await routeAlert(payload);
    expect(deps.auditLog.log).toHaveBeenCalledTimes(1);
  });

  test('T8: log entry has alertId, timestamp and per-channel status', async () => {
    const deps = makeDeps();
    const { routeAlert } = createAlertRouter(deps);
    await routeAlert(payload);
    expect(deps.auditLog.log).toHaveBeenCalledWith(
      expect.objectContaining({
        alertId: 'ALERT_001',
        dispatchedAt: expect.any(String),
        channels: { slack: 'sent', email: 'sent' },
      })
    );
  });
});
```

- [ ] **Step 2: Run the tests and confirm RED**

Run: `npm test -- tests/compliance/alert-router.test.js`

Expected output: the suite fails at import.
```
Cannot find module '../../src/compliance/alert-router' from 'tests/compliance/alert-router.test.js'
Test Suites: 1 failed, 1 total
```
Exit code is non-zero.

- [ ] **Step 3: Commit**

```
git add tests/compliance/alert-router.test.js
git commit -m "Add failing tests for alert routing (aml.2)"
```

---

## Task 2 — Slack dispatch (AC1: T1, T2)

**Files:** Create `src/compliance/alert-router.js`

- [ ] **Step 1: Write the minimal Slack-only implementation**

```js
'use strict';

const SLACK_CHANNEL = '#aml-alerts';

function createAlertRouter({ slackClient }) {
  function buildSlackText(payload) {
    return `AML threshold breach ${payload.alertId}: amount ${payload.amount}, customer ${payload.customerId}, breached at ${payload.breachTimestamp}`;
  }

  async function sendSlack(payload) {
    return slackClient.chat.postMessage({
      channel: SLACK_CHANNEL,
      text: buildSlackText(payload),
    });
  }

  async function routeAlert(payload) {
    await sendSlack(payload);
  }

  return { routeAlert };
}

module.exports = createAlertRouter;
```

- [ ] **Step 2: Run tests**

Run: `npm test -- tests/compliance/alert-router.test.js`

Expected: T1 and T2 pass. T3–T8 fail. Summary: `Tests: 6 failed, 2 passed, 8 total`.

- [ ] **Step 3: Commit**

```
git add src/compliance/alert-router.js
git commit -m "Post breach alerts to #aml-alerts Slack channel"
```

---

## Task 3 — Email dispatch (AC2: T3, T4)

**Files:** Modify `src/compliance/alert-router.js`

- [ ] **Step 1: Add the email path**

Add this constant under `SLACK_CHANNEL`:

```js
const COMPLIANCE_EMAIL = 'compliance@enterprise.com';
```

Add these functions inside `createAlertRouter`, after `sendSlack`:

```js
  function buildEmailText(payload) {
    return `${buildSlackText(payload)}\n\nAlert ID: ${payload.alertId}`;
  }

  async function sendEmail(payload) {
    return emailTransport.sendMail({
      to: COMPLIANCE_EMAIL,
      subject: `AML Threshold Breach — ${payload.alertId}`,
      text: buildEmailText(payload),
    });
  }
```

Change the factory signature to `function createAlertRouter({ slackClient, emailTransport })`.

Replace `routeAlert` with this sequential version. Task 4 replaces it again.

```js
  async function routeAlert(payload) {
    await sendSlack(payload);
    await sendEmail(payload);
  }
```

- [ ] **Step 2: Run tests**

Run: `npm test -- tests/compliance/alert-router.test.js`

Expected: T1–T4 pass. T5–T8 fail. Summary: `Tests: 4 failed, 4 passed, 8 total`. T5 and T6 fail because the sequential `await` throws when Slack rejects.

- [ ] **Step 3: Commit**

```
git add src/compliance/alert-router.js
git commit -m "Send breach alert email to compliance mailbox"
```

---

## Task 4 — Partial failure, never throws (AC3: T5, T6)

**Files:** Modify `src/compliance/alert-router.js`

- [ ] **Step 1: Replace `routeAlert` with the settled version**

`sendSlack` and `sendEmail` are already `async`, so a synchronous throw inside a transport also becomes a rejection. `Promise.allSettled` keeps the two channels independent.

```js
  async function routeAlert(payload) {
    const [slackOutcome, emailOutcome] = await Promise.allSettled([
      sendSlack(payload),
      sendEmail(payload),
    ]);
    return {
      slack: slackOutcome.status === 'fulfilled' ? 'sent' : 'failed',
      email: emailOutcome.status === 'fulfilled' ? 'sent' : 'failed',
    };
  }
```

- [ ] **Step 2: Run tests**

Run: `npm test -- tests/compliance/alert-router.test.js`

Expected: T1–T6 pass. T7 and T8 fail. Summary: `Tests: 2 failed, 6 passed, 8 total`.

- [ ] **Step 3: Commit**

```
git add src/compliance/alert-router.js
git commit -m "Return per-channel status and never throw on delivery failure"
```

---

## Task 5 — Audit trail (NFR-1: T7, T8)

**Files:** Modify `src/compliance/alert-router.js`

- [ ] **Step 1: Change the factory signature and add the audit write**

Change the signature to `function createAlertRouter({ slackClient, emailTransport, auditLog })`.

Replace `routeAlert` with:

```js
  async function routeAlert(payload) {
    const [slackOutcome, emailOutcome] = await Promise.allSettled([
      sendSlack(payload),
      sendEmail(payload),
    ]);
    const result = {
      slack: slackOutcome.status === 'fulfilled' ? 'sent' : 'failed',
      email: emailOutcome.status === 'fulfilled' ? 'sent' : 'failed',
    };
    try {
      auditLog.log({
        event: 'aml.alert.dispatch',
        alertId: payload.alertId,
        dispatchedAt: new Date().toISOString(),
        channels: { slack: result.slack, email: result.email },
      });
    } catch (_err) {
      // An audit write failure must not break the never-throws contract.
      // OPEN RISK: this failure is silent. See plan notes.
    }
    return result;
  }
```

- [ ] **Step 2: Run tests**

Run: `npm test -- tests/compliance/alert-router.test.js`

Expected: all 8 pass. Summary: `Tests: 8 passed, 8 total`.

- [ ] **Step 3: Run the full suite**

Run: `npm test`

Expected: exit code 0, no regressions elsewhere.

- [ ] **Step 4: Commit**

```
git add src/compliance/alert-router.js
git commit -m "Audit-log every alert dispatch attempt with per-channel status"
```

---

## Self-review checklist

- [x] Exact file paths, no placeholders
- [x] Complete code for every task (Tasks 3–5 show the exact replacement or addition)
- [x] Test written before implementation in every task
- [x] Expected output stated for every run command
- [x] Commit messages in imperative mood
- [x] Each task covers one AC or NFR
- [x] Scope: no SAR, no MLRO, no threshold detection, no deduplication, no UI
- [x] Audit uses `auditLog.log` from `src/audit/audit-logger.js` (injected), not `console.log`
- [ ] Open risk: audit write failure is swallowed (Task 5). Tech lead must decide whether a failed FCA audit write should halt, alert, or be recorded elsewhere. This is outside the current contract.
- [ ] Open risk: the real `slackClient`, `emailTransport` and `auditLogger` must be wired by the caller. That wiring is not part of this story.

---

## Pipeline state

Not written. This environment has no file-write tool. Run the state update in the project repository. The story should be set to `stage: "implementation-plan"`, `health: "green"`, with the 5 tasks listed in the `tasks` array, each pointing at `artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md`.

## Next step

Single session, so I recommend option 2: run `/tdd` task by task from Task 1. Subagent execution is not needed for five tasks in one file.