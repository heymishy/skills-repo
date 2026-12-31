Save path: artefacts/2026-09-01-trans-tasman-payments/plans/payments.aml-screener-1-plan.md

> **Not saved to disk:** I have no file or command tools in this run. The plan has not been written to the path above, `pipeline-state.json` and the timing record have not been updated, and no tests have been run. Expected outputs below are predictions.

> **Loaded:** Implement dual-AML screener for trans-Tasman payment channel
> ACs: 3 | Tests: 7 planned, plus 1 added (T8) | Arch constraints: C7 (RBNZ first, no `Promise.all`), C8 (audit logger, no console)

**Choices made without a reply:** file map accepted as "looks good"; option 1 (/subagent-execution) for execution.

---

# Implementation Plan: payments.aml-screener-1 (Dual-AML screener)

**Feature:** 2026-09-01-trans-tasman-payments
**Story ID:** payments.aml-screener-1
**Branch:** `feature/payments.aml-screener-1`
**Oversight:** Medium. Add the compliance team as PR reviewer.
**Test command:** `npm test -- tests/aml/dual-aml-screener.test.js`

**Goal:** Create `screenCrossBorder(payment)`, which screens against RBNZ, then AUSTRAC only if RBNZ clears, and audit-logs every outcome.

## Test plan findings

1. **T6 as specified does not detect `Promise.all`.** The test plan says a parallel implementation gives a non-deterministic order. In fact, `Promise.all([rbnz.screen(), austrac.screen()])` invokes the mocks left to right, so the array is always `['rbnz', 'austrac']` and T6 would pass. This plan keeps the expected array but holds RBNZ pending and asserts that AUSTRAC has not started.
2. **The AUSTRAC-block audit path is untested.** NFR-2 requires logging on all three outcome paths, but T5 and T7 cover only clear and RBNZ block. This plan adds **T8**.

**Follow-up:** update the test plan to match both changes.

## Assumptions

- The codebase uses CommonJS, and the existing modules export `{ screen }` and `{ log }`.
- `rbnzResult` and `austracResult` are logged as the full client response objects, and `timestamp` is an ISO 8601 string. The DoR does not specify either format, so compliance should confirm them in review.
- If a client or the logger throws, the error propagates and no "clear" result is returned. **A client failure therefore writes no audit entry.** The DoR defines only three outcomes, so error auditing is a question for compliance, not added scope.

## File map

| Action | File | Responsibility |
|---|---|---|
| Create | `src/aml/dual-aml-screener.js` | Sequential screening, result and audit entry |
| Create | `tests/aml/dual-aml-screener.test.js` | T1–T8 |
| Do not modify | `src/aml/rbnz-client.js`, `src/aml/austrac-client.js`, `src/audit/audit-logger.js` | Existing dependencies, mocked in tests |

## Coverage

| Requirement | Tests | Task |
|---|---|---|
| AC1 | T1, T2 | 1 |
| AC2 | T3 | 2 |
| AC3 | T4, T5 | 3 |
| NFR-1 / C7 | T2, T6 | 1, 2 |
| NFR-2 / C8 | T7 (RBNZ block), T8 (AUSTRAC block), T5 (clear) | 1, 2, 3 |

Run the tasks in order, as all three edit the same files. Unbuilt paths throw, so no intermediate commit can report an unscreened payment as clear.

---

## Task 1: RBNZ match blocks early and is audited (AC1, NFR-2)

**Recommended model class:** fast/cheap

### Step 1: Write the failing tests (RED)

Create `tests/aml/dual-aml-screener.test.js`:

```js
'use strict';

jest.mock('../../src/aml/rbnz-client');
jest.mock('../../src/aml/austrac-client');
jest.mock('../../src/audit/audit-logger');

const rbnzClient = require('../../src/aml/rbnz-client');
const austracClient = require('../../src/aml/austrac-client');
const auditLogger = require('../../src/audit/audit-logger');
const { screenCrossBorder } = require('../../src/aml/dual-aml-screener');

const payment = {
  paymentId: 'PAY-001',
  creditorAccount: '062-000-12345678',
  debtorAccount: '01-0001-0000001-00',
  amount: 1000,
};

const CLEAR = { match: false, listName: null };
const RBNZ_MATCH = { match: true, listName: 'RBNZ_SANCTIONED' };
const AUSTRAC_MATCH = { match: true, listName: 'AUSTRAC_WATCHLIST' };
const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

describe('screenCrossBorder', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  describe('AC1: RBNZ match', () => {
    beforeEach(() => {
      rbnzClient.screen.mockResolvedValue(RBNZ_MATCH);
    });

    test('T1: returns blocked by RBNZ_SANCTIONED', async () => {
      await expect(screenCrossBorder(payment)).resolves.toEqual({
        blocked: true,
        blockedBy: 'RBNZ_SANCTIONED',
      });
      expect(rbnzClient.screen).toHaveBeenCalledWith(payment);
    });

    test('T2: does not call AUSTRAC', async () => {
      await screenCrossBorder(payment);
      expect(austracClient.screen).not.toHaveBeenCalled();
    });

    test('T7: logs the block with a null austracResult', async () => {
      await screenCrossBorder(payment);
      expect(auditLogger.log).toHaveBeenCalledTimes(1);
      expect(auditLogger.log).toHaveBeenCalledWith({
        paymentId: 'PAY-001',
        rbnzResult: RBNZ_MATCH,
        austracResult: null,
        blocked: true,
        timestamp: expect.stringMatching(ISO_TIMESTAMP),
      });
    });
  });
});
```

### Step 2: Confirm RED

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected:

```
FAIL tests/aml/dual-aml-screener.test.js
  ● Test suite failed to run
    Cannot find module '../../src/aml/dual-aml-screener' from 'tests/aml/dual-aml-screener.test.js'
```

### Step 3: Write the implementation (GREEN)

Create `src/aml/dual-aml-screener.js`:

```js
'use strict';

const rbnzClient = require('./rbnz-client');
const auditLogger = require('../audit/audit-logger');

function logOutcome(payment, rbnzResult, austracResult, blocked) {
  auditLogger.log({
    paymentId: payment.paymentId,
    rbnzResult,
    austracResult,
    blocked,
    timestamp: new Date().toISOString(),
  });
}

async function screenCrossBorder(payment) {
  const rbnzResult = await rbnzClient.screen(payment);
  if (rbnzResult.match) {
    logOutcome(payment, rbnzResult, null, true);
    return { blocked: true, blockedBy: 'RBNZ_SANCTIONED' };
  }

  throw new Error('AUSTRAC screening not implemented');
}

module.exports = { screenCrossBorder };
```

### Step 4: Confirm GREEN

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected:

```
PASS tests/aml/dual-aml-screener.test.js
Tests:       3 passed, 3 total
```

### Step 5: Commit

```bash
git add src/aml/dual-aml-screener.js tests/aml/dual-aml-screener.test.js
git commit -m "Block and audit cross-border payments on RBNZ match"
```

---

## Task 2: AUSTRAC screens second, blocks and is audited (AC2, NFR-1, NFR-2)

**Recommended model class:** balanced (C7 ordering is compliance-critical)

### Step 1: Write the failing tests (RED)

In `tests/aml/dual-aml-screener.test.js`, insert after the `AC1` describe block, inside the outer `describe`:

```js
  describe('AC2: RBNZ clear, AUSTRAC match', () => {
    test('T3: returns blocked by AUSTRAC_WATCHLIST', async () => {
      rbnzClient.screen.mockResolvedValue(CLEAR);
      austracClient.screen.mockResolvedValue(AUSTRAC_MATCH);

      await expect(screenCrossBorder(payment)).resolves.toEqual({
        blocked: true,
        blockedBy: 'AUSTRAC_WATCHLIST',
      });
      expect(austracClient.screen).toHaveBeenCalledWith(payment);
    });

    test('T8: logs the block with both results', async () => {
      rbnzClient.screen.mockResolvedValue(CLEAR);
      austracClient.screen.mockResolvedValue(AUSTRAC_MATCH);

      await screenCrossBorder(payment);

      expect(auditLogger.log).toHaveBeenCalledTimes(1);
      expect(auditLogger.log).toHaveBeenCalledWith({
        paymentId: 'PAY-001',
        rbnzResult: CLEAR,
        austracResult: AUSTRAC_MATCH,
        blocked: true,
        timestamp: expect.stringMatching(ISO_TIMESTAMP),
      });
    });
  });

  describe('NFR-1 / C7: sequential order', () => {
    test('T6: AUSTRAC does not start until RBNZ completes', async () => {
      const calls = [];
      let resolveRbnz;
      rbnzClient.screen.mockImplementation(() => {
        calls.push('rbnz');
        return new Promise((resolve) => {
          resolveRbnz = resolve;
        });
      });
      austracClient.screen.mockImplementation(async () => {
        calls.push('austrac');
        return AUSTRAC_MATCH;
      });

      const pending = screenCrossBorder(payment);
      await new Promise((resolve) => setTimeout(resolve, 0));

      // RBNZ is still pending: a Promise.all implementation fails here.
      expect(calls).toEqual(['rbnz']);

      resolveRbnz(CLEAR);
      await pending;
      expect(calls).toEqual(['rbnz', 'austrac']);
    });
  });
```

### Step 2: Confirm RED

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected: T3, T8 and T6 fail with `AUSTRAC screening not implemented`.

```
FAIL tests/aml/dual-aml-screener.test.js
Tests:       3 failed, 3 passed, 6 total
```

### Step 3: Write the implementation (GREEN)

In `src/aml/dual-aml-screener.js`, add below the `rbnzClient` require:

```js
const austracClient = require('./austrac-client');
```

Replace `screenCrossBorder` with:

```js
async function screenCrossBorder(payment) {
  // C7 (RBNZ AML/CFT Act): RBNZ must complete before AUSTRAC starts.
  // Do not parallelise these calls.
  const rbnzResult = await rbnzClient.screen(payment);
  if (rbnzResult.match) {
    logOutcome(payment, rbnzResult, null, true);
    return { blocked: true, blockedBy: 'RBNZ_SANCTIONED' };
  }

  const austracResult = await austracClient.screen(payment);
  if (austracResult.match) {
    logOutcome(payment, rbnzResult, austracResult, true);
    return { blocked: true, blockedBy: 'AUSTRAC_WATCHLIST' };
  }

  throw new Error('Clear outcome not implemented');
}
```

### Step 4: Confirm GREEN

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected:

```
PASS tests/aml/dual-aml-screener.test.js
Tests:       6 passed, 6 total
```

### Step 5: Commit

```bash
git add src/aml/dual-aml-screener.js tests/aml/dual-aml-screener.test.js
git commit -m "Screen AUSTRAC after RBNZ clears and audit matches"
```

---

## Task 3: Both clear returns unblocked and is audited (AC3, NFR-2)

**Recommended model class:** fast/cheap

### Step 1: Write the failing tests (RED)

In `tests/aml/dual-aml-screener.test.js`, insert after the `NFR-1 / C7` describe block, inside the outer `describe`:

```js
  describe('AC3: both clear', () => {
    beforeEach(() => {
      rbnzClient.screen.mockResolvedValue(CLEAR);
      austracClient.screen.mockResolvedValue(CLEAR);
    });

    test('T4: returns not blocked', async () => {
      await expect(screenCrossBorder(payment)).resolves.toEqual({
        blocked: false,
        blockedBy: null,
      });
    });

    test('T5: logs the clear outcome', async () => {
      await screenCrossBorder(payment);
      expect(auditLogger.log).toHaveBeenCalledTimes(1);
      expect(auditLogger.log).toHaveBeenCalledWith({
        paymentId: 'PAY-001',
        rbnzResult: CLEAR,
        austracResult: CLEAR,
        blocked: false,
        timestamp: expect.stringMatching(ISO_TIMESTAMP),
      });
    });
  });
```

