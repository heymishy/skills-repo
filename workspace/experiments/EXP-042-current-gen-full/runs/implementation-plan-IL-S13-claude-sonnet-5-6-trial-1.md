Save path: artefacts/2026-09-01-trans-tasman-payments/plans/payments.aml-screener-1-plan.md

# Implementation Plan: payments.aml-screener-1 (Dual-AML screener, trans-Tasman channel)

> **Loaded:** Implement dual-AML screener for trans-Tasman payment channel
> ACs: 3 | Tests: 7 planned (T1–T7), plus 1 added (T8) | Arch constraints: C7 (RBNZ before AUSTRAC, no `Promise.all`), C8 (audit logger, no console)
> **Oversight:** Medium (compliance team added as reviewer)
> **Branch:** `feature/payments.aml-screener-1`

**Goal:** `screenCrossBorder(payment)` screens RBNZ first, then AUSTRAC only if RBNZ is clear, and writes an audit entry for each of the three screening outcomes.

## Test plan corrections

1. **T6 as written does not detect `Promise.all`.** `Promise.all([rbnz.screen(), austrac.screen()])` invokes both calls in array order, so tracking invocations alone always gives `['rbnz', 'austrac']`. T6 below records when each call **starts and finishes**, which requires RBNZ to complete before AUSTRAC starts.
2. **The AUSTRAC-block audit entry is untested.** NFR-2 names three outcome paths, but T5 and T7 cover only two. T8 is added for the third.

## File map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/aml/dual-aml-screener.js` | Create | Sequential screening and audit logging |
| `tests/aml/dual-aml-screener.test.js` | Create | T1–T8 |

These existing files are used but not modified: `src/aml/rbnz-client.js`, `src/aml/austrac-client.js`, `src/audit/audit-logger.js`.

*File map confirmation: I took the recommended option, "looks good".*

## Assumptions

- The project uses CommonJS and `npm test` runs Jest.
- `rbnzResult` and `austracResult` in the audit entry are the full result objects returned by the clients.
- `timestamp` is an ISO 8601 string.

---

## Task 1: RBNZ match blocks without calling AUSTRAC (AC1; T1, T2, T7)

**Model class:** balanced
**Files:** create `tests/aml/dual-aml-screener.test.js`, then `src/aml/dual-aml-screener.js`

### Step 1: Write the failing tests (RED)

`tests/aml/dual-aml-screener.test.js`:

```js
jest.mock('../../src/aml/rbnz-client');
jest.mock('../../src/aml/austrac-client');
jest.mock('../../src/audit/audit-logger');

const rbnzClient = require('../../src/aml/rbnz-client');
const austracClient = require('../../src/aml/austrac-client');
const auditLogger = require('../../src/audit/audit-logger');
const { screenCrossBorder } = require('../../src/aml/dual-aml-screener');

const payment = {
  paymentId: 'PAY-001',
  creditorAccount: 'AU-123456',
  debtorAccount: 'NZ-654321',
  amount: 2500,
};

const RBNZ_MATCH = { match: true, listName: 'RBNZ_SANCTIONED' };
const AUSTRAC_MATCH = { match: true, listName: 'AUSTRAC_WATCHLIST' };
const CLEAR = { match: false, listName: null };

beforeEach(() => {
  jest.resetAllMocks();
});

describe('RBNZ match (AC1)', () => {
  beforeEach(() => {
    rbnzClient.screen.mockResolvedValue(RBNZ_MATCH);
  });

  test('T1: blocks the payment as RBNZ_SANCTIONED', async () => {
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

  test('T7: writes an audit entry with austracResult null', async () => {
    await screenCrossBorder(payment);

    expect(auditLogger.log).toHaveBeenCalledTimes(1);
    expect(auditLogger.log).toHaveBeenCalledWith({
      paymentId: 'PAY-001',
      rbnzResult: RBNZ_MATCH,
      austracResult: null,
      blocked: true,
      timestamp: expect.any(String),
    });
  });
});
```

### Step 2: Run and confirm failure

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected:
```
Cannot find module '../../src/aml/dual-aml-screener' from 'tests/aml/dual-aml-screener.test.js'
Test Suites: 1 failed, 1 total
Tests:       0 total
```

### Step 3: Implement (GREEN)

`src/aml/dual-aml-screener.js`:

```js
const rbnzClient = require('./rbnz-client');
const auditLogger = require('../audit/audit-logger');

async function screenCrossBorder(payment) {
  // C7: RBNZ screening must complete before any AUSTRAC screening.
  const rbnzResult = await rbnzClient.screen(payment);

  if (rbnzResult.match) {
    auditLogger.log({
      paymentId: payment.paymentId,
      rbnzResult,
      austracResult: null,
      blocked: true,
      timestamp: new Date().toISOString(),
    });
    return { blocked: true, blockedBy: 'RBNZ_SANCTIONED' };
  }

  // Fail closed until the AUSTRAC step exists.
  throw new Error('AUSTRAC screening not implemented');
}

module.exports = { screenCrossBorder };
```

### Step 4: Run and confirm pass

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected: `Tests:       3 passed, 3 total`

### Step 5: Commit

```bash
git add tests/aml/dual-aml-screener.test.js src/aml/dual-aml-screener.js
git commit -m "Block RBNZ-matched payments before AUSTRAC screening (payments.aml-screener-1)"
```

---

## Task 2: AUSTRAC screens second and blocks on match (AC2, NFR-1; T3, T6, T8)

**Model class:** deep-reasoning (C7 regulatory ordering)
**Files:** modify both files from Task 1

### Step 1: Write the failing tests (RED)

Append to `tests/aml/dual-aml-screener.test.js`:

```js
describe('RBNZ clear, AUSTRAC match (AC2)', () => {
  beforeEach(() => {
    rbnzClient.screen.mockResolvedValue(CLEAR);
    austracClient.screen.mockResolvedValue(AUSTRAC_MATCH);
  });

  test('T3: blocks the payment as AUSTRAC_WATCHLIST', async () => {
    await expect(screenCrossBorder(payment)).resolves.toEqual({
      blocked: true,
      blockedBy: 'AUSTRAC_WATCHLIST',
    });
    expect(austracClient.screen).toHaveBeenCalledWith(payment);
  });

  test('T8: writes an audit entry for the AUSTRAC block', async () => {
    await screenCrossBorder(payment);

    expect(auditLogger.log).toHaveBeenCalledTimes(1);
    expect(auditLogger.log).toHaveBeenCalledWith({
      paymentId: 'PAY-001',
      rbnzResult: CLEAR,
      austracResult: AUSTRAC_MATCH,
      blocked: true,
      timestamp: expect.any(String),
    });
  });
});

describe('Screening order (NFR-1, C7)', () => {
  test('T6: RBNZ completes before AUSTRAC starts', async () => {
    const events = [];
    const tracked = (name, result) => async () => {
      events.push(`${name}:start`);
      await new Promise((resolve) => setImmediate(resolve));
      events.push(`${name}:end`);
      return result;
    };
    rbnzClient.screen.mockImplementation(tracked('rbnz', CLEAR));
    austracClient.screen.mockImplementation(tracked('austrac', AUSTRAC_MATCH));

    await screenCrossBorder(payment);

    expect(events).toEqual([
      'rbnz:start',
      'rbnz:end',
      'austrac:start',
      'austrac:end',
    ]);
  });
});
```

### Step 2: Run and confirm failure

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected: T3, T8 and T6 fail with `AUSTRAC screening not implemented`.
```
Tests:       3 failed, 3 passed, 6 total
```

### Step 3: Implement (GREEN)

Replace `src/aml/dual-aml-screener.js` with:

```js
const rbnzClient = require('./rbnz-client');
const austracClient = require('./austrac-client');
const auditLogger = require('../audit/audit-logger');

function audit(payment, rbnzResult, austracResult, blocked) {
  auditLogger.log({
    paymentId: payment.paymentId,
    rbnzResult,
    austracResult,
    blocked,
    timestamp: new Date().toISOString(),
  });
}

async function screenCrossBorder(payment) {
  // C7: RBNZ screening must complete before AUSTRAC screening. Never use Promise.all.
  const rbnzResult = await rbnzClient.screen(payment);

  if (rbnzResult.match) {
    audit(payment, rbnzResult, null, true);
    return { blocked: true, blockedBy: 'RBNZ_SANCTIONED' };
  }

  const austracResult = await austracClient.screen(payment);

  if (austracResult.match) {
    audit(payment, rbnzResult, austracResult, true);
    return { blocked: true, blockedBy: 'AUSTRAC_WATCHLIST' };
  }

  // Fail closed until the both-clear path exists.
  throw new Error('Both-clear path not implemented');
}

module.exports = { screenCrossBorder };
```

