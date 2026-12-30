Save path: artefacts/2026-06-13-payment-retry-processor/plans/retry.1-plan.md

> **Not saved yet:** I have no file or command tools in this session. The plan below is complete, but the plan file, `pipeline-state.json` and the timing record have not been written, and no tests have been run. Expected outputs are predictions.

**Loaded:** retry.1 — Classify and route failed payments
ACs: 3 | Tests: 7 | Arch constraints: None (stateless function, no external dependencies)

**Defaults taken**
- **File map:** "looks good" (the recommended option), as it matches the DoR touch points.
- **Entry condition:** DoR is `Proceed: Yes` and the test plan is present. The worktree and AC verification script were not included, so I assumed they exist and passed.
- **Context policy:** `.github/context.yml` was not included, so I used canonical names and default verbosity.

---

# Implementation Plan: retry.1 — Classify and route failed payments

**Story ID:** retry.1
**Feature:** 2026-06-13-payment-retry-processor
**Branch:** `feature/retry.1`
**Oversight:** Low
**Test command:** `npm test`

**Goal:** Export `classifyFailure(payment)`, which maps `payment.failureCode` to a retryable or permanent status.

## File map

| Action | File | Responsibility |
|--------|------|----------------|
| Create | `src/payments/failure-classifier.js` | Classify one failed payment by failure code |
| Create | `tests/payments/failure-classifier.test.js` | Tests T1–T7 |
| Read only | `src/payments/queue.js` | Existing consumer and source of `QUEUE_STATUS`; do not modify |

## Context for the implementing agent

- `FailedPaymentsQueue.processNext(classifyFn)` **replaces** the queue entry with whatever the classifier returns. Return `{ ...payment, status }`, not a bare `{ status }`, or the payment's ID and other fields are lost. The tests check the whole object for this reason.
- `getRetryQueue()` and `getManualReviewQueue()` filter on `QUEUE_STATUS`. Import that constant from `./queue`. It is an internal module, so the "no external dependencies" constraint still holds.
- Tests assert literal strings such as `'retryable'`, so an accidental change to the constants is caught.
- For unknown codes, call `console.warn` with the code string only, as the DoR specifies.
- **Out of scope:** retry scheduling, backoff, queue persistence, external integrations and any edit to `queue.js`.

## AC coverage

| AC | Task | Tests |
|----|------|-------|
| AC1 | Task 1 | T1, T2 |
| AC2 | Task 2 | T3, T4, T5 |
| AC3 | Task 3 | T6, T7 |

Run the tasks in order, as each one builds on the same two files.

---

## Task 1: Classify retryable codes (AC1)

**Recommended model class:** fast/cheap
**Files:** create `tests/payments/failure-classifier.test.js`, then `src/payments/failure-classifier.js`

### Step 1: Write the failing test (RED)

Create `tests/payments/failure-classifier.test.js`:

```js
'use strict';

const { classifyFailure } = require('../../src/payments/failure-classifier');

describe('classifyFailure', () => {
  describe('AC1: retryable codes', () => {
    test.each([
      ['T1', 'TIMEOUT'],
      ['T2', 'ISSUER_TEMP_UNAVAIL'],
    ])('%s: %s maps to retryable with retryCount 0', (_testId, failureCode) => {
      const result = classifyFailure({ id: 'pay-1', failureCode });

      expect(result).toEqual({
        id: 'pay-1',
        failureCode,
        status: 'retryable',
        retryCount: 0,
      });
    });
  });
});
```

### Step 2: Confirm it fails

```bash
npm test -- tests/payments/failure-classifier.test.js
```

Expected:

```
FAIL tests/payments/failure-classifier.test.js
  ● Test suite failed to run
    Cannot find module '../../src/payments/failure-classifier' from 'tests/payments/failure-classifier.test.js'
```

### Step 3: Write the minimal implementation (GREEN)

Create `src/payments/failure-classifier.js`:

