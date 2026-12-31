Save path: artefacts/2026-09-01-trans-tasman-payments/plans/payments.aml-screener-1-plan.md

I don't have file-writing tools in this environment, so I can't save the plan to disk. The full plan is below, ready to be written to that path.

# Implementation Plan — payments.aml-screener-1

**Feature:** 2026-09-01-trans-tasman-payments
**Story:** payments.aml-screener-1 — Implement dual-AML screener for trans-Tasman payment channel
**Branch:** `feature/payments.aml-screener-1`
**Oversight:** Medium (AML compliance module; compliance team reviewing)
**Test command:** `npm test -- tests/aml/dual-aml-screener.test.js`

## Constraints carried forward

- **C7 / NFR-1:** RBNZ screening precedes AUSTRAC. No `Promise.all`. Strictly sequential `await`.
- **C8 / NFR-2:** Every call logs via `src/audit/audit-logger.js`, on every outcome path. `austracResult` is `null` when RBNZ blocks early. No `console` logging.
- **W1:** Do not modify `rbnz-client.js`, `austrac-client.js`, or `audit-logger.js`. Mock them in tests.
- **Out of scope:** Payment routing, SWIFT notification, AUSTRAC reporting, FX reporting, DIA registration.

## File map

| Path | Action | Responsibility |
|---|---|---|
| `tests/aml/dual-aml-screener.test.js` | Create | Tests for AC1–AC3, NFR-1, NFR-2 |
| `src/aml/dual-aml-screener.js` | Create | Sequential dual-screen logic and audit logging |

## Tasks

Each task is RED first (failing test), then GREEN (implementation). Test code is written before implementation code in every task.

---

### Task 1 — Test scaffold and mocks (RED)

**Covers:** Test harness for all ACs and NFRs.

**File:** `tests/aml/dual-aml-screener.test.js`

```js
const rbnzClient = require('../../src/aml/rbnz-client');
const austracClient = require('../../src/aml/austrac-client');
const auditLogger = require('../../src/audit/audit-logger');

jest.mock('../../src/aml/rbnz-client');
jest.mock('../../src/aml/austrac-client');
jest.mock('../../src/audit/audit-logger');

const { screenCrossBorder } = require('../../src/aml/dual-aml-screener');

const payment = {
  paymentId: 'pay-001',
  creditorAccount: 'NZ-ACC-1',
  debtorAccount: 'AU-ACC-1',
  amount: 1000,
};

beforeEach(() => {
  jest.clearAllMocks();
  rbnzClient.screen.mockResolvedValue({ match: false, listName: null });
  austracClient.screen.mockResolvedValue({ match: false, listName: null });
});

test('scaffold loads', () => {
  expect(typeof screenCrossBorder).toBe('function');
});
```

**Run:** `npm test -- tests/aml/dual-aml-screener.test.js`

**Expected output (RED):**
```
Cannot find module '../../src/aml/dual-aml-screener' from 'dual-aml-screener.test.js'
Test Suites: 1 failed, 1 total
```

**Commit:** `Add failing test scaffold for dual-AML screener`

---

### Task 2 — AC1: RBNZ match blocks and AUSTRAC is not called (RED → GREEN)

**Covers:** AC1, test T1 and T2.

**RED — add to the test file:**

```js
test('AC1/T1: RBNZ match returns blocked by RBNZ_SANCTIONED', async () => {
  rbnzClient.screen.mockResolvedValue({ match: true, listName: 'RBNZ_SANCTIONED' });

  const result = await screenCrossBorder(payment);

  expect(result).toEqual({ blocked: true, blockedBy: 'RBNZ_SANCTIONED' });
});

test('AC1/T2: RBNZ match does not call AUSTRAC', async () => {
  rbnzClient.screen.mockResolvedValue({ match: true, listName: 'RBNZ_SANCTIONED' });

  await screenCrossBorder(payment);

  expect(austracClient.screen).not.toHaveBeenCalled();
});
```

**Run:** `npm test -- tests/aml/dual-aml-screener.test.js`

**Expected output (RED):**
```
Cannot find module '../../src/aml/dual-aml-screener'
```

