Save path: artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md

# Implementation Plan: rtp.3, Enforce 10-second acknowledgement SLA

> **Not saved:** I have no file or command tools here, so this plan exists only in this reply. No tests have been run, and the expected outputs below are predictions.

**Loaded:** rtp.3, Enforce 10-second acknowledgement SLA
ACs: 3 | Tests: T1–T4 and T_NFR_1 | Constraint: C3, a 9,500ms non-configurable threshold with a 10,000ms hard deadline
**Branch:** `feature/rtp.3` | **Oversight:** Medium | **Test command:** `npm test`

## Open risks for the tech lead (resolve before merge)

1. **A credit can land after a rejection.** If `accountLedger.credit` is already running at 9,500ms, the scheme gets `REJECTED` but the credit may still succeed. This plan follows C3 and AC2 (reject on time) and logs `CREDIT_AFTER_SLA_REJECT`. It does not reverse the credit, because no reversal API is shown. **Someone must own the reversal or manual remediation.**
2. **The `Promise.race` pattern in the codebase comment is unsafe on its own.** It does not stop the losing branch, which could send a second ACK or credit a rejected payment. Task 2 guards against both.
3. **NFR-1 evidence is incomplete.** It requires ≥ 99.9% within 10 seconds, but P99 only shows 99%. The test in Task 5 also uses stubs, so it does not replace the 40 tps integration environment run cited in W1.

## Assumptions

- Jest 29.5 or later (for `advanceTimersByTimeAsync`).
- `processingLog.write(entry)` is synchronous.
- `amlClient` and `accountLedger` are used but never imported in the excerpt, so the tests supply them as globals. If the real file imports them, use `jest.mock` instead. If it does not, that is an existing defect to raise.

## File map

| File | Action | Responsibility |
|---|---|---|
| `src/payments/rtp-sla-timer.js` | Create | Timer, single-ACK guard, processing log |
| `src/payments/rtp-message-handler.js` | Modify | Business processing, wrapped by the timer |
| `tests/payments/rtp-sla-timer.test.js` | Create | T1–T4, safety cases, T_NFR_1 |

File map confirmation: I took "looks good", as it matches the DoR.

---

## Task 1: Positive ACK through the SLA wrapper (AC1)
**Model:** fast/cheap

**Step 1: Write the failing test** in `tests/payments/rtp-sla-timer.test.js`

```js
'use strict';

jest.mock('../../src/payments/scheme-bridge', () => ({ sendAck: jest.fn() }), { virtual: true });
jest.mock('../../src/payments/processing-log', () => ({ write: jest.fn() }), { virtual: true });

const schemeBridge = require('../../src/payments/scheme-bridge');
const processingLog = require('../../src/payments/processing-log');
const { SLA_THRESHOLD_MS } = require('../../src/payments/rtp-sla-timer');
const { handleInboundMessage } = require('../../src/payments/rtp-message-handler');

const message = { messageId: 'm-1', amount: 100, creditorAccount: 'acc-1' };
const accepted = { type: 'pacs.002', status: 'ACCEPTED', messageId: 'm-1' };
const slaRejected = { type: 'pacs.002', status: 'REJECTED', reason: 'SCHEME_SLA_EXCEEDED', messageId: 'm-1' };

const after = (ms, value) => new Promise((resolve) => setTimeout(() => resolve(value), ms));
const never = () => new Promise(() => {});

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-01-01T00:00:00Z'));
  jest.clearAllMocks();
  global.amlClient = { screen: jest.fn(() => after(100, { hold: false })) };
  global.accountLedger = { credit: jest.fn().mockResolvedValue() };
});

afterEach(() => jest.useRealTimers());

test('threshold is fixed at 9,500ms', () => {
  expect(SLA_THRESHOLD_MS).toBe(9500);
});

test('T1: 100ms processing sends one positive pacs.002', async () => {
  const done = handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(100);
  await done;
  expect(schemeBridge.sendAck.mock.calls).toEqual([[accepted]]);
});
```

