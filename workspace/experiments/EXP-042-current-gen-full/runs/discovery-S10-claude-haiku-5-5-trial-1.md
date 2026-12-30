# Discovery: Legacy Loan Ledger Migration

**Feature slug:** `2026-12-30-legacy-loan-ledger-migration`
**Status:** Draft, pending approval
**Source:** Operator brief, single-turn run. No reference folder or product context files were available, so all constraints below come from the brief or are marked `[ASSUMPTION]`.

---

## Problem

The enterprise runs about 280,000 active loan accounts (personal, home, and commercial lending) on a legacy loan ledger system that has been in production for 18 years. The vendor is withdrawing the product from the market and ends support in 12 months. After that date the system gets no patches, no security updates, and no vendor support. Deposit accounts already run on a new core banking platform, which has operated well for 14 months. Keeping two cores means two operational stacks, two sets of regulatory reporting, and an unsupported system holding live credit contracts.

The problem to solve is moving every loan account, with full history, onto the existing core without losing or corrupting any record, and producing the prescribed RBNZ reports from the new platform before the legacy system is retired.

## Why now

- **Hard external deadline:** the vendor support contract ends in 12 months and cannot be extended.
- **Market withdrawal:** the product is leaving the market, so no replacement or extension is available.
- **Cost of delay:** every month on an unsupported system raises security and operational risk on live credit contracts.

## Personas

- **Loan operations team:** runs day-to-day servicing (drawdowns, repayments, arrears handling). They encounter the migration as changed workflows and as reconciliation exceptions during parallel running. Their cost is double-keying or investigating mismatches between the two systems.
- **Borrowers (personal, home, commercial):** hold live loans. They encounter the migration as a weekend cutover, possible changes to statements or payment references, and any errors that reach their accounts. Their cost is incorrect balances, missed or duplicated payments, or wrong arrears status.
- **Collections and arrears team:** manages accounts in arrears. They need accurate arrears status and schedules at cutover. Their cost is incorrect action on a delinquent account.
- **Finance and regulatory reporting team:** produces the RBNZ reports. They encounter the new platform's reporting output. Their cost is a failed or non-compliant regulatory submission.
- **RBNZ relationship team:** confirms that reports produced by the new platform meet prescribed format and field definitions. Their cost is regulatory exposure if reports do not match.
- **Legal and records owner:** owns the 7-year retention obligation for credit contract records, including closed loans migrated from the legacy system.

## MVP scope

The MVP is a **validated migration rehearsal**, not the full cutover. It is the smallest slice that proves the migration method is lossless before committing the remaining 280,000 accounts.

- A stratified sample of legacy loan accounts covering all three product types, active and closed loans, and a range of arrears states, including full transaction history and associated security registrations.
- Parallel-run shadow mirroring of that sample for a defined period, with reconciliation to zero unexplained variance on principal, balance, arrears status, repayment schedules, and drawdown history.
- Reproduction of the prescribed RBNZ reports from the new platform for the sample, with field-level parity checked against legacy output and confirmed by the RBNZ relationship team.

**Deferred from MVP (explicitly):** full-population migration, the staged weekend cutover, and legacy decommissioning. These come after the MVP proves the method.

*Note: the sample size and the number of prescribed reports are not in the brief. The sample size is `[UNKNOWN]` and must be set by the data architect.*

## Out of scope

1. **Decommissioning and retiring the legacy infrastructure.** This follows cutover and is a separate initiative with its own discovery. The brief's six-month post-cutover window is noted as a timeline risk below, not as scope here.
2. **Deposit account migration.** Already completed on the new platform 14 months ago. Changes to it are not part of this work.
3. **Changes to loan product terms, pricing, or eligibility.** The migration preserves existing terms. Product redesign is a separate decision.
4. **Redesign of RBNZ report formats or fields.** Formats are prescribed. The work is to reproduce them, not to change them.
5. **Design of the 7-year records retention store and its retrieval interface.** The retention obligation is in scope as a requirement the migration must satisfy. How archived records are stored and retrieved is a separate design decision.
6. **Vendor contract negotiation.** The contract cannot be extended, so no negotiation is in scope.

## Assumptions and risks

The following are unconfirmed and must be resolved before scope is locked:

- [ASSUMPTION] The migration toolset can map 18 years of legacy schema to the new platform without loss of history — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The current integration architecture supports transaction-level mirroring from the legacy system to the new platform during parallel running — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Security registrations associated with home and commercial loans can be migrated or linked on the new platform — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The 7-year retention obligation applies to migrated closed loan records and is governed by consumer finance legislation that the legal team has identified — unconfirmed in statute reference, requires /clarify before scope is locked.
- [ASSUMPTION] RBNZ requires engagement or notification before regulatory reporting moves to a new platform — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Commercial lending carries regulatory reporting requirements the new platform must replicate, distinct from personal and home lending — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A six-engineer team, one data architect, and one project manager are sufficient for a 280,000-record migration across three product types within 12 months — unconfirmed, requires /clarify before scope is locked.

