**Escalate this now, separately from the project.** A known, undisclosed difference in approval rates across demographic groups may be affecting customers today, if analysts use this model in current decisions. Take it to your Chief Risk Officer, Head of Compliance and General Counsel. They need to decide on investigation, remediation and FMA disclosure. It shouldn't wait for discovery approval or a delivery date.

**Check the date.** If "end of Q3" means 30 September 2027, that is after the New Zealand winter (June to August), so going live then would miss the season. If it is a financial-year Q3, the date may be much closer.

---

# Discovery: Digital personal loan origination for existing customers

**Status:** Draft, not approved. Automated decisioning should not go live until the gates under Constraints are met.
**Slug:** `2026-12-31-digital-personal-loan-origination` (my recommended choice)
**Date:** 2026-12-31

## Problem

Existing customers who want a personal loan must call the contact centre. An agent keys their details into Dynamics, and a credit analyst reviews bureau data and internal transaction history. A decision takes 3–5 days end to end. Competitors offer same-day decisions up to $50,000, and the business reports losing customers at application stage to ASB and ANZ. The size of that loss has not been quantified.

## Who it affects

| Persona | When they hit the problem | Cost or impact |
|---|---|---|
| **Existing customer applying for a loan** | Needs funds and must phone, then wait 3–5 days | Delay, and may take a competitor's offer |
| **Contact centre agent** | Takes the call, interviews the customer and keys data into Dynamics | Manual effort and risk of entry errors |
| **Credit analyst** | Assembles and reviews bureau and transaction data for applications | Time spent on routine cases; relies on an unvalidated model if it informs their decisions |
| **Compliance and credit risk owners** | Accountable for responsible lending and fair outcomes | Unresolved bias finding and no confirmed compliance method for automation |

## Why now

- Competitors' same-day digital origination is reported to be taking customers.
- The business wants to capture the winter lending season.
- The bias finding from about 8 months before this request remains unescalated. This is a reason to act on the model now, not a reason to automate faster.

## MVP scope

The requested end state is a mobile and web application with automated decisions up to $30,000 and analyst review above that. I recommend delivering it in two releases. This is my proposal, not something you asked for.

**Release 1 (MVP): digital application with analyst decision**
- The customer enters purpose, amount and term on mobile or web.
- The customer provides the financial information and consents that legal specifies.
- Transaction history and a Centrix report are assembled automatically for the analyst.
- The analyst makes every decision.
- The model is used only if risk and compliance explicitly permit it in the interim.

**Release 2: automated decisions up to $30,000**
- This starts only once every gate below is met.
- Applications above $30,000 continue to go to an analyst.

Release 1 tests whether customers will apply digitally and how much time automated data assembly saves. It may not achieve same-day decisions, and it does not remove the need to satisfy responsible lending obligations.

## Out of scope

- **New-to-bank customers:** there is no internal transaction history, and onboarding adds identity and anti-money-laundering work.
- **Automated decisions above $30,000:** these stay with analysts, as requested.
- **Automated decisions in Release 1:** the model and compliance method are not yet cleared.
- **Other lending products** (home, vehicle-secured, business, credit cards): they have different risk and compliance needs.

## Assumptions and risks

### Assumptions

[ASSUMPTION] "Existing the enterprise customers" means existing personal banking customers of the organisation — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] Legal can define a digital method that meets the reasonable-inquiry obligation, including whether the loan suits the customer's objectives and is affordable without substantial hardship — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] Transaction history and bureau data, plus customer declarations, give a sufficient view of income, expenses and debts, including accounts held elsewhere — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] The model's disparity can be explained and remediated, or the model replaced, in time for Release 2 — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] Core banking, Centrix, the scorecard and Dynamics can be integrated for near-real-time use — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] Existing customer consents do not yet cover this use of transaction data and bureau checks, so new consent capture is needed — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] Existing app and web authentication is sufficient for identity and fraud checks on a loan application — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] Decision speed is the main reason customers go to competitors, rather than price or eligibility — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] "End of Q3" means a date that still allows lending during winter 2027 — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Unfair outcomes at scale:** automation could apply the disparity faster and to more customers.
- **Non-compliant lending:** removing the agent interview without a replacement would remove the current way of meeting the obligation.
- **Schedule pressure:** the winter target could push validation or legal sign-off to be skipped. The date should move before the gates do.
- **Competitive gap remains:** applications from $30,001 to $50,000 will still be manual and may not be decided the same day.

