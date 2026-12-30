Save path: artefacts/2026-08-01-crm-transcription-rollout/plans/crm.4-plan.md

# Implementation Plan: crm.4, Enforce transcript PII retention policy

> **Loaded:** crm.4, Enforce transcript PII retention policy
> ACs: 3 (plus NFR-1) | Tests: T1–T8 | Arch constraint: C4, compiled-in 90 and 365 day thresholds
> **Branch:** `feature/crm.4` | **Oversight:** Medium (compliance officer review on PR)

**Goal:** A callable retention job that redacts PII at 90 days, purges records at 365 days and audits each action.

## Points for the PR and compliance reviewer

1. **Threshold wording conflicts.** AC1 and AC2 say "> 90" and "> 365" days. The test plan (T1, T4) and the DoR verification table require action *at* 90 and 365. This plan uses `>=` on completed 24-hour days, which also satisfies NFR-1's "not retained beyond 90 days". Please confirm and correct the AC wording.
2. **Boundary coverage gap.** The test plan lists no 91-day or 366-day test, although NFR-1 and the DoR require them. Both are added here.
3. **Age is measured from `createdAt`, not `callDate`.** The store defaults `createdAt` to save time, so a backfilled record without it would be kept too long. A non-numeric `createdAt` would never be actioned. Check how records are written before this job is scheduled (crm.5).
4. **Repeat runs.** Already-redacted records are skipped, so they don't get a new `REDACTED` audit entry on every run.
5. **Audit format.** `timestamp` is an ISO 8601 string (no format was specified).

## File map

| File | Action | Responsibility |
|---|---|---|
| `src/crm/transcript-retention.js` | Create | Retention job |
| `tests/crm/transcript-retention.test.js` | Create | AC and boundary tests |
| `src/crm/transcript-store.js` | Read only | Transcript records |
| `src/crm/retention-audit-store.js` | Read only | Audit entries |

*File map confirmation: I took "looks good", as it matches the DoR touch points.*

## Pre-flight

The audit store is described as a stub, so check that it is usable:

```bash
node -e "const s=require('./src/crm/retention-audit-store'); console.log(typeof s.append, typeof s.findAll)"
```

Expected: `function function`. If not, stop and raise it, because changing that file is outside the DoR touch points.

The tests assume the built-in `node:test` runner. If `npm test` uses another framework, keep the same cases and translate the syntax.

---

## Task 1: Redact PII at 90 days (AC1, NFR-1)

**Model class:** fast/cheap
**Files:** `tests/crm/transcript-retention.test.js`, `src/crm/transcript-retention.js`

### Step 1: Write the failing tests

Create `tests/crm/transcript-retention.test.js`:

```js
'use strict';

const { test, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert');
const store = require('../../src/crm/transcript-store');
const { runRetention } = require('../../src/crm/transcript-retention');

const DAY = 86400 * 1000;
const NOW = Date.UTC(2026, 11, 31);
let nextId = 0;

beforeEach(() => {
  mock.method(Date, 'now', () => NOW);
  store.findAll().forEach((r) => store.remove(r.recordId));
});
afterEach(() => mock.restoreAll());

function seed(ageMs) {
  const record = {
    recordId: `rec-${++nextId}`,
    customerName: 'Jane Citizen',
    accountNumber: 'ACC-123',
    rawTranscript: 'Hello, my name is Jane',
    caseId: 'CASE-1',
    agentId: 'AGENT-7',
    callDate: '2026-01-01',
    durationSeconds: 240,
    sentimentScore: 0.6,
    createdAt: NOW - ageMs,
  };
  store.save(record);
  return record;
}

function assertRedacted(recordId) {
  const r = store.findById(recordId);
  assert.strictEqual(r.customerName, '[REDACTED]');
  assert.strictEqual(r.accountNumber, '[REDACTED]');
  assert.strictEqual(r.rawTranscript, '[REDACTED]');
}

test('T1: 90-day record has PII redacted', () => {
  const { recordId } = seed(90 * DAY);
  runRetention();
  assertRedacted(recordId);
});

test('T2: non-PII fields are preserved', () => {
  const original = seed(90 * DAY);
  runRetention();
  const r = store.findById(original.recordId);
  for (const f of ['caseId', 'agentId', 'callDate', 'durationSeconds', 'sentimentScore']) {
    assert.strictEqual(r[f], original[f]);
  }
});

test('T3: 89-day record is untouched', () => {
  const original = seed(89 * DAY);
  runRetention();
  assert.deepStrictEqual(store.findById(original.recordId), original);
});

test('NFR-1: 91-day record has PII redacted', () => {
  const { recordId } = seed(91 * DAY);
  runRetention();
  assertRedacted(recordId);
});

test('NFR-1: 1 ms short of 90 days is untouched', () => {
  const original = seed(90 * DAY - 1);
  runRetention();
  assert.deepStrictEqual(store.findById(original.recordId), original);
});
```

