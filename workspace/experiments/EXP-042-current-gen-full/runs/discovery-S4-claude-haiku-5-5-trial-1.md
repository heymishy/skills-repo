I can't write files in this environment, so the artefact is below in full. Save it to `artefacts/2026-12-31-card-experience-api/discovery.md`. Where the skill asked you to confirm or choose, I took the recommended option, noted below.

---

# Discovery: Card Experience API Layer

**Feature slug:** `2026-12-31-card-experience-api`
**Status:** Draft (pending approval)
**Source:** Operator brief, single-turn run. No reference folder or `product/` context was supplied.

---

## Problem

Eleven active consumer integrations (mobile app, internet banking, contact centre tooling, and two external fintech partners) each connect point-to-point to the card core system. Each has its own data model and authentication pattern. The card core vendor will deprecate the legacy API in 18 months, which is a fixed date. Migrating eleven integrations independently means eleven separate migration projects, each with its own risk, testing, and PCI DSS scope review.

The shared service account used for these integrations has admin-level access. Least-privilege access per operation has not been defined.

**Cost if unresolved:** Each consumer team carries its own vendor migration. Migration failures or delays risk missing the deprecation date, and the contractual extension (up to 6 months) requires demonstrated progress by month 12. The admin-level shared account is also an ongoing control weakness in a PCI DSS-scoped environment.

## Personas

| Persona | Role | When they encounter the problem | Impact |
|---|---|---|---|
| **Cardholder (mobile app user)** | Retail customer | Viewing balance, transactions, or freezing a card in the app | Inconsistent data or behaviour across channels if integrations diverge |
| **Cardholder (internet banking user)** | Retail customer | Same actions through the web channel | Same as above |
| **Contact centre agent** | Internal operations staff | Looking up card status, transactions, or initiating disputes for a customer call | Slow or inconsistent data during calls |
| **Consumer integration engineer** | Engineer in each consumer team | Maintaining or migrating a point-to-point integration before deprecation | Duplicated migration effort across 11 teams |
| **Partner integration engineer** | Engineer at one of two external fintech partners | Integrating under the open banking programme with consent-governed access | Consent enforcement must be correct per data type |
| **Platform/API owner** | Internal platform team | Owning the Experience API contract and its versioning | Needs a stable contract and clear least-privilege model |

## MVP scope

**In scope for MVP:**
- Experience API read endpoints for **card account summary** and **90-day transaction history**
- Abstraction layer over the card core vendor API, including translation to a single canonical data model
- Versioned API contract (v1) with a single authentication pattern
- Least-privilege service identity for the two read operations
- Migration of **one internal consumer** (mobile app, recommended as the highest-volume channel) onto the Experience API as the pilot
- Transaction data handling that stores only truncated PAN (last 4 digits) and no raw PAN in any cache

**Explicitly deferred from MVP:**
- Spend categories (requires categorisation logic not yet specified)
- Card controls, freeze/unfreeze and limit changes (write operations with a higher-risk profile, requiring their own least-privilege and audit design)
- Dispute initiation (write operation with its own regulatory and workflow requirements)
- External partner access (requires consent enforcement, which is deferred until the internal pattern is proven)

*Rationale for the cut:* the read operations exercise the abstraction, data model, and PCI DSS cache controls with the lowest blast radius. They also prove the migration pattern on one consumer before the other ten. Write operations come after the least-privilege model for writes is defined.

## Out of scope

1. **Consent management platform.** The Experience API enforces consent but does not own the consent capture or revocation journey. *Reason:* consent is a separate capability with its own owner and UX.
2. **Migration of the remaining ten consumers.** Only the pilot consumer migrates in MVP. *Reason:* the pattern must be proven first; each migration is its own delivery.
3. **Replacement of the card core system or vendor negotiation.** *Reason:* the vendor deprecation is fixed. This initiative responds to it and does not renegotiate it.
4. **Caching of full PAN or any non-truncated card identifier.** *Reason:* prohibited under PCI DSS retention limits, and not a design option.

