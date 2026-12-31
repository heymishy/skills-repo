Save path: artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md

# Implementation Plan: aml.2, Route threshold breach alerts to compliance channels

> **For the implementing agent:** Do the tasks in order. In each one, write the test, run it and see it fail, then implement. Do not skip the failing run.

**Loaded:** aml.2, Route threshold breach alerts to compliance channels
ACs: 3 + NFR-1 | Planned tests: 14 (covers T1–T8) | Arch constraint: every dispatch attempt is audited through `src/audit/audit-logger.js`, never `console.log`

**Goal:** `routeAlert(payload)` sends a Slack message and an email, logs the attempt and returns the status of each channel.
**Branch:** `feature/aml.2` | **Oversight:** Medium (tech lead awareness required) | **Test command:** `npm test`

## Decisions and assumptions

1. **Export shape:** the module exports a factory, `createAlertRouter(slackClient, emailTransport, auditLog)`, following the injection pattern in the codebase context. `routeAlert` is a method on its result, not a bare export as the DoR wording suggests.
2. **Test runner:** Jest is assumed. Before Task 1, check `package.json`. If `npm test` runs another runner, adapt the test syntax and keep the same assertions.
3. **Audit write failure:** `auditLogger.log` uses `appendFileSync` and can throw. The DoR says `routeAlert` never throws, so the router catches the error and reports it with `console.error`. This is an operational warning only, not an audit record. See Open items.
4. **Audit fields:** the definition requires "channels attempted", which the DoR and T8 omit. The log entry includes it.

## File map

| File | Action | Responsibility |
|---|---|---|
| `src/compliance/alert-router.js` | Create | Format, dispatch and audit breach alerts |
| `tests/compliance/alert-router.test.js` | Create | AC1–AC3 and NFR-1 tests |
| `src/audit/audit-logger.js` | Use, do not modify | Existing audit trail |

File map confirmed as "looks good" (non-interactive run).

---

## Task 1: AC1, send the Slack message
**Model class:** fast/cheap

**Step 1: Write the failing test** in `tests/compliance/alert-router.test.js`

```js
'use strict';

const createAlertRouter = require('../../src/compliance/alert-router');

const payload = {
  alertId: 'ALERT_001',
  amount: 15000,
  customerId: 'CUST_42',
  breachTimestamp: '2026-06-13T10:00:00.000Z',
};

let slack;
let email;
let audit;
let router;

beforeEach(() => {
  slack = { chat: { postMessage: jest.fn().mockResolvedValue({ ok: true }) } };
  email = { sendMail: jest.fn().mockResolvedValue({ messageId: 'm1' }) };
  audit = { log: jest.fn() };
  router = createAlertRouter(slack, email, audit);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('AC1: Slack message', () => {
  test('T1: posts to #aml-alerts', async () => {
    await router.routeAlert(payload);

    expect(slack.chat.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ channel: '#aml-alerts' })
    );
  });

  test('T2: message contains the payload details', async () => {
    await router.routeAlert(payload);

    const { text } = slack.chat.postMessage.mock.calls[0][0];
    expect(text).toContain('ALERT_001');
    expect(text).toContain('15000');
    expect(text).toContain('CUST_42');
    expect(text).toContain('2026-06-13T10:00:00.000Z');
  });
});
```

**Step 2: Run it (RED)**
`npm test -- tests/compliance/alert-router.test.js`
Expected: the suite fails with `Cannot find module '../../src/compliance/alert-router'`.

**Step 3: Implement** `src/compliance/alert-router.js`

```js
'use strict';

function formatDetails({ alertId, amount, customerId, breachTimestamp }) {
  return [
    `Alert ID: ${alertId}`,
    `Amount: ${amount}`,
    `Customer ID: ${customerId}`,
    `Breach time: ${breachTimestamp}`,
  ].join('\n');
}

function createAlertRouter(slackClient, emailTransport, auditLog) {
  return {
    async routeAlert(payload) {
      await slackClient.chat.postMessage({
        channel: '#aml-alerts',
        text: `AML Threshold Breach\n${formatDetails(payload)}`,
      });
      return { slack: 'sent' };
    },
  };
}

module.exports = createAlertRouter;
```

**Step 4: Run it (GREEN)**
`npm test -- tests/compliance/alert-router.test.js`
Expected: `Tests: 2 passed, 2 total`

**Step 5: Commit**
```bash
git add src/compliance/alert-router.js tests/compliance/alert-router.test.js
git commit -m "Add Slack dispatch for AML breach alerts (aml.2 AC1)"
```

---

## Task 2: AC2, send the email
**Model class:** fast/cheap

**Step 1: Write the failing tests.** Append to `tests/compliance/alert-router.test.js`:

