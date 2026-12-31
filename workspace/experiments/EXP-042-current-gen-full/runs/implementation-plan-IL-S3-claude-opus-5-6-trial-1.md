Save path: artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md

> **Not written to disk.** I have no file or command tools in this run, so save the plan below to that path. `pipeline-state.json` and the timing record are also unwritten (see the end). No commands were run, so all "Expected" outputs are predictions.
>
> **Loaded:** rtp.3, Enforce 10-second acknowledgement SLA
> ACs: 3 + NFR-1 | Planned tests: 5 | Arch constraint: C3 (9,500ms threshold, mandatory, not configurable)
>
> **File map confirmation:** took "looks good", as it matches the DoR touch points exactly.
> **Context policy:** `.github/context.yml` was not provided, so canonical names and defaults apply.

---

# Implementation Plan: rtp.3 Enforce 10-second acknowledgement SLA

**Story:** rtp.3 | **Feature:** 2026-09-01-rtp-inbound-integration
**Branch:** `feature/rtp.3` | **Test command:** `npm test` | **Oversight:** Medium (tech lead awareness required)

**Goal:** Every inbound `pacs.008` gets one `pacs.002`: the processing result if ready in time, otherwise a negative ACK at 9,500ms. Every ACK is logged with receipt time, ack time and elapsed time.

## Resolve before merge (tech lead)

1. **A payment can be credited and also rejected.** If the timer fires while `accountLedger.credit` is in flight, the scheme is told REJECTED but the credit may still land. Task 4 prevents credits from *starting* after rejection, but cannot recall one in flight. Reversal is not covered by the DoR. **Recommendation:** agree a reversal or reconciliation story before production.
2. **NFR-1 is only partly evidenced.** The 40 tps test uses mocked dependencies, so it measures handler overhead, not real AML, ledger or scheme latency. P99 over 200 messages also cannot demonstrate the ≥ 99.9% requirement. **Recommendation:** run a larger test against real integration dependencies.
3. **W1's load figures don't line up.** 40,000 tph is about 11.1 tps, while 40 tps is 144,000 tph. The planned rate therefore already exceeds the stated volume. Confirm which figure is intended.

## Design decisions

- **A plain `Promise.race` is not enough.** The losing handler keeps running and could credit the account and send a second, positive ACK. The timer module therefore owns ACK dispatch and allows only one per message.
- **Processing errors:** the error reaches the caller immediately, as today, but the timer stays armed so the scheme still gets a negative ACK at 9,500ms. The ACs do not specify this case.
- **AML_HOLD ACKs** go through the same path, because AC3 covers "any acknowledgement".
- **Timestamps** are taken when the ACK is dispatched, per AC3.

## Preflight (no commit)

The supplied handler uses `amlClient` and `accountLedger` without importing them, and the logger's API is not shown. Check the plan's assumptions:

```bash
grep -nE '"(test|jest)"' package.json
npx jest --version
grep -rnE "amlClient|accountLedger" src/
ls src/payments/
grep -n "module.exports" src/payments/processing-log.js src/payments/scheme-bridge.js
npm test
```

| Assumption | If different |
|---|---|
| Jest 29.5+ (`advanceTimersByTimeAsync`) | Stop and raise it; the tests need adapting |
| `./aml-client` exports `screen`; `./account-ledger` exports `credit` | Use the real paths in the Task 4 test and handler |
| `processing-log` exports `write(entry)` | Use the real method name in tests and module |
| Existing suite passes | Record existing failures before starting |

If the AML or ledger module does not exist, **stop and escalate**. Do not use `{ virtual: true }` mocks: tests would pass while production fails to load.

## File map

| Action | File | Responsibility |
|---|---|---|
| Create | `src/payments/rtp-sla-timer.js` | Deadline, single ACK, ACK logging |
| Modify | `src/payments/rtp-message-handler.js` | AML, fraud stub and credit; wrapped by the timer |
| Create | `tests/payments/rtp-sla-timer.test.js` | All rtp.3 tests, including NFR-1 |

---

## Task 1: Positive ACK on normal completion (AC1)

**Model class:** fast/cheap
**Files:** create `tests/payments/rtp-sla-timer.test.js`, `src/payments/rtp-sla-timer.js`

**Step 1: Write the failing test**

