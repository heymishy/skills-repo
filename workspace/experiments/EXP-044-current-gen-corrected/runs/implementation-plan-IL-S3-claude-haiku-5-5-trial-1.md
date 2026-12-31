Save path: artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md

I have no file-write tool in this session, so the plan is below in full. Save it to the path above unchanged.

# Implementation Plan: rtp.3 — Enforce 10-second acknowledgement SLA

**Feature:** 2026-09-01-rtp-inbound-integration
**Story:** rtp.3
**Branch:** `feature/rtp.3`
**Test command:** `npm test`
**Oversight:** Medium (C3 scheme rule)

## Decisions taken in this plan

- **D1 — Single ACK guarantee.** The SLA wrapper owns a `settled` flag. Whichever of the handler's ACK or the 9,500ms timeout fires first sends the one pacs.002. Any later ACK is suppressed, so the scheme never receives two responses.
- **D2 — ACK injection.** `handleInboundMessage` accepts an optional `{ ack }` dependency. This lets the wrapper intercept its ACK without changing the handler's logic.
- **D3 — Handler errors.** If the handler throws before ACKing, the timer is left running. The 9,500ms timeout then sends `SCHEME_SLA_EXCEEDED`. This is the safe default for the scheme. It is flagged for tech-lead review in Open Issues.
- **D4 — NFR-1 test file.** The performance test goes in its own file, `rtp-sla-timer.perf.test.js`, because it uses real timers and runs for about 5 seconds. This adds a touch point to the DoR list.
- **D5 — Handler test file.** Task 7 adds `tests/payments/rtp-message-handler.test.js`, another touch point beyond the DoR list.

## File map

| Action | Path | Responsibility |
|---|---|---|
| Create | `src/payments/rtp-sla-timer.js` | `withSlaTimer` wrapper: 9,500ms timer, ACK guard, logging |
| Modify | `src/payments/rtp-message-handler.js` | ACK injection, missing requires, `handleWithSla` export |
| Create | `tests/payments/rtp-sla-timer.test.js` | Unit tests for AC1, AC2, AC3 (fake timers) |
| Create | `tests/payments/rtp-message-handler.test.js` | Handler ACK-injection test (Task 7) |
| Create | `tests/payments/rtp-sla-timer.perf.test.js` | NFR-1 P99 test at 40 tps (real timers) |

---

## Task 1 — AC1: positive ACK on time (RED)

**Files:** `tests/payments/rtp-sla-timer.test.js`

Create the test file:

```js
'use strict';

const { withSlaTimer } = require('../../src/payments/rtp-sla-timer');

describe('withSlaTimer — AC1: positive ACK on time', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('sends positive pacs.002 when processing completes in 100ms', async () => {
    const sendAck = jest.fn().mockResolvedValue({});
    const handle = jest.fn(async (message, { ack }) => {
      await new Promise((r) => setTimeout(r, 100));
      return ack({ type: 'pacs.002', status: 'ACCEPTED', messageId: message.messageId });
    });

    const p = withSlaTimer({ messageId: 'm1' }, { handle, sendAck });
    await jest.advanceTimersByTimeAsync(100);
    await p;

    expect(sendAck).toHaveBeenCalledTimes(1);
    expect(sendAck).toHaveBeenCalledWith({ type: 'pacs.002', status: 'ACCEPTED', messageId: 'm1' });
  });
});
```

**Run:** `npm test -- tests/payments/rtp-sla-timer.test.js`

**Expected output (RED):**
```
Cannot find module '../../src/payments/rtp-sla-timer'
Test Suites: 1 failed, 1 total
```

**Commit:** `Add failing test for positive ACK within SLA window`

---

## Task 2 — AC1: positive ACK path (GREEN)

**Files:** `src/payments/rtp-sla-timer.js` (create)

```js
'use strict';

const SLA_THRESHOLD_MS = 9500; // C3: hard scheme rule — not configurable

function withSlaTimer(message, { handle, sendAck }) {
  return new Promise((resolve, reject) => {
    let settled = false;

    const guardedAck = (payload) => {
      if (settled) return Promise.resolve(undefined);
      settled = true;
      return Promise.resolve(sendAck(payload)).then(resolve, reject);
    };

    Promise.resolve()
      .then(() => handle(message, { ack: guardedAck }))
      .catch(() => {});
  });
}

module.exports = { withSlaTimer, SLA_THRESHOLD_MS };
```

**Run:** `npm test -- tests/payments/rtp-sla-timer.test.js`

**Expected output:**
```
✓ sends positive pacs.002 when processing completes in 100ms
Tests: 1 passed, 1 total
```

**Commit:** `Implement positive ACK path for SLA wrapper`

---

## Task 3 — AC2: negative ACK on SLA exceeded (RED)