### Step 2: Confirm RED

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected: T4 and T5 fail with `Clear outcome not implemented`.

```
FAIL tests/aml/dual-aml-screener.test.js
Tests:       2 failed, 6 passed, 8 total
```

### Step 3: Write the implementation (GREEN)

In `src/aml/dual-aml-screener.js`, replace `throw new Error('Clear outcome not implemented');` with:

```js
  logOutcome(payment, rbnzResult, austracResult, false);
  return { blocked: false, blockedBy: null };
```

### Step 4: Confirm GREEN

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected:

```
PASS tests/aml/dual-aml-screener.test.js
Tests:       8 passed, 8 total
```

### Step 5: Commit

```bash
git add src/aml/dual-aml-screener.js tests/aml/dual-aml-screener.test.js
git commit -m "Return and audit clear outcome when both screens pass"
```

---

## Final verification

1. **Prove the C7 guard works.** After the Task 3 commit, temporarily replace the `const rbnzResult = ...` line with the line below, and delete the `const austracResult = ...` line:

   ```js
   const [rbnzResult, austracResult] = await Promise.all([rbnzClient.screen(payment), austracClient.screen(payment)]);
   ```

   Run `npm test -- tests/aml/dual-aml-screener.test.js`. Expected: T2 and T6 fail (`2 failed, 6 passed, 8 total`).

   Restore the file with `git checkout -- src/aml/dual-aml-screener.js`, then rerun. Expected: `8 passed, 8 total`.

2. **Check for prohibited patterns.** Run `grep -nE "Promise\.all|console\." src/aml/dual-aml-screener.js`. Expected: no output (exit code 1).

3. **Check for regressions.** Run `npm test`. Expected: exit code 0, no failing suites.

4. **Check scope.** Run `git diff --name-only origin/master...HEAD -- src tests`. Expected:

   ```
   src/aml/dual-aml-screener.js
   tests/aml/dual-aml-screener.test.js
   ```

**Out of scope:** payment routing, SWIFT notification, AUSTRAC reporting, FX reporting, DIA registration.

---

## Self-review

- [x] Exact file paths and complete code
- [x] Failing tests precede implementation in every task
- [x] Expected output for every test and verification command
- [x] Imperative commit messages
- [x] No scope beyond the ACs and NFRs (T8 covers existing NFR-2)

## Handoff

- **Tasks:** 3
- **ACs covered:** 3/3
- **Pipeline state:** not updated. After saving the plan, follow the skill's fetch-and-merge procedure, set `updatedAt` to the write time, and merge these fields into the story entry:

```json
{
  "stage": "implementation-plan",
  "health": "green",
  "tasks": [
    {
      "id": "task-1",
      "name": "RBNZ match blocks early and is audited",
      "tddState": "not-started",
      "file": "artefacts/2026-09-01-trans-tasman-payments/plans/payments.aml-screener-1-plan.md"
    },
    {
      "id": "task-2",
      "name": "AUSTRAC screens second, blocks and is audited",
      "tddState": "not-started",
      "file": "artefacts/2026-09-01-trans-tasman-payments/plans/payments.aml-screener-1-plan.md"
    },
    {
      "id": "task-3",
      "name": "Both clear returns unblocked and is audited",
      "tddState": "not-started",
      "file": "artefacts/2026-09-01-trans-tasman-payments/plans/payments.aml-screener-1-plan.md"
    }
  ]
}
```

Also set the parent epic to `in-progress`, and leave the feature-level `updatedAt` unchanged. The timing record still needs appending too, but I had no clock to capture `startedAt`.

**Next step:** save the plan and write the state, then run /subagent-execution with the tasks in sequence.