# Definition of Done: ttp.4 RBNZ FX transaction reporting

**Verdict: COMPLETE WITH DEVIATIONS. Not release-ready.**

All 3 ACs are satisfied, but NFR-1 (Compliance team sign-off on the report format) was not met at merge. **Live processing must stay blocked until that sign-off is documented.**

| Field | Value |
|---|---|
| Feature / epic | Trans-Tasman Retail Payments / Regulatory Compliance: Payments |
| PR | #318, merged 2026-06-12 |
| DoR verdict | PROCEED WITH CONDITIONS (W1, W2 acknowledged) |
| Oversight | High |
| Assessment date | 2026-12-31 |
| Entry conditions | Met: PR merged; story, test plan and DoR supplied |

**Why not INCOMPLETE:** DoR W1 allows either verdict while sign-off is outstanding. I chose COMPLETE WITH DEVIATIONS because the ACs are met and NFR-1 falls due before the first live submission, not at merge. This depends on Follow-up Action 1 being tracked.

**Evidence basis:** this assessment uses the supplied summaries and PR description. I did not inspect the merged code or a CI run.

## AC Coverage

| AC | Status | Evidence | Verification strength | Deviation |
|---|---|---|---|---|
| **AC1:** report created with required fields | ✅ | T1 (all required fields), T2 (correct date, net amount, rate, LEI) | `unit` | None. See test depth note. |
| **AC2:** passes RBNZ schema validation | ✅ | T3, using portal SDK schema v2.3, the version NFR-1 names | `integration-real-code` | None |
| **AC3:** queued as PENDING within 2 business days | ✅ | T4 (PENDING status), T5 (timestamp) | `unit` | None. See test depth note. |

- **Tag basis:** the bundle does not say whether T1, T2, T4 and T5 use mocks, so I used the weaker tag.
- **Limit of AC2:** T3 shows conformance to the SDK schema. It does not show that the live portal accepts the report, or that Compliance approves the format. AC2 therefore cannot stand in for NFR-1.
- **UI-evidence gate:** N/A, as there are no browser-observable ACs.

## Scope Check

✅ **No violations found.** The PR lists only the report generator, submission queue and tests. It adds no AML/CFT, AUSTRAC, DIA, SWIFT or portal submission work.

## Test Plan Coverage

**Tests:** 5/5 implemented and passing, as reported in the PR. No CI link was supplied.

| Gap | Risk | Handling |
|---|---|---|
| **GAP-1 (Compliance, HIGH):** NFR-1 has no completed verification | A non-conforming report could be submitted to the regulator | Open: Action 1 |
| **Test depth, AC1:** the T2 summary does not mention AUD equivalent, counterparty name or reference uniqueness | Fields could be present but wrong, or references duplicated | Confirm or add tests: Action 3 |
| **Test depth, AC3:** the T5 summary does not mention weekends or public holidays | The 2-business-day deadline could be miscalculated | Confirm or add tests: Action 3 |

**CSS-layout-dependent gaps:** none.

## NFR Check

| NFR | Status | Evidence |
|---|---|---|
| **NFR-1:** conforms to format spec v2.3 | ⚠️ Partial | T3 passes against the v2.3 schema |
| **NFR-1:** Compliance review and documented sign-off | ❌ Not met | Review was scheduled for 2026-06-20, after the merge. No outcome was supplied. |

The scheduled review date has now passed. The review may have taken place, but **without a documented outcome, NFR-1 remains unmet**.

## Deviations

**D1: Merged without Compliance sign-off (HIGH)**
- The PR was merged to unblock ttp.5. DoR W1 anticipated this, so it is not a DoR breach.
- The PR's commitment to obtain sign-off before the first live submission is not an enforced control. The bundle shows no technical or runbook block.
- **Go-live itself needs to be blocked, not just submission.** Once live settlements begin, the 2-business-day window starts. Holding reports for sign-off at that point could cause late reporting.
- I do not recommend a RISK-ACCEPT, because this is a regulatory prerequisite.

## Source Issue Closure

Not checked. The bundle contains no source issue reference.

## Metric Signal

**M4: Trans-Tasman payment channel adoption**
- **Measurement possible:** Not yet
- **Signal:** `not-yet-measured`
- **Evidence note:** The feature is recorded as not yet in production. FX reporting is a compliance prerequisite, so M4 cannot be measured until full go-live.
- **Date measured:** null

## Follow-up Actions

| # | Action | Suggested owner | Due |
|---|---|---|---|
| 1 | Confirm the outcome of the 2026-06-20 review. Link the sign-off, or complete the review if it did not happen. Fix and retest any format findings. | Compliance team, with ttp.4 story owner | **Before go-live** |
| 2 | Add NFR-1 sign-off as a blocking condition on `ttp-go-live-gate` and in the ops submission runbook. | Feature owner / Ops | **Before go-live** |
| 3 | Confirm that tests cover AUD equivalent, counterparty name, reference uniqueness, weekends and public holidays. Add any that are missing. | Engineering | Before go-live |
| 4 | Confirm that no live report has already been submitted without sign-off. If one has, escalate to Compliance. | Ops / Compliance | Immediately |
| 5 | Measure M4. | Product | After go-live |

## Completion Summary

> **Definition of done: COMPLETE WITH DEVIATIONS ⚠️**
>
> ACs satisfied: 3/3
> Deviations: 1 recorded (D1)
> Test gaps: 1 formal gap (GAP-1), plus 2 test depth checks
> Verification strength: 2 unit / 1 integration-real-code / 0 live-verified / 0 production-observed
> UI-evidence gate: N/A

**Pipeline state:** not updated and no artefact saved, as this is an inline run. The values to record are:
- `dodStatus: "complete"`, `prStatus: "merged"`
- `releaseReady: false`, `health: "amber"`
- `blocker: "NFR-1 Compliance sign-off not documented; required before go-live"`
- NFR-1 guardrail: `status: "not-met"`
- M4: `signal: "not-yet-measured"`, `lastMeasured: null`, with a deferred item registered

**Next step:** do not run `/release` yet. Close Actions 1 and 2, confirm that every story in the feature is DoD-complete, then run `/trace` first.