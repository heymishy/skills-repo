Save path: artefacts/2026-06-13-payment-retry-processor/plans/retry.1-plan.md

> **Not saved yet:** I have no file or command tools in this run, so the plan, pipeline state and timing record have not been written. No tests have been run, and the outputs below are expected results.

**Loaded:** retry.1: Classify and route failed payments
ACs: 3 | Tests: 7 | Arch constraints: none (stateless pure function, no external dependencies)

**Choices made without confirmation**
- **File map:** accepted as "looks good", since it matches the DoR touch points.
- **Next step:** option 1, /subagent-execution, with tasks run in sequence because they share the same two files.
- **Not supplied, assumed present and passed:** the worktree, the AC verification script and the plan template. With no `.github/context.yml` values provided, I used canonical names.

---

# Implementation Plan: retry.1 — Classify and route failed payments

**Story ID:** retry.1
**Feature:** 2026-06-13-payment-retry-processor
**Branch:** `feature/retry.1`
**Oversight:** Low
**Test command:** `npm test`

**Goal:** Implement `classifyFailure(payment)`, which maps payment failure codes to retryable or permanent status.

## File map

| Action | File | Responsibility |
|---|---|---|
| Create | `src/payments/failure-classifier.js` | Classify one failed payment by `failureCode` |
| Create | `tests/payments/failure-classifier.test.js` | Tests T1–T7 |
| Read only | `src/payments/queue.js` | Source of `QUEUE_STATUS`; do not modify |

## Implementation notes

- **Keep all payment fields.** `FailedPaymentsQueue.processNext` replaces the queue entry with the classifier's return value, so any dropped field is lost. Return a copy using `{ ...payment }`, and do not mutate the input.
- **Exact assertions.** Tests use `toEqual` with `failureCode` included, which proves that the original field survives. The test plan's shorter expected objects show only the fields being set.
- **Status values.** Import `QUEUE_STATUS` from the existing internal module. Tests assert literal strings so that a changed constant is caught.
- **Jest is assumed.** The test plan uses `jest.spyOn`, so the commands assume `npm test` runs Jest. If it doesn't, stop and report it; changing test tooling is out of scope.

## AC coverage

| AC | Task | Tests |
|---|---|---|
| AC1 | Task 1 | T1, T2 |
| AC2 | Task 2 | T3, T4, T5 |
| AC3 | Task 3 | T6, T7 |

---

## Task 1: Classify retryable codes (AC1)

**Model class:** fast/cheap
**Files:** create `tests/payments/failure-classifier.test.js`, then `src/payments/failure-classifier.js`

### Step 1: Write the failing tests (RED)

Create `tests/payments/failure-classifier.test.js`:

```js
'use strict';

const { classifyFailure } = require('../../src/payments/failure-classifier');

describe('AC1: retryable failure codes', () => {
  test('T1: TIMEOUT maps to retryable with retryCount 0', () => {
    expect(classifyFailure({ failureCode: 'TIMEOUT' })).toEqual({
      failureCode: 'TIMEOUT',
      status: 'retryable',
      retryCount: 0,
    });
  });

  test('T2: ISSUER_TEMP_UNAVAIL maps to retryable with retryCount 0', () => {
    expect(classifyFailure({ failureCode: 'ISSUER_TEMP_UNAVAIL' })).toEqual({
      failureCode: 'ISSUER_TEMP_UNAVAIL',
      status: 'retryable',
      retryCount: 0,
    });
  });
});
```

### Step 2: Run the tests and confirm they fail

```bash
npm test -- tests/payments/failure-classifier.test.js
```

Expected:

```text
FAIL tests/payments/failure-classifier.test.js
  ● Test suite failed to run
    Cannot find module '../../src/payments/failure-classifier' from 'tests/payments/failure-classifier.test.js'
Test Suites: 1 failed, 1 total
Tests:       0 total
```

### Step 3: Write the minimum implementation (GREEN)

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

The final `return` is temporary. Tasks 2 and 3 replace it, each driven by failing tests.

### Step 4: Run the tests and confirm they pass

```bash
npm test -- tests/payments/failure-classifier.test.js
```

Expected:

```text
PASS tests/payments/failure-classifier.test.js
Test Suites: 1 passed, 1 total
Tests:       2 passed, 2 total
```

### Step 5: Commit

```bash
git add src/payments/failure-classifier.js tests/payments/failure-classifier.test.js
git commit -m "Classify retryable payment failure codes (retry.1 AC1)"
```

---

## Task 2: Classify permanent codes (AC2)

**Model class:** fast/cheap
**Files:** modify `tests/payments/failure-classifier.test.js`, then `src/payments/failure-classifier.js`

### Step 1: Write the failing tests (RED)

Append to `tests/payments/failure-classifier.test.js`:

```js
describe('AC2: permanent failure codes', () => {
  test('T3: INSUFFICIENT_FUNDS maps to permanent', () => {
    expect(classifyFailure({ failureCode: 'INSUFFICIENT_FUNDS' })).toEqual({
      failureCode: 'INSUFFICIENT_FUNDS',
      status: 'permanent',
    });
  });

  test('T4: CARD_BLOCKED maps to permanent', () => {
    expect(classifyFailure({ failureCode: 'CARD_BLOCKED' })).toEqual({
      failureCode: 'CARD_BLOCKED',
      status: 'permanent',
    });
  });

  test('T5: FRAUD_DECLINE maps to permanent', () => {
    expect(classifyFailure({ failureCode: 'FRAUD_DECLINE' })).toEqual({
      failureCode: 'FRAUD_DECLINE',
      status: 'permanent',
    });
  });
});
```

