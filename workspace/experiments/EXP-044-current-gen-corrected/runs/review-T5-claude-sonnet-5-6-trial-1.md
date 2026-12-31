# Review, Run 1: Staff Report Export Tool

Reviewing all 5 stories against all 8 categories (A–H), treating each as a first review. Review date: 2026-12-31.

---

## S1.1: Column selector and filter interface (`s1.1-column-selector-filter`)

### Findings

**1-H1 (HIGH): The role type filter has no AC.**
The story says "apply filters by department, role type, and date range", and discovery MVP item 1 requires all three. AC3 covers department and AC4 covers date range only.
*Action:* Add an AC for the role type filter, and one for combined filters.

**1-H2 (HIGH): Line Manager access is wider than constraint C2 allows.**
AC2 says "staff in their direct report **hierarchy**… outside their **management chain**". Both phrases can include indirect reports. Discovery C2 and S1.2 AC1 say direct reports only, so building to AC2 could expose skip-level staff data. AC2 also mixes up columns and rows ("only columns for staff…").
*Action:* Split into two ACs: which columns a Line Manager can select, and that preview rows contain direct reports only. Apply the same fix to Architecture Constraint C2.

**1-M1 (MEDIUM): No AC shows that selecting columns does anything.**
AC1 only lists which columns are "available for selection", and only for HR.
*Action:* Add an AC that the preview shows exactly the selected columns.

**1-L1 (LOW): The preview is not in discovery and has no scope note.**
AC3 and AC4 introduce a "report preview".
*Action:* Add a scope note or confirm it is part of the report builder.

**1-L2 (LOW): Filter behaviour is incomplete.**
AC4 does not say whether range boundaries are inclusive. There is no empty-result case. The "within 2 seconds" in AC3 and AC4 omits the p95 and dataset size.
*Action:* State all three.

### Score

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 5 | PASS | Epic, discovery, metric and mechanism are present |
| Scope integrity | 4 | PASS | Preview is unnoted |
| AC quality | 2 | **FAIL** | AC2 "direct report hierarchy… management chain"; no AC for "role type" |
| Completeness | 5 | PASS | All template fields are populated |

**Verdict: FAIL.** A required filter is untested and the access wording contradicts C2.

---

## S1.2: Role-based report access (`s1.2-role-based-access`)

### Findings

**1-M1 (MEDIUM): The 403 covers only the builder.**
AC3 says "when they request the report builder". Constraint C2 requires server-side enforcement, but no AC stops an unauthorised user calling generation directly.
*Action:* Extend AC3 to every report endpoint (preview, generate, view, export, schedule).

**1-M2 (MEDIUM): A user with both roles is undefined.**
AC1 and AC2 give conflicting results for an HR Coordinator who also manages staff.
*Action:* State which access level wins.

**1-M3 (MEDIUM): AC1 passes on an empty report.**
"Contains only their direct reports" does not require all of them.
*Action:* Say "all of, and only, their current direct reports", and cover a manager with none.

**1-L1 (LOW): "So that" does not connect to a metric by itself.**
"Without seeing data I am not entitled to" describes a control. Only the benefit linkage field names M2.
*Action:* Reword to include answering team questions without the platform team.

### Score

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 4 | PASS | Metric link sits only in the linkage field |
| Scope integrity | 5 | PASS | Within discovery, with a named exclusion |
| AC quality | 3 | PASS | Gaps can be fixed without reworking the story |
| Completeness | 5 | PASS | All template fields are populated |

**Verdict: PASS.** There are no HIGH findings, but the three MEDIUMs should be fixed or acknowledged in /decisions.

---

## S1.3: Report generation engine (`s1.3-report-generation`)

### Findings

**1-H1 (HIGH): No AC checks what the report contains.**
The story promises "all selected columns and applied filters" and "an accurate, complete dataset". AC1–AC4 test only job creation, notification, failure and timing. A job that returns wrong rows or a salary column would pass.
*Action:* Add ACs for selected columns only, filtered rows only and complete, excluded fields absent, and rows limited to the user's access.

**1-H2 (HIGH): The queue NFR conflicts with the 10-second target.**
AC4 measures "from job creation to completion is ≤ 10 seconds". The NFR allows a job to wait up to "30 seconds before starting".
*Action:* Either cut the queue wait so the total stays within 10 seconds, or have discovery's approvers agree that the 10 seconds excludes queueing.

**1-M1 (MEDIUM): p95 weakens the discovery requirement.**
Discovery says generation "shall complete within 10 seconds", with no percentile.
*Action:* Confirm p95 with the approvers and record it.

**1-M2 (MEDIUM): Notification is defined only for one page.**
AC2 applies "when the coordinator is on the report builder page". Navigating away is undefined.
*Action:* Say how the user finds a completed or failed job later.

**1-L1 (LOW): Failure reasons are open-ended.**
AC3 gives "e.g. timeout, data access error".
*Action:* List the failure categories.

### Score

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 5 | PASS | References and M1 mechanism are present |
| Scope integrity | 4 | PASS | Async, notification and retry are design detail beyond discovery |
| AC quality | 2 | **FAIL** | No AC for "all selected columns and applied filters"; "≤ 10 seconds" conflicts with "30 seconds before starting" |
| Completeness | 5 | PASS | All template fields are populated |

**Verdict: FAIL.** The core behaviour is untested and the timing targets conflict.

---

## S2.1: CSV export (`s2.1-csv-export`)

### Findings

**1-M1 (MEDIUM): AC2's timing can pass while export is slow.**
"Given the user clicks Download, when the file is ready… within 3 seconds" does not say when the clock starts. The NFR is clearer but uses p95, which discovery does not.
*Action:* Measure from the Export click to the file being available, and confirm p95.

