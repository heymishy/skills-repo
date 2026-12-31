# Review: Staff Report Export Tool, Run 1

**Scope:** S1.1, S1.3, S2.1 and S2.2, all 8 categories. No earlier reviews were supplied, so I treated this as Run 1 with no diff.

**Not saved:** I have no file access here, so no report files or pipeline state were written. The content to save is at the end.

---

## S1.1: Report column selector and filter interface
Review date: 2026-12-31

### FINDINGS

**1-H1 (HIGH, C/E): AC2 gives Line Managers wider access than C2 allows.**
- **Lines:** AC2 says "only columns for staff in their **direct report hierarchy** are available — no data for staff outside their **management chain** appears." C2 says Line Managers "have access only to their **direct reports**."
- **Problem:** A hierarchy or chain includes indirect reports, so an implementation could pass AC2 and still breach the access policy. AC2 also applies a row restriction (which staff) to a column selector (which fields), so it can't be tested as written. The story's C2 constraint has the same row/column confusion.
- **Action:** Replace AC2 with: "Given an authenticated Line Manager has configured a report, when the preview displays, then it contains only records for staff whose direct manager is that user, and no indirect reports." If Line Managers also see fewer columns, add a separate AC listing them.

**1-M1 (MEDIUM, C): The role type filter has no AC.**
- **Lines:** The story promises filters "by department, role type, and date range", as does discovery scope item 1. AC3 covers department and AC4 covers date range.
- **Action:** Add a role type AC, plus one for filters used in combination.

**1-M2 (MEDIUM, B): The permitted columns are broader than discovery's export restriction.**
- **Lines:** AC1 offers "all staff data columns except salary, performance rating, and home address". Discovery out-of-scope restricts exports to "non-sensitive staff operational data (role, department, start date, location)".
- **Problem:** AC1 matches C1, but any other sensitive field in the schema would be selectable and then exportable. Discovery is itself inconsistent, as scope item 4 grants coordinators "all staff data fields".
- **Action:** People Operations should confirm the permitted fields. I recommend an explicit allowlist in AC1.

**1-L1 (LOW, A): Metric M2 is missing from the benefit linkage.**
- **Line:** "without requesting a custom extract from the platform team" describes M2, but only M1 is linked.
- **Action:** Add M2.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 4 | PASS | M1 mechanism is clear; M2 omitted |
| Scope integrity | 3 | PASS | Permitted fields need a decision |
| AC quality | 2 | **FAIL** | AC2 contradicts C2 and is untestable (1-H1); role type AC missing (1-M1) |
| Completeness | 4 | PASS | Fields populated; minor linkage gap |

### VERDICT
**FAIL ❌:** AC2 must be rewritten because it permits access beyond the approved policy.

---

## S1.3: Report generation engine
Review date: 2026-12-31

### FINDINGS

**1-H2 (HIGH, A/D): The discovery performance requirement has been dropped.**
- **Lines:** The NFRs say "None recorded." Discovery says "Report generation shall complete within 10 seconds for datasets up to 50,000 rows."
- **Problem:** This is the story that must deliver that requirement. As written, a job taking an hour would pass every AC. Running it as a background job doesn't remove the limit. "None recorded" also isn't the required "None — confirmed".
- **Action:** Add the NFR: "Report generation completes within 10 seconds for datasets up to 50,000 rows, measured from job creation to report available." Add a matching AC so it reaches the test plan.

**1-M3 (MEDIUM, C/E): No AC checks the contents of the generated report.**
- **Lines:** The story promises "an accurate, complete dataset", but AC1–AC3 cover only job status, notification and failure.
- **Problem:** A report with wrong rows or columns would pass. The query-layer rules for C1 and C2 are also untested.
- **Action:** Add ACs that:
  - the output contains exactly the selected columns and all matching records
  - excluded fields are absent from the query result
  - a Line Manager's report contains direct reports only

**1-M4 (MEDIUM, C): Completion is undefined if the coordinator leaves the page.**
- **Line:** AC2 applies only "when the coordinator is on the report builder page".
- **Action:** Add an AC for how a coordinator who has navigated away learns of completion and finds the report.

