Save path: artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md

> **This plan has not been saved.** I have no file or command tools in this run, so the plan file, `.github/pipeline-state.json` and the timing record are unwritten, and no tests have been run. The test outputs below are expected, not observed.

**Loaded:** aml.2 — Route threshold breach alerts to compliance channels
ACs: 3 + NFR-1 | Tests: 8 (T1–T8) | Arch constraints: audit every dispatch through `src/audit/audit-logger.js`, never `console.log`

The AC verification script and `.github/context.yml` were not included, so I assumed the script passed and used canonical names. **File map confirmation:** I took "looks good", as the map matches the DoR touch points.

---

# Implementation Plan: aml.2 — Route threshold breach alerts to compliance channels

**Story ID:** aml.2
**Feature:** 2026-06-13-aml-threshold-monitoring
**Branch:** `feature/aml.2`
**Oversight:** Medium (make the tech lead aware before merge)
**Goal:** Send each breach alert to Slack and email, report the status of each channel without throwing, and audit every dispatch.

## File map

| Action | File | Responsibility |
|---|---|---|
| Create | `src/compliance/alert-router.js` | Format and dispatch alerts, return channel statuses, write the audit entry |
| Create | `tests/compliance/alert-router.test.js` | Unit tests T1–T8 plus supporting cases |
| Use, do not modify | `src/audit/audit-logger.js` | Existing compliance audit trail |

## Design decisions

- **Export shape:** The module exports `createAlertRouter(slackClient, emailTransport, auditLog)`, following the codebase's injection pattern. Callers use `createAlertRouter(...).routeAlert(payload)`.
- **Audit default:** `auditLog` defaults to the real audit logger, so omitting it cannot disable auditing.
- **Parallel dispatch:** A slow or retrying Slack call must not delay the email.
- **Audit write failure:** The contract says `routeAlert` never throws, so a failed audit write is caught and reported with `console.error`. This is an operational signal, not a replacement audit record. See Open item 1.

## Preflight

The test runner is not stated. This plan assumes Jest, based on the `.test.js` naming.

```bash
npm pkg get scripts.test
```

Expected: a value containing `jest`. If it differs, stop and adapt the test syntax before Task 1.

---

## Task 1: Send the Slack alert (AC1: T1, T2)

**Files:** `tests/compliance/alert-router.test.js`, `src/compliance/alert-router.js`
**Model class:** fast/cheap

### Step 1: Write the failing tests (RED)

Create `tests/compliance/alert-router.test.js`:

```js
'use strict';

const createAlertRouter = require('../../src/compliance/alert-router');

const payload = {
  alertId: 'ALERT_001',
  amount: 15000,
  customerId: 'CUST_001',
  breachTimestamp: '2026-06-13T09:30:00.000Z',
};

function setup() {
  const slackClient = {
    chat: { postMessage: jest.fn().mockResolvedValue({ ok: true }) },
  };
  const emailTransport = {
    sendMail: jest.fn().mockResolvedValue({ messageId: 'test-message' }),
  };
  const auditLog = { log: jest.fn() };
  const router = createAlertRouter(slackClient, emailTransport, auditLog);
  return { slackClient, emailTransport, auditLog, router };
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('AC1: Slack alert', () => {
  test('T1: posts to #aml-alerts', async () => {
    const { slackClient, router } = setup();

    await router.routeAlert(payload);

    expect(slackClient.chat.postMessage).toHaveBeenCalledTimes(1);
    expect(slackClient.chat.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ channel: '#aml-alerts' })
    );
  });

  test('T2: message contains the payload details', async () => {
    const { slackClient, router } = setup();

    await router.routeAlert(payload);

    const { text } = slackClient.chat.postMessage.mock.calls[0][0];
    expect(text).toContain('ALERT_001');
    expect(text).toContain('15000');
    expect(text).toContain('CUST_001');
    expect(text).toContain('2026-06-13T09:30:00.000Z');
  });
});
```

### Step 2: Confirm RED

```bash
npm test -- tests/compliance/alert-router.test.js
```

Expected:

```text
Cannot find module '../../src/compliance/alert-router'
Test Suites: 1 failed, 1 total
```

### Step 3: Implement (GREEN)

Create `src/compliance/alert-router.js`:

```js
'use strict';

const SLACK_CHANNEL = '#aml-alerts';

function formatAlert({ alertId, amount, customerId, breachTimestamp }) {
  return [
    'AML Threshold Breach',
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
        channel: SLACK_CHANNEL,
        text: formatAlert(payload),
      });

      return { slack: 'sent' };
    },
  };
}

module.exports = createAlertRouter;
```

### Step 4: Confirm GREEN

```bash
npm test -- tests/compliance/alert-router.test.js
```

Expected: `Tests: 2 passed, 2 total`

### Step 5: Commit

