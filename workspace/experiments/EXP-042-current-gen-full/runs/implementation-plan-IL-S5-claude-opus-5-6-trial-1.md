Save path: artefacts/2026-08-01-crm-transcription-rollout/plans/crm.4-plan.md

**Not saved yet:** I have no file or command tools in this run, so the plan file, `pipeline-state.json` and the timing record are unwritten, and no tests have been run. The full plan content is below; the state payload follows it.

**Loaded:** crm.4 — Enforce transcript PII retention policy
ACs: 3 + NFR-1 | Tests: 8 planned (T1–T8) | Arch constraints: C4, fixed 90/365-day thresholds

**File map confirmation:** I took the recommended option, "looks good". The map matches the DoR touch points exactly.

---

# Implementation Plan: crm.4 — Enforce transcript PII retention policy

**Feature:** 2026-08-01-crm-transcription-rollout
**Story ID:** crm.4
**Branch:** `feature/crm.4`
**Oversight:** Medium (compliance officer reviews the PR)
**Test command:** `npm test`

**Goal:** Export a callable `enforceRetention()` that redacts transcript PII at 90 days, purges records at 365 days, and audits every action.

## Findings from the input documents

| # | Finding | Resolution in this plan |
|---|---------|-------------------------|
| 1 | AC1 and AC2 say "> 90" and "> 365" days. The test plan and DoR require action **at** day 90 and day 365. | Use `>=` on whole elapsed days. This is the stricter reading and matches T1 and T4. **Compliance officer to confirm on the PR.** |
| 2 | The test plan marks NFR-1 "Full" but has no 91-day or 366-day test. The DoR requires both. | Added as T9 (91 days) and T10 (366 days). |
| 3 | Without a guard, each run would redact already-redacted records again and write false audit entries. | Task 4 skips fully redacted records, because they are not "acted upon" (AC3). |
| 4 | The audit `timestamp` format is not specified. | Use epoch milliseconds, matching `createdAt`. |
| 5 | A non-numeric `createdAt` gives an age of `NaN`, so the record would never be redacted. | Not handled, as no AC covers it. **Raise on the PR** as a possible follow-up. |

## File map

| Action | File | Responsibility |
|--------|------|----------------|
| Create | `src/crm/transcript-retention.js` | Retention thresholds, redaction, purge, audit writes |
| Create | `tests/crm/transcript-retention.test.js` | T1–T13, including all six boundaries |
| Read only | `src/crm/transcript-store.js` | `findAll`, `update`, `remove`, `PII_FIELDS` |
| Read only | `src/crm/retention-audit-store.js` | `append`, `findAll` |

## Preconditions

1. `git branch --show-current` prints `feature/crm.4`.
2. `npm test` passes before any change.
3. This command prints `function function`:
   ```bash
   node -e "const a=require('./src/crm/retention-audit-store');console.log(typeof a.append, typeof a.findAll)"
   ```
   If it does not, stop and escalate. Changing the audit store is outside the DoR touch points.

**Test runner:** The inputs do not name one. The tests use `describe`/`it`/`beforeEach` globals with Node's `assert`, which suit Jest or Mocha. Expected output below is in Jest format. If the repo uses `node:test`, add `const { describe, it, beforeEach } = require('node:test');` at the top of the test file.

---

## Task 1: Redact PII at 90 days (AC1, NFR-1)

**Files:** `tests/crm/transcript-retention.test.js`, `src/crm/transcript-retention.js`
**Recommended model class:** fast/cheap

### Step 1: Write the failing tests (RED)

Create `tests/crm/transcript-retention.test.js`:

```js
'use strict';

const assert = require('assert');
const transcriptStore = require('../../src/crm/transcript-store');
const { enforceRetention } = require('../../src/crm/transcript-retention');

const MS_PER_DAY = 86400 * 1000;

const PII = {
  customerName: 'Aroha Smith',
  accountNumber: '12-3456-7890123-00',
  rawTranscript: 'Hello, I am calling about my account.',
};

const NON_PII = {
  caseId: 'CASE-1',
  agentId: 'AGENT-7',
  callDate: '2026-01-15',
  durationSeconds: 342,
  sentimentScore: 0.72,
};

const REDACTED_PII = {
  customerName: '[REDACTED]',
  accountNumber: '[REDACTED]',
  rawTranscript: '[REDACTED]',
};

function saveRecordAged(recordId, days, overrides = {}) {
  transcriptStore.save({
    recordId,
    ...PII,
    ...NON_PII,
    createdAt: Date.now() - days * MS_PER_DAY,
    ...overrides,
  });
}

function pick(record, fields) {
  return Object.fromEntries(fields.map((field) => [field, record[field]]));
}

function piiOf(recordId) {
  return pick(transcriptStore.findById(recordId), Object.keys(PII));
}

describe('transcript retention', () => {
  beforeEach(() => {
    transcriptStore.findAll().forEach((r) => transcriptStore.remove(r.recordId));
  });

  describe('AC1: redact at 90 days', () => {
    it('T1: redacts all PII fields on a 90-day record', () => {
      saveRecordAged('t1', 90);
      enforceRetention();
      assert.deepStrictEqual(piiOf('t1'), REDACTED_PII);
    });

    it('T2: preserves non-PII fields on a 90-day record', () => {
      saveRecordAged('t2', 90);
      enforceRetention();
      const record = transcriptStore.findById('t2');
      assert.deepStrictEqual(pick(record, Object.keys(NON_PII)), NON_PII);
    });

    it('T3: leaves an 89-day record unchanged', () => {
      saveRecordAged('t3', 89);
      const before = { ...transcriptStore.findById('t3') };
      enforceRetention();
      assert.deepStrictEqual(transcriptStore.findById('t3'), before);
    });

    it('T9: redacts all PII fields on a 91-day record', () => {
      saveRecordAged('t9', 91);
      enforceRetention();
      assert.deepStrictEqual(piiOf('t9'), REDACTED_PII);
    });
  });
});
```

### Step 2: Run and confirm failure

```bash
npm test -- tests/crm/transcript-retention.test.js
```

Expected:
```
Cannot find module '../../src/crm/transcript-retention'
Test Suites: 1 failed, 1 total
Tests:       0 total
```

### Step 3: Write the implementation (GREEN)

Create `src/crm/transcript-retention.js`:

```js
'use strict';

const transcriptStore = require('./transcript-store');

// Privacy Act 2020, PIA-2026-14 (C4): legal constant, not configurable.
// Any change requires new PIA sign-off.
const REDACT_AFTER_DAYS = 90;

const MS_PER_DAY = 86400 * 1000;
const REDACTED_VALUE = '[REDACTED]';

function ageInDays(record, now) {
  return Math.floor((now - record.createdAt) / MS_PER_DAY);
}

function redact(record) {
  const redactedFields = Object.fromEntries(
    transcriptStore.PII_FIELDS.map((field) => [field, REDACTED_VALUE])
  );
  transcriptStore.update(record.recordId, redactedFields);
}

function enforceRetention() {
  const now = Date.now();

  for (const record of transcriptStore.findAll()) {
    if (ageInDays(record, now) >= REDACT_AFTER_DAYS) {
      redact(record);
    }
  }
}

module.exports = { enforceRetention };
```

### Step 4: Run and confirm pass

```bash
npm test -- tests/crm/transcript-retention.test.js
```

Expected:
```
Test Suites: 1 passed, 1 total
Tests:       4 passed, 4 total
```

### Step 5: Commit

```bash
git add src/crm/transcript-retention.js tests/crm/transcript-retention.test.js
git commit -m "feat(crm.4): redact transcript PII at 90 days"
```

---

## Task 2: Purge records at 365 days (AC2, NFR-1)

**Files:** `tests/crm/transcript-retention.test.js`, `src/crm/transcript-retention.js`
**Recommended model class:** fast/cheap

### Step 1: Write the failing tests (RED)

Add after the AC1 `describe` block, inside the outer `describe`:

```js
  describe('AC2: purge at 365 days', () => {
    it('T4: deletes a 365-day record', () => {
      saveRecordAged('t4', 365);
      enforceRetention();
      assert.strictEqual(transcriptStore.findById('t4'), null);
    });

    it('T5: redacts but does not delete a 364-day record', () => {
      saveRecordAged('t5', 364);
      enforceRetention();
      assert.notStrictEqual(transcriptStore.findById('t5'), null);
      assert.deepStrictEqual(piiOf('t5'), REDACTED_PII);
    });

    it('T10: deletes a 366-day record', () => {
      saveRecordAged('t10', 366);
      enforceRetention();
      assert.strictEqual(transcriptStore.findById('t10'), null);
    });
  });
```

### Step 2: Run and confirm failure

```bash
npm test -- tests/crm/transcript-retention.test.js
```

Expected: T4 and T10 fail because the records still exist. T5 already passes; it guards against purging too early.
```
Tests:       2 failed, 5 passed, 7 total
```

### Step 3: Write the implementation (GREEN)

In `src/crm/transcript-retention.js`, replace the threshold comment and constant with:

```js
// Privacy Act 2020, PIA-2026-14 (C4): legal constants, not configurable.
// Any change requires new PIA sign-off.
const REDACT_AFTER_DAYS = 90;
const PURGE_AFTER_DAYS = 365;
```

Replace `enforceRetention` with:

