Save path: artefacts/2026-08-01-crm-transcription-rollout/plans/crm.4-plan.md

# Implementation Plan: crm.4, Enforce transcript PII retention policy

**Feature:** 2026-08-01-crm-transcription-rollout
**Story:** crm.4
**Branch:** `feature/crm.4`
**Oversight:** Medium (compliance officer review on PR)
**Test command:** `npm test`

**Goal:** A callable function that redacts transcript PII at 90 days, purges records at 365 days, and audits every action.

**Loaded:** ACs: 3 (plus NFR-1) | Planned tests: 12 | Constraint: C4, where 90 and 365 are compiled-in constants and not configurable.

## Points for the PR reviewer

1. **Boundary wording conflicts.** AC1 and AC2 say "> 90" and "> 365" days. The test plan (T1, T4) and the DoR verification table require action on day 90 and day 365. This plan uses `>=` on whole elapsed days, which also keeps PII no longer than 90 days. The AC wording should be corrected.
2. **Boundary coverage gap.** The test plan marks NFR-1 "Full" but has no 91-day or 366-day tests, which NFR-1 and the DoR require. Both are added here.
3. **Repeat runs.** An already redacted record is skipped until it reaches purge age, so later runs do not write duplicate `REDACTED` audit entries.
4. **Age source.** Age is measured from `createdAt`, as in the test plan. `save()` defaults a missing `createdAt` to now, so a back-filled old call would be retained too long. A non-numeric `createdAt` (such as an ISO string) would never be acted on. Confirm how records are ingested. This story does not modify the store.
5. **Assumptions.** The plan uses Node's built-in `node:test`; if `npm test` runs another runner, adapt the imports. It also assumes `retention-audit-store.js` really stores entries, since it is described as a stub. Check that it is durable before relying on it as compliance evidence.
6. **W1 (acknowledged in DoR).** The Privacy Commissioner assessment is ongoing and Azure DPA status is unconfirmed.

## File map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/crm/transcript-retention.js` | Create | Retention enforcement function |
| `tests/crm/transcript-retention.test.js` | Create | AC1–AC3 and NFR-1 boundary tests |
| `src/crm/transcript-store.js` | Read only | Existing store |
| `src/crm/retention-audit-store.js` | Read only | Existing audit store |

File map confirmation: I took the recommended option, **looks good**.

---

## Task 1: Redact PII at 90 days (AC1, NFR-1 89/90/91)

**Model class:** fast/cheap

### Step 1: Write the failing test

Create `tests/crm/transcript-retention.test.js`:

```js
'use strict';

const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const store = require('../../src/crm/transcript-store');
const { enforceRetention } = require('../../src/crm/transcript-retention');

const DAY_MS = 86400 * 1000;
const RUN_ID = `${process.pid}-${Date.now()}`;
let sequence = 0;

beforeEach(() => {
  for (const record of store.findAll()) store.remove(record.recordId);
});

// IDs are unique because the audit store cannot be cleared.
function seed(ageDays) {
  const recordId = `crm4-${RUN_ID}-${++sequence}`;
  store.save({
    recordId,
    customerName: 'Test Customer',
    accountNumber: 'ACC-0001',
    rawTranscript: 'hello',
    caseId: 'CASE-1',
    agentId: 'AGENT-1',
    callDate: '2026-01-01',
    durationSeconds: 120,
    sentimentScore: 0.5,
    createdAt: Date.now() - ageDays * DAY_MS
  });
  return recordId;
}

function assertRedacted(recordId) {
  const record = store.findById(recordId);
  assert.ok(record, 'record should still exist');
  for (const field of ['customerName', 'accountNumber', 'rawTranscript']) {
    assert.equal(record[field], '[REDACTED]', field);
  }
}

test('AC1/NFR-1: 89-day record is untouched', () => {
  const id = seed(89);
  const before = { ...store.findById(id) };
  enforceRetention();
  assert.deepEqual(store.findById(id), before);
});

test('AC1/NFR-1: 90-day record has PII redacted', () => {
  const id = seed(90);
  enforceRetention();
  assertRedacted(id);
});

test('AC1: non-PII fields are preserved', () => {
  const id = seed(90);
  const before = { ...store.findById(id) };
  enforceRetention();
  const after = store.findById(id);
  for (const field of ['caseId', 'agentId', 'callDate', 'durationSeconds', 'sentimentScore']) {
    assert.equal(after[field], before[field], field);
  }
});

test('AC1/NFR-1: 91-day record has PII redacted', () => {
  const id = seed(91);
  enforceRetention();
  assertRedacted(id);
});
```

