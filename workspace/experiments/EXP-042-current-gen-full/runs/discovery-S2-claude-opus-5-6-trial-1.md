I've drafted the discovery, but it is **not ready for approval or `/benefit-metric`**.

**Two things to act on first**
1. **Escalate the bias finding now, separately from this project.** You describe the model as in use, so customers may be affected today. Send the 8-month-old review to the Chief Risk Officer, General Counsel and Compliance, and preserve the records. Legal should decide promptly whether the FMA or anyone else must be notified.
2. **Automated decisions can't go live yet.** They need independent model validation and legal confirmation of how the flow meets the CCCFA inquiry obligation.

**Choices I made because nobody can reply**
- **Slug:** `2026-12-31-digital-personal-loan-origination`
- **Scope:** split into two releases, so digital intake isn't held up by the automated decisioning gates
- **Next step:** option 1, run `/clarify`
- **Estimate:** `skip` until scope is settled

---

# Discovery: Digital Personal Loan Origination

**Status:** Draft, awaiting clarification
**Created:** 2026-12-31
**Intended path:** `artefacts/2026-12-31-digital-personal-loan-origination/discovery.md`

## Problem Statement

Existing customers who want a personal loan must call the contact centre. An agent keys their details into Dynamics, then a credit analyst reviews bureau data and internal transaction history. This takes 3–5 days end to end.

Competitors offer same-day decisions on personal loans up to $50,000. The lending team reports losing customers at the application stage to ASB and ANZ. The size of that loss, and whether speed, channel, price or approval outcome causes it, has not been stated.

**Related existing problem:** the current credit model shows statistically different approval rates across demographic groups. It has not been independently validated for bias, and the finding was not escalated. Automation could apply any unfair effect at greater scale and with less human oversight.

## Who It Affects

| Persona | When they encounter the problem | Impact |
|---|---|---|
| **Existing customer applying for a loan** | Needs funds and must call, then wait | 3–5 day delay; may go to a competitor |
| **Applicant in a group with lower approval rates** | At the credit decision | Possible unfair decline, probably without knowing why |
| **Contact centre agent** | During the application call | Manual entry; also conducts the interview that currently meets the inquiry obligation |
| **Credit analyst** | Reviewing each application | Time spent on every case, regardless of complexity |
| **Credit risk and compliance owner** | Approving and evidencing lending practice | Accountable for an unvalidated model and an unresolved finding |

## Why Now

- **Competition:** ASB and ANZ have digital origination flows.
- **Season:** the team wants to capture winter lending.
- **Model risk:** the bias finding has been open for 8 months and needs action regardless of this initiative.

**Timing conflict:** New Zealand's winter runs June–August. If "Q3" means the calendar quarter, a launch at the end of September 2027 would miss it. If it means a financial quarter, the date needs defining.

## MVP Scope

**Release 1: digital intake with analyst decisions**
- Existing customers apply by mobile app or web, entering purpose, amount and term.
- The flow gathers the further financial information Legal says is required.
- Transaction history and a Centrix report are retrieved with appropriate customer authorisation.
- A credit analyst decides every application.
- Inquiries, data used, decisions and reasons are recorded.
- Customers can move to an agent for help.

Release 1 does not remove the bias risk if analysts rely on the existing scorecard. Its interim use needs explicit approval from the credit risk owner.

**Release 2: automated decisions up to $30,000**
- Eligible applications receive an automated approval.
- Potential declines and uncertain cases go to an analyst. This is my recommended starting position.
- Applications above $30,000 continue to go to an analyst.

**Gates for Release 2**

| Gate | Evidence needed | Proposed owner |
|---|---|---|
| Model fairness | Independent validation, with disparities explained and remediated or formally resolved | Chief Risk Officer |
| Responsible lending | Written legal confirmation of the required inquiries, verification and records | General Counsel |
| Regulatory position | Documented decision on FMA disclosure, with any required action completed | General Counsel / Compliance |

**Remaining competitive gap:** competitors offer same-day decisions up to $50,000. This scope leaves loans of $30,001–$50,000 on manual review.

## Out of Scope

- **New-to-bank customers:** they need identity onboarding and lack internal transaction history.
- **Automated decisions above $30,000:** the requested design keeps these with analysts.
- **Automated declines:** deferred until fairness, explanation and review processes are proven.
- **Other credit products:** cards, overdrafts, mortgages and business lending have different rules and journeys.
- **Replacing Dynamics or the core banking system:** not needed to test this opportunity.

Model validation and remediation are a **separate workstream but a hard dependency**, not a deferred item.

## Assumptions and Risks

### Assumptions

