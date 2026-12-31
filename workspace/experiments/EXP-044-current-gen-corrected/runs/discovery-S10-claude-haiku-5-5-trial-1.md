**Non-interactive run:** I'm taking the recommended option at each decision point, and the artefact is complete in this reply.

- **Feature slug:** `2026-12-31-legacy-loan-ledger-migration`
- **Clarification gate:** Not triggered. The input names the system, the affected population, the deadline, and the regulatory context, so I've produced the full artefact.
- **Product context and reference materials:** No `product/` files or `artefacts/[slug]/reference/` folder were provided, so the Constraints section relies on operator input only.
- **Estimate (E1):** Skipped, because `/estimate` needs an operator. `"e1": null`.
- **Approval:** Left as Draft/Pending. Recommended path is `/clarify` before approval.

---

# Discovery: Legacy Loan Ledger Decommission and Loan Account Migration

**Status:** Draft — Pending approval
**Slug:** `2026-12-31-legacy-loan-ledger-migration`
**Date:** 2026-12-31

---

## Problem

The enterprise runs an 18-year-old legacy loan ledger that manages about 280,000 active loan accounts across personal, home, and commercial lending. The vendor is withdrawing the product from the market and ends support in 12 months. After that date there are no patches, security updates, or vendor support, and contract extension is not available.

The enterprise has run a new core banking platform for deposit accounts for 14 months, and it is stable. Loan accounts are the last major workload on the legacy system. Without migration, the enterprise will run an unsupported, security-exposed system holding regulated credit contract data.

**The problem to solve:** move all loan accounts, with full history, onto the core platform without loss or corruption, while continuing to produce prescribed RBNZ regulatory reports, and retire the legacy system before vendor support ends.

*Operator note: this is a migration and decommission problem, not a feature build. Scope is bounded by the data and reporting obligations, not by product functionality.*

---

## Personas

Personas are named by role. Individual names are needed for the Attribution section.

1. **Loan operations team:** Manages day-to-day loan servicing, drawdowns, and repayments. Encounters the problem when records or transactions differ between systems during parallel running. Impact: operational errors, manual reconciliation effort, and potential customer harm from incorrect balances.
2. **Arrears and collections team:** Works accounts in arrears and relies on accurate arrears status and repayment history. Encounters the problem if arrears status or repayment schedules migrate incorrectly. Impact: wrongful collections action or missed collections action.
3. **Regulatory reporting and finance team:** Produces RBNZ returns in the prescribed format. Encounters the problem if the new platform's reports differ in format or field definitions. Impact: non-compliant or late regulatory submissions.
4. **RBNZ relationship team:** Confirms that reports from the new platform meet RBNZ requirements. Encounters the problem at report validation. Impact: regulatory relationship risk and delayed sign-off.
5. **Borrowers (personal, home, commercial):** Hold the 280,000 accounts. Encounter the problem only if the migration produces incorrect balances, schedules, or security registrations. Impact: financial harm and complaints.
6. **Legal and compliance team:** Owns the 7-year retention obligation. Encounters the problem at closed-loan records and at legacy decommission. Impact: retention breach if records are unavailable.

---

## Why now

- **Hard vendor deadline:** Support ends in 12 months, and the vendor is withdrawing the product. Extension is not available.
- **Security exposure:** After support ends, the system receives no security patches.
- **Platform readiness:** The new core has been stable for 14 months and is ready to take the loan workload.
- **Single-core operating model:** Retiring the legacy system is the enabling step for one core.

---

## MVP scope

The first deliverable is a validated migration path, not a full cutover. The MVP is complete when all of the following are true:

1. **Migration toolset validated on a representative sample:** The vendor toolset migrates a representative subset covering all three loan types, including accounts with drawdown history, repayment schedules, arrears status, and security registrations. Migrated records reconcile field-by-field against the source.
2. **New originations live on the new platform:** New loan originations go onto the new platform from day one of parallel operation, as stated in the operator's plan.
3. **Shadow-mode mirroring of existing accounts:** All transactions on legacy accounts are mirrored to the new platform, and divergence is measured daily.
4. **RBNZ report parity established for at least one reporting cycle:** The new platform's reports are compared field-by-field with legacy output, and the RBNZ relationship team has reviewed the comparison.
5. **Month-6 go/no-go decision:** Data integrity validation and a full reconciliation pass are complete, with a documented decision on whether to cut over.

