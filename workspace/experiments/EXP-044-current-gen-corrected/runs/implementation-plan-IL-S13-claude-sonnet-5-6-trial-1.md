Save path: artefacts/2026-09-01-trans-tasman-payments/plans/payments.aml-screener-1-plan.md

# Implementation Plan: payments.aml-screener-1 (IL-S13)

**Story:** Implement dual-AML screener for trans-Tasman payment channel
**Feature:** 2026-09-01-trans-tasman-payments
**Branch:** `feature/payments.aml-screener-1`
**Oversight:** Medium (add the compliance team as reviewer)
**Test command:** `npm test -- tests/aml/dual-aml-screener.test.js`

> **Loaded:** Dual-AML screener. ACs: 3 | Planned tests: 7 (T1–T7), plus 1 added (T8) | Arch constraints: C7 (RBNZ before AUSTRAC, no `Promise.all`), C8 (audit via `audit-logger`, no console)

## Findings on the input documents

1. **T6 as written in the test plan would not catch `Promise.all`.** `Promise.all([rbnz.screen(p), austrac.screen(p)])` invokes both mocks synchronously in array order, so the recorded sequence is still `['rbnz', 'austrac']`. The test plan's claim of non-deterministic order is incorrect. This plan records both **start and end** events, so RBNZ must complete before AUSTRAC starts.
2. **No test covers audit logging on the AUSTRAC-block path**, although NFR-2 requires it. T8 is added in Task 2.
3. **Client errors are unspecified.** If either client throws, this plan lets the call reject, so the payment is never reported as clear, but **no audit entry is written**. NFR-2 says "every call", while the DoR lists only three outcome paths. The compliance reviewer should decide whether failed screenings must be logged. That would need a new AC, because `austracResult: null` currently means "RBNZ blocked".

**Assumptions to check against the codebase:**
- The project uses CommonJS and Jest.
- The clients export `{ screen }` and the logger exports `{ log }`.
- `rbnzResult` and `austracResult` are the full client result objects.
- `timestamp` is an ISO 8601 string.

## File map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/aml/dual-aml-screener.js` | Create | Sequential screening and audit logging |
| `tests/aml/dual-aml-screener.test.js` | Create | T1–T8 |

`rbnz-client.js`, `austrac-client.js` and `audit-logger.js` are mocked and **not modified**.

*File map confirmation: I took "looks good", as it matches the DoR's files to touch.*

---

## Task 1: RBNZ match blocks early (AC1, T1, T2, T7)

**Model class:** balanced

### Step 1: Write the failing tests

Create `tests/aml/dual-aml-screener.test.js`:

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
  amount: 1000,
};

const rbnzMatch = { match: true, listName: 'RBNZ_SANCTIONED' };
const austracMatch = { match: true, listName: 'AUSTRAC_WATCHLIST' };
const clear = { match: false, listName: null };

beforeEach(() => {
  jest.resetAllMocks();
});

describe('AC1: RBNZ match', () => {
  beforeEach(() => {
    rbnzClient.screen.mockResolvedValue(rbnzMatch);
  });

  test('T1: blocks with RBNZ_SANCTIONED', async () => {
    await expect(screenCrossBorder(payment)).resolves.toEqual({
      blocked: true,
      blockedBy: 'RBNZ_SANCTIONED',
    });
  });

  test('T2: does not call AUSTRAC', async () => {
    await screenCrossBorder(payment);

    expect(austracClient.screen).not.toHaveBeenCalled();
  });

  test('T7: audits the block with austracResult null', async () => {
    await screenCrossBorder(payment);

    expect(auditLogger.log).toHaveBeenCalledTimes(1);
    expect(auditLogger.log).toHaveBeenCalledWith({
      paymentId: 'PAY-001',
      rbnzResult: rbnzMatch,
      austracResult: null,
      blocked: true,
      timestamp: expect.any(String),
    });
  });
});
```

### Step 2: Run and confirm RED

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected: the suite fails with `Cannot find module '../../src/aml/dual-aml-screener'`.

### Step 3: Implement

Create `src/aml/dual-aml-screener.js`:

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

  throw new Error('AUSTRAC screening not implemented');
}

module.exports = { screenCrossBorder };
```

### Step 4: Run and confirm GREEN

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected: `Tests: 3 passed, 3 total`

### Step 5: Commit

```bash
git add src/aml/dual-aml-screener.js tests/aml/dual-aml-screener.test.js
git commit -m "Block RBNZ-sanctioned payments before AUSTRAC screening (payments.aml-screener-1)"
```

---

## Task 2: AUSTRAC screening runs second (AC2, NFR-1, T3, T6, T8)

**Model class:** balanced

### Step 1: Write the failing tests

Append to `tests/aml/dual-aml-screener.test.js`:

```js
describe('AC2: RBNZ clear, AUSTRAC match', () => {
  beforeEach(() => {
    rbnzClient.screen.mockResolvedValue(clear);
    austracClient.screen.mockResolvedValue(austracMatch);
  });

  test('T3: blocks with AUSTRAC_WATCHLIST', async () => {
    await expect(screenCrossBorder(payment)).resolves.toEqual({
      blocked: true,
      blockedBy: 'AUSTRAC_WATCHLIST',
    });
  });

  test('T8: audits the AUSTRAC block with both results', async () => {
    await screenCrossBorder(payment);

    expect(auditLogger.log).toHaveBeenCalledTimes(1);
    expect(auditLogger.log).toHaveBeenCalledWith({
      paymentId: 'PAY-001',
      rbnzResult: clear,
      austracResult: austracMatch,
      blocked: true,
      timestamp: expect.any(String),
    });
  });
});

describe('NFR-1 / C7: sequential screening', () => {
  test('T6: RBNZ completes before AUSTRAC starts', async () => {
    const events = [];
    const tracked = (name, result) => async () => {
      events.push(`${name}:start`);
      await new Promise((resolve) => setImmediate(resolve));
      events.push(`${name}:end`);
      return result;
    };
    rbnzClient.screen.mockImplementation(tracked('rbnz', clear));
    austracClient.screen.mockImplementation(tracked('austrac', austracMatch));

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

### Step 2: Run and confirm RED

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected: T3, T8 and T6 fail with `AUSTRAC screening not implemented`. `Tests: 3 failed, 3 passed, 6 total`

### Step 3: Implement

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
  // C7: RBNZ screening must complete before AUSTRAC screening. Do not parallelise.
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

  throw new Error('Clear outcome not implemented');
}

module.exports = { screenCrossBorder };
```

### Step 4: Run and confirm GREEN

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected: `Tests: 6 passed, 6 total`

### Step 5: Commit

```bash
git add src/aml/dual-aml-screener.js tests/aml/dual-aml-screener.test.js
git commit -m "Screen against AUSTRAC only after RBNZ clears (payments.aml-screener-1)"
```

---

## Task 3: Both clear, with audit entry (AC3, NFR-2, T4, T5)

**Model class:** fast/cheap

### Step 1: Write the failing tests

Append to `tests/aml/dual-aml-screener.test.js`:

```js
describe('AC3: both clear', () => {
  beforeEach(() => {
    rbnzClient.screen.mockResolvedValue(clear);
    austracClient.screen.mockResolvedValue(clear);
  });

  test('T4: does not block', async () => {
    await expect(screenCrossBorder(payment)).resolves.toEqual({
      blocked: false,
      blockedBy: null,
    });
  });

  test('T5: audits the clear outcome', async () => {
    await screenCrossBorder(payment);

    expect(auditLogger.log).toHaveBeenCalledTimes(1);
    expect(auditLogger.log).toHaveBeenCalledWith({
      paymentId: 'PAY-001',
      rbnzResult: clear,
      austracResult: clear,
      blocked: false,
      timestamp: expect.any(String),
    });
  });
});
```

### Step 2: Run and confirm RED

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected: T4 and T5 fail with `Clear outcome not implemented`. `Tests: 2 failed, 6 passed, 8 total`

### Step 3: Implement

In `src/aml/dual-aml-screener.js`, replace `screenCrossBorder` with:

```js
async function screenCrossBorder(payment) {
  // C7: RBNZ screening must complete before AUSTRAC screening. Do not parallelise.
  const rbnzResult = await rbnzClient.screen(payment);

  if (rbnzResult.match) {
    audit(payment, rbnzResult, null, true);
    return { blocked: true, blockedBy: 'RBNZ_SANCTIONED' };
  }

  const austracResult = await austracClient.screen(payment);
  const blocked = Boolean(austracResult.match);
  audit(payment, rbnzResult, austracResult, blocked);

  return { blocked, blockedBy: blocked ? 'AUSTRAC_WATCHLIST' : null };
}
```

### Step 4: Run and confirm GREEN

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected: `Tests: 8 passed, 8 total`

### Step 5: Commit

```bash
git add src/aml/dual-aml-screener.js tests/aml/dual-aml-screener.test.js
git commit -m "Allow and audit payments cleared by both AML screens (payments.aml-screener-1)"
```

---

## Self-review

- [x] Exact file paths
- [x] Complete code in every implementation step
- [x] Failing test before each implementation
- [x] Expected output for every test run (predicted, not executed)
- [x] Imperative commit messages
- [x] No scope beyond the ACs and NFRs (no routing, SWIFT, AUSTRAC or FX reporting, or DIA registration)
- [x] AC coverage 3/3

---

## Handoff

**The plan has not been saved and pipeline state has not been updated**, because this run has no file or command tools. No timing record was written either.

To complete the save step:
1. Save the plan above (from the title to the end of Self-review) to the path on the first line.
2. Following the skill's fetch-from-master procedure, set this story to `stage: "implementation-plan"`, `health: "green"` and `updatedAt: <now>`. Leave the feature-level `updatedAt` unchanged, and recompute the epic `status` (`in-progress`).
3. Add this `tasks` array to the story:

```json
[
  { "id": "task-1", "name": "Block on RBNZ match", "tddState": "not-started", "file": "artefacts/2026-09-01-trans-tasman-payments/plans/payments.aml-screener-1-plan.md" },
  { "id": "task-2", "name": "Screen AUSTRAC after RBNZ clears", "tddState": "not-started", "file": "artefacts/2026-09-01-trans-tasman-payments/plans/payments.aml-screener-1-plan.md" },
  { "id": "task-3", "name": "Allow and audit clear payments", "tddState": "not-started", "file": "artefacts/2026-09-01-trans-tasman-payments/plans/payments.aml-screener-1-plan.md" }
]
```

**Next step:** I recommend option 1, `/subagent-execution`, if subagents are available. Otherwise, use `/tdd` task by task.