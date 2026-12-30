Save path: artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md

> **Loaded:** aml.2 (Route threshold breach alerts to compliance channels)
> ACs: 3 + NFR-1 | Tests: 8 (T1-T8) | Arch constraints: audit every dispatch through `src/audit/audit-logger.js`, never `console.log`
>
> **Eval-mode choices:** I accepted the file map as "looks good" and chose option 1 (/subagent-execution) for hand-off. `.github/context.yml` was not provided, so canonical stage names and default verbosity apply.
>
> **Not written to disk:** I have no file or command tools in this run. The plan below is the content to save, and all run output is expected, not observed.

# Implementation Plan: aml.2 Route threshold breach alerts to compliance channels

**Story ID:** aml.2
**Feature:** 2026-06-13-aml-threshold-monitoring
**Branch:** `feature/aml.2`
**Oversight:** Medium (tech lead awareness required)
**Test command:** `npm test`

**Goal:** Implement `routeAlert(payload)`, which sends a Slack message and an email, audits every dispatch attempt, returns a status per channel and never throws.

**Out of scope:** SAR filing, MLRO escalation, threshold detection (aml.1), deduplication, suppression, rate limiting, review UI.

## Decisions and open points

| # | Point | Position taken in this plan |
|---|-------|-----------------------------|
| 1 | The DoR says `routeAlert` is exported, but the codebase pattern exports a factory. | Follow the pattern: `module.exports = createAlertRouter`, which returns `{ routeAlert }`. |
| 2 | **Tech lead to confirm before merge.** `auditLogger.log` uses `appendFileSync`, which can throw (for example, if `logs/` is missing). The contract says "never throws", but the audit record is mandatory. | Do not throw. Raise a `process.emitWarning` containing the alertId so the loss is visible. This is isolated in Task 5 so it is easy to change. |
| 3 | T8 checks only alertId and channel statuses, but NFR-1 also requires a timestamp and channels attempted. | The T8 test asserts all four. |
| 4 | The runner behind `npm test` is not stated. | Assume Jest and check it in pre-flight. |
| 5 | No production caller is in the DoR touch points. | Do not wire one here. The audit logger defaults to the real module, so a future caller cannot omit it by accident. |

**Notes for whoever wires the caller:**
- The email transport needs a default `from` address, because the DoR does not specify one.
- Slack's `WebClient` can retry for a long time by default. The audit entry is written after both channels settle, so configure a bounded retry policy and timeout.

## File map

| Action | File | Responsibility |
|--------|------|----------------|
| Create | `src/compliance/alert-router.js` | Format and dispatch alerts, collect statuses, write the audit entry |
| Create | `tests/compliance/alert-router.test.js` | Unit tests for AC1-AC3 and NFR-1 |
| Use, do not modify | `src/audit/audit-logger.js` | Existing audit trail |

## Pre-flight

```bash
git branch --show-current
npm test -- --version
ls -d logs
```

Expected:
- `feature/aml.2`
- A Jest version number. If another runner appears, stop and adapt the test syntax before Task 1.
- `logs`. If it is missing, report it: the existing logger does not create the directory, so production audit writes would fail.

---

## Task 1: Send the Slack message (AC1; T1, T2)

**Files:** Create `tests/compliance/alert-router.test.js`, `src/compliance/alert-router.js`
**Model class:** fast/cheap

**Step 1: Write the failing test**

Create `tests/compliance/alert-router.test.js`:

