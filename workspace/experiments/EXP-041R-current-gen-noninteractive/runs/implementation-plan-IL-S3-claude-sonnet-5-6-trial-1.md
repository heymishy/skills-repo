Save path: artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md

# Implementation Plan: rtp.3, Enforce 10-second acknowledgement SLA

> **Loaded:** rtp.3, Enforce 10-second acknowledgement SLA
> ACs: 3 (+ NFR-1) | Planned tests: 9 | Arch constraint: C3, a fixed 9,500ms negative-ACK threshold
> Oversight: Medium (tech lead awareness required) | Branch: `feature/rtp.3`

The AC verification script and `.github/context.yml` were not provided, so canonical names and default verbosity are used.

## Resolve before merge (tech lead)

1. **`Promise.race` alone is unsafe.** It does not stop the losing handler, which could credit the account and send `ACCEPTED` after `REJECTED` had gone out. This plan instead allows only one ACK per message and skips the credit if the SLA has already fired.
2. **A credit still in flight at 9,500ms is not solved.** The scheme gets `REJECTED`, but the funds may still be credited. The plan logs `CREDIT_AFTER_REJECTION` when the credit returns, but does not reverse it. If the credit never returns, only `SCHEME_SLA_EXCEEDED` is logged. A decision on reversal or ledger idempotency is needed, and the ACs do not cover it.
3. **Processing errors** are not covered by the ACs. The plan leaves the timer armed, so a negative ACK with reason `SCHEME_SLA_EXCEEDED` is still sent at 9,500ms. Confirm that this reason code is acceptable.
4. **NFR-1 evidence is incomplete.** The test in Task 4 uses stubbed dependencies, so it is not the integration-environment evidence that W1 relies on. A P99 over 200 messages also cannot demonstrate the 99.9% requirement.

## Assumptions

- `npm test` runs Jest 29.5 or later (needed for `advanceTimersByTimeAsync`).
- `processingLog.write(entry)` is the logging API. Check this against `processing-log.js`.
- `amlClient` and `accountLedger` are used but never imported in the handler shown. The tests stub them as globals. If the real file imports them, mock those modules instead. If it does not, that is an existing defect that will fail at runtime.
- Receipt time is taken when the handler is entered, so any earlier queueing delay is not counted.

## File map

| File | Action | Responsibility |
|---|---|---|
| `src/payments/rtp-sla-timer.js` | Create | SLA timer, single-ACK gate, ACK logging |
| `src/payments/rtp-message-handler.js` | Modify | Processing logic, wrapped by the timer |
| `tests/payments/rtp-sla-timer.test.js` | Create | T1–T4, safety cases, T_NFR_1 |

*File map confirmation: I chose "looks good", as it matches the DoR touch points.*

---

## Task 1: Positive ACK through the SLA wrapper (AC1)

**Model class:** balanced

**Step 1: Write the failing test**, in `tests/payments/rtp-sla-timer.test.js`:

```js
'use strict';

jest.mock('../../src/payments/scheme-bridge', () => ({ sendAck: jest.fn() }));
jest.mock('../../src/payments/processing-log', () => ({ write: jest.fn() }));

const schemeBridge = require('../../src/payments/scheme-bridge');
const processingLog = require('../../src/payments/processing-log');
const { withSla } = require('../../src/payments/rtp-sla-timer');
const { handleInboundMessage } = require('../../src/payments/rtp-message-handler');

const message = { messageId: 'MSG-1', amount: 100, creditorAccount: 'ACC-1' };
const delay = (ms, value) => new Promise((resolve) => setTimeout(() => resolve(value), ms));
const accepted = { type: 'pacs.002', status: 'ACCEPTED', messageId: 'MSG-1' };

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-09-01T00:00:00.000Z'));
  global.amlClient = { screen: jest.fn().mockResolvedValue({ hold: false }) };
  global.accountLedger = { credit: jest.fn().mockResolvedValue() };
  schemeBridge.sendAck.mockResolvedValue();
});

afterEach(() => jest.useRealTimers());

test('wrapper gives the processor an ACK gate', async () => {
  const processor = jest.fn((msg, sla) => sla.sendAck(accepted));
  await withSla(processor)(message);
  expect(schemeBridge.sendAck).toHaveBeenCalledWith(accepted);
});

test('T1: 100ms processing sends a positive pacs.002', async () => {
  global.amlClient.screen.mockReturnValue(delay(100, { hold: false }));
  const result = handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(100);
  await result;
  expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
  expect(schemeBridge.sendAck).toHaveBeenCalledWith(accepted);
});
```

