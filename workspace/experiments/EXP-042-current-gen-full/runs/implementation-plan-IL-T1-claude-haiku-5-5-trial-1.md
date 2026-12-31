Save path: artefacts/2026-06-13-payment-retry-processor/plans/retry.1-plan.md

I can't write files or run commands in this environment, so the plan is below in full. Save it to that path. The `pipeline-state.json` update is also not done, because it requires file and git access I don't have. It needs to be run from a session that can write to the project repo.

# Implementation Plan: retry.1 — Classify and route failed payments

**Feature:** 2026-06-13-payment-retry-processor
**Story:** retry.1
**Branch:** `feature/retry.1`
**Test command:** `npm test` (Jest)
**Oversight:** Low

## File map

| Action | Path | Responsibility |
|--------|------|----------------|
| Create | `tests/payments/failure-classifier.test.js` | Tests for AC1–AC3 |
| Create | `src/payments/failure-classifier.js` | Pure `classifyFailure(payment)` function |

No existing files are modified. `src/payments/queue.js` is imported for the `QUEUE_STATUS` constants only. The classifier is not wired into the queue in this story.

## Task 1: AC1 — retryable codes map to `retryable` with `retryCount: 0`

**Files:** Create `tests/payments/failure-classifier.test.js`, create `src/payments/failure-classifier.js`

**Step 1: Write the failing test (RED)**

Create `tests/payments/failure-classifier.test.js`:

```js
'use strict';

const { classifyFailure } = require('../../src/payments/failure-classifier');

describe('classifyFailure', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('AC1: retryable codes', () => {
    test('TIMEOUT maps to retryable with retryCount 0', () => {
      expect(classifyFailure({ failureCode: 'TIMEOUT' })).toMatchObject({
        status: 'retryable',
        retryCount: 0,
      });
    });

    test('ISSUER_TEMP_UNAVAIL maps to retryable with retryCount 0', () => {
      expect(classifyFailure({ failureCode: 'ISSUER_TEMP_UNAVAIL' })).toMatchObject({
        status: 'retryable',
        retryCount: 0,
      });
    });
  });
});
```

Run:

```
npm test -- tests/payments/failure-classifier.test.js
```

Expected output: the suite fails to run because the module does not exist yet. Jest reports something like:

```
Cannot find module '../../src/payments/failure-classifier' from 'failure-classifier.test.js'
Test Suites: 1 failed, 1 total
```

**Step 2: Write the minimal implementation (GREEN)**

Create `src/payments/failure-classifier.js`:

```js
'use strict';

const { QUEUE_STATUS } = require('./queue');

const RETRYABLE_CODES = new Set(['TIMEOUT', 'ISSUER_TEMP_UNAVAIL']);

function classifyFailure(payment) {
  if (RETRYABLE_CODES.has(payment.failureCode)) {
    return { ...payment, status: QUEUE_STATUS.RETRYABLE, retryCount: 0 };
  }
  return { ...payment, status: QUEUE_STATUS.PERMANENT };
}

module.exports = { classifyFailure };
```

Run:

```
npm test -- tests/payments/failure-classifier.test.js
```

Expected output:

```
Tests:       2 passed, 2 total
```

**Step 3: Commit**

```
git add src/payments/failure-classifier.js tests/payments/failure-classifier.test.js
git commit -m "Add failure classifier for retryable codes"
```

## Task 2: AC2 — permanent codes map to `permanent`

**Files:** Modify `tests/payments/failure-classifier.test.js`, modify `src/payments/failure-classifier.js`

**Step 1: Write the tests (RED target)**

Add this block inside the top-level `describe`, after the AC1 block:

```js
  describe('AC2: permanent codes', () => {
    test.each(['INSUFFICIENT_FUNDS', 'CARD_BLOCKED', 'FRAUD_DECLINE'])(
      '%s maps to permanent',
      (code) => {
        expect(classifyFailure({ failureCode: code })).toMatchObject({
          status: 'permanent',
        });
      }
    );
  });
```

Run:

```
npm test -- tests/payments/failure-classifier.test.js
```

