**Note on this run:** I can't read or write files or run scripts here, so I've produced the discovery artefact inline. Saving to `artefacts/2026-12-31-credit-limit-model-retrain/discovery.md`, the pipeline state update, and the deferred-item registration all need to be run separately.

---

# Discovery: Credit Limit Increase Model Retraining

**Feature slug (proposed):** `2026-12-31-credit-limit-model-retrain`
**Status:** Draft (not approved)

## Problem

The automatic credit limit increase (CLI) recommendation model for existing enterprise credit card accounts has degraded. Its Gini coefficient fell from 0.71 at deployment to 0.63 on a recent holdout evaluation. The credit risk team attributes this to post-COVID shifts in spending and repayment behaviour. A model that ranks customers less accurately gives weaker CLI recommendations, which affects both credit risk exposure and the quality of offers to customers.

## Personas

- **Credit risk team (model owner):** Maintains and retrains the CLI model. Encounters the problem when holdout monitoring shows Gini decline. Impact: the current model cannot be relied on to rank CLI candidates accurately.
- **Existing enterprise cardholders:** Receive CLI recommendations from the model. Encounter the change when they receive or do not receive a limit increase offer. Impact: offers may be mis-targeted under the degraded model.
- **MRM committee (reviewer):** Reviews model changes before production. Encounters this at the bi-monthly review. Impact: gates the timeline.

## Why now

Holdout Gini has fallen 0.08 points from deployment, and the offline retraining and evaluation work is complete. The MRM committee's next slot is about 8 weeks away.

## MVP scope

Replace the production CLI model for existing enterprise card accounts with the retrained model, following MRM approval, a staging integration test, and deployment. The MVP is complete when the retrained model serves CLI recommendations in production with no regression on the internal disparity metric.

**Deferred:** Any post-deployment model monitoring redesign, and any further retraining cadence changes. Both are outside this change.

## Out of scope

- **Decision thresholds:** Explicitly unchanged, so the change is isolated to the model's ranking output.
- **Lending product terms:** Explicitly unchanged.
- **New applicants and new-account acquisition:** This covers existing accounts only. Acquisition scoring is a different model and decision context.
- **Retraining cadence or monitoring framework redesign:** Separate initiative; this change only replaces the current model.

## Assumptions and risks

- [ASSUMPTION] No regulatory approval is required beyond internal MRM review. Unconfirmed; the jurisdiction and applicable consumer credit rules have not been stated. Credit limit decisions are commonly subject to fair lending rules, so this needs /clarify before scope is locked.
- [ASSUMPTION] The internal approval-rate disparity metric is sufficient evidence of fair-lending compliance. Unconfirmed. A single approval-rate comparison is a narrow test and may not cover all required fair-lending analysis, such as adverse action explanations or disparate impact on the limit amount, not just approval.
- [ASSUMPTION] The fresh 24-month window is representative of current behaviour. Unconfirmed. If it still includes pandemic-affected months, the retrained model may encode the same drift.
- [ASSUMPTION] Offline Gini improvement will translate into production lift. Unconfirmed; the 0.71 target is an offline estimate.
- [ASSUMPTION] Use of this customer transaction data for retraining is permitted under current privacy terms and consent. Unconfirmed.
- [ASSUMPTION] The MRM committee completes its review at the first slot. Unconfirmed. See the timeline risk below.

**Timeline risk (material):** The stated process is an 8-week wait for the next MRM slot, then "typically one meeting cycle" for review. Bi-monthly meetings mean that if review spans a second meeting, or if the committee requests changes, approval lands around week 16. That is already past the 12-week target before staging and deployment. The 12-week target holds only if review completes at the first slot.

## Constraints

*Confirmed from operator input:*
- Model review by the MRM committee is mandatory before production. The committee meets bi-monthly.
- Retraining window is a fresh 24-month transaction history.
- Decision thresholds and lending product terms are unchanged.
- Target delivery is within 12 weeks.

*Unconfirmed (see Assumptions):* regulatory scope, fair-lending evidence standard, data use permissions.

## Success indicators

- **Model ranking quality (offline):** Baseline: 0.63 Gini (recent holdout). Target: ≥0.71. Measured via: holdout evaluation on the retrained model.
- **Disparity (fairness):** Baseline: current production model's approval-rate differences across demographic groups. Target: no regression relative to the current model. Measured via: the internal disparity metric.
- **Production ranking quality:** Baseline: [UNKNOWN BASELINE] for live population. Target: production Gini consistent with offline estimate. Measured via: production monitoring, to be defined in /benefit-metric.
- **Delivery:** Baseline: [UNKNOWN BASELINE] for MRM cycle time. Target: production deployment within 12 weeks. Measured via: project tracking against the MRM calendar.

---

## Attribution

**Contributors:** Credit risk team (names and roles to be supplied by the operator)
**Reviewers:** Pending
**Approved By:** Pending

---

## /clarify recommendation

This discovery contains 6 unconfirmed assumptions that affect scope and timeline. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] No regulatory approval is required beyond internal MRM review.
- [ASSUMPTION] The internal approval-rate disparity metric is sufficient evidence of fair-lending compliance.
- [ASSUMPTION] The fresh 24-month window is representative of current behaviour.
- [ASSUMPTION] Offline Gini improvement will translate into production lift.
- [ASSUMPTION] Use of this customer transaction data for retraining is permitted under current privacy terms and consent.
- [ASSUMPTION] The MRM committee completes its review at the first slot.

Scope should not be locked until the regulatory and fair-lending assumptions are confirmed. The 12-week target should also be re-examined against the MRM calendar.

---

## Approval gate (run choice taken)

I took the recommended option: **run /clarify before approval.** The artefact stays in Draft until a named approver signs off.

## Estimate prompt

Skipped (`e1: null` in `workspace/state.json`). Run `/estimate` later if a focus-time forecast is wanted.