```js
// tests/payments/rtp-sla-timer.test.js
'use strict';

jest.mock('../../src/payments/scheme-bridge', () => ({ sendAck: jest.fn() }));
jest.mock('../../src/payments/processing-log', () => ({ write: jest.fn() }));

const schemeBridge = require('../../src/payments/scheme-bridge');
const processingLog = require('../../src/payments/processing-log');
const { withSlaTimer } = require('../../src/payments/rtp-sla-timer');

const message = { messageId: 'MSG-1', amount: 100, creditorAccount: 'ACC-1' };
const ACCEPTED = { type: 'pacs.002', status: 'ACCEPTED', messageId: 'MSG-1' };
const SLA_REJECTED = {
  type: 'pacs.002',
  status: 'REJECTED',
  reason: 'SCHEME_SLA_EXCEEDED',
  messageId: 'MSG-1',
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const acceptAfter = (ms) => async (_message, { sendAck }) => {
  await wait(ms);
  return sendAck(ACCEPTED);
};

beforeEach(() => {
  jest.clearAllMocks();
  schemeBridge.sendAck.mockResolvedValue({ delivered: true });
});

describe('rtp.3 SLA timer', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-09-01T00:00:00.000Z'));
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  test('T1: sends a positive ACK when processing completes in 100ms', async () => {
    const pending = withSlaTimer(acceptAfter(100))(message);
    await jest.advanceTimersByTimeAsync(100);

    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith(ACCEPTED);
    await pending;
  });
});
```

**Step 2: Run (RED)**

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected: suite fails with `Cannot find module '../../src/payments/rtp-sla-timer'`.

**Step 3: Implement**

```js
// src/payments/rtp-sla-timer.js
'use strict';

const schemeBridge = require('./scheme-bridge');

function withSlaTimer(processMessage) {
  return async function handleWithSla(message) {
    const sendAck = async (ack) => schemeBridge.sendAck(ack);
    return processMessage(message, { sendAck });
  };
}

module.exports = { withSlaTimer };
```

**Step 4: Run (GREEN)**

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected: `Tests: 1 passed, 1 total`

**Step 5: Commit**

```bash
git add src/payments/rtp-sla-timer.js tests/payments/rtp-sla-timer.test.js
git commit -m "feat(rtp.3): add ACK dispatch wrapper for inbound messages"
```

---

## Task 2: Negative ACK at 9,500ms, one ACK only (AC2, C3)

**Model class:** deep-reasoning (concurrency and scheme rule)
**Files:** modify `tests/payments/rtp-sla-timer.test.js`, `src/payments/rtp-sla-timer.js`

AC2's logging clause is completed in Task 3.

**Step 1: Write the failing tests**

Add inside the `rtp.3 SLA timer` describe block, after T1:

```js
  test('T2: sends a negative ACK at 9,500ms when processing stalls', async () => {
    const pending = withSlaTimer(() => new Promise(() => {}))(message);

    await jest.advanceTimersByTimeAsync(9499);
    expect(schemeBridge.sendAck).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(101); // 9,600ms, before the 10,000ms deadline
    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith(SLA_REJECTED);
    await pending;
  });

  test('T2b: late completion does not send a second ACK', async () => {
    const pending = withSlaTimer(acceptAfter(12000))(message);
    await jest.advanceTimersByTimeAsync(12000);

    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith(SLA_REJECTED);
    await pending;
  });

  test('T2c: a processing error propagates and the scheme still gets an ACK', async () => {
    const failing = async () => {
      throw new Error('ledger down');
    };
    await expect(withSlaTimer(failing)(message)).rejects.toThrow('ledger down');

    await jest.advanceTimersByTimeAsync(9500);
    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith(SLA_REJECTED);
  });

  test('T2d: no negative ACK follows an on-time positive ACK', async () => {
    const pending = withSlaTimer(acceptAfter(100))(message);
    await jest.advanceTimersByTimeAsync(10000);
    await pending;

    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith(ACCEPTED);
    expect(jest.getTimerCount()).toBe(0);
  });
```

**Step 2: Run (RED)**

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected: `Tests: 3 failed, 2 passed, 5 total`. T2, T2b and T2c fail. T2d already passes; it guards against the timer added next.

**Step 3: Implement (replace the file)**

