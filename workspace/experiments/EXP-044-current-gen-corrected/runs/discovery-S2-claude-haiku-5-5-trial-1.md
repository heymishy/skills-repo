# Discovery: Digital Personal Loan Origination

**Status:** Draft. Not approved. Do not proceed to /benefit-metric until the escalation below is resolved.
**Feature slug:** `2026-12-31-personal-loan-digital-origination`
**Output path:** `artefacts/2026-12-31-personal-loan-digital-origination/discovery.md`

> **Escalation required before any scope is locked**
>
> The input states that an internal review eight months ago found statistically different approval rates across demographic groups in the credit decisioning model. The finding was not escalated and has not been disclosed to the FMA. This artefact proposes automating that same model for loans up to $30,000.
>
> I have not treated this as a background constraint. I recommend the following before any further discovery work:
> 1. Escalate the 8-month-old finding to the Chief Risk Officer, Compliance, and the appropriate board committee, and record the escalation.
> 2. Obtain specific legal advice on disclosure obligations to the FMA and on whether the disparity raises discrimination or responsible-lending exposure under current law. This is a legal determination, not one this artefact can make.
> 3. Treat independent bias validation as a go-live gate, not a parallel workstream. The automated decision path should not launch on the current model.
>
> The timeline and the MVP below are conditional on that outcome.

---

## Problem statement

Personal loan applications for existing customers are processed manually. A customer calls the contact centre, an agent keys details into Dynamics, and a credit analyst reviews bureau data (Centrix) and internal transaction history before deciding. End-to-end time is 3 to 5 days. Competitors (ASB, ANZ) offer same-day decisions on loans up to $50,000 through digital origination, and the bank is losing applicants at the application stage.

The problem is the cycle time and channel friction of the current process. The solution is not yet defined.

[Grounded in: operator input]

## Personas

- **Existing retail customer applying for a personal loan.** Wants to borrow a specific amount for a stated purpose, with a fast answer, through mobile or web. Currently abandons or goes to a competitor when the process requires a phone call and multi-day wait. Cost to the bank: lost application volume and revenue.
- **Contact-centre agent.** Currently keys application data manually. Their role in the origination journey changes; their impact is not yet scoped.
- **Credit analyst.** Currently reviews every application. Under the proposed design, reviews applications above $30,000 only. Their workload and the handling of escalated cases need to be defined.
- **Compliance / responsible-lending owner.** Must be able to show the bank made reasonable inquiries about the customer's financial situation under the CCCFA. Currently satisfied by the agent interview; the automated equivalent is unconfirmed.

## Why now

- Competitor digital origination is taking applicants at the application stage.
- Seasonal demand: the operator wants the winter lending season captured.

Note on timing: the input states a go-live "before end of Q3". Today is 31 December 2026, so Q3 2026 has passed. I have assumed Q3 2027 (July to September 2027, which is NZ winter).

[ASSUMPTION] Target go-live is Q3 2027 (July to September), not Q3 2026 — unconfirmed, requires /clarify before scope is locked.

## MVP scope

A digital application flow on mobile and web for existing customers, for personal loans up to $30,000:

- Customer enters loan purpose, amount, and term.
- System retrieves transaction history from core banking and requests a Centrix bureau report, with customer consent captured.
- Internal risk scorecard produces a decision.
- Decisions at or below $30,000 are automated. Applications above $30,000 route to a credit analyst.
- Responsible-lending inquiry step: designed and confirmed by legal before build (see Constraints).

**MVP is conditional.** The automated decision path is blocked until the bias escalation, legal determination, and independent validation are complete. If those cannot be completed in time, the MVP reduces to the digital application intake with all decisions routed to analysts. This preserves most of the cycle-time benefit for application capture, with no automated decisioning.

## Out of scope

1. **Automated decisioning above $30,000.** Analyst review remains. Reason: the input defines this boundary, and automated decisions at this size increase fair-lending and responsible-lending exposure.
2. **Replacement of the Dynamics contact-centre process.** Agents remain available for assisted applications. Reason: full channel replacement is a separate initiative with its own operational and change impact.
3. **New-to-bank customers and non-customers.** Reason: the bureau and transaction-history data used by the design assume an existing relationship. Expanding the population is a separate risk assessment.
4. **Remediation of the credit model itself.** Reason: this is a model-risk workstream with its own owner. Discovery records the dependency but does not design the fix.

