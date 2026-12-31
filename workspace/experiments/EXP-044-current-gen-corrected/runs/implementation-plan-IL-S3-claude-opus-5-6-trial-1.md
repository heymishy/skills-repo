Save path: artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md

> **Not written to disk:** I have no file tools in this run. The plan is complete below, but the plan file, `pipeline-state.json` and the timing record still need to be written.
>
> **Loaded:** rtp.3, Enforce 10-second acknowledgement SLA. ACs: 3, plus NFR-1. Planned tests: 5. Constraint: C3 (9,500ms threshold, not configurable).
>
> **Defaults taken:** file map accepted as "looks good"; next step is option 1, `/subagent-execution`. `.github/context.yml` and `templates/implementation-plan.md` were not supplied, so I used canonical names and the structure in the skill.

# Implementation Plan: rtp.3 Enforce 10-second acknowledgement SLA

**Story:** rtp.3
**Feature:** 2026-09-01-rtp-inbound-integration
**Branch:** `feature/rtp.3`
**Oversight:** Medium (tech lead awareness required)
**Test command:** `npm test`

## Goal

Every inbound `pacs.008` gets exactly one `pacs.002`. It is positive or `AML_HOLD` if processing finishes in time, and `REJECTED / SCHEME_SLA_EXCEEDED` at 9,500ms otherwise. Every ACK is logged with its receipt time, ack time and elapsed time.

## Design decision: do not race the existing handler as-is

The codebase comment suggests `Promise.race([handleInboundMessage(message), slaTimeout(9500)])`. `Promise.race` does not cancel the loser, so after a timeout the existing handler would continue and:

1. credit the customer for a payment already rejected to the scheme
2. send a second, contradictory `ACCEPTED` ACK

This plan keeps the race but changes what is raced:

- Processing **returns an outcome**, and only the SLA wrapper sends ACKs.
- Processing checks `sla.expired` immediately before crediting.
- `handleInboundMessage(message)` remains the public entry point, so callers do not change.

## For tech lead attention

| # | Issue | Handling in this plan |
|---|---|---|
| 1 | **A credit in flight at 9,500ms can still succeed after the rejection.** No AC covers this. | Logs `CREDIT_AFTER_SLA_REJECTION`. Automatic reversal is not built. **Decide on the reversal or reconciliation process before production.** |
| 2 | Processing errors currently produce no ACK at all. | The timer keeps running, so a negative ACK goes out at 9,500ms. The error is logged and no longer propagates to the caller. An immediate rejection would need an agreed reason code. |
| 3 | The NFR requires ≥ 99.9% within 10s, but the test measures P99. | Implemented as specified. P99 over 200 messages does not prove 99.9%. |
| 4 | The NFR test uses stubbed dependencies. | It covers wrapper behaviour under load only. The integration environment run named in W1 is still required. |
| 5 | W1 implies 40 tps is below full load, but 40,000 tph is about 11.1 tps. | No code impact. Correct the W1 wording or confirm the intended volume. |

## File map

| Action | File | Responsibility |
|---|---|---|
| Create | `src/payments/rtp-sla-timer.js` | SLA timer, sole ACK dispatch, processing log |
| Modify | `src/payments/rtp-message-handler.js` | Return outcomes, guard the credit, delegate to the timer |
| Create | `tests/payments/rtp-sla-timer.test.js` | All unit, wiring and NFR-1 tests |

## Preflight: check assumptions (no commit)

```bash
git branch --show-current
npx jest --version
ls src/payments
grep -nE "exports|write|sendAck|screen|credit" src/payments/*.js
```

Expected:

- The branch is `feature/rtp.3`.
- Jest is 29.5 or later (needed for `advanceTimersByTimeAsync`).
- `processing-log.js` exports a synchronous, non-throwing `write(entry)`. The supplied handler imports this module but never calls it, so **the method name is an assumption**.
- `aml-client.js` exports `screen`, and `account-ledger.js` exports `credit`. The supplied handler uses both without importing them, so **these paths are assumptions**.

