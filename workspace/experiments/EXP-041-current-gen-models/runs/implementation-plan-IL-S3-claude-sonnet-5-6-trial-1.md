Save path: artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md

# Implementation Plan: rtp.3, Enforce 10-second acknowledgement SLA

**Feature:** 2026-09-01-rtp-inbound-integration | **Branch:** `feature/rtp.3` | **Oversight:** Medium | **Test command:** `npm test`

**Loaded:** DoR (Proceed: Yes), definition and test plan. ACs: 3, NFRs: 1. Constraint C3: negative ACK at 9,500ms, before the 10,000ms hard deadline, not configurable. No AC verification script was supplied. I had no file or command access, so nothing here has been run, and the plan has not been saved to disk.

## Decisions for tech lead review (before merge)

1. **Credit in flight at 9,500ms.** `accountLedger.credit` cannot be cancelled. The scheme may receive REJECTED while the credit still succeeds. The plan prevents a credit from *starting* after expiry and logs `creditStarted: true` for the in-flight case. Reversal or reconciliation is not covered and needs an owner.
2. **`Promise.race` alone is unsafe.** The pattern in the code comment leaves processing running, so it could send a second (positive) ACK and credit the account after rejection. The plan uses a single-send gate instead.
3. **Processing errors.** If processing throws, the timer stays armed and sends the negative ACK at 9,500ms with reason `SCHEME_SLA_EXCEEDED`. Without this, no ACK is sent. Confirm the delay and reason code.
4. **Slow `sendAck`.** A send that starts just before 9,500ms and hangs can still breach 10s. The timer cannot safely send a conflicting ACK.
5. **NFR evidence.** NFR-1 requires ≥99.9% within 10s, but the specified test measures P99. With mocked dependencies it only checks wrapper overhead. The 40 tps integration-environment run accepted under W1 is still needed.

## Assumptions to verify first

```bash
cat package.json src/payments/rtp-message-handler.js
ls src/payments
```

- The test runner is Jest 29.5 or later (needed for `advanceTimersByTimeAsync`).
- `amlClient` and `accountLedger` are used but not imported in the supplied snippet. The plan assumes `./aml-client` (`screen`) and `./account-ledger` (`credit`).
- `./processing-log` exposes `write(entry)`.

If any of these differ, correct the code and tests before starting.

## File map

| File | Action | Responsibility |
|---|---|---|
| `src/payments/rtp-sla-timer.js` | Create | Timer, single-send ACK gate, processing log |
| `src/payments/rtp-message-handler.js` | Modify | Decide the ACK and run under the timer |
| `tests/payments/rtp-sla-timer.test.js` | Create | T1–T4, edge cases, T_NFR_1 |

The file map matches the DoR touch points. In eval mode I proceeded without waiting for confirmation.

---

## Task 1: On-time positive ACK (AC1). Model: fast/cheap

**Step 1: Write the failing test** in `tests/payments/rtp-sla-timer.test.js`

```js
'use strict';

jest.mock('../../src/payments/scheme-bridge', () => ({ sendAck: jest.fn() }));
jest.mock('../../src/payments/processing-log', () => ({ write: jest.fn() }));
jest.mock('../../src/payments/aml-client', () => ({ screen: jest.fn() }));
jest.mock('../../src/payments/account-ledger', () => ({ credit: jest.fn() }));

const schemeBridge = require('../../src/payments/scheme-bridge');
const processingLog = require('../../src/payments/processing-log');
const amlClient = require('../../src/payments/aml-client');
const accountLedger = require('../../src/payments/account-ledger');
const { runWithSla } = require('../../src/payments/rtp-sla-timer');

const ACCEPTED = { type: 'pacs.002', status: 'ACCEPTED', messageId: 'm1' };
const SLA_REJECTED = { type: 'pacs.002', status: 'REJECTED', reason: 'SCHEME_SLA_EXCEEDED', messageId: 'm1' };
const after = (ms, value) => new Promise((resolve) => setTimeout(() => resolve(value), ms));
const never = () => new Promise(() => {});

beforeEach(() => {
  jest.resetAllMocks();
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
  schemeBridge.sendAck.mockResolvedValue('sent');
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('T1: 100ms processing sends positive pacs.002', async () => {
  const result = runWithSla('m1', () => after(100, ACCEPTED));
  await jest.advanceTimersByTimeAsync(100);

  await expect(result).resolves.toBe('sent');
  expect(schemeBridge.sendAck.mock.calls).toEqual([[ACCEPTED]]);
});
```

