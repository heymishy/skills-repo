# Discovery Artefact: Card Experience API Layer

**Run mode:** Non-interactive, single pass. Where the skill asked for a choice, I took the recommended option and note it inline. I have no file-write tools in this session, so the artefact is below as text. Save it to `artefacts/2026-12-31-card-experience-api/discovery.md`, and the pipeline-state update and estimate prompt listed at the end still need to be run.

**Feature slug (recommended option):** `2026-12-31-card-experience-api`

---

## 1. Problem statement

Eleven active integrations read or write card data by connecting point-to-point to the card core system. Each has its own data model and authentication pattern, and all of them use a shared service account with admin-level access. The card core vendor will deprecate the legacy API it provides in 18 months, so every integration must be migrated. If each consumer team migrates independently, we get eleven divergent migrations, duplicated PCI DSS and consent controls, and an admin credential that remains a standing risk throughout.

The problem is the fragmentation and the admin-level shared credential, not the deprecation alone.

## 2. Personas

- **Mobile app engineering lead:** Owns the largest internal consumer. Needs a stable, versioned contract so the app does not change again when the vendor API changes. Cost today: migration work repeated for their integration alone.
- **Internet banking integration engineer:** Maintains a separate data model and auth pattern for the same card data. Cost today: duplicated mapping logic and a separate migration.
- **Contact centre tooling owner:** Reads account and transaction data for agents and performs card controls such as freeze and limit changes. Cost today: write access through the shared admin account, with no per-operation scope.
- **External fintech partner integration lead (two partners):** Accesses card data under open banking consent. Needs consent enforced per data type before any call returns data. Cost today: consent may not be enforced at the card core level per data type.
- **Card platform / integration owner (us):** Owns the abstraction, the vendor relationship, and the month-12 migration evidence required for the extension.
- **Cardholder:** The person whose consent governs partner access. Affected if data is over-shared or a control is exercised without authorisation.

## 3. Why now

- The vendor deprecates the legacy API in 18 months. Assuming the clock runs from today, deprecation falls around **2028-06-30**.
- The contractual extension of up to 6 months requires **demonstrated active migration progress by month 12**, which is around **2027-12-31**. This is the critical evidence date.
- Migrating eleven integrations one at a time, against a fixed date, leaves little room for rework.

## 4. MVP scope

A bounded first release that proves the layer works end to end:

- **Experience API v1, read-only:** card account summary and 90-day transaction history, returning truncated PAN only (last 4 digits).
- **Consent enforcement** at the API layer for partner calls, checked per data type before any data is returned.
- **Least-privilege service identity** for the MVP operations only, replacing the shared admin account for the consumers it serves.
- **One pilot consumer migrated:** the mobile app, chosen because it is the largest internal consumer and gives the strongest migration evidence for month 12.
- **Caching:** only if required for performance, and only with truncated PAN and within PCI DSS retention limits (see assumptions).

**Explicitly deferred from MVP:** spend categories, card controls (freeze/unfreeze, limit changes), and dispute initiation. These are write operations or new capabilities, so they come after the read path and its controls are proven.

## 5. Out of scope (mandatory)

- **Caching or storing raw PAN in any form.** Prohibited under PCI DSS data retention limits and not an option at any phase.
- **Replacing or upgrading the card core system itself.** The vendor migration is a dependency, not part of this initiative.
- **Migrating all eleven integrations within this initiative.** Migration is phased after the pilot, and each consumer's cutover is a separate piece of work.
- **Building a consent capture or management UI.** This assumes consent is already captured elsewhere and only needs to be checked here.
- **Data types beyond the five named** (account summary, 90-day transactions, spend categories, card controls, dispute initiation).

## 6. Assumptions and risks