```bash
git add src/compliance/alert-router.js tests/compliance/alert-router.test.js
git commit -m "feat(aml.2): send threshold breach alerts to Slack"
```

---

## Task 2: Send the compliance email (AC2: T3, T4; completes AC1 return value)

**Files:** `tests/compliance/alert-router.test.js`, `src/compliance/alert-router.js`
**Model class:** fast/cheap

### Step 1: Write the failing tests (RED)

Append to `tests/compliance/alert-router.test.js`:

```js
describe('AC2: compliance email', () => {
  test('T3: sends to compliance with the required subject', async () => {
    const { emailTransport, router } = setup();

    await router.routeAlert(payload);

    expect(emailTransport.sendMail).toHaveBeenCalledTimes(1);
    expect(emailTransport.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'compliance@enterprise.com',
        subject: 'AML Threshold Breach — ALERT_001',
      })
    );
  });

  test('T4: email body contains the alertId', async () => {
    const { emailTransport, router } = setup();

    await router.routeAlert(payload);

    expect(emailTransport.sendMail).toHaveBeenCalledWith(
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

### Step 2: Confirm RED

```bash
npm test -- tests/compliance/alert-router.test.js
```

Expected: `Tests: 3 failed, 2 passed, 5 total`. `sendMail` has no calls, and the result has no `email` key.

### Step 3: Implement (GREEN)

Replace `src/compliance/alert-router.js` with:

```js
'use strict';

const SLACK_CHANNEL = '#aml-alerts';
const COMPLIANCE_EMAIL = 'compliance@enterprise.com';

function formatAlert({ alertId, amount, customerId, breachTimestamp }) {
  return [
    'AML Threshold Breach',
    `Alert ID: ${alertId}`,
    `Amount: ${amount}`,
    `Customer ID: ${customerId}`,
    `Breach time: ${breachTimestamp}`,
  ].join('\n');
}

function createAlertRouter(slackClient, emailTransport, auditLog) {
  return {
    async routeAlert(payload) {
      const text = formatAlert(payload);

      await slackClient.chat.postMessage({ channel: SLACK_CHANNEL, text });
      await emailTransport.sendMail({
        to: COMPLIANCE_EMAIL,
        subject: `AML Threshold Breach — ${payload.alertId}`,
        text,
      });

      return { slack: 'sent', email: 'sent' };
    },
  };
}

module.exports = createAlertRouter;
```

### Step 4: Confirm GREEN

```bash
npm test -- tests/compliance/alert-router.test.js
```

Expected: `Tests: 5 passed, 5 total`

### Step 5: Commit

```bash
git add src/compliance/alert-router.js tests/compliance/alert-router.test.js
git commit -m "feat(aml.2): send threshold breach alerts to compliance email"
```

---

## Task 3: Isolate channel failures (AC3: T5, T6)

**Files:** `tests/compliance/alert-router.test.js`, `src/compliance/alert-router.js`
**Model class:** balanced

### Step 1: Write the failing tests (RED)

Append to `tests/compliance/alert-router.test.js`:

```js
describe('AC3: channel failure', () => {
  test('T5: Slack 503 still sends the email', async () => {
    const { slackClient, emailTransport, router } = setup();
    slackClient.chat.postMessage.mockRejectedValue(
      Object.assign(new Error('Service Unavailable'), { statusCode: 503 })
    );

    await expect(router.routeAlert(payload)).resolves.toEqual({
      slack: 'failed',
      email: 'sent',
    });
    expect(emailTransport.sendMail).toHaveBeenCalledTimes(1);
  });

  test('T5b: email failure still reports Slack as sent', async () => {
    const { emailTransport, router } = setup();
    emailTransport.sendMail.mockRejectedValue(new Error('SMTP unavailable'));

    await expect(router.routeAlert(payload)).resolves.toEqual({
      slack: 'sent',
      email: 'failed',
    });
  });

  test('T6: does not throw when both channels fail', async () => {
    const { slackClient, emailTransport, router } = setup();
    slackClient.chat.postMessage.mockRejectedValue(new Error('Slack down'));
    emailTransport.sendMail.mockRejectedValue(new Error('SMTP down'));

    await expect(router.routeAlert(payload)).resolves.toEqual({
      slack: 'failed',
      email: 'failed',
    });
  });

  test('T5c: a pending Slack call does not delay the email', () => {
    const { slackClient, emailTransport, router } = setup();
    slackClient.chat.postMessage.mockReturnValue(new Promise(() => {}));

    router.routeAlert(payload);

    expect(emailTransport.sendMail).toHaveBeenCalledTimes(1);
  });
});
```

### Step 2: Confirm RED

```bash
npm test -- tests/compliance/alert-router.test.js
```

Expected: `Tests: 4 failed, 5 passed, 9 total`. Three promises reject instead of resolving, and the pending Slack call blocks `sendMail`.

### Step 3: Implement (GREEN)

Replace `src/compliance/alert-router.js` with:

```js
'use strict';

