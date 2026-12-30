**Choices made for this single-turn run**
- **Slug:** `2026-12-31-card-experience-api`
- **Next step:** run `/clarify` before approval (the recommended option), so the status stays **Draft**
- **Sources:** this draft uses only your description, as I couldn't read product context, reference materials or `context.yml`

---

# Discovery: Card Experience API

**Status:** Draft, not approved
**Feature slug:** `2026-12-31-card-experience-api`
**Date:** 2026-12-31

## Problem statement

Eleven integrations connect directly to the card core system, each with its own data model and authentication pattern. The vendor is deprecating the legacy API in use, with an 18-month timeline. Without a coordinated response, consumer teams face separate migrations against the same deadline, and any integration that isn't migrated in time can be expected to stop working.

The current integration also uses a shared service account with admin-level access, so access is far broader than individual operations are likely to need.

**Proposed direction:** an Experience API that sits in front of the card core and gives all consumers one stable, versioned contract. Consumers would still each migrate once, but to a contract that shields them from this and later vendor changes.

## Who it affects

| Persona | When they hit the problem | Cost or impact |
|---|---|---|
| Mobile app and internet banking delivery teams | Building card features, and at vendor cutover | Duplicated integration and migration work; risk of losing customer-facing card functions |
| Contact centre agents, through their tooling | Helping customers with card queries, freezes and disputes | Unable to serve those requests if the integration breaks |
| Fintech partner developers (two companies) | Accessing customer card data under open banking | Forced migration; access must respect customer consent |
| Cardholders | Using any of these channels | Disrupted card controls or disputes; exposure if data is shared without consent |
| Security and compliance owners | Assessing access and card data handling | Admin-level shared access and varied authentication are harder to control and audit |

## Why now

- The vendor's 18-month deprecation timeline is fixed.
- A contractual extension of up to 6 months is available if active migration progress can be demonstrated **by month 12**.
- Month 12 is therefore the first hard checkpoint. Plan to finish by month 18 and treat the extension as contingency.

## MVP scope (proposed)

**One internal consumer reading card account summary and 90-day transaction history through the Experience API in production**, with:
- access limited to what those two operations need
- no raw PAN cached
- a versioned contract

This tests whether one contract can replace a direct integration. It is **not** enough to meet the deprecation deadline.

**Deferred from the MVP but still part of the initiative:**
- Spend categories
- Card controls (freeze/unfreeze, limit changes) and dispute initiation, because write operations carry more risk
- Fintech partner access, because it depends on consent enforcement
- Migration of the remaining integrations

The consent and write-operation designs should still start early, as deferring them from the MVP doesn't move the deadline.

## Out of scope

1. **Replacing the card core system or changing vendor.** The initiative responds to an API deprecation.
2. **Transaction history older than 90 days.** The stated requirement is 90 days.
3. **Exposing or caching raw PAN.** Truncated PAN (last 4 digits) is the acceptable form for caching.
4. **Card capabilities beyond the five listed.** Adding more would put the deadline at risk. Any that an existing integration already depends on must be brought back into scope.

## Assumptions and risks

### Assumptions

[ASSUMPTION] The five listed capabilities cover everything the 11 integrations use today — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The vendor's replacement API supports all five capabilities and will be available early enough to build and test against — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The Experience API can initially run against the legacy API, letting consumers migrate before the vendor cutover — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] All consumer teams, including both fintech partners, have capacity and commitment to migrate within the timeline — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A usable consent record exists that can be checked per customer, partner and data type, including withdrawal — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Fintech partners need read access only, not card controls or dispute initiation — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The card core supports credentials narrower than the current admin-level service account — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The 18-month period leaves close to 18 months from today, 2026-12-31 — unconfirmed, requires /clarify before scope is locked.

### Risks
- **Month-12 evidence:** "active migration progress" isn't defined here. If the vendor's test differs from yours, the extension could be refused.
- **Single point of failure:** all card access would depend on one layer, including urgent actions such as freezing a card.
- **Stale or unauthorised data:** caching could show out-of-date card status, or serve partner data after consent is withdrawn.
- **PCI DSS scope:** if raw PAN passes through the layer, even without being cached, it affects the layer's compliance scope.
- **What could change the case:** if the replacement vendor API needs only minor changes from consumers, a new layer may not be justified on migration grounds alone.

## Directional success indicators

| Indicator | Baseline | Target | How measured |
|---|---|---|---|
| Integrations dependent on the deprecated API | 11 (assumes all use it) | 0 before decommission | Card core access logs |
| Consumers connecting directly to the card core | 11 integrations | 0 | Integration inventory and access logs |
| Migration progress at month 12 | 0 migrated | [UNKNOWN TARGET: agree the evidence with the vendor] | Migration tracker and production traffic |
| Operations using the shared admin account | [UNKNOWN BASELINE] | 0 | Access logs and permission review |
| Partner data requests served without valid consent | [UNKNOWN BASELINE] | 0 | Reconciliation of API audit logs against consent records |
| Raw PAN found in caches | [UNKNOWN BASELINE] | 0 | Data discovery scans and PCI DSS assessment |

## Constraints

- The vendor deprecation timeline of 18 months is fixed.
- An extension of up to 6 months is conditional on demonstrating progress by month 12.
- Card transaction data handled, transformed or cached by the Experience API is in PCI DSS scope.
- Raw PAN cannot be cached; the last 4 digits are acceptable.
- Caching must comply with PCI DSS data retention limits. The specific period for each cached data type still needs to be set and justified in your retention policy.
- Partners need customer consent for each data type before access, under CDR-equivalent rules. The governing regime and its detailed obligations need to be named.
- Least-privilege access is required. It is not yet defined for any API operation and must be defined before that operation is built.

## Attribution

**Contributors:**
- Hamish ([redacted-email]) — Role not stated — 2026-12-31

**Reviewers:**
- None yet

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains 8 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The five listed capabilities cover everything the 11 integrations use today — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The vendor's replacement API supports all five capabilities and will be available early enough to build and test against — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The Experience API can initially run against the legacy API, letting consumers migrate before the vendor cutover — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] All consumer teams, including both fintech partners, have capacity and commitment to migrate within the timeline — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A usable consent record exists that can be checked per customer, partner and data type, including withdrawal — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Fintech partners need read access only, not card controls or dispute initiation — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The card core supports credentials narrower than the current admin-level service account — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The 18-month period leaves close to 18 months from today, 2026-12-31 — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Before you move on

**Start with these three**, as they could change the plan most:
1. When did the 18 months start, and what will the vendor accept as progress at month 12?
2. When will the replacement API be available, and what does it cover?
3. What do the 11 integrations actually call today?

**Not done, because I can't write files or run commands here:**
- **Save the artefact** to `artefacts/2026-12-31-card-experience-api/discovery.md`.
- **Register the out-of-scope items** after saving: `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-card-experience-api/discovery.md --feature 2026-12-31-card-experience-api`
- **Update `.github/pipeline-state.json`** with `stage: "discovery"`, `health: "green"` and the compliance fields from `context.yml`. Given PCI DSS scope, check that `meta.regulated` is `true`. The pipeline state has **not** been updated.
- **Record timing** in `.github/pipeline-timings.jsonl`. I have no start time to record.
- **Run `/estimate`** (recommended) before `/benefit-metric`.