# Discovery: Automated Regulatory Reporting Pipeline

**The normalisation step should not be approved as written.** The brief asks for a permanent layer that corrects 2019 migration artefacts before the return is populated. That would turn an apparently undocumented manual adjustment to regulatory figures into standing logic, without establishing whether the adjustments are right. I scoped it as governed, visible adjustments and left permanence as an open decision (D1).

**Choices made without you**
- **Slug:** `2026-12-31-regulatory-reporting-pipeline`
- **Next step:** /clarify before approval (option 1)
- **Context files:** I had no file access, so `product/`, reference materials, the EA registry and `context.yml` are unchecked. Constraints come from your brief only.

---

**Status:** Draft, not approved
**Date:** 2026-12-31
**Path:** `artefacts/2026-12-31-regulatory-reporting-pipeline/discovery.md`

## Problem Statement

Three senior finance operations analysts manually produce the monthly RBNZ prudential returns and quarterly FMA reports. They extract data from core banking, treasury and card platforms, reconcile it in Excel, and upload the completed returns.

- Each monthly cycle takes 6–8 business days.
- The internal sign-off deadline is missed about once per quarter.
- Informal extensions have twice been requested from the RBNZ relationship manager.
- Analysts estimate that about 40% of their time goes on extraction and reconciliation steps they believe could be automated.

**A second problem sits inside the first.** Analysts manually alter source figures to correct rounding differences and timing mismatches attributed to the 2019 migration. The brief does not say whether these corrections are documented, approved, consistent between analysts, or traceable in past returns. Yet both regulators require adjustments to be explainable.

**Two points in the evidence need checking:**
- **The cause of missed sign-offs is not established.** A 6–8 business day cycle starting early in the month should finish before the 20th. Late source data, rework or review queues may be the real bottleneck, and faster extraction would not fix those.
- **The 40% figure is ambiguous.** If it means total working time, that is about 25 person-days a month (3 analysts × ~21 days × 40%). The whole monthly cycle is only 18–24 person-days, even with all three working on it full time. It may include FMA work, or mean 40% of cycle time.

## Who It Affects

| Persona | When they encounter it | Cost or impact |
|---|---|---|
| **Senior finance operations analyst** (3) | Every monthly and quarterly cycle | Repetitive extraction and reconciliation; personal exposure to error in manual adjustments |
| **Compliance reviewer** | At internal sign-off, and when a regulator queries a figure | Compressed review time; must explain adjustments made in Excel |
| **Return approver / accountable executive** (role to be confirmed) | At final attestation | Accountable for figures whose adjustments may not be visible |
| **Source system owners** (core banking, treasury, cards) | When extracts are requested or defects are found | Would need to provide access and own root-cause fixes |

RBNZ and FMA are external stakeholders: they rely on the accuracy and traceability of the returns.

## Why Now

- Sign-off misses recur, and two extension requests show the pressure has already reached the regulator relationship.
- A missed RBNZ deadline attracts a formal notice and can trigger an unscheduled supervisory review.
- The 2019 artefacts are still being corrected by hand seven years later, relying on the knowledge of three people.

No specific triggering event or target date was given.

## MVP Scope

**One RBNZ monthly return, run in parallel with the manual process, with no reliance on pipeline output for submission until exit criteria are met.**

1. Read-only extraction of the fields that return needs from the three source systems.
2. An unaltered, retained snapshot of the extracted source data.
3. Automated reconciliation that shows breaks to analysts rather than silently resolving them.
4. An **adjustment register**. Each known normalisation becomes a named rule with its rationale, evidence, owner, approver, version and review date. The return shows source value, adjustment and final value.
5. A pre-populated return file for analyst review and approval.
6. An audit trail from each return figure to its source records, including every transformation and approval.

**Proposed exit criteria:** three consecutive parallel cycles in which every difference from the manual return is explained, plus compliance acceptance of the audit trail. A difference may mean the *manual* return was wrong, so matching it is not enough.

**Deferred:** other RBNZ returns, then FMA reports.

## Normalisation: Decision Required

**Why a permanent layer is risky**
- **It may hide a data defect.** Correcting downstream leaves the source wrong for every other consumer and removes pressure to fix it.
- **The diagnosis is unproven.** Timing mismatches may be genuine cut-off differences between systems. "Correcting" those could misstate a return.
- **It scales error.** An incorrect manual correction is occasional; an incorrect coded rule applies every month.
- **An audit trail is not a justification.** It proves what changed, not that the change was right.
- **Past returns may be affected.** If the corrections prove wrong or inconsistent, compliance must assess whether earlier submissions need correction or disclosure.

| Option (D1) | Consequence |
|---|---|
| A. Permanent transformation layer, as requested | Quickest removal of manual work; carries all the risks above |
| **B. Governed, time-limited adjustments plus source remediation (recommended)** | Removes most manual effort while keeping adjustments visible, approved and subject to expiry |
| C. Fix the sources first | Cleanest data; delays benefits and depends on system owners |

Under B, a rule could become long-term only where source remediation is shown to be impractical and compliance formally accepts it.

**Required before any rule is coded:** an inventory of current adjustments, covering fields, size, direction, frequency, root cause and materiality to submitted figures.

**Decision owners:** compliance and the accountable executive, with source system owners consulted. This should not be decided by the delivery team alone.