## Directional success indicators

Targets are my proposals for `/benefit-metric` to confirm.

| Indicator | Baseline | Target | Measured by |
|---|---|---|---|
| Time from application to decision, up to $30,000 (Release 2) | 3–5 days | Same day | Application and decision timestamps |
| Time from application to decision, all Release 1 applications | 3–5 days | 1–2 days | Application and decision timestamps |
| Application completion rate | `[UNKNOWN BASELINE]` | At least 70% of started applications submitted | App and web funnel analytics |
| Applicants lost to competitors at application stage | `[UNKNOWN BASELINE]` | Lower than the measured baseline | Withdrawal reasons in Dynamics |
| Approval-rate differences across demographic groups | Statistically different; size not stated | Within a tolerance approved by the independent validator and risk committee | Validation before launch, then ongoing monitoring |
| Loan files with documented reasonable inquiries | `[UNKNOWN BASELINE]` | 100% | Compliance file audit |
| Early arrears on digitally originated loans | `[UNKNOWN BASELINE]` | No worse than comparable manual loans | Loan servicing data by cohort; needs time after launch |

## Constraints

**Stated in your request**
- Responsible lending obligations under the Credit Contracts and Consumer Finance Act apply to the automated flow. Legal has not confirmed how they will be met.
- The model has not been independently validated for bias, and the disparity has not been disclosed to the FMA.
- Automated decisions are limited to $30,000; larger applications go to an analyst.
- The requested go-live is before the end of Q3.

**Release 2 gates (recommended)**
1. Independent bias validation is complete and any remediation is verified.
2. The finding has been formally escalated, and the FMA disclosure decision is made and acted on.
3. Legal has signed off the reasonable-inquiry method.
4. A named owner has approved monitoring, human review of disputed decisions and a way to switch automation off.

**Release 1 conditions:** legal sign-off on the inquiry method, and a written risk and compliance decision on whether analysts may use the model.

**For legal to confirm**

[ASSUMPTION] Privacy and credit reporting rules, anti-discrimination law and financial institution conduct obligations also apply to this flow — unconfirmed, requires /clarify before scope is locked.

## Attribution

**Contributors**
- Hamish — role not stated — 2026-12-31

**Reviewers**
- None yet

**Approved By**
- Pending

---

## /clarify recommendation

This discovery contains 10 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] "Existing the enterprise customers" means existing personal banking customers of the organisation — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Legal can define a digital method that meets the reasonable-inquiry obligation, including whether the loan suits the customer's objectives and is affordable without substantial hardship — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Transaction history and bureau data, plus customer declarations, give a sufficient view of income, expenses and debts, including accounts held elsewhere — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The model's disparity can be explained and remediated, or the model replaced, in time for Release 2 — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Core banking, Centrix, the scorecard and Dynamics can be integrated for near-real-time use — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Existing customer consents do not yet cover this use of transaction data and bureau checks, so new consent capture is needed — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Existing app and web authentication is sufficient for identity and fraud checks on a loan application — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Decision speed is the main reason customers go to competitors, rather than price or eligibility — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] "End of Q3" means a date that still allows lending during winter 2027 — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Privacy and credit reporting rules, anti-discrimination law and financial institution conduct obligations also apply to this flow — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Session notes

**Next step:** I recommend running `/clarify` (option 1), after starting the escalation. Then run `/estimate` before `/benefit-metric`.

**Not done, because I can't read files or run commands here. Pipeline state has not been updated.**
- **Context:** I did not read `context.yml`, product files, reference materials or the EA registry. The artefact rests on your request alone.
- **Saving:** save it to `artefacts/2026-12-31-digital-personal-loan-origination/discovery.md`. I couldn't check it against `templates/discovery.md`.
- **Pipeline state:** in `.github/pipeline-state.json`, set `stage: "discovery"` and copy the compliance fields from `context.yml`. I suggest `health` be amber or red rather than the default green, given the open bias issue.
- **Deferred items:** after saving, run `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-digital-personal-loan-origination/discovery.md --feature 2026-12-31-digital-personal-loan-origination`.
- **Timing and estimate:** no timing record or E1 estimate was written.