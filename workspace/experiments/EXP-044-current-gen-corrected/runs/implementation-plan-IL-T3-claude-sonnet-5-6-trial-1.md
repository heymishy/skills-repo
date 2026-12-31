Save path: artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md

# Implementation Plan: aml.2, Route threshold breach alerts to compliance channels

**Feature:** 2026-06-13-aml-threshold-monitoring | **Story:** aml.2 | **Branch:** `feature/aml.2`
**Oversight:** Medium (tech lead awareness required) | **Test command:** `npm test`

**Loaded:** ACs: 3 plus NFR-1 | Planned tests: 8 (T1–T8) | Architecture constraint: every dispatch is audit logged through `src/audit/audit-logger.js`, never `console.log`.

No AC verification script or `.github/context.yml` was supplied, so canonical stage names are used.

**Goal:** `routeAlert(payload)` sends a Slack message and an email, and writes an audit entry for each dispatch.

## Decisions and open points

| # | Point | Plan's position |
|---|---|---|
| 1 | The DoR says `routeAlert` is exported from the module, but the codebase pattern exports a `createAlertRouter` factory. | Follow the codebase pattern. `routeAlert` is a method on the returned router. |
| 2 | **For the tech lead, before merge:** the contract says "never throws", but `auditLogger.log` can throw, and audit logging is mandatory. | Keep "never throws" and raise a process warning (Task 5). The warning is **not** audit evidence, so that entry is lost. If the caller must be told, change the contract. |
| 3 | **Check before merge:** the logger writes to `logs/audit.jsonl` and does not create `logs/`. If the directory is missing, every audit write fails. Mocked tests will not show this. | Confirm the directory exists and is writable and persistent in each environment. |
| 4 | T8 and AC3 do not cover all of NFR-1 or both failure directions. | Add tests for channels attempted, timestamp, email failure, both channels failing and the default logger. |
| 5 | The Slack client and nodemailer transport wiring is not in the files to touch. | Inject both. Whoever wires the router must confirm the transport sets a default `from` address. |
| 6 | The test framework is not stated. | Jest is assumed. Check `package.json` first and adapt the test syntax if it differs. |

## File map

| Action | File | Responsibility |
|---|---|---|
| Create | `src/compliance/alert-router.js` | Format, dispatch and audit alerts |
| Create | `tests/compliance/alert-router.test.js` | Unit tests for AC1–AC3 and NFR-1 |

File map confirmation: taken as "looks good".

Do not merge before Task 4, because earlier commits send alerts without audit logging.

---

## Task 1: Send the Slack alert (AC1)
**Model class:** fast/cheap

**Step 1: Write the failing test.** Create `tests/compliance/alert-router.test.js`:

```js
'use strict';

const createAlertRouter = require('../../src/compliance/alert-router');

const payload = {
  alertId: 'ALERT_001',
  amount: 15000,
  customerId: 'CUST_42',
  breachTimestamp: '2026-06-13T10:00:00.000Z',
};

function makeDeps() {
  return {
    slack: { chat: { postMessage: jest.fn().mockResolvedValue({ ok: true }) } },
    email: { sendMail: jest.fn().mockResolvedValue({ messageId: 'm1' }) },
    audit: { log: jest.fn() },
  };
}

function route(deps) {
  return createAlertRouter(deps.slack, deps.email, deps.audit).routeAlert(payload);
}

afterEach(() => jest.restoreAllMocks());

describe('AC1: Slack alert', () => {
  test('T1: posts to #aml-alerts', async () => {
    const deps = makeDeps();
    await route(deps);
    expect(deps.slack.chat.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ channel: '#aml-alerts' })
    );
  });

  test('T2: message contains the payload details', async () => {
    const deps = makeDeps();
    await route(deps);
    const { text } = deps.slack.chat.postMessage.mock.calls[0][0];
    for (const value of Object.values(payload)) {
      expect(text).toContain(String(value));
    }
  });
});
```

**Step 2: Run it (RED).**
`npm test -- tests/compliance/alert-router.test.js`
Expected: FAIL, `Cannot find module '../../src/compliance/alert-router'`.

**Step 3: Implement.** Create `src/compliance/alert-router.js`:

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
      await slackClient.chat.postMessage({ channel: SLACK_CHANNEL, text: formatAlert(payload) });
      return { slack: 'sent' };
    },
  };
}

