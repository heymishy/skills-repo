**Review — Run 1 (no prior review artefacts found)**

Reviewed S1.1, S1.3, S2.1, and S2.2 against Categories A–H. Four cross-cutting HIGH findings (1-H1 to 1-H6) apply across the bundle, so all four stories FAIL.

**Assumptions and limits**
- The architecture guardrails file was not supplied. Per the run conditions it is treated as present and passed, so Category E was **not evaluated against guardrail content**. Each story's Architecture Constraints field is populated, which is the only Category E check I could make.
- The benefit coverage matrix and the epic artefact were not supplied. Metric existence is checked against the benefit metric text only.
- This environment has no file-write tool. The per-story artefacts, `pipeline-state.json`, `workspace/state.json`, and the timing log were **not written**. Intended paths and state values are listed at the end.

---

## FINDINGS

### Bundle-level (apply to all stories)

**1-H1 — HIGH — Category B (Scope)** — affects S1.1 AC1, S1.3 C1, S2.1 AC1, S2.2 C1
> "all staff data columns except salary, performance rating, and home address are available for selection"

Discovery limits exports to non-sensitive operational data (role, department, start date, location) and places PII beyond HR-administration need out of scope. An exclusion list lets every other staff field in the schema be selected, generated, exported, and emailed on a schedule.
**Action:** Replace the exclusion list with an allowlist: role, department, start date, location. Any further field needs a scope note approved by Ben Nguyen and Christine Halliday. Enforce the allowlist at the data-model layer.

**1-H4 — HIGH — Category D (Completeness)** — bundle
> Discovery MVP item 4: "Access control: report access is role-gated…"

No story has a Line Manager as its persona, and no story delivers role-gated access as a capability. Access appears only as constraints, so the Line Manager's ability to see reports for direct reports is not deliverable from any story.
**Action:** Add a story with a Line Manager persona (for example, "Line Manager views a staff report for direct reports"), or map MVP item 4 explicitly to ACs in S1.1 and S1.3.

### S1.1 — Report column selector and filter interface

**1-H2 — HIGH — Category A/B (Traceability, Scope)**
> C2: "Line Managers see only columns for their direct reports"
> AC2: "only columns for staff in their direct report hierarchy are available"

Discovery C2 restricts Line Managers to records of their direct reports. This story restricts columns instead, which is a different constraint. "Hierarchy" also implies indirect reports, which is wider than "direct reports". The constraint propagation table's ✓ for C2 is therefore not satisfied as written.
**Action:** Restate as record scoping, for example "only staff records where the Line Manager is the direct manager of the record". Keep column visibility governed by the allowlist in 1-H1.

**1-M2 — MEDIUM — Category B** — out-of-scope list
> "Saved filter templates, shared report definitions between coordinators — Phase 2."

S2.2 requires saving a report definition (discovery MVP item 3) and uses "the saved column and filter configuration". The boundary between a saved report definition and a saved filter template is undefined.
**Action:** Define the boundary explicitly in both stories.

**1-M3 — MEDIUM — Category C/D (AC quality, Completeness)**
Discovery MVP item 1 requires filtering by role type. No AC covers role-type filtering. No AC covers column selection persisting into a generated report.
**Action:** Add ACs for role-type filtering and for selected columns appearing in the generated output.

**1-L1 — LOW — Category C**
> AC3/AC4: "within 2 seconds"
> NFR: "…within 2 seconds… at p95"

The ACs omit p95 while the NFR includes it.
**Action:** Harmonise.

### S1.3 — Report generation engine

**1-H3 — HIGH — Category C (AC quality)**
> AC4: "the elapsed time from job creation to completion is ≤ 10 seconds at p95"
> NFR: "Background job queue depth must not cause a generation job to wait more than 30 seconds before starting."

AC4 includes queue wait, but the NFR permits up to 30 seconds of queue wait. A compliant system can therefore fail AC4. Discovery requires 10 seconds for generation.
**Action:** Measure AC4 from job start to completion, and set queue wait as a separate SLA. Confirm with the discovery owner which interval the 10 seconds covers.

**1-H5 — HIGH — Category C (AC quality, constraint verification)**
> C2: "Report generation query must be scoped to the authenticated user's data access level at query time."

No AC verifies this. Nothing tests that a Line Manager's generated report excludes non-direct-report records, or that an unauthorised request is refused.
**Action:** Add an AC: given a Line Manager generates a report with no department filter, then the output contains only their direct reports. Add a denial AC for an unauthorised scope.

