Save path: artefacts/2026-06-13-payment-retry-processor/plans/retry.1-plan.md

# Implementation Plan: retry.1, Classify and route failed payments

**Feature:** 2026-06-13-payment-retry-processor
**Story:** retry.1
**Branch:** `feature/retry.1`
**Oversight:** Low
**Test command:** `npm test`

**Loaded:** Classify and route failed payments
ACs: 3 | Tests: 7 (T1–T7) | Arch constraints: none (stateless pure function, no external dependencies)

**Goal:** Implement `classifyFailure(payment)`, which maps failure codes to retryable or permanent status.

**Scope boundary:** No retry scheduling, exponential backoff, queue persistence changes or external integrations.

## File map

| Action | Path | Responsibility |
|--------|------|----------------|
| Create | `tests/payments/failure-classifier.test.js` | T1–T7 |
| Create | `src/payments/failure-classifier.js` | `classifyFailure` and the code sets |
| Read only | `src/payments/queue.js` | Source of `QUEUE_STATUS`, not modified |

File map decision: **looks good** (my recommended option, as this run can't take replies).

## Integration notes

- `FailedPaymentsQueue.processNext` **replaces** the queue entry with the classifier's return value. The classifier must therefore return the whole payment, not only `status` and `retryCount`, or payment data is lost. T1 checks this.
- The function returns a copy and does not mutate its input.
- Status strings come from `QUEUE_STATUS`, so the classifier and queue filters stay consistent. This is an internal import, not an external dependency.
- The commands assume `npm test` runs Jest, as the test plan's use of `jest.spyOn` implies.

---

## Task 1: Classify retryable codes (AC1; T1, T2)

**Model class:** fast/cheap

**Files:**
- Create: `tests/payments/failure-classifier.test.js`
- Create: `src/payments/failure-classifier.js`

**Step 1: Write the failing test (RED)**

`tests/payments/failure-classifier.test.js`:

```js
'use strict';

const { classifyFailure } = require('../../src/payments/failure-classifier');

describe('classifyFailure', () => {
  test('T1: TIMEOUT is retryable with retryCount 0 and keeps payment fields', () => {
    const payment = { id: 'pay-1', failureCode: 'TIMEOUT' };

    const result = classifyFailure(payment);

    expect(result).toEqual({
      id: 'pay-1',
      failureCode: 'TIMEOUT',
      status: 'retryable',
      retryCount: 0,
    });
    expect(payment).toEqual({ id: 'pay-1', failureCode: 'TIMEOUT' });
  });

  test('T2: ISSUER_TEMP_UNAVAIL is retryable with retryCount 0', () => {
    const result = classifyFailure({ failureCode: 'ISSUER_TEMP_UNAVAIL' });

    expect(result).toMatchObject({ status: 'retryable', retryCount: 0 });
  });
});
```

**Step 2: Run the test and confirm it fails**

```bash
npm test -- tests/payments/failure-classifier.test.js
```

Expected:

```
Cannot find module '../../src/payments/failure-classifier' from 'tests/payments/failure-classifier.test.js'
Test Suites: 1 failed, 1 total
Tests:       0 total
```

**Step 3: Write the implementation (GREEN)**

`src/payments/failure-classifier.js`:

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

**Step 4: Run the test and confirm it passes**

```bash
npm test -- tests/payments/failure-classifier.test.js
```

Expected:

```
Test Suites: 1 passed, 1 total
Tests:       2 passed, 2 total
```

**Step 5: Commit**

```bash
git add tests/payments/failure-classifier.test.js src/payments/failure-classifier.js
git commit -m "Classify retryable payment failures (retry.1)"
```

---

## Task 2: Classify permanent codes (AC2; T3, T4, T5)

**Model class:** fast/cheap

**Files:**
- Modify: `tests/payments/failure-classifier.test.js`
- Modify: `src/payments/failure-classifier.js`

**Step 1: Write the failing tests (RED)**

In `tests/payments/failure-classifier.test.js`, add this inside the `describe` block, after T2. The no-warning assertion guards against known permanent codes being treated as unknown.

```js
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test.each([
    ['T3', 'INSUFFICIENT_FUNDS'],
    ['T4', 'CARD_BLOCKED'],
    ['T5', 'FRAUD_DECLINE'],
  ])('%s: %s is permanent and does not warn', (_id, failureCode) => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const result = classifyFailure({ failureCode });

    expect(result).toMatchObject({ status: 'permanent' });
    expect(warn).not.toHaveBeenCalled();
  });
```

**Step 2: Run the tests and confirm the new ones fail**

```bash
npm test -- tests/payments/failure-classifier.test.js
```

Expected: T3–T5 fail because `status` is missing from the returned object.

```
Tests:       3 failed, 2 passed, 5 total
```

**Step 3: Write the implementation (GREEN)**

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

**Step 4: Run the tests and confirm they pass**

```bash
npm test -- tests/payments/failure-classifier.test.js
```

Expected:

```
Test Suites: 1 passed, 1 total
Tests:       5 passed, 5 total
```

**Step 5: Commit**

```bash
git add tests/payments/failure-classifier.test.js src/payments/failure-classifier.js
git commit -m "Classify permanent payment failures (retry.1)"
```

---

## Task 3: Route unknown codes to permanent with a warning (AC3; T6, T7)

**Model class:** fast/cheap

**Files:**
- Modify: `tests/payments/failure-classifier.test.js`
- Modify: `src/payments/failure-classifier.js`

**Step 1: Write the failing tests (RED)**

In `tests/payments/failure-classifier.test.js`, add this inside the `describe` block, after the `test.each`:

```js
  test('T6: unknown code is permanent', () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});

    const result = classifyFailure({ failureCode: 'SOMETHING_NEW' });

    expect(result).toMatchObject({ status: 'permanent' });
  });

  test('T7: unknown code emits console.warn with the code', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    classifyFailure({ failureCode: 'SOMETHING_NEW' });

    expect(warn).toHaveBeenCalledWith('SOMETHING_NEW');
  });
```

**Step 2: Run the tests and confirm the new ones fail**

```bash
npm test -- tests/payments/failure-classifier.test.js
```

Expected: T6 fails on the missing `status`, and T7 fails with `Number of calls: 0`.

```
Tests:       2 failed, 5 passed, 7 total
```

**Step 3: Write the implementation (GREEN)**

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

**Step 4: Run the tests, then the full suite**

```bash
npm test -- tests/payments/failure-classifier.test.js
```

Expected:

```
Test Suites: 1 passed, 1 total
Tests:       7 passed, 7 total
```

```bash
npm test
```

Expected: every suite passes with 0 failures.

**Step 5: Commit**

```bash
git add tests/payments/failure-classifier.test.js src/payments/failure-classifier.js
git commit -m "Route unknown failure codes to manual review with a warning (retry.1)"
```

---

## Self-review

| Check | Task 1 | Task 2 | Task 3 |
|-------|--------|--------|--------|
| Exact file paths | ✅ | ✅ | ✅ |
| Complete code | ✅ | ✅ | ✅ |
| Failing test before implementation | ✅ | ✅ | ✅ |
| Expected output for every run command | ✅ | ✅ | ✅ |
| Imperative commit message | ✅ | ✅ | ✅ |
| No scope beyond the AC | ✅ | ✅ | ✅ |

**AC coverage:** 3/3. **Test coverage:** T1–T7.

---

## Handoff status

**The plan has not been saved to disk.** I have no file or command tools in this run, so save the content above to the path on the first line. None of the tests or commands have been run, so the expected outputs are predictions.

**Pipeline state has not been updated**, and no timing record was appended to `.github/pipeline-timings.jsonl`. When writing `.github/pipeline-state.json`, follow the skill's fetch-and-merge procedure. For story `retry.1`, set `stage: "implementation-plan"`, `health: "green"`, `updatedAt` to the time of the write, and:

```json
"tasks": [
  { "id": "task-1", "name": "Classify retryable codes", "tddState": "not-started", "file": "artefacts/2026-06-13-payment-retry-processor/plans/retry.1-plan.md" },
  { "id": "task-2", "name": "Classify permanent codes", "tddState": "not-started", "file": "artefacts/2026-06-13-payment-retry-processor/plans/retry.1-plan.md" },
  { "id": "task-3", "name": "Route unknown codes with warning", "tddState": "not-started", "file": "artefacts/2026-06-13-payment-retry-processor/plans/retry.1-plan.md" }
]
```

Then recompute the parent epic's status (`in-progress`) without changing the feature-level `updatedAt`.

**Next step:** option 1, run `/subagent-execution` (recommended). If subagents aren't available, use `/tdd` task by task.