module.exports = createAlertRouter;
```

**Step 4: Run it (GREEN).**
`npm test -- tests/compliance/alert-router.test.js`
Expected: `Tests: 2 passed, 2 total`

**Step 5: Commit.**
```bash
git add src/compliance/alert-router.js tests/compliance/alert-router.test.js
git commit -m "Add Slack dispatch for AML breach alerts (aml.2)"
```

## Task 2: Send the compliance email (AC2, completes AC1)
**Model class:** fast/cheap

**Step 1: Write the failing tests.** Append to the test file:

```js
describe('AC2: compliance email', () => {
  test('T3: sends to compliance with the alert subject', async () => {
    const deps = makeDeps();
    await route(deps);
    expect(deps.email.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'compliance@enterprise.com',
        subject: 'AML Threshold Breach — ALERT_001',
      })
    );
  });

  test('T4: email body contains the alert ID', async () => {
    const deps = makeDeps();
    await route(deps);
    expect(deps.email.sendMail.mock.calls[0][0].text).toContain('ALERT_001');
  });

  test('AC1: reports both channels as sent', async () => {
    await expect(route(makeDeps())).resolves.toEqual({ slack: 'sent', email: 'sent' });
  });
});
```

**Step 2: Run (RED).**
`npm test -- tests/compliance/alert-router.test.js`
Expected: `Tests: 3 failed, 2 passed, 5 total`

**Step 3: Implement.** In `src/compliance/alert-router.js`, add below `SLACK_CHANNEL`:

```js
const COMPLIANCE_EMAIL = 'compliance@enterprise.com';
```

Replace `routeAlert` with:

```js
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
```

**Step 4: Run (GREEN).**
`npm test -- tests/compliance/alert-router.test.js`
Expected: `Tests: 5 passed, 5 total`

**Step 5: Commit.**
```bash
git add src/compliance/alert-router.js tests/compliance/alert-router.test.js
git commit -m "Add compliance email dispatch for AML alerts (aml.2)"
```

## Task 3: Tolerate channel failures (AC3)
**Model class:** balanced

**Step 1: Write the failing tests.** Append to the test file:

```js
describe('AC3: delivery failure', () => {
  const unavailable = () => Object.assign(new Error('Service Unavailable'), { statusCode: 503 });

  test('T5: Slack 503 still sends the email', async () => {
    const deps = makeDeps();
    deps.slack.chat.postMessage.mockRejectedValue(unavailable());
    await expect(route(deps)).resolves.toEqual({ slack: 'failed', email: 'sent' });
    expect(deps.email.sendMail).toHaveBeenCalledTimes(1);
  });

  test('T6: does not throw when a client throws synchronously', async () => {
    const deps = makeDeps();
    deps.slack.chat.postMessage.mockImplementation(() => { throw unavailable(); });
    await expect(route(deps)).resolves.toEqual({ slack: 'failed', email: 'sent' });
  });

  test('email failure is reported without losing Slack', async () => {
    const deps = makeDeps();
    deps.email.sendMail.mockRejectedValue(unavailable());
    await expect(route(deps)).resolves.toEqual({ slack: 'sent', email: 'failed' });
  });

  test('both channels failing is reported', async () => {
    const deps = makeDeps();
    deps.slack.chat.postMessage.mockRejectedValue(unavailable());
    deps.email.sendMail.mockRejectedValue(unavailable());
    await expect(route(deps)).resolves.toEqual({ slack: 'failed', email: 'failed' });
  });
});
```

**Step 2: Run (RED).**
`npm test -- tests/compliance/alert-router.test.js`
Expected: `Tests: 4 failed, 5 passed, 9 total`

**Step 3: Implement.** Add above `createAlertRouter`:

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

Replace `routeAlert` with:

```js
    async routeAlert(payload) {
      const text = formatAlert(payload);
      const [slack, email] = await Promise.all([
        attempt(() => slackClient.chat.postMessage({ channel: SLACK_CHANNEL, text })),
        attempt(() => emailTransport.sendMail({
          to: COMPLIANCE_EMAIL,
          subject: `AML Threshold Breach — ${payload.alertId}`,
          text,
        })),
      ]);
      return { slack, email };
    },
