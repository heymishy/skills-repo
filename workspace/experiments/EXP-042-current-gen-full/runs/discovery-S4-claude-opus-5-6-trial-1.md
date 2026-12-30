# Discovery: Card Experience API

**Choices made without a reply**
- **Slug:** `2026-12-31-card-experience-api`
- **MVP boundary:** my proposal, to confirm in /clarify
- **Next step:** option 1, run /clarify. The status stays Draft because approval needs a named person.

**Not done:** I have no file or command access here. Nothing has been saved, and I have not checked product context, reference materials, the EA registry or `context.yml`. Follow-up actions are at the end.

---

**Feature slug:** `2026-12-31-card-experience-api`
**Status:** Draft, awaiting /clarify and approval
**Date:** 2026-12-31

## Problem statement

Eleven active integrations connect directly to the card core system, each with a slightly different data model and authentication pattern. This creates three problems:

1. **A fixed-date outage risk.** The vendor is deprecating the legacy API in 18 months. Any integration still using it then may lose card data and functions, including card freeze.
2. **Duplicated change.** Each vendor change must be absorbed up to 11 times. Without intervention, 11 teams will each interpret the new API, PCI DSS obligations and access rules separately.
3. **Excessive access.** Card core is reached through a shared service account with admin-level access. A compromise or defect could have far wider impact than any one operation needs, and a shared identity makes actions harder to attribute to a consumer.

**Proposed direction, supplied by the operator:** a stable, versioned Experience API in front of card core.

**Challenge to the framing:** this does not remove 11 migrations. Each consumer must still move to the Experience API. The benefit is a simpler migration and protection from later vendor changes. The cost is a shared critical path: if the layer is late, all 11 are late, and once live its outage could affect every consumer.

## Who it affects

| Persona | When they encounter the problem | Cost or impact |
|---|---|---|
| **Internal consumer team engineer** (mobile, internet banking, contact centre tooling) | Maintaining an integration or facing the vendor migration | Duplicated effort and deadline risk |
| **Cardholder** | Checking transactions, freezing a card or raising a dispute | Loss of service if migration fails; exposure if card data is over-shared |
| **Contact centre agent** | Helping a customer with a lost card or disputed transaction | Cannot resolve the call if card functions are unavailable |
| **Fintech partner engineer** (two partners) | Requesting card data for a consenting customer | Needs a stable contract and clear consent failures; has its own release schedule |
| **Card platform owner** | Managing vendor change and the deprecation | Accountable for the deadline without controlling all consumer backlogs |
| **Security and compliance lead** | Assessing PCI DSS scope, consent and privileged access | Must assure many patterns and an over-privileged account |

## Why now

The deprecation date is fixed by the vendor. If the 18 months runs from today, the milestones are:

| Milestone | Indicative date |
|---|---|
| Month 12: demonstrate active migration progress | End of December 2027 |
| Month 18: legacy API deprecated | End of June 2028 |
| Month 24: latest date with the full extension | End of December 2028 |

The extension is **up to** 6 months and conditional. It should be treated as contingency, not planned delivery time.

## MVP scope

**The smallest useful validation:** one internal consumer uses the Experience API in production for read-only card data, served from the vendor's replacement API.

**Included**
- Card account summary and 90-day transaction history
- One internal consumer, with its legacy calls for these operations retired
- A versioned contract that does not expose vendor-specific models
- Least-privilege access defined and enforced for these two operations
- No raw PAN in any cache, with truncated PAN limited to the last 4 digits
- Consumer-level audit trail

**Why this boundary:** building against the legacy API would not test the main migration risk. Read-only operations test the abstraction without the added risk of changing card state.

**Deferred from the MVP, but required before deprecation where consumers depend on them**
- Spend categories
- Freeze/unfreeze and limit changes
- Dispute initiation
- Partner access, which must not go live until consent is enforced per data type
- Migration of the remaining consumers

Partner engagement and consent design should still start during the MVP, because partner timelines are outside our direct control.

## Out of scope

These are proposed boundaries for the whole initiative:

- **Replacing the card core system or vendor.** The initiative responds to an API deprecation, not a platform replacement.
- **Partner-initiated card controls and disputes.** The brief describes consent to *access data*, which does not establish authority to act on a customer's card.
- **Building a consent capture or management platform.** The API enforces consent decisions; it is not assumed to be their source of record.
- **Transaction history beyond 90 days.** The stated requirement is 90 days, subject to the dispute question below.
- **End-to-end dispute case management.** Only initiation is requested.
- **Redesigning consumer user interfaces.** Consumer changes are limited to migration.

## Assumptions and risks

### Unconfirmed assumptions

[ASSUMPTION] The 18-month deprecation period starts on 2026-12-31 — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The vendor's replacement API is available now and supports all five required capabilities — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The two fintech partners are included in the 11 active integrations — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] All 11 consumer teams, including partners, can commit capacity to migrate before deprecation — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Production migration of some consumers will satisfy the contract's "active migration progress" test at month 12 — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] An authoritative consent source exists that can be checked per customer, partner and data type, including revocations — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The vendor's replacement API supports separate, operation-scoped credentials — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] No consumer needs full PAN through the Experience API — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] 90 days of history is sufficient for every current consumer and for dispute initiation — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Partners need read-only access and do not currently use card controls or dispute initiation — unconfirmed, requires /clarify before scope is locked.

