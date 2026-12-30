# Discovery: Digital Personal Loan Origination

**Proposed feature slug:** `2026-12-31-digital-personal-loan-origination` (confirm or replace before saving to `artefacts/[slug]/discovery.md`)
**Status:** Draft, **not approved**. Blocked pending the items in "Blocking issues" below.

---

## Blocking issues (resolve before any approval or downstream work)

**1. Undisclosed model bias finding.** An internal review eight months ago found statistically different approval rates across demographic groups in the credit decisioning model. The finding was not escalated beyond the reviewing team and has not been disclosed to the FMA. This is a material risk, not an assumption to carry forward. Before this initiative proceeds:
- Escalate the finding to the Chief Risk Officer, Compliance, and Legal now.
- Obtain Legal's advice on whether a regulatory notification obligation already exists, and on the potential exposure under the Human Rights Act 1993 and the Privacy Act 2020.
- Do not run automated decisioning on the current model. Treat independent bias validation as a precondition for the automated flow, not a follow-on task.

This discovery records the finding so it is visible to downstream skills. It does not resolve the finding.

**2. Responsible lending method is unconfirmed.** Legal has not confirmed how the automated flow will meet the reasonable-inquiry obligation under the Credit Contracts and Consumer Finance Act 2003 (as amended). The current manual agent interview is the satisfying mechanism, and no automated equivalent is defined. The MVP scope cannot be locked until Legal specifies the required inquiries and evidence.

**3. Go-live date may already have passed.** Today is 31 December 2026. "Before end of Q3" most likely refers to Q3 2027, which would align with the 2027 winter season in New Zealand. Confirm the intended date. The date affects the plan regardless of the bias and responsible-lending issues.

---

## Problem statement

The personal loan application journey for existing enterprise customers is manual. A customer calls the contact centre, an agent keys details into Dynamics, and a credit analyst reviews bureau data (Centrix) and internal transaction history before deciding. End-to-end time is 3–5 business days. Competitor banks (ASB, ANZ) offer same-day decisions on personal loans up to $50,000, and the business is losing customers at the application stage.

*Source: operator input. Note: the input says "existing the enterprise customers". This is read as "existing enterprise customers". Confirm the segment definition.*

## Personas

1. **Existing customer applying for a personal loan.** Wants a loan decision quickly, through mobile or web, without a phone call. Abandons when the process is slow or requires a call.
2. **Credit analyst.** Currently makes all decisions. Will handle manual review for applications above $30,000 and exceptions from the automated flow.
3. **Contact centre agent.** Currently performs intake and the responsible-lending interview. Their role in the digital flow is undefined.
4. **Model risk and compliance owner.** Accountable for model validation, fairness monitoring, and regulatory evidence.

## Why now

- Measurable customer loss at the application stage to digitally native competitors.
- Seasonal opportunity: winter lending season (confirm year, see blocking issue 3).
- *[ASSUMPTION] Competitive loss is attributable mainly to decision speed rather than rate or product terms — unconfirmed, requires /clarify before scope is locked.*

## MVP scope

A digital application for existing enterprise customers on mobile and web:
- Customer enters loan purpose, amount (up to $30,000 for automated decisioning), and term.
- System retrieves transaction history from core banking and a Centrix bureau report.
- Decision is produced by a validated, bias-tested scorecard. **This is conditional on blocking issue 1.**
- Applications above $30,000 route to a credit analyst queue.
- Responsible-lending inquiries are completed digitally in a form Legal has approved. **Conditional on blocking issue 2.**

**Explicit deferrals:**
- Automated decisioning above $30,000 (routes to analyst in MVP).
- Loans above $30,000 in the same flow as automated approvals.

## Out of scope

- **Non-customers / new-to-bank applicants.** Existing customers only. Reason: the data basis (core banking history) is not available for new applicants.
- **Rate pricing redesign.** Reason: pricing is a separate product decision, not needed to validate decision speed.
- **Contact centre process redesign.** Reason: agents remain the fallback channel. Redesign is a separate initiative once digital adoption is known.
- **Remediation of the existing credit model beyond what is needed for validation.** Reason: broader model redevelopment is a separate governance workstream. (Validation itself is in scope as a precondition; see blocking issue 1.)