```js
'use strict';

const createAlertRouter = require('../../src/compliance/alert-router');

const payload = {
  alertId: 'ALERT_001',
  amount: 15000,
  customerId: 'CUST_042',
  breachTimestamp: '2026-06-13T09:30:00.000Z',
};

function setup() {
  const slackMock = {
    chat: { postMessage: jest.fn().mockResolvedValue({ ok: true }) },
  };
  const emailMock = {
    sendMail: jest.fn().mockResolvedValue({ messageId: 'msg-1' }),
  };
  const auditMock = { log: jest.fn() };
  const router = createAlertRouter(slackMock, emailMock, auditMock);
  return { slackMock, emailMock, auditMock, router };
}

describe('AC1: Slack message', () => {
  test('T1: posts to #aml-alerts', async () => {
    const { slackMock, router } = setup();

    await router.routeAlert(payload);

    expect(slackMock.chat.postMessage).toHaveBeenCalledTimes(1);
    expect(slackMock.chat.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ channel: '#aml-alerts' })
    );
  });

  test('T2: message contains alertId and amount', async () => {
    const { slackMock, router } = setup();

    await router.routeAlert(payload);

    const { text } = slackMock.chat.postMessage.mock.calls[0][0];
    expect(text).toContain('ALERT_001');
    expect(text).toContain('15000');
  });
});
```

**Step 2: Run the test and confirm RED**

```bash
npm test -- tests/compliance/alert-router.test.js
```

Expected:

```text
FAIL tests/compliance/alert-router.test.js
  Test suite failed to run
    Cannot find module '../../src/compliance/alert-router'
```

**Step 3: Write the implementation**

Create `src/compliance/alert-router.js`:

```js
'use strict';

const SLACK_CHANNEL = '#aml-alerts';

function formatAlert(payload) {
  return [
    'AML threshold breach',
    `Alert ID: ${payload.alertId}`,
    `Amount: ${payload.amount}`,
    `Customer ID: ${payload.customerId}`,
    `Breach time: ${payload.breachTimestamp}`,
  ].join('\n');
}

function createAlertRouter(slackClient, emailTransport, auditLog) {
  async function sendSlack(payload) {
    await slackClient.chat.postMessage({
      channel: SLACK_CHANNEL,
      text: formatAlert(payload),
    });
  }

  return {
    async routeAlert(payload) {
      await sendSlack(payload);
      return { slack: 'sent' };
    },
  };
}

module.exports = createAlertRouter;
```

**Step 4: Run the test and confirm GREEN**

```bash
npm test -- tests/compliance/alert-router.test.js
```

Expected: `Tests: 2 passed, 2 total`

**Step 5: Commit**

```bash
git add src/compliance/alert-router.js tests/compliance/alert-router.test.js
git commit -m "feat(aml.2): send threshold breach alerts to Slack"
```

---

## Task 2: Send the email and return both statuses (AC2, AC1 return value; T3, T4)

**Files:** Modify `tests/compliance/alert-router.test.js`, `src/compliance/alert-router.js`
**Model class:** fast/cheap

**Step 1: Write the failing test**

Append to `tests/compliance/alert-router.test.js`:

```js
describe('AC2: email', () => {
  test('T3: sends to compliance with the required subject', async () => {
    const { emailMock, router } = setup();

    await router.routeAlert(payload);

    expect(emailMock.sendMail).toHaveBeenCalledTimes(1);
    expect(emailMock.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'compliance@enterprise.com',
        subject: 'AML Threshold Breach — ALERT_001',
      })
    );
  });

  test('T4: body contains alertId', async () => {
    const { emailMock, router } = setup();

    await router.routeAlert(payload);

    expect(emailMock.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ text: expect.stringContaining('ALERT_001') })
    );
  });

  test('AC1: returns sent for both channels', async () => {
    const { router } = setup();

    await expect(router.routeAlert(payload)).resolves.toEqual({
      slack: 'sent',
      email: 'sent',
    });
  });
});
```

**Step 2: Run the test and confirm RED**

```bash
npm test -- tests/compliance/alert-router.test.js
```

Expected: `Tests: 3 failed, 2 passed, 5 total`. T3 and T4 report zero calls to `sendMail`, and the return value lacks `email`.

**Step 3: Write the implementation**

In `src/compliance/alert-router.js`, add below `SLACK_CHANNEL`:

