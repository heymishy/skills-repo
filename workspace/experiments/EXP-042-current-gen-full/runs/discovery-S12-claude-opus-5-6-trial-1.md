# Discovery: Credit Limit Increase Model Retrain

**The draft is complete but not ready to approve.** Four points need resolving first:

1. **"No regression" on disparity isn't evidence of fairness.** It shows the new model is no worse than the current one. If the current model has an unacceptable disparity, the retrain carries it forward.
2. **Unchanged thresholds don't mean unchanged decisions.** Retraining can shift the score distribution, so the same cut-offs could approve different customers, volumes and amounts.
3. **The 12-week plan has no room for a second MRM cycle.** If the committee meets every two months, one deferral moves production to about week 16 or later.
4. **The post-COVID explanation doesn't fit the dates well.** A model built about two years ago dates from around late 2024, so its training data may already include post-COVID behaviour. If the cause is something else, retraining may not last.

**Defaults taken for this run**
- **Slug:** `2026-12-31-credit-limit-model-retrain`
- **Next step:** option 1, run `/clarify`
- **Estimate:** `/estimate` deferred, as it needs your input

---

**Status:** Draft, awaiting /clarify
**Created:** 2026-12-31
**Path:** `artefacts/2026-12-31-credit-limit-model-retrain/discovery.md`

## Problem statement

The model that recommends whether to offer existing cardholders a credit limit increase, and how much, has become less able to separate higher-risk from lower-risk customers. Its Gini has fallen from 0.71 at deployment to 0.63 on a recent holdout.

Some customers may therefore be offered credit they can't sustain, while others who could manage an increase are missed. The effect on losses, customer hardship and missed revenue has not been quantified.

The credit team attributes the drift to post-COVID spending and repayment changes. This is a hypothesis. Population mix, economic conditions, upstream data changes and the model's own past decisions are also possible causes.

## Who it affects

| Persona | When they encounter the problem | Cost or impact |
|---|---|---|
| **Existing cardholder** | When assessed for an increase | Unaffordable credit, or a missed or undersized offer |
| **Credit risk manager** | When relying on recommendations and managing the portfolio | Weaker risk selection and less predictable exposure |
| **MRM committee member** | When reviewing the model change | Must judge fairness and performance on evidence that currently has gaps |
| **Compliance or fair lending lead** | When asked to justify outcomes | Must defend absolute outcomes, not just parity with the previous model |

The request says "enterprise credit card accounts" but also cites demographic testing. It is unclear whether the borrower is a business, an individual, or both. This affects which obligations apply and what the disparity test means.

## Why now

- Gini has declined by 0.08, and the current model remains in use until it is replaced.
- Retraining and offline evaluation are complete.
- The next MRM slot is about 8 weeks away, around 25 February 2027. The production target is around 25 March 2027.

The model was built before this discovery, so the review should still be free to conclude that it needs rework.

## MVP scope

Replace the current model with the retrained version for the existing account population and use case, subject to MRM approval. This includes:

- An MRM evidence pack covering performance, drift cause, absolute and relative disparity, and decision impact
- A side-by-side comparison of both models on the same accounts at current thresholds, covering approvals, limit amounts and total exposure
- Documented compliance confirmation of applicable obligations
- A staging integration test
- A controlled release with a rollback route to the current model
- Post-release monitoring of performance, disparity and exposure, with named owners

**Explicit deferral:** automated or scheduled retraining.

## Out of scope

- **Decision threshold changes:** stated as unchanged. If the comparison shows a material shift in outcomes, this boundary must be reopened.
- **Lending product terms:** this initiative changes the model, not the product.
- **New credit applications and other credit models:** the use case is limited to increases on existing accounts.
- **Automated retraining:** it needs its own governance decision.

## Assumptions and risks

### Assumptions

[ASSUMPTION] The current model's demographic disparity is acceptable in absolute terms, not only as a comparison baseline — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The internal disparity metric is sufficient although only approval rate differences are reported, not limit amounts or error rates by group — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Existing thresholds remain appropriate for the retrained model's score distribution — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Compliance or legal has confirmed that no regulatory approval, notification or other obligation is triggered — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The jurisdiction and borrower type are known, and affordability, consent and adverse-decision requirements are met — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Post-COVID behaviour change is the main cause of the drift — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The retrained model achieves a Gini of about 0.71 on an out-of-time sample comparable to the 0.63 evaluation — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The 24-month window has mature repayment outcomes and is not materially biased by the current model's own decisions — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] MRM will approve in one cycle without conditions, and any independent validation will finish before submission — unconfirmed, requires /clarify before scope is locked.