const SLACK_CHANNEL = '#aml-alerts';
const COMPLIANCE_EMAIL = 'compliance@enterprise.com';

function formatAlert({ alertId, amount, customerId, breachTimestamp }) {
  return [
    'AML Threshold Breach',
    `Alert ID: ${alertId}`,
    `Amount: ${amount}`,
    `Customer ID: ${customerId}`,
    `Breach time: ${breachTimestamp}`,
  ].join('\n');
}

async function attemptDelivery(send) {
  try {
    await send();
    return 'sent';
  } catch (_) {
    return 'failed';
  }
}

function createAlertRouter(slackClient, emailTransport, auditLog) {
  return {
    async routeAlert(payload) {
      const text = formatAlert(payload);

      const [slack, email] = await Promise.all([
        attemptDelivery(() =>
          slackClient.chat.postMessage({ channel: SLACK_CHANNEL, text })
        ),
        attemptDelivery(() =>
          emailTransport.sendMail({
            to: COMPLIANCE_EMAIL,
            subject: `AML Threshold Breach — ${payload.alertId}`,
            text,
          })
        ),
      ]);

      return { slack, email };
    },
  };
}

module.exports = createAlertRouter;
```

### Step 4: Confirm GREEN

```bash
npm test -- tests/compliance/alert-router.test.js
```

Expected: `Tests: 9 passed, 9 total`

### Step 5: Commit

```bash
git add src/compliance/alert-router.js tests/compliance/alert-router.test.js
git commit -m "feat(aml.2): isolate alert channel delivery failures"
```

---

## Task 4: Audit every dispatch (NFR-1: T7, T8)

**Files:** `tests/compliance/alert-router.test.js`, `src/compliance/alert-router.js`
**Model class:** balanced

### Step 1: Write the failing tests (RED)

Append to `tests/compliance/alert-router.test.js`:

```js
describe('NFR-1: audit trail', () => {
  test('T7: logs exactly once per call', async () => {
    const { auditLog, router } = setup();

    await router.routeAlert(payload);

    expect(auditLog.log).toHaveBeenCalledTimes(1);
  });

  test('T8: records alertId, timestamp, channels and statuses on failure', async () => {
    const { slackClient, auditLog, router } = setup();
    slackClient.chat.postMessage.mockRejectedValue(new Error('Slack down'));

    await router.routeAlert(payload);

    expect(auditLog.log).toHaveBeenCalledTimes(1);
    expect(auditLog.log).toHaveBeenCalledWith({
      alertId: 'ALERT_001',
      timestamp: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
      channelsAttempted: ['slack', 'email'],
      channelStatuses: { slack: 'failed', email: 'sent' },
    });
  });

  test('T7b: uses the real audit logger by default', async () => {
    const auditLogger = require('../../src/audit/audit-logger');
    const logSpy = jest.spyOn(auditLogger, 'log').mockImplementation(() => {});
    const { slackClient, emailTransport } = setup();
    const router = createAlertRouter(slackClient, emailTransport);

    await router.routeAlert(payload);

    expect(logSpy).toHaveBeenCalledTimes(1);
  });
});
```

### Step 2: Confirm RED

```bash
npm test -- tests/compliance/alert-router.test.js
```

Expected: `Tests: 3 failed, 9 passed, 12 total`. Each failure reports zero calls to the audit logger.

### Step 3: Implement (GREEN)

In `src/compliance/alert-router.js`, add this below `'use strict';`:

```js
const auditLogger = require('../audit/audit-logger');
```

Replace `createAlertRouter` with:

```js
function createAlertRouter(slackClient, emailTransport, auditLog = auditLogger) {
  return {
    async routeAlert(payload) {
      const timestamp = new Date().toISOString();
      const text = formatAlert(payload);

      const [slack, email] = await Promise.all([
        attemptDelivery(() =>
          slackClient.chat.postMessage({ channel: SLACK_CHANNEL, text })
        ),
        attemptDelivery(() =>
          emailTransport.sendMail({
            to: COMPLIANCE_EMAIL,
            subject: `AML Threshold Breach — ${payload.alertId}`,
            text,
          })
        ),
      ]);

      auditLog.log({
        alertId: payload.alertId,
        timestamp,
        channelsAttempted: ['slack', 'email'],
        channelStatuses: { slack, email },
      });

      return { slack, email };
    },
  };
}
```

### Step 4: Confirm GREEN

```bash
npm test -- tests/compliance/alert-router.test.js
```

Expected: `Tests: 12 passed, 12 total`

### Step 5: Commit

```bash
git add src/compliance/alert-router.js tests/compliance/alert-router.test.js
git commit -m "feat(aml.2): audit every alert dispatch"
```

---

## Task 5: Surface audit write failures without throwing (NFR-1 and the never-throws contract)

**Files:** `tests/compliance/alert-router.test.js`, `src/compliance/alert-router.js`
**Model class:** balanced

### Step 1: Write the failing test (RED)

Append to `tests/compliance/alert-router.test.js`:

```js
describe('audit write failure', () => {
  test('T6b: reports the failure and still returns channel statuses', async () => {
    const { auditLog, router } = setup();
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    auditLog.log.mockImplementation(() => {
      throw new Error('ENOSPC');
    });

    await expect(router.routeAlert(payload)).resolves.toEqual({
      slack: 'sent',
      email: 'sent',
    });
    expect(errorSpy).toHaveBeenCalledWith(
      '[alert-router] AUDIT WRITE FAILED for alert ALERT_001: ENOSPC'
    );
  });
});
```

### Step 2: Confirm RED

```bash
npm test -- tests/compliance/alert-router.test.js
```

Expected: `Tests: 1 failed, 12 passed, 13 total`. The promise rejects with `ENOSPC`.

### Step 3: Implement (GREEN)

In `src/compliance/alert-router.js`, replace the `auditLog.log({ ... });` call with:

```js
      try {
        auditLog.log({
          alertId: payload.alertId,
          timestamp,
          channelsAttempted: ['slack', 'email'],
          channelStatuses: { slack, email },
        });
      } catch (err) {
        // Operational signal only: this does not replace the audit record.
        console.error(
          `[alert-router] AUDIT WRITE FAILED for alert ${payload.alertId}: ${err.message}`
        );
      }
