Save path: artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md

I can't write the file: this environment has no tools that read or write files or run commands, so the plan is below in full, ready to save to that path.

# IL-T3 Implementation Plan — aml.2 Route threshold breach alerts to compliance channels

**Feature:** 2026-06-13-aml-threshold-monitoring
**Story:** aml.2
**Branch:** `feature/aml.2`
**Test command:** `npm test`
**Oversight:** Medium (compliance story; tech lead awareness required)
**Plan verification:** Each task is TDD-ordered: RED test first, then GREEN implementation.

---

## File map

| Path | Action | Responsibility |
|------|--------|----------------|
| `tests/compliance/alert-router.test.js` | Create | Unit tests for AC1, AC2, AC3, NFR-1 (T1–T8) |
| `src/compliance/alert-router.js` | Create | `createAlertRouter` factory exposing `routeAlert(payload)` |

`src/audit/audit-logger.js` is existing and is **not modified**. It is injected as `auditLog`.

---

## Task 1 — AC1: Slack message to `#aml-alerts` (RED)

**Test-first.** Write the failing test before any implementation exists.

**File:** `tests/compliance/alert-router.test.js`

```js
'use strict';

const createAlertRouter = require('../../src/compliance/alert-router');

function makeMocks() {
  const slackClient = {
    chat: {
      postMessage: jest.fn().mockResolvedValue({ ok: true }),
    },
  };
  const emailTransport = {
    sendMail: jest.fn().mockResolvedValue({ messageId: 'm1' }),
  };
  const auditLog = {
    log: jest.fn(),
  };
  return { slackClient, emailTransport, auditLog };
}

const payload = {
  alertId: 'ALERT_001',
  amount: 15000,
  customerId: 'CUST_42',
  breachTimestamp: '2026-06-13T10:00:00.000Z',
};

describe('AC1 — Slack message', () => {
  // T1
  test('T1: postMessage called with channel #aml-alerts', async () => {
    const { slackClient, emailTransport, auditLog } = makeMocks();
    const router = createAlertRouter(slackClient, emailTransport, auditLog);

    await router.routeAlert(payload);

    expect(slackClient.chat.postMessage).toHaveBeenCalledTimes(1);
    expect(slackClient.chat.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ channel: '#aml-alerts' })
    );
  });

  // T2
  test('T2: Slack message text contains alertId and amount', async () => {
    const { slackClient, emailTransport, auditLog } = makeMocks();
    const router = createAlertRouter(slackClient, emailTransport, auditLog);

    await router.routeAlert(payload);

    const call = slackClient.chat.postMessage.mock.calls[0][0];
    expect(call.text).toContain('ALERT_001');
    expect(call.text).toContain('15000');
  });

  test('routeAlert returns slack: sent when Slack succeeds', async () => {
    const { slackClient, emailTransport, auditLog } = makeMocks();
    const router = createAlertRouter(slackClient, emailTransport, auditLog);

    const result = await router.routeAlert(payload);

    expect(result.slack).toBe('sent');
  });
});
```

**Run:**
```
npm test -- tests/compliance/alert-router.test.js
```

**Expected output (RED):**
```
Cannot find module '../../src/compliance/alert-router'
Test Suites: 1 failed, 1 total
```

**Commit (RED checkpoint):**
```
test(aml.2): add failing tests for Slack alert routing (AC1)
```

---

## Task 2 — AC1: Slack message implementation (GREEN)

**File:** `src/compliance/alert-router.js` (create)

```js
'use strict';

function createAlertRouter(slackClient, emailTransport, auditLog) {
  return {
    async routeAlert(payload) {
      const { alertId, amount, customerId, breachTimestamp } = payload;
      const result = { slack: 'failed', email: 'failed' };

      try {
        await slackClient.chat.postMessage({
          channel: '#aml-alerts',
          text: `AML threshold breach — alertId: ${alertId}, amount: ${amount}, customerId: ${customerId}, breachTimestamp: ${breachTimestamp}`,
        });
        result.slack = 'sent';
      } catch (_) {
        result.slack = 'failed';
      }

      return result;
    },
  };
}

module.exports = createAlertRouter;
```

**Run:**
```
npm test -- tests/compliance/alert-router.test.js
```

**Expected output (GREEN for Task 1 tests):**
```
✓ T1: postMessage called with channel #aml-alerts
✓ T2: Slack message text contains alertId and amount
✓ routeAlert returns slack: sent when Slack succeeds
Test Suites: 1 passed, 1 total
```

**Commit:**
```
feat(aml.2): route Slack alert to #aml-alerts (AC1)
```