**Step 2: Run it (RED)**

`npm test -- tests/payments/rtp-sla-timer.test.js`
Expected: FAIL, `Cannot find module '../../src/payments/rtp-sla-timer'`

**Step 3: Implement**

`src/payments/rtp-sla-timer.js`:

```js
'use strict';

const schemeBridge = require('./scheme-bridge');

function withSla(processMessage) {
  return function handleWithSla(message) {
    const sla = { sendAck: (ack) => schemeBridge.sendAck(ack) };
    return processMessage(message, sla);
  };
}

module.exports = { withSla };
```

`src/payments/rtp-message-handler.js`:

```js
'use strict';

const processingLog = require('./processing-log');
const { withSla } = require('./rtp-sla-timer');

async function processMessage(message, sla) {
  const { messageId, amount, creditorAccount } = message;

  const amlResult = await amlClient.screen({ amount, creditorAccount });
  if (amlResult.hold) {
    return sla.sendAck({ type: 'pacs.002', status: 'REJECTED', reason: 'AML_HOLD', messageId });
  }

  const fraudResult = { pass: true }; // stub

  await accountLedger.credit({ accountId: creditorAccount, amount });

  return sla.sendAck({ type: 'pacs.002', status: 'ACCEPTED', messageId });
}

module.exports = { handleInboundMessage: withSla(processMessage) };
```

**Step 4: Run it (GREEN)**

`npm test -- tests/payments/rtp-sla-timer.test.js`
Expected: `Tests: 2 passed, 2 total`

**Step 5: Commit:** `Route RTP acknowledgements through SLA wrapper (rtp.3)`

---

## Task 2: Negative ACK at 9,500ms (AC2, C3)

**Model class:** deep-reasoning

**Step 1: Write the failing tests.** Append to the test file:

```js
const rejected = {
  type: 'pacs.002', status: 'REJECTED', reason: 'SCHEME_SLA_EXCEEDED', messageId: 'MSG-1',
};
const logged = (fields) =>
  expect(processingLog.write).toHaveBeenCalledWith(expect.objectContaining(fields));

test('T2: stalled processing is rejected at 9,500ms', async () => {
  global.amlClient.screen.mockReturnValue(new Promise(() => {}));
  const result = handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(9499);
  expect(schemeBridge.sendAck).not.toHaveBeenCalled();
  await jest.advanceTimersByTimeAsync(1);
  expect(schemeBridge.sendAck).toHaveBeenCalledWith(rejected);
  logged({ event: 'SCHEME_SLA_EXCEEDED', messageId: 'MSG-1' });
  await result;
});

test('late AML result causes no credit and no second ACK', async () => {
  global.amlClient.screen.mockReturnValue(delay(12000, { hold: false }));
  const result = handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(12000);
  await result;
  expect(global.accountLedger.credit).not.toHaveBeenCalled();
  expect(schemeBridge.sendAck.mock.calls).toEqual([[rejected]]);
});

test('credit completing after rejection is logged', async () => {
  global.accountLedger.credit.mockReturnValue(delay(12000));
  const result = handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(12000);
  await result;
  expect(schemeBridge.sendAck.mock.calls).toEqual([[rejected]]);
  logged({ event: 'CREDIT_AFTER_REJECTION', messageId: 'MSG-1' });
});

test('processing error still produces a negative ACK', async () => {
  global.amlClient.screen.mockRejectedValue(new Error('AML down'));
  const result = handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(9500);
  await result;
  expect(schemeBridge.sendAck.mock.calls).toEqual([[rejected]]);
  logged({ event: 'PROCESSING_ERROR', error: 'AML down' });
});
```

