Save path: artefacts/2026-08-01-crm-transcription-rollout/plans/crm.4-plan.md

> **Not saved yet:** I have no file or command tools in this run. The plan file, `pipeline-state.json` and the timing record have not been written, and no tests have been run. Expected outputs below are predictions.

**Loaded:** crm.4: Enforce transcript PII retention policy
ACs: 3 + NFR-1 | Tests: 8 in the test plan, 5 added here | Arch constraint: C4, fixed 90/365-day constants

**Choices made without confirmation:** I accepted the file map as "looks good" and chose handoff option 1, `/subagent-execution`.

---

# Implementation Plan: crm.4 Enforce transcript PII retention policy

**Story ID:** crm.4
**Feature:** 2026-08-01-crm-transcription-rollout
**Branch:** `feature/crm.4`
**Test command:** `npm test`
**Oversight:** Medium (compliance officer reviews the PR)

**Goal:** Export `enforceRetention()`, which redacts PII at 90 days, purges records at 365 days and audits every action.

## Points for the PR reviewer

| # | Issue | Handling in this plan |
|---|-------|-----------------------|
| 1 | AC1 and AC2 say "> 90" and "> 365" days. The DoR and test plan require action **at** 90 and 365. | Uses `>=` on whole elapsed days, the stricter privacy reading. **Compliance officer to confirm.** |
| 2 | The test plan marks NFR-1 "Full" but has no 91-day or 366-day test, which the DoR requires. | Adds T9 (91) and T10 (366). |
| 3 | Without a guard, each run would re-redact the same records and add duplicate audit entries. | Already-redacted records are not "acted upon", so they are skipped (Task 4). |
| 4 | The `timestamp` format is unspecified. | Uses epoch milliseconds, matching `createdAt`. |
| 5 | Age could run from `createdAt` or `callDate`. | Uses `createdAt`, per T1. A record saved long after its call is therefore retained longer from the call date. |

## File map

| Action | File | Responsibility |
|--------|------|----------------|
| Create | `src/crm/transcript-retention.js` | Retention thresholds, redaction, purge, audit calls |
| Create | `tests/crm/transcript-retention.test.js` | AC1–AC3 and boundary tests |
| Read only | `src/crm/transcript-store.js` | `findAll`, `update`, `remove`, `PII_FIELDS` |
| Read only | `src/crm/retention-audit-store.js` | `append`, `findAll` |

## Before Task 1

1. Run `git branch --show-current`. Expected: `feature/crm.4`.
2. Run `ls src/crm/transcript-store.js src/crm/retention-audit-store.js`. Expected: both paths listed. If the audit store is missing, stop and raise it, because creating it is outside the DoR touch points.
3. Run `npm test`. Expected: the existing suite passes.
4. Check the runner in `package.json`. The tests use global `describe`/`it`/`beforeEach`/`afterEach` and Node's `assert`, which suits Jest or Mocha. If the project uses `node:test`, add `const { describe, it, beforeEach, afterEach } = require('node:test');` to the test file.

Pass and fail counts below cover this test file only. Reporter formatting will vary.

---

## Task 1: Redact PII at 90 days (AC1, NFR-1)

**Model class:** fast/cheap
**Files:** create `tests/crm/transcript-retention.test.js`, then `src/crm/transcript-retention.js`

### Step 1: Write the failing test (RED)

Create `tests/crm/transcript-retention.test.js`:

```js
'use strict';

const assert = require('assert');
const transcriptStore = require('../../src/crm/transcript-store');
const { enforceRetention } = require('../../src/crm/transcript-retention');

const DAY_MS = 86400 * 1000;
const NOW = Date.UTC(2026, 7, 1);
const realDateNow = Date.now;

function seed(recordId, ageDays) {
  transcriptStore.save({
    recordId,
    customerName: 'Test Customer',
    accountNumber: 'ACC-001',
    rawTranscript: 'Hello, I am calling about my account.',
    caseId: 'CASE-1',
    agentId: 'AGENT-1',
    callDate: '2026-01-01',
    durationSeconds: 320,
    sentimentScore: 0.75,
    createdAt: NOW - ageDays * DAY_MS,
  });
}

function assertRedacted(recordId) {
  const record = transcriptStore.findById(recordId);
  assert.ok(record, `${recordId} should still exist`);
  assert.strictEqual(record.customerName, '[REDACTED]');
  assert.strictEqual(record.accountNumber, '[REDACTED]');
  assert.strictEqual(record.rawTranscript, '[REDACTED]');
}

describe('transcript retention', () => {
  beforeEach(() => {
    // Freeze the clock so boundary ages are exact.
    Date.now = () => NOW;
    transcriptStore.findAll().forEach((r) => transcriptStore.remove(r.recordId));
  });

  afterEach(() => {
    Date.now = realDateNow;
  });

  describe('AC1: redact at 90 days', () => {
    it('T1: redacts all PII fields on a 90-day record', () => {
      seed('t1', 90);
      enforceRetention();
      assertRedacted('t1');
    });

    it('T2: preserves non-PII fields on a 90-day record', () => {
      seed('t2', 90);
      enforceRetention();
      const record = transcriptStore.findById('t2');
      assert.strictEqual(record.caseId, 'CASE-1');
      assert.strictEqual(record.agentId, 'AGENT-1');
      assert.strictEqual(record.callDate, '2026-01-01');
      assert.strictEqual(record.durationSeconds, 320);
      assert.strictEqual(record.sentimentScore, 0.75);
    });

    it('T3: leaves an 89-day record untouched', () => {
      seed('t3', 89);
      const before = { ...transcriptStore.findById('t3') };
      enforceRetention();
      assert.deepStrictEqual(transcriptStore.findById('t3'), before);
    });

    it('T9: redacts a 91-day record', () => {
      seed('t9', 91);
      enforceRetention();
      assertRedacted('t9');
    });
  });
});
```

### Step 2: Confirm it fails

```bash
npm test -- tests/crm/transcript-retention.test.js
```

Expected: the suite fails to load with `Cannot find module '../../src/crm/transcript-retention'`.

### Step 3: Write the implementation (GREEN)

Create `src/crm/transcript-retention.js`:

```js
'use strict';

const transcriptStore = require('./transcript-store');

// Privacy Act 2020, PIA-2026-14 (constraint C4): legal constant.
// Do not make configurable. Any change requires new PIA sign-off.
const REDACT_AFTER_DAYS = 90;

const DAY_MS = 86400 * 1000;
const REDACTED_VALUE = '[REDACTED]';

function ageInDays(record) {
  return Math.floor((Date.now() - record.createdAt) / DAY_MS);
}

function redact(record) {
  const fields = {};
  for (const field of transcriptStore.PII_FIELDS) {
    fields[field] = REDACTED_VALUE;
  }
  transcriptStore.update(record.recordId, fields);
}

function enforceRetention() {
  for (const record of transcriptStore.findAll()) {
    if (ageInDays(record) >= REDACT_AFTER_DAYS) {
      redact(record);
    }
  }
}

module.exports = { enforceRetention };
```

### Step 4: Confirm it passes

```bash
npm test -- tests/crm/transcript-retention.test.js
```

Expected: 4 passing, 0 failing.

### Step 5: Commit

```bash
git add src/crm/transcript-retention.js tests/crm/transcript-retention.test.js
git commit -m "feat(crm.4): redact transcript PII at 90 days"
```

---

## Task 2: Purge records at 365 days (AC2, NFR-1)

**Model class:** fast/cheap
**Files:** modify both files from Task 1

### Step 1: Write the failing test (RED)

In `tests/crm/transcript-retention.test.js`, add this after the AC1 `describe` block, inside the outer `describe`:

```js
  describe('AC2: purge at 365 days', () => {
    it('T4: deletes a 365-day record', () => {
      seed('t4', 365);
      enforceRetention();
      assert.strictEqual(transcriptStore.findById('t4'), null);
    });

    it('T5: redacts but does not delete a 364-day record', () => {
      seed('t5', 364);
      enforceRetention();
      assertRedacted('t5');
    });

    it('T10: deletes a 366-day record', () => {
      seed('t10', 366);
      enforceRetention();
      assert.strictEqual(transcriptStore.findById('t10'), null);
    });
  });
```

### Step 2: Confirm it fails

```bash
npm test -- tests/crm/transcript-retention.test.js
```

Expected: 5 passing, 2 failing. T4 and T10 fail because the redacted record is returned instead of `null`. T5 already passes and guards against purging early.

### Step 3: Write the implementation (GREEN)

In `src/crm/transcript-retention.js`, replace the threshold comment and constant with:

```js
// Privacy Act 2020, PIA-2026-14 (constraint C4): legal constants.
// Do not make configurable. Any change requires new PIA sign-off.
const REDACT_AFTER_DAYS = 90;
const PURGE_AFTER_DAYS = 365;
```

Replace `enforceRetention` with:

```js
function enforceRetention() {
  for (const record of transcriptStore.findAll()) {
    const ageDays = ageInDays(record);
    if (ageDays >= PURGE_AFTER_DAYS) {
      transcriptStore.remove(record.recordId);
    } else if (ageDays >= REDACT_AFTER_DAYS) {
      redact(record);
    }
  }
}
```

### Step 4: Confirm it passes

```bash
npm test -- tests/crm/transcript-retention.test.js
```

Expected: 7 passing, 0 failing.

### Step 5: Commit

```bash
git add src/crm/transcript-retention.js tests/crm/transcript-retention.test.js
git commit -m "feat(crm.4): purge transcripts at 365 days"
```

---

## Task 3: Write retention audit entries (AC3)

**Model class:** fast/cheap
**Files:** modify both files from Task 1

### Step 1: Write the failing test (RED)

In `tests/crm/transcript-retention.test.js`, add below the `transcriptStore` require:

```js
const auditStore = require('../../src/crm/retention-audit-store');
```

Add below `assertRedacted`:

```js
// The audit store has no reset, so tests use unique IDs and filter by them.
function auditFor(recordId) {
  return auditStore.findAll().filter((entry) => entry.recordId === recordId);
}
```

Add after the AC2 `describe` block:

```js
  describe('AC3: audit log', () => {
    it('T6: logs one REDACTED entry for a redacted record', () => {
      seed('t6', 90);
      enforceRetention();
      assert.deepStrictEqual(auditFor('t6'), [
        { recordId: 't6', action: 'REDACTED', timestamp: NOW, triggerAgeDays: 90 },
      ]);
    });

    it('T7: logs one PURGED entry for a purged record', () => {
      seed('t7', 365);
      enforceRetention();
      assert.deepStrictEqual(auditFor('t7'), [
        { recordId: 't7', action: 'PURGED', timestamp: NOW, triggerAgeDays: 365 },
      ]);
    });

    it('T8: records the actual age in whole days', () => {
      seed('t8-redact', 100.5);
      seed('t8-purge', 400);
      enforceRetention();
      assert.deepStrictEqual(auditFor('t8-redact').map((e) => e.triggerAgeDays), [100]);
      assert.deepStrictEqual(auditFor('t8-purge').map((e) => e.triggerAgeDays), [400]);
    });

    it('T11: writes no entry for an 89-day record', () => {
      seed('t11', 89);
      enforceRetention();
      assert.deepStrictEqual(auditFor('t11'), []);
    });
  });
```

### Step 2: Confirm it fails

```bash
npm test -- tests/crm/transcript-retention.test.js
```

Expected: 8 passing, 3 failing. T6, T7 and T8 fail because the actual audit array is empty. T11 already passes and guards against over-logging.

### Step 3: Write the implementation (GREEN)

In `src/crm/transcript-retention.js`, add below the `transcriptStore` require:

```js
const auditStore = require('./retention-audit-store');
```

Add above `enforceRetention`:

```js
function audit(recordId, action, triggerAgeDays) {
  auditStore.append({ recordId, action, timestamp: Date.now(), triggerAgeDays });
}
```

Replace `enforceRetention` with:

```js
function enforceRetention() {
  for (const record of transcriptStore.findAll()) {
    const ageDays = ageInDays(record);
    if (ageDays >= PURGE_AFTER_DAYS) {
      transcriptStore.remove(record.recordId);
      audit(record.recordId, 'PURGED', ageDays);
    } else if (ageDays >= REDACT_AFTER_DAYS) {
      redact(record);
      audit(record.recordId, 'REDACTED', ageDays);
    }
  }
}
```

### Step 4: Confirm it passes

```bash
npm test -- tests/crm/transcript-retention.test.js
```

Expected: 11 passing, 0 failing.

### Step 5: Commit

```bash
git add src/crm/transcript-retention.js tests/crm/transcript-retention.test.js
git commit -m "feat(crm.4): audit transcript retention actions"
```

---

## Task 4: Skip already-redacted records on repeat runs (AC3)