```js
function enforceRetention() {
  const now = Date.now();

  for (const record of transcriptStore.findAll()) {
    const ageDays = ageInDays(record, now);

    if (ageDays >= PURGE_AFTER_DAYS) {
      transcriptStore.remove(record.recordId);
    } else if (ageDays >= REDACT_AFTER_DAYS) {
      redact(record);
    }
  }
}
```

### Step 4: Run and confirm pass

```bash
npm test -- tests/crm/transcript-retention.test.js
```

Expected:
```
Tests:       7 passed, 7 total
```

### Step 5: Commit

```bash
git add src/crm/transcript-retention.js tests/crm/transcript-retention.test.js
git commit -m "feat(crm.4): purge transcript records at 365 days"
```

---

## Task 3: Write retention audit entries (AC3)

**Files:** `tests/crm/transcript-retention.test.js`, `src/crm/transcript-retention.js`
**Recommended model class:** fast/cheap

### Step 1: Write the failing tests (RED)

Add below the `transcriptStore` import:

```js
const auditStore = require('../../src/crm/retention-audit-store');
```

Add below the `piiOf` helper. The audit store has no reset function, so tests use unique record IDs and filter by them:

```js
function auditFor(recordId) {
  return auditStore.findAll().filter((entry) => entry.recordId === recordId);
}

function assertSingleAuditEntry(recordId, action, triggerAgeDays) {
  const startedAt = Date.now();
  enforceRetention();
  const finishedAt = Date.now();

  const entries = auditFor(recordId);
  assert.strictEqual(entries.length, 1);

  const { timestamp, ...rest } = entries[0];
  assert.deepStrictEqual(rest, { recordId, action, triggerAgeDays });
  assert.ok(timestamp >= startedAt && timestamp <= finishedAt);
}
```

Add after the AC2 `describe` block:

```js
  describe('AC3: audit log', () => {
    it('T6: logs REDACTED for a redacted record', () => {
      saveRecordAged('t6', 90);
      assertSingleAuditEntry('t6', 'REDACTED', 90);
    });

    it('T7: logs only PURGED for a purged record', () => {
      saveRecordAged('t7', 365);
      assertSingleAuditEntry('t7', 'PURGED', 365);
    });

    it('T8: records the actual age, not the threshold', () => {
      saveRecordAged('t8-redact', 120);
      saveRecordAged('t8-purge', 400);
      enforceRetention();
      assert.deepStrictEqual(
        auditFor('t8-redact').map((entry) => entry.triggerAgeDays),
        [120]
      );
      assert.deepStrictEqual(
        auditFor('t8-purge').map((entry) => entry.triggerAgeDays),
        [400]
      );
    });

    it('T11: writes no entry for an untouched 89-day record', () => {
      saveRecordAged('t11', 89);
      enforceRetention();
      assert.deepStrictEqual(auditFor('t11'), []);
    });
  });
```

### Step 2: Run and confirm failure

```bash
npm test -- tests/crm/transcript-retention.test.js
```

Expected: T6, T7 and T8 fail because no entries are written. T11 already passes as a guard.
```
Tests:       3 failed, 8 passed, 11 total
```

### Step 3: Write the implementation (GREEN)

In `src/crm/transcript-retention.js`, add below the `transcriptStore` import:

```js
const auditStore = require('./retention-audit-store');
```

Replace `enforceRetention` with:

```js
function enforceRetention() {
  const now = Date.now();

  for (const record of transcriptStore.findAll()) {
    const { recordId } = record;
    const triggerAgeDays = ageInDays(record, now);

    if (triggerAgeDays >= PURGE_AFTER_DAYS) {
      transcriptStore.remove(recordId);
      auditStore.append({ recordId, action: 'PURGED', timestamp: now, triggerAgeDays });
    } else if (triggerAgeDays >= REDACT_AFTER_DAYS) {
      redact(record);
      auditStore.append({ recordId, action: 'REDACTED', timestamp: now, triggerAgeDays });
    }
  }
}
```

### Step 4: Run and confirm pass

```bash
npm test -- tests/crm/transcript-retention.test.js
```

Expected:
```
Tests:       11 passed, 11 total
```

### Step 5: Commit

```bash
git add src/crm/transcript-retention.js tests/crm/transcript-retention.test.js
git commit -m "feat(crm.4): write retention audit entries"
```

---

## Task 4: Keep repeat runs out of the audit log (AC3)

**Files:** `tests/crm/transcript-retention.test.js`, `src/crm/transcript-retention.js`
**Recommended model class:** balanced

### Step 1: Write the failing tests (RED)

Add after the AC3 `describe` block:

```js
  describe('AC3: repeat runs', () => {
    it('T12: does not log an already-redacted record again', () => {
      saveRecordAged('t12', 90);
      enforceRetention();
      enforceRetention();
      assert.strictEqual(auditFor('t12').length, 1);
    });

    it('T13: still purges an already-redacted record at 365 days', () => {
      saveRecordAged('t13', 365, REDACTED_PII);
      enforceRetention();
      assert.strictEqual(transcriptStore.findById('t13'), null);
      assert.deepStrictEqual(
        auditFor('t13').map((entry) => entry.action),
        ['PURGED']
      );
    });
  });
```

### Step 2: Run and confirm failure

```bash
npm test -- tests/crm/transcript-retention.test.js
```

Expected: T12 fails with 2 entries instead of 1. T13 already passes; it guards against the new skip blocking a purge.
```
Tests:       1 failed, 12 passed, 13 total
```

### Step 3: Write the implementation (GREEN)

In `src/crm/transcript-retention.js`, add above `enforceRetention`:

```js
function isRedacted(record) {
  return transcriptStore.PII_FIELDS.every((field) => record[field] === REDACTED_VALUE);
}
```

Replace the `else if` line in `enforceRetention` with:

```js
    } else if (triggerAgeDays >= REDACT_AFTER_DAYS && !isRedacted(record)) {
```

A partially redacted record is still processed, because every PII field must already be redacted for the skip to apply.

### Step 4: Run and confirm pass

```bash
npm test -- tests/crm/transcript-retention.test.js
```

Expected:
```
Tests:       13 passed, 13 total
```

### Step 5: Commit

```bash
git add src/crm/transcript-retention.js tests/crm/transcript-retention.test.js
git commit -m "fix(crm.4): skip already-redacted records on repeat runs"
```

---

## Final verification

1. Run `npm test`. Expected: the full suite passes with no regressions.
2. Check the C4 constants:
   ```bash
   grep -nE "^const (REDACT|PURGE)_AFTER_DAYS" src/crm/transcript-retention.js
   ```
   Expected: two lines, with values `90` and `365`.
3. Check the scope:
   ```bash
   git diff --name-only origin/master...HEAD -- src tests
   ```
   Expected:
   ```
   src/crm/transcript-retention.js
   tests/crm/transcript-retention.test.js
   ```

## Coverage

| Requirement | Tests | Task |
|-------------|-------|------|
| AC1 | T1, T2, T3, T9 | 1 |
| AC2 | T4, T5, T10 | 2 |
| AC3 | T6, T7, T8, T11, T12, T13 | 3, 4 |
| NFR-1: 89 / 90 / 91 days | T3 / T1 / T9 | 1 |
| NFR-1: 364 / 365 / 366 days | T5 / T4 / T10 | 2 |
| C4 | No threshold parameters; constant check | 1, 2, final |

## PR notes for the compliance officer

- Confirm that action **at** day 90 and day 365 is the intended reading of "> 90" and "> 365".
- Decide whether records with an invalid `createdAt` need a follow-up story.
- W1 remains open: the Privacy Commissioner assessment is ongoing and Azure DPA status is unconfirmed.

**Out of scope:** scheduling (crm.5), attachment redaction, Azure DPA, consent workflow, configurable thresholds.

*(End of plan file)*

---

## Handoff

**Self-review:** All six checklist items pass on reading. Tasks: 4 | ACs covered: 3/3, plus NFR-1.

**Pipeline state: not written.** Merge these fields into the crm.4 entry using the skill's fetch-from-master procedure, and set `updatedAt` at write time:

```json
{
  "stage": "implementation-plan",
  "health": "green",
  "tasks": [
    {
      "id": "task-1",
      "name": "Redact PII at 90 days",
      "tddState": "not-started",
      "file": "artefacts/2026-08-01-crm-transcription-rollout/plans/crm.4-plan.md"
    },
    {
      "id": "task-2",
      "name": "Purge records at 365 days",
      "tddState": "not-started",
      "file": "artefacts/2026-08-01-crm-transcription-rollout/plans/crm.4-plan.md"
    },
    {
      "id": "task-3",
      "name": "Write retention audit entries",
      "tddState": "not-started",
      "file": "artefacts/2026-08-01-crm-transcription-rollout/plans/crm.4-plan.md"
    },
    {
      "id": "task-4",
      "name": "Keep repeat runs out of the audit log",
      "tddState": "not-started",
      "file": "artefacts/2026-08-01-crm-transcription-rollout/plans/crm.4-plan.md"
    }
  ]
}
```

Also set the parent epic to `status: "in-progress"`, and leave the feature-level `updatedAt` alone. `.github/context.yml` was not provided, so I used canonical names and default verbosity.

**Next step:** I chose option 1, `/subagent-execution`, which is the skill's recommendation. Save the plan and write the pipeline state first, because the branch-complete gate reads the plan file. If subagents are unavailable, run `/tdd` task by task.