---

## Task 3 — AC2: Email to compliance (RED)

**File:** `tests/compliance/alert-router.test.js` (append to the file)

```js
describe('AC2 — Email', () => {
  // T3
  test('T3: sendMail called with correct to and subject', async () => {
    const { slackClient, emailTransport, auditLog } = makeMocks();
    const router = createAlertRouter(slackClient, emailTransport, auditLog);

    await router.routeAlert(payload);

    expect(emailTransport.sendMail).toHaveBeenCalledTimes(1);
    expect(emailTransport.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'compliance@enterprise.com',
        subject: 'AML Threshold Breach — ALERT_001',
      })
    );
  });

  // T4
  test('T4: email body contains alertId', async () => {
    const { slackClient, emailTransport, auditLog } = makeMocks();
    const router = createAlertRouter(slackClient, emailTransport, auditLog);

    await router.routeAlert(payload);

    const mail = emailTransport.sendMail.mock.calls[0][0];
    const body = mail.text || mail.html || '';
    expect(body).toContain('ALERT_001');
  });

  test('routeAlert returns email: sent when email succeeds', async () => {
    const { slackClient, emailTransport, auditLog } = makeMocks();
    const router = createAlertRouter(slackClient, emailTransport, auditLog);

    const result = await router.routeAlert(payload);

    expect(result.email).toBe('sent');
  });
});
```

**Run:**
```
npm test -- tests/compliance/alert-router.test.js
```

**Expected output (RED):**
```
✕ T3: sendMail called with correct to and subject
✕ T4: email body contains alertId
✕ routeAlert returns email: sent when email succeeds
Test Suites: 1 failed, 1 total
```

**Commit (RED checkpoint):**
```
test(aml.2): add failing tests for email routing (AC2)
```

---

## Task 4 — AC2: Email implementation (GREEN)

**File:** `src/compliance/alert-router.js` (replace the `routeAlert` body)

```js
'use strict';

function createAlertRouter(slackClient, emailTransport, auditLog) {
  return {
    async routeAlert(payload) {
      const { alertId, amount, customerId, breachTimestamp } = payload;
      const result = { slack: 'failed', email: 'failed' };

      try {
        await slackClient.chat.postMessage({
          channel: '#aml-alerts',
          text: `AML threshold breach — alertId: ${alertId}, amount: ${amount}, customerId: ${customerId}, breachTimestamp: ${breachTimestamp}`,
        });
        result.slack = 'sent';
      } catch (_) {
        result.slack = 'failed';
      }

      try {
        await emailTransport.sendMail({
          to: 'compliance@enterprise.com',
          subject: `AML Threshold Breach — ${alertId}`,
          text: `AML threshold breach detected.\nalertId: ${alertId}\namount: ${amount}\ncustomerId: ${customerId}\nbreachTimestamp: ${breachTimestamp}`,
        });
        result.email = 'sent';
      } catch (_) {
        result.email = 'failed';
      }

      return result;
    },
  };
}

module.exports = createAlertRouter;
```

**Run:**
```
npm test -- tests/compliance/alert-router.test.js
```

**Expected output (GREEN):**
```
✓ T1: postMessage called with channel #aml-alerts
✓ T2: Slack message text contains alertId and amount
✓ routeAlert returns slack: sent when Slack succeeds
✓ T3: sendMail called with correct to and subject
✓ T4: email body contains alertId
✓ routeAlert returns email: sent when email succeeds
Test Suites: 1 passed, 1 total
```

**Commit:**
```
feat(aml.2): send compliance email on threshold breach (AC2)
```

---

## Task 5 — AC3: Partial failure recovery (RED)

**File:** `tests/compliance/alert-router.test.js` (append to the file)

```js
describe('AC3 — Partial failure', () => {
  // T5
  test('T5: Slack 503 yields { slack: failed, email: sent }', async () => {
    const { slackClient, emailTransport, auditLog } = makeMocks();
    const err = Object.assign(new Error('Service Unavailable'), { statusCode: 503 });
    slackClient.chat.postMessage.mockRejectedValue(err);
    const router = createAlertRouter(slackClient, emailTransport, auditLog);

    const result = await router.routeAlert(payload);

    expect(result).toEqual({ slack: 'failed', email: 'sent' });
  });

  // T6
  test('T6: routeAlert never throws when Slack rejects', async () => {
    const { slackClient, emailTransport, auditLog } = makeMocks();
    slackClient.chat.postMessage.mockRejectedValue(new Error('boom'));
    const router = createAlertRouter(slackClient, emailTransport, auditLog);

    await expect(router.routeAlert(payload)).resolves.toBeDefined();
  });

  test('T6b: routeAlert never throws when email rejects', async () => {
    const { slackClient, emailTransport, auditLog } = makeMocks();
    emailTransport.sendMail.mockRejectedValue(new Error('smtp down'));
    const router = createAlertRouter(slackClient, emailTransport, auditLog);

    const result = await router.routeAlert(payload);

    expect(result).toEqual({ slack: 'sent', email: 'failed' });
  });
});
```

