# Discovery: Card Experience API

**Status:** Draft, awaiting /clarify and human approval
**Feature slug:** `2026-12-31-card-experience-api`
**Intended path:** `artefacts/2026-12-31-card-experience-api/discovery.md`
**Date:** 2026-12-31

> **Source:** the operator's brief only. No `product/` context, reference folder, EA registry or `context.yml` was available to read. Items marked *(proposed)* are my suggestions, not operator statements.

## Problem statement

Eleven consumer integrations connect point-to-point to the card core system, each with its own data model and authentication pattern. The vendor is withdrawing the legacy API they use in 18 months. Any integration not moved by then loses card data and card functions.

The current structure makes this worse in three ways:

- **Duplicated effort:** without a change of approach, 11 teams each absorb the same vendor migration, and would do so again at the next vendor change.
- **Excess privilege:** card core access uses a shared service account with admin-level rights. This limits attribution of actions and widens the impact of a compromise. It is a risk today, independent of the deprecation.
- **Inconsistent control points:** PCI DSS handling and partner consent have no single place where they are enforced across the integrations.

**Proposed direction (from the brief):** a shared, versioned Experience API in front of the card core. This is recorded as the operator's preferred solution, not as part of the problem.

## Who it affects

Roles are inferred from the consumers named in the brief and need confirming.

| Persona | When they encounter the problem | Cost or impact |
|---|---|---|
| **Internal consumer engineer** (mobile app, internet banking) | Maintaining a bespoke integration, and now facing a vendor-forced migration | Duplicated migration work; effort per team `[UNKNOWN]` |
| **Contact centre agent** | Helping a customer with a card query, freeze or dispute | Cannot serve the customer if the tooling is not migrated in time |
| **Fintech partner developer** (two partners) | Accessing card data under the open banking programme | Loss of service, or access without valid consent |
| **Cardholder** | Viewing transactions, freezing a card, raising a dispute, or granting and withdrawing consent | Loss of card functions; data shared beyond what they agreed to |
| **Card platform owner** | Managing the vendor deadline and 11 dependent teams | Carries the cutover risk and the extension case |
| **Security and compliance lead** | Evidencing PCI DSS access control and consent enforcement | Shared admin access and 11 patterns to assess |

## Why now

The vendor's deadline is fixed. The dates below assume the 18 months start today, which needs checking against the vendor notice.

| Milestone | Indicative date | Significance |
|---|---|---|
| Month 12 | End December 2027 | Active migration progress must be demonstrable to claim the extension |
| Month 18 | End June 2028 | Legacy API deprecated |
| Month 24 | End December 2028 | Latest possible date if the full extension is granted |

**Plan to month 18, not month 24.** The extension is conditional, and month 12 is the effective first deadline.

## MVP scope

*(proposed)* The smallest useful validation is **one internal consumer reading card data in production through the new API, without using the legacy vendor API**.

**In the MVP:**
- Card account summary and 90-day transaction history, read-only
- One internal consumer, to be selected
- A versioned contract, reviewed against the needs of all 11 integrations
- A least-privilege identity for these read operations, replacing the shared admin account on this path
- No raw PAN in any cache; truncated PAN (last 4 digits) only

**Required before the deadline, but after the MVP:**

| Deferred item | Reason |
|---|---|
| Spend categories | Not needed to prove the abstraction |
| Card controls (freeze/unfreeze, limit changes) | Changes card state, so needs stronger authorisation and audit |
| Dispute initiation | Workflow and downstream ownership are not described |
| Fintech partner access | Depends on consent enforcement by data type |
| Remaining 10 integrations | Follow once the contract is proven |

Partner consent and write-operation permissions should be **designed during the MVP** even though they ship later, as both could change the API contract.

## Out of scope

All items are *(proposed)*.

- **Replacing the card core system or vendor:** the initiative responds to an API deprecation, not a platform change.
- **Redesigning consumer user interfaces:** consumers change their integration, not their customer experience.
- **Building a consent capture or management platform:** the API enforces consent decisions, assuming a source of consent already exists.
- **Onboarding new fintech partners:** the two existing partners come first, as new ones add load to a fixed deadline.
- **Transaction history beyond 90 days:** the brief sets this limit.
- **Dispute case management after initiation:** only initiation is requested.

## Assumptions and risks

### Assumptions

[ASSUMPTION] The vendor offers a replacement API, available early enough to build against, that supports all five capabilities — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The five listed capabilities cover everything the 11 integrations use today — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The two fintech partners are among the 11 active integrations — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A consent system of record exists that can be queried by customer, partner and data type, including withdrawals — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Partners need read access only, not card controls or dispute initiation — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] No consumer needs full PAN through the Experience API — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The 18-month period starts on or about 2026-12-31 — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The vendor will accept production consumer migrations as "active migration progress" — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] All 11 consumer teams, including external partners, can commit migration capacity before month 18 — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The vendor API supports scoped credentials for each operation — unconfirmed, requires /clarify before scope is locked.

### Points in the brief that need resolving

