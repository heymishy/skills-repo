# Discovery: Automated Regulatory Reporting Pipeline

**Not saved:** I had no file access in this run. The intended path is `artefacts/2026-12-31-automated-regulatory-reporting-pipeline/discovery.md`. I also couldn't check `product/`, reference materials, `context.yml` or the EA registry, so everything below comes from your brief.

## Resolve first: the normalisation layer

I have not accepted "formalise normalisation as a permanent transformation layer" into scope as written. The rest of the initiative can proceed without it.

- **It changes reported figures.** The brief describes it as clean-up, but it adjusts regulatory data before submission. An audit trail shows what changed, not that the change was right.
- **The two causes differ.** Rounding differences may be immaterial. Timing mismatches could put a balance in the wrong reporting period.
- **The stated cause needs testing.** A 2019 migration explains defects in migrated records. If new transactions also need correcting, there is a live source or interface defect.
- **Automation could hide the problem.** Manual correction is error-prone, but an analyst sees each discrepancy. A permanent rule could repeat a wrong correction every month and mask new defects.
- **Past returns may be affected.** If adjustments since 2019 were undocumented, unapproved or material, compliance needs to assess those submissions, whether or not this pipeline is built.

**Position taken:** the MVP detects and displays each discrepancy, and an analyst approves any adjustment with a reason. No correction is applied automatically until its root cause, materiality, owner and compliance approval are documented. Fixing the source is the default remedy.

---

# Discovery artefact

**Status:** Draft, awaiting /clarify and approval
**Feature slug:** `2026-12-31-automated-regulatory-reporting-pipeline`
**Date:** 2026-12-31

## Problem statement

Three senior finance operations analysts manually extract data from core banking, treasury and card platforms, reconcile it in Excel, and prepare monthly RBNZ prudential returns and quarterly FMA reports.

- The monthly cycle takes 6–8 business days.
- Internal sign-off is missed about once per quarter.
- Informal extensions have been requested from the RBNZ relationship manager twice.
- Analysts estimate that about 40% of their time goes on extraction and reconciliation they believe could be automated.

Analysts also manually correct source discrepancies attributed to a 2019 migration. The brief does not say whether those corrections are documented, approved or traceable today.

## Who it affects

| Persona | When they encounter it | Cost or impact |
|---|---|---|
| **Senior finance operations analyst** (3) | Every monthly and quarterly cycle | About 40% of time on extraction and reconciliation; personal exposure to manual error |
| **Compliance reviewer** | At sign-off, especially when preparation runs late | Compressed review; must be able to explain every figure and adjustment |
| **Accountable return signatory** (role to be confirmed) | When approving a submission | Relies on figures that include source-data corrections |
| **Source system owners** (core banking, treasury, cards) | When data is extracted or found defective | Must support access and own source remediation |

RBNZ and the FMA are affected external parties, as recipients relying on the submitted figures.

## Why now

- Recurring missed sign-offs and two extension requests show that the process has little slack.
- RBNZ returns are due by the 20th of each month for the prior month. A miss attracts a formal notice and can trigger an unscheduled supervisory review.
- Corrections attributed to 2019 are still being made, and automating them would entrench them.

No specific triggering event or mandated delivery date was given.

## MVP scope

**One monthly RBNZ prudential return, run in parallel with the existing manual process.** Compliance and finance operations select the return.

The MVP will:

1. Obtain the required fields from the three source systems with read-only access, limited to what that return needs.
2. Run agreed reconciliation checks and show all breaks, including unexplained ones.
3. Present suspected migration discrepancies with original value, proposed value, reason and effect on the return. An analyst approves or rejects each one.
4. Produce a pre-populated return for analyst review and approval.
5. Trace every figure to its source data, including each transformation, the rule version, and the approver of any adjustment.

**What it validates:** whether preparation time falls without reducing accuracy, traceability or meaningful human review.

**Exit condition:** the manual process remains the basis for submission until compliance accepts the parallel-run results. All differences must be explained, including any where the manual return was wrong.

**Explicit deferral:** FMA reports and remaining RBNZ returns follow only after the MVP is accepted.

## Out of scope

- **Direct submission to RBNZ or the FMA:** analysts retain sign-off and upload.
- **Automatic or permanent normalisation:** deferred until each rule meets the conditions above.
- **FMA quarterly reports:** different content and cadence; deferred to keep the MVP bounded.
- **Remaining RBNZ returns:** deferred until the approach is proven on one return.
- **Source system remediation:** owned by system owners. This initiative supplies evidence of the defects.
- **Reassessment or resubmission of past returns:** a compliance decision that needs its own owner and should not wait for this project.

## Assumptions and risks

### Assumptions

