Save path: artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md

> **Not saved:** I have no file tools in this run, so neither the plan nor `pipeline-state.json` has been written. The plan is complete below, and the state update to apply is at the end.

**Loaded:** rtp.3, Enforce 10-second acknowledgement SLA
ACs: 3 + NFR-1 | Tests: 5 | Arch constraints: C3, a mandatory 9,500ms threshold that is not configurable

**File map confirmation:** I took the recommended option, "looks good". The map matches the DoR touch points.

---

# Implementation Plan: rtp.3 Enforce 10-second acknowledgement SLA

**Story:** rtp.3 | **Feature:** 2026-09-01-rtp-inbound-integration
**Branch:** `feature/rtp.3` | **Oversight:** Medium (tech lead awareness required)
**Test command:** `npm test`

## Goal

Every inbound `pacs.008` gets exactly one `pacs.002`. It is positive or AML-rejected if processing finishes in time, and negative at 9,500ms otherwise. Each ACK's timing is logged.

## Design decision: one place sends the ACK

The codebase comment suggests `Promise.race([handleInboundMessage(message), slaTimeout(9500)])`. Applied directly, that is unsafe because `Promise.race` does not cancel the loser. A stalled handler could resume after the negative ACK, **credit the account, and send a second, positive ACK**.

This plan keeps the race but changes what is raced:

- Processing returns a decision (`{ status, reason? }`) and no longer sends the ACK.
- `withSlaTimer` sends the winning decision once, so late results are discarded.
- Processing checks `isExpired()` immediately before crediting.

## Items for the tech lead

| # | Issue | Handling in this plan |
|---|-------|----------|
| 1 | **A credit already in flight at 9,500ms may still succeed after the scheme is told REJECTED.** | Not solved. It needs a cancellable or reversible ledger operation, which is outside the DoR. **Decide before production.** |
| 2 | `amlClient` and `accountLedger` are used in the supplied handler but never imported. If the real file matches, every message throws `ReferenceError`. | Checked in Pre-flight. I have not guessed the import paths. |
| 3 | If processing throws, the current handler sends no ACK, which breaches C3. | The timer stays armed, sends the negative ACK at 9,500ms, then rethrows the original error to the caller. |
| 4 | NFR-1 requires ≥ 99.9% on time, but 200 messages at P99 cannot demonstrate that. The test also uses stubbed dependencies. | Implemented as the test plan specifies. Treat it as evidence of wrapper behaviour, not of real AML or ledger latency. |
| 5 | W1 treats 40,000 tph as a higher load than the test, but it averages about 11 tps, so 40 tps is already higher. | No code impact. Recheck the W1 rationale. |

## File map

| Action | File | Responsibility |
|--------|------|----------------|
| Create | `src/payments/rtp-sla-timer.js` | Race processing against the SLA, send one ACK, log timing |
| Modify | `src/payments/rtp-message-handler.js` | Return an ACK decision, and never start a credit after expiry |
| Create | `tests/payments/rtp-sla-timer.test.js` | T1–T4, handler integration, T_NFR_1 |

## Pre-flight (no commit)

```bash
git branch --show-current
npx jest --version
grep -nE "amlClient|accountLedger" src/payments/rtp-message-handler.js
grep -n "module.exports" src/payments/processing-log.js src/payments/scheme-bridge.js
npm test
```

**Expected:** branch `feature/rtp.3`, Jest 29.5 or later, and a passing baseline.

| Assumption | If it is wrong |
|------------|----------------|
| Jest ≥ 29.5 (needed for `advanceTimersByTimeAsync`) | Stop and adapt the tests to the project's runner |
| `processingLog.write(entry)` exists and is synchronous | Use the real method name in both code and tests; if it is async, handle its rejection |
| `amlClient` and `accountLedger` are undeclared, as supplied | If they are imported, keep the imports and replace the test globals with `jest.mock` for those paths |

If they really are undeclared, get the correct modules from the tech lead before merging.

---

## Task 1: Send the positive ACK when processing completes (AC1)

**Files:** create `tests/payments/rtp-sla-timer.test.js`, `src/payments/rtp-sla-timer.js`
**Recommended model class:** fast/cheap

### Step 1: Write the failing test (RED)

