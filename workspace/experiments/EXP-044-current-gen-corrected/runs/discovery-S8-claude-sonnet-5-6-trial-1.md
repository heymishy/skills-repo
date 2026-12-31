**Choices made for this single-turn run**
- **Clarification gate:** not triggered, because the problem, systems, people and regulatory context are all named.
- **Slug:** `2026-12-31-regulatory-reporting-pipeline`
- **Next step:** option 1, run `/clarify`. The artefact stays in Draft.

---

# Discovery: Automated Regulatory Reporting Pipeline

**Status:** Draft, not approved
**Slug:** `2026-12-31-regulatory-reporting-pipeline`
**Date:** 2026-12-31

## Problem statement

Finance operations produces the monthly RBNZ prudential returns and quarterly FMA regulatory reports by hand. Three senior analysts extract data from core banking, treasury and card platforms, reconcile it in Excel, correct known data artefacts and upload the completed returns.

- Each monthly cycle takes 6–8 business days.
- The internal sign-off deadline is missed about once a quarter.
- Informal extensions have twice been requested from the RBNZ relationship manager (period not stated).
- Analysts estimate that about 40% of their time goes on extraction and reconciliation steps they believe could be automated.

Some source fields carry rounding differences and timing mismatches introduced by the 2019 system migration. Analysts correct these manually before populating the return, so the accuracy of submitted figures depends partly on that manual step.

## Who it affects

| Persona | When they hit the problem | What they are trying to do | Cost or impact |
|---|---|---|---|
| **Senior finance operations analyst** (three people) | Every monthly and quarterly cycle | Produce accurate, explainable returns on time | 6–8 business day cycle, repetitive reconciliation, risk of correction errors |
| **Compliance team** | When sign-off slips or a figure is queried | Meet regulatory dates and explain submitted figures | Deadline pressure, supervisory exposure |
| **RBNZ relationship owner** (role to be confirmed) | When an extension is needed | Maintain the regulator's confidence | Two informal extension requests |

## Why now

The known pressures are recurring missed internal deadlines, two extension requests and the compliance team's traceability requirement. **[UNKNOWN]:** no specific trigger, such as a regulatory change, audit finding or volume increase, has been named.

## MVP scope (proposed)

The smallest useful release is **the monthly RBNZ prudential return, end to end, run in parallel with the manual process.**

1. Read-only extraction of the required fields from all three source systems.
2. Automated reconciliation that surfaces exceptions for an analyst to resolve.
3. Normalisation as explicit, versioned rules, each with a documented rationale and a named approver.
4. An audit trail linking each figure to its source data and every adjustment, showing the original value, rule or manual override, adjusted value, and who approved it and when.
5. A pre-populated return file that an analyst reviews and approves, then uploads through the RBNZ Reporting Portal.
6. A documented manual fallback so that a pipeline failure does not put the 20th at risk.

**Explicit deferral:** FMA quarterly reports follow once the RBNZ return has been proven. This narrows the pipeline as requested and needs your confirmation. The monthly cycle gives faster feedback and carries the stated deadline of the 20th.

**Note on the normalisation layer:** I recommend against treating the current manual corrections as permanent until they have been validated. Automating them could reproduce an incorrect adjustment every month and hide an underlying migration defect. Each rule should be documented, tested against past returns and reviewed periodically, with a decision on whether to fix the problem at source. Unmatched or unusually large differences should go to an analyst rather than be corrected silently.

## Out of scope

- **Submission to regulators by the pipeline:** analysts review, approve and upload.
- **FMA quarterly reports in the MVP:** deferred until the RBNZ return is proven.
- **Fixing the 2019 migration artefacts in source systems:** this is separate remediation work, though the need for it should be assessed.
- **Changes or write-back to source systems:** access is read-only.

## Assumptions and risks

### Assumptions

