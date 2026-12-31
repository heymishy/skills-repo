# Discovery: Retrain Credit Limit Increase Recommendation Model

**Status:** Draft, pending approval
**Proposed feature slug:** `2026-12-31-cli-model-retrain` (confirm before saving)
**Saved to:** not saved. This session has no file access. Save to `artefacts/2026-12-31-cli-model-retrain/discovery.md`.

**Run decisions (non-interactive):**
- Contributors were not supplied, so the Attribution section is left as placeholders.
- Approval gate: I chose option 1 (run /clarify before approval), which is the recommended path.
- Estimate prompt (E1): skipped. Record `"e1": null` in `workspace/state.json` unless you run `/estimate`.

---

## Problem

The credit limit increase (CLI) recommendation model, deployed about two years ago, has lost predictive power. Its Gini coefficient fell from 0.71 at deployment to 0.63 on a recent holdout evaluation. The credit team attributes the decline to post-COVID changes in spending and repayment behaviour. That attribution has not been tested.

Each weak recommendation affects a live credit decision. A model that ranks customers less accurately may extend limits to higher-risk customers and withhold them from lower-risk ones, which costs both credit losses and missed revenue.

**Cause:** unverified. The post-COVID explanation is a hypothesis. [ASSUMPTION] The drift is caused by changes in customer behaviour rather than data pipeline changes, population mix changes, or label changes — unconfirmed, requires /clarify before scope is locked.

## Why now

- Measured performance has dropped below the level the model was approved at.
- The retraining and offline evaluation work is complete, so a fix exists and is ready for governance review.
- The MRM slot is roughly 8 weeks away. Missing it adds about two months.

## Personas

1. **Credit risk model owner (Credit Risk team):** owns the model, runs retraining, and answers MRM questions. Pain: performance has degraded and the fix is blocked by governance timing.
2. **MRM committee reviewer:** decides whether the model can go to production. Needs evidence of validity, stability, fairness, and monitoring. Meets bi-monthly.
3. **Existing cardholders eligible for a CLI:** they receive recommendations that are either more or less accurate depending on model quality. They are affected by the outcome but do not take part in the process.
4. **Fair lending / compliance reviewer:** [ASSUMPTION] the institution has a fair lending or compliance function that reviews disparity outcomes — unconfirmed, requires /clarify before scope is locked.

## MVP scope

Replace the production CLI recommendation model with the retrained model, trained on a fresh 24-month transaction window, after MRM approval and a staging integration test. Decision thresholds and lending product terms stay unchanged.

**Recommended addition:** run the retrained model in shadow or champion/challenger mode for a defined period before full cutover. This gives production evidence of the Gini recovery, which offline evaluation cannot provide, and reduces the risk of a swap that underperforms.

## Out of scope

- **Decision thresholds and CLI policy rules.** Changing these changes credit risk appetite, which is a separate decision with its own approval path.
- **Lending product terms and limit ceilings.** These are unaffected by a model change, and altering them is a product decision.
- **New features or data sources.** Adding them expands validation scope and would require a new MRM submission.
- **Other credit decisions** (new-account origination, other products). They use other models and are not affected.

## Success indicators

1. **Offline Gini on holdout.** Baseline: 0.63 (current production model, recent holdout). Target: ≥0.71 (retrained model, same holdout). Measured by: holdout evaluation. *Note: this is an offline target. It is not confirmed in production.*
2. **Production Gini after cutover.** Baseline: [UNKNOWN BASELINE — production monitoring not supplied]. Target: proposed ≥0.68 at 90 days post-deployment, pending owner confirmation. Measured by: monthly Gini on realised outcomes, with the observation window defined.
3. **Fairness.** Baseline: current model approval-rate differences by demographic group [UNKNOWN BASELINE — per-group values not supplied]. Target: no group shows a material deterioration versus the current model. Measured by: disparity report covering each protected group, not only an aggregate metric.
4. **Governance timeline.** Baseline: not applicable. Target: MRM approval at the first committee sitting, production deployment by week 12. Measured by: committee minutes and deployment record.

## Constraints

- **MRM governance:** the model cannot go to production without committee approval. The committee meets bi-monthly.
- **Staging integration test:** required before deployment.
- **Decision thresholds and product terms:** fixed for this change.
- **Holiday period:** the current date is 31 December. Weeks 1–2 of the 12-week plan fall in the holiday period in many jurisdictions. [ASSUMPTION] staffing and committee availability during this period are unconfirmed — unconfirmed, requires /clarify before scope is locked.

## Assumptions and risks

- [ASSUMPTION] No regulatory approval is required. The model is treated as an update to an existing capability. Credit decisioning models are often subject to fair lending or consumer credit rules, and an updated model can trigger notice, documentation, or review obligations. Unconfirmed — requires /clarify before scope is locked.
- [ASSUMPTION] The fairness comparison is sufficient. The disparity check compares the new model to the current model on one metric. It does not establish that the outcomes are fair in absolute terms, and it may not cover all protected characteristics or the limit amount, only the approval decision. Unconfirmed — requires /clarify before scope is locked.
- [ASSUMPTION] The 24-month training window is representative. If it spans the COVID period or a changed policy environment, the model may learn a transient pattern. Unconfirmed — requires /clarify before scope is locked.
- [ASSUMPTION] The training data is not biased by past decisions. Limit increases were granted only to customers the old model selected, so the observed repayment outcomes are censored. Without reject inference or a correction, the retrained model may inherit the same selection bias. Unconfirmed — requires /clarify before scope is locked.
- [ASSUMPTION] Keeping thresholds unchanged keeps outcomes unchanged. A model with a different score distribution changes the effective approval rate even with the same threshold. Unconfirmed — requires /clarify before scope is locked.
- [ASSUMPTION] A rollback plan and production monitoring exist. None was described. Unconfirmed — requires /clarify before scope is locked.

**Timeline risk (high):** The 12-week target assumes the MRM committee approves at its first sitting with no rework. The schedule works as follows:
- Week 8: the next MRM slot.
- If the committee approves in that slot: staging and deployment fit within 12 weeks.
- If the committee requests changes, the next slot is about 8 weeks later, around week 16. The 12-week target is then missed.

Shadow mode or a fallback date should be planned in advance.

---

## Constraints check: the skill's own gate

The scope in this artefact is defined. Several governance points remain unconfirmed, and each is marked above.

---

## /clarify recommendation

This discovery contains 9 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] No regulatory approval is required — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The fairness comparison is sufficient — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The 24-month training window is representative — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The training data is not biased by past decisions — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Keeping thresholds unchanged keeps outcomes unchanged — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A rollback plan and production monitoring exist — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The drift is caused by changes in customer behaviour — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Staffing and committee availability during the holiday period are unconfirmed — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A fair lending or compliance function reviews disparity outcomes — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with them unresolved produces metrics that will need revision.

---

## Attribution

**Contributors:**
- [UNKNOWN — names and roles not supplied for this run]

**Reviewers:**
- Pending

**Approved By:**
- Pending

*The Approved By field must be populated before this discovery is marked Approved. Leaving it empty blocks the Definition of Ready gate. A non-engineering approver is expected.*

---

## Approval gate

**Recommended: option 1. Run /clarify now.** The nine assumptions above would otherwise carry into scope, metrics, and the MRM submission. Resolving them now costs less than revising the MRM paper after submission.

Before approval, confirm:
- Out of scope has 4 explicit items with reasons.
- Each assumption is a genuine uncertainty, not a fact.
- Success indicators are observable and each has a measurement source.

Then set Status to Approved and complete the Attribution section.