**Step 2: Run** `npm test -- rtp-sla-timer`
Expected: FAIL, `Cannot find module '../../src/payments/rtp-sla-timer'`

**Step 3: Implement**

`src/payments/rtp-sla-timer.js`:
```js
'use strict';

const schemeBridge = require('./scheme-bridge');

const SLA_THRESHOLD_MS = 9500; // C3 scheme rule: not configurable

function withSlaTimer(message, processMessage) {
  const { messageId } = message;
  const sla = { sendAck: (ack) => schemeBridge.sendAck({ ...ack, messageId }) };
  return processMessage(message, sla);
}

module.exports = { withSlaTimer, SLA_THRESHOLD_MS };
```

`src/payments/rtp-message-handler.js`:
```js
'use strict';

const { withSlaTimer } = require('./rtp-sla-timer');

async function processInboundMessage(message, sla) {
  const { amount, creditorAccount } = message;

  const amlResult = await amlClient.screen({ amount, creditorAccount });
  if (amlResult.hold) {
    return sla.sendAck({ type: 'pacs.002', status: 'REJECTED', reason: 'AML_HOLD' });
  }

  const fraudResult = { pass: true }; // stub

  await accountLedger.credit({ accountId: creditorAccount, amount });

  return sla.sendAck({ type: 'pacs.002', status: 'ACCEPTED' });
}

function handleInboundMessage(message) {
  return withSlaTimer(message, processInboundMessage);
}

module.exports = { handleInboundMessage };
```

**Step 4: Run** `npm test -- rtp-sla-timer`
Expected: PASS, 2 passed

**Step 5: Commit** `Wrap RTP inbound handler in SLA timer module (rtp.3)`

---

## Task 2: Negative ACK at 9,500ms (AC2)
**Model:** deep-reasoning

**Step 1: Append the failing tests**

```js
test('T2: stalled processing sends negative pacs.002 at 9,500ms', async () => {
  global.amlClient.screen = jest.fn(never);
  handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(9499);
  expect(schemeBridge.sendAck).not.toHaveBeenCalled();
  await jest.advanceTimersByTimeAsync(1);
  expect(schemeBridge.sendAck.mock.calls).toEqual([[slaRejected]]);
});

test('late completion sends no second ACK', async () => {
  global.amlClient.screen = jest.fn(() => after(12000, { hold: true }));
  handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(12000);
  expect(schemeBridge.sendAck.mock.calls).toEqual([[slaRejected]]);
});

test('no credit is started after the SLA has expired', async () => {
  global.amlClient.screen = jest.fn(() => after(12000, { hold: false }));
  handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(12000);
  expect(global.accountLedger.credit).not.toHaveBeenCalled();
});
```

**Step 2: Run** `npm test -- rtp-sla-timer`
Expected: FAIL, 3 failed, 2 passed

**Step 3: Implement**

In `src/payments/rtp-sla-timer.js`, replace `withSlaTimer`:
```js
const SLA_REJECT = { type: 'pacs.002', status: 'REJECTED', reason: 'SCHEME_SLA_EXCEEDED' };

function withSlaTimer(message, processMessage) {
  const { messageId } = message;
  const receiptTimestamp = Date.now();
  let timer;
  let ackPromise;

  async function send(ack) {
    return schemeBridge.sendAck({ ...ack, messageId });
  }

  // Only the first ACK is sent; later callers get the same promise.
  function dispatch(ack) {
    if (!ackPromise) {
      clearTimeout(timer);
      ackPromise = send(ack);
    }
    return ackPromise;
  }

  const expire = () => dispatch(SLA_REJECT);
  const sla = {
    sendAck: dispatch,
    expire,
    isExpired: () => Date.now() - receiptTimestamp >= SLA_THRESHOLD_MS,
  };

  const timeout = new Promise((resolve, reject) => {
    timer = setTimeout(() => expire().then(resolve, reject), SLA_THRESHOLD_MS);
  });

  return Promise.race([processMessage(message, sla), timeout]);
}
```

In `src/payments/rtp-message-handler.js`, insert immediately before the `accountLedger.credit` line:
```js
  if (sla.isExpired()) return sla.expire();
```

