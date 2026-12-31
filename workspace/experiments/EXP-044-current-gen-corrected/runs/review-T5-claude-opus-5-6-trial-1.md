# Review Report: Staff Report Export Tool, Run 1

**Date:** 2026-12-31 | **Scope:** all 5 stories, categories A–H

I can't read or write files here, so no review artefacts, pipeline state or timing records have been saved. Values to record are at the end. I assumed this is Run 1 because I can't check for earlier reviews.

## FINDINGS

### S1.1: Report column selector and filter interface

**1-H1 (HIGH, scope / architecture): AC2 gives line managers wider access than policy allows**
- **Lines:** "only columns for staff in their **direct report hierarchy** are available — no data for staff outside their **management chain** appears."
- **Problem:** Discovery scope item 4 and C2 limit line managers to "only their direct reports". A hierarchy or management chain includes indirect reports, so an implementation exposing them would pass AC2. It also contradicts S1.2 AC1. AC2 further confuses columns (fields) with rows (staff), leaving the line manager's column list undefined.
- **Action:** Replace AC2 with two ACs:
  - *Given an authenticated Line Manager opens the report builder, when they view the column selector, then exactly the role, department, start date and location columns are available.*
  - *Given an authenticated Line Manager with both direct and indirect reports, when they view the report preview, then only staff who report directly to them appear.*

**1-H2 (HIGH, AC quality): the role type filter has no AC**
- **Line:** "apply filters by department, **role type**, and date range"
- **Problem:** AC3 covers department and AC4 covers date range. Nothing covers role type, which is approved MVP scope (item 1), so it could be missed without failing a test. The rubric doesn't name this case. I rated it HIGH because a test plan built from these ACs would omit approved scope.
- **Action:** Add: *Given the user applies a role type filter, when a specific role type is selected, then only staff records with that role type appear in the report preview within 2 seconds.* Also add an AC for combined filters.

**1-L1 (LOW, AC quality): preview timing is loosely specified**
- **Line:** "appear in the report preview within 2 seconds" (AC3, AC4)
- **Problem:** The NFR says p95, but the ACs give no percentile, and neither states a dataset size.
- **Action:** Add "at p95 for datasets up to 50,000 rows", or the intended size.

**1-L2 (LOW, completeness): reports cannot identify anyone**
- **Line:** "exactly the role, department, start date and location columns"
- **Problem:** This matches discovery, but there is no name or staff ID. Coordinators may still need custom extracts, which would undermine M2.
- **Action:** Ask Ben Nguyen to confirm this is intended. Adding a field is a discovery change, not a story edit.

### S1.2: Role-based report access

**1-M1 (MEDIUM, AC quality): AC2 is false for filtered reports**
- **Line:** "when they generate **any report**, then it contains records for **all staff**."
- **Problem:** A department-filtered report should not contain all staff, so AC2 conflicts with S1.1 AC3.
- **Action:** Reword to: "when they generate a report with no filters applied, then it contains records for all staff."

**1-L3 (LOW, AC quality): role edge cases are missing**
- **Problem:** Nothing covers a line manager with no direct reports, or a user holding both roles.
- **Action:** Add an AC for each, or list them as out of scope.

### S1.3: Report generation engine

**1-M2 (MEDIUM, AC quality): no AC checks the report's contents**
- **Line:** "generate my configured report with all selected columns and applied filters"
- **Problem:** The ACs cover job status, notification, failure and speed. An incorrect report would pass all four.
- **Action:** Add an AC that the report contains exactly the selected columns and every record matching the filters, and no others.

**1-M3 (MEDIUM, AC quality): the timing requirements conflict**
- **Lines:** AC4: "from **job creation** to completion is ≤ 10 seconds at p95". NFR: a job must not "wait more than **30 seconds** before starting".
- **Problem:** AC4's clock includes queue time, so a job within the queue limit can miss the 10-second target.
- **Action:** Either measure the 10 seconds from job start and set a separate end-to-end target, or cut the queue allowance to fit within 10 seconds. Confirm which one discovery intended.

**1-M4 (MEDIUM, AC quality): AC1 describes implementation**
- **Line:** "then a **background job is created** and the coordinator sees a status indicator"
- **Action:** Keep only the observable result: the status indicator appears and the page remains usable. The background job is already in Architecture Constraints.

**1-L4 (LOW, AC quality): completion away from the page is undefined**
- **Line:** "when the coordinator is **on the report builder page**"
- **Action:** Add an AC for a coordinator who has left the page and returns.

**1-L5 (LOW, AC quality): failure reasons are open-ended**
- **Line:** "(e.g. timeout, data access error)"
- **Action:** List the failure types and the message for each. Also state what happens above 50,000 rows.

### S2.1: CSV export

**1-M5 (MEDIUM, AC quality): the 3-second target excludes file preparation**
- **Lines:** AC1: "is **prepared** for download". AC2: "Given the user clicks Download, **when the file is ready**, then the report downloads… within 3 seconds".
- **Problem:** Discovery requires export within 3 seconds, and the NFR requires the file to "complete and be available for download" in that time. AC2 starts timing only once the file is ready, so a slow export could pass. Its Given and When are also reversed.
- **Action:** Replace AC2 with: *Given a completed report of up to 50,000 rows, when the coordinator clicks Export to CSV, then the file is available for download within 3 seconds at p95.*

**1-L6 (LOW, AC quality): the BOM is untested and AC4 combines two checks**
- **Lines:** NFR: "BOM character must be included". AC4 covers both encoding and excluded columns.
- **Action:** Split AC4 and add the BOM to the encoding AC.

### S2.2: Scheduled report delivery

