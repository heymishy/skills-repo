# Definition of Done: ttp.4, RBNZ FX transaction reporting

**Feature:** Trans-Tasman Retail Payments
**Epic:** Regulatory Compliance — Payments
**PR:** #318, merged 2026-06-12
**Assessed:** 2026-12-31
**DoR:** PROCEED WITH CONDITIONS (W1, W2), oversight High

## Verdict: COMPLETE WITH DEVIATIONS ⚠️

All three ACs are satisfied, but **NFR-1 compliance sign-off is not evidenced. Do not make a live FX report submission until it is.** DoR W1 allows either this verdict with a tracked follow-up, or INCOMPLETE. I chose this one because NFR-1 requires sign-off before the first live submission, not before merge, and the feature is not in production.

**The review was scheduled for 2026-06-20, more than six months ago.** Nothing supplied says whether it happened, was rescheduled or was missed. Check this first.

## AC coverage

| AC | Status | Evidence | Verification strength |
|----|--------|----------|----------------------|
| AC1: report created with all required fields | ✅ | T1 (all required fields), T2 (date, net amount, rate, LEI), reported passing | `unit` |
| AC2: passes RBNZ portal schema validation | ✅ | T3, using the portal SDK schema v2.3 validator | `integration-real-code` |
| AC3: queued as PENDING within 2 business days | ✅ | T4, T5, reported passing | `unit` |

- **Test levels:** the artefacts don't say whether T1, T2, T4 and T5 use mocks, so I tagged them `unit` as the cautious choice.
- **AC1:** the test summary doesn't explicitly mention uniqueness of the report reference number.
- **AC2:** this shows conformance to the SDK schema, not acceptance by the live portal.
- **AC3:** the summary doesn't say whether weekends and New Zealand public holidays are tested.

**UI-evidence gate:** N/A, no browser-observable ACs.

## Out-of-scope check

✅ No violations found, based on the PR description and file list (I did not see the diff). No AML/CFT, AUSTRAC, DIA, SWIFT notification or portal submission work is listed.

## Test plan coverage

- T1–T5 are implemented, and the PR reports 5/5 passing. A CI run was not supplied.
- There are no CSS-layout-dependent gaps.
- **GAP-1 (compliance, high):** NFR-1 has no completed verification. W1 acknowledges the timing, but does not count as sign-off.

## NFR check

| NFR | Status | Evidence |
|-----|--------|----------|
| NFR-1: conforms to FX reporting format v2.3, with documented compliance sign-off | ❌ Not met | T3 supports schema conformance. There is no record of compliance review or sign-off. |

The NFR profile should stay `Active`, with the guardrail recorded as `not-met`.

## Metric signal

**M4: Trans-Tasman payment channel adoption (monthly eligible payment volume)**
- **Signal:** not-yet-measured
- **Evidence note:** the feature is not yet in production. FX reporting is a compliance prerequisite, and M4 cannot be measured until full go-live.
- **Date measured:** null

This rests on the supplied metric state. If the feature has gone live since then, reassess M4 and urgently check whether any reports are due.

## Source issue closure

Not checked. No source issue was supplied.

## Deviations and follow-up actions

**Deviation:** PR #318 was merged before the NFR-1 compliance review, to unblock ttp.5.

| # | Action | Owner (suggested) | Due |
|---|--------|-------------------|-----|
| 1 | Confirm the outcome of the 2026-06-20 review. If there is no documented sign-off, reschedule it. | Compliance team and story owner | Now |
| 2 | Make sign-off a condition of live processing in `ttp-go-live-gate`. Otherwise reports could queue without being submittable, and the reporting deadline could be missed. | Feature owner | Before go-live |
| 3 | At review, confirm that v2.3 is still the current RBNZ format specification. | Compliance team | With action 1 |
| 4 | Confirm that the ops runbook for manual submission exists and meets the deadline. | Operations | Before go-live |

## Completion summary

- **ACs satisfied:** 3/3
- **Deviations:** 1
- **Test gaps:** 1 (GAP-1, NFR-1)
- **Verification strength:** 2 unit, 1 integration-real-code, 0 live-verified, 0 production-observed
- **Release ready:** **No** (`releaseReady: false`, `health: amber`, blocker: NFR-1 sign-off not evidenced)

This was an inline evaluation run, so no artefact was saved, and pipeline state, timing and the M4 deferral record were not written. `/release` should wait until NFR-1 is resolved and the feature's other stories are DoD-complete.