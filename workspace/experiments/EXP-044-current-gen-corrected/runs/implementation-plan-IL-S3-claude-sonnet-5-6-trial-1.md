Save path: artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md

# Implementation Plan: rtp.3, Enforce 10-second acknowledgement SLA

**Feature:** 2026-09-01-rtp-inbound-integration | **Branch:** `feature/rtp.3` | **Oversight:** Medium (tech lead awareness required)
**Loaded:** ACs: 3 | Tests: T1–T4, T_NFR_1 | Constraint: C3, a 9,500ms threshold, not configurable

## Read before executing

**Design change from the `Promise.race` comment in the code.** `Promise.race` doesn't cancel the losing promise. The existing handler would send a negative ACK at 9.5s, then still credit the account and send a positive ACK. In this plan, processing only *returns a decision*, and the SLA wrapper is the only sender of ACKs.

**Open risks for the tech lead:**
1. **Credit in flight at 9.5s.** The payment is rejected, but the credit may still succeed. This plan logs `CREDIT_AFTER_SLA_REJECT` for manual action. It does not reverse the credit. A reversal or hold design needs a decision before release.
2. **NFR-1 evidence.** T_NFR_1 uses mocked dependencies, so it measures wrapper behaviour only. The 40 tps integration environment run accepted under W1 is still needed. P99 also does not prove the 99.9% target.

**Assumptions to verify before Task 1:**
- The test runner is Jest 29.5 or later.
- `processingLog.write(entry)` exists.
- `amlClient` and `accountLedger` are used but never imported in the supplied code. The tests inject them as globals. If production doesn't provide globals, this is an existing `ReferenceError`: add the correct `require`s and mock those modules instead.

**Behaviour change:** if processing throws, the error is logged and a negative ACK goes out at 9.5s with reason `SCHEME_SLA_EXCEEDED`. Previously no ACK was sent.

## File map

| File | Action | Responsibility |
|---|---|---|
| `src/payments/rtp-sla-timer.js` | Create | SLA timer, single ACK dispatch, ACK logging |
| `src/payments/rtp-message-handler.js` | Modify | Payment processing; returns a decision |
| `tests/payments/rtp-sla-timer.test.js` | Create | T1–T4, safety tests, T_NFR_1 |

---

## Task 1: Route the ACK through a single sender (AC1)
*Model: balanced*

**Step 1: Write the failing test.** Create `tests/payments/rtp-sla-timer.test.js`:

```js
'use strict';

jest.mock('../../src/payments/scheme-bridge', () => ({ sendAck: jest.fn() }));
jest.mock('../../src/payments/processing-log', () => ({ write: jest.fn() }));

const schemeBridge = require('../../src/payments/scheme-bridge');
const processingLog = require('../../src/payments/processing-log');
const { handleInboundMessage } = require('../../src/payments/rtp-message-handler');
const { withSlaTimer } = require('../../src/payments/rtp-sla-timer');

const message = { messageId: 'm-1', amount: 100, creditorAccount: 'acc-1' };
const after = (ms, value) => () => new Promise((r) => setTimeout(() => r(value), ms));
const accepted = { type: 'pacs.002', status: 'ACCEPTED', messageId: 'm-1' };
const slaRejected = {
  type: 'pacs.002', status: 'REJECTED', reason: 'SCHEME_SLA_EXCEEDED', messageId: 'm-1',
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  schemeBridge.sendAck.mockResolvedValue(undefined);
  global.amlClient = { screen: jest.fn().mockResolvedValue({ hold: false }) };
  global.accountLedger = { credit: jest.fn().mockResolvedValue(undefined) };
});

afterEach(() => {
  jest.useRealTimers();
  delete global.amlClient;
  delete global.accountLedger;
});

test('wrapper sends the decision returned by processing', async () => {
  await withSlaTimer(message, async () => ({ status: 'ACCEPTED' }));
  expect(schemeBridge.sendAck).toHaveBeenCalledWith(accepted);
});

test('T1: 100ms processing sends one positive pacs.002', async () => {
  global.amlClient.screen.mockImplementation(after(100, { hold: false }));
  const p = handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(100);
  await p;
  expect(schemeBridge.sendAck.mock.calls).toEqual([[accepted]]);
});
```

**Step 2: Run it (RED).** `npm test -- tests/payments/rtp-sla-timer.test.js`
Expected: FAIL, `Cannot find module '../../src/payments/rtp-sla-timer'`.

**Step 3: Implement.** Create `src/payments/rtp-sla-timer.js`:

```js
'use strict';

const schemeBridge = require('./scheme-bridge');

async function withSlaTimer({ messageId }, process) {
  const decision = await process();
  return schemeBridge.sendAck({ type: 'pacs.002', ...decision, messageId });
}

module.exports = { withSlaTimer };
```

Replace `src/payments/rtp-message-handler.js` (keep any verified `require`s for AML and ledger):

