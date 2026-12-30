Save path: artefacts/2026-09-01-trans-tasman-payments/plans/payments.aml-screener-1-plan.md

> **Not written to disk.** I have no file or command tools in this run, so the plan below still needs saving to that path. `pipeline-state.json` and the timing record have not been updated, and no tests have been run. The "Expected" outputs are predictions.

**Loaded:** Implement dual-AML screener for trans-Tasman payment channel
ACs: 3 | Planned tests: 7 | Arch constraints: C7 (RBNZ before AUSTRAC, sequential), C8 (audit via `audit-logger.js`)

---

# Implementation Plan: payments.aml-screener-1

**Feature:** 2026-09-01-trans-tasman-payments
**Story:** payments.aml-screener-1
**Branch:** `feature/payments.aml-screener-1`
**Oversight:** Medium (compliance team reviews the PR)
**Test command:** `npm test -- tests/aml/dual-aml-screener.test.js`

**Goal:** Create `screenCrossBorder(payment)`, which screens against RBNZ first, then AUSTRAC only if RBNZ clears, and audit-logs every outcome.

## Findings to review

1. **T6 does not catch `Promise.all` as the test plan claims.** `Promise.all([rbnz.screen(p), austrac.screen(p)])` invokes the mocks left to right, so an invocation-order array is always `['rbnz', 'austrac']` and T6 passes. I kept T6 and added **T6b**, which holds RBNZ pending and asserts AUSTRAC has not been called. T2 also catches parallel calls, but only on the RBNZ-match path.
2. **The AUSTRAC-block audit path has no test.** NFR-2 requires logging on all three outcomes, but T5 and T7 cover only both-clear and RBNZ-block. I added **T8**.
3. **Client errors are unspecified.** If a client rejects, `screenCrossBorder` rejects too, so the payment is never reported as clear, but no audit entry is written. Compliance should confirm whether failed screenings need logging. This plan does not add that behaviour.

**Assumptions**
- Existing modules use CommonJS and export `{ screen }` and `{ log }`.
- `rbnzResult` and `austracResult` are logged as the full client result objects.
- `timestamp` is an ISO 8601 string.

## File map

| Action | File | Responsibility |
|---|---|---|
| Create | `src/aml/dual-aml-screener.js` | Sequential screening, block decision, audit logging |
| Create | `tests/aml/dual-aml-screener.test.js` | T1–T8 and T6b, with all dependencies mocked |
| Do not modify | `src/aml/rbnz-client.js`, `src/aml/austrac-client.js`, `src/audit/audit-logger.js` | Existing dependencies |

*File map confirmation: took "looks good", as it matches the DoR contract.*

Run tasks in order, since they all edit the same two files. **Do not merge before Task 4:** earlier commits do not yet log blocked outcomes.

---

## Task 1: RBNZ match blocks without calling AUSTRAC (AC1)

**Tests:** T1, T2 | **Recommended model class:** fast/cheap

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
  creditorAccount: 'AU-062000-12345678',
  debtorAccount: 'NZ-01-0001-0000001-00',
  amount: 1000,
};

const CLEAR = { match: false, listName: null };
const RBNZ_MATCH = { match: true, listName: 'RBNZ_SANCTIONED' };
const AUSTRAC_MATCH = { match: true, listName: 'AUSTRAC_WATCHLIST' };

beforeEach(() => {
  jest.resetAllMocks();
});

describe('AC1: RBNZ match', () => {
  test('T1: blocks the payment as RBNZ_SANCTIONED', async () => {
    rbnzClient.screen.mockResolvedValue(RBNZ_MATCH);

    const result = await screenCrossBorder(payment);

    expect(rbnzClient.screen).toHaveBeenCalledWith(payment);
    expect(result).toEqual({ blocked: true, blockedBy: 'RBNZ_SANCTIONED' });
  });

  test('T2: does not call AUSTRAC', async () => {
    rbnzClient.screen.mockResolvedValue(RBNZ_MATCH);
    austracClient.screen.mockResolvedValue(CLEAR);

    await screenCrossBorder(payment);

    expect(austracClient.screen).not.toHaveBeenCalled();
  });
});
```

### Step 2: Confirm RED

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected:

```
Cannot find module '../../src/aml/dual-aml-screener' from 'tests/aml/dual-aml-screener.test.js'
Test Suites: 1 failed, 1 total
Tests:       0 total
```

If the missing module is a client or the logger, stop: an existing dependency is absent.

### Step 3: Implement (GREEN)

Create `src/aml/dual-aml-screener.js`:

```js
'use strict';

const rbnzClient = require('./rbnz-client');

async function screenCrossBorder(payment) {
  const rbnzResult = await rbnzClient.screen(payment);
  if (rbnzResult.match) {
    return { blocked: true, blockedBy: 'RBNZ_SANCTIONED' };
  }
}

