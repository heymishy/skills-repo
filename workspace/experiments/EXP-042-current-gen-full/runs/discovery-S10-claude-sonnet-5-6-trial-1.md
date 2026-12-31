**Read this first: the timeline has no slack.** Six months of parallel running plus six months to decommission uses all 12 months. That works only if the new platform can originate loans and receive mirrored transactions today. If parallel running starts later than month 6, a full six-month run pushes cutover past the end of vendor support.

I took the recommended options where the skill asks for a choice: slug `2026-12-30-loan-ledger-migration`, run `/clarify` next, and leave approval pending.

---

# Discovery: Legacy Loan Ledger Migration and Decommissioning

**Status:** Draft, not approved
**Feature slug:** `2026-12-30-loan-ledger-migration`
**Date:** 2026-12-30

## Problem statement

The legacy loan ledger, in production for 18 years, manages about 280,000 active personal, home and commercial loan accounts. Its vendor is withdrawing the product, and support ends in 12 months with no extension available. After that it receives no patches, security updates or vendor support.

Unless the loan book moves first, the enterprise will be running credit contracts, arrears and regulatory reporting on an unsupported system. It also carries two cores, while the newer platform has run deposit accounts successfully for 14 months.

## Who it affects

Only the RBNZ relationship and legal teams are named in the input. The other personas are inferred and need confirmation.

| Persona | When they encounter the problem | Cost or impact if it goes wrong |
|---|---|---|
| Borrower (personal, home, commercial) | Repayments, statements, payoff requests, arrears | Wrong balances, schedules or arrears status; missed or duplicated payments |
| Lending operations officer (inferred) | Originating and servicing loans, especially across two systems | Manual workarounds, double handling, servicing errors |
| Collections and arrears officer (inferred) | Managing overdue accounts and arrangements | Wrong arrears ageing leads to wrong customer action |
| Regulatory reporting analyst (inferred) | Producing RBNZ reports, including while the book is split | Incorrect or late regulatory submissions |
| RBNZ relationship team | Confirming that new reports meet requirements | Regulatory exposure if reports are not accepted |
| Legal team | Meeting record retention obligations | Credit contract records lost or irretrievable |

## Why now

The vendor's support end date is fixed. It is taken here as about 30 December 2027, counting 12 months from today; the contractual date needs confirming. The new platform's 14 months of deposit operation provides a candidate destination, but does not by itself show that it can handle lending.

## MVP scope

The initiative cannot be partially delivered: every loan and obligation must leave the legacy system. The MVP is therefore the earliest proof that the plan is viable:

1. **Lending fit assessment.** Compare legacy products, calculations, fees, arrears rules, security records and reports with what the new platform supports.
2. **Rehearsal migration.** Move a representative sample from all three portfolios using the vendor toolset, including awkward cases (arrears, restructures, multiple drawdowns, multiple securities).
3. **Field-level reconciliation** of that sample, including forward calculation of interest and repayment schedules.
4. **One prescribed RBNZ report** reproduced from migrated data and compared with legacy output.

**Explicitly deferred from the MVP** (still in the initiative): bulk migration of the full book, the remaining RBNZ reports and legacy infrastructure retirement.

### Full initiative scope
- New loan originations on the new platform
- Migration of about 280,000 active loans with original terms, drawdowns, repayment schedules, arrears status and security registrations
- Preservation of records subject to the 7-year retention obligation, including closed loans
- Production of every RBNZ report the legacy system currently generates
- Parallel operation, reconciliation, staged cutover and decommissioning

### Challenges to the proposed migration plan

- **Reconcile continuously, not at month 6.** A first reconciliation at the end leaves no time to fix and re-run. Reconcile daily from the start of mirroring, with agreed tolerances and go/no-go criteria.
- **Clarify what moves when.** Mirroring transactions needs the accounts already loaded on the new platform, yet the plan also describes migrating the "remaining" accounts at cutover. Define which system is authoritative for each cohort at each stage.
- **Plan reporting for a split book.** From the first new origination, RBNZ reports must cover loans on both platforms without gaps or double counting.
- **Define rollback** for each cutover weekend, and the latest date it remains usable.
- **Check the calendar.** Month 12 falls in the year-end holiday period. Set the latest cutover date around change freezes and staff availability.

## Out of scope

The input states no exclusions. These are proposed and need confirmation.

- **New loan products or features:** they add change risk to a fixed-date migration.
- **Changes to credit policy, pricing or contract terms:** migrated loans should behave as they did before, so differences can be detected.
- **Rework of deposit accounts:** these are already on the new platform. Regression testing for effects on them stays in scope.
- **Redesign of lending processes beyond what the new platform requires:** defer optimisation until after decommissioning.

## Assumptions and risks

### Assumptions