- [ASSUMPTION] The external partners' access falls under a CDR-equivalent consent regime that requires per-data-type consent — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The 18-month deprecation clock started on the date of vendor notice and ends around 2028-06-30 — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The card core vendor's replacement API covers all five data types in scope — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Caching 90 days of truncated transaction data is compliant under our PCI DSS scope and retention policy — unconfirmed, requires /clarify before scope is locked. This needs QSA confirmation, not just internal interpretation.
- [ASSUMPTION] The card core supports per-operation scoped credentials, which the least-privilege model depends on — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The data models of the eleven integrations can be mapped to one canonical model without losing consumer-required fields — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Caching is needed for performance at all — unconfirmed, requires /clarify before scope is locked. If it is not needed, the PCI retention risk goes away.

**Risks:**
- The least-privilege definition per operation does not yet exist. Until it does, the shared admin account stays in use.
- Consent enforcement that is wrong at the partner boundary is a regulatory exposure.
- If the month-12 evidence is weak, the 6-month extension is lost.

## 7. Directional success indicators

- **Integrations migrated to the Experience API:** Baseline: 0 of 11. Target at month 12 checkpoint: [PROPOSED — operator to set, suggested ≥ 4 of 11 live, including pilot]. Target by deprecation: 11 of 11. Measured via: integration register and cutover log.
- **Shared admin service account in use:** Baseline: 1 credential used by all 11 integrations. Target: 0 for consumers migrated to the Experience API. Measured via: IAM / credential audit.
- **Raw PAN exposure in cache or logs:** Baseline: [UNKNOWN BASELINE — requires audit of current consumers]. Target: 0. Measured via: PCI scope scan and log review.
- **Partner calls checked against consent per data type:** Baseline: [UNKNOWN BASELINE — current enforcement point not confirmed]. Target: 100% of partner calls. Measured via: gateway logs compared against consent records.
- **Extension evidence at month 12:** Baseline: no evidence. Target: documented migration progress accepted for the extension. Measured via: vendor correspondence and migration status report.

## 8. Constraints

- **PCI DSS:** Transaction data is in scope. Raw PAN cannot be cached. Truncated PAN (last 4 digits) is acceptable. Source: operator input.
- **Open banking consent:** Partner access requires customer consent for each data type. Source: operator input.
- **Vendor deprecation:** Legacy API retired in 18 months, fixed by the vendor. Extension of up to 6 months requires active migration progress by month 12. Source: operator input.
- **Access control:** The shared service account with admin-level access must be replaced with least privilege. Source: operator input.

---

## Attribution

**Contributors:**
- [Contributor name — Role — Date to be provided by operator]

**Reviewers:**
- [Pending]

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains 7 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- The external partners' access falls under a CDR-equivalent consent regime that requires per-data-type consent.
- The 18-month deprecation clock started on the date of vendor notice and ends around 2028-06-30.
- The card core vendor's replacement API covers all five data types in scope.
- Caching 90 days of truncated transaction data is compliant under our PCI DSS scope and retention policy.
- The card core supports per-operation scoped credentials, which the least-privilege model depends on.
- The data models of the eleven integrations can be mapped to one canonical model without losing consumer-required fields.
- Caching is needed for performance at all.

These assumptions must be confirmed or refuted before scope can be locked.

---

## Approval gate status

- **Recommended option (1):** Run `/clarify` before approval. I could not run it in this session, so it is still outstanding.
- **Status:** Draft. Not approved. Do not set to Approved until the attribution fields are filled in and `/clarify` has run.

## Pipeline state and estimate (not completed in this session)

- **Pipeline state:** Not written. Set `stage: "discovery"`, `health: "green"` for `2026-12-31-card-experience-api` in `.github/pipeline-state.json`, and copy the compliance fields from `.github/context.yml`. The compliance frameworks should include PCI DSS, and the sensitive data categories should include card transaction data and PAN.
- **Compliance guardrails:** Seed `CF-PCI-DSS` as `not-assessed` if PCI DSS is listed in `context.yml`.
- **Deferred items:** Run `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-card-experience-api/discovery.md --feature 2026-12-31-card-experience-api` to register the out-of-scope items.
- **Estimate (E1):** Skipped. Set `estimate.e1: null` in `workspace/state.json`, or run `/estimate` interactively.