**GREEN — create `src/aml/dual-aml-screener.js`:**

```js
const rbnzClient = require('./rbnz-client');
const austracClient = require('./austrac-client');
const auditLogger = require('../audit/audit-logger');

async function screenCrossBorder(payment) {
  const { paymentId, creditorAccount, debtorAccount, amount } = payment;
  const screenInput = { paymentId, creditorAccount, debtorAccount, amount };
  const timestamp = new Date().toISOString();

  // C7 / NFR-1: RBNZ first. Sequential await only. No Promise.all.
  const rbnzResult = await rbnzClient.screen(screenInput);

  if (rbnzResult.match) {
    // NFR-2: austracResult is null when RBNZ blocks early.
    auditLogger.log({
      paymentId,
      rbnzResult,
      austracResult: null,
      blocked: true,
      timestamp,
    });
    return { blocked: true, blockedBy: 'RBNZ_SANCTIONED' };
  }

  // C7 / NFR-1: AUSTRAC only after RBNZ clears.
  const austracResult = await austracClient.screen(screenInput);

  const blocked = austracResult.match === true;
  auditLogger.log({
    paymentId,
    rbnzResult,
    austracResult,
    blocked,
    timestamp,
  });

  if (blocked) {
    return { blocked: true, blockedBy: 'AUSTRAC_WATCHLIST' };
  }
  return { blocked: false, blockedBy: null };
}

module.exports = { screenCrossBorder };
```

**Run:** `npm test -- tests/aml/dual-aml-screener.test.js`

**Expected output (GREEN for T1, T2):**
```
✓ AC1/T1: RBNZ match returns blocked by RBNZ_SANCTIONED
✓ AC1/T2: RBNZ match does not call AUSTRAC
```

**Commit:** `Block on RBNZ match before calling AUSTRAC`

---

### Task 3 — AC2: RBNZ clear, AUSTRAC match blocks (RED → GREEN)

**Covers:** AC2, test T3.

**RED — add to the test file:**

```js
test('AC2/T3: RBNZ clear and AUSTRAC match returns blocked by AUSTRAC_WATCHLIST', async () => {
  rbnzClient.screen.mockResolvedValue({ match: false, listName: null });
  austracClient.screen.mockResolvedValue({ match: true, listName: 'AUSTRAC_WATCHLIST' });

  const result = await screenCrossBorder(payment);

  expect(result).toEqual({ blocked: true, blockedBy: 'AUSTRAC_WATCHLIST' });
});
```

**Run:** `npm test -- tests/aml/dual-aml-screener.test.js`

**Expected output (RED):** Test fails only if the implementation is absent or incorrect. Against the Task 2 implementation it should already pass. If it fails, fix the AUSTRAC branch before proceeding.

**GREEN:** No change needed if Task 2 is implemented as shown. Re-run to confirm.

**Expected output (GREEN):**
```
✓ AC2/T3: RBNZ clear and AUSTRAC match returns blocked by AUSTRAC_WATCHLIST
```

**Commit:** `Block on AUSTRAC watchlist match after RBNZ clears`

---

### Task 4 — AC3: both clear returns not blocked and writes audit log (RED → GREEN)

**Covers:** AC3, T4, T5.

**RED — add to the test file:**

```js
test('AC3/T4: both clear returns not blocked', async () => {
  const result = await screenCrossBorder(payment);

  expect(result).toEqual({ blocked: false, blockedBy: null });
});

test('AC3/T5: both clear writes audit log', async () => {
  await screenCrossBorder(payment);

  expect(auditLogger.log).toHaveBeenCalledTimes(1);
  expect(auditLogger.log).toHaveBeenCalledWith(
    expect.objectContaining({
      paymentId: 'pay-001',
      blocked: false,
      rbnzResult: { match: false, listName: null },
      austracResult: { match: false, listName: null },
      timestamp: expect.any(String),
    })
  );
});
```

**Run:** `npm test -- tests/aml/dual-aml-screener.test.js`

**Expected output (GREEN, with Task 2 implementation):**
```
✓ AC3/T4: both clear returns not blocked
✓ AC3/T5: both clear writes audit log
```

**Commit:** `Return unblocked and audit-log when both screeners clear`

