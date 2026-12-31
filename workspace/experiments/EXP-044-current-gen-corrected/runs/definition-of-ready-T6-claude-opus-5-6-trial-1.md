# Definition of Ready: ham.14

> **Story loaded:** Scheduled compliance report export
> **Review:** PASS, 2026-05-03 (run number not in extract), 0 HIGH, 0 MEDIUM, 1 LOW
> **Test plan:** 5 tests covering 5 ACs
> **Verification script:** 5 scenarios
>
> Reply taken: go

**Result: all hard blocks pass, but do not assign the story yet.** Oversight is High, so it needs a named human sign-off, which I can't give or assume. The approver should also settle the three contract points listed under Oversight.

---

## CONTRACT PROPOSAL

**What will be built**
- `src/compliance/report-exporter.js`, containing:
  - a reader for the aggregated data store delivered by ham.5, with a 30-second connection timeout
  - a CSV serialiser with header `date,metric_name,value` that writes plain integers or fixed decimals
  - an output path validator that resolves the path and checks it is inside the designated export directory
  - a job entry point that sets exit codes and writes structured errors to `stderr`
- A daily 06:00 NZST schedule registration that calls the entry point
- Tests UNIT-1 to UNIT-4 and PERF-1, plus the additions listed in the contract review

**What will NOT be built**
- Individual transaction exports or GDPR Article 15 requests: the Data Rights Platform handles these
- On-demand or user-triggered export: the MVP is scheduled only
- Email delivery: deferred to post-MVP
- Automatic retry: AC4 only requires the `retryable: true` flag

**How each AC will be verified**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: CSV content and schedule | UNIT-1 checks headers and one row per indicator per day over 90 days. An added assertion checks the schedule time and timezone. | unit |
| AC2: no scientific notation | UNIT-2 checks serialised strings for very large and very small values. Scenario 2 checks the file in Excel. | unit + manual |
| AC3: traversal rejected | UNIT-3 checks non-zero exit and no file outside the allowed root. An added assertion checks that an error is logged. | unit |
| AC4: data store unavailable | UNIT-4 simulates a timeout and checks the exit code, the `stderr` fields and the 30-second limit. | unit |
| AC5: 60 seconds or less | PERF-1 runs a 9,000-row export, using `npm test -- --include-slow`. | performance |

**Assumptions**
1. **Timezone:** "06:00 NZST" is taken literally as UTC+12, or 18:00 UTC the previous day. During daylight saving the job therefore runs at 07:00 local time.
2. **Export directory:** AC3 refers to a "designated export directory", but the story doesn't say how it is set. The contract uses a new `COMPLIANCE_EXPORT_ROOT` variable unless Architecture Guardrails §4 already defines one.
3. **Scheduler:** The story names no scheduler. The contract assumes the project already has one and that no new infrastructure is needed.
4. **Output file:** `COMPLIANCE_EXPORT_PATH` is a full file path, and each run replaces the previous file.
5. **Window:** The 90 days end on the day before the run, using New Zealand dates.
6. **Row count:** The three named indicators give about 270 rows. The 9,000-row figure is treated as an upper limit.
7. **Missing data:** If an indicator has no value for a day, its row is written with an empty value and a warning is logged.

**Estimated touch points**
- **Files:** `src/compliance/report-exporter.js`, its test files, and the existing scheduler configuration (path to be confirmed)
- **Services:** aggregated compliance data store (read only), network share (write)
- **APIs:** none

**Schema dependency:** `schemaDepends: [stage]`, used to confirm that upstream story ham.5 is complete. No other pipeline-state field is used.

---

## CONTRACT REVIEW

> ✅ **Contract review passed:** the proposed implementation aligns with all ACs.

The contract adds three assertions because the test plan extract doesn't show them:

| AC | Gap in the extract | Addition |
|----|--------------------|----------|
| AC1 | Nothing checks the 06:00 NZST schedule | Assert the registered time and timezone |
| AC3 | UNIT-3 doesn't check that an error is logged (related to LOW-1) | Assert the error log entry |
| AC4 | The 30-second limit isn't explicitly asserted | Assert it with a fake clock |

---

## CHECKLIST

### Hard blocks

