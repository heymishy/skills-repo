Save path: artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md

I have no file-writing tool in this run, so the full plan is below for you to save to that path. The pipeline-state.json update also could not be written. Run `/implementation-plan` again with file access, or save this manually and apply the state update.

# Implementation Plan: rtp.3 — Enforce 10-second acknowledgement SLA

**Feature:** 2026-09-01-rtp-inbound-integration
**Story:** rtp.3
**Branch:** `feature/rtp.3`
**Test command:** `npm test` (assumes Jest ≥ 29.5 for `jest.advanceTimersByTimeAsync`)
**Oversight:** Medium (tech lead awareness required; scheme rule C3)

## Design decisions

- **Single ACK owner.** The current `handleInboundMessage` sends the ACK itself. The timer wrapper must be the only sender, otherwise a late completion would produce a second ACK. The core logic moves to `processInboundMessage`, which returns a decision and does not send anything.
- **Timeout is 9,500 ms, fixed.** Per C3 it is a constant, not configurable.
- **Processing is not cancelled.** When the timer fires, the negative ACK is sent and the wrapper returns. The underlying processing may still complete later, including the ledger credit. This is a real risk; see Flags.
- **Errors get an ACK.** A thrown error produces `REJECTED / PROCESSING_ERROR`. The DoR does not specify this, but without it a rejected promise would send no ACK at all.

## Model routing

- Tasks 1–6: `balanced`
- Task 7 (performance test): `balanced`

## File map

| Path | Action | Responsibility |
|------|--------|----------------|
| `src/payments/rtp-sla-timer.js` | Create | `withSlaTimer(processFn, message)`: race processing against the 9,500 ms timer, send exactly one ACK, write the processing log |
| `src/payments/rtp-message-handler.js` | Modify | `processInboundMessage` (pure decision logic); `handleInboundMessage` = `withSlaTimer(processInboundMessage, …)` |
| `tests/payments/rtp-sla-timer.test.js` | Create | Unit tests for the timer, logging, handler integration, and the NFR-1 performance test |

Notes:
- The handler test and performance test live in `rtp-sla-timer.test.js` to stay within the DoR touch-point list. If the team prefers `rtp-message-handler.test.js` and a separate perf file, this is a small change.
- Module paths `./aml-client`, `./account-ledger`, and the `processingLog.write(entry)` method are **assumptions**. The existing handler references `amlClient` and `accountLedger` without requiring them. Verify these before Task 5.

---

## Task 1 — RED: failing tests for ACK dispatch (AC1, AC2)

**Files:** `tests/payments/rtp-sla-timer.test.js`

**Step 1 — write the failing test**

```js
'use strict';

jest.mock('../../src/payments/scheme-bridge', () => ({ sendAck: jest.fn(async () => {}) }));
jest.mock('../../src/payments/processing-log', () => ({ write: jest.fn() }));

const schemeBridge = require('../../src/payments/scheme-bridge');
const { withSlaTimer } = require('../../src/payments/rtp-sla-timer');

const msg = { messageId: 'MSG-1', amount: 100, creditorAccount: 'ACC-1' };

describe('withSlaTimer — ACK dispatch', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });
  afterEach(() => jest.useRealTimers());

  // T1 / AC1
  test('sends positive pacs.002 when processing completes in 100ms', async () => {
    const processFn = jest.fn(
      () => new Promise((r) => setTimeout(() => r({ status: 'ACCEPTED' }), 100))
    );
    const p = withSlaTimer(processFn, msg);
    await jest.advanceTimersByTimeAsync(100);
    await p;
    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'pacs.002', status: 'ACCEPTED', messageId: 'MSG-1' })
    );
  });

  // Boundary: timer must not fire early
  test('does not send a negative ACK at 9,499ms', async () => {
    const processFn = jest.fn(() => new Promise(() => {})); // never completes
    const p = withSlaTimer(processFn, msg);
    await jest.advanceTimersByTimeAsync(9499);
    expect(schemeBridge.sendAck).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1); // let it finish
    await p;
  });

  // T2 / AC2
  test('sends negative pacs.002 with SCHEME_SLA_EXCEEDED before 10,000ms when processing stalls', async () => {
    const receipt = Date.now();
    let ackAt;
    schemeBridge.sendAck.mockImplementation(async () => { ackAt = Date.now(); });
    const processFn = jest.fn(() => new Promise(() => {})); // stalls
    const p = withSlaTimer(processFn, msg);
    await jest.advanceTimersByTimeAsync(9600);
    await p;
    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'pacs.002', status: 'REJECTED', reason: 'SCHEME_SLA_EXCEEDED' })
    );
    expect(ackAt - receipt).toBeLessThan(10000);
  });

  // No double ACK when late processing completes after timeout
  test('sends exactly one ACK when processing completes after the timeout fired', async () => {
    const processFn = jest.fn(
      () => new Promise((r) => setTimeout(() => r({ status: 'ACCEPTED' }), 9600))
    );
    const p = withSlaTimer(processFn, msg);
    await jest.advanceTimersByTimeAsync(9600);
    await p;
    await jest.advanceTimersByTimeAsync(1000);
    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith(
      expect.objectContaining({ reason: 'SCHEME_SLA_EXCEEDED' })
    );
  });

  // Error path
  test('sends REJECTED / PROCESSING_ERROR when processing throws', async () => {
    const processFn = jest.fn(async () => { throw new Error('boom'); });
    const p = withSlaTimer(processFn, msg);
    await jest.advanceTimersByTimeAsync(0);
    await p;
    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'REJECTED', reason: 'PROCESSING_ERROR' })
    );
  });
});
```