**Deferred from MVP (in scope for the full programme, not for this discovery's MVP):**
- The staged weekend cutover of the remaining legacy accounts
- Legacy infrastructure decommission and the 7-year retention archive
- Full RBNZ report suite sign-off

---

## Out of scope

1. **Changes to the deposit accounts already on the new core.** Reason: they are stable and not part of the loan migration. Any change would widen risk to a working system.
2. **Product or pricing changes to loan products.** Reason: the migration must preserve existing loan terms. Product redesign during migration multiplies reconciliation complexity.
3. **Replacement of the legacy system's functionality beyond what is needed for loan accounts and RBNZ reporting.** Reason: the legacy estate may contain features no longer used. Migrating them would expand scope without benefit.
4. **Decisions about the long-term 7-year retention archive technology.** Reason: this discovery identifies the retention requirement. The archive design belongs to a later, separate initiative with legal and architecture input.
5. **Migration of non-loan legacy data outside the loan ledger.** Reason: not identified in the operator input. Confirm during /clarify whether any adjacent data is in scope.

---

## Assumptions and risks

**Assumptions requiring validation:**

- [ASSUMPTION] Vendor support ends exactly 12 months from the discovery date, and the hard cutover deadline is the same date — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The 6-month decommission window after cutover fits inside the 12-month vendor support period. The stated plan is 6 months of parallel running, then cutover, then up to 6 months to decommission. If cutover happens at month 6, decommission lands at month 12 with zero float. If cutover slips, the decommission window runs past vendor support end — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The vendor migration toolset supports all three loan types, including security registrations and full drawdown and repayment history, without custom development — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The 7-year retention requirement can be met by a read-only archive of the legacy system or a migrated archive, and that the legacy system can be decommissioned while its records remain accessible — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The RBNZ prescribed report formats are documented and stable, and the RBNZ relationship team can review in time for the parallel-run window — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The team of six engineers, one data architect, and one project manager (eight people) has the capacity and loan-domain expertise to run a 12-month migration of this scale — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Closed loan records number is known and included in the 280,000 figure or additional. The record count drives migration volume and retention scope — unconfirmed, requires /clarify before scope is locked.

**Risks:**

- **Zero schedule float:** The plan allows no slack between month-6 cutover and month-12 decommission. Any slippage in parallel-run validation pushes legacy operation past vendor support. Likelihood: high. Impact: critical (unsupported regulated system).
- **Data integrity during migration:** A single lost or corrupted record across 280,000 accounts is a material failure. Likelihood: medium. Impact: critical.
- **Single weekend cutover for the bulk of accounts:** Staging the cutover into one weekend concentrates risk. A failed cutover needs a tested rollback path. Likelihood: medium. Impact: high.
- **Dual-running divergence:** Shadow mirroring can drift if transactions are missed or posted differently on each system. Likelihood: medium. Impact: high (incorrect balances, arrears errors).
- **RBNZ report parity:** Differences in format or field definitions cause non-compliant submissions. Likelihood: medium. Impact: high (regulatory).
- **Retention after decommission:** If records are not retrievable for 7 years after the legacy system is retired, the enterprise breaches consumer finance legislation. Likelihood: medium if not designed early. Impact: high.
- **Team capacity and key-person dependency:** Eight people carrying a loan-domain migration across parallel running and cutover. Likelihood: medium. Impact: high.

---

## Success indicators

1. **Migrated record integrity**
   - Baseline: 280,000 active loan accounts on the legacy system; closed-loan count [UNKNOWN BASELINE].
   - Target: 100% of records reconciled field-by-field with zero unexplained variances.
   - Measured via: reconciliation pass at the month-6 gate and at each cutover wave.

2. **Parallel-run divergence**
   - Baseline: [UNKNOWN BASELINE].
   - Target: zero unexplained transaction divergence between legacy and new platform at the month-6 gate.
   - Measured via: daily divergence report from the shadow-mirroring process.

3. **RBNZ report parity**
   - Baseline: number of prescribed reports produced by the legacy system [UNKNOWN BASELINE].
   - Target: 100% of prescribed reports produced by the new platform, with field-level parity confirmed and accepted by the RBNZ relationship team.
   - Measured via: side-by-side comparison across at least one full reporting cycle during parallel running.

4. **Legacy decommission before vendor support end**
   - Baseline: vendor support ends in 12 months.
   - Target: legacy system formally retired on or before the vendor support end date, with zero days operated unsupported.
   - Measured via: formal decommission sign-off against the vendor contract end date.

5. **Retention compliance**
   - Baseline: [UNKNOWN BASELINE] — current retention arrangements for closed loans are not described.
   - Target: 100% of migrated and closed-loan records retrievable for 7 years from closure.
   - Measured via: retention audit and a retrieval test sample at decommission.

---

## Constraints

*Source: operator input (this session).*

- **Hard deadline:** Vendor support ends in 12 months. Extension is not available because the vendor is withdrawing the product.
- **Data integrity:** No loan record may be lost or corrupted. Full history must be migrated: original terms, drawdown history, repayment schedules, arrears status, and security registrations.
- **Retention:** Credit contract records must be retained for 7 years under applicable consumer finance legislation. This applies to closed loans that were migrated.
- **Regulatory reporting:** All RBNZ reports currently generated by the legacy system must be produced by the new platform in the prescribed format and field definitions.
- **Delivery model:** In-house delivery with the new platform vendor providing a migration toolset.
- **Team:** Six engineers, one data architect, and one project manager.
- **Cutover model:** Six-month parallel operation, with new originations on the new platform from day one and existing accounts shadow-mirrored. Remaining accounts cut over in a staged weekend migration.

---

## Attribution

**Contributors:**
- [UNKNOWN — requires operator input: names and roles]

**Reviewers (optional):**
- [UNKNOWN — requires operator input]

**Approved By:**
- Pending

*A non-engineering approver is expected (see the approval note below).*

---

## /clarify recommendation

This discovery contains 7 unconfirmed assumptions that affect scope, schedule, and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- Vendor support end date and hard cutover deadline alignment (assumption 1)
- Decommission window fitting inside the vendor support period, which has zero float on the stated plan (assumption 2)
- Vendor toolset coverage for all loan types, security registrations, and history without custom development (assumption 3)
- Retention strategy for 7 years after legacy decommission (assumption 4)
- RBNZ report format documentation and review timing (assumption 5)
- Team capacity and loan-domain expertise (assumption 6)
- Closed-loan record count and whether it is in the 280,000 figure (assumption 7)

Running `/benefit-metric` with these unresolved will produce metrics that need revision. The schedule question (assumption 2) is the most urgent: as currently planned, the decommission window has no float against the vendor end date.

---

## Approval gate

**Recommended option: run `/clarify` before approval.** Approval is held until the assumptions above are resolved.

Before marking this artefact Approved, populate:
- **Contributors:** everyone who shaped the problem, scope, or success criteria
- **Reviewers:** everyone who reviewed before approval
- **Approved By:** the named individual approving, with role and date. A non-engineering approver is expected. Leaving this empty will block the Definition of Ready gate.

---

## State update (not written)

This environment has no file tools, so I cannot write `.github/pipeline-state.json`, `workspace/incidents.json`, or `.github/pipeline-timings.jsonl`. These are the required writes:

- **pipeline-state.json:** `stage: "discovery"`, `health: "green"`, `regulated: true` (confirm `meta.regulated` in `context.yml`), `complianceProfile: "regulated"`, `complianceFrameworks` and `sensitiveDataCategories` copied from `context.yml`.
- **Deferred items:** run `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-legacy-loan-ledger-migration/discovery.md --feature 2026-12-31-legacy-loan-ledger-migration` for the 5 Out of Scope items.
- **Timing record:** `appendTimingRecord({skill: "discovery", featureSlug: "2026-12-31-legacy-loan-ledger-migration", storySlug: null, stage: "discovery", startedAt})`.
- **Estimate:** `"e1": null`.