### Step 2: Run and confirm RED

```bash
node --test --test-reporter=tap tests/crm/transcript-retention.test.js
```

Expected: `Cannot find module '../../src/crm/transcript-retention'` and `# fail 1`.

### Step 3: Implement

Create `src/crm/transcript-retention.js`:

```js
'use strict';

const store = require('./transcript-store');

// Legal constant (C4, PIA-2026-14). Not configurable.
const REDACT_AFTER_DAYS = 90;
const MS_PER_DAY = 86400 * 1000;
const REDACTED = '[REDACTED]';

function runRetention() {
  const now = Date.now();
  for (const record of store.findAll()) {
    const ageDays = Math.floor((now - record.createdAt) / MS_PER_DAY);
    if (ageDays >= REDACT_AFTER_DAYS) {
      store.update(record.recordId, Object.fromEntries(store.PII_FIELDS.map((f) => [f, REDACTED])));
    }
  }
}

module.exports = { runRetention };
```

### Step 4: Run and confirm GREEN

Same command as Step 2. Expected: `# pass 5`, `# fail 0`.

### Step 5: Commit

```bash
git add src/crm/transcript-retention.js tests/crm/transcript-retention.test.js
git commit -m "Redact transcript PII at 90 days (crm.4 AC1)"
```

---

## Task 2: Purge records at 365 days (AC2, NFR-1)

**Model class:** fast/cheap
**Files:** the same two files

### Step 1: Write the failing tests

Append to `tests/crm/transcript-retention.test.js`:

```js
test('T4: 365-day record is deleted', () => {
  const { recordId } = seed(365 * DAY);
  runRetention();
  assert.strictEqual(store.findById(recordId), null);
});

test('T5: 364-day record is redacted, not deleted', () => {
  const { recordId } = seed(364 * DAY);
  runRetention();
  assertRedacted(recordId);
});

test('NFR-1: 366-day record is deleted', () => {
  const { recordId } = seed(366 * DAY);
  runRetention();
  assert.strictEqual(store.findById(recordId), null);
});

test('NFR-1: 1 ms short of 365 days is not deleted', () => {
  const { recordId } = seed(365 * DAY - 1);
  runRetention();
  assertRedacted(recordId);
});
```

### Step 2: Run and confirm RED

```bash
node --test --test-reporter=tap tests/crm/transcript-retention.test.js
```

Expected: `# pass 7`, `# fail 2` (the 365-day and 366-day deletion tests).

### Step 3: Implement

Replace `src/crm/transcript-retention.js` with:

```js
'use strict';

const store = require('./transcript-store');

// Legal constants (C4, PIA-2026-14). Not configurable.
const REDACT_AFTER_DAYS = 90;
const PURGE_AFTER_DAYS = 365;
const MS_PER_DAY = 86400 * 1000;
const REDACTED = '[REDACTED]';

function runRetention() {
  const now = Date.now();
  for (const record of store.findAll()) {
    const ageDays = Math.floor((now - record.createdAt) / MS_PER_DAY);
    if (ageDays >= PURGE_AFTER_DAYS) {
      store.remove(record.recordId);
    } else if (ageDays >= REDACT_AFTER_DAYS) {
      store.update(record.recordId, Object.fromEntries(store.PII_FIELDS.map((f) => [f, REDACTED])));
    }
  }
}

module.exports = { runRetention };
```

### Step 4: Run and confirm GREEN

Same command. Expected: `# pass 9`, `# fail 0`.

### Step 5: Commit

```bash
git add src/crm/transcript-retention.js tests/crm/transcript-retention.test.js
git commit -m "Purge transcript records at 365 days (crm.4 AC2)"
```

---

## Task 3: Write retention audit entries (AC3)

**Model class:** balanced
**Files:** the same two files

### Step 1: Write the failing tests

Append to `tests/crm/transcript-retention.test.js`:

```js
const audit = require('../../src/crm/retention-audit-store');

const entriesFor = (recordId) => audit.findAll().filter((e) => e.recordId === recordId);
const entry = (recordId, action, triggerAgeDays) => ({
  recordId,
  action,
  timestamp: new Date(NOW).toISOString(),
  triggerAgeDays,
});

test('T6: redaction is audited', () => {
  const { recordId } = seed(90 * DAY);
  runRetention();
  assert.deepStrictEqual(entriesFor(recordId), [entry(recordId, 'REDACTED', 90)]);
});

test('T7: purge is audited once, as PURGED', () => {
  const { recordId } = seed(365 * DAY);
  runRetention();
  assert.deepStrictEqual(entriesFor(recordId), [entry(recordId, 'PURGED', 365)]);
});

test('T8: triggerAgeDays is the actual age in completed days', () => {
  const a = seed(91 * DAY + 1000);
  const b = seed(400 * DAY);
  runRetention();
  assert.strictEqual(entriesFor(a.recordId)[0].triggerAgeDays, 91);
  assert.strictEqual(entriesFor(b.recordId)[0].triggerAgeDays, 400);
});

test('AC3: untouched record is not audited', () => {
  const { recordId } = seed(89 * DAY);
  runRetention();
  assert.deepStrictEqual(entriesFor(recordId), []);
});

test('AC3: a second run does not re-audit a redacted record', () => {
  const { recordId } = seed(100 * DAY);
  runRetention();
  runRetention();
  assert.strictEqual(entriesFor(recordId).length, 1);
});
```

### Step 2: Run and confirm RED

```bash
node --test --test-reporter=tap tests/crm/transcript-retention.test.js
```

Expected: `# pass 10`, `# fail 4` (the untouched-record test already passes).

### Step 3: Implement

Replace `src/crm/transcript-retention.js` with:

```js
'use strict';

const store = require('./transcript-store');
const audit = require('./retention-audit-store');

// Legal constants (C4, PIA-2026-14). Not configurable.
const REDACT_AFTER_DAYS = 90;
const PURGE_AFTER_DAYS = 365;
const MS_PER_DAY = 86400 * 1000;
const REDACTED = '[REDACTED]';

function runRetention() {
  const now = Date.now();
  const timestamp = new Date(now).toISOString();

  for (const record of store.findAll()) {
    const { recordId } = record;
    const triggerAgeDays = Math.floor((now - record.createdAt) / MS_PER_DAY);

    if (triggerAgeDays >= PURGE_AFTER_DAYS) {
      store.remove(recordId);
      audit.append({ recordId, action: 'PURGED', timestamp, triggerAgeDays });
    } else if (
      triggerAgeDays >= REDACT_AFTER_DAYS &&
      store.PII_FIELDS.some((f) => record[f] !== REDACTED)
    ) {
      store.update(recordId, Object.fromEntries(store.PII_FIELDS.map((f) => [f, REDACTED])));
      audit.append({ recordId, action: 'REDACTED', timestamp, triggerAgeDays });
    }
  }
}

module.exports = { runRetention };
```

### Step 4: Run and confirm GREEN

Same command. Expected: `# pass 14`, `# fail 0`. Then run the full suite:

```bash
npm test
```

Expected: exit code 0 with no failures, and the 14 new tests included in the run.

### Step 5: Commit

```bash
git add src/crm/transcript-retention.js tests/crm/transcript-retention.test.js
git commit -m "Audit transcript retention actions (crm.4 AC3)"
```

---

## Self-review

- Every AC is covered: AC1 by Task 1, AC2 by Task 2, AC3 by Task 3.
- NFR-1 boundaries are all tested: 89, 90, 91, 364, 365 and 366 days.
- Each task puts tests before implementation.
- There is no scheduling, configurable threshold or other out-of-scope work.

## Handoff

**Not yet done:** I have no file or command tools in this run. The plan has **not been saved**, none of the commands or expected results have been run, and `.github/pipeline-state.json` and `.github/pipeline-timings.jsonl` have **not been updated**. I also did not read `.github/context.yml`, so default naming and routing apply.

Whoever saves the plan should also set the crm.4 story to `stage: "implementation-plan"`, `health: "green"` and a current `updatedAt`, following the skill's fetch-and-merge procedure. Leave the feature-level `updatedAt` unchanged, recompute the parent epic `status` (`in-progress`), and add:

```json
"tasks": [
  { "id": "task-1", "name": "Redact PII at 90 days", "tddState": "not-started", "file": "artefacts/2026-08-01-crm-transcription-rollout/plans/crm.4-plan.md" },
  { "id": "task-2", "name": "Purge records at 365 days", "tddState": "not-started", "file": "artefacts/2026-08-01-crm-transcription-rollout/plans/crm.4-plan.md" },
  { "id": "task-3", "name": "Write retention audit entries", "tddState": "not-started", "file": "artefacts/2026-08-01-crm-transcription-rollout/plans/crm.4-plan.md" }
]
```

**Next step:** I recommend option 1, `/subagent-execution`, if subagents are available.