### Risks

| Risk | Why it matters | Response |
|---|---|---|
| **Inherited disparity** | Parity with the current model can perpetuate existing harm | Assess both models against an absolute standard, including limit amounts, error rates and possible proxy variables |
| **Hidden policy change** | Fixed thresholds on shifted scores can change exposure | Compare decisions before MRM submission |
| **Feedback loop** | The current model influenced who received increases, and so the outcomes in the new training data | Test for selection bias and document its limits |
| **Wrong success measure** | Gini measures risk ranking, not whether an increase is affordable or the amount is right | Also track calibration and outcomes after increases |
| **MRM deferral** | A second cycle would miss the 12-week target | Seek an early MRM view and agree a contingency |
| **Continued use of the degraded model** | Exposure continues until replacement | Decide whether interim controls are needed |

Three previous MRM reviews show familiarity with the process, but don't establish that this submission will pass.

**This may not be worth releasing if** the performance gain disappears on out-of-time data, absolute disparity is unacceptable, or unchanged thresholds create exposure outside risk appetite.

## Directional success indicators

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| **Risk ranking** | Gini 0.63 now, 0.71 at deployment | ≥ 0.71 | Both models on the same out-of-time holdout, then production monitoring |
| **Absolute disparity** | [UNKNOWN BASELINE] | Within a limit agreed by compliance and MRM | Approval, amount and error-rate differences by group |
| **Decision and exposure shift** | [UNKNOWN BASELINE] | Within an agreed risk appetite tolerance | Side-by-side model comparison |
| **Outcomes after an increase** | [UNKNOWN BASELINE] | No deterioration, with the improvement target to be set | Arrears, default and hardship data for accounts given increases |
| **Time to production** | 0 of 12 weeks elapsed | Within 12 weeks, only if all gates pass | MRM decision and deployment records |

## Constraints

**Stated by the operator**
- MRM review is required before production.
- MRM meets bi-monthly, and the next planned slot is about 8 weeks away. This draft reads "bi-monthly" as every two months.
- Review typically takes one meeting cycle.
- Decision thresholds and product terms are not changing.
- The production target is 12 weeks.
- A staging integration test is required.

**Timeline implication:** approval at week 8 leaves about four weeks for conditions, staging and deployment. Staging should be brought forward where MRM policy allows.

**Not established:** jurisdiction, the applicable regulatory framework, budget, and the approved uses of customer and demographic data.

## Architecture / technical context

No product context, reference corpus or EA registry data was supplied. Upstream data sources and downstream users of the recommendation need identifying, including whether offers are issued without human review.

## Attribution

**Contributors:**
- [UNKNOWN], Credit Risk: name, role and date required

**Reviewers:**
- None recorded. MRM and compliance or fair lending reviewers are recommended.

**Approved By:**
- Pending

An empty or pending approver will cause a hard block at Definition of Ready.

---

## /clarify recommendation

This discovery contains 9 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The current model's demographic disparity is acceptable in absolute terms, not only as a comparison baseline — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The internal disparity metric is sufficient although only approval rate differences are reported, not limit amounts or error rates by group — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Existing thresholds remain appropriate for the retrained model's score distribution — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Compliance or legal has confirmed that no regulatory approval, notification or other obligation is triggered — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The jurisdiction and borrower type are known, and affordability, consent and adverse-decision requirements are met — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Post-COVID behaviour change is the main cause of the drift — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The retrained model achieves a Gini of about 0.71 on an out-of-time sample comparable to the 0.63 evaluation — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The 24-month window has mature repayment outcomes and is not materially biased by the current model's own decisions — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] MRM will approve in one cycle without conditions, and any independent validation will finish before submission — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Session close

**Nothing has been saved.** I had no file or command access, so these steps are outstanding:
- Save the artefact to the path above.
- Append the timing record.
- Register the four out-of-scope items with `scripts/register-deferral.js`.
- After approval, update `.github/pipeline-state.json`, including the compliance fields from `.github/context.yml`.

**Next:** run `/clarify`, starting with absolute disparity, the regulatory position, and the effect of unchanged thresholds. These are the most likely to change the scope or the MRM submission.