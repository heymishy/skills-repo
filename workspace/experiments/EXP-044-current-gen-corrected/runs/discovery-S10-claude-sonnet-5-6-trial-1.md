# Discovery: Legacy Loan Ledger Decommission and Loan Migration to the Core Banking Platform

**Status:** Draft, not approved
**Feature slug:** `2026-12-31-legacy-loan-ledger-decommission` (recommended option taken)
**Save to:** `artefacts/2026-12-31-legacy-loan-ledger-decommission/discovery.md`
**Context used:** Your description only. Product context, `context.yml`, reference materials, EA registry and any legacy reference corpus were not read.

> ⚠️ **Resolve before planning: the schedule may not fit the 12-month window.**
> Six months of parallel operation plus six months to decommission uses all 12 months. That leaves no time to configure loan products, build migration and transaction mirroring, or test before parallel operation starts. Any build period, failed reconciliation or staged migration weekend pushes retirement past the end of vendor support.

## Problem statement

The 18-year-old legacy loan ledger manages about 280,000 active personal, home and commercial loan accounts. Its vendor is withdrawing the product, and support ends in 12 months with no extension available. After that the system receives no patches, security updates or vendor support, so any loans still dependent on it would be exposed to unfixable security and operational failures.

The enterprise also runs two cores: the legacy ledger for loans and a newer platform for deposit accounts. The goal is to operate a single core. The new platform has run deposits well for 14 months, but nothing provided shows it has run loans.

## Who it affects

These personas are inferred from your description and need confirmation.

| Persona | When they encounter the problem | Cost or impact |
|---|---|---|
| Borrower (personal, home, commercial) | Repayments, drawdowns, statements, payoff requests, arrears | Wrong balances, interest or arrears status; disrupted payments or drawdowns |
| Lending operations officer | Daily loan servicing, on two systems during transition | Duplicate work, errors, unclear system of record |
| Collections and arrears officer | Managing overdue accounts | Lost arrears history could lead to wrong or missed action |
| Regulatory reporting analyst and RBNZ relationship team | Producing and confirming prescribed reports | Incorrect or late submissions |
| Legal and compliance | Evidencing credit contracts and security | Missing records or security registrations; retention breach |
| Technology operations and security | Running the legacy system | Unsupported infrastructure after the deadline |

## Why now

The vendor's end of support sets a hard deadline, taken here as about 31 December 2027 (12 months from today).

## MVP scope

**Recommended:** an end-to-end proof on a representative sample, completed before parallel operation is committed to.

- A sample covering all three loan types, including arrears, multiple drawdowns, security registrations, restructured loans and closed loans
- Migration with the vendor toolset, with full history reconciled field by field
- Processing comparison over at least one month-end: interest, fees, repayment schedules and arrears ageing
- Trial production of the RBNZ reports, reviewed by the RBNZ relationship team

**Explicitly deferred from this proof:** bulk migration of all 280,000 accounts, and decommissioning the legacy infrastructure. Both remain in scope for the initiative.

**Full initiative:** migrate all loan accounts and required records, route new originations to the new platform, run parallel operation, reconcile, cut over in stages, reproduce the RBNZ reports and retire the legacy system.

## Out of scope

These are proposed, not stated by you.

1. **Deposit accounts:** already on the new platform. Regression impact on them from adding loans is still in scope.
2. **New loan products or changes to product terms:** adds risk against a fixed deadline and makes reconciliation harder.
3. **Redesign of lending processes or customer channels:** change only what migration requires.

## Assumptions and risks

### Assumptions

[ASSUMPTION] The new platform can support all personal, home and commercial loan features in use, including drawdowns, arrears and security registrations — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Configuration, migration and mirroring can be ready early enough to fit six months of parallel operation inside the window — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The legacy system is the system of record for existing loans during parallel operation, and those loans are loaded onto the new platform before mirroring starts — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] New loan originations can go onto the new platform from the first day of parallel operation — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] RBNZ reports can be consolidated correctly across both systems while loans are split between them — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The vendor toolset can migrate full history, not only current balances and terms — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Closed loans still within the retention period, including those outside the 280,000 active accounts, will be preserved in an accessible form — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The seven-year retention requirement's start date, and its application to commercial lending, are understood — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A team of six engineers, one data architect and a project manager, plus business support, is enough — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] All systems that depend on the legacy ledger (for example payments, general ledger, collections and channels) can be identified and repointed within the window — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Data loss or corruption:** the primary technical risk you identified.
- **Behavioural differences:** records can match while interest, fees or arrears are calculated differently afterwards.
- **No agreed fallback:** there is no stated rollback plan for a failed migration weekend, and any fallback to legacy becomes unsupported at month 12.
- **Missing roles:** the named team includes no lending, finance, reconciliation, testing, operations or compliance people.
- **Late RBNZ confirmation:** problems found near cutover would leave little time to fix them.
- **Archive gap:** decommissioning could destroy records that still have to be retained.