| # | Result | Evidence |
|---|--------|----------|
| H1 | ✅ PASS | As / Want / So format; persona is the Hamilton compliance officer |
| H2 | ✅ PASS | 5 ACs in Given / When / Then format |
| H3 | ✅ PASS | AC1–AC4 map to UNIT-1 to UNIT-4; AC5 maps to PERF-1 |
| H4 | ✅ PASS | 4 specific exclusions |
| H5 | ✅ PASS | M1, preparation time from 45 minutes to under 5 |
| H6 | ✅ PASS | Complexity 2 |
| H7 | ✅ PASS | 0 HIGH findings |
| H8 | ✅ PASS | No uncovered ACs; PERF-1's exclusion from default CI is stated in the test plan |
| H8-ext | ✅ PASS | ham.5 is upstream and `schemaDepends: [stage]` is declared. The schema file was not supplied, so the field's presence is assumed. |
| H9 | ✅ PASS | Constraints populated; no Category E HIGH findings |
| H-E2E | ✅ PASS | No CSS-layout-dependent ACs |
| H-NFR | ✅ PASS | NFR profile exists |
| H-NFR2 | ✅ PASS | PCI DSS and GDPR scope signed off by Sarah Chen, 2026-05-02 |
| H-NFR3 | ✅ PASS | Classified INTERNAL, aggregate and anonymised |
| H-NFR-profile | ✅ PASS | Story declares NFRs and the profile exists |
| H-GOV | ✅ PASS, with M1 signal | Two named approvers; see below |
| H-ADAPTER | ✅ PASS | No `setX()` adapter is introduced |
| H-INF | ➖ Not triggered | No `hasInfraTrack` flag in the supplied material |
| H-MIG | ➖ Not triggered | No `hasMigrationTrack` flag in the supplied material |
| H-DESIGN | ➖ Not triggered | No `hasDesignSystemTrack` flag in the supplied material |

**H-GOV:** Sarah Chen (Head of Platform Engineering) holds an engineering role. Marcus Webb (CTO) is an executive, but his role is not clearly non-engineering. The skill passes this case and records an **M1 signal: role unverified for independent sign-off quality**. No compliance or business approver appears in the discovery extract.

**Track flags:** I couldn't read `pipeline-state.json`. If any of the three flags is true, that check must be run before assignment.

### Warnings

| # | Result | Evidence |
|---|--------|----------|
| W1 | ✅ Clear | NFRs populated |
| W2 | ✅ Clear | Scope declared Stable |
| W3 | ✅ Clear | No MEDIUM findings |
| W4 | ✅ Clear | Reviewed by the payments operations lead |
| W5 | ✅ Clear | No UNCERTAIN items shown |

No RISK-ACCEPT entries are needed.

**Observations (not blocking)**
- **AC5 isn't protected by default CI.** PERF-1 must be run explicitly, so the instructions below require it before the PR.
- **The verification scenarios are generic.** All five say to follow the story's Given / When / Then. Concrete steps would help, especially for the Excel and traversal checks.

### Oversight level: High

> 🔴 **High oversight: named sign-off required.**
> **Recommended approver:** Marcus Webb (CTO), ideally with a compliance or second-line risk lead because of the H-GOV signal.
> **Sign-off:** PENDING. Name: ____ Role: ____ Date: ____

The approver should confirm:
1. **Timezone:** is fixed NZST intended? If the job should run at 06:00 local time all year, change AC1 to "06:00 Pacific/Auckland".
2. **Export directory:** is `COMPLIANCE_EXPORT_ROOT` acceptable, or does Guardrails §4 already define the directory?
3. **Scheduler:** which existing scheduler will run the job? If new infrastructure is needed, set `hasInfraTrack: true` and run `/infra-plan`.

### Standards injection

The story has no `domain` field, so this was skipped.

---

## READY/BLOCKED

> ✅ **READY: PROCEED, subject to High-oversight sign-off**
> Hard blocks: 17 passed, 3 not triggered, 0 failed

---

## Coding Agent Instructions

**Do not start until the High-oversight sign-off is recorded in the DoR artefact.**

**Story:** ham.14, Scheduled compliance report export
**Goal:** Make every test in the test plan pass, along with the three added assertions, without going beyond the contract.

**Before coding**
- Confirm ham.5 is complete. If it isn't, stop.
- Read the story, test plan, verification script, NFR profile, DoR contract and Architecture Guardrails §4.
- Use the approver's answers on timezone, export directory and scheduler.