```

**Step 4: Run (GREEN).**
`npm test -- tests/compliance/alert-router.test.js`
Expected: `Tests: 9 passed, 9 total`

**Step 5: Commit.**
```bash
git add src/compliance/alert-router.js tests/compliance/alert-router.test.js
git commit -m "Handle channel delivery failures in AML alert router (aml.2)"
```

## Task 4: Audit every dispatch (NFR-1)
**Model class:** balanced

**Step 1: Write the failing tests.** Append to the test file:

```js
describe('NFR-1: audit trail', () => {
  test('T7: logs exactly once per call', async () => {
    const deps = makeDeps();
    await route(deps);
    expect(deps.audit.log).toHaveBeenCalledTimes(1);
  });

  test('T8: entry has alert ID, timestamp, channels and statuses', async () => {
    const deps = makeDeps();
    await route(deps);
    expect(deps.audit.log).toHaveBeenCalledWith({
      alertId: 'ALERT_001',
      timestamp: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      channelsAttempted: ['slack', 'email'],
      slack: 'sent',
      email: 'sent',
    });
  });

  test('logs failed deliveries', async () => {
    const deps = makeDeps();
    deps.slack.chat.postMessage.mockRejectedValue(new Error('503'));
    deps.email.sendMail.mockRejectedValue(new Error('SMTP down'));
    await route(deps);
    expect(deps.audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ slack: 'failed', email: 'failed' })
    );
  });

  test('uses the shared audit logger by default', async () => {
    const auditLogger = require('../../src/audit/audit-logger');
    const spy = jest.spyOn(auditLogger, 'log').mockImplementation(() => {});
    const deps = makeDeps();
    await createAlertRouter(deps.slack, deps.email).routeAlert(payload);
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
```

**Step 2: Run (RED).**
`npm test -- tests/compliance/alert-router.test.js`
Expected: `Tests: 4 failed, 9 passed, 13 total`

**Step 3: Implement.** Add below `'use strict';`:

```js
const auditLogger = require('../audit/audit-logger');
```

Change the factory signature:

```js
function createAlertRouter(slackClient, emailTransport, auditLog = auditLogger) {
```

In `routeAlert`, replace `return { slack, email };` with:

```js
      auditLog.log({
        alertId: payload.alertId,
        timestamp: new Date().toISOString(),
        channelsAttempted: ['slack', 'email'],
        slack,
        email,
      });
      return { slack, email };
```

**Step 4: Run (GREEN).**
`npm test -- tests/compliance/alert-router.test.js`
Expected: `Tests: 13 passed, 13 total`

**Step 5: Commit.**
```bash
git add src/compliance/alert-router.js tests/compliance/alert-router.test.js
git commit -m "Audit log every AML alert dispatch (aml.2)"
```

## Task 5: Surface audit write failures without throwing (contract, NFR-1)
**Model class:** balanced

**Step 1: Write the failing test.** Append to the test file:

```js
describe('audit write failure', () => {
  test('returns statuses and raises a warning', async () => {
    const warn = jest.spyOn(process, 'emitWarning').mockImplementation(() => {});
    const deps = makeDeps();
    deps.audit.log.mockImplementation(() => { throw new Error('ENOENT'); });
    await expect(route(deps)).resolves.toEqual({ slack: 'sent', email: 'sent' });
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('ALERT_001'),
      'AuditWriteFailure'
    );
  });
});
```

**Step 2: Run (RED).**
`npm test -- tests/compliance/alert-router.test.js`
Expected: `Tests: 1 failed, 13 passed, 14 total`

**Step 3: Implement.** Replace the `auditLog.log({...});` call with:

```js
      try {
        auditLog.log({
          alertId: payload.alertId,
          timestamp: new Date().toISOString(),
          channelsAttempted: ['slack', 'email'],
          slack,
          email,
        });
      } catch (err) {
        process.emitWarning(
          `Audit write failed for ${payload.alertId} (slack: ${slack}, email: ${email}): ${err.message}`,
          'AuditWriteFailure'
        );
      }
```

**Step 4: Run (GREEN), then the full suite.**
`npm test -- tests/compliance/alert-router.test.js`
Expected: `Tests: 14 passed, 14 total`
`npm test`
Expected: exit code 0 with no failures.

**Step 5: Commit.**
```bash
git add src/compliance/alert-router.js tests/compliance/alert-router.test.js
git commit -m "Warn when AML alert audit write fails (aml.2)"
```

---

## Self-review

- Every task has exact paths, code, a test before its implementation, expected output and a commit message.
- AC1 is covered by Tasks 1–2, AC2 by Task 2, AC3 by Task 3 and NFR-1 by Tasks 4–5.
- No SAR filing, MLRO escalation, detection, deduplication or UI work is included.
- Expected outputs are predictions. Nothing has been run.

## Handoff status

**Nothing has been saved or written.** I have no file or command tools in this run, so the plan exists only in this reply.

- **Plan:** save it to the path on the first line.
- **Pipeline state: not updated.** Apply this to story `aml.2` in `.github/pipeline-state.json`, following the fetch-from-master and local-merge procedure. Set `updatedAt` at write time, leave the feature-level `updatedAt` alone, and set the parent epic to `in-progress`.

```json
{
  "stage": "implementation-plan",
  "health": "green",
  "tasks": [
    { "id": "task-1", "name": "Send Slack alert", "tddState": "not-started", "file": "artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md" },
    { "id": "task-2", "name": "Send compliance email", "tddState": "not-started", "file": "artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md" },
    { "id": "task-3", "name": "Tolerate channel failures", "tddState": "not-started", "file": "artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md" },
    { "id": "task-4", "name": "Audit every dispatch", "tddState": "not-started", "file": "artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md" },
    { "id": "task-5", "name": "Surface audit write failures", "tddState": "not-started", "file": "artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md" }
  ]
}
```

- **Timing record: not written.** No start time was captured.

**Next step:** option 1, run `/subagent-execution`. Raise decision 2 and check 3 with the tech lead before merge.