```js
// src/payments/rtp-sla-timer.js
'use strict';

const schemeBridge = require('./scheme-bridge');

// C3 (Payments NZ scheme rule): mandatory threshold, deliberately not configurable.
const SLA_THRESHOLD_MS = 9500;

function withSlaTimer(processMessage) {
  return async function handleWithSla(message) {
    let acked = false;
    let timer;

    const isAcked = () => acked;

    // The first caller wins; later ACKs for the same message are dropped.
    const sendAck = async (ack) => {
      if (acked) return undefined;
      acked = true;
      clearTimeout(timer);
      return schemeBridge.sendAck(ack);
    };

    const slaTimeout = new Promise((resolve) => {
      timer = setTimeout(() => {
        resolve(
          sendAck({
            type: 'pacs.002',
            status: 'REJECTED',
            reason: 'SCHEME_SLA_EXCEEDED',
            messageId: message.messageId,
          })
        );
      }, SLA_THRESHOLD_MS);
    });

    // If processing throws, the timer stays armed so the scheme still gets an ACK.
    return Promise.race([processMessage(message, { sendAck, isAcked }), slaTimeout]);
  };
}

module.exports = { withSlaTimer };
```

**Step 4: Run (GREEN)**

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected: `Tests: 5 passed, 5 total`

**Step 5: Commit**

```bash
git add src/payments/rtp-sla-timer.js tests/payments/rtp-sla-timer.test.js
git commit -m "feat(rtp.3): send negative ACK when SLA threshold is reached"
```

---

## Task 3: Log every acknowledgement (AC3, AC2 logging)

**Model class:** balanced
**Files:** modify `tests/payments/rtp-sla-timer.test.js`, `src/payments/rtp-sla-timer.js`

**Step 1: Write the failing tests**

Add inside the same describe block, after T2d:

```js
  test('T3: logs the receipt timestamp', async () => {
    const pending = withSlaTimer(acceptAfter(100))(message);
    await jest.advanceTimersByTimeAsync(100);
    await pending;

    expect(processingLog.write).toHaveBeenCalledTimes(1);
    expect(processingLog.write).toHaveBeenCalledWith(
      expect.objectContaining({
        messageId: 'MSG-1',
        receiptTimestamp: '2026-09-01T00:00:00.000Z',
      })
    );
  });

  test('T4: logs the ack timestamp and elapsed time', async () => {
    const pending = withSlaTimer(acceptAfter(100))(message);
    await jest.advanceTimersByTimeAsync(100);
    await pending;

    expect(processingLog.write).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'ACK_SENT',
        ackTimestamp: '2026-09-01T00:00:00.100Z',
        elapsedMs: 100,
      })
    );
  });

  test('T4b: logs SCHEME_SLA_EXCEEDED with timings on timeout', async () => {
    const pending = withSlaTimer(() => new Promise(() => {}))(message);
    await jest.advanceTimersByTimeAsync(9500);
    await pending;

    expect(processingLog.write).toHaveBeenCalledTimes(1);
    expect(processingLog.write).toHaveBeenCalledWith({
      event: 'SCHEME_SLA_EXCEEDED',
      messageId: 'MSG-1',
      receiptTimestamp: '2026-09-01T00:00:00.000Z',
      ackTimestamp: '2026-09-01T00:00:09.500Z',
      elapsedMs: 9500,
    });
  });
```

**Step 2: Run (RED)**

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected: `Tests: 3 failed, 5 passed, 8 total`. T3, T4 and T4b fail because `processingLog.write` was not called.

**Step 3: Implement (replace the file)**

```js
// src/payments/rtp-sla-timer.js
'use strict';

const schemeBridge = require('./scheme-bridge');
const processingLog = require('./processing-log');

// C3 (Payments NZ scheme rule): mandatory threshold, deliberately not configurable.
const SLA_THRESHOLD_MS = 9500;
const SLA_EXCEEDED = 'SCHEME_SLA_EXCEEDED';

function withSlaTimer(processMessage) {
  return async function handleWithSla(message) {
    const receivedAt = Date.now();
    let acked = false;
    let timer;

    const isAcked = () => acked;

    // The first caller wins; later ACKs for the same message are dropped.
    const sendAck = async (ack) => {
      if (acked) return undefined;
      acked = true;
      clearTimeout(timer);

      const ackedAt = Date.now();
      // sendAck is invoked first so logging cannot delay the ACK.
      const [delivery] = await Promise.all([
        schemeBridge.sendAck(ack),
        processingLog.write({
          event: ack.reason === SLA_EXCEEDED ? SLA_EXCEEDED : 'ACK_SENT',
          messageId: message.messageId,
          receiptTimestamp: new Date(receivedAt).toISOString(),
          ackTimestamp: new Date(ackedAt).toISOString(),
          elapsedMs: ackedAt - receivedAt,
        }),
      ]);
      return delivery;
    };

    const slaTimeout = new Promise((resolve) => {
      timer = setTimeout(() => {
        resolve(
          sendAck({
            type: 'pacs.002',
            status: 'REJECTED',
            reason: SLA_EXCEEDED,
            messageId: message.messageId,
          })
        );
      }, SLA_THRESHOLD_MS);
    });

    // If processing throws, the timer stays armed so the scheme still gets an ACK.
    return Promise.race([processMessage(message, { sendAck, isAcked }), slaTimeout]);
  };
}

module.exports = { withSlaTimer };
```

