The discovery draft is below. **The timeline doesn't close as written, and that needs settling before scope is locked.** Six months of parallel running plus six months of decommissioning uses the whole 12-month support window, leaving no time for preparation or the staged cutover weekends.

I had no file access, so nothing has been saved and I couldn't check `product/`, reference folders, the EA registry or `context.yml`. I used the slug `2026-12-30-loan-ledger-migration`.

---

# Discovery: Loan ledger migration to the core banking platform

**Status:** Draft, awaiting /clarify and approval
**Date:** 2026-12-30
**Path:** `artefacts/2026-12-30-loan-ledger-migration/discovery.md`

## Problem statement

About 280,000 active personal, home and commercial loan accounts run on an 18-year-old ledger whose vendor is withdrawing it from the market. In 12 months it stops receiving patches, security updates and support, and the contract can't be extended.

From then on, any defect or vulnerability in the system holding these loans has no vendor fix. The enterprise also runs two cores, with deposits already on the newer platform.

## Who it affects

Roles are inferred from the brief and need confirming.

| Persona | When they encounter the problem | Cost or impact |
|---|---|---|
| **Borrower** (personal, home, commercial) | Repayments, balance queries, arrears or hardship arrangements | Wrong balance, interest, arrears status or security record |
| **Lending operations officer** | Servicing loans, especially while the book is split across two systems | Uncertainty over which system is right; duplicate handling |
| **Regulatory reporting analyst** | Producing prescribed RBNZ reports | Incomplete or misstated returns if data is missing or defined differently |
| **Legacy platform owner** | Now, and acutely once support ends | Accountable for an unpatched system holding live credit records |

## Why now

- Vendor support ends in 12 months, around the end of December 2027. The exact date is needed, as this may fall in a year-end change freeze.
- The new platform has run deposits successfully for 14 months. This is evidence for the platform, but not for its lending capability: interest accrual, amortisation, drawdowns, arrears and securities.

## Timeline conflict (decision required)

Let P be preparation before parallel running and C the staged cutover, both in months.

| Goal | Constraint | Consequence |
|---|---|---|
| Cut over before support ends | P + 6 + C ≤ 12 | Preparation and cutover share 6 months |
| Cut over **and** decommission before support ends | P + 6 + C + 6 ≤ 12 | P and C must both be zero |

Preparation is substantial. Before parallel running starts, the platform must support new lending, and existing loans must **already be loaded** for mirrored transactions to post against them. The main data migration therefore happens before the parallel period, not at the 6-month mark.

**Options for the sponsor:**
1. **Treat 12 months as the cutover deadline (recommended).** Accept decommissioning afterwards, with the legacy system isolated, read-only and formally risk-accepted. This best matches the brief's phrase "hard cutover deadline".
2. **Shorten parallel running or decommissioning.** This keeps everything within support but reduces assurance or retirement time.
3. **Vary parallel running by product.** This may recover time but adds coordination.

The plan also has no fallback if reconciliation is unsatisfactory at month 6.

## MVP scope

The smallest useful validation is **one bounded cohort of existing personal loans, taken end to end**:

- Migrated with original terms, drawdown history, repayment schedules, arrears status and any security registrations
- Run in parallel and reconciled against agreed tolerances
- Included correctly in the relevant RBNZ reports
- Cut over, with a rehearsed way back

Personal loans are proposed as probably the simplest product; the data architect should confirm.

**Deferred from the MVP:** home loans, commercial lending and legacy retirement. They remain in the initiative, and all active loans must be cut over by the deadline.

**Full initiative scope:** all 280,000 active loans, new loan originations, in-scope closed-loan records, RBNZ report equivalence, and legacy retirement.

**Challenge to the plan:** the brief puts all new originations on the new platform from day one. That exposes new customers to unproven lending capability, and those loans have no legacy copy to fall back to. Consider making originations conditional on the cohort result.

## Out of scope

Proposed boundaries, for sponsor confirmation:

- **Deposit account changes:** already live and stable, except for regression protection.
- **New loan products, pricing or policy changes:** these would make reconciliation differences harder to explain.
- **Redesign of RBNZ reports:** the goal is equivalence with prescribed formats.
- **Lending process or customer channel redesign:** only changes needed to keep existing services working are included.
- **Replacing the core platform or reopening vendor selection:** the platform decision is taken as made.

## Assumptions and risks

### Assumptions

1. [ASSUMPTION] The 12-month date governs cutover, and decommissioning may finish after support ends — unconfirmed, requires /clarify before scope is locked.
2. [ASSUMPTION] The new platform supports all three loan types, including existing non-standard terms — unconfirmed, requires /clarify before scope is locked.
3. [ASSUMPTION] The legacy system remains the system of record for existing loans until each cohort is cut over — unconfirmed, requires /clarify before scope is locked.
4. [ASSUMPTION] Full history for all loans exists in the legacy system in extractable, usable form — unconfirmed, requires /clarify before scope is locked.
5. [ASSUMPTION] Closed-loan records are additional to the 280,000 active accounts, and their volume and location can be established — unconfirmed, requires /clarify before scope is locked.
6. [ASSUMPTION] Legal can specify the event that starts the 7-year retention period and whether any records need longer retention — unconfirmed, requires /clarify before scope is locked.
7. [ASSUMPTION] RBNZ reports can be produced across both systems while the loan book is split — unconfirmed, requires /clarify before scope is locked.
8. [ASSUMPTION] Any RBNZ notification, engagement or outsourcing requirements arising from the platform change can be met within the timeline — unconfirmed, requires /clarify before scope is locked.
9. [ASSUMPTION] All systems that depend on the legacy ledger are known and can be moved before cutover — unconfirmed, requires /clarify before scope is locked.
10. [ASSUMPTION] The eight-person team will have committed support from testing, lending operations, finance, risk, legal and legacy experts — unconfirmed, requires /clarify before scope is locked.

