Save path: artefacts/2026-06-13-payment-retry-processor/plans/retry.1-plan.md

# Implementation Plan: retry.1, Classify and route failed payments

**Feature:** 2026-06-13-payment-retry-processor
**Story:** retry.1
**Branch:** `feature/retry.1`
**Oversight:** Low
**Test command:** `npm test` (assumed to run Jest, since the test plan uses `jest.spyOn`)

> **Loaded:** Classify and route failed payments
> ACs: 3 | Tests: 7 (T1–T7) | Arch constraints: none (pure synchronous function, no external dependencies)

**Goal:** Implement `classifyFailure(payment)`, which marks a failed payment as `retryable` or `permanent` based on `payment.failureCode`.

**Out of scope:** retry scheduling, exponential backoff, circuit breakers, queue persistence changes, merchant dashboard, fraud screening, upstream error handling, and external or network integration.

## File map

| Action | Path | Responsibility |
|---|---|---|
| Create | `src/payments/failure-classifier.js` | Classify one failed payment |
| Create | `tests/payments/failure-classifier.test.js` | Tests T1–T7 |
| Read only | `src/payments/queue.js` | Supplies `QUEUE_STATUS` and calls the classifier through `processNext(classifyFn)` |

*File map confirmation: I chose "looks good".*

**Integration notes**
- `processNext` replaces the queue entry with whatever the classifier returns. The classifier must therefore return the **whole payment** with its status updated, not only `{ status }`. It returns a copy and does not mutate the input.
- Status values come from the existing `QUEUE_STATUS` constant, so they stay consistent with `getRetryQueue()` and `getManualReviewQueue()`.

---

## Task 1: Classify retryable codes (AC1: T1, T2)

**Model class:** fast/cheap
**Files:** Create `tests/payments/failure-classifier.test.js`, create `src/payments/failure-classifier.js`

**Step 1: Write the failing test**

Create `tests/payments/failure-classifier.test.js`:

```js
'use strict';

const { classifyFailure } = require('../../src/payments/failure-classifier');

describe('classifyFailure: retryable codes (AC1)', () => {
  test.each(['TIMEOUT', 'ISSUER_TEMP_UNAVAIL'])(
    '%s is marked retryable with retryCount 0',
    (failureCode) => {
      const result = classifyFailure({ id: 'pay-1', failureCode });

      expect(result).toMatchObject({
        id: 'pay-1',
        failureCode,
        status: 'retryable',
        retryCount: 0,
      });
    }
  );
});
```

**Step 2: Run the test and confirm it fails (RED)**

Run: `npm test -- tests/payments/failure-classifier.test.js`

Expected: FAIL, `Cannot find module '../../src/payments/failure-classifier'`

**Step 3: Write the implementation**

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

**Step 4: Run the test and confirm it passes (GREEN)**

Run: `npm test -- tests/payments/failure-classifier.test.js`

Expected: PASS, `Tests: 2 passed, 2 total`

**Step 5: Commit**

```bash
git add src/payments/failure-classifier.js tests/payments/failure-classifier.test.js
git commit -m "Classify retryable payment failure codes (retry.1 AC1)"
```

---

## Task 2: Classify permanent codes (AC2: T3, T4, T5)

**Model class:** fast/cheap
**Files:** Modify `tests/payments/failure-classifier.test.js`, modify `src/payments/failure-classifier.js`

**Step 1: Write the failing test**

Append to `tests/payments/failure-classifier.test.js`:

```js
describe('classifyFailure: permanent codes (AC2)', () => {
  test.each(['INSUFFICIENT_FUNDS', 'CARD_BLOCKED', 'FRAUD_DECLINE'])(
    '%s is marked permanent',
    (failureCode) => {
      const result = classifyFailure({ id: 'pay-2', failureCode });

      expect(result).toMatchObject({
        id: 'pay-2',
        failureCode,
        status: 'permanent',
      });
    }
  );
});
```

**Step 2: Run the test and confirm it fails (RED)**

Run: `npm test -- tests/payments/failure-classifier.test.js`