**Step 2 — run and confirm RED**

```
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected output (abbreviated):
```
FAIL tests/payments/rtp-sla-timer.test.js
  ● Test suite failed to run
    Cannot find module '../../src/payments/rtp-sla-timer' from 'rtp-sla-timer.test.js'
Test Suites: 1 failed, 1 total
```

**Commit (after Task 2 passes):** `test(rtp-sla): add failing tests for SLA timer ACK dispatch`

---

## Task 2 — GREEN: SLA timer wrapper, ACK dispatch only

**Files:** `src/payments/rtp-sla-timer.js` (create)

**Step 1 — implement**

```js
'use strict';

const schemeBridge = require('./scheme-bridge');

const SLA_THRESHOLD_MS = 9500; // C3 scheme rule: mandatory, not configurable

async function withSlaTimer(processFn, message) {
  const { messageId } = message;
  let timer;

  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve({ kind: 'timeout' }), SLA_THRESHOLD_MS);
  });

  // Catch errors inside the work promise so a late rejection after timeout
  // does not become an unhandled rejection.
  const work = Promise.resolve()
    .then(() => processFn(message))
    .then((decision) => ({ kind: 'done', decision }))
    .catch((err) => ({ kind: 'error', err }));

  const outcome = await Promise.race([work, timeout]);
  clearTimeout(timer);

  let ack;
  if (outcome.kind === 'done') {
    ack = { type: 'pacs.002', messageId, status: outcome.decision.status };
    if (outcome.decision.reason) ack.reason = outcome.decision.reason;
  } else if (outcome.kind === 'timeout') {
    ack = { type: 'pacs.002', messageId, status: 'REJECTED', reason: 'SCHEME_SLA_EXCEEDED' };
  } else {
    ack = { type: 'pacs.002', messageId, status: 'REJECTED', reason: 'PROCESSING_ERROR' };
  }

  await schemeBridge.sendAck(ack);
  return ack;
}

module.exports = { withSlaTimer, SLA_THRESHOLD_MS };
```

**Step 2 — run and confirm GREEN**

```
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected output:
```
PASS tests/payments/rtp-sla-timer.test.js
  withSlaTimer — ACK dispatch
    ✓ sends positive pacs.002 when processing completes in 100ms
    ✓ does not send a negative ACK at 9,499ms
    ✓ sends negative pacs.002 with SCHEME_SLA_EXCEEDED before 10,000ms when processing stalls
    ✓ sends exactly one ACK when processing completes after the timeout fired
    ✓ sends REJECTED / PROCESSING_ERROR when processing throws
Tests:       5 passed, 5 total
```

**Commit:** `feat(rtp-sla): add SLA timer wrapper with negative ACK on timeout`

---