### Risks

| Risk | Why it matters |
|---|---|
| **No fallback at the month-6 decision** | A failed reconciliation leaves little time to fix and repeat, with no contract extension |
| **Calculation differences** | Records can copy perfectly while interest, rounding, day-count or arrears logic differs, changing what borrowers owe |
| **Undefined "satisfactory"** | Without tolerances and a named decision-maker, deadline pressure may decide the cutover |
| **Dual-running errors** | Missed, duplicated or late mirrored transactions, including backdated corrections, can cause divergence |
| **Security registration errors** | Lost or wrong links between loans and registrations could affect the lender's security position |
| **Split-book reporting** | Returns may omit or double-count loans between the first new origination and final cutover |
| **Late report confirmation** | The RBNZ relationship team's internal confirmation may not amount to RBNZ acceptance |
| **Retirement destroys evidence** | Closed-loan records must remain retrievable and readable after the legacy system is gone |
| **Loss of legacy knowledge** | 18 years of undocumented rules may sit with a few people |

**What could change the approach:** the platform can't support a material part of the loan book, or there is no credible route to cutover before support ends. Doing nothing isn't viable, so either finding would require an alternative destination or interim risk treatment.

## Directional success indicators

Targets are proposed, for refinement in /benefit-metric.

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Active loans cut over | 0 of ~280,000 | 100% before support ends | Legacy-to-new account control totals |
| Record completeness | 0% verified | 100% of in-scope records accounted for; zero lost or corrupted | Record counts and field-level reconciliation, including history and securities |
| Financial accuracy | [UNKNOWN BASELINE] | Zero unexplained differences in balance, accrued interest or arrears | Daily parallel-run comparison and exception log |
| RBNZ report equivalence | 0 reports confirmed; total [UNKNOWN BASELINE] | 100% confirmed before the legacy system stops producing them | Report inventory, side-by-side comparison and recorded sign-off |
| Retained-record retrieval | [UNKNOWN BASELINE] | 100% of a risk-based sample retrieved, complete and readable, without the legacy system | Retrieval test before retirement |
| Cores in operation | 2 | 1 | Formal legacy retirement record |

## Constraints

**Stated in the brief**
- Vendor support ends in 12 months, with no extension.
- No loan record may be lost or corrupted, and full history must migrate.
- Credit contract records must be kept for 7 years under applicable consumer finance legislation, per Legal. This includes closed loans.
- RBNZ report formats and field definitions are prescribed, and the RBNZ relationship team must be involved.
- The plan includes 6 months of parallel running, a staged weekend cutover and 6 months to decommission.
- Delivery is in-house, using the platform vendor's migration toolset.
- The anticipated team is six engineers, one data architect and one project manager.

**Not stated**
- Budget, cutover blackout dates, and acceptable customer downtime.

## Architecture / technical context

The systems involved are the legacy loan ledger and the core banking platform. Dependencies have not been assessed. Likely areas to check include general ledger, payments, collections, credit reporting, provisioning, customer channels and security registers.

## Attribution

**Contributors:**
- Hamish — Role not provided — 2026-12-30

**Reviewers:**
- None recorded

**Approved By:**
- Pending

## /clarify recommendation

This discovery contains 10 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The 12-month date governs cutover, and decommissioning may finish after support ends — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The new platform supports all three loan types, including existing non-standard terms — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The legacy system remains the system of record for existing loans until each cohort is cut over — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Full history for all loans exists in the legacy system in extractable, usable form — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Closed-loan records are additional to the 280,000 active accounts, and their volume and location can be established — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Legal can specify the event that starts the 7-year retention period and whether any records need longer retention — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] RBNZ reports can be produced across both systems while the loan book is split — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Any RBNZ notification, engagement or outsourcing requirements arising from the platform change can be met within the timeline — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] All systems that depend on the legacy ledger are known and can be moved before cutover — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The eight-person team will have committed support from testing, lending operations, finance, risk, legal and legacy experts — unconfirmed, requires /clarify before scope is locked.

---

## Gate outcome and next steps

- **Approval:** I took option 1, **run /clarify now**. The artefact stays in Draft and shouldn't move to /benefit-metric yet. Start with assumptions 1 and 2, since either could change the whole plan.
- **Before approval:** add contributor roles, reviewers and a named approver. An empty Approved By field blocks Definition of Ready.
- **Estimate:** I chose `skip`, because there's no sound basis for a focus-time forecast until the timeline and platform fit are clarified.
- **Not done:** the artefact save, timing record, `"e1": null` entry and out-of-scope registration. **Pipeline state has not been updated**; that follows once the artefact is saved and approved, with compliance fields taken from `context.yml`.

After saving the artefact, register the out-of-scope items from the repository root:

```bash
node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-30-loan-ledger-migration/discovery.md --feature 2026-12-30-loan-ledger-migration
```