[ASSUMPTION] "Existing the enterprise customers" means the bank's existing individual customers, not business customers or their employees — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The model with the bias finding is both in current use and the "internal risk scorecard" proposed for this flow — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A digital flow can satisfy the CCCFA reasonable inquiries obligation without an agent interview — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Decision speed and channel are the main causes of customer loss at application — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Core banking and Centrix integrations can support a same-day decision — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Existing customer consents and privacy notices permit the proposed use of transaction and bureau data — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] "End of Q3" means 30 September 2027 — unconfirmed, requires /clarify before scope is locked.

### Risks

| Risk | Consequence | Response |
|---|---|---|
| Model produces unlawful or unfair outcomes | Customer harm, remediation, regulatory action | Escalate now; validate before automating |
| Non-escalation or non-disclosure is itself a compliance issue | Greater regulatory and governance exposure | Prompt legal assessment; preserve records |
| Purpose, amount, term, bureau and internal data don't give a full financial picture | Unaffordable lending; CCCFA breach | Legal and credit risk to define inquiries into income, expenses and debts, including those held elsewhere |
| Deadline pressure weakens the gates | Launch with known unresolved harm | Release 1 can proceed separately; gates don't move with the date |
| Faster decisions don't reduce customer loss | Investment misses its goal | Analyse drop-off before committing to Release 2 |

**This may not be worth building as proposed if** customers mainly leave over price or declined applications, or if the model can't be made suitable for automated use.

## Directional Success Indicators

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Decision time, loans up to $30,000 | 3–5 days end to end | Same day for eligible, complete applications after Release 2 | Submission and decision timestamps |
| Loss at application stage | [UNKNOWN BASELINE] | Reduction; size to be set in `/benefit-metric` | Dynamics records and digital funnel analytics |
| Approval disparity between groups | [UNKNOWN BASELINE]; difference reported, size not supplied | Within a tolerance set by independent validation, with no unexplained material disparity | Independent validation, then regular monitoring |
| Applications with complete inquiry evidence | [UNKNOWN BASELINE] | 100% | Compliance audit of application records |
| Agent and analyst effort per application | [UNKNOWN BASELINE] | Reduction; size to be set in `/benefit-metric` | Workflow data or time study |

**Guardrail:** faster decisions don't count as success if fairness, arrears or hardship outcomes worsen.

## Constraints

**Stated in the request**
- The CCCFA requires reasonable inquiries before credit is advanced. Legal has not confirmed how an automated flow will comply.
- The model has not been independently validated for bias.
- The demographic finding has not been escalated beyond the reviewing team or disclosed to the FMA.
- The solution depends on the core banking system, Centrix and the internal scorecard.
- Applications above $30,000 require analyst review.
- The requested go-live is before the end of Q3.

**For Legal and Compliance to assess (not confirmed requirements)**
- Human Rights Act 1993: possible direct or indirect discrimination.
- Privacy Act 2020 and Credit Reporting Privacy Code: data use, authorisation and access.
- Financial institution fair conduct obligations, including any notification duties.
- AML/CFT: whether existing customer due diligence is sufficient.
- Which regulator or regulators should receive any disclosure under current law.

**Not supplied:** budget, team capacity, technology standards and data residency requirements.

## Attribution

**Contributors:**
- Hamish — Role to be confirmed — 2026-12-31

**Reviewers:**
- None recorded. Credit Risk, Legal, Compliance and Privacy are recommended.

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains 7 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] "Existing the enterprise customers" means the bank's existing individual customers, not business customers or their employees — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The model with the bias finding is both in current use and the "internal risk scorecard" proposed for this flow — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A digital flow can satisfy the CCCFA reasonable inquiries obligation without an agent interview — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Decision speed and channel are the main causes of customer loss at application — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Core banking and Centrix integrations can support a same-day decision — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Existing customer consents and privacy notices permit the proposed use of transaction and bureau data — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] "End of Q3" means 30 September 2027 — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Not completed in this run

I had no file or command access, so **nothing was saved and the pipeline state was not updated**. I also couldn't check product context, reference materials, the EA registry or `context.yml`.

To finish the discovery step:
1. Save the artefact to the intended path.
2. Check it against those sources.
3. Register the out-of-scope items:
   ```bash
   node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-digital-personal-loan-origination/discovery.md --feature 2026-12-31-digital-personal-loan-origination
   ```
4. Write the timing record and set `estimate.e1` to `null` in `workspace/state.json`.
5. Run `/clarify`, complete the attribution and get named approval.
6. Update `.github/pipeline-state.json` once approved, including the compliance fields from `context.yml`.