- **Authentication:** the brief describes 11 integrations with different authentication patterns, but also one shared admin service account. It is unclear whether all 11 use that account, or whether partners can reach it indirectly.
- **Consent for actions:** the brief describes consent to *access data*. Freezing a card, changing a limit or raising a dispute is an *action*, and data sharing consent may not authorise it.

### Risks

| Risk | Consequence | Suggested response |
|---|---|---|
| API build uses up the time consumers need to migrate | Deadline missed despite a working API | Set consumer migration dates by working back from month 18 |
| "Active progress" is not agreed in advance | Extension refused at month 12 | Get the evidence criteria in writing early |
| Shared layer becomes a single point of failure | One outage affects every channel | Define availability and degradation needs before /definition |
| Cached data outlives consent | Partner receives data after withdrawal | Check consent on every partner request, including cache hits |
| Cached card status is stale | A frozen card appears active, or the reverse | Set freshness limits for each data type |
| Least privilege remains undefined | Admin access is carried into the new layer | Make the permissions matrix an entry condition for build |
| Shared admin account stays live during migration | Existing exposure continues for up to 24 months | Assess interim controls now, separately from this initiative |

**What could make this not worth building:** the replacement vendor API is close enough to the legacy one that direct migration is cheap, or it arrives too late to put a new layer in front of it. Compare the shared API with 11 direct migrations before committing.

## Directional success indicators

Targets are *(proposed)* for /benefit-metric to refine.

| Indicator | Baseline | Target | Measured by |
|---|---|---|---|
| Integrations moved off the legacy API | 0 of 11 (assumed) | At least 6 by month 12; 11 by month 18 | Legacy API traffic by consumer |
| Consumer-facing card data models | 11 | 1 versioned contract | Integration inventory and API catalogue |
| Use of the shared admin account for card core access | 1 account in use | 0 use; account retired | Access review and authentication logs |
| Raw PAN found in Experience API caches | `[UNKNOWN BASELINE]` for existing caches; new cache not built | 0 instances | Automated cache and log scanning |
| Partner responses served without valid consent for the data type | `[UNKNOWN BASELINE]` | 0 | API access logs reconciled with consent records |
| Consumer teams needing code changes for a vendor API change | 11 exposed today | 0 for changes the contract can absorb | Change records after each vendor release |

## Constraints

**Confirmed in the brief:**
- **Timeline:** the 18-month deprecation is fixed. An extension of up to 6 months requires demonstrable active migration progress by month 12.
- **PCI DSS:** card transaction data is in scope, and the API will handle, transform and cache it.
- **Caching:** raw PAN must not be cached. Truncated PAN (last 4 digits) is acceptable. Cached data must meet retention limits.
- **Partner consent:** the customer must have granted consent for each data type before a partner can access it.
- **Access:** least privilege is required, but permissions for each operation are undefined.

**Still to be established:**
- **Retention periods:** PCI DSS requires storage to be minimised under a defined retention policy, rather than giving one universal duration. The organisation's own limits are needed for each data type.
- **Sensitive authentication data:** confirm that card verification codes and PIN data never enter this layer. PCI DSS generally prohibits storing them after authorisation, even when encrypted.
- **Consent regime:** "CDR-equivalent" does not identify the governing law or scheme rules.
- **Budget, team capability and data residency:** not stated.

## Attribution

**Contributors:**
- Pending: names and roles not supplied

**Reviewers:**
- Pending

**Approved By:**
- Pending

An empty or Pending approver will cause a hard block at Definition of Ready.

---

## /clarify recommendation

This discovery contains 10 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The vendor offers a replacement API, available early enough to build against, that supports all five capabilities — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The five listed capabilities cover everything the 11 integrations use today — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The two fintech partners are among the 11 active integrations — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A consent system of record exists that can be queried by customer, partner and data type, including withdrawals — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Partners need read access only, not card controls or dispute initiation — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] No consumer needs full PAN through the Experience API — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The 18-month period starts on or about 2026-12-31 — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The vendor will accept production consumer migrations as "active migration progress" — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] All 11 consumer teams, including external partners, can commit migration capacity before month 18 — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The vendor API supports scoped credentials for each operation — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

# Run notes

**Choices made for you**
- **Slug:** `2026-12-31-card-experience-api`
- **Approval gate:** option 1, run /clarify (recommended). The artefact stays in Draft, and I have not approved it on anyone's behalf.
- **Estimate:** skipped, as it needs your input. Run `/estimate` before /benefit-metric if you want the baseline.

**Not done: I had no file or command access**
- The artefact is not saved. Copy it to the intended path above.
- **Pipeline state has not been updated.** The feature entry, compliance fields and any framework guardrails still need writing to `.github/pipeline-state.json`, using the values in `.github/context.yml`.
- No timing record was written.
- Out-of-scope items are not registered. After saving, run this from the repository root:

```
node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-card-experience-api/discovery.md --feature 2026-12-31-card-experience-api
```

**Next step:** run `/clarify`, starting with the vendor's replacement API. If it is late or incomplete, the scope and timeline both change.