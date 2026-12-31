# Discovery: Credit Limit Increase Model Retrain

**The draft is complete, but I don't recommend approving it yet.** The performance problem is real and well evidenced. Three claims in the brief don't yet support the conclusions drawn from them:

1. **Fairness:** "No regression against the current model" shows the retrained model is no worse than today's. It doesn't show that today's disparity is acceptable.
2. **Regulatory:** "No approval needed" doesn't mean no obligations apply. The brief doesn't cover lending, discrimination or automated decision obligations.
3. **Timeline:** The 12-week plan only works if MRM approves at the first meeting.

**Choices made without a reply**
- **Clarification gate:** not triggered, because the brief names a specific problem, system and metric.
- **Slug:** `2026-12-31-credit-limit-model-retrain`
- **Next step:** option 1, run `/clarify`.
- **Not done:** I had no file access, so nothing has been saved and I couldn't check product context, reference materials or the EA registry.

---

**Save to:** `artefacts/2026-12-31-credit-limit-model-retrain/discovery.md`
**Status:** Draft, awaiting `/clarify` and approval
**Date:** 2026-12-31

## Problem Statement

The production model that recommends whether to offer existing cardholders a credit limit increase, and how much, has become less able to separate higher-risk from lower-risk customers. Its Gini coefficient has fallen from 0.71 at deployment to 0.63 on a recent holdout. Some customers may be offered credit they cannot comfortably repay, while others who could manage an increase are not offered one. The financial and customer cost has not been quantified.

**The cause is not established.** The credit team attributes the drift to post-COVID behaviour changes. However, a model built about two years ago dates from around late 2024, so its training data may already be largely post-COVID. Other possible causes include population mix, data pipeline changes, policy changes, or the model's own past decisions shaping the data. If the cause is misdiagnosed, retraining may bring only a temporary recovery.

## Who It Affects

| Persona | When they encounter the problem | Cost or impact |
|---|---|---|
| **Existing cardholder offered an increase** | On receiving an offer based on a weaker risk ranking | Unaffordable debt, arrears or hardship |
| **Existing cardholder not offered an increase** | When assessed and passed over, possibly without knowing | Lost access to credit; potential unfair treatment if outcomes differ by group |
| **Credit risk manager** | When relying on recommendations and managing portfolio losses | Mispriced risk and lower confidence in the model |
| **MRM committee member** | When reviewing the model change | Must judge fairness, validity and conduct risk from the evidence supplied |
| **Compliance or conduct lead** | When asked to justify outcomes to a customer, auditor or regulator | Exposure if disparity was known but never assessed in absolute terms |

The brief refers to "enterprise credit card accounts" but also to customers and demographic groups. Whether these are consumers, sole traders, or businesses with individual cardholders affects which obligations apply and what the disparity assessment means.

## Why Now

- Gini has declined by 0.08, and the drifted model is still making recommendations.
- Retraining and offline evaluation are reported complete.
- The next available MRM meeting is about 8 weeks away, around 25 February 2027.

## MVP Scope

Replace the current model with the retrained version for the same accounts and the same recommendation purpose, supported by enough evidence for MRM to make an informed decision.

**From the brief**
- MRM submission and review
- Staging integration test
- Production deployment

**Proposed additions, for your confirmation**
- **Absolute disparity assessment** of both models, covering approval rates, **increase amounts** and error rates by group, judged against a defined tolerance.
- **Old versus new comparison on the same accounts**, showing changes in approval volume, limit amounts and total exposure.
- **Calibration and out-of-time validation**, in addition to Gini.
- **Written compliance position** on applicable obligations.
- **Rollback plan and post-release monitoring** for performance and disparity.
- **Interim decision** on whether the current model needs tighter controls until replacement.

**Explicitly deferred:** automated retraining. The MVP needs drift monitoring, but not an automated response to it.

## Out of Scope

- **Decision threshold changes:** the brief excludes these. See the threshold risk below, which may force this to be revisited.
- **Lending product terms:** no change to pricing, fees or conditions.
- **New data sources or model features:** these would require a new development and validation cycle.
- **Other credit models:** origination, collections and limit decrease models are separate decisions.
- **Automated retraining pipeline:** deferred until this release establishes monitoring baselines.

## Assumptions and Risks

### Assumptions

[ASSUMPTION] The current model's absolute level of demographic disparity is acceptable and lawful — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The internal disparity metric is sufficient although only approval rate differences are reported, not increase amounts or error rates — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Compliance or legal has confirmed that no regulatory approval, notification or additional assessment is required — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The jurisdiction and account type (consumer or business) are known and their lending obligations are already met — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Affordability is checked separately before an increase is offered or applied — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Existing thresholds remain appropriate for the retrained model's score distribution — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The Gini of approximately 0.71 is a measured result on out-of-time data with matured repayment outcomes — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Post-COVID behaviour change is the main cause of drift — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] MRM will approve at the first meeting without conditions that delay release — unconfirmed, requires /clarify before scope is locked.