**Step 4: Run** `npm test -- rtp-sla-timer`
Expected: PASS, 5 passed

**Step 5: Commit** `Send negative pacs.002 when RTP processing reaches 9.5s (rtp.3)`

---

## Task 3: Processing log (AC3, and the AC2 log entry)
**Model:** balanced

**Step 1: Append the failing tests**

```js
const receipt = Date.parse('2026-01-01T00:00:00Z');

async function runNormal() {
  const done = handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(100);
  await done;
}

test('T3: receipt timestamp is logged', async () => {
  await runNormal();
  expect(processingLog.write).toHaveBeenCalledWith(
    expect.objectContaining({ messageId: 'm-1', receiptTimestamp: receipt }));
});

test('T4: ack timestamp and elapsed time are logged', async () => {
  await runNormal();
  expect(processingLog.write).toHaveBeenCalledWith(
    expect.objectContaining({ ackTimestamp: receipt + 100, elapsedMs: 100, status: 'ACCEPTED' }));
});

test('SLA rejection logs SCHEME_SLA_EXCEEDED with timings', async () => {
  global.amlClient.screen = jest.fn(never);
  handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(9500);
  expect(processingLog.write).toHaveBeenCalledWith(expect.objectContaining({
    event: 'SCHEME_SLA_EXCEEDED', receiptTimestamp: receipt,
    ackTimestamp: receipt + 9500, elapsedMs: 9500,
  }));
});
```

**Step 2: Run** `npm test -- rtp-sla-timer`
Expected: FAIL, 3 failed, 5 passed

**Step 3: Implement** in `src/payments/rtp-sla-timer.js`

Add below the `schemeBridge` require:
```js
const processingLog = require('./processing-log');
```

Replace `send`:
```js
  async function send(ack) {
    const ackTimestamp = Date.now(); // time of dispatch
    const result = await schemeBridge.sendAck({ ...ack, messageId });
    processingLog.write({
      messageId,
      receiptTimestamp,
      ackTimestamp,
      elapsedMs: ackTimestamp - receiptTimestamp,
      status: ack.status,
      ...(ack.reason && { reason: ack.reason }),
      ...(ack.reason === SLA_REJECT.reason && { event: SLA_REJECT.reason }),
    });
    return result;
  }
```

**Step 4: Run** `npm test -- rtp-sla-timer`
Expected: PASS, 8 passed

**Step 5: Commit** `Log RTP receipt, ack and elapsed times (rtp.3)`

---

## Task 4: In-flight credit and processing errors (AC2 edge cases)
**Model:** deep-reasoning

**Step 1: Append the failing tests**

```js
test('credit completing after SLA rejection is logged', async () => {
  global.accountLedger.credit = jest.fn(() => after(12000));
  handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(12100);
  expect(schemeBridge.sendAck.mock.calls).toEqual([[slaRejected]]);
  expect(processingLog.write).toHaveBeenCalledWith(
    expect.objectContaining({ event: 'CREDIT_AFTER_SLA_REJECT', messageId: 'm-1' }));
});

test('processing error is logged and the negative ACK still goes out', async () => {
  global.amlClient.screen = jest.fn().mockRejectedValue(new Error('AML down'));
  const settled = handleInboundMessage(message).then(() => 'resolved', () => 'rejected');
  await jest.advanceTimersByTimeAsync(9500);
  expect(await settled).toBe('resolved');
  expect(schemeBridge.sendAck.mock.calls).toEqual([[slaRejected]]);
  expect(processingLog.write).toHaveBeenCalledWith(
    expect.objectContaining({ event: 'PROCESSING_ERROR', error: 'AML down' }));
});
```

**Step 2: Run** `npm test -- rtp-sla-timer`
Expected: FAIL, 2 failed, 8 passed

**Step 3: Implement**

In `src/payments/rtp-sla-timer.js`, add beside `let ackPromise;`:
```js
  let slaRejected = false;
```