**Step 4: Run (GREEN)**

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected: `Tests: 8 passed, 8 total`

**Step 5: Commit**

```bash
git add src/payments/rtp-sla-timer.js tests/payments/rtp-sla-timer.test.js
git commit -m "feat(rtp.3): log receipt, ack and elapsed time for every ACK"
```

---

## Task 4: Wire the timer into the handler (AC1, AC2, AC3)

**Model class:** deep-reasoning (moves money)
**Files:** modify `tests/payments/rtp-sla-timer.test.js`, `src/payments/rtp-message-handler.js`

**Step 1: Write the failing tests**

Add below the existing `jest.mock` calls:

```js
jest.mock('../../src/payments/aml-client', () => ({ screen: jest.fn() }));
jest.mock('../../src/payments/account-ledger', () => ({ credit: jest.fn() }));
```

Add below the existing `require` lines:

```js
const amlClient = require('../../src/payments/aml-client');
const accountLedger = require('../../src/payments/account-ledger');
const { handleInboundMessage } = require('../../src/payments/rtp-message-handler');
```

Add inside the same describe block, after T4b:

```js
  test('T5: handler credits the account, sends a positive ACK and logs it', async () => {
    amlClient.screen.mockResolvedValue({ hold: false });
    accountLedger.credit.mockResolvedValue(undefined);

    await handleInboundMessage(message);

    expect(accountLedger.credit).toHaveBeenCalledWith({ accountId: 'ACC-1', amount: 100 });
    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith(ACCEPTED);
    expect(processingLog.write).toHaveBeenCalledTimes(1);
  });

  test('T6: AML hold sends and logs a negative ACK without crediting', async () => {
    amlClient.screen.mockResolvedValue({ hold: true });

    await handleInboundMessage(message);

    expect(accountLedger.credit).not.toHaveBeenCalled();
    expect(schemeBridge.sendAck).toHaveBeenCalledWith({
      type: 'pacs.002',
      status: 'REJECTED',
      reason: 'AML_HOLD',
      messageId: 'MSG-1',
    });
    expect(processingLog.write).toHaveBeenCalledTimes(1);
  });

  test('T7: does not credit when AML clears after the SLA rejection', async () => {
    amlClient.screen.mockImplementation(async () => {
      await wait(12000);
      return { hold: false };
    });

    const pending = handleInboundMessage(message);
    await jest.advanceTimersByTimeAsync(12000);

    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith(SLA_REJECTED);
    expect(accountLedger.credit).not.toHaveBeenCalled();
    await pending;
  });
```

**Step 2: Run (RED)**

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected: `Tests: 3 failed, 8 passed, 11 total`. T5 to T7 fail on missing logging and SLA handling, or with `amlClient is not defined` if the handler really lacks those imports. If the suite reports `Cannot find module`, return to Preflight.

**Step 3: Implement (replace the file, keeping real import paths)**

```js
// src/payments/rtp-message-handler.js
'use strict';

const amlClient = require('./aml-client');
const accountLedger = require('./account-ledger');
const { withSlaTimer } = require('./rtp-sla-timer');

async function processInboundMessage(message, { sendAck, isAcked }) {
  const { messageId, amount, creditorAccount } = message;

  const amlResult = await amlClient.screen({ amount, creditorAccount });
  if (amlResult.hold) {
    return sendAck({ type: 'pacs.002', status: 'REJECTED', reason: 'AML_HOLD', messageId });
  }

  const fraudResult = { pass: true }; // stub

  // Never start a credit for a payment the scheme has been told was rejected.
  if (isAcked()) return undefined;

  await accountLedger.credit({ accountId: creditorAccount, amount });

  return sendAck({ type: 'pacs.002', status: 'ACCEPTED', messageId });
}

module.exports = { handleInboundMessage: withSlaTimer(processInboundMessage) };
```

