# Discovery draft: credit limit increase model retrain

**Check these before relying on the 12-week plan:**

1. **The date may not hold.** If the MRM committee reviews at the week 8 meeting but only decides at the following one, approval lands around week 16–17.
2. **The drift explanation is doubtful.** A model built about two years ago was built around the end of 2024, after the main COVID disruption. "Post-COVID behaviour change" needs evidence.
3. **The fairness result is narrower than the conclusion drawn from it.** It shows no regression on one metric. It does not show that either model is fair, or that limit *amounts* are comparable.
4. **Unchanged thresholds do not mean unchanged decisions.** A retrained model can change who is offered an increase, and how much.

---

# Discovery: Retrain the credit limit increase recommendation model

**Status:** Draft, not approved
**Feature slug:** `2026-12-31-credit-limit-model-retrain` (recommended)
**Date:** 2026-12-31

## Problem statement

The model that recommends credit limit increases on existing enterprise credit card accounts has lost discriminatory power. Gini has fallen from 0.71 at deployment to 0.63 on a recent holdout. It decides whether an increase is offered and how large it is, so weaker ranking may mean increases going to accounts that should not get them, and being withheld from accounts that should. The size of that business and customer impact has not been quantified.

The credit team attributes the drift to post-COVID behaviour change. This is a hypothesis. Other candidates are changes in economic conditions, portfolio mix, lending policy or upstream data.

## Who it affects

| Persona | When they meet the problem | Cost or impact |
|---|---|---|
| **Credit risk analyst (model owner)** | Monitoring and defending model performance | Accountable for a degraded model and for the replacement's approval |
| **Existing cardholder** (business or individual, to be confirmed) | When offered, or not offered, an increase | May receive unsuitable credit or miss out on appropriate credit |
| **MRM committee member** | Reviewing the model change | Must judge performance, fairness and risk from the submission |
| **Portfolio or credit product owner** | Managing exposure and card revenue | Losses or forgone revenue from poorer recommendations |

## Why now

Gini has dropped by 0.08 and a retrained model is ready. The next MRM slot is about 8 weeks away.

## MVP scope

Replace the production model with the retrained one for the same account population, product terms and decision thresholds, with:

- MRM approval
- A comparison of old and new decisions on the same accounts: who gains or loses an offer, and how limit amounts move
- A staging integration test
- A tested rollback to the current model
- Post-deployment monitoring with agreed trigger levels

The comparison, rollback and monitoring are my recommended additions. Your input does not say whether they exist.

**Deferred:** changes to decision thresholds or lending terms.

## Out of scope

- **Changes to decision thresholds:** stated as unchanged. If the decision comparison shows material shifts, this needs revisiting.
- **Changes to lending product terms:** this is a model change only.
- **New products or new uses of the model:** the existing capability and population only.

## Assumptions and risks

[ASSUMPTION] The drift is caused by changes in customer behaviour that a fresh 24-month window captures — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The offline Gini of 0.71 or better was measured on out-of-time data not used in training or tuning — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The retrained model is adequately calibrated and its limit amounts are appropriate, neither of which Gini measures — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The training data is not materially biased by the current model's own decisions about who received increases — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A relative approval-rate comparison is sufficient evidence of fairness for MRM and compliance — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] No regulatory approval or notification is required for this model change — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The MRM committee will approve within a timeframe that allows deployment by week 12 — unconfirmed, requires /clarify before scope is locked.

**Risks**

- **Schedule**

| MRM outcome | Approval | 12-week target |
|---|---|---|
| Approved at the week 8 meeting | About week 8 | Achievable, with about 4 weeks to test and deploy |
| Decision at the following meeting | About week 16–17 | Missed |
| Conditions or rework raised at week 8 | About week 16–17 unless approval out of cycle is possible | Missed |

  This reads "bi-monthly" as every two months, which fits the 8-week wait. Three earlier approvals are encouraging but do not show how this submission will go.
- **Fairness:** approval rates can match while limit amounts or error rates differ between groups. If the current model has a disparity, "no regression" carries it forward.
- **Recurrence:** if the cause of drift is not understood, the retrained model may degrade the same way.

## Success indicators

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Discrimination | Gini 0.63 | At least 0.71 | Out-of-time holdout before release; production monitoring once outcomes mature |
| Approval-rate disparity | `[UNKNOWN BASELINE]` (current values not supplied) | No worse than current model | Internal disparity metric, before and after release |
| Limit-amount disparity | `[UNKNOWN BASELINE]` | Within a tolerance agreed with compliance | Average recommended increase by demographic group |
| Arrears on accounts given increases | `[UNKNOWN BASELINE]` | No worse than current | Portfolio performance data by cohort |
| Time to production | Not yet submitted to MRM | Within 12 weeks | Deployment date |

Production Gini depends on observing repayment outcomes, so it probably cannot be confirmed by week 12.

## Constraints

- MRM committee review is required before production.
- The committee meets bi-monthly, and the next slot is about 8 weeks away.
- Target is production within 12 weeks.
- Decision thresholds and product terms stay unchanged.
- Retraining and offline evaluation are reported complete.

The applicable jurisdiction and lending obligations were not stated. Compliance should confirm what applies to limit increase offers, including affordability assessment and any limits on unsolicited offers, and whether these accounts are business or consumer credit.

## Attribution

**Contributors:** Not provided (credit risk team referenced, no names)
**Reviewers:** Not provided
**Approved By:** Pending

Names and roles must be added before approval. An empty Approved By will block at Definition of Ready.

## /clarify recommendation

This discovery contains 7 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The drift is caused by changes in customer behaviour that a fresh 24-month window captures — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The offline Gini of 0.71 or better was measured on out-of-time data not used in training or tuning — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The retrained model is adequately calibrated and its limit amounts are appropriate, neither of which Gini measures — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The training data is not materially biased by the current model's own decisions about who received increases — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A relative approval-rate comparison is sufficient evidence of fairness for MRM and compliance — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] No regulatory approval or notification is required for this model change — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The MRM committee will approve within a timeframe that allows deployment by week 12 — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Next steps

I recommend running `/clarify` (option 1) rather than approving now. Two actions are worth taking immediately:

- **Ask the MRM secretariat** when submissions close, whether approval can be given at the meeting where the model is first reviewed, and whether out-of-cycle approval exists.
- **Ask compliance** to confirm the "no regulatory approval" position and whether the fairness evidence is enough.

**Not done in this run:** I had no file or command tools, so the artefact is not saved, and pipeline state, timing and deferred-item records are not updated. I also read no product context or reference material. The `/estimate` step is skipped for now.