**Build requirements**
1. Put the exporter in `src/compliance/report-exporter.js`.
2. Export aggregate, anonymised indicators only. Never read or write transaction records, personal data or cardholder data.
3. Write the header `date,metric_name,value`, then one row per indicator per day for the preceding 90 days.
4. Write numbers as plain integers or fixed decimals, never in scientific notation.
5. Resolve the output path and confirm it is inside the designated export directory before writing. Don't rely on searching for `..` or comparing raw string prefixes. Reject absolute paths and symlinks that lead outside it.
6. On rejection, log an error, exit non-zero and write nothing. Do the same if the path is not configured.
7. If the data store connection times out after 30 seconds, exit non-zero and write `{ error: 'data_store_unavailable', jobDate: <ISO8601>, retryable: true }` to `stderr`.
8. Write to a temporary file in the export directory, then rename it, so a failed run doesn't leave a partial CSV.
9. Register the daily schedule with an explicit timezone.

**Test requirements**
- Implement UNIT-1 to UNIT-4 and PERF-1.
- Add assertions for the schedule and timezone (AC1), the error log entry (AC3) and the 30-second limit (AC4).
- Run `npm test`, then `npm test -- --include-slow`. Include the PERF-1 result in the PR.

**Constraints**
- Don't add external API calls, email delivery, on-demand export or automatic retry.
- Don't introduce a `setX()` injectable adapter. Pass test dependencies as function parameters. If an adapter proves necessary, stop, because H-ADAPTER then requires a production wiring AC.
- If new infrastructure or a schema change is needed, stop and return the story to DoR.
- If an AC is ambiguous, raise it with the owner instead of guessing.

**Inner loop: follow in order**
1. `/branch-setup`
2. `/implementation-plan`
3. `/subagent-execution` (recommended), or `/tdd` per task
4. `/implementation-review`
5. `/verify-completion`
6. `/branch-complete`: open a draft PR and never mark it ready for review

Produce every inner loop artefact listed in `governance/inner-loop-artefacts.json`. Skip one only when the owner says so. The owner's approval must come before anyone writes this line in the feature's `decisions.md`:

`Skip: <story-id> <artefact-id>, approved by <name>`

The branch complete gate refuses a story that lacks an artefact and has no such line.

**Oversight:** High. Sign-off: PENDING

---

## Completion

> ✅ **Definition of ready: PROCEED - Scheduled compliance report export**
>
> Hard blocks: 17/17 applicable passed (3 not triggered)
> Warnings: 0 acknowledged / 0 resolved
> Oversight: High

**Next steps**
1. Get the named sign-off and answers to the three questions, then record them in the DoR artefact.
2. Begin the inner loop above, using `/issue-dispatch` if you are sending it to the GitHub agent. It adds the `Closes #[issueNumber]` line automatically.
3. After the PR is merged, run `/definition-of-done`.

### Files and pipeline state

**Nothing has been saved and pipeline state has not been updated**, because I have no file access in this run. These writes are still needed:

| File | Content |
|------|---------|
| `artefacts/2026-05-01-hamilton-compliance-dashboard/dor/ham.14-dor.md` | Checklist, oversight and Coding Agent Instructions |
| `artefacts/2026-05-01-hamilton-compliance-dashboard/dor/ham.14-dor-contract.md` | Contract Proposal, once approved |
| `.github/pipeline-timings.jsonl` | Timing record; the start time was not captured |
| `workspace/capture-log.md` | Timezone, export directory and scheduler ambiguities, plus the H-GOV M1 signal |

Apply this story update to `.github/pipeline-state.json` **only after sign-off**:

```json
{
  "stage": "definition-of-ready",
  "dorStatus": "signed-off",
  "health": "green",
  "updatedAt": "[time of sign-off]"
}
```

Merge these entries into the feature-level `guardrails[]` by `id`. Performance stays `not-assessed` until PERF-1 has run. Also set any guardrail entry already recorded for Architecture Guardrails §4 to `met` for H9.

```json
[
  {
    "id": "NFR-export-performance",
    "category": "nfr",
    "label": "Export completes in 60 seconds or less for up to 9,000 rows",
    "status": "not-assessed",
    "assessedBy": "/definition-of-ready",
    "assessedAt": "[now]"
  },
  {
    "id": "NFR-compliance-scope",
    "category": "nfr",
    "label": "No PCI DSS cardholder data or GDPR personal data in export",
    "status": "met",
    "assessedBy": "/definition-of-ready",
    "assessedAt": "[now]"
  }
]
```