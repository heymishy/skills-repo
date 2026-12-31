Save path: artefacts/2026-09-01-trans-tasman-payments/plans/payments.aml-screener-1-plan.md

I can't write files in this session, so the plan is below in full for you to save to that path. I also couldn't run the test commands, so the expected outputs are predicted, not observed. The git-based pipeline-state steps are also skipped because this directory is not a git repository (details at the end).

# Implementation Plan: payments.aml-screener-1

**Feature:** 2026-09-01-trans-tasman-payments
**Story:** Implement dual-AML screener for trans-Tasman payment channel
**Branch:** `feature/payments.aml-screener-1`
**Oversight:** Medium (compliance reviewer on AML module)
**Assumptions (no tools to check):**
- `src/audit/audit-logger.js` exports `log` as a named property, so it is called as `auditLogger.log(...)`. If it is a default export, change the `require` line only.
- `rbnzClient.screen` and `austracClient.screen` accept a payment object and resolve to `{ match, listName }`, as the codebase context states.

## File map

| Path | Action | Responsibility |
|---|---|---|
| `tests/aml/dual-aml-screener.test.js` | Create | Tests for every AC, NFR, and the call-order constraint (C7) |
| `src/aml/dual-aml-screener.js` | Create | Sequential RBNZ→AUSTRAC screening with audit logging on every path (C7, C8) |

Existing modules `rbnz-client.js`, `austrac-client.js`, and `audit-logger.js` are not modified (warning W1).

## Test coverage map

| Test | Covers |
|---|---|
| T1 | AC1: RBNZ match returns `RBNZ_SANCTIONED` |
| T2 | AC1: AUSTRAC not called when RBNZ matches |
| T3 | AC2: RBNZ clear, AUSTRAC match returns `AUSTRAC_WATCHLIST` |
| T4 | AC3: both clear returns not blocked |
| T5 | AC3 / NFR-2: audit logged on both-clear path |
| T6 | NFR-1 / C7: RBNZ resolves before AUSTRAC is invoked |
| T7 | NFR-2: RBNZ block logs with `austracResult: null` |
| T8 | NFR-2: AUSTRAC block is logged (added; see note) |

**Note on T6:** The test plan describes T6 as recording call order when each mock is invoked. That version would still pass under `Promise.all`, because both calls start synchronously in the same order. T6 below instead records when RBNZ *resolves* and checks that AUSTRAC is not invoked until then, so a parallel implementation fails it. T8 is added because NFR-2 requires logging on every outcome path.

---

## Task 1: Write failing tests (RED)

**Commit message:** `test: add failing tests for dual-AML screener sequencing and outcomes`

**Step 1.1: Create the test file**

File: `tests/aml/dual-aml-screener.test.js`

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
  creditorAccount: 'NZ01-0001-0001-001',
  debtorAccount: 'AU02-0002-0002-002',
  amount: 1000,
};

const CLEAR = { match: false, listName: null };
const RBNZ_HIT = { match: true, listName: 'RBNZ_SANCTIONED' };
const AUSTRAC_HIT = { match: true, listName: 'AUSTRAC_WATCHLIST' };

beforeEach(() => {
  jest.clearAllMocks();
});

describe('screenCrossBorder', () => {
  // AC1
  test('T1: RBNZ match returns blocked by RBNZ_SANCTIONED', async () => {
    rbnzClient.screen.mockResolvedValue(RBNZ_HIT);
    austracClient.screen.mockResolvedValue(CLEAR);

    const result = await screenCrossBorder(payment);

    expect(result).toEqual({ blocked: true, blockedBy: 'RBNZ_SANCTIONED' });
  });

  // AC1
  test('T2: RBNZ match does not call AUSTRAC', async () => {
    rbnzClient.screen.mockResolvedValue(RBNZ_HIT);
    austracClient.screen.mockResolvedValue(CLEAR);

    await screenCrossBorder(payment);

    expect(austracClient.screen).not.toHaveBeenCalled();
  });

  // AC2
  test('T3: RBNZ clear and AUSTRAC match returns blocked by AUSTRAC_WATCHLIST', async () => {
    rbnzClient.screen.mockResolvedValue(CLEAR);
    austracClient.screen.mockResolvedValue(AUSTRAC_HIT);

    const result = await screenCrossBorder(payment);

    expect(result).toEqual({ blocked: true, blockedBy: 'AUSTRAC_WATCHLIST' });
  });

  // AC3
  test('T4: both clear returns not blocked', async () => {
    rbnzClient.screen.mockResolvedValue(CLEAR);
    austracClient.screen.mockResolvedValue(CLEAR);

    const result = await screenCrossBorder(payment);

    expect(result).toEqual({ blocked: false, blockedBy: null });
  });

  // AC3, NFR-2
  test('T5: both clear writes one audit log entry with both results', async () => {
    rbnzClient.screen.mockResolvedValue(CLEAR);
    austracClient.screen.mockResolvedValue(CLEAR);

    await screenCrossBorder(payment);

    expect(auditLogger.log).toHaveBeenCalledTimes(1);
    expect(auditLogger.log).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentId: 'PAY-001',
        rbnzResult: CLEAR,
        austracResult: CLEAR,
        blocked: false,
        timestamp: expect.any(String),
      })
    );
  });

  // NFR-1 / C7
  test('T6: RBNZ resolves before AUSTRAC is invoked', async () => {
    const events = [];
    rbnzClient.screen.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      events.push('rbnz-resolved');
      return CLEAR;
    });
    austracClient.screen.mockImplementation(async () => {
      events.push('austrac-invoked');
      return CLEAR;
    });

    await screenCrossBorder(payment);

    expect(events).toEqual(['rbnz-resolved', 'austrac-invoked']);
  });

  // NFR-2
  test('T7: RBNZ block logs with austracResult null', async () => {
    rbnzClient.screen.mockResolvedValue(RBNZ_HIT);
    austracClient.screen.mockResolvedValue(CLEAR);

    await screenCrossBorder(payment);

    expect(auditLogger.log).toHaveBeenCalledTimes(1);
    expect(auditLogger.log).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentId: 'PAY-001',
        rbnzResult: RBNZ_HIT,
        austracResult: null,
        blocked: true,
        timestamp: expect.any(String),
      })
    );
  });

  // NFR-2
  test('T8: AUSTRAC block writes one audit log entry with both results', async () => {
    rbnzClient.screen.mockResolvedValue(CLEAR);
    austracClient.screen.mockResolvedValue(AUSTRAC_HIT);

    await screenCrossBorder(payment);

    expect(auditLogger.log).toHaveBeenCalledTimes(1);
    expect(auditLogger.log).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentId: 'PAY-001',
        rbnzResult: CLEAR,
        austracResult: AUSTRAC_HIT,
        blocked: true,
        timestamp: expect.any(String),
      })
    );
  });
});
```

**Step 1.2: Run the tests and confirm RED**

Command: `npm test -- tests/aml/dual-aml-screener.test.js`

Expected output (prediction):
```
FAIL tests/aml/dual-aml-screener.test.js
  ● Test suite failed to run
    Cannot find module '../../src/aml/dual-aml-screener' from 'tests/aml/dual-aml-screener.test.js'
