**Run notes**
- The input is specific enough to draft from, so I have not stopped to ask questions.
- Slug: `2026-12-31-regulatory-reporting-pipeline`.
- At the approval gate I chose option 1, run `/clarify`. It hasn't run, so the artefact stays in Draft.

**Resolve this first:** the normalisation step changes figures that go to a regulator. Automating it as it stands could make an undocumented or wrong adjustment permanent and repeat it every month.

---

# Discovery: Regulatory Reporting Pipeline

**Feature slug:** 2026-12-31-regulatory-reporting-pipeline
**Status:** Draft, awaiting `/clarify`
**Created:** 2026-12-31

## Problem statement

Finance operations prepares the monthly RBNZ prudential returns and quarterly FMA regulatory reports by hand. Three senior analysts extract data from the core banking, treasury and card platforms, reconcile and correct it in Excel, and upload the results to the RBNZ Reporting Portal and the FMA submission gateway.

- Each monthly cycle takes 6–8 business days.
- The internal sign-off deadline is missed about once a quarter, or roughly one cycle in three.
- Informal extensions have twice been requested from the RBNZ relationship manager.
- Analysts estimate that about 40% of their time goes on extraction and reconciliation steps that could be automated.

Part of the manual work corrects rounding differences and timing mismatches left by the 2019 system migration. Both regulators require every submitted figure, and every adjustment to it, to be traceable to source data.

## Who it affects

| Persona | When they hit the problem | Cost or impact |
|---|---|---|
| **Senior finance operations analyst** (three people) | Every cycle, during extraction, reconciliation and correction | Time lost to repetitive work, deadline pressure, exposure to manual error |
| **Compliance team** | When sign-off slips or a figure has to be explained | Deadline pressure, managing extension requests, defending adjustments |
| **Return sign-off authority** (role to be named) | At review and approval | Accountable for figures that depend on manual corrections, with compressed review time |

## Why now

The pain is recurring: missed internal deadlines and two extension requests. A missed RBNZ deadline (the 20th of the following month) attracts a formal notice and can trigger an unscheduled supervisory review.

No specific new trigger was stated, such as a regulatory change or audit finding.

## MVP scope

The proposed MVP covers **the monthly RBNZ prudential return only**, run in parallel with the manual process.

1. Read-only extraction of the required fields from all three source systems.
2. Automated reconciliation that shows unresolved differences to analysts as exceptions.
3. An inventory of the current normalisation corrections. Each needs a stated cause, rule, owner and approval before it is automated. Unapproved or judgement-based corrections stay manual and are recorded.
4. An audit trail from each submitted figure back to source values, showing every transformation and manual override.
5. A pre-populated return that an analyst reviews and approves before submitting.

The manual process remains the submission of record until parallel-run results are accepted.

**Explicit deferral:** the FMA quarterly report. The monthly cycle gives faster feedback and carries the stated deadline consequence.

## Out of scope

| Item | Reason | Basis |
|---|---|---|
| Direct submission to regulators without human approval | Analysts retain sign-off authority | Stated in request |
| FMA quarterly report automation in the MVP | Prove the approach on one return first | Proposed |
| Writing back to, or repairing data in, the source systems | Access is read-only; source remediation is separate work | Proposed |
| Restating previously submitted returns | Separate compliance decision. Any suspected past misstatement found during this work should still be escalated | Proposed |

## Assumptions and risks

### Assumptions