## Task 3 — RED: failing tests for processing log (AC3)

**Files:** `tests/payments/rtp-sla-timer.test.js` (append)

**Step 1 — add tests**

```js
const processingLog = require('../../src/payments/processing-log');

describe('withSlaTimer — processing log (AC3)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    schemeBridge.sendAck.mockResolvedValue(undefined);
  });
  afterEach(() => jest.useRealTimers());

  // T3
  test('writes receipt timestamp to the processing log', async () => {
    const processFn = jest.fn(async () => ({ status: 'ACCEPTED' }));
    const p = withSlaTimer(processFn, msg);
    await jest.advanceTimersByTimeAsync(0);
    await p;
    expect(processingLog.write).toHaveBeenCalledWith(
      expect.objectContaining({ messageId: 'MSG-1', receiptTimestamp: expect.any(Number) })
    );
  });

  // T4
  test('writes ack timestamp and elapsedMs = ackTimestamp - receiptTimestamp', async () => {
    const processFn = jest.fn(
      () => new Promise((r) => setTimeout(() => r({ status: 'ACCEPTED' }), 250))
    );
    const p = withSlaTimer(processFn, msg);
    await jest.advanceTimersByTimeAsync(250);
    await p;
    const entry = processingLog.write.mock.calls[0][0];
    expect(entry).toEqual(expect.objectContaining({
      receiptTimestamp: expect.any(Number),
      ackTimestamp: expect.any(Number),
      elapsedMs: expect.any(Number),
    }));
    expect(entry.elapsedMs).toBe(entry.ackTimestamp - entry.receiptTimestamp);
    expect(entry.elapsedMs).toBeGreaterThanOrEqual(250);
  });

  // T6: SCHEME_SLA_EXCEEDED is logged on timeout
  test('logs SCHEME_SLA_EXCEEDED event when the timer fires', async () => {
    const processFn = jest.fn(() => new Promise(() => {}));
    const p = withSlaTimer(processFn, msg);
    await jest.advanceTimersByTimeAsync(9600);
    await p;
    expect(processingLog.write).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'SCHEME_SLA_EXCEEDED', messageId: 'MSG-1' })
    );
  });
});
```

**Step 2 — run and confirm RED**

```
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected output (abbreviated):
```
✕ writes receipt timestamp to the processing log
    expect(jest.fn()).toHaveBeenCalledWith(...)
    Number of calls: 0
✕ writes ack timestamp and elapsedMs ...
✕ logs SCHEME_SLA_EXCEEDED event when the timer fires
Tests:       3 failed, 5 passed, 8 total
```

**Commit (after Task 4):** `test(rtp-sla): add failing tests for processing log writes`

---

## Task 4 — GREEN: write receipt, ack, and elapsed to the processing log

**Files:** `src/payments/rtp-sla-timer.js` (modify)

**Step 1 — implement.** Replace the function body with:

```js
'use strict';

const schemeBridge = require('./scheme-bridge');
const processingLog = require('./processing-log');

const SLA_THRESHOLD_MS = 9500; // C3 scheme rule: mandatory, not configurable

async function withSlaTimer(processFn, message) {
  const { messageId } = message;
  const receiptTimestamp = Date.now();
  let timer;

  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve({ kind: 'timeout' }), SLA_THRESHOLD_MS);
  });

  const work = Promise.resolve()
    .then(() => processFn(message))
    .then((decision) => ({ kind: 'done', decision }))
    .catch((err) => ({ kind: 'error', err }));

  const outcome = await Promise.race([work, timeout]);
  clearTimeout(timer);

  let ack;
  if (outcome.kind === 'done') {
    ack = { type: 'pacs.002', messageId, status: outcome.decision.status };
    if (outcome.decision.reason) ack.reason = outcome.decision.reason;
  } else if (outcome.kind === 'timeout') {
    ack = { type: 'pacs.002', messageId, status: 'REJECTED', reason: 'SCHEME_SLA_EXCEEDED' };
  } else {
    ack = { type: 'pacs.002', messageId, status: 'REJECTED', reason: 'PROCESSING_ERROR' };
  }

  await schemeBridge.sendAck(ack);
  const ackTimestamp = Date.now();

  if (outcome.kind === 'timeout') {
    processingLog.write({ event: 'SCHEME_SLA_EXCEEDED', messageId, receiptTimestamp });
  }
  processingLog.write({
    messageId,
    receiptTimestamp,
    ackTimestamp,
    elapsedMs: ackTimestamp - receiptTimestamp,
    status: ack.status,
    reason: ack.reason,
  });

  return ack;
}