### Key risks

| Risk | Why it matters | What discovery needs to resolve |
|---|---|---|
| **Least privilege is undefined** | An API using the same admin account would centralise the exposure, not remove it | An owner and an access matrix covering consumer, operation, data fields and acting user |
| **Shared account outlives the MVP** | It may be needed until the last legacy consumer moves | Retirement plan and interim controls |
| **Cached data outlives consent** | A partner could receive data after a customer revokes consent | Required revocation time, and whether consent is checked on every request |
| **Derived data lacks a consent category** | Spend categories reveal behaviour but may not map to an existing data type | Compliance ruling on classification |
| **PCI DSS scope is underestimated** | Avoiding cached PAN does not remove the API from scope if it processes or transmits card data; logs and traces can also leak it | Early scope assessment with the PCI assessor |
| **Last 4 digits used as an identifier** | They are not unique | A non-PAN card reference for consumers |
| **Stale card state** | A cached "unfrozen" status could mislead a customer or agent | Freshness rules by data type, especially after control changes |
| **Shared point of failure** | One outage could affect every channel, including urgent card freezes | Availability target and fallback for critical operations |

### What could make this not worth building

- The replacement API is close enough to the legacy API that direct migration is materially cheaper.
- The layer cannot be ready early enough for all consumers to migrate afterwards.
- Consumer needs differ so much that a shared contract becomes 11 variants behind one gateway.

A brief comparison with coordinated direct migration should be completed before scope is locked.

## Directional success indicators

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Integrations using the legacy API | 11 | 0 before deprecation, without relying on the extension | Card core access logs and integration register |
| Consumers migrated by month 12 | 0 | At least 6 of 11 *(proposed; align to the contract test)* | Production traffic by consumer |
| Consumer-facing card data contracts | 11 differing models | 1 shared, versioned contract | API catalogue and integration register |
| Admin-level shared accounts used by integrations | 1 | 0 | Access review and credential logs |
| Partner responses without valid consent for the data type | [UNKNOWN BASELINE] | 0 | Reconciliation of API audit logs with consent records |
| Raw PAN found in Experience API caches | [UNKNOWN BASELINE]; the layer does not exist yet | 0 | Automated cache scans and PCI DSS evidence |

## Constraints

**Confirmed by the operator**
- **Timeline:** the vendor's 18-month deprecation period is fixed.
- **Contract:** an extension of up to 6 months is available only if active migration progress is demonstrated by month 12.
- **PCI DSS:** card transaction data is in scope, and caching must comply with retention limits.
- **PAN:** raw PAN cannot be cached; the last 4 digits are acceptable.
- **Partner consent:** the customer must have granted consent for each data type before a partner can access it.
- **Access:** the API should implement least privilege, which is not yet defined per operation.

**Not supplied:** budget, delivery team capacity, availability and performance targets, data residency requirements, and the specific legal regime meant by "CDR-equivalent".

## Attribution

**Contributors**
- Hamish — Role to be confirmed — 2026-12-31

**Reviewers**
- None recorded

**Approved By**
- Pending

---

## /clarify recommendation

This discovery contains 10 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The 18-month deprecation period starts on 2026-12-31 — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The vendor's replacement API is available now and supports all five required capabilities — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The two fintech partners are included in the 11 active integrations — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] All 11 consumer teams, including partners, can commit capacity to migrate before deprecation — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Production migration of some consumers will satisfy the contract's "active migration progress" test at month 12 — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] An authoritative consent source exists that can be checked per customer, partner and data type, including revocations — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The vendor's replacement API supports separate, operation-scoped credentials — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] No consumer needs full PAN through the Experience API — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] 90 days of history is sufficient for every current consumer and for dispute initiation — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Partners need read-only access and do not currently use card controls or dispute initiation — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

*End of artefact*

---

## Next steps

**Discovery draft complete; not approved.** /benefit-metric remains blocked.

1. **Save the artefact** to `artefacts/2026-12-31-card-experience-api/discovery.md`.
2. **Run /clarify.** Start with replacement API readiness, the month-12 contract wording and the consent source, as these could change the approach or MVP. Least privilege also needs a named owner.
3. **Register the out-of-scope items:**
   ```
   node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-card-experience-api/discovery.md --feature 2026-12-31-card-experience-api
   ```
4. **Complete attribution and approval.** Add roles, reviewers and a named approver with a date. An empty or Pending approver causes a hard block at Definition of Ready.
5. **Run `/estimate`** before /benefit-metric. I chose this over `skip`, but no estimate has been recorded.

**Pipeline state has not been updated**, and no timing record was written. Once the artefact is saved and approved, add the feature with `stage: "discovery"` and `health: "green"`, then copy the compliance and governance fields from `.github/context.yml`.