```js
'use strict';

const { QUEUE_STATUS } = require('./queue');

const RETRYABLE_CODES = new Set(['TIMEOUT', 'ISSUER_TEMP_UNAVAIL']);

function classifyFailure(payment) {
  if (RETRYABLE_CODES.has(payment.failureCode)) {
    return { ...payment, status: QUEUE_STATUS.RETRYABLE, retryCount: 0 };
  }

  return { ...payment };
}

module.exports = { classifyFailure };
```

The final `return` is a temporary pass-through. Tasks 2 and 3 replace it, each driven by a failing test.

### Step 4: Confirm it passes

```bash
npm test -- tests/payments/failure-classifier.test.js
```

Expected:

```
PASS tests/payments/failure-classifier.test.js
Tests:       2 passed, 2 total
```

### Step 5: Commit

```bash
git add src/payments/failure-classifier.js tests/payments/failure-classifier.test.js
git commit -m "Classify retryable payment failure codes (retry.1 AC1)"
```

---

## Task 2: Classify permanent codes (AC2)

**Recommended model class:** fast/cheap
**Files:** modify `tests/payments/failure-classifier.test.js`, then `src/payments/failure-classifier.js`

### Step 1: Write the failing test (RED)

In `tests/payments/failure-classifier.test.js`, add this after the AC1 `describe` block, inside the outer `describe`:

```js
  describe('AC2: permanent codes', () => {
    test.each([
      ['T3', 'INSUFFICIENT_FUNDS'],
      ['T4', 'CARD_BLOCKED'],
      ['T5', 'FRAUD_DECLINE'],
    ])('%s: %s maps to permanent', (_testId, failureCode) => {
      const result = classifyFailure({ id: 'pay-2', failureCode });

      expect(result).toEqual({
        id: 'pay-2',
        failureCode,
        status: 'permanent',
      });
    });
  });
```

### Step 2: Confirm it fails

```bash
npm test -- tests/payments/failure-classifier.test.js
```

Expected: T3, T4 and T5 fail because `status: "permanent"` is missing.

```
FAIL tests/payments/failure-classifier.test.js
Tests:       3 failed, 2 passed, 5 total
```

### Step 3: Write the minimal implementation (GREEN)

Replace the contents of `src/payments/failure-classifier.js`:

```js
'use strict';

const { QUEUE_STATUS } = require('./queue');

const RETRYABLE_CODES = new Set(['TIMEOUT', 'ISSUER_TEMP_UNAVAIL']);
const PERMANENT_CODES = new Set([
  'INSUFFICIENT_FUNDS',
  'CARD_BLOCKED',
  'FRAUD_DECLINE',
]);

function classifyFailure(payment) {
  if (RETRYABLE_CODES.has(payment.failureCode)) {
    return { ...payment, status: QUEUE_STATUS.RETRYABLE, retryCount: 0 };
  }

  if (PERMANENT_CODES.has(payment.failureCode)) {
    return { ...payment, status: QUEUE_STATUS.PERMANENT };
  }

  return { ...payment };
}

module.exports = { classifyFailure };
```

### Step 4: Confirm it passes

```bash
npm test -- tests/payments/failure-classifier.test.js
```

Expected:

```
PASS tests/payments/failure-classifier.test.js
Tests:       5 passed, 5 total
```

### Step 5: Commit

```bash
git add src/payments/failure-classifier.js tests/payments/failure-classifier.test.js
git commit -m "Classify permanent payment failure codes (retry.1 AC2)"
```

---

## Task 3: Default unknown codes to permanent and warn (AC3)

**Recommended model class:** fast/cheap
**Files:** modify `tests/payments/failure-classifier.test.js`, then `src/payments/failure-classifier.js`

### Step 1: Write the failing tests (RED)

In `tests/payments/failure-classifier.test.js`, add this after the AC2 `describe` block, inside the outer `describe`:

```js
  describe('AC3: unknown codes', () => {
    let warnSpy;

    beforeEach(() => {
      warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    });

    afterEach(() => {
      warnSpy.mockRestore();
    });

    test('T6: unknown code maps to permanent', () => {
      const result = classifyFailure({ id: 'pay-3', failureCode: 'MYSTERY_CODE' });

      expect(result).toEqual({
        id: 'pay-3',
        failureCode: 'MYSTERY_CODE',
        status: 'permanent',
      });
    });

    test('T7: unknown code emits console.warn with the code', () => {
      classifyFailure({ id: 'pay-3', failureCode: 'MYSTERY_CODE' });

      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy).toHaveBeenCalledWith('MYSTERY_CODE');
    });
  });
```

