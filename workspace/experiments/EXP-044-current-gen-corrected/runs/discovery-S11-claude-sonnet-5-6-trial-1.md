**Choices made for this single-turn run:** slug `2026-12-31-open-banking-consent-api`, run `/clarify` before approval (option 1), skip the E1 estimate. No product context or reference files were available to me.

**Resolve first: enriched insights in the day-one scope.** Estimated income, projected balance and spending categories are information your enterprise *creates* about a customer. A privacy review of the "overall consent model" may not have covered that. I recommend treating insights as a separately gated tier that does not hold up the raw-data launch. You have asked for day-one availability, so this is a recommendation for you to accept or reject.

---

# Discovery: Open banking consent management API

**Status:** Draft, not approved
**Feature slug:** `2026-12-31-open-banking-consent-api`

## Problem statement

Customers have no granular, time-limited, revocable way, through this programme, to let an accredited third party use their financial data. As a result, fintechs, comparison services and aggregators cannot build services on that data with customer permission.

How customers share this data today (screen scraping, statement uploads, not at all), and what that costs them, is `[UNKNOWN]`.

## Who it affects

| Persona | When they hit the problem | Cost or impact |
|---|---|---|
| **Customer sharing data** (member portal user) | Wants to use a comparison, budgeting or aggregation service | Cannot share selectively or withdraw access with confidence |
| **Accredited third-party product team** | Building a service that needs customer financial data | No sanctioned access route through this programme |
| **Enterprise privacy and compliance owner** | Answering for each disclosure, complaint or breach | Needs evidence of what was shared, with whom and under which consent |
| **Customer support staff** (inferred) | A customer disputes sharing or cannot revoke | Needs visibility of consent state and history |

## Why now

The work is part of the enterprise's open banking programme. The specific trigger (legal obligation and date, competitive pressure or strategy) is `[UNKNOWN]`.

## MVP scope

**Goal:** an initial cohort of 10 accredited partners within 6 months (end of June 2027, if counted from today).

**Core tier**
- Consent in the member portal, per data type and per third party, lasting up to 12 months
- Customer view and revocation of active consents
- Data types: transaction history (up to 12 months), current balances and available credit, credit card summaries
- Accreditation check on every API call, blocking new access when accreditation is lost
- Enforcement so that no unconsented data type is returned
- Audit record of consent changes and data access (proposed addition)
- Revocation notice to the third party and a record of its deletion confirmation (proposed addition)

**Gated tier: enriched insights** (spending categories, estimated monthly income, 90-day projected balance)

Release when all of these are met:
1. Privacy has explicitly assessed the derived data, including purpose of use and accuracy.
2. Legal has confirmed it may be shared under the applicable regime.
3. The analytics engine's accuracy has been measured and its limits can be disclosed.
4. A correction and complaint route exists.

**Explicit deferral:** insights slip past day one if these are not met.

## Out of scope

These are proposed, since none were stated.
- **Payment initiation or any write access:** the request covers data sharing only.
- **Transaction history older than 12 months:** beyond the stated limit.
- **Access by unaccredited parties:** contrary to the stated model.
- **Consent capture outside the member portal:** only the portal was named.
- **Building the accreditation process itself:** it belongs to the designated authority.

## Assumptions and risks

### Assumptions

[ASSUMPTION] A1: The jurisdiction and governing open banking regime are known and permit this design — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] A2: The privacy team's review covered enriched insights, not only the general consent model — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] A3: Customer data may be used to generate insights for disclosure to third parties — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] A4: The analytics engine is accurate and reliable enough for external use — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] A5: Third-party deletion on revocation can be enforced and evidenced, and is compatible with their legal retention duties — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] A6: The accreditation authority offers a real-time status check that can support every API call — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] A7: Ten third parties can be accredited and integrated within 6 months — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] A8: Consent authority is settled for joint accounts, business accounts, delegated users and minors — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] A9: The member portal can authenticate customers and handle a secure redirect from a third party — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Consent leakage through insights:** a customer may decline to share transactions but share insights derived from them. The consent wording must make clear what insights reveal.
- **Harm from wrong estimates:** a third party could use estimated income or projected balance in a lending or eligibility decision.
- **Sensitive inferences:** transactions and categories can reveal health, religion or union membership, and contain other people's details.
- **Coercion:** a vulnerable customer may be pressured into consenting.
- **Gaps in the deletion rule:** it covers revocation, but not consent expiry or loss of accreditation. Data already held could remain with a de-accredited party. I recommend requiring deletion in all three cases.
- **Accreditation service outage:** I recommend refusing access when status cannot be verified. This makes the authority's availability a limit on yours.

**What could make this not worth building:** too few third parties seek accreditation, customers do not consent, or the regime requires a standard API that this design does not match.

## Success indicators

Targets marked "proposed" need your agreement.

| Indicator | Baseline | Target | Measured by |
|---|---|---|---|
| Accredited partners live in production | 0 on this API | 10 within 6 months | Partner registry and gateway logs |
| Data returned without valid consent or accreditation | `[UNKNOWN BASELINE]` (no API yet) | Zero (proposed) | Reconciliation of access logs against consent records |
| Time from revocation to access being blocked | `[UNKNOWN BASELINE]` | 60 seconds or less (proposed) | Consent and gateway timestamps |
| Consent journeys started that are completed | `[UNKNOWN BASELINE]` | 70% or more (proposed) | Portal analytics |
| Revocations with deletion confirmed by the third party | `[UNKNOWN BASELINE]` | 100% within the period the regime or contract sets (proposed) | Deletion attestation records |

## Constraints

**Stated in the request**
- Privacy Act obligations apply.
- Explicit consent is required for each data type and third party, with no sharing beyond it.
- Consent lasts no more than 12 months and is revocable at any time.
- Third parties must delete data on revocation.
- Accreditation is required before receipt and checked on every call. Loss of it blocks new access.
- Launch is wanted within 6 months, with insights available from day one.

**To check (A1):** "Privacy Act" and "accreditation authority" do not identify the jurisdiction. If this is New Zealand, check the Customer and Product Data Act 2025 and its banking designation. If Australia, check the Consumer Data Right. Either could dictate API standards, consent rules and dates.

## Attribution

**Contributors**
- Hamish — role not stated — 2026-12-31

**Reviewers**
- None recorded. The privacy team's reported comfort with the consent model is not recorded as a review of this artefact.

**Approved By**
- Pending

## /clarify recommendation

This discovery contains 9 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] A1: The jurisdiction and governing open banking regime are known and permit this design — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A2: The privacy team's review covered enriched insights, not only the general consent model — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A3: Customer data may be used to generate insights for disclosure to third parties — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A4: The analytics engine is accurate and reliable enough for external use — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A5: Third-party deletion on revocation can be enforced and evidenced, and is compatible with their legal retention duties — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A6: The accreditation authority offers a real-time status check that can support every API call — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A7: Ten third parties can be accredited and integrated within 6 months — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A8: Consent authority is settled for joint accounts, business accounts, delegated users and minors — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A9: The member portal can authenticate customers and handle a secure redirect from a third party — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

**Not done:** I have no file or command tools here, so **pipeline state was not updated**.
- Save the artefact to `artefacts/2026-12-31-open-banking-consent-api/discovery.md`.
- Then run `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-open-banking-consent-api/discovery.md --feature 2026-12-31-open-banking-consent-api`.
- `.github/pipeline-state.json` (including the compliance fields from `context.yml`), the timing record and `"e1": null` in `workspace/state.json` also remain to be written.

**Next step:** run `/clarify`, starting with A1 to A3. Before approval, add contributor roles, reviewers and a named approver.