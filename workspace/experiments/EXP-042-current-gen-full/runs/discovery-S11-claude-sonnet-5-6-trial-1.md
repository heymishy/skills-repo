I've drafted the discovery artefact below. The main issue to resolve is **enriched insights in the day-one scope**. A spending category, income estimate or projected balance is new information your organisation infers about a person. The privacy team's comfort with the "overall consent model" doesn't show that they assessed it.

Choices made because this is a single-turn run:
- **Slug:** `2026-12-31-open-banking-consent-api`
- **Next step:** option 1, run `/clarify` before approval
- **Estimate:** skipped for now

---

# Discovery: Open Banking Consent Management API

**Status:** Draft, not approved
**Date:** 2026-12-31

## Problem / opportunity

Customers need a controlled way to let accredited third parties use their financial data, with the ability to choose what is shared and to withdraw it. Fintechs, comparison services and aggregators need permissioned access to build services on that data. This is part of the enterprise's open banking programme.

The input describes the opportunity more than the current pain. How customers share data today (for example screen scraping or uploading statements), how often, and at what cost or risk is `[UNKNOWN — requires clarification]`.

## Who it affects

The personas are inferred from your description and need confirmation.

| Persona | When they meet the problem | Cost or impact |
|---|---|---|
| **Sharing customer** (member) | Wants to use a comparison, budgeting or aggregation service | No controlled way to share. Bears the harm from over-sharing or a wrong inference |
| **Third-party product owner** (fintech, comparison service, aggregator) | Building a service that needs customer financial data | Cannot build reliably without permissioned access |
| **Privacy and compliance officer** | Must show that each disclosure was authorised | Accountable for breaches, complaints and evidence gaps |
| **Customer support agent** | A customer disputes a share, a revocation or an insight | Needs consent history and an escalation path |

## Why now

The work is part of the open banking programme. Whether the driver is a regulatory date, a competitor or a strategic commitment is `[UNKNOWN — requires clarification]`. This matters because it decides whether the 6-month target can move.

## MVP scope

**Core (recommended for launch):**
- Granular consent by data type and third party, given and revoked in the member portal
- Consent expiry of up to 12 months
- Accreditation check on every API call, refusing access if status cannot be verified
- Transaction history (up to 12 months), balances and available credit, and credit card summaries
- An audit record of consents, revocations and disclosures
- Deletion notification to third parties on revocation, with their confirmation recorded
- Initial cohort of 10 accredited partners

**Enriched insights (requested for day one, recommended as conditional):** spending category breakdowns, estimated monthly income and 90-day projected balance. Include them at launch only if all of these are met, with a go/no-go date no later than month 3:
1. A privacy impact assessment covers each insight specifically.
2. Accuracy thresholds are set and met, and customers have a way to challenge a wrong result.
3. Each insight has its own consent choice, explained in plain language.
4. It is settled what an insight may reveal about data the customer did not consent to share.

If the gate is not met, launch the core and add insights later. This departs from your stated preference, so it is your decision to confirm.

## Out of scope

These are proposed, as the input named no exclusions.
- **Payment initiation or any write access:** this initiative is about sharing data.
- **Transaction history older than 12 months:** beyond the stated limit.
- **Consent management outside the member portal:** the portal is the only channel named.
- **Sharing with unaccredited parties:** conflicts with the accreditation requirement.

## Assumptions and risks

### Assumptions