**Step 4: Run (GREEN), then the full suite**

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
npm test
```

Expected: first command `Tests: 11 passed, 11 total`; second shows no new failures against the Preflight baseline.

**Step 5: Commit**

```bash
git add src/payments/rtp-message-handler.js tests/payments/rtp-sla-timer.test.js
git commit -m "feat(rtp.3): enforce SLA timer on inbound message handler"
```

---

## Task 5: Verify P99 at 40 tps (NFR-1)

**Model class:** balanced
**Files:** modify `tests/payments/rtp-sla-timer.test.js`

This task adds no production code. RED uses a deliberately slow dependency to prove that the test detects a breach.

**Step 1: Write the test with breaching latency**

Append at the end of the file, outside the fake-timer describe block:

```js
describe('rtp.3 NFR-1 performance (real timers)', () => {
  const MESSAGE_COUNT = 200;
  const INTERVAL_MS = 25; // 40 tps
  const AML_LATENCY_MS = 9200;

  test('T_NFR_1: P99 is below 9,000ms for 200 messages at 40 tps', async () => {
    const receivedAt = new Map();
    const elapsed = [];

    amlClient.screen.mockImplementation(async () => {
      await wait(AML_LATENCY_MS);
      return { hold: false };
    });
    accountLedger.credit.mockResolvedValue(undefined);
    schemeBridge.sendAck.mockImplementation(async ({ messageId }) => {
      elapsed.push(Date.now() - receivedAt.get(messageId));
    });

    const start = Date.now();
    const pending = [];
    for (let i = 0; i < MESSAGE_COUNT; i += 1) {
      await wait(Math.max(0, start + i * INTERVAL_MS - Date.now()));
      const messageId = `PERF-${i}`;
      receivedAt.set(messageId, Date.now());
      pending.push(handleInboundMessage({ ...message, messageId }));
    }
    await Promise.all(pending);

    elapsed.sort((a, b) => a - b);
    const p99 = elapsed[Math.ceil(MESSAGE_COUNT * 0.99) - 1];

    expect(elapsed).toHaveLength(MESSAGE_COUNT);
    expect(p99).toBeLessThan(9000);
  }, 30000);
});
```

**Step 2: Run (RED)**

```bash
npm test -- tests/payments/rtp-sla-timer.test.js -t "T_NFR_1"
```

Expected: 1 failed, 11 skipped, with `Expected: < 9000` and a received value of about 9200.

**Step 3: Set representative latency**

```js
  const AML_LATENCY_MS = 100;
```

**Step 4: Run (GREEN), then the full suite**

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
npm test
```

Expected: first command `Tests: 12 passed, 12 total`, with T_NFR_1 running for about 5 seconds; second shows no new failures.

**Step 5: Commit**

```bash
git add tests/payments/rtp-sla-timer.test.js
git commit -m "test(rtp.3): verify P99 acknowledgement time at 40 tps"
```

---

## Coverage

| Requirement | Tasks | Tests |
|---|---|---|
| AC1 | 1, 4 | T1, T2d, T5 |
| AC2 | 2, 3, 4 | T2, T2b, T2c, T4b, T7 |
| AC3 | 3, 4 | T3, T4, T4b, T5, T6 |
| NFR-1 | 5 | T_NFR_1 (mocked dependencies; see item 2 at top) |
| C3 | 2 | T2; threshold is a constant |

**Self-review:** paths, complete code, test-first order, expected outputs, commit messages and scope checked. The Preflight assumptions remain unverified.

---

## Handoff

**Implementation plan complete, not yet saved**
Tasks: 5 | ACs covered: 3/3, plus the NFR-1 test

**Pipeline state not updated.** After saving the plan, follow the skill's fetch-and-merge write procedure for story `rtp.3`. Set `updatedAt` to the write time, leave the feature-level `updatedAt` alone, and recompute the parent epic's status.

```json
{
  "stage": "implementation-plan",
  "health": "green",
  "tasks": [
    { "id": "task-1", "name": "Positive ACK on normal completion", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
    { "id": "task-2", "name": "Negative ACK at 9,500ms, one ACK only", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
    { "id": "task-3", "name": "Log every acknowledgement", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
    { "id": "task-4", "name": "Wire the timer into the handler", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
    { "id": "task-5", "name": "Verify P99 at 40 tps", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" }
  ]
}
```

The `.github/pipeline-timings.jsonl` record was also not appended; this is non-fatal.

**Next step:** option 1, `/subagent-execution` (recommended and selected), once the plan and state are saved and Preflight passes. Run the tasks in order, since they share files.