**Timeline risk (critical, confirmed from the brief's own arithmetic):** the plan runs six months of parallel operation, then cutover at month 6, then six months to decommission. That places decommissioning at month 12, the same month vendor support ends. There is no slack for a failed reconciliation, a rollback, or a delayed weekend cutover. The brief also does not state how long the staged weekend cutover takes. This must be resolved before the plan is approved.

**Dual-truth risk:** during parallel running, new originations live on the new platform while existing accounts run on legacy in shadow mode. Two systems hold loan truth at once, which increases reconciliation complexity and the chance of divergence.

**Data integrity risk:** no loan record can be lost or corrupted. A single unexplained variance at reconciliation is a stop condition, not a tolerance to accept.

**Regulatory risk:** reports must match prescribed formats. A reporting gap discovered after cutover is a compliance failure, not just a defect.

## Success indicators

1. **Record migration fidelity.** Baseline: not applicable until the first migration run. Target: 100% of migrated records reconcile with zero unexplained variance on principal, balance, arrears status, and repayment schedules. Measured by: reconciliation pass in the MVP rehearsal and at each cutover stage.

2. **Full history preservation.** Baseline: 18 years of legacy transaction history on the legacy system. Target: 100% of drawdown and repayment transactions present on the new platform, with matching counts and checksums. Measured by: transaction count and checksum comparison per account.

3. **Parallel-run mirror fidelity.** Baseline: `[UNKNOWN BASELINE]`. Target: zero mismatches between legacy and new platform sustained for a defined consecutive period before cutover approval. The period length is `[UNKNOWN]` and must be set with the data architect. Measured by: daily mirror reconciliation report.

4. **RBNZ report parity.** Baseline: current legacy report set. The number of prescribed reports is `[UNKNOWN BASELINE]`. Target: 100% of prescribed reports produced by the new platform with field-level parity to legacy output, confirmed in writing by the RBNZ relationship team. Measured by: field-by-field comparison and RBNZ relationship team sign-off.

5. **Cutover timeline.** Baseline: 12 months to vendor support end, with no extension. Target: cutover completed with at least `[UNKNOWN]` weeks of contingency before support ends. Measured by: project plan milestone tracking against the vendor support end date.

6. **Borrower-impacting incidents during cutover.** Baseline: `[UNKNOWN BASELINE]` for legacy operations. Target: zero incidents that cause incorrect balances, missed or duplicated payments, or incorrect arrears action. Measured by: incident log during and after each cutover stage.

## Constraints

**Confirmed (from the brief):**
- The vendor support contract ends in 12 months and cannot be extended. The product is withdrawn from the market.
- After support ends, there are no patches, security updates, or vendor support.
- All 280,000 loan records must migrate with full history: original terms, drawdown history, repayment schedules, arrears status, and security registrations.
- No loan record may be lost or corrupted in migration.
- Credit contract records must be retained for 7 years under applicable consumer finance legislation, including closed loans migrated from the legacy system.
- RBNZ report formats and field definitions are prescribed.
- The RBNZ relationship team must be involved in confirming report compliance.
- The project is in-house, with the new platform vendor providing a migration toolset.
- Team: six engineers, one data architect, one project manager.

**Unconfirmed (see Assumptions and Risks):** all `[ASSUMPTION]` items above.

---

## Attribution

**Contributors:**
- Pending. The operator did not provide contributor names and roles. These must be supplied before approval.

**Reviewers:**
- Pending

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains **7** unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The migration toolset can map 18 years of legacy schema to the new platform without loss of history.
- [ASSUMPTION] The current integration architecture supports transaction-level mirroring during parallel running.
- [ASSUMPTION] Security registrations for home and commercial loans can be migrated or linked on the new platform.
- [ASSUMPTION] The 7-year retention obligation applies to migrated closed loan records, as identified by legal.
- [ASSUMPTION] RBNZ requires engagement or notification before regulatory reporting moves to a new platform.
- [ASSUMPTION] Commercial lending carries reporting requirements the new platform must replicate separately.
- [ASSUMPTION] Six engineers, one data architect, and one project manager are sufficient within 12 months.

These assumptions must be confirmed or refuted before scope can be locked. In addition, the timeline arithmetic (cutover at month 6, decommission at month 12, support ends at month 12) must be resolved before the plan is approved, regardless of /clarify.

---

## Run notes

- **Decisions taken without operator input:** I used the MVP-as-rehearsal framing and the seven-item /clarify block. I set the feature slug from today's date. I left attribution and approval as Pending, since I cannot name contributors.
- **Estimate prompt (E1):** skipped, since no reply was possible. `estimate.e1` should be recorded as `null` until an estimate is run.
- **State and deferral writes not performed:** this environment has no tools to run `scripts/register-deferral.js`, `appendTimingRecord`, or update `.github/pipeline-state.json`. These writes must be run from the project repository. The deferred items to register are the six Out of Scope entries above, under feature `2026-12-30-legacy-loan-ledger-migration`.