[ASSUMPTION] The new platform supports all current personal, home and commercial lending behaviour without material custom build — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] The platform can accept loan originations and mirrored transactions early enough to allow six months of parallel running before support ends — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] The vendor toolset can migrate full history and security registrations from this legacy system — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] Legacy data quality and documentation are good enough to map and reconcile 18 years of records — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] Six engineers, one data architect and a project manager are enough, with lending, finance, testing and compliance support available — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] People who understand the legacy system's calculations and reports are available for the whole programme — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] All RBNZ reports and their data sources can be identified, including any manual adjustments or downstream processing — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] Closed loans, migrated or not, can be retained and retrieved for the required 7 years without the legacy system — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] The 7-year period's start point and the records it covers are defined — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] Integrations (payments, direct debits, general ledger, channels, collections and others) can be repointed within the window — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] The legacy system may keep running after support ends if decommissioning is not complete — unconfirmed, requires /clarify before scope is locked.

### Risks

| Risk | Consequence |
|---|---|
| Lending capability gaps found late | Build work consumes the parallel period |
| Lost or corrupted records, or calculation differences | Customer harm and regulatory exposure |
| Reconciliation fails at month 6 | Forced choice between unsupported operation and cutover with known defects |
| Small team runs build, migration and dual operation at once | Slippage with no spare capacity |
| Security registrations not correctly carried over or linked | Enforceability or discharge problems |

The migration is not optional, so the open question is whether this route can meet the date. A contingency for running unsupported, with a named risk owner, should be decided early.

## Directional success indicators

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Active loans on the new platform | 0 migrated of about 280,000 | 100% of loans active at cutover, before support ends | Account counts reconciled between systems |
| Migration integrity | [UNKNOWN BASELINE] for existing legacy data defects | No lost or corrupted records; every difference resolved or explained and signed off | Automated record and field-level reconciliation, plus financial control totals |
| RBNZ reporting | 0 reports confirmed from the new platform; total number [UNKNOWN BASELINE] | 100% confirmed before cutover | Side-by-side comparison and RBNZ relationship team sign-off |
| Record retention | [UNKNOWN BASELINE] for current retrieval success | 100% of sampled records retrievable without the legacy system | Retrieval tests before decommissioning |
| Legacy retirement | Legacy system in production | Retired within 6 months of cutover | Decommissioning sign-off and infrastructure inventory |

## Constraints

From the input:
- Vendor support ends in 12 months, with no extension. This is the hard cutover deadline.
- Credit contract records must be retained for 7 years (legal team; legislation not named).
- All RBNZ reports currently produced by the legacy system must be produced in their prescribed formats and field definitions.
- The RBNZ relationship team needs to be involved in confirming the reports.
- No loan record can be lost or corrupted.
- Delivery is in-house, using the new platform vendor's migration toolset.
- Anticipated team: six engineers, one data architect, one project manager.

Unconfirmed constraints are tagged under Assumptions.

## Attribution

**Contributors:**
- Hamish — role not stated — 2026-12-30

**Reviewers:**
- Pending

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains 11 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The new platform supports all current personal, home and commercial lending behaviour without material custom build — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The platform can accept loan originations and mirrored transactions early enough to allow six months of parallel running before support ends — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The vendor toolset can migrate full history and security registrations from this legacy system — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Legacy data quality and documentation are good enough to map and reconcile 18 years of records — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Six engineers, one data architect and a project manager are enough, with lending, finance, testing and compliance support available — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] People who understand the legacy system's calculations and reports are available for the whole programme — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] All RBNZ reports and their data sources can be identified, including any manual adjustments or downstream processing — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Closed loans, migrated or not, can be retained and retrieved for the required 7 years without the legacy system — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The 7-year period's start point and the records it covers are defined — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Integrations (payments, direct debits, general ledger, channels, collections and others) can be repointed within the window — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The legacy system may keep running after support ends if decommissioning is not complete — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Run notes (not part of the artefact)

**Pipeline state has not been updated, and nothing has been saved.** I have no file or command tools here. I also did not read product context, reference materials, `context.yml` or any reverse-engineering corpus.

To finish:
1. Save the artefact to `artefacts/2026-12-30-loan-ledger-migration/discovery.md`.
2. In `.github/pipeline-state.json`, add or update the feature with `stage: "discovery"`, `health: "green"` and `updatedAt`. Copy the compliance fields and governance gates from `.github/context.yml`, and seed any compliance framework guardrails. The content suggests this is regulated work, so check that `meta.regulated` says so.
3. Register the out-of-scope items:
   `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-30-loan-ledger-migration/discovery.md --feature 2026-12-30-loan-ledger-migration`
4. Append the timing record with `appendTimingRecord`. I did not capture a start time.
5. Record `"e1": null` under `estimate` in `workspace/state.json`. I skipped `/estimate`, which you can still run.

**Next step:** run `/clarify`, starting with lending capability and the earliest realistic date for parallel running. Before approval, add your role, reviewers and a named approver. An empty approver will block Definition of Ready.