**Files:** `tests/payments/rtp-sla-timer.test.js` (append)

```js
describe('withSlaTimer — AC2: negative ACK on SLA exceeded', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('sends negative pacs.002 with SCHEME_SLA_EXCEEDED before 10000ms when processing stalls', async () => {
    const start = Date.now();
    const sentAt = [];
    const sendAck = jest.fn(async () => {
      sentAt.push(Date.now() - start);
    });
    const handle = jest.fn(() => new Promise(() => {})); // never completes

    const p = withSlaTimer({ messageId: 'm2' }, { handle, sendAck });
    await jest.advanceTimersByTimeAsync(9600);
    await p;

    expect(sendAck).toHaveBeenCalledTimes(1);
    expect(sendAck).toHaveBeenCalledWith({
      type: 'pacs.002',
      status: 'REJECTED',
      reason: 'SCHEME_SLA_EXCEEDED',
      messageId: 'm2',
    });
    expect(sentAt[0]).toBeLessThan(10000);
  });
});
```

**Run:** `npm test -- tests/payments/rtp-sla-timer.test.js`

**Expected output (RED):**
```
✕ sends negative pacs.002 with SCHEME_SLA_EXCEEDED before 10000ms when processing stalls
  Expected number of calls: 1
  Received number of calls: 0
Tests: 1 failed, 1 passed, 2 total
```

**Commit:** `Add failing test for negative ACK on SLA timeout`

---

## Task 4 — AC2: timeout path (GREEN)

**Files:** `src/payments/rtp-sla-timer.js` (replace)

```js
'use strict';

const SLA_THRESHOLD_MS = 9500; // C3: hard scheme rule — not configurable

function withSlaTimer(message, { handle, sendAck }) {
  return new Promise((resolve, reject) => {
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      const payload = {
        type: 'pacs.002',
        status: 'REJECTED',
        reason: 'SCHEME_SLA_EXCEEDED',
        messageId: message.messageId,
      };
      Promise.resolve(sendAck(payload)).then(resolve, reject);
    }, SLA_THRESHOLD_MS);

    const guardedAck = (payload) => {
      if (settled) return Promise.resolve(undefined);
      settled = true;
      clearTimeout(timer);
      return Promise.resolve(sendAck(payload)).then(resolve, reject);
    };

    Promise.resolve()
      .then(() => handle(message, { ack: guardedAck }))
      .catch(() => {}); // D3: timer remains and fires the negative ACK
  });
}

module.exports = { withSlaTimer, SLA_THRESHOLD_MS };
```

**Run:** `npm test -- tests/payments/rtp-sla-timer.test.js`

**Expected output:**
```
✓ sends positive pacs.002 when processing completes in 100ms
✓ sends negative pacs.002 with SCHEME_SLA_EXCEEDED before 10000ms when processing stalls
Tests: 2 passed, 2 total
```

**Commit:** `Implement SLA timeout path with negative ACK`

---

## Task 5 — AC3: processing log entries (RED)

**Files:** `tests/payments/rtp-sla-timer.test.js` (append)

```js
describe('withSlaTimer — AC3: processing log', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('writes receipt, ack timestamps and elapsedMs on positive ACK', async () => {
    const log = jest.fn();
    const sendAck = jest.fn().mockResolvedValue({});
    const handle = jest.fn(async (message, { ack }) => {
      await new Promise((r) => setTimeout(r, 100));
      return ack({ type: 'pacs.002', status: 'ACCEPTED', messageId: message.messageId });
    });

    const p = withSlaTimer({ messageId: 'm3' }, { handle, sendAck, log });
    await jest.advanceTimersByTimeAsync(100);
    await p;

    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'ACK_SENT',
        messageId: 'm3',
        receiptTimestamp: expect.any(Number),
        ackTimestamp: expect.any(Number),
        elapsedMs: expect.any(Number),
      })
    );
  });

  it('writes SCHEME_SLA_EXCEEDED with timestamps on timeout', async () => {
    const log = jest.fn();
    const sendAck = jest.fn().mockResolvedValue({});
    const handle = jest.fn(() => new Promise(() => {}));

    const p = withSlaTimer({ messageId: 'm4' }, { handle, sendAck, log });
    await jest.advanceTimersByTimeAsync(9600);
    await p;

    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'SCHEME_SLA_EXCEEDED',
        messageId: 'm4',
        receiptTimestamp: expect.any(Number),
        ackTimestamp: expect.any(Number),
        elapsedMs: expect.any(Number),
      })
    );
  });
});
```

**Run:** `npm test -- tests/payments/rtp-sla-timer.test.js`

**Expected output (RED):**
```
✕ writes receipt, ack timestamps and elapsedMs on positive ACK
✕ writes SCHEME_SLA_EXCEEDED with timestamps on timeout
Tests: 2 failed, 2 passed, 4 total
```