If a name or path differs, substitute the real one throughout. If either client module does not exist, stop and escalate, because the handler cannot run without them.

---

## Task 1: Send a positive ACK when processing completes (AC1)

**Files:** `tests/payments/rtp-sla-timer.test.js`, `src/payments/rtp-sla-timer.js`
**Model class:** fast/cheap

### Step 1: Write the failing test

Create `tests/payments/rtp-sla-timer.test.js`:

```js
'use strict';

jest.mock('../../src/payments/scheme-bridge', () => ({ sendAck: jest.fn() }));
jest.mock('../../src/payments/processing-log', () => ({ write: jest.fn() }));

const schemeBridge = require('../../src/payments/scheme-bridge');
const processingLog = require('../../src/payments/processing-log');
const { withSlaTimer } = require('../../src/payments/rtp-sla-timer');

const message = { messageId: 'MSG-1', amount: 100, creditorAccount: 'ACC-1' };
const START = '2026-09-01T00:00:00.000Z';

const delay = (ms, value) =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms));

beforeEach(() => {
  jest.resetAllMocks();
  schemeBridge.sendAck.mockResolvedValue({ sent: true });
});

describe('withSlaTimer', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(START) });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('T1: sends a positive pacs.002 when processing completes in 100ms', async () => {
    const done = withSlaTimer(message, () => delay(100, { status: 'ACCEPTED' }));

    await jest.advanceTimersByTimeAsync(100);
    await done;

    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith({
      type: 'pacs.002',
      status: 'ACCEPTED',
      messageId: 'MSG-1',
    });
  });
});
```

### Step 2: Run it (RED)

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected: FAIL, `Cannot find module '../../src/payments/rtp-sla-timer'`.

### Step 3: Implement

Create `src/payments/rtp-sla-timer.js`:

```js
'use strict';

const schemeBridge = require('./scheme-bridge');

async function withSlaTimer(message, processMessage) {
  const outcome = await processMessage(message);

  return schemeBridge.sendAck({
    type: 'pacs.002',
    ...outcome,
    messageId: message.messageId,
  });
}

module.exports = { withSlaTimer };
```

### Step 4: Run it (GREEN)

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected: PASS, 1 passed.

### Step 5: Commit

```bash
git add src/payments/rtp-sla-timer.js tests/payments/rtp-sla-timer.test.js
git commit -m "feat(rtp.3): send pacs.002 when processing completes"
```

---

## Task 2: Log every acknowledgement (AC3)

**Files:** `tests/payments/rtp-sla-timer.test.js`, `src/payments/rtp-sla-timer.js`
**Model class:** fast/cheap

This comes before AC2 because AC2 also asserts a log entry.

### Step 1: Write the failing tests

Add inside `describe('withSlaTimer', ...)`, after T1:

```js
  test('T3: logs the receipt timestamp', async () => {
    const done = withSlaTimer(message, () => delay(100, { status: 'ACCEPTED' }));

    await jest.advanceTimersByTimeAsync(100);
    await done;

    expect(processingLog.write).toHaveBeenCalledWith(
      expect.objectContaining({ messageId: 'MSG-1', receiptTimestamp: START })
    );
  });

  test('T4: logs the ack timestamp and elapsed time', async () => {
    const done = withSlaTimer(message, () => delay(100, { status: 'ACCEPTED' }));

    await jest.advanceTimersByTimeAsync(100);
    await done;

    expect(processingLog.write).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'ACK_SENT',
        ackTimestamp: '2026-09-01T00:00:00.100Z',
        elapsedMs: 100,
      })
    );
  });
```

### Step 2: Run them (RED)

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected: FAIL, 2 failed, 1 passed. T3 and T4 report `Number of calls: 0`.

### Step 3: Implement

Replace `src/payments/rtp-sla-timer.js`:

```js
'use strict';

const schemeBridge = require('./scheme-bridge');
const processingLog = require('./processing-log');

function dispatchAck(messageId, outcome, receivedAt) {
  const ackAt = Date.now();
  const sent = schemeBridge.sendAck({ type: 'pacs.002', ...outcome, messageId });

  processingLog.write({
    event: 'ACK_SENT',
    messageId,
    ...outcome,
    receiptTimestamp: new Date(receivedAt).toISOString(),
    ackTimestamp: new Date(ackAt).toISOString(),
    elapsedMs: ackAt - receivedAt,
  });

  return sent;
}

async function withSlaTimer(message, processMessage) {
  const receivedAt = Date.now();
  const outcome = await processMessage(message);

  return dispatchAck(message.messageId, outcome, receivedAt);
}

module.exports = { withSlaTimer };
```

### Step 4: Run them (GREEN)

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected: PASS, 3 passed.

### Step 5: Commit

```bash
git add src/payments/rtp-sla-timer.js tests/payments/rtp-sla-timer.test.js
git commit -m "feat(rtp.3): log receipt, ack and elapsed time for each ack"
```

---

## Task 3: Send a negative ACK at 9,500ms (AC2, C3)

**Files:** `tests/payments/rtp-sla-timer.test.js`, `src/payments/rtp-sla-timer.js`
**Model class:** balanced

### Step 1: Write the failing tests

Add inside `describe('withSlaTimer', ...)`, after T4:

```js
  test('T2: sends a negative pacs.002 at 9,500ms when processing stalls', async () => {
    const done = withSlaTimer(message, () => new Promise(() => {}));

    await jest.advanceTimersByTimeAsync(9499);
    expect(schemeBridge.sendAck).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(101); // 9,600ms total
    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith({
      type: 'pacs.002',
      status: 'REJECTED',
      reason: 'SCHEME_SLA_EXCEEDED',
      messageId: 'MSG-1',
    });
    expect(processingLog.write).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'SCHEME_SLA_EXCEEDED', elapsedMs: 9500 })
    );
    await done;
  });

  test('T2b: sends no second ACK when processing finishes after the timeout', async () => {
    const done = withSlaTimer(message, () => delay(12000, { status: 'ACCEPTED' }));

    await jest.advanceTimersByTimeAsync(13000);
    await done;

    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'REJECTED', reason: 'SCHEME_SLA_EXCEEDED' })
    );
  });

  test('T2c: clears the SLA timer on normal completion', async () => {
    const done = withSlaTimer(message, () => delay(100, { status: 'ACCEPTED' }));

    await jest.advanceTimersByTimeAsync(100);
    await done;

    expect(jest.getTimerCount()).toBe(0);
  });
```

### Step 2: Run them (RED)

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected: FAIL, 2 failed, 4 passed. T2 receives 0 ACK calls, and T2b receives `ACCEPTED`. T2c passes already because no timer exists yet; it guards the next step against a leak.

### Step 3: Implement

Replace `src/payments/rtp-sla-timer.js`:

```js
'use strict';

const schemeBridge = require('./scheme-bridge');
const processingLog = require('./processing-log');

// Payments NZ scheme rule (C3): mandatory, deliberately not configurable.
const SLA_THRESHOLD_MS = 9500;
const SLA_EXCEEDED = 'SCHEME_SLA_EXCEEDED';

function dispatchAck(messageId, outcome, receivedAt) {
  const ackAt = Date.now();
  const sent = schemeBridge.sendAck({ type: 'pacs.002', ...outcome, messageId });

  processingLog.write({
    event: outcome.reason === SLA_EXCEEDED ? SLA_EXCEEDED : 'ACK_SENT',
    messageId,
    ...outcome,
    receiptTimestamp: new Date(receivedAt).toISOString(),
    ackTimestamp: new Date(ackAt).toISOString(),
    elapsedMs: ackAt - receivedAt,
  });

  return sent;
}

async function withSlaTimer(message, processMessage) {
  const receivedAt = Date.now();
  // Shared with processMessage, which must not credit once expired is true.
  const sla = { expired: false };
  let timer;

  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => {
      sla.expired = true;
      resolve({ status: 'REJECTED', reason: SLA_EXCEEDED });
    }, SLA_THRESHOLD_MS);
  });

  const outcome = await Promise.race([processMessage(message, sla), timeout]);
  clearTimeout(timer);

  return dispatchAck(message.messageId, outcome, receivedAt);
}

module.exports = { withSlaTimer };
```