**1-M5 (MEDIUM, A): The benefit linkage describes the function, not the mechanism.**
- **Line:** "this is the generation step that produces the dataset the coordinator will review or export."
- **Action:** State how generation reduces the 40-minute baseline, for example by replacing manual spreadsheet extraction with a run of 10 seconds or less.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 2 | **FAIL** | "None recorded" omits discovery's 10-second requirement (1-H2) |
| Scope integrity | 4 | PASS | Async boundary is explicit; nothing out of scope is built |
| AC quality | 3 | PASS | Format is sound; output correctness is not covered |
| Completeness | 2 | **FAIL** | The NFR line "None recorded." is incorrect (1-H2) |

### VERDICT
**FAIL ❌:** The approved 10-second generation requirement is missing from the story responsible for it.

---

## S2.1: CSV export
Review date: 2026-12-31

### FINDINGS

**1-H3 (HIGH, A): The export NFR contradicts discovery.**
- **Lines:** The NFR says "CSV export must be available **within 5 minutes** of report generation completing." Discovery scope item 2 says "exported as CSV **within 3 seconds** for datasets up to 50,000 rows."
- **Problem:** The story allows 100 times the approved limit and drops the row count. A 5-minute export would also use up the whole M1 target of ≤ 5 minutes before any time spent building the report.
- **Action:** Replace with: "CSV export completes within 3 seconds of the export request for datasets up to 50,000 rows." Add a matching AC. If 5 minutes was intended, it needs an approved discovery change.

**1-M6 (MEDIUM, C): AC2 is not testable.**
- **Line:** "then the report downloads successfully."
- **Problem:** "Successfully" has no pass condition. The Given and When are also reversed: the file should be ready before the user clicks Download.
- **Action:** Replace with: "Given a CSV export is ready, when the coordinator clicks Download, then the browser receives a UTF-8 .csv file with a header row matching the selected columns and a row count equal to the generated report."

**1-M7 (MEDIUM, A): The benefit linkage has no mechanism.**
- **Line:** "the export step is the final action a coordinator takes before sharing or analysing the report."
- **Action:** Explain how export speed or format contributes to the M1 target.

**1-L2 (LOW, C): Export failure is not covered.**
- **Action:** Add an AC for the message and retry behaviour when CSV preparation fails.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 2 | **FAIL** | "within 5 minutes" contradicts discovery's 3 seconds (1-H3) |
| Scope integrity | 4 | PASS | CSV-only boundary is clear; permitted fields depend on 1-M2 |
| AC quality | 2 | **FAIL** | "downloads successfully" has no verifiable outcome (1-M6) |
| Completeness | 4 | PASS | All fields populated; the NFR value is wrong, not absent |

### VERDICT
**FAIL ❌:** The export time contradicts approved scope, and AC2 needs rewriting.

---

## S2.2: Scheduled report delivery
Review date: 2026-12-31

### FINDINGS

**1-M8 (MEDIUM, C): The schedule configuration is incomplete.**
- **Line:** AC1 configures "frequency (daily / weekly / monthly), time of day, and a recipient email address."
- **Problem:** There is no day of week for weekly runs, day of month for monthly runs, or time zone. No AC covers saving the schedule, though AC2 depends on it.
- **Action:** Add those settings, a rule for short months, and an AC for saving.

**1-M9 (MEDIUM, C/E): Access re-evaluation has no AC.**
- **Line:** C2 says "Access level is re-evaluated at each scheduled run time — not locked at definition creation time."
- **Problem:** Someone who changes role or leaves could keep triggering reports under their old access, and no AC would catch it.
- **Action:** Add ACs for reduced access and for a deactivated owner. Also add one confirming excluded fields are absent from scheduled output.

**1-M10 (MEDIUM, E): The recipient address is unrestricted.**
- **Line:** AC1 accepts "a recipient email address" with no validation.
- **Problem:** Staff data could go to an external address or to someone without access. Discovery permits a nominated address but doesn't say who qualifies.
- **Action:** Get a People Operations decision. I recommend internal addresses only, with an AC for rejecting others.

**1-M11 (MEDIUM, C): AC2 and the NFR set different standards.**
- **Lines:** AC2 requires delivery "within 5 minutes of the scheduled time" for every run. The NFR requires it "at p95".
- **Action:** Keep the functional outcome in AC2 and the p95 timing in the NFR.

