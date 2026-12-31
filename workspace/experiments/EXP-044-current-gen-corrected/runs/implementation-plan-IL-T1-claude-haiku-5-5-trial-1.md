Save path: artefacts/2026-06-13-payment-retry-processor/plans/retry.1-plan.md

# Implementation Plan: retry.1 - Classify and route failed payments

**Feature:** 2026-06-13-payment-retry-processor
**Story:** retry.1
**Branch:** `feature/retry.1`
**Test command:** `npm test`
**Oversight:** Low
**Routing:** all tasks `balanced` (small, single-file logic)

**Assumption:** the project uses Jest (the test plan calls for `jest.spyOn`) and `npm test` runs it. If not, adjust the test runner and expected-output lines.

## File map

| Action | Path | Responsibility |
|--------|------|----------------|
| Create | `tests/payments/failure-classifier.test.js` | Tests for AC1-AC3 (T1-T7) |
| Create | `src/payments/failure-classifier.js` | Pure `classifyFailure(payment)` function |
| Read only | `src/payments/queue.js` | Supplies `QUEUE_STATUS` constants. Do not modify. |

Test file mirrors source file. The classifier uses `QUEUE_STATUS` from the existing queue module so its status strings match what `processNext` and the queue getters expect.

---

## Task 1: Write failing tests for AC1, AC2, AC3 (RED)

**ACs:** AC1, AC2, AC3
**Files:** Create `tests/payments/failure-classifier.test.js`

Write all seven tests before any implementation exists.

```js
'use strict';

const { classifyFailure } = require('../../src/payments/failure-classifier');

afterEach(() => {
  jest.restoreAllMocks();
});

describe('classifyFailure: retryable codes (AC1)', () => {
  test('T1: TIMEOUT maps to retryable with retryCount 0', () => {
    const result = classifyFailure({ failureCode: 'TIMEOUT' });
    expect(result).toMatchObject({ status: 'retryable', retryCount: 0 });
  });

  test('T2: ISSUER_TEMP_UNAVAIL maps to retryable with retryCount 0', () => {
    const result = classifyFailure({ failureCode: 'ISSUER_TEMP_UNAVAIL' });
    expect(result).toMatchObject({ status: 'retryable', retryCount: 0 });
  });
});

describe('classifyFailure: permanent codes (AC2)', () => {
  test('T3: INSUFFICIENT_FUNDS maps to permanent', () => {
    const result = classifyFailure({ failureCode: 'INSUFFICIENT_FUNDS' });
    expect(result).toMatchObject({ status: 'permanent' });
  });

  test('T4: CARD_BLOCKED maps to permanent', () => {
    const result = classifyFailure({ failureCode: 'CARD_BLOCKED' });
    expect(result).toMatchObject({ status: 'permanent' });
  });

  test('T5: FRAUD_DECLINE maps to permanent', () => {
    const result = classifyFailure({ failureCode: 'FRAUD_DECLINE' });
    expect(result).toMatchObject({ status: 'permanent' });
  });
});

describe('classifyFailure: unknown codes (AC3)', () => {
  test('T6: unknown code maps to permanent', () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const result = classifyFailure({ failureCode: 'WEIRD_CODE' });
    expect(result).toMatchObject({ status: 'permanent' });
  });

  test('T7: unknown code emits console.warn with the code string', () => {
    const spy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    classifyFailure({ failureCode: 'WEIRD_CODE' });
    expect(spy).toHaveBeenCalledWith('WEIRD_CODE');
  });
});
```

**Run:** `npm test -- tests/payments/failure-classifier.test.js`

**Expected output (RED):**
```
FAIL tests/payments/failure-classifier.test.js
  ● Test suite failed to run
    Cannot find module '../../src/payments/failure-classifier' from 'failure-classifier.test.js'
Test Suites: 1 failed, 1 total
Tests:       0 total
```

The failure is the missing module. Do not proceed until this output appears.

**Commit (after Task 2 GREEN, together with implementation):** see Task 2.

---

## Task 2: Implement `classifyFailure` (GREEN)

**ACs:** AC1, AC2, AC3
**Files:** Create `src/payments/failure-classifier.js`

```js
'use strict';

const { QUEUE_STATUS } = require('./queue');

const RETRYABLE_CODES = new Set(['TIMEOUT', 'ISSUER_TEMP_UNAVAIL']);
const PERMANENT_CODES = new Set(['INSUFFICIENT_FUNDS', 'CARD_BLOCKED', 'FRAUD_DECLINE']);

/**
 * Classify a failed payment as retryable or permanent based on failureCode.
 * Pure function: returns a new object and does not mutate the input.
 * Unknown codes are treated as permanent and produce a console.warn.
 */
function classifyFailure(payment) {
  const code = payment.failureCode;

  if (RETRYABLE_CODES.has(code)) {
    return { ...payment, status: QUEUE_STATUS.RETRYABLE, retryCount: 0 };
  }

  if (PERMANENT_CODES.has(code)) {
    return { ...payment, status: QUEUE_STATUS.PERMANENT };
  }

  console.warn(code);
  return { ...payment, status: QUEUE_STATUS.PERMANENT };
}

module.exports = { classifyFailure, RETRYABLE_CODES, PERMANENT_CODES };
```

**Run:** `npm test -- tests/payments/failure-classifier.test.js`

**Expected output (GREEN):**
```
PASS tests/payments/failure-classifier.test.js
Test Suites: 1 passed, 1 total
Tests:       7 passed, 7 total
```

**Run full suite:** `npm test`

**Expected output:** all existing suites still pass, with no new failures. The existing `queue.js` is unchanged.

**Commit:**
```
git add src/payments/failure-classifier.js tests/payments/failure-classifier.test.js
git commit -m "Add classifyFailure to route failed payments by failure code"
```

---

## Task 3: Verify queue integration and scope (no new code)

**ACs:** AC1-AC3 (integration check)
**Files:** none changed

Confirm the classifier works with `FailedPaymentsQueue.processNext` without modifying the queue. Run this as an ad hoc check outside the repo or in a scratch file that is not committed:

```
node -e "
const { FailedPaymentsQueue } = require('./src/payments/queue');
const { classifyFailure } = require('./src/payments/failure-classifier');
const q = new FailedPaymentsQueue();
q.enqueue({ id: 1, failureCode: 'TIMEOUT' });
q.enqueue({ id: 2, failureCode: 'CARD_BLOCKED' });
q.processNext(classifyFailure);
q.processNext(classifyFailure);
console.log(q.getRetryQueue().length, q.getManualReviewQueue().length);
"
```

**Expected output:**
```
1 1
```

**Scope check:** confirm no changes to `src/payments/queue.js`, no retry scheduling, no backoff, no network calls:

`git diff --name-only master` should list only the two created files.

---

## Self-review

- [x] Exact file paths, no placeholders
- [x] Complete code for test and implementation
- [x] Tests (Task 1) appear before implementation (Task 2)
- [x] Expected output given for every run command
- [x] Commit message in imperative mood
- [x] No scope beyond AC1-AC3 (no backoff, scheduling, queue changes)
- [x] All seven test plan items (T1-T7) covered

---

**Status of this run:** I could not write the file to `artefacts/2026-06-13-payment-retry-processor/plans/retry.1-plan.md` or update `.github/pipeline-state.json`, because I have no file-write or command tools in this session. The complete plan content is above; save it to the path shown. The pipeline-state update (stage `implementation-plan`, health `green`, and the three tasks listed with `tddState: "not-started"`) also still needs to be run, using the fetch-from-master procedure in the skill.