# Definition of Done: ttp.4 RBNZ FX transaction reporting

**Verdict: COMPLETE WITH DEVIATIONS ⚠️ (not release-ready)**

All 3 ACs are satisfied, but NFR-1 (compliance format review) has no sign-off evidence. **No live FX report may be submitted until that sign-off is documented.**

**PR:** #318, merged 2026-06-12
**DoR:** PROCEED WITH CONDITIONS, High oversight
**Assessed:** 2026-12-30, from the inline bundle only. I did not inspect the code or CI, or re-run any tests.

## AC coverage

| AC | Satisfied | Evidence | Verification strength | Deviation |
|----|-----------|----------|-----------------------|-----------|
| AC1: report created with required fields | ✅ | T1, T2 passing (per PR); `fx-report-generator.js` | `unit` (assumed) | None |
| AC2: passes RBNZ schema validation | ✅ | T3 passing against portal SDK schema v2.3 | `unit` (assumed) | None |
| AC3: queued as PENDING within 2 business days | ✅ | T4, T5 passing; `fx-report-queue.js` | `unit` (assumed) | None |

- **Strength tags:** The bundle doesn't say whether the tests use mocks, so I used the weakest tag. None of the ACs claims a live external effect, so this doesn't block ✅.
- **AC2 limit:** Passing the SDK schema doesn't prove that the live portal accepts the report or that Compliance approves the format.
- **UI-evidence gate:** N/A, as there are no browser-observable ACs.

**Points to confirm in the tests (not recorded as deviations):**
- **AC1:** T2 doesn't name the AUD equivalent, counterparty entity name or report reference. Confirm T1 asserts these, including that the reference is unique.
- **AC2:** The summary describes only a passing report. Confirm that missing fields and out-of-range amounts are rejected.
- **AC3:** Confirm the business-day calculation handles weekends and NZ public holidays.

## Out-of-scope check

✅ **No violations found in the PR description.** The listed changes cover only report generation, validation and queueing. The PR explicitly excludes AUSTRAC reporting and DIA registration, and describes no portal submission, AML/CFT or SWIFT work.

## Test plan coverage

- **Tests:** 5/5 implemented and passing, per the PR.
- **CSS-layout-dependent gaps:** None.
- **GAP-1 (Compliance, HIGH):** Open. NFR-1 has no completed verification.

## NFR check

| NFR | Status | Evidence |
|-----|--------|----------|
| NFR-1: RBNZ format specification v2.3 | ⚠️ Schema conformance tested | T3 |
| NFR-1: Compliance review and documented sign-off | ❌ **Not evidenced** | Review was scheduled for 2026-06-20; no outcome supplied |

**The scheduled review date passed about six months ago.** The bundle doesn't show whether the review happened, slipped or raised findings.

Merging before the review did not itself breach NFR-1, which requires sign-off before the first live submission. DoR W1 also anticipated this position.

## Metric signal

**M4: Trans-Tasman payment channel adoption**
- **Signal:** `not-yet-measured`
- **Evidence note:** The feature is not yet in production. ttp.4 is a compliance prerequisite, and M4 can't be measured until full go-live.
- **Date measured:** null

## Deviations

| ID | Deviation | Severity | Handling |
|----|-----------|----------|----------|
| D1 | NFR-1 compliance sign-off outstanding at merge, with no evidence since | HIGH | Blocks live submission; tracked by follow-ups 1 to 3 |

## Follow-up actions

| # | Action | Suggested owner | Due |
|---|--------|-------|-----|
| 1 | Confirm the outcome of the 2026-06-20 review and attach the documented sign-off | Compliance team; named person needed | Now overdue |
| 2 | If the review didn't happen, reschedule it. If it raised findings, create a remediation story | Compliance and story owner | Before go-live |
| 3 | Add NFR-1 sign-off as an explicit condition of the release checklist or `ttp-go-live-gate` | Release owner | Before /release |
| 4 | Confirm no live FX report has been submitted without sign-off | Payments ops | Immediately |
| 5 | Confirm the AC1 to AC3 test points above | Engineering | Before go-live |

COMPLETE WITH DEVIATIONS depends on the sign-off being tracked under DoR W1. If actions 1 to 3 aren't given a named owner and tracked, **treat this story as INCOMPLETE**.

## Completion summary

> **Definition of done: COMPLETE WITH DEVIATIONS ⚠️**
>
> ACs satisfied: 3/3
> Deviations: 1 recorded (HIGH, compliance)
> Test gaps: 1 (GAP-1)
> Verification strength: 3 unit (assumed) / 0 integration-real-code / 0 live-verified / 0 production-observed
> UI-evidence gate: N/A
> Release ready: **No**, blocked on NFR-1 sign-off

- **Pipeline state:** Not updated, because this ran on inline artefacts. No DoD file, timing record or M4 deferral was written. In a normal run, this result would set `releaseReady: false`, `health: "amber"` and the NFR-1 guardrail to `not-met`.
- **Source issue:** Not checked, as none was supplied.
- **Feature completion:** The status of the other stories wasn't supplied. Once all are DoD-complete, run `/trace` before `/release`.

**Do you have the outcome of the 2026-06-20 compliance review?** If sign-off was given, send me the reference and I can reassess D1 and release readiness.