```js
const COMPLIANCE_EMAIL = 'compliance@enterprise.com';
```

Replace `createAlertRouter` with:

```js
function createAlertRouter(slackClient, emailTransport, auditLog) {
  async function sendSlack(payload) {
    await slackClient.chat.postMessage({
      channel: SLACK_CHANNEL,
      text: formatAlert(payload),
    });
  }

  async function sendEmail(payload) {
    await emailTransport.sendMail({
      to: COMPLIANCE_EMAIL,
      subject: `AML Threshold Breach — ${payload.alertId}`,
      text: formatAlert(payload),
    });
  }

  return {
    async routeAlert(payload) {
      await sendSlack(payload);
      await sendEmail(payload);
      return { slack: 'sent', email: 'sent' };
    },
  };
}
```

The subject uses an em dash (`—`), not a hyphen.

**Step 4: Run the test and confirm GREEN**

```bash
npm test -- tests/compliance/alert-router.test.js
```

Expected: `Tests: 5 passed, 5 total`

**Step 5: Commit**

```bash
git add src/compliance/alert-router.js tests/compliance/alert-router.test.js
git commit -m "feat(aml.2): email threshold breach alerts to compliance"
```

---

## Task 3: Isolate channel failures (AC3; T5, T6)

**Files:** Modify `tests/compliance/alert-router.test.js`, `src/compliance/alert-router.js`
**Model class:** balanced

**Step 1: Write the failing test**

Append to `tests/compliance/alert-router.test.js`:

```js
describe('AC3: channel failure', () => {
  test('T5: Slack 503 still sends the email', async () => {
    const { slackMock, emailMock, router } = setup();
    slackMock.chat.postMessage.mockRejectedValue(new Error('Slack 503'));

    const result = await router.routeAlert(payload);

    expect(result).toEqual({ slack: 'failed', email: 'sent' });
    expect(emailMock.sendMail).toHaveBeenCalledTimes(1);
  });

  test('T5b: email failure still reports Slack as sent', async () => {
    const { emailMock, router } = setup();
    emailMock.sendMail.mockRejectedValue(new Error('SMTP down'));

    await expect(router.routeAlert(payload)).resolves.toEqual({
      slack: 'sent',
      email: 'failed',
    });
  });

  test('T6: does not throw when both channels fail', async () => {
    const { slackMock, emailMock, router } = setup();
    slackMock.chat.postMessage.mockRejectedValue(new Error('Slack 503'));
    emailMock.sendMail.mockRejectedValue(new Error('SMTP down'));

    await expect(router.routeAlert(payload)).resolves.toEqual({
      slack: 'failed',
      email: 'failed',
    });
  });

  test('T6b: does not throw when payload is missing', async () => {
    const { router } = setup();

    await expect(router.routeAlert(undefined)).resolves.toEqual({
      slack: 'failed',
      email: 'failed',
    });
  });
});
```

**Step 2: Run the test and confirm RED**

```bash
npm test -- tests/compliance/alert-router.test.js
```

Expected: `Tests: 4 failed, 5 passed, 9 total`. The first three failures surface `Slack 503` or `SMTP down`; T6b surfaces a `TypeError`.

**Step 3: Write the implementation**

In `src/compliance/alert-router.js`, add above `createAlertRouter`:

```js
async function attempt(send) {
  try {
    await send();
    return 'sent';
  } catch (_) {
    return 'failed';
  }
}
```

Replace the returned object inside `createAlertRouter` with:

```js
  return {
    async routeAlert(payload) {
      const [slack, email] = await Promise.all([
        attempt(() => sendSlack(payload)),
        attempt(() => sendEmail(payload)),
      ]);
      return { slack, email };
    },
  };
```

**Step 4: Run the test and confirm GREEN**

```bash
npm test -- tests/compliance/alert-router.test.js
```

Expected: `Tests: 9 passed, 9 total`

**Step 5: Commit**