### Step 2: Run the test (RED)

Run: `node --test tests/crm/transcript-retention.test.js`
Expected: FAIL with `Cannot find module '../../src/crm/transcript-retention'`.

### Step 3: Implement

Create `src/crm/transcript-retention.js`:

```js
'use strict';

const store = require('./transcript-store');

// Privacy Act 2020, PIA-2026-14 (C4): legal constants. Do not make configurable.
const REDACT_AFTER_DAYS = 90;
const DAY_MS = 86400 * 1000;
const REDACTED = '[REDACTED]';

function enforceRetention() {
  const now = Date.now();
  for (const record of store.findAll()) {
    const ageDays = Math.floor((now - record.createdAt) / DAY_MS);
    if (ageDays >= REDACT_AFTER_DAYS) {
      store.update(record.recordId, Object.fromEntries(store.PII_FIELDS.map((f) => [f, REDACTED])));
    }
  }
}

module.exports = { enforceRetention };
```

### Step 4: Run the test (GREEN)

Run: `node --test tests/crm/transcript-retention.test.js`
Expected: `pass 4`, `fail 0`.

### Step 5: Commit

```bash
git add src/crm/transcript-retention.js tests/crm/transcript-retention.test.js
git commit -m "Redact transcript PII at 90 days (crm.4)"
```

---

## Task 2: Purge records at 365 days (AC2, NFR-1 364/365/366)

**Model class:** fast/cheap

### Step 1: Write the failing tests

Append to `tests/crm/transcript-retention.test.js`:

```js
test('AC2/NFR-1: 364-day record is redacted, not deleted', () => {
  const id = seed(364);
  enforceRetention();
  assertRedacted(id);
});

test('AC2/NFR-1: 365-day record is purged', () => {
  const id = seed(365);
  enforceRetention();
  assert.equal(store.findById(id), null);
});

test('AC2/NFR-1: 366-day record is purged', () => {
  const id = seed(366);
  enforceRetention();
  assert.equal(store.findById(id), null);
});
```

### Step 2: Run the tests (RED)

Run: `node --test tests/crm/transcript-retention.test.js`
Expected: `pass 5`, `fail 2` (the 365 and 366 tests). The 364 test already passes; it guards against purging too early.

### Step 3: Implement

Replace `src/crm/transcript-retention.js` with:

```js
'use strict';

const store = require('./transcript-store');

// Privacy Act 2020, PIA-2026-14 (C4): legal constants. Do not make configurable.
const REDACT_AFTER_DAYS = 90;
const PURGE_AFTER_DAYS = 365;
const DAY_MS = 86400 * 1000;
const REDACTED = '[REDACTED]';

function enforceRetention() {
  const now = Date.now();
  for (const record of store.findAll()) {
    const ageDays = Math.floor((now - record.createdAt) / DAY_MS);
    if (ageDays >= PURGE_AFTER_DAYS) {
      store.remove(record.recordId);
    } else if (ageDays >= REDACT_AFTER_DAYS) {
      store.update(record.recordId, Object.fromEntries(store.PII_FIELDS.map((f) => [f, REDACTED])));
    }
  }
}

module.exports = { enforceRetention };
```

### Step 4: Run the tests (GREEN)

Run: `node --test tests/crm/transcript-retention.test.js`
Expected: `pass 7`, `fail 0`.

### Step 5: Commit

```bash
git add src/crm/transcript-retention.js tests/crm/transcript-retention.test.js
git commit -m "Purge transcript records at 365 days (crm.4)"
```

---

## Task 3: Write retention audit entries (AC3)

**Model class:** balanced

### Step 1: Write the failing tests

Append to `tests/crm/transcript-retention.test.js`:

```js
const auditStore = require('../../src/crm/retention-audit-store');

function entriesFor(recordId) {
  return auditStore.findAll().filter((e) => e.recordId === recordId);
}

function assertEntry(entry, action, triggerAgeDays) {
  assert.equal(entry.action, action);
  assert.equal(entry.triggerAgeDays, triggerAgeDays);
  assert.ok(!Number.isNaN(Date.parse(entry.timestamp)), 'timestamp should be a date');
  assert.deepEqual(Object.keys(entry).sort(), ['action', 'recordId', 'timestamp', 'triggerAgeDays']);
}

test('AC3: redaction is audited', () => {
  const id = seed(90);
  enforceRetention();
  assert.equal(entriesFor(id).length, 1);
  assertEntry(entriesFor(id)[0], 'REDACTED', 90);
});

test('AC3: purge is audited', () => {
  const id = seed(365);
  enforceRetention();
  assert.equal(entriesFor(id).length, 1);
  assertEntry(entriesFor(id)[0], 'PURGED', 365);
});

test('AC3: untouched record is not audited', () => {
  const id = seed(89);
  enforceRetention();
  assert.equal(entriesFor(id).length, 0);
});

test('AC3: a second run does not re-audit a redacted record', () => {
  const id = seed(100);
  enforceRetention();
  enforceRetention();
  assert.equal(entriesFor(id).length, 1);
});

test('AC2/AC3: an already redacted record is still purged and audited', () => {
  const id = seed(365);
  store.update(id, {
    customerName: '[REDACTED]',
    accountNumber: '[REDACTED]',
    rawTranscript: '[REDACTED]'
  });
  enforceRetention();
  assert.equal(store.findById(id), null);
  assert.equal(entriesFor(id).length, 1);
  assertEntry(entriesFor(id)[0], 'PURGED', 365);
});
```

### Step 2: Run the tests (RED)

Run: `node --test tests/crm/transcript-retention.test.js`
Expected: `pass 8`, `fail 4`. The "untouched record" test already passes.

### Step 3: Implement

Replace `src/crm/transcript-retention.js` with:

```js
'use strict';

const store = require('./transcript-store');
const auditStore = require('./retention-audit-store');

// Privacy Act 2020, PIA-2026-14 (C4): legal constants. Do not make configurable.
const REDACT_AFTER_DAYS = 90;
const PURGE_AFTER_DAYS = 365;
const DAY_MS = 86400 * 1000;
const REDACTED = '[REDACTED]';

function isRedacted(record) {
  return store.PII_FIELDS.every((f) => record[f] === REDACTED);
}

function audit(recordId, action, now, triggerAgeDays) {
  auditStore.append({ recordId, action, timestamp: new Date(now).toISOString(), triggerAgeDays });
}

function enforceRetention() {
  const now = Date.now();
  for (const record of store.findAll()) {
    const ageDays = Math.floor((now - record.createdAt) / DAY_MS);
    if (ageDays >= PURGE_AFTER_DAYS) {
      store.remove(record.recordId);
      audit(record.recordId, 'PURGED', now, ageDays);
    } else if (ageDays >= REDACT_AFTER_DAYS && !isRedacted(record)) {
      store.update(record.recordId, Object.fromEntries(store.PII_FIELDS.map((f) => [f, REDACTED])));
      audit(record.recordId, 'REDACTED', now, ageDays);
    }
  }
}

module.exports = { enforceRetention };
```

### Step 4: Run the tests (GREEN)

Run: `node --test tests/crm/transcript-retention.test.js`
Expected: `pass 12`, `fail 0`.

Run: `npm test`
Expected: exit code 0, with no failures and the 12 crm.4 tests included. If they are not included, check the test script's file pattern.

### Step 5: Commit

```bash
git add src/crm/transcript-retention.js tests/crm/transcript-retention.test.js
git commit -m "Audit transcript retention actions (crm.4)"
```

---

## Self-review

- Every task has exact paths, complete code, tests before implementation, expected output and an imperative commit message.
- AC1, AC2, AC3 and NFR-1 are all covered.
- No scheduling, attachment redaction, Azure DPA, consent workflow or configurable thresholds.

## Handoff

**Plan content complete, but not saved to disk.** I have no file or command tools in this session, so save the content above to the path on the first line. None of the tests or commands have been run.

**Pipeline state not updated**, and no timing record was appended. When saving, update this story in `.github/pipeline-state.json` using the skill's fetch-from-master procedure. Set `stage: "implementation-plan"`, `health: "green"`, `updatedAt` to the time of writing, and:

```json
"tasks": [
  { "id": "task-1", "name": "Redact PII at 90 days", "tddState": "not-started", "file": "artefacts/2026-08-01-crm-transcription-rollout/plans/crm.4-plan.md" },
  { "id": "task-2", "name": "Purge records at 365 days", "tddState": "not-started", "file": "artefacts/2026-08-01-crm-transcription-rollout/plans/crm.4-plan.md" },
  { "id": "task-3", "name": "Write retention audit entries", "tddState": "not-started", "file": "artefacts/2026-08-01-crm-transcription-rollout/plans/crm.4-plan.md" }
]
```

Also recompute the parent epic status (`in-progress`), and leave the feature-level `updatedAt` unchanged.

**Next step:** I recommend option 1, /subagent-execution, if subagents are available. Otherwise use /tdd task by task.