Expected: FAIL, `Tests: 3 failed, 2 passed, 5 total`. The three new cases report that `status: "permanent"` is missing.

**Step 3: Write the implementation**

Replace `src/payments/failure-classifier.js` with:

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

**Step 4: Run the test and confirm it passes (GREEN)**

Run: `npm test -- tests/payments/failure-classifier.test.js`

Expected: PASS, `Tests: 5 passed, 5 total`

**Step 5: Commit**

```bash
git add src/payments/failure-classifier.js tests/payments/failure-classifier.test.js
git commit -m "Classify permanent payment failure codes (retry.1 AC2)"
```

---

## Task 3: Treat unknown codes as permanent and warn (AC3: T6, T7)

**Model class:** fast/cheap
**Files:** Modify `tests/payments/failure-classifier.test.js`, modify `src/payments/failure-classifier.js`

**Step 1: Write the failing test**

Append to `tests/payments/failure-classifier.test.js`:

```js
describe('classifyFailure: unknown codes (AC3)', () => {
  let warnSpy;

  beforeEach(() => {
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  test('an unknown code is marked permanent', () => {
    const result = classifyFailure({ id: 'pay-3', failureCode: 'SOMETHING_NEW' });

    expect(result).toMatchObject({
      id: 'pay-3',
      failureCode: 'SOMETHING_NEW',
      status: 'permanent',
    });
  });

  test('an unknown code is passed to console.warn', () => {
    classifyFailure({ id: 'pay-3', failureCode: 'SOMETHING_NEW' });

    expect(warnSpy).toHaveBeenCalledWith('SOMETHING_NEW');
  });
});
```

**Step 2: Run the test and confirm it fails (RED)**

Run: `npm test -- tests/payments/failure-classifier.test.js`

Expected: FAIL, `Tests: 2 failed, 5 passed, 7 total`

**Step 3: Write the implementation**

Replace `src/payments/failure-classifier.js` with:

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

**Step 4: Run the tests and confirm they pass (GREEN)**

Run: `npm test -- tests/payments/failure-classifier.test.js`

Expected: PASS, `Tests: 7 passed, 7 total`

Then run the full suite: `npm test`

Expected: all suites pass with 0 failures.

**Step 5: Commit**

```bash
git add src/payments/failure-classifier.js tests/payments/failure-classifier.test.js
git commit -m "Route unknown failure codes to permanent with a warning (retry.1 AC3)"
```

---

## Self-review

| Check | Result |
|---|---|
| Exact file paths, no placeholders | ✅ |
| Complete code in every implementation step | ✅ |
| Failing test comes before implementation in all 3 tasks | ✅ |
| Expected output for every run command | ✅ (not yet run) |
| Imperative commit messages | ✅ |
| No scope beyond the ACs | ✅ |
| AC coverage | 3/3 (T1–T7) |

---

## Hand-off

**The plan is not yet saved.** I can't write files or run commands in this session, so save the content above to `artefacts/2026-06-13-payment-retry-processor/plans/retry.1-plan.md`.

**Pipeline state has not been updated, and no timing record was appended.** When saving the plan, apply this to the retry.1 entry in `.github/pipeline-state.json`, following the skill's fetch-from-master write procedure. Set `updatedAt` to the time of the write, and leave the feature-level `updatedAt` unchanged.

```json
{
  "stage": "implementation-plan",
  "health": "green",
  "tasks": [
    { "id": "task-1", "name": "Classify retryable codes", "tddState": "not-started", "file": "artefacts/2026-06-13-payment-retry-processor/plans/retry.1-plan.md" },
    { "id": "task-2", "name": "Classify permanent codes", "tddState": "not-started", "file": "artefacts/2026-06-13-payment-retry-processor/plans/retry.1-plan.md" },
    { "id": "task-3", "name": "Warn on unknown codes", "tddState": "not-started", "file": "artefacts/2026-06-13-payment-retry-processor/plans/retry.1-plan.md" }
  ]
}
```

Also recompute the parent epic's `status`, which should be `in-progress`.

**Next step:** I chose option 1, `/subagent-execution`, if subagents are available. Otherwise, work through the tasks with `/tdd`.