### Step 2: Run the tests and confirm they fail

```bash
npm test -- tests/payments/failure-classifier.test.js
```

Expected: T3–T5 fail because `status` is missing from the result.

```text
FAIL tests/payments/failure-classifier.test.js
Test Suites: 1 failed, 1 total
Tests:       3 failed, 2 passed, 5 total
```

### Step 3: Write the minimum implementation (GREEN)

Replace `src/payments/failure-classifier.js` with:

```js
'use strict';

const { QUEUE_STATUS } = require('./queue');

const RETRYABLE_CODES = new Set(['TIMEOUT', 'ISSUER_TEMP_UNAVAIL']);
const PERMANENT_CODES = new Set(['INSUFFICIENT_FUNDS', 'CARD_BLOCKED', 'FRAUD_DECLINE']);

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

### Step 4: Run the tests and confirm they pass

```bash
npm test -- tests/payments/failure-classifier.test.js
```

Expected:

```text
PASS tests/payments/failure-classifier.test.js
Test Suites: 1 passed, 1 total
Tests:       5 passed, 5 total
```

### Step 5: Commit

```bash
git add src/payments/failure-classifier.js tests/payments/failure-classifier.test.js
git commit -m "Classify permanent payment failure codes (retry.1 AC2)"
```

---

## Task 3: Handle unknown codes with a warning (AC3)

**Model class:** fast/cheap
**Files:** modify `tests/payments/failure-classifier.test.js`, then `src/payments/failure-classifier.js`

### Step 1: Write the failing tests (RED)

Append to `tests/payments/failure-classifier.test.js`:

```js
describe('AC3: unknown failure codes', () => {
  let warnSpy;

  beforeEach(() => {
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  test('T6: unknown code maps to permanent', () => {
    expect(classifyFailure({ failureCode: 'MYSTERY_CODE' })).toEqual({
      failureCode: 'MYSTERY_CODE',
      status: 'permanent',
    });
  });

  test('T7: unknown code emits console.warn with the code', () => {
    classifyFailure({ failureCode: 'MYSTERY_CODE' });

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith('MYSTERY_CODE');
  });
});
```

### Step 2: Run the tests and confirm they fail

```bash
npm test -- tests/payments/failure-classifier.test.js
```

Expected: T6 fails because `status` is missing, and T7 fails because `console.warn` was called 0 times.

```text
FAIL tests/payments/failure-classifier.test.js
Test Suites: 1 failed, 1 total
Tests:       2 failed, 5 passed, 7 total
```

### Step 3: Write the minimum implementation (GREEN)

Replace `src/payments/failure-classifier.js` with:

```js
'use strict';

const { QUEUE_STATUS } = require('./queue');

const RETRYABLE_CODES = new Set(['TIMEOUT', 'ISSUER_TEMP_UNAVAIL']);
const PERMANENT_CODES = new Set(['INSUFFICIENT_FUNDS', 'CARD_BLOCKED', 'FRAUD_DECLINE']);

function classifyFailure(payment) {
  if (RETRYABLE_CODES.has(payment.failureCode)) {
    return { ...payment, status: QUEUE_STATUS.RETRYABLE, retryCount: 0 };
  }

  if (!PERMANENT_CODES.has(payment.failureCode)) {
    console.warn(payment.failureCode);
  }

  return { ...payment, status: QUEUE_STATUS.PERMANENT };
}

module.exports = { classifyFailure };
```

### Step 4: Run the tests and confirm they pass

```bash
npm test -- tests/payments/failure-classifier.test.js
```

Expected:

```text
PASS tests/payments/failure-classifier.test.js
Test Suites: 1 passed, 1 total
Tests:       7 passed, 7 total
```

### Step 5: Run the full suite

```bash
npm test
```

Expected: exit code 0 and no failed suites. The new file contributes 7 passing tests; the overall total depends on the existing suite.

### Step 6: Commit

```bash
git add src/payments/failure-classifier.js tests/payments/failure-classifier.test.js
git commit -m "Treat unknown failure codes as permanent and warn (retry.1 AC3)"
```

---

## Out of scope

Do not add retry scheduling, exponential backoff, circuit breakers, queue persistence changes, a merchant dashboard, fraud screening, upstream error handling, network calls or external integrations.

## Self-review

- [x] Exact file paths
- [x] Complete code in every implementation step
- [x] Failing tests precede implementation in every task
- [x] Expected output for every test command
- [x] Imperative commit messages
- [x] No scope beyond AC1–AC3

---

## Handoff

**Plan complete, but not saved:** 3 tasks, covering 3/3 ACs and 7/7 planned tests.

Before execution starts:

1. **Save the plan** to the path on the first line. The branch complete gate reads that file.
2. **Update `.github/pipeline-state.json`** using the skill's fetch-and-merge procedure. Merge these fields into the existing `retry.1` entry, and set its `updatedAt` to the time of writing:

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
         "name": "Handle unknown codes with a warning (AC3)",
         "tddState": "not-started",
         "file": "artefacts/2026-06-13-payment-retry-processor/plans/retry.1-plan.md"
       }
     ]
   }
   ```

   Set the parent epic to `in-progress`, and leave the feature-level `updatedAt` unchanged.
3. **Timing record:** none was appended to `.github/pipeline-timings.jsonl`. I couldn't capture a real `startedAt`, so I haven't supplied one. This does not block the plan.

**Next step:** run /subagent-execution, starting with Task 1.