**Commit:** `Add failing tests for processing log entries`

---

## Task 6 — AC3: processing log (GREEN)

**Files:** `src/payments/rtp-sla-timer.js` (replace)

```js
'use strict';

const SLA_THRESHOLD_MS = 9500; // C3: hard scheme rule — not configurable

function withSlaTimer(message, { handle, sendAck, log, now = Date.now }) {
  return new Promise((resolve, reject) => {
    const receiptTimestamp = now();
    let settled = false;

    const record = (event, status, reason) => {
      const ackTimestamp = now();
      log({
        event,
        messageId: message.messageId,
        status,
        ...(reason ? { reason } : {}),
        receiptTimestamp,
        ackTimestamp,
        elapsedMs: ackTimestamp - receiptTimestamp,
      });
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      const payload = {
        type: 'pacs.002',
        status: 'REJECTED',
        reason: 'SCHEME_SLA_EXCEEDED',
        messageId: message.messageId,
      };
      record('SCHEME_SLA_EXCEEDED', payload.status, payload.reason);
      Promise.resolve(sendAck(payload)).then(resolve, reject);
    }, SLA_THRESHOLD_MS);

    const guardedAck = (payload) => {
      if (settled) return Promise.resolve(undefined);
      settled = true;
      clearTimeout(timer);
      record('ACK_SENT', payload.status, payload.reason);
      return Promise.resolve(sendAck(payload)).then(resolve, reject);
    };

    Promise.resolve()
      .then(() => handle(message, { ack: guardedAck }))
      .catch((err) =>
        log({ event: 'HANDLER_ERROR', messageId: message.messageId, error: err.message, receiptTimestamp })
      );
  });
}

module.exports = { withSlaTimer, SLA_THRESHOLD_MS };
```

**Run:** `npm test -- tests/payments/rtp-sla-timer.test.js`

**Expected output:**
```
Tests: 4 passed, 4 total
```

**Commit:** `Write receipt, ack and elapsed timestamps to processing log`

---

## Task 7 — Wire handler through SLA wrapper (RED then GREEN)

### 7a — RED

**Files:** `tests/payments/rtp-message-handler.test.js` (create)

```js
'use strict';

jest.mock('../../src/payments/scheme-bridge', () => ({ sendAck: jest.fn() }));
jest.mock('../../src/payments/processing-log', () => ({ write: jest.fn() }));
jest.mock('../../src/payments/aml-client', () => ({
  screen: jest.fn().mockResolvedValue({ hold: false }),
}));
jest.mock('../../src/payments/account-ledger', () => ({
  credit: jest.fn().mockResolvedValue({}),
}));

const schemeBridge = require('../../src/payments/scheme-bridge');
const { handleInboundMessage } = require('../../src/payments/rtp-message-handler');

describe('handleInboundMessage — ACK injection (D2)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('uses injected ack instead of schemeBridge.sendAck', async () => {
    const ack = jest.fn().mockResolvedValue({});
    await handleInboundMessage(
      { messageId: 'm5', amount: 100, creditorAccount: 'acc1' },
      { ack }
    );
    expect(ack).toHaveBeenCalledWith({ type: 'pacs.002', status: 'ACCEPTED', messageId: 'm5' });
    expect(schemeBridge.sendAck).not.toHaveBeenCalled();
  });
});
```

**Run:** `npm test -- tests/payments/rtp-message-handler.test.js`

**Expected output (RED):**
```
ReferenceError: amlClient is not defined
Tests: 1 failed, 1 total
```

**Commit:** `Add failing test for handler ACK injection`

### 7b — GREEN

**Files:** `src/payments/rtp-message-handler.js` (replace)

The file previously referenced `amlClient` and `accountLedger` without requiring them. The requires below assume those modules exist at the paths shown. This is an open issue (see below).

```js
'use strict';

const schemeBridge = require('./scheme-bridge');
const processingLog = require('./processing-log');
const amlClient = require('./aml-client');
const accountLedger = require('./account-ledger');
const { withSlaTimer } = require('./rtp-sla-timer');

async function handleInboundMessage(message, { ack = schemeBridge.sendAck } = {}) {
  const { messageId, amount, creditorAccount } = message;

  const amlResult = await amlClient.screen({ amount, creditorAccount });
  if (amlResult.hold) {
    return ack({ type: 'pacs.002', status: 'REJECTED', reason: 'AML_HOLD', messageId });
  }

  const fraudResult = { pass: true }; // stub

  await accountLedger.credit({ accountId: creditorAccount, amount });

  return ack({ type: 'pacs.002', status: 'ACCEPTED', messageId });
}

// Production entry point. Callers must use this, not handleInboundMessage.
function handleWithSla(message) {
  return withSlaTimer(message, {
    handle: handleInboundMessage,
    sendAck: schemeBridge.sendAck,
    log: (entry) => processingLog.write(entry),
  });
}

module.exports = { handleInboundMessage, handleWithSla };
```