**1-M12 (MEDIUM, C): There is no way to stop or change a schedule.**
- **Line:** AC4 only lists schedules on the "schedule management screen".
- **Problem:** A schedule with a wrong recipient would keep emailing staff data.
- **Action:** Add an AC for cancelling a schedule. Add editing, or name it as out of scope.

**1-L3 (LOW, D): Estimated effort is blank.**
- **Action:** Add an estimate.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 5 | PASS | Clear M2 mechanism, linked to scope item 3 |
| Scope integrity | 4 | PASS | Exclusions are explicit; recipient rule unresolved |
| AC quality | 3 | PASS | Good format and failure coverage; several gaps can be fixed by adding ACs |
| Completeness | 4 | PASS | Only the effort estimate is missing |

### VERDICT
**PASS ✅:** No HIGH findings. The five MEDIUM findings should be fixed or acknowledged in /decisions.

---

## Cross-story findings

**1-M13 (MEDIUM, A): Line Manager access has no clear owner, and S1.2 is missing.**
- **Problem:** Numbering jumps from S1.1 to S1.3 with no explanation. Discovery scope item 4 includes Line Manager access, but every story is written for an HR Coordinator.
- **Action:** Confirm whether S1.2 was removed or lost. Add a Line Manager access story, or assign that scope explicitly to existing stories.

**1-L4 (LOW, A): The constraint propagation summary overstates coverage.**
- **Line:** "All constraints propagated to all stories."
- **Problem:** The table omits both performance requirements, which is where 1-H2 and 1-H3 arose. Its ticks show that constraint text is present, not that ACs test it.
- **Action:** Add rows for 10-second generation and 3-second export, and cite the covering AC in each cell.

## Categories E–H

- **E, Architecture compliance:** I checked the stories against C1, C2 and their stated constraints. `architecture-guardrails.md` was not supplied, so named guardrails and ADRs were **not checked**.
- **F, journey.js fixtures:** N/A, no journey.js-touching file in scope. Score 5.
- **G, skills.js fixtures:** N/A, no skills.js-touching file in scope. Score 5.
- **H, journeys.js fixtures:** N/A, no journeys.js-touching file in scope. Score 5.

---

## Overall result

| Story | HIGH | MEDIUM | LOW | Verdict |
|---|---|---|---|---|
| S1.1 | 1 | 2 | 1 | FAIL |
| S1.3 | 1 | 3 | 0 | FAIL |
| S2.1 | 1 | 2 | 1 | FAIL |
| S2.2 | 0 | 5 | 1 | PASS |
| Cross-story | 0 | 1 | 1 | n/a |
| **Total** | **3** | **13** | **4** | **FAIL** |

> **Review FAILED ❌ — Run 1**
>
> 3 HIGH findings must be resolved before /test-plan.
>
> Oldest open finding: 1-H1 — S1.1 AC2 gives Line Managers wider access than C2 allows.

**Next step:** Fix 1-H1, 1-H2, 1-H3 and 1-M6, then re-run /review on S1.1, S1.3 and S2.1. 1-M6 is included because it leaves S2.1's AC quality score below the pass mark. S2.2 can go to /test-plan once its MEDIUM findings are fixed or acknowledged, but I recommend holding it because it reuses the generation and export behaviour in the failed stories.

**Decisions needed from People Operations:** permitted report fields (1-M2) and allowed schedule recipients (1-M10).

---

## Content to save

**Pipeline state: not updated.** Save each story section above to `artefacts/2026-02-14-staff-report-export/review/[story-slug]-review-1.md`, then apply these values to `.github/pipeline-state.json` and mirror them in `workspace/state.json`. Set `updatedAt` when writing.

| Story | stage | reviewStatus | highFindings | health |
|---|---|---|---|---|
| S1.1 | review | has-findings | 1 | red |
| S1.3 | review | has-findings | 1 | red |
| S2.1 | review | has-findings | 1 | red |
| S2.2 | review | passed | 0 | amber |

- **Guardrails:** Leave `guardrails[]` unchanged until Category E is run against the registry.
- **Timings:** No records were produced because start times were not captured.
- **Entry for `workspace/capture-log.md`** (source: agent-auto): "Constraint propagation tracked C1 and C2 but not discovery performance requirements. One was dropped (S1.3) and one contradicted (S2.1). Constraints were also marked as propagated without covering ACs. Findings: 1-H2, 1-H3, 1-M3, 1-M9, 1-L4."