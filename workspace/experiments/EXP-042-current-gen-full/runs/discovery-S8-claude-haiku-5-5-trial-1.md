# Discovery: Automated Regulatory Reporting Pipeline (RBNZ and FMA)

**Status:** Draft (not approved)
**Feature slug:** `2026-12-31-regulatory-reporting-automation`
**Artefact path:** `artefacts/2026-12-31-regulatory-reporting-automation/discovery.md`

*Run mode: non-interactive, single-turn. Choices the skill would normally ask the operator to make were resolved as noted below.*

---

## Problem statement

The finance operations team prepares monthly RBNZ prudential returns and quarterly FMA regulatory reports by hand. Three senior analysts extract data from three source systems (core banking, treasury, card platforms), reconcile the figures in Excel, and upload the returns through the RBNZ Reporting Portal and the FMA submission gateway.

The cycle takes 6–8 business days. The internal sign-off deadline is missed about once a quarter, and twice the team has needed informal extensions from the RBNZ relationship manager. Analysts estimate roughly 40% of their time goes to extraction and reconciliation work they believe could be automated. The RBNZ deadline is the 20th of each month, and a missed submission can trigger a formal notice and an unscheduled supervisory review.

## Who it affects

- **Senior regulatory analysts (3):** perform extraction, reconciliation, and normalisation; hold sign-off authority. Their time is the main cost.
- **Compliance team:** absorbs deadline pressure and owns the audit-trail requirement.
- **RBNZ / FMA relationship owner:** handles extension requests and regulator communication when deadlines slip.

## Why now

- The team has already missed deadlines and needed extensions twice, which increases regulatory exposure.
- The 2019 system migration artefacts still require manual correction every cycle.
- *[Trigger details not stated in input. Confirm with the operator whether a regulatory change, new return requirement, or supervisory feedback prompted this.]*

## MVP scope

One monthly RBNZ prudential return, end to end:

1. Read-only extraction of the required fields from the three source systems.
2. Reconciliation with exceptions surfaced rather than silently resolved.
3. Pre-populated draft return file.
4. Full lineage log linking each submitted figure to its source values and every transformation applied.
5. Analyst review and approval before any submission.

**Deferred from MVP:** quarterly FMA reporting, automated normalisation rules (see the note below), and any direct submission path.

## Normalisation layer: design constraint

The proposal to turn the manual normalisation step into a permanent transformation layer needs a design change before it is scoped.

- **Do not apply normalisation silently.** Each rule must be a named, versioned, individually approved adjustment. Each adjustment must record the source value, the adjusted value, the rule ID, the rule's approver, and the reason for it.
- **Treat normalisation as a regulatory question, not only an engineering one.** Correcting 2019 artefacts may change figures that were already submitted. The team needs a restatement policy and should confirm with RBNZ and FMA whether a systematic correction is acceptable, or whether it must be disclosed.
- **Keep the analyst in the loop.** Automated normalisation should propose adjustments for approval, not apply them unreviewed. This is the main protection against the analyst-error risk the proposal aims to reduce.

## Out of scope

1. **Direct submission to RBNZ or FMA.** Analysts keep submission authority. Reason: regulatory requirement and the stated design principle.
2. **Automated analyst sign-off.** Reason: the approval step is a control, not a formality.
3. **Changes to the source systems.** Reason: the pipeline is read-only by design.
4. **Restatement of previously submitted returns.** Reason: this needs a separate regulatory decision.
5. **Quarterly FMA reporting.** Reason: deferred until the monthly RBNZ return is proven.

## Assumptions and risks

- [ASSUMPTION] Read-only API access to all three source systems is available — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] RBNZ and FMA permit automated preparation of returns when a qualified person approves them — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Data residency and retention obligations for the extracted data are known and compatible with the chosen tooling — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Systematic correction of 2019 migration artefacts is acceptable to the regulators without restatement — unconfirmed, requires /clarify before scope is locked.
- **Risk:** the pipeline reproduces an error silently across cycles. Mitigation: exception reporting and per-adjustment approval.
- **Risk:** the audit-trail requirement is underspecified. Mitigation: compliance team defines the lineage schema before build.

## Success indicators

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| On-time RBNZ submission (by the 20th) | Missed sign-off about once per quarter (operator-reported) | Zero missed deadlines per quarter | Submission log vs. regulatory calendar |
| Cycle time, monthly return | 6–8 business days | Materially reduced; target set in /benefit-metric | Timestamped workflow records |
| Analyst time on extraction and reconciliation | ~40% (operator estimate) | Reduced; analyst time redirected to review | Time tracking or sampled timesheets |
| Informal regulator extension requests | 2 to date | Zero | Relationship manager records |
| Lineage completeness | [UNKNOWN BASELINE] | 100% of submitted figures traceable to source | Lineage log audit |

## Constraints

- Audit trail for every transformation is non-negotiable (compliance team).
- Analysts retain sign-off authority; the pipeline does not submit directly.
- RBNZ submission deadline: the 20th of each month for the prior month.
- Data residency, retention, and vendor constraints are unconfirmed. See assumptions above.

## Attribution

**Contributors:** *Pending. Operator to supply names and roles.*
**Reviewers:** *Pending.*
**Approved By:** *Pending. Not approved in this run.*

---

## /clarify recommendation

This discovery contains **4** unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- Read-only API access to all three source systems is available
- RBNZ and FMA permit automated preparation of returns when a qualified person approves them
- Data residency and retention obligations for the extracted data are known and compatible with the chosen tooling
- Systematic correction of 2019 migration artefacts is acceptable to the regulators without restatement

These assumptions must be confirmed or refuted before scope can be locked. The normalisation assumption is the highest priority, because it determines whether that part of the design is feasible at all.

---

## Skill-step outcomes (non-interactive run)

- **Slug confirmation:** used the recommended convention `2026-12-31-regulatory-reporting-automation`.
- **Contributors:** not supplied, so Attribution is marked Pending. The artefact cannot be marked Approved until contributors and an approver are named.
- **Reference materials and product context:** none provided. No EA registry blast-radius data was available.
- **/estimate (E1):** skipped; `estimate.e1` should be written as `null`.
- **State update:** I cannot write files in this environment. `pipeline-state.json` should be updated with `stage: "discovery"`, `health: "green"`, the compliance fields from `context.yml`, and the deferred items registered via `register-deferral.js`. `evaluation.output_path` results should be recorded in `eval-run-result.json`.

<!-- eval-mode: true -->