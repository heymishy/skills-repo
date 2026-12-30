# Definition of Done: ttp.4, RBNZ FX transaction reporting

**Feature:** Trans-Tasman Retail Payments
**Epic:** Regulatory Compliance — Payments
**PR:** #318, merged 2026-06-12
**Assessed:** 2026-12-30
**Mode:** Inline artefacts. No files saved and no pipeline state updated.

## Verdict: COMPLETE WITH DEVIATIONS ⚠️

**The code meets all three ACs on the supplied test evidence, but NFR-1 (compliance sign-off) is not met. No live FX report may be submitted until sign-off is documented. This story is not release-ready.**

> **Check this now:** the compliance review was scheduled for **2026-06-20**, more than six months before this assessment. Nothing supplied says whether it happened. Confirm its outcome, and whether any FX report has been submitted to RBNZ. A submission without documented sign-off would breach NFR-1 and should be escalated to Compliance.

## AC coverage

| AC | Result | Evidence | Verification strength | Deviation |
|----|--------|----------|-----------------------|-----------|
| AC1: report created with required fields | ✅ | T1, T2 passing | `unit` | None found |
| AC2: passes RBNZ schema validation | ✅ | T3 passing against portal SDK schema v2.3 | `unit` | None found |
| AC3: queued as PENDING within 2 business days | ✅ | T4, T5 passing | `unit` | None found |

The evidence comes from the PR description and test plan summary. I did not inspect the code or run the tests. I tagged all three `unit` as a conservative choice, because the bundle does not say whether dependencies were mocked.

Limits of this evidence:
- **AC1:** T2's description does not mention AUD equivalent, counterparty entity name or report reference. T1 covers "all required fields", but neither description shows that reference uniqueness is tested.
- **AC2:** this shows conformance to the SDK schema, not acceptance by the live portal. Submission is outside this story.
- **AC3:** the summary does not show whether weekends and public holidays are tested in the business-day calculation.

## Out-of-scope check

✅ No violation found. The changes listed for PR #318 are report generation, validation, queueing and tests. None of the six excluded items appears.

## Test plan coverage

- **Tests:** T1–T5 are implemented and reported as 5/5 passing. The PR description does not say that this was a CI run.
- **GAP-1 (Compliance, HIGH):** NFR-1 has no completed verification. I chose a tracked follow-up rather than RISK-ACCEPT, since the sign-off is still required.
- **CSS-layout gaps:** none.
- **UI-evidence gate:** not applicable.

## NFR check

| NFR | Status | Evidence |
|-----|--------|----------|
| NFR-1: RBNZ FX reporting format v2.3, with Compliance review and sign-off | ❌ **Not met** | T3 supports schema conformance. No Compliance review or sign-off is recorded. |

## Deviations

1. **NFR-1 sign-off outstanding at merge.** The PR was merged before the review to unblock ttp.5. The DoR warning W1 allows COMPLETE WITH DEVIATIONS if there is a tracked follow-up, so the verdict depends on actions 1 and 2 below being tracked.

## Follow-up actions

1. **Obtain and document Compliance sign-off** on the generated report format against v2.3. Suggested owner: Compliance lead with the story owner. Due: overdue if the 2026-06-20 review did not happen.
2. **Put a hold on submission** in the ops runbook, or a technical block, until sign-off is recorded. PENDING status alone is not shown to prevent manual submission.
3. **Resolve when the gate applies.** NFR-1 requires sign-off before the first live *submission*, while W1 says before live *processing*. I recommend applying the stricter one at `ttp-go-live-gate`, because processing without the ability to submit could miss the 2-business-day deadline.
4. **Confirm the AC1 and AC3 test limits** noted above, and add tests if they are missing.

## Metric signal

**M4: Trans-Tasman payment channel adoption (monthly eligible payment volume)**
- **Signal:** not-yet-measured
- **Evidence note:** the supplied metric context says the feature is not yet in production, so there is no eligible payment volume to measure. Confirm this is still current.
- **Date measured:** null

## Source issue closure

Not checked. No source issue is given in the story.

## Summary

| Item | Result |
|------|--------|
| ACs satisfied | 3/3 |
| Deviations | 1 (NFR-1) |
| Test gaps | 1 (GAP-1) |
| Verification strength | 3 unit, 0 integration-real-code, 0 live-verified, 0 production-observed |
| UI-evidence gate | N/A |
| Release ready | **No** |

**State to record outside this mode:**
- **Story:** `dodStatus: "complete"`, `prStatus: "merged"`, `health: "amber"`, `releaseReady: false`, with NFR-1 sign-off as the blocker.
- **Guardrail:** NFR-1 as `not-met`.
- **Metric:** register the M4 deferral.

**Next step:** do not run `/release` for this story until NFR-1 is signed off. Whether the rest of the feature is DoD-complete cannot be determined from this bundle. If it is, run `/trace` before `/release`.