module.exports = { screenCrossBorder };
```

### Step 4: Confirm GREEN

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected: `Tests: 2 passed, 2 total`

### Step 5: Commit

```bash
git add src/aml/dual-aml-screener.js tests/aml/dual-aml-screener.test.js
git commit -m "Block cross-border payments on RBNZ match (payments.aml-screener-1)"
```

---

## Task 2: AUSTRAC screens second and blocks on match (AC2, NFR-1, C7)

**Tests:** T3, T6, T6b | **Recommended model class:** balanced

### Step 1: Write the failing tests (RED)

Append to `tests/aml/dual-aml-screener.test.js`:

```js
describe('AC2: RBNZ clear, AUSTRAC match', () => {
  test('T3: blocks the payment as AUSTRAC_WATCHLIST', async () => {
    rbnzClient.screen.mockResolvedValue(CLEAR);
    austracClient.screen.mockResolvedValue(AUSTRAC_MATCH);

    const result = await screenCrossBorder(payment);

    expect(austracClient.screen).toHaveBeenCalledWith(payment);
    expect(result).toEqual({ blocked: true, blockedBy: 'AUSTRAC_WATCHLIST' });
  });
});

describe('NFR-1 / C7: sequential screening', () => {
  test('T6: calls RBNZ first and AUSTRAC second', async () => {
    const callOrder = [];
    rbnzClient.screen.mockImplementation(async () => {
      callOrder.push('rbnz');
      return CLEAR;
    });
    austracClient.screen.mockImplementation(async () => {
      callOrder.push('austrac');
      return CLEAR;
    });

    await screenCrossBorder(payment);

    expect(callOrder).toEqual(['rbnz', 'austrac']);
  });

  test('T6b: does not call AUSTRAC while RBNZ is still pending', async () => {
    let resolveRbnz;
    rbnzClient.screen.mockImplementation(
      () => new Promise((resolve) => { resolveRbnz = resolve; })
    );
    austracClient.screen.mockResolvedValue(CLEAR);

    const pending = screenCrossBorder(payment);
    await Promise.resolve();

    expect(rbnzClient.screen).toHaveBeenCalledTimes(1);
    expect(austracClient.screen).not.toHaveBeenCalled();

    resolveRbnz(CLEAR);
    await pending;

    expect(austracClient.screen).toHaveBeenCalledTimes(1);
  });
});
```

### Step 2: Confirm RED

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected: `Tests: 3 failed, 2 passed, 5 total`
- T3: AUSTRAC was not called
- T6: received `['rbnz']`
- T6b: the final assertion expected 1 AUSTRAC call and received 0

### Step 3: Implement (GREEN)

Replace `src/aml/dual-aml-screener.js` with:

```js
'use strict';

const rbnzClient = require('./rbnz-client');
const austracClient = require('./austrac-client');

async function screenCrossBorder(payment) {
  // C7: RBNZ screening must complete before AUSTRAC is called. Do not parallelise.
  const rbnzResult = await rbnzClient.screen(payment);
  if (rbnzResult.match) {
    return { blocked: true, blockedBy: 'RBNZ_SANCTIONED' };
  }

  const austracResult = await austracClient.screen(payment);
  if (austracResult.match) {
    return { blocked: true, blockedBy: 'AUSTRAC_WATCHLIST' };
  }
}