**Step 2: Run (RED)**
`npm test -- tests/payments/rtp-sla-timer.test.js`
Expected: FAIL, `Cannot find module '../../src/payments/rtp-sla-timer'`

**Step 3: Implement** `src/payments/rtp-sla-timer.js`

```js
'use strict';

const schemeBridge = require('./scheme-bridge');

async function runWithSla(messageId, process) {
  return schemeBridge.sendAck(await process());
}

module.exports = { runWithSla };
```

**Step 4: Run (GREEN)**
`npm test -- tests/payments/rtp-sla-timer.test.js`
Expected: `Tests: 1 passed, 1 total`

**Step 5: Commit**
`git add src/payments/rtp-sla-timer.js tests/payments/rtp-sla-timer.test.js && git commit -m "Add RTP SLA wrapper for on-time acknowledgement (rtp.3)"`

---

## Task 2: Negative ACK at 9,500ms (AC2, C3). Model: deep-reasoning

**Step 1: Append the failing tests**

```js
test('T2: stalled processing sends negative pacs.002 before 10,000ms', async () => {
  runWithSla('m1', never);
  await jest.advanceTimersByTimeAsync(9499);
  expect(schemeBridge.sendAck).not.toHaveBeenCalled();

  await jest.advanceTimersByTimeAsync(101);
  expect(schemeBridge.sendAck.mock.calls).toEqual([[SLA_REJECTED]]);
});

test('late completion does not send a second ACK', async () => {
  runWithSla('m1', () => after(12000, ACCEPTED));
  await jest.advanceTimersByTimeAsync(15000);

  expect(schemeBridge.sendAck.mock.calls).toEqual([[SLA_REJECTED]]);
});

test('failed processing still gets a negative ACK at the threshold', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const result = runWithSla('m1', async () => { throw new Error('boom'); });
  result.catch(() => {});
  await jest.advanceTimersByTimeAsync(9500);

  expect(schemeBridge.sendAck.mock.calls).toEqual([[SLA_REJECTED]]);
});
```

**Step 2: Run (RED)**
`npm test -- tests/payments/rtp-sla-timer.test.js`
Expected: `Tests: 3 failed, 1 passed, 4 total`

**Step 3: Replace** `src/payments/rtp-sla-timer.js`

```js
'use strict';

const schemeBridge = require('./scheme-bridge');

// Payments NZ scheme rule (C3): not configurable.
const SLA_THRESHOLD_MS = 9500;

function runWithSla(messageId, process) {
  const receivedAt = Date.now();

  return new Promise((resolve, reject) => {
    let settled = false;
    let timer;

    // Only the first caller may send an ACK.
    async function dispatch(ack) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        resolve(await schemeBridge.sendAck(ack));
      } catch (err) {
        reject(err);
      }
    }

    timer = setTimeout(() => {
      dispatch({ type: 'pacs.002', status: 'REJECTED', reason: 'SCHEME_SLA_EXCEEDED', messageId });
    }, SLA_THRESHOLD_MS);

    const sla = {
      isExpired: () => settled || Date.now() - receivedAt >= SLA_THRESHOLD_MS,
    };

    Promise.resolve()
      .then(() => process(sla))
      .then((ack) => {
        // A null ACK means processing stopped because the SLA expired.
        if (ack) return dispatch(ack);
      })
      .catch((err) => {
        // Timer stays armed so the scheme still receives an ACK.
        console.error('RTP processing failed', { messageId, error: err.message });
      });
  });
}

module.exports = { runWithSla };
```

**Step 4: Run (GREEN)**
`npm test -- tests/payments/rtp-sla-timer.test.js`
Expected: `Tests: 4 passed, 4 total`

**Step 5: Commit**
`git commit -am "Send negative ACK when RTP SLA threshold fires (rtp.3)"`

---

## Task 3: Processing log (AC3, AC2 logging). Model: balanced

**Step 1: Append the failing tests**