**Step 2: Run it (RED)**

`npm test -- tests/payments/rtp-sla-timer.test.js`
Expected: `Tests: 4 failed, 2 passed, 6 total`

**Step 3: Implement**

Replace `src/payments/rtp-sla-timer.js`:

```js
'use strict';

const schemeBridge = require('./scheme-bridge');
const processingLog = require('./processing-log');

const SLA_THRESHOLD_MS = 9500; // C3: scheme rule, not configurable

// A logging failure must never block or undo an acknowledgement.
function writeLog(entry) {
  try {
    processingLog.write(entry);
  } catch (err) {
    console.error('processing log write failed', entry, err);
  }
}

function withSla(processMessage) {
  return function handleWithSla(message) {
    const { messageId } = message;

    return new Promise((resolve, reject) => {
      let acked = false;
      let timer;

      const dispatch = (ack) => {
        acked = true;
        clearTimeout(timer);
        const sent = new Promise((done) => done(schemeBridge.sendAck(ack)));
        sent.then(resolve, reject);
        return sent;
      };

      timer = setTimeout(() => {
        dispatch({ type: 'pacs.002', status: 'REJECTED', reason: 'SCHEME_SLA_EXCEEDED', messageId });
        writeLog({ event: 'SCHEME_SLA_EXCEEDED', messageId });
      }, SLA_THRESHOLD_MS);

      const sla = {
        isClosed: () => acked,
        sendAck: (ack) => (acked ? Promise.resolve() : dispatch(ack)),
        reportLateCredit: () => writeLog({ event: 'CREDIT_AFTER_REJECTION', messageId }),
      };

      // On error the timer stays armed, so the scheme still gets an ACK.
      processMessage(message, sla).catch((err) => {
        writeLog({ event: 'PROCESSING_ERROR', messageId, error: err.message });
      });
    });
  };
}

module.exports = { withSla };
```

In `src/payments/rtp-message-handler.js`, replace the credit and final ACK lines with:

```js
  if (sla.isClosed()) return; // already rejected: do not move funds

  await accountLedger.credit({ accountId: creditorAccount, amount });

  if (sla.isClosed()) return sla.reportLateCredit();

  return sla.sendAck({ type: 'pacs.002', status: 'ACCEPTED', messageId });
```

Also remove the now-unused `processingLog` require from the handler.

**Step 4: Run it (GREEN)**

`npm test -- tests/payments/rtp-sla-timer.test.js`
Expected: `Tests: 6 passed, 6 total`

**Step 5: Commit:** `Reject inbound RTP payments at 9.5s SLA threshold (rtp.3)`

---

## Task 3: Processing log for every ACK (AC3)

**Model class:** balanced

**Step 1: Write the failing tests.** Append:

```js
test('T3: receipt timestamp is logged', async () => {
  await handleInboundMessage(message);
  logged({ messageId: 'MSG-1', receiptTimestamp: '2026-09-01T00:00:00.000Z' });
});

test('T4: ACK timestamp and elapsed time are logged for a timeout', async () => {
  global.amlClient.screen.mockReturnValue(new Promise(() => {}));
  const result = handleInboundMessage(message);
  await jest.advanceTimersByTimeAsync(9500);
  await result;
  logged({ ackTimestamp: '2026-09-01T00:00:09.500Z', elapsedMs: 9500, status: 'REJECTED' });
});
```

**Step 2: Run it (RED)**

