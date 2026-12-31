**Choices made for this single-turn run:** slug `2026-12-31-card-experience-api`, saving to `artefacts/2026-12-31-card-experience-api/discovery.md`. The input is specific enough to draft without asking first. I had no product context or reference files, and the MVP, out-of-scope items and targets below are my proposals for you to confirm.

---

# Discovery: Card Experience API

**Status:** Draft, not approved
**Date:** 2026-12-31

## Problem statement

Consumers of card data (mobile app, internet banking, contact centre tooling and others) each integrate directly with the card core system. There are 11 active integrations with differing data models and authentication patterns. The current card core integration also uses a shared service account with admin-level access.

The vendor is deprecating the legacy API in use. Without a shared approach, 11 integrations must each be migrated independently, duplicating effort and compliance work, and any integration not migrated in time can be expected to stop working.

**Proposed response:** an Experience API that abstracts the vendor API behind a stable, versioned contract.

**What this does not remove:** all 11 consumers still have to migrate, this time to the Experience API. The layer gives them one stable target and shields them from future vendor changes, but it must be built before they can move, so it sits on the critical path.

## Who it affects

| Persona | When they encounter the problem | Cost or impact |
|---|---|---|
| **Consumer team engineer** (mobile, internet banking, contact centre tooling) | Building or changing a card feature, and at vendor deprecation | Separate migration and data model for each team |
| **Contact centre agent** | Helping a customer view, freeze or dispute | Risk of losing card functions if tooling is not migrated |
| **Cardholder** | Viewing transactions, freezing a card, changing a limit, raising a dispute | Service disruption; exposure if card data is mishandled |
| **Partner fintech developer** (two open banking partners) | Accessing card data for a consenting customer | Needs a stable contract and consistent consent enforcement |
| **Security and PCI compliance owner** | Assessing access to card data | Admin-level shared access and varied authentication patterns to account for |

## Why now

The vendor has set a fixed 18-month deprecation timeline. A contractual extension of up to 6 months is available if active migration progress is demonstrated by month 12.

The start date of the 18 months is not stated. **If it runs from today**, month 12 is 31 December 2027 and deprecation is 30 June 2028.

## MVP scope (proposed)

**One internal consumer in production through the Experience API, on the vendor's replacement API, with:**
- Card account summary
- Transaction history (90 days), without caching
- Card freeze/unfreeze
- Least-privilege access defined and enforced for these three operations

This tests a sensitive read, a write action and the new access model before the other consumers depend on them.

**Deferred from the MVP but still part of the initiative:**
- Spend categories
- Limit changes
- Dispute initiation
- Caching
- Partner access
- Migration of the remaining consumers

These deferrals cannot run past the deprecation date for any function a consumer uses today.

## Out of scope (proposed)

1. **Replacing the card core system.** This initiative responds to an API deprecation, not a platform change.
2. **New customer-facing features in consumer channels.** They would compete with migration for the same deadline.
3. **Transaction history beyond 90 days.** It is not in the stated capability set and would widen retention obligations.
4. **Building a new consent management platform.** The Experience API enforces consent; capture and record-keeping are assumed to exist elsewhere.

## Assumptions and risks

### Assumptions

[ASSUMPTION] The vendor's replacement API is available early enough to build against and covers all five capabilities — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The five listed capabilities cover everything the 11 integrations use today — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] All 11 consumer teams will adopt the Experience API and have capacity to migrate before deprecation — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The vendor will accept our evidence of "active migration progress" at month 12, against criteria we can meet — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The replacement API and card core support access narrower than the current admin-level account — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A consent system exists that can be checked per customer, partner and data type, including revocation — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Partners get read access only; card controls and dispute initiation are limited to internal consumers — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A retention period for cached card data can be agreed with the PCI compliance owner — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Deadline:** the layer becomes a bottleneck and compresses 11 migrations into the end of the window. The extension should be treated as contingency, not plan.
- **Hidden dependencies:** an integration may use a legacy function outside the five capabilities.
- **Concentration:** an outage or defect in the layer affects every card channel.
- **Consent:** cached data could be served to a partner after consent is withdrawn.
- **PCI scope:** not caching raw PAN does not by itself keep the layer out of scope. If full PAN passes through it, handling, logging and error capture all matter.
- **Existing exposure:** the admin-level shared account is a risk today, independent of this initiative.