[ASSUMPTION] All three source systems offer read-only APIs that expose every required field — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The normalisation corrections can be expressed as deterministic rules without case-by-case analyst judgement — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The current manual corrections are accurate and acceptable to compliance as a basis for submitted figures — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Source data can be extracted as at a consistent period-end cut-off across all three systems — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Extraction and reconciliation account for much of the 6–8 day elapsed time, so automating them will shorten the cycle — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Approval can meet the organisation's segregation-of-duties expectations, including whether a preparer may approve their own return — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Audit record retention, access control and tamper-evidence requirements can be met on an available platform — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Data residency, privacy and card data security obligations permit the required fields to be processed in the pipeline — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] No existing reporting or data platform in the enterprise already covers this need — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Deadline disruption:** a faulty cutover could cause a missed RBNZ submission.
- **Past returns:** rule validation may find errors in previously submitted figures. Compliance should agree in advance how these would be handled.
- **Over-reliance:** analysts may approve pre-populated figures with less scrutiny.
- **Change drift:** changes to source systems or return templates could break mappings or rules.
- **Capacity:** the three analysts who hold the process knowledge also have to run the live cycle while helping to build and test.

**What could make this not worth building:** the source systems cannot supply the data reliably, the corrections depend mainly on judgement, or an existing platform can do the job.

## Directional success indicators

Targets are my proposals and need agreement.

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Monthly cycle duration | 6–8 business days | 3 business days or fewer | Dates from period close to sign-off, logged per cycle |
| Missed internal sign-off deadlines | About 1 per quarter | 0 over four consecutive quarters | Compliance calendar |
| Extension requests to RBNZ | 2 to date, period unknown | 0 | Compliance correspondence log |
| Analyst time on extraction and reconciliation | About 40% (self-estimated) | 15% or less | Time log, starting with a pre-build cycle |
| Figures traceable to source with all adjustments explained | [UNKNOWN BASELINE] | 100% | Sampled trace test each cycle by compliance |
| Unexplained differences between pipeline and manual returns | [UNKNOWN BASELINE] (no pipeline yet) | 0 for three consecutive cycles before cutover | Line-by-line parallel run comparison |

## Constraints

*Source: operator input.*

- RBNZ prudential returns are due by the 20th of each month for the prior month. A missed deadline attracts a formal notice and can trigger an unscheduled supervisory review.
- Every submitted figure must be traceable to source data, with all adjustments explainable, for both RBNZ and FMA. Compliance has made this non-negotiable.
- Human review and approval are required before any submission, and analysts retain sign-off authority.
- Source system access is through read-only APIs (availability is unconfirmed, see Assumptions).
- **Not yet provided:** budget, delivery timeframe, team capability and FMA due dates.

## Attribution

**Contributors:**
- Hamish — role to be confirmed — 2026-12-31

**Reviewers:**
- Pending

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains 9 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] All three source systems offer read-only APIs that expose every required field — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The normalisation corrections can be expressed as deterministic rules without case-by-case analyst judgement — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The current manual corrections are accurate and acceptable to compliance as a basis for submitted figures — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Source data can be extracted as at a consistent period-end cut-off across all three systems — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Extraction and reconciliation account for much of the 6–8 day elapsed time, so automating them will shorten the cycle — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Approval can meet the organisation's segregation-of-duties expectations, including whether a preparer may approve their own return — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Audit record retention, access control and tamper-evidence requirements can be met on an available platform — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Data residency, privacy and card data security obligations permit the required fields to be processed in the pipeline — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] No existing reporting or data platform in the enterprise already covers this need — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Not done in this run

**Pipeline state has not been updated, and nothing has been saved.** I have no file or command tools here.

1. Save the artefact to `artefacts/2026-12-31-regulatory-reporting-pipeline/discovery.md`.
2. In `.github/pipeline-state.json`, add the feature with `stage: "discovery"`, `health: "green"` and a current `updatedAt`. Copy the compliance fields from `.github/context.yml` and seed any framework guardrails. I haven't seen that file, so check that it marks this as regulated.
3. Register the out-of-scope items:
   ```
   node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-regulatory-reporting-pipeline/discovery.md --feature 2026-12-31-regulatory-reporting-pipeline
   ```
4. Append the timing record to `.github/pipeline-timings.jsonl`. I couldn't capture a start time.
5. Run `/clarify`, then `/estimate` (my recommended choice over skipping). No estimate has been recorded.

Before approval, fill in Contributors, Reviewers and Approved By. An empty or Pending approver will block the Definition of Ready gate.