**1-M6 (MEDIUM, architecture): the recipient address is unrestricted**
- **Lines:** AC1: "a recipient email address". AC2: "sends it to the nominated email address".
- **Problem:** Staff data can go to anyone, including external addresses or people without report access, bypassing C2. I rated it MEDIUM because discovery approved a "nominated email address". It is still the most important MEDIUM finding.
- **Action:** Get a People Operations decision on permitted recipients, such as internal addresses only or entitled users only. Then add an AC for rejecting others.

**1-M7 (MEDIUM, AC quality): run-time access rules have no AC**
- **Line:** "Access level is **re-evaluated at each scheduled run time**"
- **Problem:** No AC covers an owner who changes role or leaves, so reports could continue after access ends. Field exclusion on scheduled runs is also untested.
- **Action:** Add an AC for an owner whose access has been reduced or removed, and one confirming excluded fields never appear in scheduled files.

**1-M8 (MEDIUM, completeness): schedules cannot be stopped or changed**
- **Line:** AC4: "all active schedules are **listed**"
- **Problem:** Editing, pausing and deleting are neither covered nor out of scope. As written, a recurring email of staff data has no off switch.
- **Action:** Add at least a delete or pause AC. Put anything deferred in out-of-scope.

**1-M9 (MEDIUM, AC quality): the run day is undefined**
- **Line:** "frequency (daily / weekly / monthly), **time of day**"
- **Problem:** Weekly and monthly schedules need a day, so the "next scheduled run time" in AC4 can't be determined.
- **Action:** Add day of week, day of month, time zone and short-month behaviour.

**1-L7 (LOW, AC quality): failure alerts may use the failed channel**
- **Line:** "email delivery failure… the coordinator receives a **notification email**"
- **Action:** Also show the failure in the schedule management screen, and make that the tested outcome if the relay is down.

### All stories

**1-L8 (LOW, traceability): metric references are broader than the linkage**
- **Line:** "(M1, M2)" on every story
- **Problem:** Each benefit linkage explains only one metric: M1 for S1.1, S1.3 and S2.1; M2 for S1.2 and S2.2.
- **Action:** Remove the unexplained metric or add its mechanism.

The propagation summary's "All constraints propagated to all stories" is not reliable: S1.1 misstates C2 in AC2 (1-H1), and S2.2 names C1 and C2 without testing them (1-M7).

### Categories E–H
- **E, architecture:** Every story has Architecture Constraints populated. I checked them against C1 and C2 only. The guardrails file and ADRs weren't included, so compliance with those is **not assessed**.
- **F, journey.js:** N/A, no matching file in scope.
- **G, skills.js:** N/A, no matching file in scope.
- **H, journeys.js:** N/A, no matching file in scope.

## SCORE

| Story | Traceability | Scope integrity | AC quality | Completeness | Result |
|---|---|---|---|---|---|
| S1.1 | 4 | **2** | **2** | 4 | **FAIL** |
| S1.2 | 4 | 5 | 3 | 4 | PASS |
| S1.3 | 4 | 5 | 3 | 5 | PASS |
| S2.1 | 4 | 5 | 3 | 5 | PASS |
| S2.2 | 4 | 4 | 3 | 3 | PASS |

- **Traceability:** References are present throughout; each story loses a point for 1-L8. I assumed the epic files and coverage matrix exist and are in order.
- **Scope integrity:** S1.1 fails on 1-H1. S2.2 loses a point for the open recipient question (1-M6).
- **AC quality:** S1.1 fails on 1-H1 and 1-H2. The others have at least three Given/When/Then ACs but need the MEDIUM fixes above.
- **Completeness:** S1.1 loses a point for 1-L2, S1.2 for unaddressed role cases (1-L3), and S2.2 two points for 1-M8.
- **Fixture hygiene (F–H):** 5 for every story, as N/A.

## VERDICT

**Review FAILED ❌ — Run 1:** S1.1 has two HIGH findings that must be resolved before it moves to /test-plan.

| Story | HIGH | MEDIUM | LOW* | Verdict |
|---|---|---|---|---|
| S1.1 | 2 | 0 | 2 | **FAIL, blocked** |
| S1.2 | 0 | 1 | 1 | PASS |
| S1.3 | 0 | 3 | 2 | PASS |
| S2.1 | 0 | 1 | 1 | PASS |
| S2.2 | 0 | 4 | 1 | PASS |

*Excludes 1-L8, which applies to all stories. **Total: 2 HIGH, 9 MEDIUM, 8 LOW.**

**Next steps**
1. Fix 1-H1 and 1-H2 using the replacement ACs above, then re-run /review on S1.1.
2. The other four stories can go to /test-plan if their MEDIUM findings are acknowledged in /decisions. I recommend fixing them first, especially 1-M5, 1-M6 and 1-M7.
3. Get People Operations decisions on permitted recipients (1-M6) and the missing staff identifier (1-L2).

## Pipeline state: not updated

Record these in `.github/pipeline-state.json`, with `stage: "review"` and a current `updatedAt` for each story:

| Story | reviewStatus | highFindings | health |
|---|---|---|---|
| S1.1 | has-findings | 2 | red |
| S1.2 | passed | 0 | amber |
| S1.3 | passed | 0 | amber |
| S2.1 | passed | 0 | amber |
| S2.2 | passed | 0 | amber |

These also remain outstanding:
- Save the per-story reports to `artefacts/2026-02-14-staff-report-export/review/[story-slug]-review-1.md`.
- Update `workspace/state.json`.
- Add the HIGH and MEDIUM patterns to `workspace/capture-log.md`.
- Complete the `guardrails[]` entries once Category E is checked against the guardrails file.
- Timing records: I captured no start times, so there are none to add.