## Success indicators

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| **Consumers on the Experience API** | 0 of 11 (known) | 1 by MVP completion; 11 of 11 by month 12 (recommended target, to support the extension condition) | Integration inventory tracker, reviewed monthly |
| **Shared admin service account retired** | Active, admin-level (known) | Disabled once all consumers move to least-privilege identities | Credential inventory and access review |
| **Raw PAN in any cache or log** | `[UNKNOWN BASELINE]` | Zero | Automated PCI DSS data discovery scan, plus QSA review |
| **Pilot consumer migration lead time** | `[UNKNOWN BASELINE]` | Set after pilot is complete | Migration project tracking |
| **Month-12 migration progress evidence** | Not started (known) | Evidence package accepted as the basis for the extension request | Migration progress report |

*Note:* the month-12 target is a recommendation. The brief's extension condition ("active migration progress by month 12") is not defined in the brief. See the assumption below.

## Constraints

**Confirmed by operator:**
- Card transaction data is in PCI DSS scope.
- Raw PAN must not be cached. Truncated PAN (last 4 digits) is acceptable.
- External partner access is governed by CDR-equivalent consent, per data type. The customer must have consented before the partner can access that data type.
- The card core vendor deprecates the legacy API in 18 months. This date is fixed. Approximately 2028-06-30 from today.
- The contractual extension is up to 6 months, conditional on demonstrated active migration progress by month 12 (approximately 2027-12-31).
- The current shared service account has admin-level access.

**Unconfirmed (to be resolved before scope is locked):**
- [ASSUMPTION] The PCI DSS cache retention limit for truncated-PAN transaction data is defined and accepted by the organisation's QSA — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The card core vendor API will not introduce further unannounced breaking changes during the migration window — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The 11 integrations listed are the complete set of active consumers, with no shadow integrations — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The existing consent store can answer per-data-type consent queries at the granularity CDR-equivalent rules require — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] "Demonstrated active migration progress" in the extension clause has a defined, contractually agreed meaning — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The pilot consumer (mobile app) can migrate without a coordinated change to the app release cycle — unconfirmed, requires /clarify before scope is locked.

## /clarify recommendation

---

This discovery contains **6** unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The PCI DSS cache retention limit for truncated-PAN transaction data is defined and accepted by the organisation's QSA — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The card core vendor API will not introduce further unannounced breaking changes during the migration window — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The 11 integrations listed are the complete set of active consumers, with no shadow integrations — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The existing consent store can answer per-data-type consent queries at the granularity CDR-equivalent rules require — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] "Demonstrated active migration progress" in the extension clause has a defined, contractually agreed meaning — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The pilot consumer (mobile app) can migrate without a coordinated change to the app release cycle — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Least-privilege note (for the design phase, not decided here)

The brief asks for least-privilege per API operation. This discovery does not define it. It flags the need: each operation (account summary read, transaction read, and later spend, control, and dispute writes) needs its own scoped identity and an audit trail. The MVP read-only scope limits the first decision to two operations.

## Attribution

**Contributors:** `[UNKNOWN — requires operator input]`. Non-interactive run; contributor names and roles were not provided.

**Reviewers:** `[UNKNOWN — requires operator input]`

**Approved By:** Pending

<!-- approved-by-required -->

Do not set Status to "Approved" until Contributors, Reviewers, and Approved By are populated. A non-engineering approver is expected for measurement purposes.

---

## Run notes (not part of the artefact)

- **Estimate (E1):** Skipped. The recommended option is to run `/estimate` before `/benefit-metric`. It cannot run in this single-turn session, so `estimate.e1` should be recorded as `null` until it is run.
- **Pipeline state:** Not written. This environment cannot write `.github/pipeline-state.json`. On save, set `stage: "discovery"`, `health: "green"`, and the compliance fields from `context.yml`. Set `regulated: true` and `complianceProfile: "regulated"` given PCI DSS scope, and seed `CF-PCI-DSS` in `guardrails[]`.
- **Deferred items:** The Out of Scope section has four items. Run `scripts/register-deferral.js --hook discovery-out-of-scope` after saving.
- **Timing record:** Not written for the same reason. Append it with `appendTimingRecord` on save.