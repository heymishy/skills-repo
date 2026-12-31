# Discovery: Digital Personal Loan Origination

**Status:** Draft, not approved
**Slug (my choice):** `2026-12-31-digital-personal-loan-origination`
**Next step (my choice):** `/clarify`, before approval or `/benefit-metric`

## Act on these first

**1. Unescalated bias finding: escalate now, separately from this project.**
- An internal review 8 months ago found statistically different approval rates across demographic groups. It went no further than the reviewing team, and the FMA has not been told.
- If the model informs decisions today, customers may already be affected. Pausing this project would not fix that.
- Take it to the CRO, Legal/Compliance and the model owner. Legal should decide whether, when and to whom disclosure is required. Preserve the review and its data.
- Different approval rates do not by themselves prove unlawful discrimination, but they need independent investigation. Automating first could scale any harm and remove human checks.

**2. Automated decisions are not in the MVP.** They stay blocked until the model is independently validated, any bias is remediated, and Legal confirms how the flow meets the reasonable inquiries obligation. This departs from your brief. The MVP below delivers the digital journey without depending on those answers.

**3. The deadline may miss its purpose.** NZ winter is June to August. If Q3 means the calendar quarter, going live at the end of September misses it.

## Problem statement

Existing customers who want a personal loan must call the contact centre. An agent keys their details into Dynamics, then a credit analyst reviews bureau data and internal transaction history. This takes 3–5 days. Competitors offer same-day decisions on loans up to $50,000, and the team reports losing applicants to ASB and ANZ at the application stage. The size of that loss was not supplied.

## Who it affects

| Persona | When they hit the problem | Cost or impact |
|---|---|---|
| **Existing customer seeking a loan** | Must phone to apply, then wait | 3–5 days of uncertainty; may go to a competitor |
| **Contact centre agent** | Interviews the customer and re-keys details | Manual effort and risk of keying errors; currently performs the reasonable inquiries step |
| **Credit analyst** | Assembles and reviews evidence for each application | Time spent on simple and complex cases alike |
| **Customer in a group with different approval rates** | At the credit decision | Possible unfair decline, with no visibility of the issue |
| **Compliance / model risk owner** | When asked to evidence lending decisions | Accountable for an unvalidated model and a finding they may not know about |

The brief says "enterprise customers". I have read this as existing retail customers, because the product is a personal loan.

## Why now

- Competitors already offer same-day digital decisions.
- Applicants are reportedly being lost at the application stage.
- The team wants to capture winter lending demand.

## MVP scope

**Goal:** test whether a digital application reduces abandonment and time to decision, with a person making every credit decision.

**In scope**
- Authenticated application for existing customers, on mobile app and web
- Capture of loan purpose, amount and term, plus the financial information Legal confirms is needed
- Transaction history retrieval from core banking
- Centrix bureau report request, with the required customer authorisation
- A single evidence pack for the credit analyst, who decides **all** applications regardless of amount
- The existing agent interview, retained as a follow-up step until Legal approves a replacement
- Application status updates and a route to human help
- An audit record of inquiries, evidence, decision and reasons

**Scorecard handling:** do not show the unvalidated score to MVP analysts. Human review does not remove bias if the analyst relies on a biased score. Credit Risk must confirm that analysts can decide without it.

**Later release, gated:** automated decisions up to $30,000, with larger loans routed to an analyst.

| Gate to automated decisions | Suggested owner |
|---|---|
| Bias finding escalated and disclosure position decided | CRO / Legal |
| Independent validation completed, including bias testing | Model risk, using an independent validator |
| Remediation completed, retested and accepted | Model owner / CRO |
| Written legal position on reasonable inquiries in an automated flow | Legal |
| Monitoring, human review route and shut-off control agreed | Credit Risk / Compliance |

**Gap in the original design:** purpose, amount and term say little about affordability. Internal transactions may also miss income, expenses and debts held elsewhere. Legal should assess this directly.

## Out of scope

- **Automated approvals or declines at any amount:** deferred until every gate above is met.
- **New-to-bank customers:** they need onboarding and identity checks, and lack internal transaction history.
- **Other credit products, such as cards, mortgages and business lending:** they have different rules and journeys.
- **Replacing Dynamics or core banking:** the MVP integrates with them.
- **Remediating the credit model:** this needs its own urgent workstream, but its outcome gates automation here.

## Assumptions and risks

