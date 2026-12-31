# Discovery: Legacy Loan Ledger Migration and Retirement

**The plan as described does not fit in 12 months.** Six months of parallel running plus six months of decommissioning uses the whole window. That leaves no time to configure loan products, map 18 years of data, load accounts or prove regulatory reports before parallel running starts. Resolve this before scope is locked (see Risk 1).

**Status:** Draft, not approved
**Slug:** `2026-12-31-loan-ledger-migration` (my choice, using the skill's convention)
**Date:** 2026-12-31

I can't read or write files in this run, so I haven't checked product context, reference materials, the EA registry or `context.yml`. Everything below comes from your brief unless marked as inferred or assumed.

---

## Problem Statement

About 280,000 active personal, home and commercial loan accounts run on an 18-year-old ledger that loses all vendor support in 12 months. The vendor is withdrawing the product, so the contract cannot be extended. After that date, any security flaw or defect in the system of record for the loan book has no vendor fix.

The enterprise also runs two cores: deposits on the new platform and loans on the legacy one. This is a secondary problem. The support deadline drives the timing.

## Who It Affects

Only the RBNZ relationship team, legal and the project team are named in the brief. The other roles are inferred and need confirming.

| Persona | When they encounter the problem | Cost or impact |
|---|---|---|
| **Borrower** (personal, home, commercial) | Repayments, balance queries, settlement or hardship during migration | Wrong balance, interest, arrears status or repayment date |
| **Lending operations and collections officer** (inferred) | Servicing loans while the book is split across two systems | Two places to look, and possible action on incorrect arrears data |
| **RBNZ relationship team** | Confirming reports from the new platform | Accountable for prescribed returns whose source system is changing |
| **Finance / financial control** (inferred) | Reconciling loan balances to the general ledger | Unexplained differences across two ledgers |
| **Legal and compliance** | Retrieving credit contract records after retirement | Retention breach if records are lost or unreadable |
| **Technology risk owner** (inferred) | From the support end date | Carries the risk of an unpatched core system |

## Why Now

- Vendor support ends in 12 months, with no extension available.
- The new platform has run deposits successfully for 14 months. This is evidence of platform stability, **not of lending capability**. Deposits do not exercise amortisation, arrears, drawdowns, security or commercial loan structures.

## MVP Scope

The smallest useful validation is **one loan product, proven end to end before the rest of the book is committed**. I recommend personal loans, on the assumption that they are the simplest product.

**In the MVP:**
- Migrate a representative set of personal loans with full history, including accounts in arrears and with irregular histories.
- Reconcile balances, accrued interest, schedules and arrears status against legacy.
- Produce the RBNZ report content relevant to those loans and have the RBNZ relationship team review it.
- Retrieve a closed-loan record without using the legacy system.
- Rehearse cutover and rollback.

**Deferred until the MVP passes:** home loans, commercial lending and legacy retirement. These remain within the initiative, because the legacy system cannot retire until every product has moved.

## Out of Scope

These are proposed boundaries, to be confirmed.

- **Changes to deposit accounts on the new platform:** already live and stable, though regression protection is still needed.
- **Loan product redesign, repricing or changes to customer terms:** would make like-for-like reconciliation unreliable.
- **Replacing origination, collections or customer channel systems:** only the changes needed to connect them to the new platform are included.
- **New analytics or management reporting:** deferred until the prescribed RBNZ reports are proven.

## Assumptions and Risks

### Assumptions

[ASSUMPTION] The 12-month deadline applies to final cutover, and decommissioning may finish after support ends — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The new platform supports all personal, home and commercial loan features in use today — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] New loan originations can start on the new platform on the first day of parallel running — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Legacy remains the system of record for existing accounts until each account is cut over — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The 7-year retention duty covers closed loans held only in legacy, and its start date is defined — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Legacy data is complete and consistent enough to migrate full history without major remediation — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Security registrations remain valid and correctly linked to loans after migration — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] RBNZ needs no notification, approval or non-objection beyond report confirmation — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The eight-person team is supported by testing, lending operations, finance, risk and compliance staff outside the core team — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The platform vendor's migration toolset handles loan history, not just balances — unconfirmed, requires /clarify before scope is locked.

### Risks

**1. The timeline has no preparation time (critical).** The brief calls month 12 the "hard cutover deadline", but its plan puts cutover at month 6 and retirement at month 12.

| Reading | Preparation time available | Consequence |
|---|---|---|
| Legacy retired by month 12 | None | Parallel running must start immediately |
| Cutover complete by month 12, retirement by month 18 | Less than 6 months, because reconciliation and staged weekends must also fit | Legacy infrastructure exists unsupported for up to 6 months and needs isolation or read-only controls |

I recommend planning on the second reading, subject to risk owner acceptance. If preparation cannot fit, the remaining choices are shorter parallel running, product-by-product cutover, or formally accepted unsupported operation.

**2. Most of the migration happens before month 6.** Transactions can only be mirrored to accounts that already exist on the new platform. All 280,000 accounts, with opening positions, must therefore be loaded and reconciled **before** their parallel running begins. The weekend cutovers then mainly switch the system of record.