**Run:**
```
npm test -- tests/compliance/alert-router.test.js
```

**Expected output (RED for T5 and T6b only if Task 4 is absent; with Task 4 in place these should pass):**
```
✓ T5: Slack 503 yields { slack: failed, email: sent }
✓ T6: routeAlert never throws when Slack rejects
✓ T6b: routeAlert never throws when email rejects
Test Suites: 1 passed, 1 total
```

> Note: the error-handling in Task 2/4 already covers AC3, so these tests pass on first run. They are still committed as a RED-first checkpoint to lock in the contract; if any fails, the implementation is wrong and must be fixed in Task 6 before proceeding.

**Commit:**
```
test(aml.2): lock partial failure contract (AC3)
```

---

## Task 6 — AC3: Confirm no-throw contract (GREEN)

No implementation change is required beyond Task 4 (both channel calls are wrapped in `try/catch`). This task verifies the contract and is the gate before NFR-1.

**Run:**
```
npm test -- tests/compliance/alert-router.test.js
```

**Expected output:**
```
✓ T5: Slack 503 yields { slack: failed, email: sent }
✓ T6: routeAlert never throws when Slack rejects
✓ T6b: routeAlert never throws when email rejects
Test Suites: 1 passed, 1 total
```

**Commit:** none (no code change); proceed to Task 7.

---

## Task 7 — NFR-1: Audit log on every invocation (RED)

**File:** `tests/compliance/alert-router.test.js` (append to the file)

```js
describe('NFR-1 — Audit log', () => {
  // T7
  test('T7: auditLog.log called exactly once per routeAlert call', async () => {
    const { slackClient, emailTransport, auditLog } = makeMocks();
    const router = createAlertRouter(slackClient, emailTransport, auditLog);

    await router.routeAlert(payload);

    expect(auditLog.log).toHaveBeenCalledTimes(1);
  });

  // T8
  test('T8: audit entry has alertId, timestamp, and channel statuses', async () => {
    const { slackClient, emailTransport, auditLog } = makeMocks();
    const router = createAlertRouter(slackClient, emailTransport, auditLog);

    await router.routeAlert(payload);

    const entry = auditLog.log.mock.calls[0][0];
    expect(entry.alertId).toBe('ALERT_001');
    expect(typeof entry.timestamp).toBe('string');
    expect(entry.channels).toEqual({ slack: 'sent', email: 'sent' });
  });

  test('T8b: audit is logged even when both channels fail', async () => {
    const { slackClient, emailTransport, auditLog } = makeMocks();
    slackClient.chat.postMessage.mockRejectedValue(new Error('x'));
    emailTransport.sendMail.mockRejectedValue(new Error('y'));
    const router = createAlertRouter(slackClient, emailTransport, auditLog);

    await router.routeAlert(payload);

    expect(auditLog.log).toHaveBeenCalledTimes(1);
    expect(auditLog.log.mock.calls[0][0].channels).toEqual({ slack: 'failed', email: 'failed' });
  });
});
```

**Run:**
```
npm test -- tests/compliance/alert-router.test.js
```

**Expected output (RED):**
```
✕ T7: auditLog.log called exactly once per routeAlert call
✕ T8: audit entry has alertId, timestamp, and channel statuses
✕ T8b: audit is logged even when both channels fail
Test Suites: 1 failed, 1 total
```

**Commit (RED checkpoint):**
```
test(aml.2): add failing tests for compliance audit log (NFR-1)
```

---

## Task 8 — NFR-1: Audit log implementation (GREEN)

**File:** `src/compliance/alert-router.js` (replace the whole file)