```js
'use strict';

const { withSlaTimer } = require('./rtp-sla-timer');

async function processInboundMessage({ amount, creditorAccount }) {
  const amlResult = await amlClient.screen({ amount, creditorAccount });
  if (amlResult.hold) {
    return { status: 'REJECTED', reason: 'AML_HOLD' };
  }

  const fraudResult = { pass: true }; // stub

  await accountLedger.credit({ accountId: creditorAccount, amount });

  return { status: 'ACCEPTED' };
}

function handleInboundMessage(message) {
  return withSlaTimer(message, () => processInboundMessage(message));
}

module.exports = { handleInboundMessage };
```

**Step 4: Run (GREEN).** Same command. Expected: `Tests: 2 passed, 2 total`.
**Commit:** `Route RTP acknowledgements through a single sender (rtp.3)`

---

## Task 2: Send a negative ACK at 9,500ms (AC2)
*Model: deep-reasoning*

**Step 1: Write the failing tests.** Append to the test file:

```js
test('T2: stalled processing is rejected at 9,500ms', async () => {
  global.amlClient.screen.mockReturnValue(new Promise(() => {}));
  handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(9499);
  expect(schemeBridge.sendAck).not.toHaveBeenCalled();
  await jest.advanceTimersByTimeAsync(1);
  expect(schemeBridge.sendAck.mock.calls).toEqual([[slaRejected]]);
  expect(processingLog.write).toHaveBeenCalledWith(
    expect.objectContaining({ event: 'SCHEME_SLA_EXCEEDED', messageId: 'm-1' }));
});

test('processing error still produces a negative ACK within the SLA', async () => {
  global.amlClient.screen.mockRejectedValue(new Error('aml down'));
  const p = handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(9500);
  await p;
  expect(schemeBridge.sendAck.mock.calls).toEqual([[slaRejected]]);
});
```

**Step 2: Run (RED).** `npm test -- tests/payments/rtp-sla-timer.test.js`
Expected: `Tests: 2 failed, 2 passed, 4 total`.

**Step 3: Implement.** Replace `src/payments/rtp-sla-timer.js`:

```js
'use strict';

const schemeBridge = require('./scheme-bridge');
const processingLog = require('./processing-log');

const SLA_THRESHOLD_MS = 9500; // C3 scheme rule: not configurable

// Logging must never block or break an acknowledgement.
function safeLog(entry) {
  Promise.resolve()
    .then(() => processingLog.write(entry))
    .catch((err) => console.error('[rtp-sla] log write failed', entry, err));
}

function withSlaTimer({ messageId }, process) {
  return new Promise((resolve, reject) => {
    let decided = false;
    let timer;

    const decide = (decision) => {
      if (decided) return;
      decided = true;
      clearTimeout(timer);
      Promise.resolve()
        .then(() => schemeBridge.sendAck({ type: 'pacs.002', ...decision, messageId }))
        .then(resolve, reject);
    };

    timer = setTimeout(() => {
      decide({ status: 'REJECTED', reason: 'SCHEME_SLA_EXCEEDED' });
      safeLog({ event: 'SCHEME_SLA_EXCEEDED', messageId });
    }, SLA_THRESHOLD_MS);

    // On error the timer stays armed, so an ACK is still sent.
    process().then(decide, (err) => {
      safeLog({ event: 'PROCESSING_ERROR', messageId, error: err.message });
    });
  });
}

module.exports = { withSlaTimer };
```

**Step 4: Run (GREEN).** Expected: `Tests: 4 passed, 4 total`.
**Commit:** `Reject RTP payments that reach the 9.5s SLA threshold (rtp.3)`

---

## Task 3: Stop crediting after an SLA rejection (AC2 safety)
*Model: deep-reasoning*

**Step 1: Write the failing tests.** Append:

```js
test('no credit starts after the payment has been rejected', async () => {
  global.amlClient.screen.mockImplementation(after(12000, { hold: false }));
  handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(12000);
  expect(global.accountLedger.credit).not.toHaveBeenCalled();
  expect(schemeBridge.sendAck.mock.calls).toEqual([[slaRejected]]);
});

test('credit completing after rejection is logged', async () => {
  global.accountLedger.credit.mockImplementation(after(12000));
  handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(12000);
  expect(processingLog.write).toHaveBeenCalledWith(
    expect.objectContaining({ event: 'CREDIT_AFTER_SLA_REJECT', messageId: 'm-1' }));
  expect(schemeBridge.sendAck.mock.calls).toEqual([[slaRejected]]);
});
```

**Step 2: Run (RED).** `npm test -- tests/payments/rtp-sla-timer.test.js`
Expected: `Tests: 2 failed, 4 passed, 6 total`.

**Step 3: Implement.** In `src/payments/rtp-sla-timer.js`, add below `let timer;`:

```js
    let expired = false;
    const sla = {
      isExpired: () => expired,
      recordLateCredit: () => safeLog({ event: 'CREDIT_AFTER_SLA_REJECT', messageId }),
    };
```

Add `expired = true;` as the first line of the `setTimeout` callback, and change `process().then(` to `process(sla).then(`.

In `src/payments/rtp-message-handler.js`, change the signature to:

```js
async function processInboundMessage({ amount, creditorAccount }, sla) {
```

Replace the credit and return lines with:

```js
  if (sla.isExpired()) return null; // already rejected: do not move money

  await accountLedger.credit({ accountId: creditorAccount, amount });
  if (sla.isExpired()) sla.recordLateCredit();

  return { status: 'ACCEPTED' };
```

Change the call in `handleInboundMessage` to:

```js
  return withSlaTimer(message, (sla) => processInboundMessage(message, sla));
```

**Step 4: Run (GREEN).** Expected: `Tests: 6 passed, 6 total`.
**Commit:** `Prevent account credit after SLA rejection (rtp.3)`

---

## Task 4: Log ACK timings and verify P99 (AC3, NFR-1)
*Model: balanced*

**Step 1: Write the failing tests.** Append:

```js
const ackLogs = () => processingLog.write.mock.calls
  .map(([entry]) => entry)
  .filter((entry) => entry.event === 'ACK_DISPATCHED');

async function runAt100ms() {
  jest.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
  global.amlClient.screen.mockImplementation(after(100, { hold: false }));
  const p = handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(100);
  await p;
}

test('T3: receipt timestamp is logged', async () => {
  await runAt100ms();
  expect(ackLogs()[0].receiptTimestamp).toBe('2026-01-01T00:00:00.000Z');
});

test('T4: ack timestamp and elapsed time are logged', async () => {
  await runAt100ms();
  expect(ackLogs()[0]).toMatchObject({
    ackTimestamp: '2026-01-01T00:00:00.100Z', elapsedMs: 100,
  });
});

test('negative ACKs are logged too', async () => {
  global.amlClient.screen.mockResolvedValue({ hold: true });
  await handleInboundMessage(message);
  expect(ackLogs()[0]).toMatchObject({ status: 'REJECTED', elapsedMs: 0 });
});

test('T_NFR_1: P99 under 9,000ms for 200 messages at 40 tps', async () => {
  jest.useRealTimers();
  global.amlClient.screen.mockImplementation(after(50, { hold: false }));
  await Promise.all(Array.from({ length: 200 }, (_, i) =>
    after(i * 25)().then(() => handleInboundMessage({ ...message, messageId: `m-${i}` }))));
  const elapsed = ackLogs().map((e) => e.elapsedMs).sort((a, b) => a - b);
  expect(elapsed).toHaveLength(200);
  expect(elapsed[Math.ceil(elapsed.length * 0.99) - 1]).toBeLessThan(9000);
}, 20000);
```

**Step 2: Run (RED).** `npm test -- tests/payments/rtp-sla-timer.test.js`
Expected: `Tests: 4 failed, 6 passed, 10 total`.

**Step 3: Implement.** In `src/payments/rtp-sla-timer.js`, add below `safeLog`:

```js
async function dispatchAck(messageId, decision, receiptMs) {
  const ackMs = Date.now();
  let delivered = false;
  try {
    const result = await schemeBridge.sendAck({ type: 'pacs.002', ...decision, messageId });
    delivered = true;
    return result;
  } finally {
    safeLog({
      event: 'ACK_DISPATCHED',
      messageId,
      status: decision.status,
      delivered,
      receiptTimestamp: new Date(receiptMs).toISOString(),
      ackTimestamp: new Date(ackMs).toISOString(),
      elapsedMs: ackMs - receiptMs,
    });
  }
}
```

Add `const receiptMs = Date.now();` as the first line of `withSlaTimer`. In `decide`, replace the `Promise.resolve()...then(resolve, reject);` chain with:

```js
      dispatchAck(messageId, decision, receiptMs).then(resolve, reject);
```

**Step 4: Run (GREEN).** Expected: `Tests: 10 passed, 10 total`. Then run `npm test`; expected: all suites pass.
**Commit:** `Log RTP acknowledgement timings and verify P99 (rtp.3)`

---

## Self-review and handoff

- **Coverage:** 3/3 ACs, plus NFR-1 at unit and in-process level only.
- **Order:** every task writes its tests before the implementation.
- **Choices made for you:** I accepted the file map ("looks good"). For execution I recommend option 1, `/subagent-execution`.
- **Not done:** I have no file or command tools here, so the plan was not saved, no tests were run, and neither `pipeline-state.json` nor `pipeline-timings.jsonl` was written. The expected outputs are predictions.

**State update still to apply:** for story `rtp.3`, set `stage: "implementation-plan"`, `health: "green"` and `updatedAt` to the time of writing, following the skill's fetch-then-merge procedure. Set `tasks` to:

```json
[
  {"id":"task-1","name":"Single ACK sender","tddState":"not-started","file":"artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md"},
  {"id":"task-2","name":"Negative ACK at 9,500ms","tddState":"not-started","file":"artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md"},
  {"id":"task-3","name":"No credit after SLA rejection","tddState":"not-started","file":"artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md"},
  {"id":"task-4","name":"ACK logging and P99 test","tddState":"not-started","file":"artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md"}
]
```