**1-M5 — MEDIUM — Category C (AC quality)**
> AC2: "when the coordinator is on the report builder page, then a success notification appears"

This makes the notification conditional on page presence. The architecture note requires the coordinator to "receive a notification when generation is complete", which implies delivery regardless of location.
**Action:** Specify a persistent notification that does not depend on the coordinator remaining on the page.

**1-M6 — MEDIUM — Category C (AC quality)**
> AC3: "the error message describes the failure reason (e.g. timeout, data access error)"

"e.g." makes the set of failure reasons open-ended, so the AC cannot be tested exhaustively.
**Action:** Enumerate the failure reasons.

**1-L3 — LOW — Category B** — discovery out-of-scope: real-time streaming. The discovery requires exports to reflect a snapshot taken at generation time, but no AC states this.
**Action:** Add an AC that the output reflects data at the moment of generation.

### S2.1 — CSV export

No story-specific HIGH beyond inherited **1-H1**.

**1-L2 — LOW — Category C (AC quality)**
> AC4: "all text fields are correctly encoded in UTF-8… regardless of the column selector state"

"Correctly encoded" is not measurable. "Regardless of the column selector state" cannot be triggered through the UI, since the selector excludes these fields, so the test method is undefined.
**Action:** Specify a test: non-ASCII names round-trip intact, the BOM is present, and the restricted-field check is run with a crafted request.

**1-L9 — LOW — Category C** — AC2: "Given the user clicks Download…then… downloads… within 3 seconds." The start point of the 3-second interval is undefined (Export click or Download click).
**Action:** Define the start point.

### S2.2 — Scheduled report delivery

**1-H6 — HIGH — Category C (AC quality, constraint verification)**
> C2: "Access level is re-evaluated at each scheduled run time — not locked at definition creation time."

No AC covers creation-time refusal for out-of-scope data, or run-time re-evaluation. If access is revoked, nothing defines whether the scheduled run delivers data.
**Action:** Add ACs for (a) a Line Manager creating a schedule for out-of-scope data is refused, and (b) a scheduled run after access is revoked delivers no data and notifies the owner.

**1-M7 — MEDIUM — Category B (Scope)**
> NFR: "Schedule audit trail must retain entries for a minimum of 90 days."

The audit trail and retention period are not in discovery and have no approved scope note.
**Action:** Add a scope note approved by the discovery owners, or remove the requirement.

**1-M8 — MEDIUM — Category B (Scope)**
> AC1: "a recipient email address"

Recipients are unrestricted. A coordinator can send all permitted staff data to any external address. Discovery says "a nominated email address" but does not address exposure.
**Action:** Decide and document a recipient policy (for example, internal domains only) with the discovery owners.

**1-M9 — MEDIUM — Category C (AC quality)**
> AC3: "the coordinator receives a notification email describing the failure within 10 minutes"

AC3 covers "email delivery failure", but the notification itself uses the same internal SMTP relay. If the relay is the failing component, the AC cannot be satisfied.
**Action:** Add a fallback notification channel (for example, in-app) for delivery failures.

**1-M10 — MEDIUM — Category C (AC quality)**
> AC2: "exports it as CSV, and sends it… within 5 minutes"

Attachment size is unspecified. A 50,000-row CSV may exceed the relay's attachment limit, and the 5-minute AC is then untestable at the upper bound.
**Action:** Define a maximum attachment size and a fallback (for example, a secure link) above it.

**1-L6 — LOW — Category D** — AC4 does not define paused or deleted schedule states or the allowed "last run status" values.

**1-L7 — LOW — Category D** — the 90-day audit retention NFR has no AC.

### Cross-cutting LOW and MEDIUM

**1-M1 — MEDIUM — Category A (Traceability)** — all stories. No story references its parent epic, discovery artefact, or benefit-metric artefact. Artefact references appear only in the bundle header.
**Action:** Add artefact references to each story header.

**1-M4 — MEDIUM — Category D (Completeness)** — the numbering jumps from S1.1 to S1.3.
**Action:** Confirm S1.2 was removed intentionally, or restore it.

**1-L4 — LOW — Category A** — discovery constraints C1/C2 and story constraints C1/C2 share labels.
**Action:** Rename, for example DC1/SC1.

**1-L5 — LOW — Category A** — S2.1's benefit linkage ("the export step is the final action") does not state how export affects the M1 time measure.
**Action:** Restate the mechanism or accept as-is.

**1-L8 — LOW — Category A** — the benefit coverage matrix was not supplied, so metric-matrix presence is unverified.

---

## SCORE

**S1.1 — Column selector and filter interface**

