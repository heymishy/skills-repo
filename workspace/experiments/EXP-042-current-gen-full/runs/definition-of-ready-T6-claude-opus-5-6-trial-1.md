# Definition of Ready: ham.14, Scheduled compliance report export

**Verdict: ❌ BLOCKED. One hard block failed: H6, complexity is not rated.**

> **Story loaded:** Scheduled compliance report export
> **Review:** PASS, 2026-05-03 (0 HIGH, 0 MEDIUM, 1 LOW; run number not shown)
> **Test plan:** 5 tests covering 5 ACs
> **Verification script:** not included, so assumed to exist; scenario count unknown

I took "go" at the confirmation prompt. I have no file access in this run, so nothing has been saved, and checks that rely on documents I wasn't given are marked.

---

## CONTRACT PROPOSAL

**What will be built:**
- `src/compliance/report-exporter.js`, which:
  - reads the 90-day aggregated indicators from the ham.5 data store, with a 30-second connection timeout
  - writes a CSV with the header `date,metric_name,value` and one row per indicator per day
  - writes numbers as plain integers or fixed-decimal strings
  - resolves the output path and rejects anything outside the designated export directory before writing
  - on timeout, writes the structured error to `stderr` and exits non-zero
- A job entry point and a 06:00 NZST schedule registration.

**What will NOT be built:**
- Transaction-level exports or GDPR Article 15 requests, which the Data Rights Platform handles.
- On-demand exports, because the MVP is scheduled only.
- Email delivery, which is deferred to post-MVP.

**How each AC will be verified:**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: daily CSV, headers, 90-day rows | UNIT-1 for content, **plus a new test** of the 06:00 NZST schedule | unit |
| AC2: no scientific notation | UNIT-2 on written values, plus a manual Excel check in the verification script | unit + manual |
| AC3: traversal rejected | UNIT-3: non-zero exit, no file outside the allowed root, log error asserted (LOW-1) | unit |
| AC4: store unavailable | UNIT-4: mocked timeout, exit code and `stderr` payload | unit |
| AC5: ≤ 60 seconds at 9,000 rows | PERF-1, run with `npm test -- --include-slow` | performance |

**Assumptions:**
- The network share is already mounted and writable by the job.
- The data store is passed as a function argument, so no `setX()` adapter is introduced.
- The designated export directory is defined separately from `COMPLIANCE_EXPORT_PATH`. The story does not say where.
- "NZST" means fixed UTC+12, so the job runs at 07:00 local time during daylight saving.

**Estimated touch points:**
- **Files:** `src/compliance/report-exporter.js`, its test file, and the schedule configuration (location not named in the story)
- **Services:** ham.5 aggregated data store, network share
- **APIs:** none

**schemaDepends:** `[]`. The ham.5 dependency is on its data store, not on any pipeline-state field.

---

## CONTRACT REVIEW

> ✅ **Contract review passed.** The proposed implementation aligns with all ACs, provided the AC1 schedule test and AC2 Excel check above are included.

---

## CHECKLIST

| # | Result | Evidence |
|---|--------|----------|
| H1 | PASS | As a / I want / So that, with the persona "Hamilton compliance officer" |
| H2 | PASS | 5 ACs in Given / When / Then |
| H3 | PASS | Every AC maps to at least one test |
| H4 | PASS | 4 specific exclusions |
| H5 | PASS | M1, from 45 minutes to < 5 minutes per day |
| **H6** | **FAIL** | **No complexity rating anywhere in the story** |
| H7 | PASS | 0 HIGH findings |
| H8 | PASS | No AC is uncovered, but AC1's schedule trigger is untested (see below) |
| H8-ext | PASS | ham.5 is upstream; `schemaDepends: []` declared, so there are no fields to check |
| H9 | PASS | Constraints populated; no HIGH findings |
| H-E2E | PASS | No `CSS-layout-dependent` ACs |
| H-NFR | PASS | NFR profile exists |
| H-NFR2 | PASS | Compliance scope signed off by Sarah Chen, 2026-05-02 |
| H-NFR3 | PASS | Classified INTERNAL |
| H-NFR-profile | PASS | Story declares NFRs and the profile exists |
| H-GOV | PASS, with M1 signal | See the note below |
| H-ADAPTER | PASS | No injectable adapter in the story or contract |
| H-INF | Skipped | No `hasInfraTrack` flag shown; pipeline state not supplied |
| H-MIG | Skipped | No `hasMigrationTrack` flag shown; pipeline state not supplied |
| H-DESIGN | Skipped | No `hasDesignSystemTrack` flag shown; pipeline state not supplied |

**H-GOV note:** Sarah Chen (Head of Platform Engineering) holds an engineering role. Marcus Webb (CTO) is an executive whose role is not clearly non-engineering. The skill passes that case but records an M1 signal: *role unverified for independent sign-off quality*. This is a close call, and I recommend adding a compliance or product approver to the discovery artefact.

---

## READY/BLOCKED

> ❌ **BLOCKED - 1 hard block failed**
>
> **H6 Complexity is rated:** the story has no complexity field.
> **Fix:** the story owner adds a complexity rating to the story artefact. I suggest **2 (moderate)** if you use a 1–3 scale: the export is simple, but scheduling, path security and the network share add some uncertainty.
>
> Resolve this and re-run /definition-of-ready.

### Fix in the same edit
These are not hard blocks, but they could cause rework or a wrong implementation:

1. **Scope stability (W2):** it is not declared. Add it beside the complexity rating, or W2 will be raised on the re-run.
2. **Export directory (AC3):** name the allowed root and where it is configured. Without it, the traversal check has nothing to compare against.
3. **Schedule (AC1):** confirm whether the job runs at fixed NZST or 06:00 local time all year, name the scheduler, and add a schedule test to the test plan.
4. **Excel display (AC2):** Excel can show plain integers of 12 or more digits in scientific notation, even when the CSV is correct. Confirm whether AC2 covers the file contents or the Excel display.

### Confirm before the re-run
- **ham.5** is complete, as the story requires.
- **Pipeline flags:** `hasInfraTrack` is correct, given the new scheduled job and network share.
- **Verification script (W4):** a domain expert has reviewed it.
- **Test plan gaps (W5):** no UNCERTAIN items remain in the full test plan.
- **PERF-1:** the NFR profile records that it is excluded from CI. The test plan says so, but the supplied extract does not show it.

**Warnings, oversight and standards injection:** not processed, because the skill stops at a failed hard block. No risks have been accepted on your behalf. The parent epic was not supplied, so the oversight level must be read from it on the re-run. The story also has no `domain` field, so no standards would be injected.

---

## CODING AGENT INSTRUCTIONS

**Withheld.** This block is issued only when all hard blocks pass. Do not assign ham.14 to the coding agent yet.

---

## State update

**Pipeline state has not been updated**, because I cannot write files in this run. Apply this to the ham.14 entry in `.github/pipeline-state.json`, setting `updatedAt` to the time of the write:

```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H6 Complexity is rated: story has no complexity rating",
  "updatedAt": "<ISO 8601 time of write>"
}
```

Also still to be written:
- the guardrail entries for H9 and the NFRs
- the timing record in `.github/pipeline-timings.jsonl`
- a `workspace/capture-log.md` entry (source: agent-auto) covering the H6 blocker, the H-GOV M1 signal, and the AC1 and AC3 ambiguities