### Risks

| Risk | Why it matters |
|---|---|
| **Inherited disparity** | If the current model produces unfair outcomes, matching it continues them. Completing the assessment and recording only "no regression" also creates evidence that the absolute question was not addressed. |
| **Unchanged thresholds, changed decisions** | A retrained model can assign different scores to the same customer. Fixed thresholds can therefore change who is approved, how much they are offered and total exposure. |
| **Gini hides calibration problems** | Gini measures ranking, not whether predicted risk levels are accurate. Limit amounts may depend on the latter. |
| **Immature outcomes** | Recent accounts in a 24-month window may not have had time to show repayment problems, making risk look lower than it is. |
| **Feedback loop** | Outcomes at higher limits are only seen for customers who received increases, many probably selected by the current model. Retraining can reinforce its past choices. |
| **MRM delay** | Three previous reviews don't guarantee this result, and the brief doesn't state their outcomes or conditions. |

**What could make this not worth releasing:** unacceptable absolute disparity, poor calibration, or a Gini gain that disappears on out-of-time data.

### Timeline exposure

This assumes "bi-monthly" means every two months.

| Scenario | MRM decision | Effect on the 12-week target (around 25 March 2027) |
|---|---|---|
| Approved at first meeting | Week 8 | About 4 weeks remain for staging and deployment |
| Deferred one meeting | About week 16 | **Target missed by at least 4 weeks**, before any remaining work |

Staging can run before the MRM meeting if policy allows. The fairness and compliance work should also be finished before the submission deadline, which isn't stated.

## Directional Success Indicators

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| **Risk ranking** | Gini 0.63 (0.71 at original deployment) | ≥ 0.71 | Out-of-time holdout before release, then production monitoring as outcomes mature |
| **Absolute disparity** | [UNKNOWN BASELINE] | Within a tolerance agreed by compliance and MRM before results are reviewed | Approval rate, increase amount and error rate by group |
| **Calibration** | [UNKNOWN BASELINE] | Predicted versus observed risk within an MRM-agreed tolerance | Comparison by score band on out-of-time data |
| **Customer harm** | [UNKNOWN BASELINE] | No increase in arrears or hardship among customers receiving increases | Account performance by offer cohort, compared with the current model |
| **Decision and exposure shift** | Current approval rate and average increase: [UNKNOWN BASELINE] | Within a range agreed by credit risk before release | Both models run on the same accounts |

Arrears and hardship take months to emerge, so they cannot serve as launch criteria. Early release decisions will need leading indicators.

## Constraints

**Stated in the brief**
- MRM committee review is mandatory before production.
- MRM meets bi-monthly, with the next slot about 8 weeks away.
- Target production date is within 12 weeks.
- Decision thresholds and product terms remain unchanged.
- A staging integration test is required before deployment.

**Unresolved**
- Regulatory obligations, jurisdiction, account type and affordability controls are recorded as assumptions above. No specific legislation is cited because the brief doesn't state a jurisdiction.
- Budget and team capacity were not provided.

## Architecture / Technical Context

No EA registry data was available. Before scope is locked, identify the systems that consume the model's recommendations and confirm whether a person reviews them or offers are issued automatically.

## Attribution

**Contributors:**
- Credit risk team — Requesting team — individual names and roles needed

**Reviewers:**
- None recorded

**Approved By:**
- Pending

*A named approver, role and date are required. Leaving this pending will cause a hard block at Definition of Ready.*

---

## /clarify recommendation

This discovery contains 9 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The current model's absolute level of demographic disparity is acceptable and lawful — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The internal disparity metric is sufficient although only approval rate differences are reported, not increase amounts or error rates — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Compliance or legal has confirmed that no regulatory approval, notification or additional assessment is required — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The jurisdiction and account type (consumer or business) are known and their lending obligations are already met — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Affordability is checked separately before an increase is offered or applied — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Existing thresholds remain appropriate for the retrained model's score distribution — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The Gini of approximately 0.71 is a measured result on out-of-time data with matured repayment outcomes — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Post-COVID behaviour change is the main cause of drift — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] MRM will approve at the first meeting without conditions that delay release — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Next steps

1. **Run `/clarify`**, starting with this question: *What are the actual approval rates and average increase amounts by demographic group under both models, and who decided that level is acceptable?*
2. **Get compliance's written position now**, alongside `/clarify`, so any gaps surface before the MRM submission.
3. **Name the contributors and approver**, then approve the revised artefact.
4. **Run `/estimate`** before `/benefit-metric`. No estimate has been recorded.

**Pipeline state has not been updated.** The artefact still needs to be saved and approved. The timing record, out-of-scope deferral registration and compliance profile from `context.yml` are also outstanding.