Create `tests/payments/rtp-sla-timer.test.js`:

```js
'use strict';

jest.mock('../../src/payments/scheme-bridge', () => ({ sendAck: jest.fn() }));
jest.mock('../../src/payments/processing-log', () => ({ write: jest.fn() }));

const schemeBridge = require('../../src/payments/scheme-bridge');
const processingLog = require('../../src/payments/processing-log');
const { withSlaTimer } = require('../../src/payments/rtp-sla-timer');

const message = { messageId: 'MSG-1', amount: 100, creditorAccount: 'ACC-1' };
const delay = (ms, value) =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms));

beforeEach(() => {
  jest.clearAllMocks();
  schemeBridge.sendAck.mockResolvedValue({ sent: true });
});

describe('withSlaTimer', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('T1: sends a positive pacs.002 when processing takes 100ms', async () => {
    const pending = withSlaTimer(message, () => delay(100, { status: 'ACCEPTED' }));

    await jest.advanceTimersByTimeAsync(100);
    await pending;

    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith({
      type: 'pacs.002',
      status: 'ACCEPTED',
      messageId: 'MSG-1',
    });
  });
});
```

### Step 2: Run the test and confirm it fails

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

**Expected:** FAIL with `Cannot find module '../../src/payments/rtp-sla-timer'`

### Step 3: Write the implementation (GREEN)

Create `src/payments/rtp-sla-timer.js`:

```js
'use strict';

const schemeBridge = require('./scheme-bridge');

async function withSlaTimer(message, processMessage) {
  const { messageId } = message;
  const decision = await processMessage(message);
  return schemeBridge.sendAck({ type: 'pacs.002', ...decision, messageId });
}

module.exports = { withSlaTimer };
```

### Step 4: Run the test and confirm it passes

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

**Expected:** PASS, `Tests: 1 passed, 1 total`

### Step 5: Commit

```bash
git add src/payments/rtp-sla-timer.js tests/payments/rtp-sla-timer.test.js
git commit -m "Add RTP acknowledgement dispatcher (rtp.3 AC1)"
```

---

## Task 2: Send the negative ACK at 9,500ms (AC2, C3)

**Files:** modify `tests/payments/rtp-sla-timer.test.js`, `src/payments/rtp-sla-timer.js`
**Recommended model class:** balanced

### Step 1: Write the failing tests (RED)

Add inside `describe('withSlaTimer', ...)`, after T1:

```js
  test('T2: sends a negative pacs.002 at the threshold when processing stalls', async () => {
    const start = Date.now();
    let sentAfterMs;
    schemeBridge.sendAck.mockImplementation(async () => {
      sentAfterMs = Date.now() - start;
      return { sent: true };
    });

    const pending = withSlaTimer(message, () => new Promise(() => {}));

    await jest.advanceTimersByTimeAsync(9499);
    expect(schemeBridge.sendAck).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(101); // 9,600ms total
    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    await pending;

    expect(schemeBridge.sendAck).toHaveBeenCalledWith({
      type: 'pacs.002',
      status: 'REJECTED',
      reason: 'SCHEME_SLA_EXCEEDED',
      messageId: 'MSG-1',
    });
    expect(sentAfterMs).toBeLessThan(10000);
    expect(processingLog.write).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'SCHEME_SLA_EXCEEDED', messageId: 'MSG-1' })
    );
  });

  test('T2b: still sends the negative ACK when processing throws, then rethrows', async () => {
    const outcome = expect(
      withSlaTimer(message, async () => {
        throw new Error('ledger down');
      })
    ).rejects.toThrow('ledger down');

    await jest.advanceTimersByTimeAsync(9500);
    await outcome;

    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'REJECTED', reason: 'SCHEME_SLA_EXCEEDED' })
    );
  });
```

### Step 2: Run the tests and confirm they fail

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

**Expected:** FAIL, `Tests: 2 failed, 1 passed, 3 total`. Both new tests report `Expected number of calls: 1`, `Received number of calls: 0`.

### Step 3: Write the implementation (GREEN)

Replace `src/payments/rtp-sla-timer.js` with:

```js
'use strict';

const schemeBridge = require('./scheme-bridge');
const processingLog = require('./processing-log');

// Payments NZ scheme rule (C3): fixed so the ACK precedes the 10,000ms deadline.
const SLA_THRESHOLD_MS = 9500;
const SLA_EXCEEDED = 'SCHEME_SLA_EXCEEDED';

// processMessage(message, isExpired) resolves to { status, reason? }.
// It must not send an ACK: this function sends exactly one per message.
async function withSlaTimer(message, processMessage) {
  const { messageId } = message;
  let expired = false;
  let timer;
  let processingError;

  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => {
      expired = true;
      resolve({ status: 'REJECTED', reason: SLA_EXCEEDED });
    }, SLA_THRESHOLD_MS);
  });

  // On failure, wait for the timeout so the scheme still receives an ACK.
  const processing = processMessage(message, () => expired).catch((error) => {
    processingError = error;
    return timeout;
  });

  const decision = await Promise.race([processing, timeout]);
  clearTimeout(timer);

  // Send before logging so logging cannot delay the ACK.
  const sent = schemeBridge.sendAck({ type: 'pacs.002', ...decision, messageId });

  if (decision.reason === SLA_EXCEEDED) {
    processingLog.write({ event: SLA_EXCEEDED, messageId });
  }

  const result = await sent;
  if (processingError) throw processingError;
  return result;
}

module.exports = { withSlaTimer };
```

### Step 4: Run the tests and confirm they pass

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

**Expected:** PASS, `Tests: 3 passed, 3 total`

### Step 5: Commit

```bash
git add src/payments/rtp-sla-timer.js tests/payments/rtp-sla-timer.test.js
git commit -m "Send negative ACK at 9500ms SLA threshold (rtp.3 AC2)"
```

---

## Task 3: Log timing for every ACK (AC3)

**Files:** modify `tests/payments/rtp-sla-timer.test.js`, `src/payments/rtp-sla-timer.js`
**Recommended model class:** fast/cheap

### Step 1: Write the failing tests (RED)

Add inside `describe('withSlaTimer', ...)`, after T2b:

```js
  test('T3: logs the receipt timestamp', async () => {
    const receiptTimestamp = new Date().toISOString();
    const pending = withSlaTimer(message, () => delay(100, { status: 'ACCEPTED' }));

    await jest.advanceTimersByTimeAsync(100);
    await pending;

    expect(processingLog.write).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'RTP_ACK_SENT', messageId: 'MSG-1', receiptTimestamp })
    );
  });

  test('T4: logs the ack timestamp and elapsed time', async () => {
    const start = Date.now();
    const pending = withSlaTimer(message, () => delay(100, { status: 'ACCEPTED' }));

    await jest.advanceTimersByTimeAsync(100);
    await pending;

    expect(processingLog.write).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'RTP_ACK_SENT',
        status: 'ACCEPTED',
        ackTimestamp: new Date(start + 100).toISOString(),
        elapsedMs: 100,
      })
    );
  });

  test('T4b: logs timing for a negative SLA ACK', async () => {
    const start = Date.now();
    const pending = withSlaTimer(message, () => new Promise(() => {}));

    await jest.advanceTimersByTimeAsync(9500);
    await pending;

    expect(processingLog.write).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'RTP_ACK_SENT',
        status: 'REJECTED',
        receiptTimestamp: new Date(start).toISOString(),
        ackTimestamp: new Date(start + 9500).toISOString(),
        elapsedMs: 9500,
      })
    );
  });
```

### Step 2: Run the tests and confirm they fail

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

**Expected:** FAIL, `Tests: 3 failed, 3 passed, 6 total`. No `RTP_ACK_SENT` entry is written.

### Step 3: Write the implementation (GREEN)

In `src/payments/rtp-sla-timer.js`, replace:

```js
  const { messageId } = message;
  let expired = false;
```

with:

```js
  const receivedAt = Date.now();
  const { messageId } = message;
  let expired = false;
```

Then replace:

```js
  const sent = schemeBridge.sendAck({ type: 'pacs.002', ...decision, messageId });
```

with:

```js
  const ackAt = Date.now();
  const sent = schemeBridge.sendAck({ type: 'pacs.002', ...decision, messageId });

  processingLog.write({
    event: 'RTP_ACK_SENT',
    messageId,
    status: decision.status,
    receiptTimestamp: new Date(receivedAt).toISOString(),
    ackTimestamp: new Date(ackAt).toISOString(),
    elapsedMs: ackAt - receivedAt,
  });
```