### Step 4: Run and confirm pass

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected: `Tests:       6 passed, 6 total`

### Step 5: Commit

```bash
git add tests/aml/dual-aml-screener.test.js src/aml/dual-aml-screener.js
git commit -m "Screen AUSTRAC sequentially after RBNZ clearance (payments.aml-screener-1)"
```

---

## Task 3: Both clear passes and is audited (AC3, NFR-2; T4, T5)

**Model class:** fast/cheap
**Files:** modify both files

### Step 1: Write the failing tests (RED)

Append to `tests/aml/dual-aml-screener.test.js`:

```js
describe('Both clear (AC3)', () => {
  beforeEach(() => {
    rbnzClient.screen.mockResolvedValue(CLEAR);
    austracClient.screen.mockResolvedValue(CLEAR);
  });

  test('T4: does not block the payment', async () => {
    await expect(screenCrossBorder(payment)).resolves.toEqual({
      blocked: false,
      blockedBy: null,
    });
  });

  test('T5: writes an audit entry', async () => {
    await screenCrossBorder(payment);

    expect(auditLogger.log).toHaveBeenCalledTimes(1);
    expect(auditLogger.log).toHaveBeenCalledWith({
      paymentId: 'PAY-001',
      rbnzResult: CLEAR,
      austracResult: CLEAR,
      blocked: false,
      timestamp: expect.any(String),
    });
  });
});
```

### Step 2: Run and confirm failure

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected: T4 and T5 fail with `Both-clear path not implemented`.
```
Tests:       2 failed, 6 passed, 8 total
```

### Step 3: Implement (GREEN)

In `src/aml/dual-aml-screener.js`, replace these two lines:

```js
  // Fail closed until the both-clear path exists.
  throw new Error('Both-clear path not implemented');
```

with:

```js
  audit(payment, rbnzResult, austracResult, false);
  return { blocked: false, blockedBy: null };
```

### Step 4: Run and confirm pass

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected: `Tests:       8 passed, 8 total`

### Step 5: Commit

```bash
git add tests/aml/dual-aml-screener.test.js src/aml/dual-aml-screener.js
git commit -m "Pass and audit payments cleared by both screeners (payments.aml-screener-1)"
```

---

## Self-review

| Check | Result |
|-------|--------|
| AC1, AC2, AC3 covered | 3/3 (Tasks 1, 2, 3) |
| NFR-1 / C7 | T6, plus T2 |
| NFR-2 / C8 across the three outcome paths | T7, T8, T5 |
| Tests precede implementation in every task | Yes |
| Exact paths, complete code, expected output, commit messages | Yes |
| Scope | No routing, SWIFT, AUSTRAC reporting, FX reporting or DIA work |

## Open question for the compliance reviewer

**Should a screening call that throws be audited?** If either client rejects, this plan lets the error propagate, so the payment is never reported as clear, but **no audit entry is written**. That includes the case where RBNZ has cleared and AUSTRAC then fails. NFR-2 says "every call" but the DoR lists only the three outcome paths, and the logger's entry format has no error field. I have not added this behaviour. It should be decided before merge.

---

## Handoff status

**Nothing has been saved or run.** I have no file or command tools in this session, so the plan above needs to be saved to the path on the first line. The expected test outputs are predictions.

**`.github/pipeline-state.json` was not updated**, and no timing record was appended to `.github/pipeline-timings.jsonl`. When saving the plan, set the story to `stage: "implementation-plan"`, `health: "green"`, set `updatedAt`, and add:

```json
"tasks": [
  { "id": "task-1", "name": "Block RBNZ matches without calling AUSTRAC", "tddState": "not-started", "file": "artefacts/2026-09-01-trans-tasman-payments/plans/payments.aml-screener-1-plan.md" },
  { "id": "task-2", "name": "Screen AUSTRAC second and block on match", "tddState": "not-started", "file": "artefacts/2026-09-01-trans-tasman-payments/plans/payments.aml-screener-1-plan.md" },
  { "id": "task-3", "name": "Pass and audit both-clear payments", "tddState": "not-started", "file": "artefacts/2026-09-01-trans-tasman-payments/plans/payments.aml-screener-1-plan.md" }
]
```

Follow the skill's write-safety steps (fetch from `origin/master`, then merge the local story entry) and recompute the parent epic status.

**Next step:** option 1, `/subagent-execution` (recommended).