[ASSUMPTION] The privacy team's review covers enriched insights, including inferred income and projected balances, and not only the consent mechanics — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Data collected for banking and internal analytics may be used to produce insights for disclosure to third parties on the strength of customer consent — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The analytics engine is accurate and reliable enough for external parties to rely on its outputs — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The jurisdiction is New Zealand, so the Privacy Act 2020 applies and the programme must be checked against the Customer and Product Data Act 2025 — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The planned data types, 12-month limits and consent model meet any mandatory open banking rules and standards that apply to the enterprise — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Third parties can lawfully and verifiably delete all data on revocation, including derived copies, without conflicting with their own record-keeping duties — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The accreditation authority offers a status check that is current and available enough to be used on every call — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Joint account holders, authorised users and business accounts can be handled by single-customer consent, or can be excluded from launch — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Ten partners can be accredited, contracted and integrated within 6 months (about end of June 2027 if the clock starts now) — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Leakage through insights.** A customer who declines transaction history but shares category breakdowns still discloses much about their transactions. Categories may also reveal health, religion, union membership or gambling.
- **Harm from wrong inferences.** A third party could use an incorrect income estimate or projection to decline or price a product.
- **Deletion cannot be enforced by the API.** It depends on contracts, attestation, audit and consequences for non-compliance.
- **Loss of accreditation.** Blocking new access is covered. What happens to data the third party already holds is not.
- **Coercion and vulnerable customers.** Someone may be pressured into consenting, or not understand what a 12-month grant means.
- **Value case.** The claim that insights are significantly more valuable than raw transactions has no partner evidence yet.

## Directional success indicators

All targets except the 10 partners in 6 months are proposed.

| Indicator | Baseline | Target | Measured by |
|---|---|---|---|
| Accredited partners live | 0 | 10 within 6 months | Partner onboarding register |
| Disclosures outside a valid consent or accreditation | 0 (API not yet live) | Remains 0 | Reconciliation of access logs against consent and accreditation records |
| Successful calls after revocation takes effect | 0 (API not yet live) | Remains 0 | Revocation timestamps against access logs |
| Deletion confirmations received after revocation | 0 (no process yet) | 100% within an agreed period | Deletion confirmation records, with sample audits |
| Customers who can correctly say what they shared and with whom | `[UNKNOWN BASELINE]` | At least 90% | Usability testing before launch, then surveys |
| Customers actively sharing through the API | 0 | `[UNKNOWN — target needed]` | Consent records |

## Constraints

Stated in your input:
- Explicit consent is required for each data type and each third party, and no more than the consented data is shared.
- Consent lasts no more than 12 months and is revocable at any time.
- Third parties must delete data received under a revoked consent.
- Third parties must be accredited, with status checked on every call. Loss of accreditation blocks new access immediately.
- Consent is given through the member portal.
- Privacy Act obligations apply.
- Launch is within 6 months, with 10 partners and the insights tier from day one (see the recommendation under MVP scope).

Budget and team capacity were not provided.

## Architecture / technical context

The work depends on core banking, the internal analytics engine, the member portal and the accreditation authority's status service. No EA registry or blast-radius data was checked.

## Attribution

**Contributors:**
- Hamish — Role not provided — 2026-12-31

**Reviewers:**
- Pending

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains 9 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The privacy team's review covers enriched insights, including inferred income and projected balances, and not only the consent mechanics — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Data collected for banking and internal analytics may be used to produce insights for disclosure to third parties on the strength of customer consent — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The analytics engine is accurate and reliable enough for external parties to rely on its outputs — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The jurisdiction is New Zealand, so the Privacy Act 2020 applies and the programme must be checked against the Customer and Product Data Act 2025 — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The planned data types, 12-month limits and consent model meet any mandatory open banking rules and standards that apply to the enterprise — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Third parties can lawfully and verifiably delete all data on revocation, including derived copies, without conflicting with their own record-keeping duties — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The accreditation authority offers a status check that is current and available enough to be used on every call — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Joint account holders, authorised users and business accounts can be handled by single-customer consent, or can be excluded from launch — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Ten partners can be accredited, contracted and integrated within 6 months (about end of June 2027 if the clock starts now) — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

**Not done in this run.** I had no file or command tools, so:
- The artefact is not saved. Its intended path is `artefacts/2026-12-31-open-banking-consent-api/discovery.md`.
- Product context, `context.yml`, reference materials and any reference corpus were not read.
- Pipeline state (including `"e1": null` for the skipped estimate) and timing records were not written.
- The out-of-scope items are not registered. After saving, run `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-open-banking-consent-api/discovery.md --feature 2026-12-31-open-banking-consent-api`.

**First question to take to your privacy team:** "Did your review specifically cover disclosing estimated income, spending categories and projected balances to third parties?"