```bash
git add src/compliance/alert-router.js tests/compliance/alert-router.test.js
git commit -m "feat(aml.2): isolate alert channel delivery failures"
```

---

## Task 4: Audit every dispatch (NFR-1; T7, T8)

**Files:** Modify `tests/compliance/alert-router.test.js`, `src/compliance/alert-router.js`
**Model class:** balanced

**Step 1: Write the failing test**

In `tests/compliance/alert-router.test.js`, add directly below `'use strict';`:

```js
jest.mock('../../src/audit/audit-logger', () => ({ log: jest.fn() }));

const defaultAuditLogger = require('../../src/audit/audit-logger');
```

Append to the end of the file:

```js
describe('NFR-1: audit trail', () => {
  test('T7: logs exactly once per call', async () => {
    const { auditMock, router } = setup();

    await router.routeAlert(payload);
    expect(auditMock.log).toHaveBeenCalledTimes(1);

    await router.routeAlert(payload);
    expect(auditMock.log).toHaveBeenCalledTimes(2);
  });

  test('T8: entry has alertId, timestamp, channels and statuses', async () => {
    const { auditMock, router } = setup();

    await router.routeAlert(payload);

    expect(auditMock.log).toHaveBeenCalledWith({
      alertId: 'ALERT_001',
      timestamp: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
      channelsAttempted: ['slack', 'email'],
      channelStatuses: { slack: 'sent', email: 'sent' },
    });
  });

  test('T8b: records failed deliveries', async () => {
    const { slackMock, auditMock, router } = setup();
    slackMock.chat.postMessage.mockRejectedValue(new Error('Slack 503'));

    await router.routeAlert(payload);

    expect(auditMock.log).toHaveBeenCalledWith(
      expect.objectContaining({
        alertId: 'ALERT_001',
        channelStatuses: { slack: 'failed', email: 'sent' },
      })
    );
  });

  test('T7b: uses src/audit/audit-logger.js by default', async () => {
    const { slackMock, emailMock } = setup();
    const router = createAlertRouter(slackMock, emailMock);

    await router.routeAlert(payload);

    expect(defaultAuditLogger.log).toHaveBeenCalledTimes(1);
  });
});
```

**Step 2: Run the test and confirm RED**

```bash
npm test -- tests/compliance/alert-router.test.js
```

Expected: `Tests: 4 failed, 9 passed, 13 total`. All four failures report zero calls to `log`.

**Step 3: Write the implementation**

In `src/compliance/alert-router.js`, add directly below `'use strict';`:

```js
const defaultAuditLog = require('../audit/audit-logger');
```

Change the factory signature to:

```js
function createAlertRouter(slackClient, emailTransport, auditLog = defaultAuditLog) {
```

Replace the returned object with:

```js
  return {
    async routeAlert(payload) {
      const alertId = payload?.alertId;
      const timestamp = new Date().toISOString();

      const [slack, email] = await Promise.all([
        attempt(() => sendSlack(payload)),
        attempt(() => sendEmail(payload)),
      ]);

      auditLog.log({
        alertId,
        timestamp,
        channelsAttempted: ['slack', 'email'],
        channelStatuses: { slack, email },
      });

      return { slack, email };
    },
  };
```

`timestamp` is when dispatch started. The logger adds its own `loggedAt`.

**Step 4: Run the test and confirm GREEN**

```bash
npm test -- tests/compliance/alert-router.test.js
```

Expected: `Tests: 13 passed, 13 total`

**Step 5: Commit**

```bash
git add src/compliance/alert-router.js tests/compliance/alert-router.test.js
git commit -m "feat(aml.2): audit every alert dispatch attempt"
```

---

## Task 5: Surface audit write failures without throwing (NFR-1, "never throws" contract)

**Files:** Modify `tests/compliance/alert-router.test.js`, `src/compliance/alert-router.js`
**Model class:** balanced
**Review flag:** Implements open point 2, which the tech lead must confirm before merge.