## Directional success indicators

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Time to decision (automated, ≤$30k) | 3–5 business days (operator-stated) | Same day for automated decisions | Application system timestamps |
| Application-stage abandonment | [UNKNOWN BASELINE] | Reduction vs. baseline (target TBD) | Digital funnel analytics |
| Approval-rate disparity across demographic groups | Known to be statistically different; magnitude [UNKNOWN BASELINE] | Within threshold set by Risk and Legal [TBD] | Independent model validation and ongoing fairness monitoring |
| Responsible-lending evidence completeness | Manual interview evidence (current) | 100% of automated decisions with documented inquiry evidence | Audit sampling against Legal-approved standard |

## Constraints

- Credit Contracts and Consumer Finance Act 2003: reasonable inquiries and verification before advancing credit.
- Financial Markets Authority oversight. Notification and disclosure obligations are for Legal to confirm (blocking issue 1).
- Privacy Act 2020 and the Credit Reporting Privacy Code 2020 for Centrix data use.
- Human Rights Act 1993: discrimination risk in credit decisioning. *[ASSUMPTION] Applicability to the current model is unconfirmed, requires Legal review before scope is locked.*
- Systems: Dynamics (current intake), core banking (transaction history), Centrix (bureau), internal risk scorecard.
- *[ASSUMPTION] Data must remain in New Zealand — unconfirmed, requires /clarify before scope is locked.*
- *[ASSUMPTION] Q3 go-live is achievable with independent model validation and Legal sign-off — unconfirmed, and likely not achievable as stated.*

## Assumptions and risks

- *[ASSUMPTION] Independent bias validation can be completed within the timeline — unconfirmed, requires /clarify before scope is locked.*
- *[ASSUMPTION] Legal can define an automated reasonable-inquiry method that is accepted as equivalent to the agent interview — unconfirmed, requires /clarify before scope is locked.*
- **Risk:** Launching automated decisioning on the current model could cause discriminatory outcomes, regulatory action, and reputational damage. This is the most significant risk in this discovery.
- **Risk:** Non-disclosure of the bias finding may itself create regulatory exposure. Legal must assess this now.

---

## /clarify recommendation

This discovery contains 7 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- Competitive loss is attributable mainly to decision speed rather than rate or product terms.
- Independent bias validation can be completed within the timeline.
- Legal can define an automated reasonable-inquiry method accepted as equivalent to the agent interview.
- Applicability of the Human Rights Act 1993 to the current model.
- Data must remain in New Zealand.
- Q3 go-live is achievable with independent model validation and Legal sign-off.

These must be confirmed or refuted before scope can be locked. Running `/benefit-metric` before the bias and responsible-lending items are resolved will produce metrics that need revision.

**Choice taken (non-interactive run):** Option 1, run `/clarify` now. I cannot run it in this session, so it is outstanding.

---

## Attribution

**Contributors:**
- Hamish — [role not provided] — 2026-12-31
- Personal lending team — [names and roles not provided]

**Reviewers:**
- Pending (must include Risk, Compliance, and Legal before approval)

**Approved By:**
- Pending. Approval is blocked until blocking issues 1–3 are resolved. A non-engineering approver is expected.

---

## Estimate (E1)

**Choice taken:** Skip. A focus-time estimate would be unreliable while the scope, compliance path, and timeline are unresolved. Re-run `/estimate` after `/clarify`.

---

## What I could not do in this session

I cannot read or write files or run scripts here. The following steps need to be run in the project repository:
- Save this artefact to `artefacts/2026-12-31-digital-personal-loan-origination/discovery.md`.
- Set `stage: "discovery"` and `health: "yellow"` in `.github/pipeline-state.json`. Use yellow rather than green because of the blocking issues. Also copy the compliance fields from `.github/context.yml` (`regulated`, `complianceProfile`, `complianceFrameworks`, `sensitiveDataCategories`).
- Run `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-digital-personal-loan-origination/discovery.md --feature 2026-12-31-digital-personal-loan-origination`.
- Append the timing record via `appendTimingRecord` in `scripts/lib/pipeline-timings.js`.