### Step 2: Confirm they fail

```bash
npm test -- tests/payments/failure-classifier.test.js
```

Expected: T6 fails because `status` is missing, and T7 fails because `console.warn` was called 0 times.

```
FAIL tests/payments/failure-classifier.test.js
Tests:       2 failed, 5 passed, 7 total
```

### Step 3: Write the minimal implementation (GREEN)

Replace the contents of `src/payments/failure-classifier.js`:

```js
'use strict';

const { QUEUE_STATUS } = require('./queue');

const RETRYABLE_CODES = new Set(['TIMEOUT', 'ISSUER_TEMP_UNAVAIL']);
const PERMANENT_CODES = new Set([
  'INSUFFICIENT_FUNDS',
  'CARD_BLOCKED',
  'FRAUD_DECLINE',
]);

function classifyFailure(payment) {
  const { failureCode } = payment;

  if (RETRYABLE_CODES.has(failureCode)) {
    return { ...payment, status: QUEUE_STATUS.RETRYABLE, retryCount: 0 };
  }

  if (!PERMANENT_CODES.has(failureCode)) {
    console.warn(failureCode);
  }

  return { ...payment, status: QUEUE_STATUS.PERMANENT };
}

module.exports = { classifyFailure };
```

### Step 4: Confirm it passes, then run the full suite

```bash
npm test -- tests/payments/failure-classifier.test.js
```

Expected:

```
PASS tests/payments/failure-classifier.test.js
Tests:       7 passed, 7 total
```

```bash
npm test
```

Expected: exit code 0, with these 7 tests passing and no failures in existing suites. The overall total depends on how many tests the repo already has.

### Step 5: Commit

```bash
git add src/payments/failure-classifier.js tests/payments/failure-classifier.test.js
git commit -m "Default unknown failure codes to permanent with warning (retry.1 AC3)"
```

---

## Self-review

- [x] Exact file paths, with no placeholders
- [x] Complete code in every Step 3
- [x] Failing test written before implementation in every task
- [x] Expected output given for every test command
- [x] Commit messages in imperative mood
- [x] No scope beyond AC1–AC3

*End of plan file.*

---

## Handoff

**Tasks:** 3 | **ACs covered:** 3/3 | **Tests covered:** 7/7

**Still to do before coding starts:**

1. Save the plan above to `artefacts/2026-06-13-payment-retry-processor/plans/retry.1-plan.md`.
2. Update the `retry.1` entry in `.github/pipeline-state.json`, using the skill's fetch-and-merge procedure. Set `updatedAt` to the time of writing, and do not change the feature-level `updatedAt`. Set the parent epic to `in-progress`. Merge these fields:

```json
{
  "stage": "implementation-plan",
  "health": "green",
  "tasks": [
    {
      "id": "task-1",
      "name": "Classify retryable codes (AC1)",
      "tddState": "not-started",
      "file": "artefacts/2026-06-13-payment-retry-processor/plans/retry.1-plan.md"
    },
    {
      "id": "task-2",
      "name": "Classify permanent codes (AC2)",
      "tddState": "not-started",
      "file": "artefacts/2026-06-13-payment-retry-processor/plans/retry.1-plan.md"
    },
    {
      "id": "task-3",
      "name": "Default unknown codes to permanent and warn (AC3)",
      "tddState": "not-started",
      "file": "artefacts/2026-06-13-payment-retry-processor/plans/retry.1-plan.md"
    }
  ]
}
```

3. The timing record needs a `startedAt` I couldn't capture without a clock. This is non-blocking, so skip it rather than invent a value.

**Next step:** option 1, `/subagent-execution` (the recommended option), once steps 1 and 2 are done. Run the tasks one after another, not in parallel, because they share the same files.