### Step 4: Run them (GREEN)

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected: PASS, 6 passed.

### Step 5: Commit

```bash
git add src/payments/rtp-sla-timer.js tests/payments/rtp-sla-timer.test.js
git commit -m "feat(rtp.3): send negative ack at 9500ms sla threshold"
```

---

## Task 4: Still ACK when processing throws (AC2, C3)

**Files:** `tests/payments/rtp-sla-timer.test.js`, `src/payments/rtp-sla-timer.js`
**Model class:** balanced

### Step 1: Write the failing test

Add inside `describe('withSlaTimer', ...)`, after T2c:

```js
  test('T2d: sends the negative ACK at the threshold when processing throws', async () => {
    const done = withSlaTimer(message, async () => {
      throw new Error('AML unavailable');
    });
    // Observe rejection immediately so RED fails on assertions, not unhandled errors.
    const settled = done.catch((error) => error);

    await jest.advanceTimersByTimeAsync(9600);
    await settled;

    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'REJECTED', reason: 'SCHEME_SLA_EXCEEDED' })
    );
    expect(processingLog.write).toHaveBeenCalledWith({
      event: 'PROCESSING_ERROR',
      messageId: 'MSG-1',
      error: 'AML unavailable',
    });
  });
```

### Step 2: Run it (RED)

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected: FAIL, 1 failed, 6 passed. T2d receives 0 ACK calls.

### Step 3: Implement

In `src/payments/rtp-sla-timer.js`, replace this line:

```js
  const outcome = await Promise.race([processMessage(message, sla), timeout]);
```

with:

```js
  // A failure must still produce an ACK, so fall through to the SLA timeout.
  const processing = processMessage(message, sla).catch((error) => {
    processingLog.write({
      event: 'PROCESSING_ERROR',
      messageId: message.messageId,
      error: error.message,
    });
    return timeout;
  });

  const outcome = await Promise.race([processing, timeout]);
```

### Step 4: Run it (GREEN)

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected: PASS, 7 passed.

### Step 5: Commit

```bash
git add src/payments/rtp-sla-timer.js tests/payments/rtp-sla-timer.test.js
git commit -m "fix(rtp.3): send negative ack when processing throws"
```

---

## Task 5: Wire the handler and block late credits (AC1, AC2, AC3)

**Files:** `tests/payments/rtp-sla-timer.test.js`, `src/payments/rtp-message-handler.js`
**Model class:** deep-reasoning (money movement)

### Step 1: Write the failing tests

Add below the existing `jest.mock` calls:

```js
jest.mock('../../src/payments/aml-client', () => ({ screen: jest.fn() }));
jest.mock('../../src/payments/account-ledger', () => ({ credit: jest.fn() }));
```

Add below the existing `require` calls:

```js
const amlClient = require('../../src/payments/aml-client');
const accountLedger = require('../../src/payments/account-ledger');
const { handleInboundMessage } = require('../../src/payments/rtp-message-handler');
```

Append at the end of the file:

```js
describe('handleInboundMessage with SLA timer', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(START) });
    amlClient.screen.mockResolvedValue({ hold: false });
    accountLedger.credit.mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('H1: credits, sends one positive ACK and logs it', async () => {
    await handleInboundMessage(message);

    expect(accountLedger.credit).toHaveBeenCalledWith({ accountId: 'ACC-1', amount: 100 });
    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith({
      type: 'pacs.002',
      status: 'ACCEPTED',
      messageId: 'MSG-1',
    });
    expect(processingLog.write).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'ACK_SENT', status: 'ACCEPTED' })
    );
  });

  test('H2: preserves the AML_HOLD rejection and logs it', async () => {
    amlClient.screen.mockResolvedValue({ hold: true });

    await handleInboundMessage(message);

    expect(accountLedger.credit).not.toHaveBeenCalled();
    expect(schemeBridge.sendAck).toHaveBeenCalledWith({
      type: 'pacs.002',
      status: 'REJECTED',
      reason: 'AML_HOLD',
      messageId: 'MSG-1',
    });
    expect(processingLog.write).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'ACK_SENT', reason: 'AML_HOLD' })
    );
  });

  test('H3: does not credit when AML returns after the SLA rejection', async () => {
    amlClient.screen.mockImplementation(() => delay(12000, { hold: false }));

    const done = handleInboundMessage(message);
    const settled = done.catch((error) => error);
    await jest.advanceTimersByTimeAsync(13000);
    await settled;

    expect(accountLedger.credit).not.toHaveBeenCalled();
    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith(
      expect.objectContaining({ reason: 'SCHEME_SLA_EXCEEDED' })
    );
  });

  test('H4: flags a credit that settles after the SLA rejection', async () => {
    amlClient.screen.mockImplementation(() => delay(9000, { hold: false }));
    accountLedger.credit.mockImplementation(() => delay(1000));

    const done = handleInboundMessage(message);
    const settled = done.catch((error) => error);
    await jest.advanceTimersByTimeAsync(11000);
    await settled;

    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(1);
    expect(schemeBridge.sendAck).toHaveBeenCalledWith(
      expect.objectContaining({ reason: 'SCHEME_SLA_EXCEEDED' })
    );
    expect(processingLog.write).toHaveBeenCalledWith({
      event: 'CREDIT_AFTER_SLA_REJECTION',
      messageId: 'MSG-1',
      accountId: 'ACC-1',
      amount: 100,
    });
  });
});
```

### Step 2: Run them (RED)

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected: FAIL, 4 failed, 7 passed. With the handler exactly as supplied, H1 and H2 fail with `amlClient is not defined`, and H3 and H4 fail their ACK assertions. If the real file already imports the clients, all four still fail on missing logs or late credits.

### Step 3: Implement

Replace `src/payments/rtp-message-handler.js`:

```js
'use strict';

const amlClient = require('./aml-client');
const accountLedger = require('./account-ledger');
const processingLog = require('./processing-log');
const { withSlaTimer } = require('./rtp-sla-timer');

// Returns the outcome only. withSlaTimer is the sole sender of ACKs.
async function processMessage(message, sla) {
  const { messageId, amount, creditorAccount } = message;

  const amlResult = await amlClient.screen({ amount, creditorAccount });
  if (amlResult.hold) {
    return { status: 'REJECTED', reason: 'AML_HOLD' };
  }

  const fraudResult = { pass: true }; // stub

  // Already rejected to the scheme: never credit. The return value is ignored.
  if (sla.expired) {
    return null;
  }

  await accountLedger.credit({ accountId: creditorAccount, amount });

  // The credit was in flight when the SLA fired, so it needs reconciliation.
  if (sla.expired) {
    processingLog.write({
      event: 'CREDIT_AFTER_SLA_REJECTION',
      messageId,
      accountId: creditorAccount,
      amount,
    });
  }

  return { status: 'ACCEPTED' };
}

function handleInboundMessage(message) {
  return withSlaTimer(message, processMessage);
}

module.exports = { handleInboundMessage };
```

