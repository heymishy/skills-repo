**Run note:** This is a non-interactive run with no file or command access, so I can't save the artefact, update `.github/pipeline-state.json`, or write the `/estimate` record. The artefact is below for you to save as `artefacts/2026-12-31-regulatory-reporting-automation/discovery.md`. No reference materials or `product/` context were provided, so every constraint below comes from your brief or is flagged as an assumption.

**Decisions taken on your behalf:**
- **Feature slug:** `2026-12-31-regulatory-reporting-automation` (recommended convention, not confirmed).
- **Approval gate:** Option 1, run `/clarify` before `/benefit-metric` (recommended). Status stays Draft.
- **`/estimate`:** Not run. Run it after `/clarify` so the baseline is captured before scope changes.
- **Attribution:** Contributors and approver left as Pending. The brief names no individuals, so these need filling in before approval.

---

# Discovery: Automated Regulatory Reporting Pipeline (RBNZ Prudential and FMA Quarterly Returns)

**Status:** Draft
**Slug:** 2026-12-31-regulatory-reporting-automation

## Problem statement

Monthly RBNZ prudential returns and quarterly FMA regulatory reports are produced manually. Three senior analysts extract data from core banking, treasury, and card platforms, reconcile figures in Excel, and upload returns through the RBNZ Reporting Portal and the FMA online gateway. Each monthly cycle takes 6–8 business days. The internal sign-off deadline is missed on average once per quarter, which has twice required informal extension requests from the RBNZ relationship manager. Analysts estimate roughly 40% of their time goes to extraction and reconciliation.

Source systems carry legacy artefacts from the 2019 migration (rounding differences and timing mismatches). These are currently corrected by hand during reconciliation.

**[Grounded in: operator brief]**

## Why now

- The 20th-of-month RBNZ deadline leaves little margin at 6–8 business days per cycle.
- Two extension requests and a recurring quarterly sign-off miss have created supervisory exposure. A missed deadline attracts a formal RBNZ notice and can trigger an unscheduled supervisory review.
- The compliance team has made a full audit trail a non-negotiable requirement, which raises the bar for any automation.

## Personas

- **Senior regulatory reporting analyst (×3):** Extracts, reconciles, and prepares returns each cycle. Reviews and approves the pipeline's pre-populated output. Holds sign-off authority. Current cost: about 40% of time on manual extraction and reconciliation (self-estimated).
- **Compliance lead:** Accountable for submission integrity and audit trail. Needs to demonstrate traceability to RBNZ and FMA. Current cost: deadline pressure and extension management.
- **Finance operations lead:** Owns the monthly calendar and sign-off timeline. Current cost: missed internal sign-off once per quarter.

External stakeholder (not a persona): RBNZ relationship manager, who has granted informal extensions twice.

## MVP scope

Automate the **RBNZ monthly prudential return** only, from the three source systems through to a pre-populated return file for analyst review.

- Read-only extraction of the required fields from core banking, treasury, and card platforms.
- Reconciliation logic that flags discrepancies for analyst review.
- A complete, exportable audit trail linking every populated figure to its source record and every transformation applied.
- Analyst review and approval before anything leaves the team. Submission stays manual.

**Deferred from MVP:**
- Normalisation as a permanent automated layer (see Assumptions). MVP shows proposed corrections for analyst approval and does not apply them silently.
- FMA quarterly reports (deferred until the RBNZ return is stable).

## Out of scope

- **Direct submission to regulators.** Analysts keep sign-off and submission authority. The pipeline never uploads to the RBNZ Portal or FMA gateway.
- **FMA quarterly reporting.** Different reporting cycle and field set. Deferred to a later increment.
- **Replacing the RBNZ Portal or FMA gateway.** Submission channels are unchanged.
- **Automated, unreviewed adjustment of source or reported figures.** Any correction requires analyst approval and a logged audit entry.
- **Changes to source system data or processes.** The pipeline is read-only against source systems.

## Assumptions and risks

- [ASSUMPTION] Source systems expose read-only APIs that provide all required fields at the granularity the return needs — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Legacy rounding and timing differences from the 2019 migration are fully characterised and deterministic, so they can be corrected by rule — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] RBNZ and FMA permit corrections applied by a permanent transformation layer to reported figures, provided they are logged and explainable — unconfirmed, requires /clarify before scope is locked. This is the highest-risk assumption: if adjustments to reported figures require restatement or disclosure, the normalisation design changes materially.
- [ASSUMPTION] The pipeline is permitted under the enterprise's data residency, third-party access, and automation governance policies — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The FMA quarterly reports share enough field and process overlap with the RBNZ return to reuse the pipeline later — unconfirmed, requires /clarify before scope is locked.

**Risks:**
- Automating normalisation could embed an incorrect correction rule across every future return, with a larger error footprint than manual correction.
- Reliance on analyst review means automation gains depend on review effort not becoming a new bottleneck.

## Success indicators

- **Monthly cycle duration.** Baseline: 6–8 business days (operator-reported). Target: ≤4 business days (proposed; to validate). Measured via cycle start and submission timestamps.
- **Missed internal sign-off.** Baseline: about one per quarter (operator-reported). Target: 0 per quarter. Measured via the sign-off log.
- **RBNZ extension requests.** Baseline: 2 to date (operator-reported). Target: 0. Measured via relationship manager correspondence.
- **Analyst time on extraction and reconciliation.** Baseline: about 40% (operator estimate, not measured). Target: materially lower (value to set in /benefit-metric). Measured via time records. **Baseline is not measured. Treat as [UNKNOWN BASELINE] until timed.**
- **Audit trail completeness.** Baseline: [UNKNOWN BASELINE]. Target: 100% of populated figures traceable to source with every adjustment logged. Measured via a traceability test against a sample of submitted returns.

## Constraints

- Monthly RBNZ prudential returns are due by the 20th for the prior month. A missed deadline attracts formal notice and possible supervisory review.
- Source systems are accessed read-only.
- Analysts retain sign-off. The pipeline does not submit to regulators.
- A complete audit trail of every transformation is non-negotiable for RBNZ and FMA traceability.
- Submission channels are the RBNZ Reporting Portal and the FMA online gateway.

## Attribution

**Contributors:**
- [Name — Role — Date] (pending: not provided in brief)

**Reviewers:**
- Pending

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains five unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- Source systems expose read-only APIs that provide all required fields at the granularity the return needs.
- Legacy rounding and timing differences are fully characterised and deterministic, so they can be corrected by rule.
- RBNZ and FMA permit corrections applied by a permanent transformation layer to reported figures, provided they are logged and explainable. **Resolve this first with compliance and, if needed, the RBNZ relationship manager.**
- The pipeline is permitted under data residency, third-party access, and automation governance policies.
- The FMA quarterly reports share enough overlap with the RBNZ return to reuse the pipeline later.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with them unresolved will produce metrics that need revision after clarification.