module.exports = { withSlaTimer, SLA_THRESHOLD_MS };
```

**Step 2 — run and confirm GREEN**

```
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected output:
```
Tests:       8 passed, 8 total
```

**Commit:** `feat(rtp-sla): write receipt, ack, and elapsed time to processing log`

---

## Task 5 — RED: failing handler integration tests

**Files:** `tests/payments/rtp-sla-timer.test.js` (append)

**Step 1 — add tests**

```js
jest.mock('../../src/payments/aml-client', () => ({ screen: jest.fn() }));
jest.mock('../../src/payments/account-ledger', () => ({ credit: jest.fn(async () => {}) }));

const amlClient = require('../../src/payments/aml-client');
const accountLedger = require('../../src/payments/account-ledger');
const { handleInboundMessage } = require('../../src/payments/rtp-message-handler');

describe('handleInboundMessage — SLA-wrapped', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    schemeBridge.sendAck.mockResolvedValue(undefined);
  });
  afterEach(() => jest.useRealTimers());

  test('credits account and sends exactly one ACCEPTED ACK when AML passes', async () => {
    amlClient.screen.mockResolvedValue({ hold: false });
    const p = handleInboundMessage(msg);
    await jest.advanceTimersByTimeAsync(0);
    await p;
    expect(accountLedger.credit).toHaveBeenCalledWith({ accountId: 'ACC-1', amount: 100 });
    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'ACCEPTED', messageId: 'MSG-1' })
    );
  });

  test('sends REJECTED / AML_HOLD and does not credit when AML holds', async () => {
    amlClient.screen.mockResolvedValue({ hold: true });
    const p = handleInboundMessage(msg);
    await jest.advanceTimersByTimeAsync(0);
    await p;
    expect(accountLedger.credit).not.toHaveBeenCalled();
    expect(schemeBridge.sendAck).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'REJECTED', reason: 'AML_HOLD' })
    );
  });
});
```

**Step 2 — run and confirm RED**

```
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected output (abbreviated):
```
✕ credits account and sends exactly one ACCEPTED ACK when AML passes
    ReferenceError: amlClient is not defined
✕ sends REJECTED / AML_HOLD ...
Tests:       2 failed, 8 passed, 10 total
```

**Commit (after Task 6):** `test(rtp): add failing handler integration tests for SLA-wrapped path`

---

## Task 6 — GREEN: route the inbound handler through the SLA timer

**Files:** `src/payments/rtp-message-handler.js` (modify)

**Step 1 — implement.** Replace the file with:

```js
'use strict';

// ASSUMPTION: verify these module paths exist before running.
const amlClient = require('./aml-client');
const accountLedger = require('./account-ledger');
const { withSlaTimer } = require('./rtp-sla-timer');

// Pure decision logic. Does not send an ACK; the SLA wrapper owns ACK dispatch.
async function processInboundMessage(message) {
  const { amount, creditorAccount } = message;

  const amlResult = await amlClient.screen({ amount, creditorAccount });
  if (amlResult.hold) {
    return { status: 'REJECTED', reason: 'AML_HOLD' };
  }

  const fraudResult = { pass: true }; // stub (unchanged from original)

  await accountLedger.credit({ accountId: creditorAccount, amount });

  return { status: 'ACCEPTED' };
}

// Public contract: resolves to the ACK object that was sent.
function handleInboundMessage(message) {
  return withSlaTimer(processInboundMessage, message);
}

module.exports = { handleInboundMessage, processInboundMessage };
```

**Behaviour change:** `handleInboundMessage` previously returned the `sendAck` result. It now returns the ACK object. Check all callers before merging.

**Step 2 — run and confirm GREEN**

```
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected output:
```
Tests:       10 passed, 10 total
```

**Commit:** `refactor(rtp): route inbound handler through SLA timer`

---