---

### Task 5 — NFR-1: call order is RBNZ then AUSTRAC (RED → GREEN)

**Covers:** NFR-1 / C7, test T6.

**RED — add to the test file:**

```js
test('NFR-1/T6: RBNZ is called before AUSTRAC, in sequence', async () => {
  const callOrder = [];
  rbnzClient.screen.mockImplementation(async () => {
    callOrder.push('rbnz');
    return { match: false, listName: null };
  });
  austracClient.screen.mockImplementation(async () => {
    callOrder.push('austrac');
    return { match: false, listName: null };
  });

  await screenCrossBorder(payment);

  expect(callOrder).toEqual(['rbnz', 'austrac']);
});
```

**Run:** `npm test -- tests/aml/dual-aml-screener.test.js`

**Expected output (GREEN, with Task 2 implementation):**
```
✓ NFR-1/T6: RBNZ is called before AUSTRAC, in sequence
```

A `Promise.all` implementation can produce `['austrac', 'rbnz']` or otherwise non-deterministic order and would fail this test. If it fails, the implementation has been parallelised and must be reverted to sequential `await`.

**Commit:** `Enforce sequential RBNZ-then-AUSTRAC screening order`

---

### Task 6 — NFR-2: audit log on RBNZ-block path with austracResult null (RED → GREEN)

**Covers:** NFR-2, test T7.

**RED — add to the test file:**

```js
test('NFR-2/T7: RBNZ block logs with austracResult null', async () => {
  rbnzClient.screen.mockResolvedValue({ match: true, listName: 'RBNZ_SANCTIONED' });

  await screenCrossBorder(payment);

  expect(auditLogger.log).toHaveBeenCalledTimes(1);
  expect(auditLogger.log).toHaveBeenCalledWith(
    expect.objectContaining({
      paymentId: 'pay-001',
      blocked: true,
      austracResult: null,
      rbnzResult: { match: true, listName: 'RBNZ_SANCTIONED' },
      timestamp: expect.any(String),
    })
  );
});
```

**Run:** `npm test -- tests/aml/dual-aml-screener.test.js`

**Expected output (GREEN, with Task 2 implementation):**
```
✓ NFR-2/T7: RBNZ block logs with austracResult null
```

**Commit:** `Log audit entry with null AUSTRAC result on RBNZ block`

---

### Task 7 — Full suite verification

**Run:** `npm test -- tests/aml/dual-aml-screener.test.js`

**Expected output:**
```
Test Suites: 1 passed, 1 total
Tests:       7 passed, 7 total
```

Also confirm the existing modules are unchanged: `src/aml/rbnz-client.js`, `src/aml/austrac-client.js`, `src/audit/audit-logger.js` must have no diff.

**Commit:** none (verification only)

---

## Self-review checklist

- [x] Exact file paths for every task
- [x] Complete code for every task, not placeholders
- [x] Failing test written before implementation in every task that adds behaviour (Tasks 1, 2, 4, 5, 6)
- [x] Expected output shown for every run command
- [x] Commit messages in imperative mood
- [x] All ACs (AC1–AC3) and NFRs (NFR-1, NFR-2) covered by tasks
- [x] No scope beyond the DoR (no routing, SWIFT, reporting, FX, DIA)
- [x] No `Promise.all` anywhere; no `console` calls

## Notes on TDD order

Task 2 places the implementation in the same task as its first failing tests. Tasks 3–6 add tests that can pass against the Task 2 implementation, because the module is already in place. Where a test passes on first run, that is expected, since the behaviour was delivered in Task 2. A test that is written to fail first and is then made to pass is the required order for each new behaviour. For Tasks 3–6, confirm the test fails before adding any new code if the implementation has been reverted.

## Pipeline state

I could not write `.github/pipeline-state.json`, since I have no file or shell tools in this run. The state update (fetch `origin/master`, merge this story's entry, write back, then append the timing record) must be performed by the operator before this story is treated as complete. Tasks list for this story: `task-1` through `task-7` as above, with `file` set to `artefacts/2026-09-01-trans-tasman-payments/plans/payments.aml-screener-1-plan.md`.