`npm test -- tests/payments/rtp-sla-timer.test.js`
Expected: `Tests: 2 failed, 6 passed, 8 total`

**Step 3: Implement** in `src/payments/rtp-sla-timer.js`.

Add this line directly after `const { messageId } = message;`:

```js
    const receivedAt = Date.now();
```

Replace `dispatch` with:

```js
      const dispatch = (ack) => {
        acked = true;
        clearTimeout(timer);
        const ackedAt = Date.now();
        const sent = new Promise((done) => done(schemeBridge.sendAck(ack)));
        sent.then(resolve, reject);
        writeLog({
          messageId,
          status: ack.status,
          receiptTimestamp: new Date(receivedAt).toISOString(),
          ackTimestamp: new Date(ackedAt).toISOString(),
          elapsedMs: ackedAt - receivedAt,
        });
        return sent;
      };
```

**Step 4: Run it (GREEN)**

`npm test -- tests/payments/rtp-sla-timer.test.js`
Expected: `Tests: 8 passed, 8 total`

**Step 5: Commit:** `Log receipt, ACK and elapsed time for RTP acknowledgements (rtp.3)`

---

## Task 4: P99 check at 40 tps (NFR-1)

**Model class:** fast/cheap

This task only verifies behaviour and changes no production code, so the test is expected to pass once written.

**Step 1: Write the test.** Append:

```js
test('T_NFR_1: P99 under 9,000ms for 200 messages at 40 tps', async () => {
  jest.useRealTimers();
  global.amlClient.screen.mockImplementation(() => delay(100, { hold: false }));

  const elapsed = await Promise.all(Array.from({ length: 200 }, async (_, i) => {
    await delay(i * 25);
    const start = performance.now();
    await handleInboundMessage({ ...message, messageId: `MSG-${i}` });
    return performance.now() - start;
  }));

  elapsed.sort((a, b) => a - b);
  expect(elapsed[Math.ceil(elapsed.length * 0.99) - 1]).toBeLessThan(9000);
  // Fast rejections must not count as a pass.
  expect(schemeBridge.sendAck.mock.calls.every(([ack]) => ack.status === 'ACCEPTED')).toBe(true);
}, 30000);
```

**Step 2: Prove the test can fail (RED).** Temporarily change the AML delay from `100` to `9100`.

`npm test -- tests/payments/rtp-sla-timer.test.js -t T_NFR_1`
Expected: FAIL on the `toBeLessThan(9000)` assertion

**Step 3: Restore the delay to `100`.** No implementation change is needed.

**Step 4: Run the full suite (GREEN)**

`npm test`
Expected: all suites pass, including the 9 tests in `rtp-sla-timer.test.js`

**Step 5: Commit:** `Add RTP acknowledgement latency check at 40 tps (rtp.3)`

---

## Self-review and hand-off

- AC1 is covered by Task 1, AC2 by Task 2, AC3 by Task 3 and NFR-1 by Task 4 (with the limits noted above).
- Paths are exact, code is included, and nothing out of scope is added. The error and late-credit handling are safety measures for you to confirm.

**Not done:** I have no file or command tools here, so the plan has not been saved, none of the code or tests has been run, and `pipeline-state.json` and the timing record have **not** been written. The expected outputs are predictions.

When saving the plan, set the story to `stage: "implementation-plan"`, `health: "green"` and update its `updatedAt`, leaving the feature-level `updatedAt` unchanged. Follow the skill's fetch-and-merge procedure and add:

```json
"tasks": [
  { "id": "task-1", "name": "Positive ACK through SLA wrapper", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
  { "id": "task-2", "name": "Negative ACK at 9,500ms", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
  { "id": "task-3", "name": "Processing log for every ACK", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
  { "id": "task-4", "name": "P99 check at 40 tps", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" }
]
```

**Next step:** I recommend option 1, `/subagent-execution`, after the tech lead has seen the four items at the top.