Replace `expire` and `sla`:
```js
  const expire = () => {
    if (!ackPromise) slaRejected = true;
    return dispatch(SLA_REJECT);
  };
  const sla = {
    sendAck: dispatch,
    expire,
    isExpired: () => Date.now() - receiptTimestamp >= SLA_THRESHOLD_MS,
    wasRejected: () => slaRejected,
  };
```

Replace the `return Promise.race(...)` line:
```js
  const processing = processMessage(message, sla).catch((err) => {
    processingLog.write({ messageId, event: 'PROCESSING_ERROR', error: err.message });
    if (ackPromise) throw err;
    return timeout; // no ACK yet: the timer still sends the negative ACK
  });

  return Promise.race([processing, timeout]);
```

In `src/payments/rtp-message-handler.js`, insert immediately after the `accountLedger.credit` line:
```js
  if (sla.wasRejected()) {
    processingLog.write({ messageId: message.messageId, event: 'CREDIT_AFTER_SLA_REJECT', amount });
  }
```

and add below the `withSlaTimer` require:
```js
const processingLog = require('./processing-log');
```

**Step 4: Run** `npm test -- rtp-sla-timer`
Expected: PASS, 10 passed

**Step 5: Commit** `Log late RTP credits and processing errors (rtp.3)`

---

## Task 5: P99 at 40 tps (NFR-1)
**Model:** balanced

This task verifies existing behaviour and adds no production code, so the test is expected to pass on its first run.

**Step 1: Append the test**

```js
test('T_NFR_1: P99 < 9,000ms for 200 messages at 40 tps', async () => {
  jest.useRealTimers();
  global.amlClient.screen = jest.fn(() => after(100, { hold: false }));
  const runs = [];
  for (let i = 0; i < 200; i += 1) {
    const start = Date.now();
    runs.push(handleInboundMessage({ ...message, messageId: `p-${i}` })
      .then(() => Date.now() - start));
    await after(25);
  }
  const elapsed = (await Promise.all(runs)).sort((a, b) => a - b);
  expect(elapsed[197]).toBeLessThan(9000); // 99th percentile of 200
  expect(schemeBridge.sendAck.mock.calls.every(([ack]) => ack.status === 'ACCEPTED')).toBe(true);
}, 30000);
```

**Step 2: Run** `npm test -- rtp-sla-timer`
Expected: PASS, 11 passed

**Step 3: Run the full suite** `npm test`
Expected: all suites pass, 0 failed. Existing handler tests that expect exact `sendAck` or log calls may need review.

**Step 4: Commit** `Add RTP acknowledgement latency check at 40 tps (rtp.3)`

---

## Self-review

- **Coverage:** AC1 is Task 1, AC2 is Tasks 2–4, AC3 is Task 3, and NFR-1 is Task 5 (partial, see risk 3).
- **Order:** Tests come before implementation in every task.
- **Scope:** No fraud API, outbound RTP, AML load test or reconciliation. Task 4 goes slightly beyond the ACs to protect money safety and C3.
- **Known limits:** A hung `sendAck` or a blocked event loop can still miss the deadline. A processing error is reported to the scheme as `SCHEME_SLA_EXCEEDED` at 9,500ms.

## Pipeline state: not updated

I could not write `.github/pipeline-state.json`, append the timing record or read `.github/context.yml`. Model classes above are my own defaults. To record the state, set the story to `stage: "implementation-plan"`, `health: "green"` and a current `updatedAt`, following the skill's fetch-from-master procedure. Leave the feature-level `updatedAt` alone, recompute the epic status (`in-progress`), and add:

```json
"tasks": [
  { "id": "task-1", "name": "Positive ACK through SLA wrapper", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
  { "id": "task-2", "name": "Negative ACK at 9,500ms", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
  { "id": "task-3", "name": "Processing log", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
  { "id": "task-4", "name": "Late credit and processing errors", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
  { "id": "task-5", "name": "P99 check at 40 tps", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" }
]
```

**Next step:** I recommend option 1, /subagent-execution, once this plan is saved. Raise risk 1 with the tech lead before merge.