module.exports = { screenCrossBorder };
```

### Step 4: Confirm GREEN

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected: `Tests: 5 passed, 5 total`

### Step 5: Commit

```bash
git add src/aml/dual-aml-screener.js tests/aml/dual-aml-screener.test.js
git commit -m "Screen AUSTRAC after RBNZ clears (payments.aml-screener-1)"
```

---

## Task 3: Both clear returns unblocked and is logged (AC3, C8)

**Tests:** T4, T5 | **Recommended model class:** fast/cheap

### Step 1: Write the failing tests (RED)

Append to `tests/aml/dual-aml-screener.test.js`:

```js
describe('AC3: both clear', () => {
  beforeEach(() => {
    rbnzClient.screen.mockResolvedValue(CLEAR);
    austracClient.screen.mockResolvedValue(CLEAR);
  });

  test('T4: does not block the payment', async () => {
    const result = await screenCrossBorder(payment);

    expect(result).toEqual({ blocked: false, blockedBy: null });
  });

  test('T5: writes one audit log entry', async () => {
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

### Step 2: Confirm RED

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected: `Tests: 2 failed, 5 passed, 7 total`
- T4: received `undefined`
- T5: expected 1 log call, received 0

### Step 3: Implement (GREEN)

Replace `src/aml/dual-aml-screener.js` with:

```js
'use strict';

const rbnzClient = require('./rbnz-client');
const austracClient = require('./austrac-client');
const auditLogger = require('../audit/audit-logger');

async function screenCrossBorder(payment) {
  // C7: RBNZ screening must complete before AUSTRAC is called. Do not parallelise.
  const rbnzResult = await rbnzClient.screen(payment);
  if (rbnzResult.match) {
    return { blocked: true, blockedBy: 'RBNZ_SANCTIONED' };
  }

  const austracResult = await austracClient.screen(payment);
  if (austracResult.match) {
    return { blocked: true, blockedBy: 'AUSTRAC_WATCHLIST' };
  }

  auditLogger.log({
    paymentId: payment.paymentId,
    rbnzResult,
    austracResult,
    blocked: false,
    timestamp: new Date().toISOString(),
  });
  return { blocked: false, blockedBy: null };
}

module.exports = { screenCrossBorder };
```

### Step 4: Confirm GREEN

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected: `Tests: 7 passed, 7 total`

### Step 5: Commit

```bash
git add src/aml/dual-aml-screener.js tests/aml/dual-aml-screener.test.js
git commit -m "Clear and audit payments passing both screens (payments.aml-screener-1)"
```

---

## Task 4: Blocked outcomes are logged (NFR-2, C8)

**Tests:** T7, T8 | **Recommended model class:** balanced

### Step 1: Write the failing tests (RED)

Append to `tests/aml/dual-aml-screener.test.js`:

```js
describe('NFR-2 / C8: audit log on blocked outcomes', () => {
  test('T7: logs an RBNZ block with austracResult null', async () => {
    rbnzClient.screen.mockResolvedValue(RBNZ_MATCH);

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

  test('T8: logs an AUSTRAC block with both results', async () => {
    rbnzClient.screen.mockResolvedValue(CLEAR);
    austracClient.screen.mockResolvedValue(AUSTRAC_MATCH);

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
```

### Step 2: Confirm RED

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected: `Tests: 2 failed, 7 passed, 9 total`. T7 and T8 each expected 1 log call and received 0.

### Step 3: Implement (GREEN)

Replace `src/aml/dual-aml-screener.js` with the final version:

```js
'use strict';

const rbnzClient = require('./rbnz-client');
const austracClient = require('./austrac-client');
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
  // C7: RBNZ screening must complete before AUSTRAC is called. Do not parallelise.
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

  logOutcome(payment, rbnzResult, austracResult, false);
  return { blocked: false, blockedBy: null };
}

module.exports = { screenCrossBorder };
```

### Step 4: Confirm GREEN and check constraints

```bash
npm test -- tests/aml/dual-aml-screener.test.js
```

Expected: `Tests: 9 passed, 9 total`

```bash
grep -nE "Promise\.all|console\." src/aml/dual-aml-screener.js
```

Expected: no output (exit code 1).

```bash
npm test
```

Expected: no failures beyond any already present on the base branch.

### Step 5: Commit

```bash
git add src/aml/dual-aml-screener.js tests/aml/dual-aml-screener.test.js
git commit -m "Audit log blocked screening outcomes (payments.aml-screener-1)"
```

---

## Coverage

| Requirement | Task | Tests |
|---|---|---|
| AC1 | 1 | T1, T2 |
| AC2 | 2 | T3 |
| AC3 | 3 | T4, T5 |
| NFR-1 / C7 | 2 | T2, T6, T6b |
| NFR-2 / C8 | 3, 4 | T5, T7, T8 |

**Out of scope:** payment routing, SWIFT notification, AUSTRAC reporting, FX reporting, DIA registration.

## Self-review

- [x] Exact file paths
- [x] Complete code in every Step 3
- [x] Failing test before implementation in every task
- [x] Expected output for every run command
- [x] Imperative commit messages
- [x] No production scope beyond the DoR; T6b and T8 only verify existing NFRs

---

## Handoff

**Tasks:** 4 | **ACs covered:** 3/3 | **Tests:** 9 (7 planned, 2 added)

`.github/context.yml` and `templates/implementation-plan.md` were not available to me, so I used canonical names and the skill's described structure. Check the headings against the template when saving.

**Pending state update:** following the skill's fetch-and-merge procedure, set this on the story entry, with `updatedAt` set at write time:

```json
{
  "stage": "implementation-plan",
  "health": "green",
  "tasks": [
    { "id": "task-1", "name": "RBNZ match blocks without calling AUSTRAC", "tddState": "not-started", "file": "artefacts/2026-09-01-trans-tasman-payments/plans/payments.aml-screener-1-plan.md" },
    { "id": "task-2", "name": "AUSTRAC screens second and blocks on match", "tddState": "not-started", "file": "artefacts/2026-09-01-trans-tasman-payments/plans/payments.aml-screener-1-plan.md" },
    { "id": "task-3", "name": "Both clear returns unblocked and is logged", "tddState": "not-started", "file": "artefacts/2026-09-01-trans-tasman-payments/plans/payments.aml-screener-1-plan.md" },
    { "id": "task-4", "name": "Blocked outcomes are logged", "tddState": "not-started", "file": "artefacts/2026-09-01-trans-tasman-payments/plans/payments.aml-screener-1-plan.md" }
  ]
}
```

Also recompute the parent epic's `status`, and leave the feature-level `updatedAt` unchanged.

**Next step:** save the plan and write the state, then use option 2, **/tdd task by task**. I chose it over /subagent-execution because the four tasks are strictly sequential and share the same two files.