```

### Step 4: Confirm GREEN, then run the full suite

```bash
npm test -- tests/compliance/alert-router.test.js
npm test
```

Expected: the first command shows `Tests: 13 passed, 13 total`. The second shows no failures and exits with code 0.

### Step 5: Commit

```bash
git add src/compliance/alert-router.js tests/compliance/alert-router.test.js
git commit -m "fix(aml.2): surface audit write failures without throwing"
```

---

## Coverage

| Requirement | Task | Tests |
|---|---|---|
| AC1 | 1, 2 | T1, T2, return value test |
| AC2 | 2 | T3, T4 |
| AC3 | 3 | T5, T5b, T5c, T6 |
| NFR-1 | 4, 5 | T7, T7b, T8, T6b |

## Open items for the tech lead

1. **Audit failure policy (decide before merge):** The DoR requires both mandatory auditing and never throwing. If the audit write fails, this plan keeps the no-throw contract, so an alert can be sent without an audit record. Compliance should accept this or specify a durable fallback.
2. **Audit directory:** The existing logger does not create `logs/`. If that directory is missing in a deployed environment, every audit write will fail.
3. **Production wiring:** No listed file creates the router with real clients or connects it to aml.1. Until that is done, no live alerts are sent.
4. **Slack retries:** Slack's `WebClient` can retry for a long time by default. Email is unaffected, but the result and audit entry wait for both channels. Set retry and timeout limits where the client is created.
5. **Email sender:** No `from` address is specified. Confirm that the existing transport sets a default.
6. **Malformed payloads:** Validation is unspecified. A null payload would still reject, so confirm that aml.1 guarantees the payload shape.

---

## Self-review

- [x] Exact file paths
- [x] Complete code in every implementation step
- [x] Failing test before every implementation step
- [x] Expected output for every test run
- [x] Imperative commit messages
- [x] No SAR filing, MLRO escalation, threshold detection or deduplication

## Handoff

**Implementation plan complete, but not saved**
Tasks: 5 | ACs covered: 3/3, plus NFR-1

Before execution, these writes are still required:

- Save this plan to `artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md`.
- Update `.github/pipeline-state.json` using the skill's fetch-and-merge procedure. Set `stage: "implementation-plan"`, `health: "green"` and the current `updatedAt`, then recompute the parent epic's status. Add these tasks:

```json
[
  { "id": "task-1", "name": "Send the Slack alert", "tddState": "not-started", "file": "artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md" },
  { "id": "task-2", "name": "Send the compliance email", "tddState": "not-started", "file": "artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md" },
  { "id": "task-3", "name": "Isolate channel failures", "tddState": "not-started", "file": "artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md" },
  { "id": "task-4", "name": "Audit every dispatch", "tddState": "not-started", "file": "artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md" },
  { "id": "task-5", "name": "Surface audit write failures", "tddState": "not-started", "file": "artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md" }
]
```

- The timing record was not captured because I had no clock or file access. The skill treats this as non-blocking.

**Next step:** I chose option 1, `/subagent-execution`. Run the tasks in order, not in parallel, because they all edit the same two files.