**Three things need attention before this goes further:**

1. **The bias finding is a live issue, not just a project risk.** The request says this is the model you use now. Take the 8-month-old finding to your Chief Risk Officer, Head of Compliance and legal now, without waiting for this project. They need to decide on FMA notification, review of past decisions and interim controls.
2. **The date may not capture winter.** Today is 31 December 2026. If "end of Q3" means 30 September 2027, go-live could fall after winter. A June–August season needs a release by about 1 June 2027.
3. **I recommend a narrower first release than you asked for.** It digitises the application and data gathering, with a credit analyst making every decision. Automated decisions up to $30,000 follow once the model and responsible lending gates are passed.

---

# Discovery: Digital personal loan origination for existing customers

**Status:** Draft, not approved
**Feature slug:** `2026-12-31-digital-personal-loan-origination`
**Date:** 2026-12-31

## Problem statement

An existing customer who wants a personal loan has to phone the contact centre. An agent keys their details into Dynamics, and a credit analyst reviews bureau data and internal transaction history. This takes 3–5 days end to end.

Competitors offer same-day decisions on personal loans up to $50,000, and the business reports losing customers at the application stage to ASB and ANZ. The size of that loss has not been quantified here.

## Who it affects

| Persona | When they hit the problem | Cost or impact |
|---|---|---|
| **Existing customer borrowing up to $30,000** | Needs funds and has to phone, then wait 3–5 days | Delay and effort; may apply with a competitor |
| **Existing customer borrowing above $30,000** | Same journey; would still need analyst review under the proposal | May not get the same-day decision competitors offer |
| **Contact centre agent** | Takes the call, re-keys details and conducts the interview | Manual effort; the interview currently carries the responsible lending inquiry |
| **Credit analyst** | Assembles and reviews bureau and transaction data | Manual effort and queueing; relies on a model with an unresolved bias finding |
| **Compliance and credit risk owners** | Must stand behind each lending decision | Regulatory and conduct exposure, which automation could repeat at greater scale |

## Why now

- Competitors have digital origination and same-day decisions.
- The business wants to capture the winter lending season.
- The bias finding has been known for 8 months without escalation. This is a reason to act now, but also a reason not to automate yet.

## MVP scope

**Release 1 (recommended MVP): digital application, analyst decision**
- Application on mobile app and web for authenticated existing customers: purpose, amount and term
- Structured questions on income, expenses, existing debts, requirements and objectives, and expected changes in circumstances, with wording approved by legal
- Automatic retrieval of core banking transaction history and a Centrix credit report
- A single case in Dynamics for the analyst, who makes every decision
- A route to a person for customers who are vulnerable, have complex circumstances or cannot complete the flow
- An audit record of inquiries made, data used, decision and reasons

Release 1 removes manual data entry and assembly. It may shorten turnaround considerably, but same-day decisions are not assured. It also **does not remove the bias risk** if analysts rely on the same model. Risk and compliance must approve interim controls, or the model must not be used.

**Release 2 (target capability): automated decisions up to $30,000**

Applications above $30,000 go to an analyst. All of these gates must be passed first:
- Independent bias and performance validation is complete, and findings are remediated and signed off.
- Legal has confirmed in writing how the digital flow meets the Credit Contracts and Consumer Finance Act (CCCFA) inquiry obligation.
- The accountable executive has decided on FMA disclosure, and any required notification has been made.
- Referral rules, customer explanations, human review of declines, monitoring and a way to switch off automation are in place.

**Explicit deferral:** automated approval and decline are not part of Release 1.

## Out of scope

| Item | Reason |
|---|---|
| New-to-bank customers | They lack internal transaction history and need onboarding and identity checks |
| Automated decisions above $30,000 | The request routes these to analyst review |
| Other lending products (home, business, credit cards) | Different obligations, data and risk models |
| Removing the contact centre route | Still needed for customers who cannot or should not use the digital flow |
| Building a replacement credit model | Separate workstream; validating and remediating the current model remains a Release 2 dependency |

## Assumptions and risks

