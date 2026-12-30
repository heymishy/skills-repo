**The 12-week target is at risk, and the current evidence doesn't yet show the retrained model is safe to deploy.** Settle these first:

1. **MRM timing.** If "bi-monthly" means every two months and "one meeting cycle" means a decision comes at the following meeting, approval lands around 16 weeks, not 12.
2. **Unchanged thresholds don't mean unchanged decisions.** A retrained model can shift who is offered an increase, and how much.
3. **Fairness.** "No regression" compares against the current model. It doesn't show that either model is acceptable, or cover limit amounts.

I used the slug `2026-12-31-credit-limit-model-retrain`.

---

# Discovery: Credit limit increase model retrain

**Status:** Draft, not approved
**Path:** `artefacts/2026-12-31-credit-limit-model-retrain/discovery.md`

## Problem statement
The model recommending credit limit increases on existing enterprise credit card accounts has lost discriminatory power. Gini has fallen from 0.71 at deployment to 0.63 on a recent holdout. The credit team attributes this to post-COVID changes in spending and repayment behaviour; no root-cause analysis was described.

The likely consequence is poorer recommendations: increases offered to customers who shouldn't get them, and withheld from customers who should. The cost in losses, missed revenue or customer harm has not been quantified.

## Who it affects
| Persona | When they encounter the problem | Cost or impact |
|---|---|---|
| Credit risk manager (model owner) | Monitoring performance and portfolio risk | Accountable for decisions from a degraded model |
| Existing cardholder | Being offered, or not offered, an increase | Possible unaffordable credit, or a missed increase |
| MRM committee member | Reviewing the model change | Needs enough evidence to approve or challenge it |
| Deployment engineer | Staging test and release | A compressed window after approval |

## Why now
The measured drop of 0.08 in Gini. The current model stays in use until replaced, so delay has a cost. No interim mitigation or performance floor was described.

## MVP scope
Replace the production model with the already retrained version for the same accounts, decision thresholds and product terms:
- MRM submission, including comparison of old and new decisions on the same accounts (approval volume, who moves in or out, limit amounts)
- Staging integration test
- Deployment with a tested rollback to the current model
- Post-deployment monitoring of performance, disparity and decision mix

Explicitly deferred: threshold recalibration and new input data. If the comparison shows thresholds must change, this scope needs to be reopened.

## Out of scope
- **Decision threshold changes:** stated as unchanged.
- **Lending product terms:** this is a model change only.
- **New data sources or features:** would widen validation and fairness review.
- **New customers or other credit products:** the model covers existing card accounts only.

## Assumptions and risks

### Assumptions
[ASSUMPTION] A final MRM decision will arrive early enough to test and deploy within 12 weeks — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] No regulatory approval, notification or compliance review is needed for this change — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] The retrained model achieves a Gini of at least 0.71 on out-of-time data — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] Existing thresholds remain appropriate for the new model's score distribution and calibration — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] The limit amount recommendation is at least as sound as the current one — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] The disparity assessment is sufficient for MRM, including limit amounts and outcomes by group — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] The 24-month window is representative of future behaviour and has enough matured repayment outcomes — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] The model's inputs and outputs are unchanged, so a brief integration test is enough — unconfirmed, requires /clarify before scope is locked.

### Risks
- **Schedule.** Counting from today, the MRM slot is about 25 February 2027 and the 12-week target about 25 March 2027, just before Easter. That leaves four weeks for any conditions, testing and release. A deferral to the next meeting would put the decision in late April.
- **Past approvals.** Three previous passes are encouraging but don't show this submission will pass.
- **Performance evidence.** The work is described as complete, but the retrained model's actual Gini isn't stated. Gini measures ranking, not calibration, and says nothing about whether limit amounts are right.
- **Fairness.** Approval rate parity can hide differences in limit size, default rates among those approved, or results for particular subgroups.
- **Feedback loop.** Repayment data reflects limits the current model helped set, which can bias retraining.

**What could make this not worth deploying:** the gain doesn't hold out of time, decisions shift beyond risk appetite, or disparity on fuller measures is unacceptable.

## Directional success indicators
| Indicator | Baseline | Target | Measured by |
|---|---|---|---|
| Discrimination (Gini) | 0.63 | ≥ 0.71 | Out-of-time holdout before release; production monitoring once outcomes mature |
| Approval rate disparity | `[UNKNOWN BASELINE]` (value not supplied) | No wider than current, and within internal tolerance | Internal disparity metric |
| Limit amount disparity | `[UNKNOWN BASELINE]` | Within a tolerance to be agreed | Average increase by demographic group |
| Arrears on increased limits | `[UNKNOWN BASELINE]` | No worse than current | Cohort arrears tracking |
| Time to production | Not yet deployed | Within 12 weeks | Release record |

## Constraints
- MRM committee review is required before production.
- The committee meets bi-monthly; the next targeted slot is about 8 weeks away.
- Decision thresholds and product terms are not changing.
- Twelve weeks is the desired timeline. No external deadline was stated.

## Attribution
**Contributors:**
- Hamish (role not stated), 2026-12-31

**Reviewers:**
- None yet

**Approved By:**
- Pending

## /clarify recommendation
This discovery contains 8 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] A final MRM decision will arrive early enough to test and deploy within 12 weeks — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] No regulatory approval, notification or compliance review is needed for this change — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The retrained model achieves a Gini of at least 0.71 on out-of-time data — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Existing thresholds remain appropriate for the new model's score distribution and calibration — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The limit amount recommendation is at least as sound as the current one — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The disparity assessment is sufficient for MRM, including limit amounts and outcomes by group — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The 24-month window is representative of future behaviour and has enough matured repayment outcomes — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The model's inputs and outputs are unchanged, so a brief integration test is enough — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Next steps
I recommend running `/clarify` before approval. Start with these:

1. **Ask the MRM secretariat now:** what is the submission deadline, when is the decision issued, and can an out-of-cycle decision be made?
2. **Ask Compliance:** which jurisdiction applies, are these consumer or business cards, and do responsible lending or affordability obligations apply to limit increases? Not needing approval doesn't mean there are no obligations.

**Not done in this run:** I have no file or command tools, so the artefact isn't saved. Timing record, pipeline state, compliance fields and out-of-scope deferral registration are not updated. Product context, reference materials and the EA registry weren't checked. The estimate step is skipped for now; run `/estimate` if you want a baseline.