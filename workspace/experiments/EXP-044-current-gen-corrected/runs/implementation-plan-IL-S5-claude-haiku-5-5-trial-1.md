Save path: artefacts/2026-08-01-crm-transcription-rollout/plans/crm.4-plan.md

**I could not write this file or update `pipeline-state.json`.** This environment has no file-write or command tools. The full plan is below so it can be saved to the path above. The state update (fetch `origin/master`, merge this story's entry, write back, then append the timing record) must be run by someone with repository access.

**Decisions made without confirmation (non-interactive run):**
- **Threshold operator:** The AC wording says "> 90 days" and "> 365 days", but the test plan says the 90-day and 365-day records are acted on (T1, T4). The plan uses `>=`, which matches the test plan. Legal should confirm this against PIA-2026-14, since it is a compliance boundary.
- **Idempotency:** The test plan does not cover re-running the job. I added T9 so a second run does not write duplicate REDACTED audit entries.
- **Test runner:** The repo's test convention is not in the inputs, so the tests use `node:test`. Switch if the repo uses a different runner.

---

# Implementation Plan — crm.4 Enforce transcript PII retention policy

**Feature:** 2026-08-01-crm-transcription-rollout
**Story:** crm.4
**Branch:** `feature/crm.4`
**Oversight:** Medium (compliance officer review on PR)
**Test command:** `npm test`

## File map

| Action | Path | Responsibility |
|--------|------|----------------|
| Create | `tests/crm/transcript-retention.test.js` | All retention tests (RED first) |
| Create | `src/crm/transcript-retention.js` | Retention job and compiled-in constants |
| Unchanged | `src/crm/transcript-store.js` | Read and update via existing API |
| Unchanged | `src/crm/retention-audit-store.js` | Append audit entries via existing API |

---

## Task 1 — AC1: Redact PII at 90 days (RED)

**Goal:** 90-day records have PII redacted. Non-PII fields are preserved. 89-day records are untouched.

**Step 1: Write the failing test file (covers AC1 and NFR-1 lower boundary)**

Create `tests/crm/transcript-retention.test.js`:

```js
'use strict';
const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const store = require('../../src/crm/transcript-store');
const audit = require('../../src/crm/retention-audit-store');
const {
  runRetention,
  REDACT_AFTER_DAYS,
  PURGE_AFTER_DAYS,
} = require('../../src/crm/transcript-retention');

const DAY_MS = 86400000;
const NOW = Date.UTC(2026, 11, 31);
const seeded = [];

function seed(recordId, ageDays) {
  seeded.push(recordId);
  store.save({
    recordId,
    customerName: 'Jane Doe',
    accountNumber: 'ACC-123',
    rawTranscript: 'hello, I am calling about my account',
    caseId: 'CASE-1',
    agentId: 'AG-7',
    callDate: '2026-01-01',
    durationSeconds: 312,
    sentimentScore: 0.42,
    createdAt: NOW - ageDays * DAY_MS,
  });
}

function auditFor(recordId) {
  return audit.findAll().filter((e) => e.recordId === recordId);
}

afterEach(() => {
  for (const id of seeded.splice(0)) store.remove(id);
});

// T1
test('T1: record at exactly 90 days has PII redacted', () => {
  seed('r-90', 90);
  runRetention(NOW);
  const r = store.findById('r-90');
  assert.equal(r.customerName, '[REDACTED]');
  assert.equal(r.accountNumber, '[REDACTED]');
  assert.equal(r.rawTranscript, '[REDACTED]');
});

// T2
test('T2: non-PII fields preserved on redacted record', () => {
  seed('r-90-nonpii', 90);
  runRetention(NOW);
  const r = store.findById('r-90-nonpii');
  assert.equal(r.caseId, 'CASE-1');
  assert.equal(r.agentId, 'AG-7');
  assert.equal(r.callDate, '2026-01-01');
  assert.equal(r.durationSeconds, 312);
  assert.equal(r.sentimentScore, 0.42);
});

// T3
test('T3: 89-day record is untouched', () => {
  seed('r-89', 89);
  const before = { ...store.findById('r-89') };
  runRetention(NOW);
  assert.deepEqual(store.findById('r-89'), before);
});

// Constants contract (C4)
test('C4: thresholds are compiled-in constants 90 and 365', () => {
  assert.equal(REDACT_AFTER_DAYS, 90);
  assert.equal(PURGE_AFTER_DAYS, 365);
});
```

**Step 2: Run tests — expect RED**

```
npm test
```

Expected: the run exits non-zero. The error is `Cannot find module '../../src/crm/transcript-retention'`. No implementation exists yet.

**Commit (after RED is confirmed):**
```
test(crm.4): add failing tests for 90-day PII redaction
```

---

## Task 2 — NFR-1 boundary: 91-day record (RED)

**Step 1: Append to the test file**

```js
// NFR-1 boundary: just past redaction threshold
test('NFR-1: 91-day record is redacted, not purged', () => {
  seed('r-91', 91);
  runRetention(NOW);
  const r = store.findById('r-91');
  assert.ok(r, 'record must still exist');
  assert.equal(r.customerName, '[REDACTED]');
});
```

**Step 2: Run tests — expect RED**

```
npm test
```

Expected: fails with the same missing-module error.

**Commit:**
```
test(crm.4): add NFR-1 boundary test at 91 days
```

---

## Task 3 — AC2: Purge at 365 days; NFR-1 upper boundary (RED)

**Step 1: Append to the test file**

```js
// T4
test('T4: record at 365 days is deleted', () => {
  seed('r-365', 365);
  runRetention(NOW);
  assert.equal(store.findById('r-365'), null);
});

// T5
test('T5: record at 364 days is redacted, not deleted', () => {
  seed('r-364', 364);
  runRetention(NOW);
  const r = store.findById('r-364');
  assert.ok(r, 'record must still exist');
  assert.equal(r.customerName, '[REDACTED]');
  assert.equal(r.rawTranscript, '[REDACTED]');
});

// NFR-1 boundary: 366 days
test('NFR-1: 366-day record is deleted', () => {
  seed('r-366', 366);
  runRetention(NOW);
  assert.equal(store.findById('r-366'), null);
});
```

**Step 2: Run tests — expect RED**

```
npm test
```

Expected: fails with the same missing-module error.

**Commit:**
```
test(crm.4): add failing tests for 365-day purge and 364/366 boundaries
```

---

## Task 4 — AC3: Audit entries and idempotency (RED)

**Step 1: Append to the test file**

```js
// T6
test('T6: REDACTED audit entry written for 90-day record', () => {
  seed('r-audit-90', 90);
  runRetention(NOW);
  const entries = auditFor('r-audit-90');
  assert.equal(entries.length, 1);
  assert.equal(entries[0].action, 'REDACTED');
});

// T7
test('T7: PURGED audit entry written for 365-day record', () => {
  seed('r-audit-365', 365);
  runRetention(NOW);
  const entries = auditFor('r-audit-365');
  assert.equal(entries.length, 1);
  assert.equal(entries[0].action, 'PURGED');
});

// T8
test('T8: audit entry has correct triggerAgeDays and timestamp', () => {
  seed('r-audit-age', 90);
  runRetention(NOW);
  const [entry] = auditFor('r-audit-age');
  assert.equal(entry.triggerAgeDays, 90);
  assert.equal(entry.timestamp, new Date(NOW).toISOString());
});

// No audit for untouched records
test('AC3: no audit entry for untouched 89-day record', () => {
  seed('r-audit-89', 89);
  runRetention(NOW);
  assert.equal(auditFor('r-audit-89').length, 0);
});

// T9 (added — idempotency across repeated runs)
test('T9: re-running retention does not duplicate REDACTED audit entries', () => {
  seed('r-idem', 90);
  runRetention(NOW);
  runRetention(NOW);
  assert.equal(auditFor('r-idem').length, 1);
});
```

**Step 2: Run tests — expect RED**

```
npm test
```

Expected: fails with the same missing-module error.

**Commit:**
```
test(crm.4): add failing tests for retention audit entries and idempotency
```

---

## Task 5 — Implement retention job (GREEN)

**Step 1: Create `src/crm/transcript-retention.js`**

```js
'use strict';
const transcriptStore = require('./transcript-store');
const retentionAudit = require('./retention-audit-store');

// C4 — PIA-2026-14. Compiled-in constants. Do NOT make configurable.
const REDACT_AFTER_DAYS = 90;
const PURGE_AFTER_DAYS = 365;

const DAY_MS = 86400000;
const REDACTED = '[REDACTED]';

function runRetention(now = Date.now()) {
  const summary = { redacted: 0, purged: 0 };
  const timestamp = new Date(now).toISOString();

  for (const record of transcriptStore.findAll()) {
    const ageMs = now - record.createdAt;
    const triggerAgeDays = Math.floor(ageMs / DAY_MS);

    if (ageMs >= PURGE_AFTER_DAYS * DAY_MS) {
      transcriptStore.remove(record.recordId);
      retentionAudit.append({
        recordId: record.recordId,
        action: 'PURGED',
        timestamp,
        triggerAgeDays,
      });
      summary.purged++;
    } else if (ageMs >= REDACT_AFTER_DAYS * DAY_MS) {
      const alreadyRedacted = transcriptStore.PII_FIELDS.every(
        (f) => record[f] === REDACTED
      );
      if (alreadyRedacted) continue;

      const fields = {};
      for (const f of transcriptStore.PII_FIELDS) fields[f] = REDACTED;
      transcriptStore.update(record.recordId, fields);
      retentionAudit.append({
        recordId: record.recordId,
        action: 'REDACTED',
        timestamp,
        triggerAgeDays,
      });
      summary.redacted++;
    }
  }

  return summary;
}

module.exports = { runRetention, REDACT_AFTER_DAYS, PURGE_AFTER_DAYS };
```

**Step 2: Run tests — expect GREEN**

```
npm test
```

Expected: all tests in `transcript-retention.test.js` pass (T1–T9, the NFR-1 boundaries at 91 and 366, and the C4 constants test). Exit code 0.

**Commit:**
```
feat(crm.4): enforce 90-day redaction and 365-day purge of transcript PII
```

---

## Task 6 — Self-review and handoff

- [x] File paths are exact.
- [x] Tests (Tasks 1–4) appear before implementation (Task 5).
- [x] Every run command has expected output.
- [x] Commit messages are imperative.
- [x] Scope is limited to AC1–AC3 and NFR-1. No scheduling, attachment redaction, configurable thresholds, or Azure DPA.
- [x] Boundaries covered: 89, 90, 91, 364, 365, 366.

**Open items for the PR (compliance review, Medium oversight):**
1. Confirm `>=` at exactly 90 and 365 days against PIA-2026-14 (see Decisions above).
2. Confirm the audit `timestamp` format (ISO 8601 of the run's `now`) matches what the audit consumers expect.