### Step 4: Run the tests and confirm they pass

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

**Expected:** PASS, `Tests: 6 passed, 6 total`

### Step 5: Commit

```bash
git add src/payments/rtp-sla-timer.js tests/payments/rtp-sla-timer.test.js
git commit -m "Log receipt, ack and elapsed time for every ACK (rtp.3 AC3)"
```

---

## Task 4: Put the handler under the SLA timer (AC1–AC3)

**Files:** modify `tests/payments/rtp-sla-timer.test.js`, `src/payments/rtp-message-handler.js`
**Recommended model class:** deep-reasoning (this controls whether money moves)

### Step 1: Write the failing tests (RED)

Add this import below the `withSlaTimer` import:

```js
const { handleInboundMessage } = require('../../src/payments/rtp-message-handler');
```

Append to the end of the file:

```js
describe('handleInboundMessage under SLA', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    global.amlClient = { screen: jest.fn().mockResolvedValue({ hold: false }) };
    global.accountLedger = { credit: jest.fn().mockResolvedValue(undefined) };
  });

  afterEach(() => {
    jest.useRealTimers();
    delete global.amlClient;
    delete global.accountLedger;
  });

  test('credits the account, sends one positive ACK and logs it', async () => {
    await handleInboundMessage(message);

    expect(global.accountLedger.credit).toHaveBeenCalledWith({
      accountId: 'ACC-1',
      amount: 100,
    });
    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith({
      type: 'pacs.002',
      status: 'ACCEPTED',
      messageId: 'MSG-1',
    });
    expect(processingLog.write).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'RTP_ACK_SENT', status: 'ACCEPTED' })
    );
  });

  test('keeps the AML_HOLD rejection and logs it', async () => {
    global.amlClient.screen.mockResolvedValue({ hold: true });

    await handleInboundMessage(message);

    expect(global.accountLedger.credit).not.toHaveBeenCalled();
    expect(schemeBridge.sendAck).toHaveBeenCalledWith({
      type: 'pacs.002',
      status: 'REJECTED',
      reason: 'AML_HOLD',
      messageId: 'MSG-1',
    });
    expect(processingLog.write).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'RTP_ACK_SENT', status: 'REJECTED' })
    );
  });

  test('does not credit or send a second ACK when AML returns after the SLA', async () => {
    global.amlClient.screen.mockImplementation(() => delay(12000, { hold: false }));

    const pending = handleInboundMessage(message);
    await jest.advanceTimersByTimeAsync(12000);
    await pending;

    expect(global.accountLedger.credit).not.toHaveBeenCalled();
    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'REJECTED', reason: 'SCHEME_SLA_EXCEEDED' })
    );
  });
});
```

### Step 2: Run the tests and confirm they fail

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

**Expected:** FAIL, `Tests: 3 failed, 6 passed, 9 total`. The first two write no log entry, and the third credits the account after the SLA.

### Step 3: Write the implementation (GREEN)

Replace `src/payments/rtp-message-handler.js` with the following, keeping any `amlClient` or `accountLedger` imports found in Pre-flight:

```js
'use strict';

const { withSlaTimer } = require('./rtp-sla-timer');

// Returns the ACK decision; withSlaTimer sends it.
async function processInboundMessage({ amount, creditorAccount }, isExpired) {
  const amlResult = await amlClient.screen({ amount, creditorAccount });
  if (amlResult.hold) {
    return { status: 'REJECTED', reason: 'AML_HOLD' };
  }

  const fraudResult = { pass: true }; // stub

  // The scheme has already been sent a rejection, so do not move money.
  if (isExpired()) {
    return { status: 'REJECTED', reason: 'SCHEME_SLA_EXCEEDED' };
  }

  await accountLedger.credit({ accountId: creditorAccount, amount });

  return { status: 'ACCEPTED' };
}

async function handleInboundMessage(message) {
  return withSlaTimer(message, processInboundMessage);
}

module.exports = { handleInboundMessage };
```