**Model class:** fast/cheap
**Files:** modify both files from Task 1

### Step 1: Write the failing test (RED)

In `tests/crm/transcript-retention.test.js`, add after the AC3 `describe` block:

```js
  describe('AC3: repeat runs', () => {
    it('T12: does not log an already-redacted record again', () => {
      seed('t12', 100);
      enforceRetention();
      enforceRetention();
      assert.strictEqual(auditFor('t12').length, 1);
    });

    it('T13: still purges a previously redacted record at 365 days', () => {
      seed('t13', 100);
      enforceRetention();
      Date.now = () => NOW + 265 * DAY_MS;
      enforceRetention();
      assert.strictEqual(transcriptStore.findById('t13'), null);
      assert.deepStrictEqual(auditFor('t13').map((e) => e.action), ['REDACTED', 'PURGED']);
    });
  });
```

### Step 2: Confirm it fails

```bash
npm test -- tests/crm/transcript-retention.test.js
```

Expected: 12 passing, 1 failing. T12 fails with actual `2`, expected `1`. T13 already passes and ensures the new guard does not block purging.

### Step 3: Write the implementation (GREEN)

In `src/crm/transcript-retention.js`, add above `redact`:

```js
function isRedacted(record) {
  return transcriptStore.PII_FIELDS.every((field) => record[field] === REDACTED_VALUE);
}
```

In `enforceRetention`, replace the `else if` line with:

```js
    } else if (ageDays >= REDACT_AFTER_DAYS && !isRedacted(record)) {
```

### Step 4: Confirm it passes

```bash
npm test -- tests/crm/transcript-retention.test.js
npm test
```

Expected: 13 passing, 0 failing in this file, then the full suite passes with no regressions.

### Step 5: Commit

```bash
git add src/crm/transcript-retention.js tests/crm/transcript-retention.test.js
git commit -m "fix(crm.4): skip already-redacted transcripts on repeat runs"
```

---

## Coverage

| Requirement | Tests | Task |
|-------------|-------|------|
| AC1 | T1, T2, T3, T9 | 1 |
| AC2 | T4, T5, T10 | 2 |
| AC3 | T6, T7, T8, T11, T12, T13 | 3, 4 |
| NFR-1: 89 / 90 / 91 days | T3 / T1 / T9 | 1 |
| NFR-1: 364 / 365 / 366 days | T5 / T4 / T10 | 2 |
| C4 | Code review: both thresholds are unexported constants and `enforceRetention()` takes no parameters | 1, 2 |

**Out of scope:** scheduling (crm.5), attachment redaction, Azure DPA, consent workflow, configurable periods.

## Self-review

- [x] Exact file paths
- [x] Complete code in every implementation step
- [x] Failing test before implementation in every task
- [x] Expected output for every test run
- [x] Imperative commit messages
- [x] No scope beyond the ACs and NFR-1

---

## Handoff

**Plan complete, not saved.** Tasks: 4 | ACs covered: 3/3, plus NFR-1

Still to do before coding starts:

1. Save this plan to the path on the first line.
2. Check `.github/context.yml` and `templates/implementation-plan.md`. Neither was provided, so I used canonical names and default verbosity.
3. Update the crm.4 entry in `.github/pipeline-state.json` using the skill's fetch-and-merge procedure. Set `updatedAt` to the write time, set the parent epic to `in-progress`, and leave the feature-level `updatedAt` alone:

```json
{
  "stage": "implementation-plan",
  "health": "green",
  "tasks": [
    { "id": "task-1", "name": "Redact PII at 90 days", "tddState": "not-started", "file": "artefacts/2026-08-01-crm-transcription-rollout/plans/crm.4-plan.md" },
    { "id": "task-2", "name": "Purge records at 365 days", "tddState": "not-started", "file": "artefacts/2026-08-01-crm-transcription-rollout/plans/crm.4-plan.md" },
    { "id": "task-3", "name": "Write retention audit entries", "tddState": "not-started", "file": "artefacts/2026-08-01-crm-transcription-rollout/plans/crm.4-plan.md" },
    { "id": "task-4", "name": "Skip already-redacted records on repeat runs", "tddState": "not-started", "file": "artefacts/2026-08-01-crm-transcription-rollout/plans/crm.4-plan.md" }
  ]
}
```

**Next step:** run `/subagent-execution`, with the tasks in order because all four edit the same two files.