Expected output: all 5 tests pass. This is an honest note, not a skipped step. The fallback from Task 1 already returns `permanent` for these codes, so this task locks in the behaviour and makes the permanent set explicit. It does not create a new failure.

```
Tests:       5 passed, 5 total
```

**Step 2: Make the permanent set explicit (GREEN)**

In `src/payments/failure-classifier.js`, add the permanent set and check it before the fallback. Replace the file contents with:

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
  return { ...payment, status: QUEUE_STATUS.PERMANENT };
}

module.exports = { classifyFailure };
```

Run:

```
npm test -- tests/payments/failure-classifier.test.js
```

Expected output:

```
Tests:       5 passed, 5 total
```

**Step 3: Commit**

```
git add src/payments/failure-classifier.js tests/payments/failure-classifier.test.js
git commit -m "Lock in permanent failure classification"
```

## Task 3: AC3 — unknown codes map to `permanent` and emit `console.warn`

**Files:** Modify `tests/payments/failure-classifier.test.js`, modify `src/payments/failure-classifier.js`

**Step 1: Write the failing tests (RED)**

Add this block inside the top-level `describe`, after the AC2 block:

```js
  describe('AC3: unknown codes', () => {
    test('unknown code maps to permanent', () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      expect(classifyFailure({ failureCode: 'MYSTERY_CODE' })).toMatchObject({
        status: 'permanent',
      });
    });

    test('unknown code emits console.warn with the code string', () => {
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      classifyFailure({ failureCode: 'MYSTERY_CODE' });
      expect(warnSpy).toHaveBeenCalledWith('MYSTERY_CODE');
    });
  });
```

Run:

```
npm test -- tests/payments/failure-classifier.test.js
```

Expected output: the first AC3 test passes already because of the fallback. The second fails because `console.warn` is never called:

```
Expected: "MYSTERY_CODE"
Number of calls: 0
Tests:       1 failed, 6 passed, 7 total
```

**Step 2: Add the warning (GREEN)**

Replace `src/payments/failure-classifier.js` with the final version:

```js
'use strict';

const { QUEUE_STATUS } = require('./queue');

const RETRYABLE_CODES = new Set(['TIMEOUT', 'ISSUER_TEMP_UNAVAIL']);
const PERMANENT_CODES = new Set(['INSUFFICIENT_FUNDS', 'CARD_BLOCKED', 'FRAUD_DECLINE']);

function classifyFailure(payment) {
  const code = payment.failureCode;

  if (RETRYABLE_CODES.has(code)) {
    return { ...payment, status: QUEUE_STATUS.RETRYABLE, retryCount: 0 };
  }

  if (!PERMANENT_CODES.has(code)) {
    console.warn(code);
  }

  return { ...payment, status: QUEUE_STATUS.PERMANENT };
}

module.exports = { classifyFailure };
```

Run:

```
npm test -- tests/payments/failure-classifier.test.js
```

Expected output:

```
Tests:       7 passed, 7 total
```

**Step 3: Commit**

```
git add src/payments/failure-classifier.js tests/payments/failure-classifier.test.js
git commit -m "Warn on unknown payment failure codes"
```

## Final verification

Run the full suite to confirm nothing else broke:

```
npm test
```

Expected output: all existing tests plus the 7 new ones pass, with no failures.

## Self-review

- [x] Exact file paths, no placeholders
- [x] Complete code for every implementation step
- [x] Failing test written before each implementation step
- [x] Expected output for every run command
- [x] Commit messages in imperative mood
- [x] Scope limited to AC1–AC3: no backoff, no queue persistence changes, no external calls
- [x] Every AC from the test plan (T1–T7) is covered by a task

**Coverage:** AC1 → T1, T2 (Task 1). AC2 → T3–T5 (Task 2). AC3 → T6, T7 (Task 3).

**Caveat on Task 2:** its RED step does not fail. The AC2 behaviour already holds from Task 1's fallback, so the task tightens the implementation rather than fixing a failure. This is the one place the plan departs from strict red-first, and it is flagged here rather than hidden.