[ASSUMPTION] The discrepancies are caused solely by the 2019 migration and not by a continuing source or interface defect — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The current normalisation adjustments are documented, consistently applied and approved by compliance — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The adjustments are immaterial individually and in aggregate, and do not move balances between reporting periods — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Previously submitted returns do not require correction or disclosure because of these adjustments — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] All three source systems can provide the required fields and period-end data through read-only APIs — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Pre-populated files are compatible with the RBNZ Reporting Portal and, later, the FMA submission gateway — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Extraction and reconciliation, rather than late source data or review delays, cause most missed sign-offs — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Data residency, retention, access control and outsourcing requirements can be met by the eventual hosting and supplier arrangements — unconfirmed, requires /clarify before scope is locked.

### Risks

| Risk | Consequence | Response |
|---|---|---|
| Incorrect normalisation is codified | Repeated misstatement with a complete audit trail | Individual approval; root cause and materiality review |
| Review becomes a rubber stamp | Human sign-off loses its value as a control | Highlight breaks, adjustments and unusual movements; require recorded decisions |
| Excel logic is undocumented or varies by analyst | Automation reproduces inconsistent practice | Agree reconciliation rules before automating them |
| Pipeline fails near the 20th | Late submission | Maintain a tested manual fallback |
| Source or return definitions change | Incomplete or incorrect return | Detect changes and stop for review |

**What could make this not worth building:** source access is impractical, the delay lies elsewhere, or fixing source defects removes most of the manual effort.

## Directional success indicators

Targets are proposals for `/benefit-metric` to confirm.

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Monthly preparation time | 6–8 business days, whole cycle; MVP return `[UNKNOWN BASELINE]` | ≤3 business days for the full cycle after rollout; reduction demonstrated on the MVP return | Cycle start and sign-off timestamps |
| Missed internal sign-offs | About 1 per quarter | 0 across two consecutive quarters after rollout | Compliance calendar and sign-off log |
| Analyst time on extraction and reconciliation | About 40%, analyst-estimated | ≤15% after rollout | Time sample before and after |
| Figures traceable to source, with adjustments explained | `[UNKNOWN BASELINE]` | 100% of figures in the MVP return | Compliance-led trace test |
| Unexplained parallel-run differences | `[UNKNOWN BASELINE]` | 0 at MVP acceptance | Parallel-run comparison log |
| Recurring source discrepancies | `[UNKNOWN BASELINE]` | Downward trend, each with an owner and root cause | Discrepancy register |

The last indicator matters because faster reporting could otherwise conceal unchanged data quality.

## Constraints

All are taken from your brief:

- RBNZ prudential returns are due by the 20th of each month for the prior month.
- Submitted figures must be traceable to source, and adjustments must be explainable, for both regulators.
- A complete audit trail of every pre-return transformation is non-negotiable for compliance.
- Analysts must review and approve before submission.
- Source system access must be read-only.

Budget, delivery date, team capacity and the FMA submission deadline were not provided.

## Attribution

**Contributors:**
- Pending: names and roles not supplied

**Reviewers:**
- Pending. Recommended: compliance, finance operations and source data owners

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains 8 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The discrepancies are caused solely by the 2019 migration and not by a continuing source or interface defect — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The current normalisation adjustments are documented, consistently applied and approved by compliance — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The adjustments are immaterial individually and in aggregate, and do not move balances between reporting periods — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Previously submitted returns do not require correction or disclosure because of these adjustments — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] All three source systems can provide the required fields and period-end data through read-only APIs — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Pre-populated files are compatible with the RBNZ Reporting Portal and, later, the FMA submission gateway — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Extraction and reconciliation, rather than late source data or review delays, cause most missed sign-offs — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Data residency, retention, access control and outsourcing requirements can be met by the eventual hosting and supplier arrangements — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

# Gate outcome and next steps

**Discovery draft complete, not approved.** I selected these defaults:

- **Slug:** `2026-12-31-automated-regulatory-reporting-pipeline`
- **Approval gate:** option 1, run `/clarify`. It has not been run.
- **Estimate:** run `/estimate` before `/benefit-metric`. No estimate has been recorded.

**Start `/clarify` with this question for compliance and the analysts:** for the last three RBNZ returns, what was each normalisation adjustment, why was it made, who approved it, and what was its effect on the submitted figures?

**Before approval:** name the contributors, reviewers and approver. An empty or pending Approved By field will hard-block Definition of Ready.

**Pipeline state not updated.** These steps remain outstanding:

1. Save the artefact to the path above.
2. Append the discovery record to `.github/pipeline-timings.jsonl`. No start time was captured in this run.
3. Register the out-of-scope items:
   ```bash
   node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-automated-regulatory-reporting-pipeline/discovery.md --feature 2026-12-31-automated-regulatory-reporting-pipeline
   ```
4. After approval, update `.github/pipeline-state.json` with `stage: "discovery"`, `health: "green"` and the current `updatedAt`. Copy the compliance fields, governance gates and framework guardrails from `.github/context.yml`.