## Task 7 — NFR-1: P99 performance at 40 tps (integration, real timers)

**Files:** `tests/payments/rtp-sla-timer.test.js` (append)

**Step 1 — add test.** Processing latency is simulated between 20 and 149 ms. This validates wrapper overhead and timing under load in-process. It does not validate production infrastructure (W1 accepted in the DoR).

```js
describe('NFR-1 — P99 at 40 tps (integration)', () => {
  beforeAll(() => jest.useRealTimers());

  test('200 messages at 40 tps: P99 elapsedMs < 9000', async () => {
    jest.clearAllMocks();
    schemeBridge.sendAck.mockResolvedValue(undefined);
    amlClient.screen.mockResolvedValue({ hold: false });
    accountLedger.credit.mockResolvedValue(undefined);
    processingLog.write.mockImplementation(() => {});

    const N = 200;
    const INTERVAL_MS = 25; // 40 tps
    const promises = [];

    for (let i = 0; i < N; i++) {
      const latency = 20 + ((i * 37) % 130);
      const m = { messageId: `P-${i}`, amount: 1, creditorAccount: 'ACC-P' };
      const processFn = () => new Promise((r) =>
        setTimeout(() => r({ status: 'ACCEPTED' }), latency));
      promises.push(withSlaTimer(processFn, m));
      await new Promise((r) => setTimeout(r, INTERVAL_MS));
    }
    await Promise.all(promises);

    const elapsed = processingLog.write.mock.calls
      .map(([e]) => e)
      .filter((e) => e.elapsedMs !== undefined)
      .map((e) => e.elapsedMs)
      .sort((a, b) => a - b);

    expect(elapsed).toHaveLength(N);
    const p99 = elapsed[Math.ceil(0.99 * N) - 1];
    console.log(`NFR-1 P99 elapsedMs = ${p99}`);
    expect(p99).toBeLessThan(9000);
  }, 60000);
});
```

**Step 2 — run and confirm GREEN**

```
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected output (about 6 seconds for this test):
```
console.log
  NFR-1 P99 elapsedMs = 1xx
✓ 200 messages at 40 tps: P99 elapsedMs < 9000
Tests:       11 passed, 11 total
```

If P99 is not below 9,000 ms, investigate the timer code. Do not change the test threshold.

**Commit:** `test(rtp-sla): add NFR-1 P99 performance test at 40 tps`

---

## Self-review checklist

- [x] Exact file paths; no placeholders in paths
- [x] Complete code for every task
- [x] Failing test written before implementation in every task (Tasks 1, 3, 5 RED; Task 7 is a verification test)
- [x] Expected output for every run command
- [x] Commit messages in imperative mood
- [x] Scope limited to AC1, AC2, AC3, NFR-1, and C3
- [ ] Module paths `aml-client`, `account-ledger`, and `processingLog.write` verified against the codebase (**open — see Flags**)
- [ ] Callers of `handleInboundMessage` checked for the return-type change (**open**)

## Flags for the tech lead

1. **Double-effect risk (highest priority).** When the 9,500 ms timer fires, the negative ACK is sent, but `processInboundMessage` keeps running. If it later reaches `accountLedger.credit`, the account is credited after the scheme was told the payment was rejected. The DoR does not cover this. Options: add idempotency or a cancellation token to `processInboundMessage`, or make the ledger credit conditional on a not-yet-timed-out flag. This needs a decision before production.
2. **Unverified assumptions.** The module paths `./aml-client` and `./account-ledger`, the `processingLog.write` method name, and Jest ≥ 29.5 are assumed.
3. **Pre-existing bug.** The original handler references `amlClient` and `accountLedger` without requiring them. This would throw `ReferenceError` at runtime today.
4. **Contract change.** `handleInboundMessage` now resolves to the ACK object instead of the `sendAck` result.
5. **W1 evidence.** The NFR-1 test runs in-process with simulated latency. It is not production-scale evidence.

## State update

Not performed. This run has no file-write or git tools, so `pipeline-state.json` was not updated and the timing record was not appended. Once the plan is saved, set the story stage to `implementation-plan` and populate its `tasks` array with the seven tasks above, each with `tddState: "not-started"` and `file` pointing to this plan.