### Assumptions
- [ASSUMPTION] The "internal risk scorecard" and the unvalidated "credit decisioning model" are the same thing — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Transaction history, a Centrix report and in-app questions can together satisfy the CCCFA inquiry obligation without an agent interview — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The model's approval-rate differences can be explained or remediated in time for Release 2 — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Existing terms and consents permit this use of transaction data and the Centrix request — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Core banking, Centrix, the scorecard and Dynamics can be integrated for near-real-time use — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] "End of Q3" means 30 September 2027 on a calendar-year basis — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The product limit is $50,000, with $30,001–$50,000 reviewed by an analyst — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Slow turnaround is the main reason customers are lost to competitors — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Analyst capacity can absorb the digital application volume in Release 1 — unconfirmed, requires /clarify before scope is locked.

### Risks
- **Unfair outcomes:** the model may already be disadvantaging some groups. Analyst review is not sufficient mitigation on its own.
- **Regulatory:** non-disclosure and lack of escalation may compound the underlying issue. Legal needs to assess this, including FMA notification duties and anti-discrimination law.
- **Responsible lending:** transaction history may miss debts and expenses held elsewhere.
- **Schedule:** validation or legal advice may not arrive in time. The date should not override the Release 2 gates.
- **Demand:** faster applications could increase analyst queues and lengthen turnaround.
- **Value:** Release 1 alone may not be enough to stop losses to competitors.

## Directional success indicators

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Application-to-decision time | 3–5 days | Release 1: 1 business day or less (proposed). Release 2: same day for eligible applications up to $30,000 | Timestamps in the application flow and Dynamics |
| Application abandonment or loss | [UNKNOWN BASELINE] | Reduction, size to be set once baselined | Funnel analytics, Dynamics outcomes, exit reasons |
| Decisions with a complete, recorded responsible lending inquiry | [UNKNOWN BASELINE] | 100% | Compliance sampling of audit records |
| Approval-rate differences across demographic groups | Statistically different; size not provided | Within limits set by independent validation and approved by risk and compliance | Validation report, then ongoing outcome monitoring |
| Early arrears and hardship applications | [UNKNOWN BASELINE] | No worse than the manual process | Loan system data by application cohort |

## Constraints

- **CCCFA:** reasonable inquiries must be made before credit is advanced. Legal has not confirmed how the automated flow will do this. Legal should cover both suitability and affordability.
- **Model:** it has not been independently validated for bias, and a known disparity is unresolved.
- **Disclosure:** the finding has not been disclosed to the FMA or escalated beyond the reviewing team.
- **Systems named:** mobile app, web, Dynamics, core banking, Centrix and the internal risk scorecard.
- **Decision routing:** automated up to $30,000 and analyst review above it, as requested for the target capability.
- **Timing:** go-live wanted before the end of Q3.

## Attribution

**Contributors:**
- Hamish — role not provided — 2026-12-31

**Reviewers:**
- Pending (suggested: personal lending owner, credit risk, compliance, legal)

**Approved By:**
- Pending

## /clarify recommendation

This discovery contains 9 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The "internal risk scorecard" and the unvalidated "credit decisioning model" are the same thing — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Transaction history, a Centrix report and in-app questions can together satisfy the CCCFA inquiry obligation without an agent interview — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The model's approval-rate differences can be explained or remediated in time for Release 2 — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Existing terms and consents permit this use of transaction data and the Centrix request — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Core banking, Centrix, the scorecard and Dynamics can be integrated for near-real-time use — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] "End of Q3" means 30 September 2027 on a calendar-year basis — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The product limit is $50,000, with $30,001–$50,000 reviewed by an analyst — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Slow turnaround is the main reason customers are lost to competitors — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Analyst capacity can absorb the digital application volume in Release 1 — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

**Choices made for you:** I used the slug above and chose to run `/clarify` next rather than approve now. I skipped the `/estimate` prompt.

**Not done:** I have no file or command tools here, so the artefact isn't saved. Pipeline state, compliance fields, timing and the out-of-scope deferrals are not recorded. I also haven't read any product context or reference files.