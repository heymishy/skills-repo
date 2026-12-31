# Definition of Done: ttp.4, RBNZ FX transaction reporting

**Verdict: COMPLETE WITH DEVIATIONS ⚠️. Not release-ready, and no live FX report may be submitted until Compliance signs off.**

**Feature:** Trans-Tasman Retail Payments
**PR:** #318, merged 2026-06-12
**DoD run:** 2026-12-30
**Oversight level:** High

> 🔴 **Urgent: the NFR-1 compliance review is unaccounted for.** It was scheduled for 2026-06-20, more than six months ago. Nothing supplied shows whether it happened or what it found. Confirm this now, and confirm that no FX report has been submitted to RBNZ.

I chose COMPLETE WITH DEVIATIONS over INCOMPLETE. DoR warning W1 allows either, provided the deviation has a tracked follow-up. All three ACs are met, and NFR-1 requires sign-off before the first live submission rather than before merge.

## AC coverage

| AC | Result | Evidence | Verification strength |
|----|--------|----------|----------------------|
| AC1: report created with required fields | ✅ | T1 and T2 pass | `unit` |
| AC2: passes RBNZ schema validation | ✅ | T3 passes against the portal SDK schema v2.3 | `integration-real-code` |
| AC3: queued as PENDING within 2 business days | ✅ | T4 and T5 pass | `unit` |

- **Strength tags:** the `unit` tags are a conservative assumption, because the summary does not say what T1, T2, T4 and T5 mock.
- **AC2 limit:** the result shows conformance to the SDK schema, not acceptance by the live RBNZ portal.
- **AC3 point to confirm:** the evidence does not say how "business day" treats New Zealand public holidays.
- **UI-evidence gate:** not applicable, as no AC describes browser behaviour.

## Out-of-scope check

✅ **No violations found** in the PR description. It lists only report generation, schema validation, queueing and tests. I did not inspect the diff.

## Test plan coverage

- **Tests:** T1–T5 are implemented, and the PR reports 5/5 passing. No CI run output was supplied, and I ran no tests.
- **NFR-1:** no test or completed review covers it (GAP-1, Compliance, HIGH).
- **CSS layout gaps:** none.

## NFR check

| NFR | Status | Evidence |
|-----|--------|----------|
| NFR-1: conforms to RBNZ FX format v2.3, with documented Compliance sign-off | ❌ **Not met** (sign-off not evidenced) | T3 supports schema conformance. No review outcome or sign-off is documented. |

The NFR profile should not move to `Verified`. A passing schema test does not replace the Compliance review.

## Deviations

**DEV-1: NFR-1 sign-off outstanding.** PR #318 was merged before the review, to unblock ttp.5. W1 anticipated this gap, but it does not remove the sign-off requirement. I have not recorded a RISK-ACCEPT.

## Follow-up actions

| # | Action | Owner | Due |
|---|--------|-------|-----|
| 1 | Establish whether the 2026-06-20 review happened. If it did, attach the sign-off. If not, rebook it. | Compliance, chased by story owner | Immediately |
| 2 | Confirm that no FX report has been submitted to RBNZ. If one has, escalate to Compliance as a breach of NFR-1. | Ops and Compliance | Immediately |
| 3 | Make sign-off a blocking step in the manual submission runbook and in `ttp-go-live-gate`. The PR description shows no code control for this. | Ops and feature owner | Before go-live |
| 4 | At review, confirm that v2.3 is still the current RBNZ specification. | Compliance | With action 1 |
| 5 | Confirm the holiday handling for the 2-business-day calculation. | Engineering | Before go-live |

## Metric signal

**M4: Trans-Tasman payment channel adoption (monthly eligible payment volume)**
- **Signal:** `not-yet-measured`
- **Evidence note:** The metric context says the feature is not yet in production. FX reporting is a prerequisite for live processing, so payment volume cannot be measured until full go-live.
- **Date measured:** null

## Source issue closure

Not checked. No source issue was supplied, and I cannot run commands here.

## Summary

| | |
|---|---|
| ACs satisfied | 3/3 |
| Deviations | 1 (DEV-1) |
| Test gaps | None among T1–T5. NFR-1 remains unverified (GAP-1). |
| Verification strength | 2 `unit`, 1 `integration-real-code`, 0 `live-verified`, 0 `production-observed` |
| UI-evidence gate | N/A |
| Release ready | **No** |

**Not done in this run:** because the artefacts were supplied inline, I saved no DoD file, updated no pipeline state and registered no M4 deferral. I also did not run the feature-completion trace check. Do not proceed to `/release` while DEV-1 is open.