## Out of Scope

- **Direct submission to RBNZ or FMA:** analysts retain sign-off and upload.
- **FMA quarterly reports in the MVP:** the reports are not yet identified, and the monthly return gives faster validation.
- **Remaining RBNZ returns in the MVP:** the approach should be proven on one return first.
- **Writing corrections back to source systems:** access is read-only; remediation is a separate, linked workstream.
- **Correcting past returns:** this is a compliance decision, though the adjustment inventory may trigger it.
- **Retiring the manual process during the MVP:** it remains the fallback.

## Assumptions and Risks

### Assumptions

[ASSUMPTION] The 2019 migration is the true root cause of the rounding and timing differences — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Current manual adjustments are documented, consistently applied and approved by compliance — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Past returns containing these adjustments were materially correct — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Extraction and reconciliation effort is the main cause of missed internal sign-offs — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] All three source systems can expose the required fields through read-only APIs — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Source data is final early enough each month to support a shorter cycle — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The specific RBNZ returns and FMA reports in scope can be identified, with stable field definitions and accepted upload formats — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Retention, privacy, data residency and card-data security obligations can be met by the chosen hosting arrangement — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] RBNZ outsourcing requirements do not restrict vendor or cloud options for this entity — unconfirmed, requires /clarify before scope is locked.

### Risks

| Risk | Response |
|---|---|
| Analysts rubber-stamp pre-populated returns | Require explicit review of breaks, adjustments and unusual movements |
| Pipeline fails near the 20th | Keep a rehearsed manual fallback and set a cut-over point in the cycle |
| Return definitions or source schemas change | Version mappings; assign an owner for regulatory change |
| Rules encode one analyst's undocumented judgement | Have a second analyst and compliance validate each rule |
| Parallel running adds work to a stretched team | Agree capacity before starting; avoid quarter-end for the first run |

**What could make this not worth building:** delays that stem mainly from late data or review queues, prohibitively costly source access, or simple source fixes that remove most reconciliation effort.

## Directional Success Indicators

Targets are proposals for /benefit-metric to validate.

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Monthly cycle duration | 6–8 business days | ≤ 4 business days | Cycle start and sign-off timestamps |
| Missed internal sign-offs | About 1 per quarter | 0 over two consecutive quarters | Compliance sign-off log |
| Analyst time on extraction and reconciliation | ~40% (estimate, denominator unclear) | Halved | Time log for two cycles before and after |
| Extension requests to RBNZ | 2 in total, period unspecified | 0 in 12 months after go-live | Regulator correspondence log |
| Figures traceable to source, with adjustments explained | [UNKNOWN BASELINE] | 100% | Compliance trace test on each parallel-run return |
| Active normalisation rules | [UNKNOWN BASELINE] | Every rule approved; count falling as sources are fixed | Adjustment register |

## Constraints

**Confirmed in the brief**
- RBNZ prudential returns are due by the 20th of each month for the prior month.
- Any submitted figure must be traceable to source, with adjustments explained. Compliance treats this as non-negotiable.
- Human review and approval is required before submission.
- Source system access is read-only.
- Submission is through the RBNZ Reporting Portal and the FMA online gateway.

**Not provided:** budget, delivery date, team capacity, hosting policy, retention period, and treatment when the 20th is not a business day.

## Architecture / Technical Context

The initiative touches core banking, treasury and card platforms. EA registry status and downstream impact have not been checked. No solution design is implied here.

## Attribution

**Contributors:**
- Hamish — Role to be confirmed — 2026-12-31

**Reviewers:**
- None recorded. Compliance and a source system owner are recommended.

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains 9 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The 2019 migration is the true root cause of the rounding and timing differences — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Current manual adjustments are documented, consistently applied and approved by compliance — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Past returns containing these adjustments were materially correct — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Extraction and reconciliation effort is the main cause of missed internal sign-offs — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] All three source systems can expose the required fields through read-only APIs — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Source data is final early enough each month to support a shorter cycle — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The specific RBNZ returns and FMA reports in scope can be identified, with stable field definitions and accepted upload formats — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Retention, privacy, data residency and card-data security obligations can be met by the chosen hosting arrangement — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] RBNZ outsourcing requirements do not restrict vendor or cloud options for this entity — unconfirmed, requires /clarify before scope is locked.

---

## Session close

**Gate: not ready for /benefit-metric.** To clear it:
1. Run /clarify, starting with the first three assumptions, which determine D1.
2. Get a decision on D1 from compliance and the accountable executive.
3. Name the approver under **Approved By**, with role and date. Leaving it empty causes a hard block at Definition of Ready.

**Not done, because this session has no file or command access:**
- **Artefact:** not saved. Save it to the path above.
- **Pipeline state:** not updated. After approval, set `stage: "discovery"`, `health: "green"` and `updatedAt`, then copy the compliance and governance fields from `.github/context.yml`.
- **Timing record:** not written, as no start time was captured.
- **Deferred items:** not registered. After saving, run:
  ```
  node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-regulatory-reporting-pipeline/discovery.md --feature 2026-12-31-regulatory-reporting-pipeline
  ```
- **E1 estimate:** not recorded. Run `/estimate` before /benefit-metric; it needs your focus-time forecast.