| Criterion | Score | Notes |
|---|---|---|
| Traceability | 2 | Line "C2: Line Managers see only columns…" (1-H2) does not match discovery C2 |
| Scope integrity | 2 | Line "all staff data columns except…" (1-H1); out-of-scope boundary unclear (1-M2) |
| AC quality | 3 | Missing role-type and column-selection ACs (1-M3) |
| Completeness | 3 | Role-type filter has no AC (1-M3) |

**S1.3 — Report generation engine**

| Criterion | Score | Notes |
|---|---|---|
| Traceability | 4 | No artefact references (1-M1) |
| Scope integrity | 3 | Inherits 1-H1; snapshot semantics unstated (1-L3) |
| AC quality | 2 | Line "elapsed time from job creation to completion is ≤ 10 seconds" conflicts with a 30-second queue-wait NFR (1-H3); C2 has no verifying AC (1-H5); "(e.g. timeout…)" is non-exhaustive (1-M6); on-page notification (1-M5) |
| Completeness | 4 | Minor |

**S2.1 — CSV export**

| Criterion | Score | Notes |
|---|---|---|
| Traceability | 4 | Minor (1-M1, 1-L5) |
| Scope integrity | 3 | Inherits 1-H1 |
| AC quality | 3 | "correctly encoded" not measurable (1-L2); timing start point (1-L9) |
| Completeness | 4 | Minor |

**S2.2 — Scheduled report delivery**

| Criterion | Score | Notes |
|---|---|---|
| Traceability | 4 | Minor (1-M1) |
| Scope integrity | 3 | Audit-trail scope addition (1-M7); unrestricted recipients (1-M8) |
| AC quality | 2 | Line "Access level is re-evaluated at each scheduled run time" has no AC (1-H6); failure notification depends on the failing relay (1-M9); attachment limit unspecified (1-M10) |
| Completeness | 3 | Undefined schedule states (1-L6); retention NFR without AC (1-L7) |

**Category E (architecture):** not evaluated against guardrail content (file not supplied). The Architecture Constraints field is populated in all four stories.

**Categories F, G, H:** N/A. No test files are in scope.

---

## VERDICT

**S1.1 — FAIL.** Traceability (2) and Scope integrity (2) are below threshold. Blocking: 1-H1, 1-H2, 1-H4.

**S1.3 — FAIL.** AC quality (2) is below threshold. Blocking: 1-H1, 1-H3, 1-H4, 1-H5.

**S2.1 — FAIL.** All criteria score 3 or above, but 1-H1 is a HIGH finding and blocks progression to /test-plan. Blocking: 1-H1, 1-H4.

**S2.2 — FAIL.** AC quality (2) is below threshold. Blocking: 1-H1, 1-H4, 1-H6.

**Total: 6 distinct HIGH findings** (1-H1 to 1-H6), 1-H1 and 1-H4 are cross-cutting. **Oldest open finding:** 1-H1 — the export and column allowlist is not defined.

**Fix guidance (in lieu of a follow-up question):**
1. **1-H1:** Replace the exclusion list with an allowlist of role, department, start date, and location in S1.1 AC1, S1.3 C1, S2.1 AC1, and S2.2 C1. Get written approval from Ben Nguyen and Christine Halliday for any further field.
2. **1-H2:** Rewrite S1.1 C2 and AC2 as record-level scoping to direct reports.
3. **1-H3:** Move queue wait out of the S1.3 AC4 timing, or revise the queue SLA so the combined budget fits 10 seconds.
4. **1-H4:** Add a Line Manager story or map discovery MVP item 4 to ACs.
5. **1-H5 and 1-H6:** Add scoping and re-evaluation ACs in S1.3 and S2.2 as described above.

Re-run /review after these changes.

---

## State update (not performed)

This environment cannot write files. The following updates are required and should be applied:

- **`pipeline-state.json`:** set `reviewStatus: "has-findings"` and `health: "red"` for all four stories. Set `highFindings` to S1.1: 3, S1.3: 4, S2.1: 2, S2.2: 3 (each includes the cross-cutting 1-H1 and 1-H4).
- **Guardrails array:** not updated, because Category E was not evaluated.
- **Artefacts to write:** `artefacts/staff-report-export/review/s1-1-column-filter-interface-review-1.md`, `s1-3-report-generation-engine-review-1.md`, `s2-1-csv-export-review-1.md`, `s2-2-scheduled-report-delivery-review-1.md`.
- **Timing log:** not appended.
- **Capture log:** HIGH and MEDIUM findings for `workspace/capture-log.md`, source `agent-auto`.