**1-M2 (MEDIUM): Line Manager export is undefined.**
Every AC except AC3 is framed around the HR Coordinator, and AC3 does not name a role. Discovery does not limit export to HR.
*Action:* State whether managers can export, and add an AC either way.

**1-L1 (LOW): The BOM requirement is not in any AC.**
AC4 says "correctly encoded in UTF-8", while the NFR also requires a BOM.
*Action:* Add the BOM to AC4.

**1-L2 (LOW): Spreadsheet formula injection is not addressed.**
AC4 expects the file to be opened in a spreadsheet tool.
*Action:* Require neutralising text values that begin with `=`, `+`, `-` or `@`.

### Score

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 5 | PASS | References and M1 mechanism are present |
| Scope integrity | 5 | PASS | CSV only, with exclusions named |
| AC quality | 3 | PASS | Timing and role wording need tightening |
| Completeness | 5 | PASS | All template fields are populated |

**Verdict: PASS.** There are no HIGH findings.

---

## S2.2: Scheduled report delivery (`s2.2-scheduled-delivery`)

### Findings

**1-H1 (HIGH): Access re-evaluation has no AC.**
The constraint says "Access level is re-evaluated at each scheduled run time". Nothing tests it or says what happens. Staff data could keep being emailed after the owner loses their role.
*Action:* Add an AC: if the owner no longer has access at run time, nothing is sent, the schedule is disabled and the event is logged.

**1-H2 (HIGH): A schedule cannot be stopped or changed.**
AC4 lists "all active schedules", but no AC allows edit, pause or delete, and Out-of-scope does not exclude them.
*Action:* Add at least a delete or disable AC.

**1-M1 (MEDIUM): The recipient is unrestricted.**
AC1 accepts any "recipient email address", so staff data could be sent outside the organisation.
*Action:* Ben Nguyen and Christine Halliday should decide on a domain restriction.

**1-M2 (MEDIUM): Timing rules are missing.**
AC1 offers frequency and "time of day", with no weekday, day of month, time zone or daylight saving rule.
*Action:* Define them, including months without a 29th to 31st.

**1-M3 (MEDIUM): Date filters on recurring runs are undefined.**
AC2 reuses the "saved column and filter configuration", so a fixed date range never moves.
*Action:* State whether ranges are fixed or rolling.

**1-M4 (MEDIUM): Failure notice relies on the channel that may have failed.**
AC3 sends a "notification email" about an "email delivery failure".
*Action:* Also show the failure in the schedule screen.

**1-M5 (MEDIUM): Line Manager scheduling is contradictory.**
The constraint says definitions are "owned by the creating coordinator" and also discusses what "A line manager cannot create".
*Action:* State whether managers can schedule.

**1-L1 (LOW): The audit trail ACs cover failures only.**
The NFR retains "entries" without saying whether successful sends are logged.
*Action:* Log every run and recipient.

**1-L2 (LOW): A benefit claim has no evidence.**
"The most common category of recurring data extraction requests" is not supported by anything in the story.
*Action:* Cite the request data or soften the claim.

### Score

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 5 | PASS | References and M2 mechanism are present |
| Scope integrity | 4 | PASS | Within discovery; manager scheduling is ambiguous |
| AC quality | 2 | **FAIL** | No AC for "re-evaluated at each scheduled run time"; "all active schedules" can only be viewed |
| Completeness | 5 | PASS | All template fields are populated |

**Verdict: FAIL.** Recurring delivery of staff data lacks a tested access check and a way to stop it.

---

## Checks across all stories

- **Constraint summary:** "All constraints propagated" shows that constraints are mentioned, not that ACs test them. S1.3 and S2.2 have no AC for excluded fields. Do not rely on the ticks.
- **Question for Ben Nguyen:** the four permitted columns include no name or staff ID. Can coordinators use a report whose rows don't identify anyone? If not, discovery and S1.1 AC1 both need to change, which could affect M1.
- **Discovery wording:** "all staff data fields" for HR conflicts with C1's exclusions. The stories correctly follow C1, but discovery should be tidied.
- **Category E (architecture):** the guardrails and ADR contents were not provided, so compliance with them is **not assessed**. I checked the constraints against discovery only (see S1.1 1-H2 and S2.2 1-H1). No guardrail statuses are recorded.
- **Categories F, G, H (fixture hygiene):** N/A, as no story lists a touched file that uses `journey.js`, `skills.js` or `journeys.js`.

## Overall verdict

**Review FAILED ❌ (Run 1).** There are 6 HIGH findings. S1.1, S1.3 and S2.2 are blocked from /test-plan. S1.2 and S2.1 can proceed once their MEDIUMs are fixed or acknowledged.

The first open finding is S1.1 1-H1 (no role type filter AC). My recommended next step is to fix the six HIGHs through /definition and re-run /review.

## Not written: files and state

I have no file or command tools here, so **no review reports were saved, and pipeline state, timings and the capture log were not updated**.

- **Reports:** save each story section to `artefacts/2026-02-14-staff-report-export/review/[slug]-review-1.md`, including the review date.
- **`pipeline-state.json` and `workspace/state.json`:** set `stage: "review"` and `updatedAt` for each story, with these values:

| Story | reviewStatus | highFindings | health |
|---|---|---|---|
| S1.1 | has-findings | 2 | red |
| S1.2 | passed | 0 | amber |
| S1.3 | has-findings | 2 | red |
| S2.1 | passed | 0 | amber |
| S2.2 | has-findings | 2 | red |

- **`workspace/capture-log.md` (source: agent-auto):** "Constraints were listed in Architecture Constraints and ticked as propagated, but several had no AC testing them."