Test Suites: 1 failed, 1 total
Tests:       0 total
```

The suite must fail because the module does not exist yet. If it fails for any other reason, fix the test file before continuing.

---

## Task 2: Implement the screener (GREEN)

**Commit message:** `feat: add sequential dual-AML screener with audit logging`

**Step 2.1: Create the implementation**

File: `src/aml/dual-aml-screener.js`

```js
const rbnzClient = require('./rbnz-client');
const austracClient = require('./austrac-client');
const auditLogger = require('../audit/audit-logger');

// C7: RBNZ must complete before AUSTRAC is called. Do not use Promise.all.
// C8: all outcomes are logged via the audit logger, not console.
async function screenCrossBorder(payment) {
  const { paymentId } = payment;

  const rbnzResult = await rbnzClient.screen(payment);
  if (rbnzResult.match) {
    auditLogger.log({
      paymentId,
      rbnzResult,
      austracResult: null,
      blocked: true,
      timestamp: new Date().toISOString(),
    });
    return { blocked: true, blockedBy: 'RBNZ_SANCTIONED' };
  }

  const austracResult = await austracClient.screen(payment);
  if (austracResult.match) {
    auditLogger.log({
      paymentId,
      rbnzResult,
      austracResult,
      blocked: true,
      timestamp: new Date().toISOString(),
    });
    return { blocked: true, blockedBy: 'AUSTRAC_WATCHLIST' };
  }

  auditLogger.log({
    paymentId,
    rbnzResult,
    austracResult,
    blocked: false,
    timestamp: new Date().toISOString(),
  });
  return { blocked: false, blockedBy: null };
}

module.exports = { screenCrossBorder };
```

**Step 2.2: Run the tests and confirm GREEN**

Command: `npm test -- tests/aml/dual-aml-screener.test.js`

Expected output (prediction):
```
PASS tests/aml/dual-aml-screener.test.js
  screenCrossBorder
    ✓ T1: RBNZ match returns blocked by RBNZ_SANCTIONED
    ✓ T2: RBNZ match does not call AUSTRAC
    ✓ T3: RBNZ clear and AUSTRAC match returns blocked by AUSTRAC_WATCHLIST
    ✓ T4: both clear returns not blocked
    ✓ T5: both clear writes one audit log entry with both results
    ✓ T6: RBNZ resolves before AUSTRAC is invoked
    ✓ T7: RBNZ block logs with austracResult null
    ✓ T8: AUSTRAC block writes one audit log entry with both results
Tests:       8 passed, 8 total
```

**Step 2.3: Confirm no existing modules were changed**

Command: `git status --short` (run once the repository is initialised)

Expected: only `src/aml/dual-aml-screener.js` and `tests/aml/dual-aml-screener.test.js` appear as new files.

---

## Self-review checklist

- [x] Exact file paths, no placeholders
- [x] Complete code for test file and implementation
- [x] Failing test written and run before implementation (Task 1 precedes Task 2)
- [x] Expected output given for each run command
- [x] Commit messages in imperative mood
- [x] Every AC and NFR mapped to a test
- [x] No `Promise.all`; RBNZ-first order is enforced by T6
- [x] Only the two new files are touched (W1)

**Deviation from the per-task granularity rule:** The screener is one function with one call sequence, so the plan uses two TDD cycles (write all tests, then implement) rather than one cycle per AC.

**Open risk for compliance review:** If `rbnzClient.screen` throws, the current code does not log. NFR-2 says "every call", and a thrown error would leave no audit entry. The DoR does not define error behaviour. I have not added error handling because it would be unspecified behaviour. The compliance reviewer should decide whether a failure path needs logging and a defined outcome before merge.

---

## Pipeline state (not written)

The state update requires a git fetch of `origin/master` and a write to `.github/pipeline-state.json`. This directory is not a git repository and I have no file-write tool, so I have not updated state. When this runs in a repository, set:
- story `payments.aml-screener-1`: `stage: "implementation-plan"`, `health: "green"`, `updatedAt` = now
- `tasks`: `task-1` "Write failing tests (RED)" and `task-2` "Implement screener (GREEN)", each with `tddState: "not-started"` and `file: "artefacts/2026-09-01-trans-tasman-payments/plans/payments.aml-screener-1-plan.md"`