```js
async function ackAfter100ms() {
  runWithSla('m1', () => after(100, ACCEPTED));
  await jest.advanceTimersByTimeAsync(100);
}

test('T3: receipt timestamp is logged', async () => {
  await ackAfter100ms();

  expect(processingLog.write).toHaveBeenCalledWith(expect.objectContaining({
    messageId: 'm1', receiptTimestamp: '2026-01-01T00:00:00.000Z',
  }));
});

test('T4: ack timestamp and elapsed time are logged', async () => {
  await ackAfter100ms();

  expect(processingLog.write).toHaveBeenCalledWith(expect.objectContaining({
    ackTimestamp: '2026-01-01T00:00:00.100Z', elapsedMs: 100, status: 'ACCEPTED',
  }));
});

test('SLA breach logs SCHEME_SLA_EXCEEDED', async () => {
  runWithSla('m1', never);
  await jest.advanceTimersByTimeAsync(9500);

  expect(processingLog.write).toHaveBeenCalledWith(expect.objectContaining({
    event: 'SCHEME_SLA_EXCEEDED', elapsedMs: 9500, status: 'REJECTED', creditStarted: false,
  }));
});

test('SLA breach log records a started credit', async () => {
  runWithSla('m1', (sla) => { sla.markCreditStarted(); return never(); });
  await jest.advanceTimersByTimeAsync(9500);

  expect(processingLog.write).toHaveBeenCalledWith(expect.objectContaining({ creditStarted: true }));
});
```

**Step 2: Run (RED)**
`npm test -- tests/payments/rtp-sla-timer.test.js`
Expected: `Tests: 4 failed, 4 passed, 8 total`

**Step 3: Edit** `src/payments/rtp-sla-timer.js`

Add below the `schemeBridge` import:

```js
const processingLog = require('./processing-log');
```

Replace everything from `let timer;` to the end of the `sla` object with:

```js
    let timer;
    let creditStarted = false;

    // Only the first caller may send an ACK.
    async function dispatch(ack) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        const result = await schemeBridge.sendAck(ack);
        const ackedAt = Date.now();
        await processingLog.write({
          messageId,
          receiptTimestamp: new Date(receivedAt).toISOString(),
          ackTimestamp: new Date(ackedAt).toISOString(),
          elapsedMs: ackedAt - receivedAt,
          status: ack.status,
          creditStarted,
          ...(ack.reason && { reason: ack.reason }),
          ...(ack.reason === 'SCHEME_SLA_EXCEEDED' && { event: 'SCHEME_SLA_EXCEEDED' }),
        });
        resolve(result);
      } catch (err) {
        reject(err);
      }
    }

    timer = setTimeout(() => {
      dispatch({ type: 'pacs.002', status: 'REJECTED', reason: 'SCHEME_SLA_EXCEEDED', messageId });
    }, SLA_THRESHOLD_MS);

    const sla = {
      isExpired: () => settled || Date.now() - receivedAt >= SLA_THRESHOLD_MS,
      markCreditStarted: () => { creditStarted = true; },
    };
```

**Step 4: Run (GREEN)**
`npm test -- tests/payments/rtp-sla-timer.test.js`
Expected: `Tests: 8 passed, 8 total`

**Step 5: Commit**
`git commit -am "Log RTP acknowledgement timings (rtp.3)"`

---

## Task 4: Wire the handler (AC1–AC3). Model: deep-reasoning

**Step 1: Append the failing tests**

```js
const { handleInboundMessage } = require('../../src/payments/rtp-message-handler');
const message = { messageId: 'm1', amount: 50, creditorAccount: 'acc-1' };

test('handler: on-time message is credited and accepted', async () => {
  amlClient.screen.mockResolvedValue({ hold: false });
  await handleInboundMessage(message);

  expect(accountLedger.credit).toHaveBeenCalledWith({ accountId: 'acc-1', amount: 50 });
  expect(schemeBridge.sendAck.mock.calls).toEqual([[ACCEPTED]]);
});

test('handler: stalled AML screen is rejected', async () => {
  amlClient.screen.mockImplementation(never);
  handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(9600);

  expect(schemeBridge.sendAck.mock.calls).toEqual([[SLA_REJECTED]]);
});

test('handler: no credit starts after the SLA has expired', async () => {
  amlClient.screen.mockImplementation(() => after(12000, { hold: false }));
  handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(15000);

  expect(accountLedger.credit).not.toHaveBeenCalled();
  expect(schemeBridge.sendAck.mock.calls).toEqual([[SLA_REJECTED]]);
});

test('handler: credit in flight at expiry is flagged in the log', async () => {
  amlClient.screen.mockResolvedValue({ hold: false });
  accountLedger.credit.mockImplementation(never);
  handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(9500);

  expect(processingLog.write).toHaveBeenCalledWith(expect.objectContaining({ creditStarted: true }));
});
```