**What could change the approach:** the initiative is forced by the end of support, but a failed proof on loan capability would call the target platform or single-step migration into question. A contingency for running legacy unsupported, or for an interim archive or hosting arrangement, should be decided early.

## Directional success indicators

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Active loans migrated and reconciled | 0 of about 280,000 | 100%, with no lost or corrupted records | Automated field-level and history reconciliation, plus control totals |
| Financial parity during parallel operation | [UNKNOWN BASELINE] | No unexplained differences in balances, interest, fees or arrears status at cutover | Daily and month-end comparison reports |
| RBNZ reports from the new platform | 0 confirmed; total report count [UNKNOWN BASELINE] | 100% confirmed before cutover | Side-by-side comparison and sign-off by the RBNZ relationship team |
| Retained records retrievable | [UNKNOWN BASELINE] | 100% of sampled records retrievable after decommission | Retrieval testing against a pre-decommission inventory |
| Loans dependent on the legacy system | About 280,000 | Zero before vendor support ends | Account counts and integration traffic logs |
| Legacy infrastructure retired | In production | Retired by about 31 December 2027 (proposed) | Signed decommission record |

## Constraints

- Vendor support ends in 12 months and cannot be extended. You describe this as the hard cutover deadline.
- All 280,000 loan records must migrate with full history: original terms, drawdowns, repayment schedules, arrears status and security registrations.
- No loan record can be lost or corrupted.
- Credit contract records must be retained for seven years, including closed loans that were migrated (confirmed by your legal team).
- The new platform must produce all RBNZ reports the legacy system produces, in the prescribed formats and field definitions.
- The RBNZ relationship team needs to be involved in confirming those reports.
- The project is run in-house with the platform vendor's migration toolset. The anticipated team is eight people.

**Plan as proposed (not a fixed constraint):** six months of parallel operation, then reconciliation and staged weekend cutover, with six months from cutover to decommission.

## Attribution

**Contributors:**
- Hamish — role not provided — 2026-12-31

**Reviewers:**
- None yet

**Approved By:**
- Pending (required before the Definition of Ready gate; record name, role and date)

---

## /clarify recommendation

This discovery contains 10 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The new platform can support all personal, home and commercial loan features in use, including drawdowns, arrears and security registrations — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Configuration, migration and mirroring can be ready early enough to fit six months of parallel operation inside the window — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The legacy system is the system of record for existing loans during parallel operation, and those loans are loaded onto the new platform before mirroring starts — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] New loan originations can go onto the new platform from the first day of parallel operation — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] RBNZ reports can be consolidated correctly across both systems while loans are split between them — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The vendor toolset can migrate full history, not only current balances and terms — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Closed loans still within the retention period, including those outside the 280,000 active accounts, will be preserved in an accessible form — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The seven-year retention requirement's start date, and its application to commercial lending, are understood — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A team of six engineers, one data architect and a project manager, plus business support, is enough — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] All systems that depend on the legacy ledger (for example payments, general ledger, collections and channels) can be identified and repointed within the window — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Session notes (not part of the artefact)

**Next step:** I chose option 1, run `/clarify`. Start with these:
1. When does parallel operation start, and must the legacy system be fully retired by month 12 or only stop processing loans?
2. Has the new platform been shown to handle your loan products?

**Estimate:** `/estimate` was not run. I recommend running it once those two answers are known.

**Not done, because I can't write files or run commands here:**
- The artefact has not been saved.
- `.github/pipeline-state.json` has not been updated, including the compliance fields from `context.yml`.
- `workspace/state.json` has not been updated (`e1` should be `null` for now).
- No timing record was added to `.github/pipeline-timings.jsonl`.
- Deferred items are not registered. After saving the artefact, run:

```
node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-legacy-loan-ledger-decommission/discovery.md --feature 2026-12-31-legacy-loan-ledger-decommission
```