**What could make this not worth building:** the replacement API is already stable and easy to consume directly, or the layer cannot be delivered early enough for consumers to migrate behind it.

## Directional success indicators

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Integrations moved off the legacy API | 0 of 11 | 11 of 11 before deprecation | Legacy API call logs by consumer |
| Migration progress at month 12 | 0 of 11 | MVP live and at least 6 of 11 migrated (proposed, not a vendor criterion) | Migration register and call logs |
| Integrations using the admin-level shared account | [UNKNOWN BASELINE] | 0 | Access and credential audit |
| Full PAN found in Experience API caches or logs | Not applicable (not yet built) | 0 instances | PAN discovery scans |
| Partner requests served without valid consent | [UNKNOWN BASELINE] | 0 | Reconciliation of access logs with consent records |

## Constraints

**Stated in the request:**
- The vendor deprecation timeline is 18 months and fixed. An extension of up to 6 months is conditional on demonstrating progress by month 12.
- Card transaction data is PCI DSS in scope.
- Raw PAN must not be cached. Truncated PAN (last 4 digits) is acceptable.
- Caching must comply with PCI DSS data retention limits. As I understand the standard, it requires you to define and justify retention rather than giving one fixed period, so confirm the figure with your compliance owner. The 90-day history window is not a cache retention period.
- Partner access requires customer consent for each data type, under your CDR-equivalent regime.
- The Experience API must be stable and versioned, and should implement least-privilege access.

**Least privilege, still to be defined:**

| Operation | Type | Question to resolve |
|---|---|---|
| Account summary | Read | Which fields does each consumer need? |
| Transaction history | Read | Who can see which customers' transactions? |
| Spend categories | Read (derived) | Is this a separate consent data type? |
| Freeze/unfreeze | Write | Who may act, and on whose authority? |
| Limit changes | Write | What limits and extra verification apply? |
| Dispute initiation | Write | Who may raise one, and what audit record is needed? |

## Attribution

**Contributors:**
- Hamish ([redacted-email]), role not stated, 2026-12-31

**Reviewers:**
- None yet

**Approved By:**
- Pending

## /clarify recommendation

This discovery contains 8 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The vendor's replacement API is available early enough to build against and covers all five capabilities — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The five listed capabilities cover everything the 11 integrations use today — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] All 11 consumer teams will adopt the Experience API and have capacity to migrate before deprecation — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The vendor will accept our evidence of "active migration progress" at month 12, against criteria we can meet — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The replacement API and card core support access narrower than the current admin-level account — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A consent system exists that can be checked per customer, partner and data type, including revocation — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Partners get read access only; card controls and dispute initiation are limited to internal consumers — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A retention period for cached card data can be agreed with the PCI compliance owner — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Next steps

**Run `/clarify` next.** Start with the vendor questions (replacement API and month-12 criteria) and the inventory of what the 11 integrations use, as these could change the approach.

**Not done, because I can't run commands or write files here:**
- **Artefact:** save the document above to the path at the top.
- **Pipeline state:** `.github/pipeline-state.json` is **not** updated. Add the feature with `stage: "discovery"`, and take the compliance fields from `.github/context.yml`.
- **Deferred items:** after saving, run `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-card-experience-api/discovery.md --feature 2026-12-31-card-experience-api`
- **Timing record:** none was captured or appended.
- **Estimate:** none recorded (`e1: null`). Run `/estimate` if you want a calibration baseline.

Before approval, add contributor roles, reviewers and a named approver. An empty approver field will block at Definition of Ready.