### Step 4: Run the full suite and confirm it passes

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
npm test
```

**Expected:** first command PASS, `Tests: 9 passed, 9 total`. Full suite: 0 failures.

### Step 5: Commit

```bash
git add src/payments/rtp-message-handler.js tests/payments/rtp-sla-timer.test.js
git commit -m "Enforce ACK SLA on inbound RTP messages (rtp.3)"
```

---

## Task 5: Verify P99 at 40 tps (NFR-1)

**Files:** modify `tests/payments/rtp-sla-timer.test.js`
**Recommended model class:** balanced

This task only adds a test. The behaviour was built test-first in Tasks 1–4, so there is no RED step or production change.

### Step 1: Write the performance test

Append to the end of the file:

```js
describe('NFR-1 performance', () => {
  beforeEach(() => {
    jest.useRealTimers();
    global.amlClient = { screen: jest.fn(() => delay(50, { hold: false })) };
    global.accountLedger = { credit: jest.fn(() => delay(20)) };
  });

  afterEach(() => {
    delete global.amlClient;
    delete global.accountLedger;
  });

  test('T_NFR_1: P99 is below 9,000ms for 200 messages at 40 tps', async () => {
    const total = 200;
    const intervalMs = 1000 / 40;

    await Promise.all(
      Array.from({ length: total }, async (_, i) => {
        await delay(i * intervalMs);
        return handleInboundMessage({ ...message, messageId: `PERF-${i}` });
      })
    );

    const elapsed = processingLog.write.mock.calls
      .map(([entry]) => entry)
      .filter((entry) => entry.event === 'RTP_ACK_SENT')
      .map((entry) => entry.elapsedMs)
      .sort((a, b) => a - b);
    const p99 = elapsed[Math.ceil(total * 0.99) - 1];

    expect(elapsed).toHaveLength(total);
    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(total);
    expect(p99).toBeLessThan(9000);
  }, 30000);
});
```

### Step 2: Run the test and the full suite

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
npm test
```

**Expected:** first command PASS, `Tests: 10 passed, 10 total`; T_NFR_1 takes just over 5 seconds because messages are paced at 40 tps. Full suite: 0 failures. If T_NFR_1 fails, stop and investigate; do not relax the limit.

### Step 3: Commit

```bash
git add tests/payments/rtp-sla-timer.test.js
git commit -m "Verify RTP ACK P99 at 40 tps (rtp.3 NFR-1)"
```

---

## Coverage

| Requirement | Tasks | Tests |
|-------------|-------|-------|
| AC1 | 1, 4 | T1, handler positive ACK |
| AC2 / C3 | 2, 4 | T2, T2b, late AML result |
| AC3 | 3, 4 | T3, T4, T4b, handler logging |
| NFR-1 | 5 | T_NFR_1 (stubbed dependencies) |

**Out of scope:** fraud vendor API, outbound RTP, AML load testing, batch reconciliation.

## Self-review

- [x] Exact file paths and complete code
- [x] Tests precede implementation in every task that changes production code
- [x] Expected output for every test run
- [x] Imperative commit messages
- [x] Only DoR-listed files touched

The code has not been run; expected outputs are derived from the supplied source.

---

## Handoff

**Tasks:** 5 | **ACs covered:** 3/3, plus NFR-1

**Pipeline state: not updated.** After saving the plan, merge this into the rtp.3 story entry using the skill's fetch-from-master procedure, setting `updatedAt` to the write time:

```json
{
  "stage": "implementation-plan",
  "health": "green",
  "tasks": [
    { "id": "task-1", "name": "Send positive ACK on completion", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
    { "id": "task-2", "name": "Send negative ACK at 9,500ms", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
    { "id": "task-3", "name": "Log timing for every ACK", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
    { "id": "task-4", "name": "Put handler under SLA timer", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
    { "id": "task-5", "name": "Verify P99 at 40 tps", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" }
  ]
}
```

Also set the parent epic to `in-progress`, and leave the feature-level `updatedAt` unchanged. The timing record was not appended, and `.github/context.yml` could not be read, so canonical names and default verbosity apply.

**Next step:** I selected option 1, `/subagent-execution` (recommended), once the plan and state are saved and Pre-flight passes. The in-flight credit issue (item 1) needs a tech lead decision before production.