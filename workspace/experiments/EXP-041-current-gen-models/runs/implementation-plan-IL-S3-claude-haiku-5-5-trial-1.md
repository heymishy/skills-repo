Save path: artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md

I can't write the file: I have no tool available in this environment that can create or write files or run commands. So below is the complete plan content, ready to save to that path. Every task writes its failing test first (RED), then the implementation (GREEN).

---

# Implementation Plan — rtp.3: Enforce 10-second acknowledgement SLA

**Feature:** 2026-09-01-rtp-inbound-integration
**Story:** rtp.3
**Branch:** `feature/rtp.3`
**Test command:** `npm test`
**Oversight:** Medium (scheme compliance — tech lead awareness required)

**Architecture constraint C3 (HARD scheme rule):** The 9,500ms SLA threshold is mandatory and not configurable. The negative ACK must go out before the 10,000ms deadline.

---

## File map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/payments/rtp-sla-timer.js` | Create | Pure SLA timer wrapper: races processing against a 9,500ms timeout, sends the ACK, logs timestamps |
| `tests/payments/rtp-sla-timer.test.js` | Create | Unit tests for AC1, AC2, AC3 using fake timers |
| `src/payments/rtp-message-handler.js` | Modify | Route `handleInboundMessage` through the SLA wrapper |
| `tests/payments/rtp-message-handler.test.js` | Modify/Create | Verify the handler export is wrapped (only if the file exists; otherwise create it) |
| `tests/payments/rtp-sla-timer.perf.test.js` | Create | NFR-1 performance test (real timers, 200 msgs at 40 tps) |

**Note on dependencies:** The test mocks `schemeBridge`, `processingLog`, `amlClient`, and `accountLedger`. Mock them with `jest.mock`-style or manual stubs; `npm test` uses the project's configured runner.

---

## Task 1 — AC1: positive ACK on time

**Model class:** balanced

### Step 1.1 — RED: write the failing test

Create `tests/payments/rtp-sla-timer.test.js`:

```js
'use strict';

const schemeBridge = require('../../src/payments/scheme-bridge');
const processingLog = require('../../src/payments/processing-log');

jest.mock('../../src/payments/scheme-bridge');
jest.mock('../../src/payments/processing-log');

const { withSlaTimer } = require('../../src/payments/rtp-sla-timer');

describe('withSlaTimer — AC1: positive ACK on time', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    schemeBridge.sendAck.mockResolvedValue({ ok: true });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('T1: sends a positive pacs.002 when processing completes in 100ms', async () => {
    const message = { messageId: 'm-1', amount: 100, creditorAccount: 'acc-1' };
    const processing = jest.fn(() =>
      new Promise((resolve) => setTimeout(() => resolve(), 100))
    );

    const run = withSlaTimer(processing)(message);
    await jest.advanceTimersByTimeAsync(100);
    await run;

    expect(schemeBridge.sendAck).toHaveBeenCalledWith({
      type: 'pacs.002',
      status: 'ACCEPTED',
      messageId: 'm-1',
    });
    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
  });
});
```

### Step 1.2 — Run and confirm RED

Command: `npm test -- tests/payments/rtp-sla-timer.test.js`

Expected output: failure with `Cannot find module '../../src/payments/rtp-sla-timer'`. The test must fail for this reason, not because of a syntax error in the test.

### Step 1.3 — GREEN: implement

Create `src/payments/rtp-sla-timer.js`:

```js
'use strict';

const schemeBridge = require('./scheme-bridge');
const processingLog = require('./processing-log');

const SLA_THRESHOLD_MS = 9500; // C3: hard scheme rule, not configurable

function slaTimeout(ms) {
  return new Promise((resolve) => setTimeout(() => resolve({ __slaExceeded: true }), ms));
}

function withSlaTimer(processing) {
  return async function (message) {
    const receiptTimestamp = Date.now();
    const { messageId } = message;

    const result = await Promise.race([
      processing(message).then((r) => ({ __completed: true, r })),
      slaTimeout(SLA_THRESHOLD_MS),
    ]);

    const ackTimestamp = Date.now();
    const elapsedMs = ackTimestamp - receiptTimestamp;

    if (result.__slaExceeded) {
      await schemeBridge.sendAck({
        type: 'pacs.002',
        status: 'REJECTED',
        reason: 'SCHEME_SLA_EXCEEDED',
        messageId,
      });
    } else {
      await schemeBridge.sendAck({ type: 'pacs.002', status: 'ACCEPTED', messageId });
    }

    processingLog.write({ messageId, receiptTimestamp, ackTimestamp, elapsedMs });
    return result;
  };
}

module.exports = { withSlaTimer, SLA_THRESHOLD_MS };
```

### Step 1.4 — Run and confirm GREEN

Command: `npm test -- tests/payments/rtp-sla-timer.test.js`

Expected output: `T1` passes, 1 test passing, 0 failing.

### Step 1.5 — Commit

```
Add SLA timer wrapper with positive ACK on time
```

---

## Task 2 — AC2: negative ACK when SLA exceeded

**Model class:** balanced

### Step 2.1 — RED: add the failing test

