# Review Report: Staff Report Export Tool — Run 1

**Review date:** 2026-12-31
**Scope:** S1.1, S1.3, S2.1, S2.2 (all 8 categories A–H; no prior review artefacts found, so this is Run 1 and no diff is produced)
**Tooling note:** I have no tools in this environment, so I cannot run `scripts/check-*-fixture-usage.js` or read `.github/architecture-guardrails.md`, `.github/pipeline-state.json`, or the epic, benefit-metric and discovery artefacts directly. The checks below are based only on the document supplied. Categories E–H are marked accordingly.

---

## FINDINGS

### S2.2 — Scheduled report delivery

**2-H1 (Category D — Completeness / Category B-adjacent):** `**Estimated effort:**` is blank.
- Quoted line: `**Estimated effort:**`
- Impact: effort is a required planning field; a blank value blocks sizing for /test-plan and delivery planning.
- Recommended action: enter a t-shirt size and day estimate consistent with the other stories (e.g. `L (4 days)` or `M (3 days)`, based on the author's judgement).
- Severity note: I have classed this HIGH rather than MEDIUM because the template treats missing mandatory fields as a completeness failure, and it leaves the story unschedulable. The skill's Category D table does not name effort explicitly, so this is a judgement call and the author may reasonably reclassify it.

**2-M1 (Category D — NFRs):** NFRs are populated, but the scheduled-run NFR in S2.2 ("generated and delivered within 5 minutes of the scheduled trigger time at p95") conflicts with AC2's "within 5 minutes" and AC3's "failure notification within 10 minutes" only in form, not substance. No action needed beyond noting it. *Not raised as a finding on reflection; see Category C below.*

**2-M2 (Category C — AC quality):** AC3 names a 10-minute notification window, but the story does not state how failures are detected or whether a retry occurs before notification. Given/When/Then is satisfied, but the AC is not fully testable from the text alone.
- Quoted line: `AC3: Given the scheduled report run fails (generation error or email delivery failure), when the failure occurs, then the coordinator receives a notification email describing the failure within 10 minutes`
- Recommended action: state whether retries are attempted before the failure notification is sent, and what the failure-detection trigger is.

**2-L1 (Category C — AC quality):** AC4 lists five fields. "Last run status" has no defined value set (e.g. success / failed / running).
- Recommended action: define the status enumeration.

**2-L2 (Category A — Traceability):** Benefit linkage cites Metric M2 but does not reference the benefit-metric artefact or the coverage matrix. I cannot verify the coverage matrix from here.
- Recommended action: confirm the metric M2 entry exists in the benefit coverage matrix.

**2-L3 (Category D — Scope stability):** Scope stability is declared as Stable, which is satisfied.

### S1.1 — Report column selector and filter interface

**1.1-M1 (Category C — AC quality):** AC3 and AC4 specify what is shown in the preview but not what happens when no staff match the filter. Edge cases are not given their own AC.
- Recommended action: add an AC for the empty-result state.

**1.1-M2 (Category C — AC quality):** AC2 says "only columns for staff in their direct report hierarchy". The discovery constraint says Line Managers access "only their direct reports", which is narrower than "hierarchy". The AC and the constraint disagree.
- Quoted line: `AC2: ... only columns for staff in their direct report hierarchy are available`
- Recommended action: align the AC with the discovery constraint C2 ("direct reports only") or record a scope decision to include indirect reports, with approval.

**1.1-L1 (Category C):** The NFR "Filter changes must update the report preview within 2 seconds" is not in Given/When/Then form and is not linked to an AC. Acceptable as an NFR but should reference the AC it qualifies.

### S1.3 — Report generation engine

**1.3-H1 (Category D — Completeness / NFRs):** NFRs are "None recorded." Discovery defines a performance requirement that applies directly to this story: report generation within 10 seconds for datasets up to 50,000 rows. Note also the story says generation is async, which may or may not satisfy that requirement depending on how it is measured. The discovery requirement is therefore unrepresented in the story.
- Quoted line: `**NFRs:** - None recorded.`
- Recommended action: record the 10-second / 50,000-row NFR, and state whether it is measured to job completion or to first result.
- Severity note: HIGH because a discovery-approved performance requirement is absent from the story it most directly governs.

**1.3-H2 (Category E — Architecture compliance; guardrails file unavailable, so partially assessed):** The story states that generation "runs as a background job", placed in the Architecture Constraints field. Architecture guardrails were not provided, so I cannot confirm whether this is an approved pattern. I have not raised this as a violation. The concern is that the constraint is stated as a design choice inside a story and is not traceable to an ADR.
- Recommended action: confirm against `.github/architecture-guardrails.md` and any ADR for background job processing.
- Severity note: MEDIUM rather than HIGH, because I cannot verify a violation exists.
  → **Re-classified: 1.3-M2 (MEDIUM).**

**1.3-M1 (Category C — AC quality):** AC3 says the coordinator receives an error message and a retry option. It does not define the failure categories or whether retry is limited in count.
- Recommended action: specify the failure states covered and any retry limit.

**1.3-L1 (Category B — scope):** Out-of-scope says "Real-time report generation (sync response) — generation is always async". This is consistent with the story but restates a design choice rather than a discovery scope boundary. Not a violation.

### S2.1 — CSV export

**2.1-M1 (Category C — AC quality):** AC3 expects HTTP 403 for a report generated by a different user. The story does not say what happens when the report is not found at all (404 vs 403). Revealing whether a report ID exists to another user can itself be a disclosure.
- Recommended action: state the response for non-existent and other-user reports.

**2.1-L1 (Category C — AC quality):** AC2 ("the report downloads successfully") is not testable as written. It does not specify the observable outcome, such as the filename, content type, or byte content.
- Recommended action: rewrite as an observable outcome (e.g. response has `Content-Type: text/csv`, filename pattern, and body matches the selected columns).

**2.1-L2 (Category D — NFRs):** The NFR "CSV export must be available within 5 minutes of report generation completing" is ambiguous. "Available" is undefined. It may mean "the export action is enabled" or "the file is ready".
- Recommended action: define the measure.

**2.1-M2 (Category A — Traceability):** The benefit linkage says "Delivery of Metric M1", but the export is not the step the discovery links to M1 (M1 measures the time to produce a report, which is largely the builder and generation stages). The linkage is plausible but weakly argued.
- Recommended action: confirm the mechanism through which export reduces M1 time.

### Cross-story findings

**X-H1 (Category B — scope integrity / Category E):** The discovery performance requirement (10 seconds for up to 50,000 rows, scope item 2) is stated as applying to export ("exported within 3 seconds for datasets up to 50,000 rows"), and separately as a generation requirement ("Report generation shall complete within 10 seconds"). Scope item 2 says export within 3 seconds, while the performance requirement line says generation within 10 seconds. These are two different measures applied to two different steps, which is fine, but the story set only captures the 5-minute export NFR in S2.1. **The 3-second export requirement from scope item 2 is absent from S2.1.**
- Recommended action: add the 3-second / 50,000-row export NFR to S2.1, or record a decision to relax it.
- Severity note: HIGH because a discovery-approved requirement is missing and is in a different unit from the 5-minute NFR the story carries.

**X-M1 (Category D — Constraint propagation):** The constraint summary table says all constraints are propagated, and the table is accurate for C1 and C2. However, the table is a hand-written claim. It does not cover the discovery constraint on the column selector omitting excluded fields "entirely" (C1), which S1.1 does address. No defect found, but the table cannot be independently verified.

**X-L1 (Category D — template):** Stories do not record a `Discovery artefact` or `Benefit-metric artefact` reference inside the body. Category A asks for these references. The document header cites them, but per-story references are absent.
- Recommended action: add per-story references to the discovery and benefit-metric artefacts.

**X-M2 (Category E — guardrails unavailable):** Category E could not be fully run. I cannot confirm Active ADRs, mandatory constraints, or anti-patterns.
- Recommended action: rerun Category E with `.github/architecture-guardrails.md` present.

### Categories F, G, H

Category F: N/A — no journey.js-touching file in scope. Stories do not name test files.
Category G: N/A — no skills.js-touching file in scope.
Category H: N/A — no journeys.js-touching file in scope.

---

## SCORE

| Criterion | Score | Pass/Fail | Justification |
|-----------|-------|-----------|---------------|
| Traceability (A) | 4 | PASS | Metric and epic references are present. Per-story discovery references are missing (X-L1), and M2 linkage is unverified (2-L2). |
| Scope integrity (B) | 2 | **FAIL** | The 3-second export requirement from discovery scope item 2 is absent from S2.1 (X-H1). |
| AC quality (C) | 3 | PASS | Given/When/Then is used throughout. Several ACs are untestable or ambiguous (2.1-L1, 2-M2, 1.1-M2). |
| Completeness (D) | 2 | **FAIL** | S1.3 NFRs are "None recorded" despite a discovery performance requirement (1.3-H1). S2.2 effort is blank (2-H1). |
| Architecture compliance (E) | 3 | PASS (partial) | Guardrails file unavailable. Partially assessed; the background-job constraint is untraced (1.3-M2). |
| journey.js fixture hygiene (F) | 5 | N/A | Not in scope. |
| skills.js fixture hygiene (G) | 5 | N/A | Not in scope. |
| journeys.js fixture hygiene (H) | 5 | N/A | Not in scope. |

**Verdict: FAIL.** Scope integrity and Completeness are below threshold.

---

## VERDICT

**FAIL.** Two criteria score below 3. Blocking findings are X-H1 (missing 3-second export NFR), 1.3-H1 (missing 10-second generation NFR), and 2-H1 (blank effort). These must be resolved before /test-plan.

---

## Pipeline state

I cannot write `.github/pipeline-state.json`, `workspace/state.json`, `.github/pipeline-timings.jsonl`, or `workspace/capture-log.md` in this environment. The intended updates are:

- **S1.1:** `stage: "review"`, `reviewStatus: "has-findings"`, `highFindings: 0`, `health: "amber"`
- **S1.3:** `stage: "review"`, `reviewStatus: "has-findings"`, `highFindings: 1`, `health: "red"`
- **S2.1:** `stage: "review"`, `reviewStatus: "has-findings"`, `highFindings: 1`, `health: "red"`
- **S2.2:** `stage: "review"`, `reviewStatus: "has-findings"`, `highFindings: 1`, `health: "red"`
- **Guardrails:** Category E not fully assessed, so no guardrail entries written. Status should be recorded as `na` or left for a rerun.

Capture-log candidates (HIGH/MEDIUM with a reusable pattern): discovery performance NFRs not propagated to stories (X-H1, 1.3-H1); effort and NFR fields left blank at story drafting (2-H1).