**3. The loan book is split from day one.** With new loans on one platform and existing loans on the other, RBNZ reports, the general ledger and total customer exposure must combine both systems throughout parallel running. Report readiness is therefore needed at the start, not at cutover.

**4. "Shadow mode" is ambiguous.** The brief says legacy runs in shadow mode while its transactions are mirrored to the new platform. Normally the system receiving the mirrored transactions is the shadow. Unclear authority could lead to duplicate payments, notices or interest postings.

**5. There is no pass threshold or fallback.** "Satisfactory" reconciliation is undefined. Even a 99.9% match would leave 280 loans wrong. The brief also has no rollback plan, no named go/no-go owner and no response if month 6 fails.

**6. Balances may match while calculations differ.** Rounding, day-count, fee and arrears rules built up over 18 years can cause differences that appear only over time or in unusual loans.

**7. Retirement could destroy required records.** The 280,000 figure covers active loans only. Closed loans in legacy need a separate count and a retrievable home before shutdown.

**What could make this plan not worth pursuing as framed:** a material commercial or home lending gap in the new platform that cannot be closed before support ends. Test this first.

## Directional Success Indicators

Targets are proposed for /benefit-metric to refine.

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Active accounts on the new platform | 0 of ~280,000 existing loans, assuming none have moved | 100% before support ends | Account-level control totals from both systems |
| Record integrity | [UNKNOWN BASELINE] for existing legacy data defects | Zero lost or corrupted records, and zero unexplained differences at cutover | Automated field, balance and history reconciliation |
| RBNZ report readiness | 0 loan reports confirmed (assumed); total number [UNKNOWN BASELINE] | 100% of required reports confirmed before they are relied on | Report inventory, parallel comparison and RBNZ relationship team sign-off |
| Retained record retrieval | [UNKNOWN BASELINE] | 100% of sampled in-retention records retrieved without legacy | Legal-approved sample test, including closed loans |
| Unsupported exposure | 0 days today | 0 days with legacy as system of record after support ends | Cutover log against contract end date |
| Core systems in operation | 2 | 1 | Formal legacy decommissioning certificate |

## Constraints

**Confirmed in the brief**
- Vendor support ends in 12 months and cannot be extended. The exact date is needed.
- No loan record may be lost or corrupted.
- Full history must migrate: original terms, drawdowns, repayment schedules, arrears status and associated security registrations.
- Credit contract records must be retained for 7 years, as confirmed by legal.
- The new platform must produce all RBNZ reports legacy currently generates, in prescribed formats and definitions.
- The RBNZ relationship team must be involved in confirming reports.
- Delivery is in-house: six engineers, one data architect and one project manager, using the platform vendor's toolset.

**Not stated**
- Budget, change-freeze periods, and competing demands on the team.

**Applicability questions for legal and compliance (not confirmed obligations)**
- **Consumer credit (CCCFA):** Would any change in calculations, statements or payment timing trigger disclosure or remediation duties?
- **RBNZ outsourcing policy (BS11):** Does it apply to the entity and to the new platform vendor arrangement?
- **AML/CFT:** Do transaction monitoring and record-keeping continue without gaps while the book is split?
- **Privacy Act 2020:** How will personal data be protected in test migrations, and when must records past retention be deleted?
- **Security interests:** Do any PPSR or land title records need updating?

## Attribution

**Contributors**
- Hamish — Role not stated — 2026-12-31

**Reviewers**
- None recorded. Suggested: RBNZ relationship team, legal, lending operations, finance and technology risk.

**Approved By**
- Pending

---

## /clarify recommendation

This discovery contains 10 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The 12-month deadline applies to final cutover, and decommissioning may finish after support ends — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The new platform supports all personal, home and commercial loan features in use today — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] New loan originations can start on the new platform on the first day of parallel running — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Legacy remains the system of record for existing accounts until each account is cut over — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The 7-year retention duty covers closed loans held only in legacy, and its start date is defined — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Legacy data is complete and consistent enough to migrate full history without major remediation — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Security registrations remain valid and correctly linked to loans after migration — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] RBNZ needs no notification, approval or non-objection beyond report confirmation — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The eight-person team is supported by testing, lending operations, finance, risk and compliance staff outside the core team — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The platform vendor's migration toolset handles loan history, not just balances — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Gate outcome and next steps

**I selected option 1: run /clarify now.** Start with the deadline and commercial lending capability, because either could change the whole plan. This discovery is not ready for `/benefit-metric`. A named person must approve it first, because an empty Approved By field is a hard block at Definition of Ready.

**Not done in this run:**
- **Artefact:** not saved. Its intended path is `artefacts/2026-12-31-loan-ledger-migration/discovery.md`.
- **Pipeline state and timing:** no records were written. The state update follows approval.
- **Out-of-scope items:** not registered. After saving, run `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-loan-ledger-migration/discovery.md --feature 2026-12-31-loan-ledger-migration`.
- **Estimate:** not recorded, as it needs your focus-time forecast. Run `/estimate` after `/clarify` and before `/benefit-metric`.