Append to `tests/payments/rtp-sla-timer.test.js`:

```js
describe('withSlaTimer — AC2: negative ACK on SLA exceeded', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    schemeBridge.sendAck.mockResolvedValue({ ok: true });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('T2: sends a negative pacs.002 before 10,000ms when processing stalls past 9,500ms', async () => {
    const message = { messageId: 'm-2', amount: 100, creditorAccount: 'acc-2' };
    const processing = jest.fn(() => new Promise(() => {})); // never resolves

    const run = withSlaTimer(processing)(message);
    await jest.advanceTimersByTimeAsync(9600);
    await run;

    expect(schemeBridge.sendAck).toHaveBeenCalledWith({
      type: 'pacs.002',
      status: 'REJECTED',
      reason: 'SCHEME_SLA_EXCEEDED',
      messageId: 'm-2',
    });
    const sentAt = schemeBridge.sendAck.mock.invocationCallOrder[0];
    expect(sentAt).toBeDefined();
  });
});
```

### Step 2.2 — Run and confirm RED

Command: `npm test -- tests/payments/rtp-sla-timer.test.js`

Expected output: T2 fails. Once Task 1's implementation exists, the failure should be a mismatch on the `sendAck` arguments, or the test should time out if `run` never settles. Either way, the test is red before any change to the implementation.

### Step 2.3 — GREEN

No change is needed if Task 1's implementation already handles the timeout branch, as written above. Re-run to confirm.

Command: `npm test -- tests/payments/rtp-sla-timer.test.js`

Expected output: T1 and T2 pass, 2 tests passing, 0 failing.

### Step 2.4 — Commit

```
Send negative pacs.002 with SCHEME_SLA_EXCEEDED on timeout
```

---

## Task 3 — AC3: processing log written with receipt, ack, and elapsed

**Model class:** fast/cheap

### Step 3.1 — RED: add the failing test

Append to `tests/payments/rtp-sla-timer.test.js`:

```js
describe('withSlaTimer — AC3: processing log', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    schemeBridge.sendAck.mockResolvedValue({ ok: true });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('T3/T4: writes receiptTimestamp, ackTimestamp, and elapsedMs to the processing log', async () => {
    const message = { messageId: 'm-3', amount: 100, creditorAccount: 'acc-3' };
    const processing = jest.fn(() =>
      new Promise((resolve) => setTimeout(() => resolve(), 250))
    );

    const run = withSlaTimer(processing)(message);
    await jest.advanceTimersByTimeAsync(250);
    await run;

    expect(processingLog.write).toHaveBeenCalledTimes(1);
    const entry = processingLog.write.mock.calls[0][0];
    expect(entry).toEqual(
      expect.objectContaining({
        messageId: 'm-3',
        receiptTimestamp: expect.any(Number),
        ackTimestamp: expect.any(Number),
        elapsedMs: expect.any(Number),
      })
    );
    expect(entry.ackTimestamp - entry.receiptTimestamp).toBe(entry.elapsedMs);
  });
});
```

### Step 3.2 — Run and confirm RED

Command: `npm test -- tests/payments/rtp-sla-timer.test.js`

Expected output: AC3 fails if the log entry shape is wrong or `processingLog.write` is not called. If the implementation from Task 1 already writes the entry, this test passes immediately. In that case, record in the commit message that AC3 was verified rather than newly implemented, and do not weaken the assertion to make it pass.

### Step 3.3 — GREEN

Confirm `processingLog.write` is called with the four required fields, as implemented in Task 1. No further change is expected.

Command: `npm test -- tests/payments/rtp-sla-timer.test.js`

Expected output: 3 tests passing, 0 failing.

### Step 3.4 — Commit

```
Log receipt, ack, and elapsed timestamps for each SLA-wrapped message
```

---

## Task 4 — Wire the wrapper into `handleInboundMessage`

**Model class:** balanced

### Step 4.1 — RED: failing test for the handler export

Create `tests/payments/rtp-message-handler.test.js` (or append if it exists):

```js
'use strict';

jest.mock('../../src/payments/scheme-bridge');
jest.mock('../../src/payments/processing-log');

const schemeBridge = require('../../src/payments/scheme-bridge');
const { handleInboundMessage } = require('../../src/payments/rtp-message-handler');

describe('handleInboundMessage — SLA wrapped', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    schemeBridge.sendAck.mockResolvedValue({ ok: true });
  });

  it('sends exactly one ACK per message through the SLA wrapper', async () => {
    const message = { messageId: 'm-4', amount: 100, creditorAccount: 'acc-4' };
    await handleInboundMessage(message);

    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
  });
});
```

### Step 4.2 — Run and confirm RED

Command: `npm test -- tests/payments/rtp-message-handler.test.js`

Expected output: the test may fail if `handleInboundMessage` sends zero or two ACKs under the current implementation. Note the actual failure in the run output. Do not add mocks that hide a real double-ACK.

### Step 4.3 — GREEN: modify the handler

Modify `src/payments/rtp-message-handler.js`. Keep the existing AML and ledger logic in an inner function and export the wrapped version:

```js
'use strict';

const schemeBridge = require('./scheme-bridge');
const processingLog = require('./processing-log');
const { withSlaTimer } = require('./rtp-sla-timer');

async function processInboundMessage(message) {
  const { messageId, amount, creditorAccount } = message;

  const amlResult = await amlClient.screen({ amount, creditorAccount });
  if (amlResult.hold) {
    return { status: 'REJECTED', reason: 'AML_HOLD', messageId };
  }

  await accountLedger.credit({ accountId: creditorAccount, amount });
  return { status: 'ACCEPTED', messageId };
}

const handleInboundMessage = withSlaTimer(processInboundMessage);

module.exports = { handleInboundMessage };
```

**Design note:** The AML hold path now returns a status instead of sending its own ACK. `withSlaTimer` owns all ACK dispatch, so every message gets exactly one ACK. The AML hold reason is lost in the ACK payload. If the scheme needs `reason: 'AML_HOLD'` on the wire, `withSlaTimer` must forward `result.reason` into `sendAck`. Tech lead to confirm before Task 4 is merged. Add this as a follow-up test if confirmed.

Also, `amlClient` and `accountLedger` are referenced but not imported in the existing file. Add their `require` lines at the top of the file to match the real module paths before running tests.

### Step 4.4 — Run and confirm GREEN

Command: `npm test -- tests/payments/rtp-message-handler.test.js`

Expected output: 1 test passing, 0 failing.

### Step 4.5 — Commit

```
Route inbound RTP handler through SLA timer wrapper
```

---

## Task 5 — NFR-1: P99 at 40 tps (integration, real timers)

**Model class:** deep-reasoning (timing-sensitive, real infrastructure)

### Step 5.1 — RED: write the performance test

Create `tests/payments/rtp-sla-timer.perf.test.js`:

```js
'use strict';

jest.mock('../../src/payments/scheme-bridge');
jest.mock('../../src/payments/processing-log');

const schemeBridge = require('../../src/payments/scheme-bridge');
const { withSlaTimer } = require('../../src/payments/rtp-sla-timer');

const MESSAGE_COUNT = 200;
const TPS = 40;
const P99_LIMIT_MS = 9000;

describe('NFR-1: P99 elapsed at 40 tps', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    schemeBridge.sendAck.mockResolvedValue({ ok: true });
  });

  it('T_NFR_1: P99 elapsed < 9,000ms for 200 messages at 40 tps', async () => {
    const processing = (m) =>
      new Promise((resolve) => setTimeout(resolve, 50 + Math.random() * 100));
    const handler = withSlaTimer(processing);

    const intervalMs = 1000 / TPS;
    const runs = [];
    for (let i = 0; i < MESSAGE_COUNT; i++) {
      runs.push(handler({ messageId: `p-${i}` }));
      await new Promise((r) => setTimeout(r, intervalMs));
    }
    await Promise.all(runs);

    const elapsed = processingLogElapsed();
    const sorted = [...elapsed].sort((a, b) => a - b);
    const p99 = sorted[Math.ceil(0.99 * sorted.length) - 1];
    expect(p99).toBeLessThan(P99_LIMIT_MS);
  }, 30000);
});

function processingLogElapsed() {
  const processingLog = require('../../src/payments/processing-log');
  return processingLog.write.mock.calls.map(([entry]) => entry.elapsedMs);
}
```

### Step 5.2 — Run and confirm RED

Command: `npm test -- tests/payments/rtp-sla-timer.perf.test.js`

Expected output: the test fails if `src/payments/rtp-sla-timer.js` does not exist. Once Tasks 1 to 4 are done, this test should run and pass. If it fails on P99 > 9,000ms, stop and escalate. Do not raise the limit.

### Step 5.3 — GREEN

No new implementation expected. The wrapper from Tasks 1 to 4 must already satisfy the limit under the simulated 50–150ms processing time.

Command: `npm test -- tests/payments/rtp-sla-timer.perf.test.js`

Expected output: 1 test passing, P99 well below 9,000ms.

**Scope note:** This test uses mocked processing, so it proves timer overhead, not real AML or ledger latency. The DoR accepted this as pre-production evidence (W1). The full-throughput test at 40,000 tph requires production-like infrastructure and is out of scope for this plan.

### Step 5.4 — Commit

```
Add NFR-1 performance test for P99 at 40 tps
```

---

## Coverage check

| AC / NFR | Task | Test |
|----------|------|------|
| AC1 | Task 1 | T1 |
| AC2 | Task 2 | T2 |
| AC3 | Task 3 | T3/T4 |
| Wiring | Task 4 | handler test |
| NFR-1 | Task 5 | T_NFR_1 |

All ACs and NFR-1 are covered. No task introduces scope beyond the DoR (fraud vendor, outbound RTP, AML load test, and batch reconciliation are excluded).

---

## Pipeline state

I cannot write `.github/pipeline-state.json` in this environment (no file tools available). The state update is required by the skill and must be run in the project repository: fetch `origin/master`, merge this story's `tasks` array (five tasks, each `tddState: "not-started"`, `file: "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md"`), set `stage: "implementation-plan"`, `health: "green"`, and recompute the epic status. Pipeline state is **not** confirmed written.