```js
'use strict';

function createAlertRouter(slackClient, emailTransport, auditLog) {
  return {
    async routeAlert(payload) {
      const { alertId, amount, customerId, breachTimestamp } = payload;
      const result = { slack: 'failed', email: 'failed' };

      try {
        await slackClient.chat.postMessage({
          channel: '#aml-alerts',
          text: `AML threshold breach — alertId: ${alertId}, amount: ${amount}, customerId: ${customerId}, breachTimestamp: ${breachTimestamp}`,
        });
        result.slack = 'sent';
      } catch (_) {
        result.slack = 'failed';
      }

      try {
        await emailTransport.sendMail({
          to: 'compliance@enterprise.com',
          subject: `AML Threshold Breach — ${alertId}`,
          text: `AML threshold breach detected.\nalertId: ${alertId}\namount: ${amount}\ncustomerId: ${customerId}\nbreachTimestamp: ${breachTimestamp}`,
        });
        result.email = 'sent';
      } catch (_) {
        result.email = 'failed';
      }

      auditLog.log({
        alertId,
        timestamp: new Date().toISOString(),
        channels: { slack: result.slack, email: result.email },
      });

      return result;
    },
  };
}

module.exports = createAlertRouter;
```

**Run:**
```
npm test -- tests/compliance/alert-router.test.js
```

**Expected output (GREEN, full suite for this file):**
```
✓ T1: postMessage called with channel #aml-alerts
✓ T2: Slack message text contains alertId and amount
✓ routeAlert returns slack: sent when Slack succeeds
✓ T3: sendMail called with correct to and subject
✓ T4: email body contains alertId
✓ routeAlert returns email: sent when email succeeds
✓ T5: Slack 503 yields { slack: failed, email: sent }
✓ T6: routeAlert never throws when Slack rejects
✓ T6b: routeAlert never throws when email rejects
✓ T7: auditLog.log called exactly once per routeAlert call
✓ T8: audit entry has alertId, timestamp, and channel statuses
✓ T8b: audit is logged even when both channels fail
Test Suites: 1 passed, 1 total
```

**Commit:**
```
feat(aml.2): audit every alert dispatch to compliance log (NFR-1)
```

---

## Task 9 — Production wiring to `src/audit/audit-logger.js` (RED → GREEN)

The factory takes `auditLog` by injection. The production caller must pass the real audit logger, not `console.log`.

**RED — file:** `tests/compliance/alert-router.wiring.test.js` (create)

```js
'use strict';

const auditLogger = require('../../src/audit/audit-logger');

describe('NFR-1 wiring — production audit logger', () => {
  test('T9: audit-logger exposes log(entry)', () => {
    expect(typeof auditLogger.log).toBe('function');
  });
});
```

**Run:**
```
npm test -- tests/compliance/alert-router.wiring.test.js
```

**Expected output:**
```
✓ T9: audit-logger exposes log(entry)
Test Suites: 1 passed, 1 total
```

This asserts the existing module contract the router depends on. It passes against the current code.

**GREEN — no new source file required.** Callers construct the router as:

```js
const createAlertRouter = require('./src/compliance/alert-router');
const auditLogger = require('./src/audit/audit-logger');
const router = createAlertRouter(slackClient, emailTransport, auditLogger);
```

**Commit:**
```
test(aml.2): verify audit-logger contract used by alert router (NFR-1)
```

---

## Self-review checklist

- [x] Exact file paths, no placeholders
- [x] Complete code for every task
- [x] Failing test precedes implementation for AC1, AC2, NFR-1 (RED commit before GREEN commit)
- [x] AC3 tests are written before the confirmation task; the implementation already satisfies them, and this is noted in Task 5
- [x] Expected output on every run command
- [x] Commit messages in imperative mood
- [x] No scope beyond AC1–AC3 and NFR-1 (no SAR, MLRO, deduplication, threshold detection)
- [x] Audit logging uses `src/audit/audit-logger.js`, not `console.log`

## Coverage

| AC / NFR | Tasks | Tests |
|----------|-------|-------|
| AC1 | 1, 2 | T1, T2 |
| AC2 | 3, 4 | T3, T4 |
| AC3 | 5, 6 | T5, T6, T6b |
| NFR-1 | 7, 8, 9 | T7, T8, T8b, T9 |

Gap note: Task 5 is a RED-labelled checkpoint, but its tests pass on first run because the try/catch behaviour was introduced in Task 2 and 4. This is a deliberate ordering compromise: the partial-failure contract is locked by tests before the NFR-1 work, rather than a true red-first cycle for AC3. Tech lead should be aware of this under Medium oversight.

## State update

Pipeline state write is deferred: this environment has no tools to fetch `origin/master` or write `.github/pipeline-state.json`. When executed in a live worktree, the state update must be performed per the skill's state-update procedure, setting the story `stage: "implementation-plan"`, `health: "green"`, and populating `tasks` with entries `task-1` through `task-9` pointing at `artefacts/2026-06-13-aml-threshold-monitoring/plans/aml.2-plan.md`.