**Run:** `npm test -- tests/payments/rtp-message-handler.test.js`

**Expected output:**
```
✓ uses injected ack instead of schemeBridge.sendAck
Tests: 1 passed, 1 total
```

**Commit:** `Inject ACK dependency into handler and expose SLA-wrapped entry point`

---

## Task 8 — NFR-1: P99 < 9,000ms at 40 tps (verification)

**Files:** `tests/payments/rtp-sla-timer.perf.test.js` (create)

This test verifies behaviour already implemented in Tasks 2–6. It is not a red-first driver. If it fails, treat that as a real NFR failure and do not weaken the assertion.

```js
'use strict';

const { withSlaTimer } = require('../../src/payments/rtp-sla-timer');

const N = 200;
const TPS = 40;
const INTERVAL_MS = 1000 / TPS;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

jest.setTimeout(30000);

it('P99 elapsed < 9000ms at 40 tps over 200 messages (NFR-1)', async () => {
  const elapsed = [];
  const timeouts = [];
  const sendAck = jest.fn(async () => {});
  const log = (e) => {
    if (e.event === 'ACK_SENT') elapsed.push(e.elapsedMs);
    if (e.event === 'SCHEME_SLA_EXCEEDED') timeouts.push(e);
  };
  const handle = async (m, { ack }) => {
    await sleep(5);
    return ack({ type: 'pacs.002', status: 'ACCEPTED', messageId: m.messageId });
  };

  const runs = [];
  for (let i = 0; i < N; i++) {
    runs.push(withSlaTimer({ messageId: `m${i}` }, { handle, sendAck, log }));
    await sleep(INTERVAL_MS);
  }
  await Promise.all(runs);

  expect(timeouts).toHaveLength(0);
  expect(elapsed).toHaveLength(N);
  elapsed.sort((a, b) => a - b);
  const p99 = elapsed[Math.ceil(0.99 * N) - 1];
  expect(p99).toBeLessThan(9000);
});
```

**Run:** `npm test -- tests/payments/rtp-sla-timer.perf.test.js`

**Expected output:**
```
✓ P99 elapsed < 9000ms at 40 tps over 200 messages (NFR-1)
Tests: 1 passed, 1 total
```

**Commit:** `Add NFR-1 P99 performance test at 40 tps`

---

## Task 9 — Full suite

**Run:** `npm test`

**Expected output:**
```
Test Suites: 4 passed, 4 total
Tests:       7 passed, 7 total
```

Count: 4 unit tests in `rtp-sla-timer.test.js` + 1 handler test + 1 NFR test = 6 unit/integration tests. The count above (7) is an estimate. Confirm the actual count from the run output and update the plan if it differs.

**Commit:** none (verification only)

---

## Self-review checklist

- [x] Exact file paths for every task
- [x] Complete code shown for every implementation step
- [x] A failing test appears before its implementation in every AC task (Tasks 1→2, 3→4, 5→6, 7a→7b)
- [x] Expected output shown for every run command
- [x] Commit messages in imperative mood
- [x] No scope beyond the ACs, NFR-1, and the D2 injection needed to make the ACK interceptable
- [ ] Task 8 is verification-only and is not red-first. Stated explicitly above.

---

## Open issues for tech lead review

1. **Missing requires in the existing handler.** `amlClient` and `accountLedger` are used but never required. The requires assume `src/payments/aml-client.js` and `src/payments/account-ledger.js` export the methods used. Confirm the module paths before implementing.
2. **`processingLog.write` is assumed.** The codebase context does not show the processing-log API. Confirm the method name and signature.
3. **Test framework is assumed to be Jest** (`jest.advanceTimersByTimeAsync` requires Jest 29.5 or later). Confirm the framework and version.
4. **Callers must switch to `handleWithSla`.** Existing callers of `handleInboundMessage` will bypass the SLA timer. Find and update them, or the C3 requirement is not met in production.
5. **Handler error behaviour (D3).** If the handler throws before ACKing, the negative ACK is sent at 9,500ms. This is the intended safe default, but confirm it with the tech lead.
6. **W1 carried forward.** NFR-1 at 40 tps (Task 8) is a pre-production proxy. Full 40,000 tph evidence requires production-like infrastructure, as accepted in the DoR.

---

**Pipeline state:** I could not update `.github/pipeline-state.json` or write timing records, because this session has no file or git tools. Run the state update from the implementation-plan skill before this story's tasks are tracked. The plan must also be saved to the path above before the story is handed on.