**Step 2: Run (RED)**
`npm test -- tests/payments/rtp-sla-timer.test.js`
Expected: `Tests: 3 failed, 9 passed, 12 total`. The on-time handler test is a regression guard and already passes.

**Step 3: Replace** `src/payments/rtp-message-handler.js`

```js
'use strict';

const amlClient = require('./aml-client');
const accountLedger = require('./account-ledger');
const { runWithSla } = require('./rtp-sla-timer');

async function decideAck(message, sla) {
  const { messageId, amount, creditorAccount } = message;

  const amlResult = await amlClient.screen({ amount, creditorAccount });
  if (amlResult.hold) {
    return { type: 'pacs.002', status: 'REJECTED', reason: 'AML_HOLD', messageId };
  }

  const fraudResult = { pass: true }; // stub

  if (sla.isExpired()) return null;
  sla.markCreditStarted();
  await accountLedger.credit({ accountId: creditorAccount, amount });

  return { type: 'pacs.002', status: 'ACCEPTED', messageId };
}

function handleInboundMessage(message) {
  return runWithSla(message.messageId, (sla) => decideAck(message, sla));
}

module.exports = { handleInboundMessage };
```

**Step 4: Run (GREEN)**
`npm test`
Expected: all suites pass, including the 12 tests in this file

**Step 5: Commit**
`git commit -am "Enforce acknowledgement SLA on inbound RTP handler (rtp.3)"`

---

## Task 5: P99 at 40 tps (NFR-1). Model: balanced

This is a verification test of behaviour already built, so it is expected to pass on its first run. It has no implementation step.

**Step 1: Append the test**

```js
test('T_NFR_1: P99 below 9,000ms for 200 messages at 40 tps', async () => {
  jest.useRealTimers();
  amlClient.screen.mockImplementation(() => after(100, { hold: false }));
  accountLedger.credit.mockImplementation(() => after(20));

  const elapsed = await Promise.all(Array.from({ length: 200 }, async (_, i) => {
    await after(i * 25);
    const start = Date.now();
    await handleInboundMessage({ ...message, messageId: `m${i}` });
    return Date.now() - start;
  }));

  elapsed.sort((a, b) => a - b);
  expect(elapsed[197]).toBeLessThan(9000);
  expect(schemeBridge.sendAck.mock.calls.every(([ack]) => ack.status === 'ACCEPTED')).toBe(true);
}, 30000);
```

**Step 2: Run**
`npm test -- tests/payments/rtp-sla-timer.test.js`
Expected: `Tests: 13 passed, 13 total`

**Step 3: Commit**
`git commit -am "Add 40 tps acknowledgement latency test (rtp.3)"`

---

## Coverage

| AC / NFR | Tasks |
|---|---|
| AC1 | 1, 4 |
| AC2 | 2, 3, 4 |
| AC3 | 3 |
| NFR-1 | 5 (partial, see decision 5) |

## Pipeline state: not updated

I could not write `.github/pipeline-state.json` or the timing record. After saving this plan, set the rtp.3 story to `stage: "implementation-plan"`, `health: "green"`, with a current `updatedAt`, following the skill's fetch-then-merge procedure. Leave the feature-level `updatedAt` unchanged and recompute the epic status. Use this `tasks` array:

```json
[
  { "id": "task-1", "name": "On-time positive ACK", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
  { "id": "task-2", "name": "Negative ACK at SLA threshold", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
  { "id": "task-3", "name": "Processing log", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
  { "id": "task-4", "name": "Wire message handler", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
  { "id": "task-5", "name": "40 tps latency test", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" }
]
```

**Next step:** (1) `/subagent-execution` (recommended), or (2) `/tdd` task by task. Reply 1 or 2.