[ASSUMPTION] "Enterprise customers" means existing retail customers applying as individuals — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The unvalidated model informs live lending decisions today and is the same internal risk scorecard proposed for automation — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Analysts can make sound decisions without the scorecard output — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A digital flow can satisfy the CCCFA reasonable inquiries obligation, and Legal can define how — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The bias finding may trigger regulatory notification or anti-discrimination obligations — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Privacy and credit reporting rules permit the proposed use of transaction and Centrix data with suitable customer authorisation — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Core banking, Centrix and Dynamics can support the integrations needed for a digital flow — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Decision time and the phone channel, rather than price or credit criteria, are the main causes of lost applicants — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] "End of Q3" means 30 September 2027 — unconfirmed, requires /clarify before scope is locked.

**Key risks**

| Risk | Consequence | Response |
|---|---|---|
| Existing decisions are unfair | Customer harm, regulatory and reputational exposure | Escalate now; consider interim controls and a review of past decisions |
| The deadline drives automation ahead of the gates | Potential harm at greater scale | Treat the gates as release conditions, not parallel tasks |
| Digital inquiries are inadequate | Unaffordable lending and possible CCCFA breach | Retain the interview until Legal signs off |
| Faster intake moves the queue to analysts | Little improvement for customers | Measure each stage and model analyst capacity |
| The $30,000 automation limit trails the $50,000 competitor offer | Continued losses on larger loans | Measure demand and loss by loan size |

**This may not be worth building if** customers are leaving mainly over price or credit criteria, or if manual decisions cannot be made materially faster.

## Directional success indicators

Targets marked "proposed" are mine and need business agreement.

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| End-to-end decision time | 3–5 days | MVP: ≤1 business day (proposed); later eligible loans: same day | Submission and decision timestamps |
| Application abandonment | [UNKNOWN BASELINE] | 25% relative reduction (proposed) | Contact centre and digital funnel data |
| Agent handling time per application | [UNKNOWN BASELINE] | 50% reduction (proposed) | Contact centre and Dynamics records |
| Applications with complete reasonable inquiries evidence | [UNKNOWN BASELINE] | 100% | Compliance file audit |
| Approval rate differences across demographic groups | Differences found; size is [UNKNOWN BASELINE] | No unexplained difference outside independently approved tolerances | Independent validation, then ongoing outcome monitoring |

## Constraints

**Stated in the brief**
- The CCCFA requires reasonable inquiries before credit is advanced. The manual interview currently meets this, and Legal has not confirmed a digital equivalent.
- The decision model has not been independently validated for bias.
- The solution involves Dynamics, core banking, Centrix, the mobile app and web.
- The requested go-live is before the end of Q3.

**Not supplied:** budget, team capacity, data residency and retention requirements, and accessibility standards.

**Architecture context:** no product context, reference corpus or EA registry data was included, so blast radius has not been assessed.

## Attribution

**Contributors:**
- Hamish — [role not supplied] — 2026-12-31

**Reviewers:**
- None recorded. Suggested: Legal, Compliance, Credit Risk, Model Risk, Privacy

**Approved By:**
- Pending

A named approver is required. If this stays Pending, it will cause a hard block at Definition of Ready.

---

## /clarify recommendation

This discovery contains 9 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] "Enterprise customers" means existing retail customers applying as individuals — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The unvalidated model informs live lending decisions today and is the same internal risk scorecard proposed for automation — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Analysts can make sound decisions without the scorecard output — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A digital flow can satisfy the CCCFA reasonable inquiries obligation, and Legal can define how — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The bias finding may trigger regulatory notification or anti-discrimination obligations — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Privacy and credit reporting rules permit the proposed use of transaction and Centrix data with suitable customer authorisation — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Core banking, Centrix and Dynamics can support the integrations needed for a digital flow — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Decision time and the phone channel, rather than price or credit criteria, are the main causes of lost applicants — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] "End of Q3" means 30 September 2027 — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Run status

I had no file or command access, so **nothing was saved and the pipeline state was not updated**. Still to do:

1. Save this as `artefacts/2026-12-31-digital-personal-loan-origination/discovery.md`.
2. Register the out-of-scope items: `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-digital-personal-loan-origination/discovery.md --feature 2026-12-31-digital-personal-loan-origination`
3. Run `/clarify`, then obtain named approval.
4. Once approved, update `.github/pipeline-state.json`, including the compliance fields from `.github/context.yml`.
5. Run `/estimate` before `/benefit-metric`. No estimate or timing record was captured in this run.