### Step 4: Run them (GREEN)

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
```

Expected: PASS, 11 passed.

### Step 5: Commit

```bash
git add src/payments/rtp-message-handler.js tests/payments/rtp-sla-timer.test.js
git commit -m "feat(rtp.3): enforce sla in handler and block late credits"
```

---

## Task 6: Verify P99 at 40 tps (NFR-1)

**Files:** `tests/payments/rtp-sla-timer.test.js`
**Model class:** balanced

This task adds verification only, with no production code. RED comes from a deliberately slow stub, which proves the test can detect a breach.

### Step 1: Write the test with a breaching latency

Append at the end of the file:

```js
describe('NFR-1 performance (real timers)', () => {
  test('T_NFR_1: P99 is under 9,000ms for 200 messages at 40 tps', async () => {
    const TOTAL = 200;
    const INTERVAL_MS = 25; // 40 tps
    const AML_LATENCY_MS = 9200;

    amlClient.screen.mockImplementation(() => delay(AML_LATENCY_MS, { hold: false }));
    accountLedger.credit.mockResolvedValue(undefined);

    await Promise.all(
      Array.from({ length: TOTAL }, async (_, i) => {
        await delay(i * INTERVAL_MS);
        return handleInboundMessage({ ...message, messageId: `PERF-${i}` });
      })
    );

    const elapsed = processingLog.write.mock.calls
      .map(([entry]) => entry)
      .filter((entry) => entry.elapsedMs !== undefined)
      .map((entry) => entry.elapsedMs)
      .sort((a, b) => a - b);
    const p99 = elapsed[Math.ceil(TOTAL * 0.99) - 1];

    expect(elapsed).toHaveLength(TOTAL);
    expect(schemeBridge.sendAck).toHaveBeenCalledTimes(TOTAL);
    expect(p99).toBeLessThan(9000);
  }, 30000);
});
```

### Step 2: Run it (RED)

```bash
npm test -- tests/payments/rtp-sla-timer.test.js -t "T_NFR_1"
```

Expected: FAIL, `Expected: < 9000`, with a received value of about 9200.

### Step 3: Set the representative stub latency

```js
    const AML_LATENCY_MS = 100;
```

### Step 4: Run the file, then the full suite (GREEN)

```bash
npm test -- tests/payments/rtp-sla-timer.test.js
npm test
```

Expected: the file reports PASS, 12 passed. The full suite passes with 0 failures.

### Step 5: Commit

```bash
git add tests/payments/rtp-sla-timer.test.js
git commit -m "test(rtp.3): verify p99 ack latency at 40 tps"
```

---

## Coverage

| Requirement | Tasks | Tests |
|---|---|---|
| AC1 | 1, 5 | T1, H1 |
| AC2 | 3, 4, 5 | T2, T2b, T2c, T2d, H3, H4 |
| AC3 | 2, 5 | T3, T4, H1, H2 |
| NFR-1 | 6 | T_NFR_1 (stubbed; integration environment run still required) |
| C3 | 3, 4 | T2, T2d; hard-coded threshold |

## Self-review

- [x] Exact file paths, with unverified module names covered in preflight
- [x] Complete code in every implementation step
- [x] Tests appear before implementation in every task
- [x] Expected output for every test command
- [x] Imperative commit messages
- [x] No excluded scope. T2d, H3 and H4 go beyond the test plan because they protect AC2 and prevent crediting rejected payments.

---

## Pipeline state update (pending)

Apply this to the rtp.3 story entry using the skill's fetch-and-merge procedure. Set `updatedAt` at write time, and recompute the parent epic status.

```json
{
  "stage": "implementation-plan",
  "health": "green",
  "tasks": [
    { "id": "task-1", "name": "Send positive ACK on completion", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
    { "id": "task-2", "name": "Log every acknowledgement", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
    { "id": "task-3", "name": "Send negative ACK at 9,500ms", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
    { "id": "task-4", "name": "ACK when processing throws", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
    { "id": "task-5", "name": "Wire handler and block late credits", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" },
    { "id": "task-6", "name": "Verify P99 at 40 tps", "tddState": "not-started", "file": "artefacts/2026-09-01-rtp-inbound-integration/plans/rtp.3-plan.md" }
  ]
}
```

## Handoff

- **Plan:** complete, not saved
- **Tasks:** 6
- **ACs covered:** 3/3, plus NFR-1 at stub level
- **`pipeline-state.json`:** not written
- **Timing record:** not written

**Next step:** save the plan and apply the state update, then run `/subagent-execution` (option 1), starting with the preflight. The tech lead should decide how in-flight credits are handled before production release.