```js
describe('AC2: email', () => {
  test('T3: sends to compliance with the alert subject', async () => {
    await router.routeAlert(payload);

    expect(email.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'compliance@enterprise.com',
        subject: 'AML Threshold Breach — ALERT_001',
      })
    );
  });

  test('T4: body contains the alertId', async () => {
    await router.routeAlert(payload);

    expect(email.sendMail.mock.calls[0][0].text).toContain('ALERT_001');
  });

  test('AC1: returns sent for both channels', async () => {
    await expect(router.routeAlert(payload)).resolves.toEqual({
      slack: 'sent',
      email: 'sent',
    });
  });
});
```

**Step 2: Run it (RED)**
`npm test -- tests/compliance/alert-router.test.js`
Expected: `Tests: 3 failed, 2 passed, 5 total`

**Step 3: Implement.** In `src/compliance/alert-router.js`, replace `createAlertRouter` with:

```js
function createAlertRouter(slackClient, emailTransport, auditLog) {
  return {
    async routeAlert(payload) {
      const details = formatDetails(payload);

      await slackClient.chat.postMessage({
        channel: '#aml-alerts',
        text: `AML Threshold Breach\n${details}`,
      });
      await emailTransport.sendMail({
        to: 'compliance@enterprise.com',
        subject: `AML Threshold Breach — ${payload.alertId}`,
        text: details,
      });

      return { slack: 'sent', email: 'sent' };
    },
  };
}
```

**Step 4: Run it (GREEN)**
Same command. Expected: `Tests: 5 passed, 5 total`

**Step 5: Commit**
```bash
git add src/compliance/alert-router.js tests/compliance/alert-router.test.js
git commit -m "Add compliance email dispatch for AML breach alerts (aml.2 AC2)"
```

---

## Task 3: AC3, survive channel failures
**Model class:** balanced

**Step 1: Write the failing tests.** Append to the test file:

```js
describe('AC3: delivery failure', () => {
  test('T5: Slack 503 still sends email', async () => {
    slack.chat.postMessage.mockRejectedValue(new Error('503'));

    await expect(router.routeAlert(payload)).resolves.toEqual({
      slack: 'failed',
      email: 'sent',
    });
    expect(email.sendMail).toHaveBeenCalledTimes(1);
  });

  test('T6: does not throw when a client throws synchronously', async () => {
    slack.chat.postMessage.mockImplementation(() => {
      throw new Error('boom');
    });

    await expect(router.routeAlert(payload)).resolves.toEqual({
      slack: 'failed',
      email: 'sent',
    });
  });

  test('email failure is reported without affecting Slack', async () => {
    email.sendMail.mockRejectedValue(new Error('SMTP down'));

    await expect(router.routeAlert(payload)).resolves.toEqual({
      slack: 'sent',
      email: 'failed',
    });
  });

  test('both channels failing is reported', async () => {
    slack.chat.postMessage.mockRejectedValue(new Error('503'));
    email.sendMail.mockRejectedValue(new Error('SMTP down'));

    await expect(router.routeAlert(payload)).resolves.toEqual({
      slack: 'failed',
      email: 'failed',
    });
  });
});
```

**Step 2: Run it (RED)**
Same command. Expected: `Tests: 4 failed, 5 passed, 9 total`

**Step 3: Implement.** Add this above `createAlertRouter`:

```js
async function attempt(send) {
  try {
    await send();
    return 'sent';
  } catch {
    return 'failed';
  }
}
```

Then replace `createAlertRouter` with:

```js
function createAlertRouter(slackClient, emailTransport, auditLog) {
  return {
    async routeAlert(payload) {
      const details = formatDetails(payload);

      const [slack, email] = await Promise.all([
        attempt(() => slackClient.chat.postMessage({
          channel: '#aml-alerts',
          text: `AML Threshold Breach\n${details}`,
        })),
        attempt(() => emailTransport.sendMail({
          to: 'compliance@enterprise.com',
          subject: `AML Threshold Breach — ${payload.alertId}`,
          text: details,
        })),
      ]);

      return { slack, email };
    },
  };
}
```

**Step 4: Run it (GREEN)**
Same command. Expected: `Tests: 9 passed, 9 total`

**Step 5: Commit**
```bash
git add src/compliance/alert-router.js tests/compliance/alert-router.test.js
git commit -m "Return per-channel status on AML alert delivery failure (aml.2 AC3)"
```

---

## Task 4: NFR-1, audit every dispatch attempt
**Model class:** balanced

**Step 1: Write the failing tests.** Add this import below the `createAlertRouter` import:

```js
const auditLogger = require('../../src/audit/audit-logger');
```

Append:

```js
describe('NFR-1: audit trail', () => {
  test('T7: logs exactly once per call', async () => {
    await router.routeAlert(payload);

    expect(audit.log).toHaveBeenCalledTimes(1);
  });

  test('T8: entry has alertId, timestamp, channels and statuses', async () => {
    await router.routeAlert(payload);

    expect(audit.log).toHaveBeenCalledWith({
      alertId: 'ALERT_001',
      timestamp: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
      channelsAttempted: ['slack', 'email'],
      deliveryStatus: { slack: 'sent', email: 'sent' },
    });
  });

  test('logs failed deliveries', async () => {
    slack.chat.postMessage.mockRejectedValue(new Error('503'));
    email.sendMail.mockRejectedValue(new Error('SMTP down'));

    await router.routeAlert(payload);

    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        deliveryStatus: { slack: 'failed', email: 'failed' },
      })
    );
  });

  test('uses the real audit logger by default', async () => {
    const spy = jest.spyOn(auditLogger, 'log').mockImplementation(() => {});

    await createAlertRouter(slack, email).routeAlert(payload);

    expect(spy).toHaveBeenCalledTimes(1);
  });

  test('audit write failure is reported and does not throw', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    audit.log.mockImplementation(() => {
      throw new Error('disk full');
    });

    await expect(router.routeAlert(payload)).resolves.toEqual({
      slack: 'sent',
      email: 'sent',
    });
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('ALERT_001'),
      expect.any(Error)
    );
  });
});
```

**Step 2: Run it (RED)**
Same command. Expected: `Tests: 5 failed, 9 passed, 14 total`

**Step 3: Implement.** Add this below `'use strict';`:

```js
const auditLogger = require('../audit/audit-logger');
```

Then replace `createAlertRouter` with:

```js
function createAlertRouter(slackClient, emailTransport, auditLog = auditLogger) {
  return {
    async routeAlert(payload) {
      const timestamp = new Date().toISOString();
      const details = formatDetails(payload);

      const [slack, email] = await Promise.all([
        attempt(() => slackClient.chat.postMessage({
          channel: '#aml-alerts',
          text: `AML Threshold Breach\n${details}`,
        })),
        attempt(() => emailTransport.sendMail({
          to: 'compliance@enterprise.com',
          subject: `AML Threshold Breach — ${payload.alertId}`,
          text: details,
        })),
      ]);

      try {
        auditLog.log({
          alertId: payload.alertId,
          timestamp,
          channelsAttempted: ['slack', 'email'],
          deliveryStatus: { slack, email },
        });
      } catch (err) {
        console.error(`AUDIT WRITE FAILED for alert ${payload.alertId}`, err);
      }

      return { slack, email };
    },
  };
}
```

**Step 4: Run it (GREEN)**
Same command, then the full suite with `npm test`.
Expected: `Tests: 14 passed, 14 total` for this file, and no failures in the full suite.

**Step 5: Commit**
```bash
git add src/compliance/alert-router.js tests/compliance/alert-router.test.js
git commit -m "Audit every AML alert dispatch attempt (aml.2 NFR-1)"
```

---

## Open items for the tech lead

Include these in the PR description.

1. **Audit failure behaviour:** under this plan an alert can be delivered with no audit record, leaving only a `console.error`. For an FCA evidence trail, confirm this is acceptable or change the contract so the failure reaches the caller.
2. **`logs/` directory:** the existing logger does not create it. If it is missing in a deployment, every audit write fails. Verify this before release.
3. **Hung channel:** the entry is written after both sends settle. A send that never settles, or a crash mid-dispatch, leaves no record. Confirm the clients have timeouts configured.
4. **Production wiring:** no task connects the real Slack client and nodemailer transport, because the DoR lists only two files. Confirm who owns that, including the email `from` address if the transport has no default.

## Self-review

- [x] Exact paths, complete code, run commands and expected output in every task
- [x] Every test comes before its implementation
- [x] Commit messages are imperative
- [x] AC1, AC2, AC3 and NFR-1 are covered, with no SAR, MLRO, detection or deduplication work

---

## Handoff

**Nothing has been written or run.** I have no file or command tools here, so the plan is not saved to the path above, and the expected test outputs are predictions. `pipeline-state.json` and `pipeline-timings.jsonl` are **not updated**.

When saving the plan, set the aml.2 story to `stage: "implementation-plan"`, `health: "green"` and a current `updatedAt`. Follow the skill's fetch-and-merge procedure, leave the feature-level `updatedAt` alone, and recompute the epic status (`in-progress`). Use this `tasks` array:

```json
[
  { "id": "task-1", "name": "Send Slack alert (AC1)", "tddState": "not-started", "file": "artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md" },
  { "id": "task-2", "name": "Send compliance email (AC2)", "tddState": "not-started", "file": "artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md" },
  { "id": "task-3", "name": "Handle channel failures (AC3)", "tddState": "not-started", "file": "artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md" },
  { "id": "task-4", "name": "Audit dispatch attempts (NFR-1)", "tddState": "not-started", "file": "artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md" }
]
```

**Next step:** option 1, `/subagent-execution` (recommended). If subagents are unavailable, use `/tdd` task by task.