**Step 1: Write the failing test**

Append to `tests/compliance/alert-router.test.js`:

```js
describe('audit write failure', () => {
  test('returns statuses and emits a warning', async () => {
    const { auditMock, router } = setup();
    auditMock.log.mockImplementation(() => {
      throw new Error('ENOENT');
    });
    const warningSpy = jest
      .spyOn(process, 'emitWarning')
      .mockImplementation(() => {});

    try {
      await expect(router.routeAlert(payload)).resolves.toEqual({
        slack: 'sent',
        email: 'sent',
      });
      expect(warningSpy).toHaveBeenCalledWith(
        expect.stringContaining('ALERT_001'),
        { code: 'AML_AUDIT_WRITE_FAILED' }
      );
    } finally {
      warningSpy.mockRestore();
    }
  });
});
```

**Step 2: Run the test and confirm RED**

```bash
npm test -- tests/compliance/alert-router.test.js
```

Expected: `Tests: 1 failed, 13 passed, 14 total`. The promise rejects with `ENOENT`.

**Step 3: Write the implementation**

In `src/compliance/alert-router.js`, replace the `auditLog.log({ ... });` call with:

```js
      try {
        auditLog.log({
          alertId,
          timestamp,
          channelsAttempted: ['slack', 'email'],
          channelStatuses: { slack, email },
        });
      } catch (err) {
        process.emitWarning(
          `AML audit write failed for alert ${alertId}: ${err.message}`,
          { code: 'AML_AUDIT_WRITE_FAILED' }
        );
      }
```

**Step 4: Run the tests and confirm GREEN**

```bash
npm test -- tests/compliance/alert-router.test.js
npm test
```

Expected: the first command shows `Tests: 14 passed, 14 total`. The full suite exits 0 with no failures.

**Step 5: Commit**

```bash
git add src/compliance/alert-router.js tests/compliance/alert-router.test.js
git commit -m "fix(aml.2): surface audit write failures without throwing"
```

---

## Coverage

| AC / NFR | Tasks | Tests |
|----------|-------|-------|
| AC1 | 1, 2 | T1, T2, return value test |
| AC2 | 2 | T3, T4 |
| AC3 | 3 | T5, T5b, T6, T6b |
| NFR-1 | 4, 5 | T7, T7b, T8, T8b, audit write failure |

**Do not merge before Task 4 is complete.** Earlier commits dispatch alerts without the mandatory audit trail.

## Self-review

- [x] Exact file paths
- [x] Complete code in every Step 3
- [x] Failing test before implementation in every task
- [x] Expected output for every run command
- [x] Imperative commit messages
- [x] No scope beyond the ACs, NFR-1 and the "never throws" contract

---

## Hand-off status

**Implementation plan produced, not yet saved**
- Tasks: 5
- ACs covered: 3/3, plus NFR-1
- `pipeline-state.json`: **not written**
- `pipeline-timings.jsonl`: **not written** (I had no clock access to capture `startedAt`)

After saving the plan, apply this to the aml.2 story entry using the skill's fetch-and-merge procedure, and set `updatedAt` to the time of the write:

```json
{
  "stage": "implementation-plan",
  "health": "green",
  "tasks": [
    { "id": "task-1", "name": "Send the Slack message", "tddState": "not-started", "file": "artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md" },
    { "id": "task-2", "name": "Send the email and return both statuses", "tddState": "not-started", "file": "artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md" },
    { "id": "task-3", "name": "Isolate channel failures", "tddState": "not-started", "file": "artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md" },
    { "id": "task-4", "name": "Audit every dispatch", "tddState": "not-started", "file": "artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md" },
    { "id": "task-5", "name": "Surface audit write failures without throwing", "tddState": "not-started", "file": "artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md" }
  ]
}
```

Set the parent epic to `in-progress`, and leave the feature-level `updatedAt` unchanged.

**Next step:** Save the plan and state, then run /subagent-execution (option 1).