## Success indicators

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Application-to-decision time (automated path, ≤$30k) | 3 to 5 days (operator estimate) | Same day for automated decisions | Application timestamps, digital platform and Dynamics |
| Application-stage conversion (digital) | [UNKNOWN BASELINE] | Set after funnel baseline is measured | Funnel analytics on the digital platform |
| Approval-rate disparity across protected groups | Known to exist; magnitude [UNKNOWN BASELINE] | No unexplained statistically significant disparity before go-live | Independent bias validation, reviewed by a qualified party |
| Responsible-lending inquiry completion | Met today via agent interview (not measured) | 100% of automated decisions have the confirmed inquiry recorded | Audit log of inquiry step, sampled by compliance |

## Constraints

- **Responsible lending (CCCFA):** The bank must make reasonable inquiries about the customer's financial situation before advancing credit. The operator states legal has not confirmed how the automated flow will satisfy this. [ASSUMPTION] Automated bureau and transaction-history checks alone may not satisfy the reasonable-inquiry obligation — unconfirmed, requires legal advice before scope is locked.
- **Conduct and disclosure (FMA):** The undisclosed bias finding is a live regulatory exposure. Disclosure obligations are a legal determination. [ASSUMPTION] Non-disclosure of the finding to the FMA is inconsistent with current conduct obligations — unconfirmed, requires legal advice before scope is locked.
- **Consent for bureau and transaction data:** Centrix and core banking pulls require documented customer consent. [ASSUMPTION] Existing consent wording covers digital bureau requests at point of application — unconfirmed, requires /clarify before scope is locked.
- **Systems:** Dynamics, core banking, and Centrix are in scope for integration. [ASSUMPTION] Integration APIs exist for core banking and Centrix in a form usable for real-time decisioning — unconfirmed, requires /clarify before scope is locked.
- **Timeline:** Go-live target as above. [ASSUMPTION] Q3 2027 go-live is achievable given the escalation, legal, and validation dependencies — unconfirmed, requires /clarify before scope is locked.

## Assumptions and risks

- [ASSUMPTION] The bias disparity is material enough to require remediation before automation — unconfirmed, requires independent validation.
- [ASSUMPTION] The 8-month delay in escalation has not already created obligations that the bank must address separately — unconfirmed, requires legal advice.
- **Risk:** Launching automated decisions on the current model before validation could cause harm to customers and regulatory action, and could be disproportionate to the competitive loss.
- **Risk:** Delaying launch to resolve the issues loses the winter season. This is an accepted trade-off, not a reason to proceed without validation.

---

## /clarify recommendation

This discovery contains 7 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- Target go-live is Q3 2027, not Q3 2026 (timeline)
- Automated bureau and transaction checks may not satisfy the CCCFA reasonable-inquiry obligation (responsible lending)
- Non-disclosure of the bias finding to the FMA is inconsistent with current conduct obligations (conduct and disclosure)
- Existing consent wording covers digital bureau requests (consent)
- Core banking and Centrix integration APIs are usable for real-time decisioning (systems)
- Q3 2027 go-live is achievable given the dependencies (timeline)
- The bias disparity is material enough to require remediation before automation (risk)

These assumptions must be resolved before scope is locked. The first two items are legal determinations and should be routed to legal, not resolved inside the product team.

---

## Attribution

**Contributors** (name and role):
- Pending — the operator did not supply contributor names. Required before approval.

**Reviewers:**
- Pending

**Approved By** (name, role, date):
- Pending. This artefact must not be marked Approved until the escalation above is recorded. A non-engineering approver is expected (M3 measurement). Leaving this empty will block the Definition of Ready gate.

---

## Approval status

Status: **Draft**. Not ready for approval. Options:
1. Resolve the escalation and `/clarify` items, then return for approval.
2. Approve the scope as the intake-only fallback MVP (no automated decisioning), after the bias finding has been escalated and legal has confirmed the position.

---

## Pipeline steps not completed in this run

I have no tool access in this session, so I could not perform the following. The operator must complete them:

- **Deferred items:** Run `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-personal-loan-digital-origination/discovery.md --feature 2026-12-31-personal-loan-digital-origination` from the repository root to record the four out-of-scope items.
- **Pipeline state:** Add the feature to `.github/pipeline-state.json` with `stage: "discovery"`, `health: "red"` (set to red because of the open regulatory escalation), and `regulated: true`, taken from `.github/context.yml`. Confirm `complianceFrameworks` and `sensitiveDataCategories` from that file.
- **Timing record:** Append the discovery timing record via `appendTimingRecord`.
- **Estimate (E1):** Skipped in this run. Record a focus-time estimate with `/estimate` once the scope is confirmed.