[ASSUMPTION] Every normalisation correction can be written as a deterministic rule with a documented cause — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The current corrections produce figures that are right, and compliance accepts them as a permanent treatment — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] All three source systems offer read-only APIs that expose every required field as at the reporting cut-off — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Deferring the FMA report from the MVP is acceptable to finance operations and compliance — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Extraction and reconciliation, rather than review or waiting on upstream data, are what cause the missed sign-off deadlines — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The pre-populated output can match the format the RBNZ Reporting Portal accepts — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Data handling, residency, access control and audit record retention requirements can be met by the pipeline — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Analysts and system owners have capacity to document rules and run in parallel while still meeting monthly deadlines — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Entrenched error:** a "rounding" or "timing" correction may be hiding a real data quality or cut-off problem. Automation would repeat it consistently and make it less visible.
- **Rule drift:** source system changes could invalidate a rule without anyone noticing. Rules need versioning, an owner and periodic review.
- **Review becomes a formality:** analysts may approve pre-populated figures without challenge. Adjustments and exceptions should be visible at approval.
- **Deadline exposure in transition:** a pipeline failure close to the 20th needs a workable manual fallback.
- **Loss of know-how:** correction logic may exist only in spreadsheets and in the three analysts' heads.
- **Worth building?** The case weakens if the corrections need case-by-case judgement, or if source access is unavailable.

## Directional success indicators

Targets are my proposals for `/benefit-metric` to confirm.

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| RBNZ monthly cycle duration | 6–8 business days | 3 business days or fewer | Dates from period close to internal sign-off |
| Missed internal sign-off deadlines | About 1 per quarter | 0 over two consecutive quarters | Compliance sign-off log |
| Analyst time on extraction and reconciliation | About 40% (analyst estimate) | 10% or less | Time log over at least one baseline cycle and later cycles |
| Submitted figures traceable to source, with adjustments explained | `[UNKNOWN BASELINE]` | 100% | Sample trace tests by compliance each cycle |
| Parallel-run differences from the manual return that are explained | `[UNKNOWN BASELINE]` | 100% before cutover | Line-by-line comparison report |
| Late RBNZ submissions | `[UNKNOWN BASELINE]` | 0 | Portal submission timestamps |

## Constraints

From the request:
- RBNZ prudential returns are due by the 20th of each month for the prior month.
- Every submitted figure must be traceable to source data, with adjustments explained (RBNZ and FMA). Compliance treats a complete transformation audit trail as non-negotiable.
- Human review and approval is required before any submission.
- Source system access is to be read-only.

Budget, delivery timeframe and team capability were not stated.

## Attribution

**Contributors:**
- [redacted-email] — Role not stated — 2026-12-31

**Reviewers:**
- None yet

**Approved By:**
- Pending

## /clarify recommendation

This discovery contains 8 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] Every normalisation correction can be written as a deterministic rule with a documented cause — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The current corrections produce figures that are right, and compliance accepts them as a permanent treatment — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] All three source systems offer read-only APIs that expose every required field as at the reporting cut-off — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Deferring the FMA report from the MVP is acceptable to finance operations and compliance — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Extraction and reconciliation, rather than review or waiting on upstream data, are what cause the missed sign-off deadlines — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The pre-populated output can match the format the RBNZ Reporting Portal accepts — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Data handling, residency, access control and audit record retention requirements can be met by the pipeline — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Analysts and system owners have capacity to document rules and run in parallel while still meeting monthly deadlines — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Next steps

**Start `/clarify` with this question:** for each current correction, can you say what causes it, how large it is, and who approved it?

**Before approval:** add contributor roles, reviewers and a named approver. An empty Approved By field will hard-block at Definition of Ready (H-GOV).

**Estimate:** skipped for now, since a focus-time forecast needs your input. Run `/estimate` when ready.

**Pipeline state not updated.** I can't read or write files or run commands here, so nothing has been saved. I also had no product context, reference materials or `context.yml`. To finish:

1. Save the artefact to `artefacts/2026-12-31-regulatory-reporting-pipeline/discovery.md`.
2. In `.github/pipeline-state.json`, add the feature with `stage: "discovery"`, `health: "green"` and `updatedAt`. Set `"e1": null` under `estimate` in `workspace/state.json`.
3. Copy the compliance and governance fields from `.github/context.yml`, and seed any compliance framework guardrails. I expect `regulated: true`, but check the file.
4. Register the out-of-scope items:
   ```
   node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-regulatory-reporting-pipeline/discovery.md --feature 2026-12-31-regulatory-reporting-pipeline
   ```

No timing record was written because I had no start time to record.