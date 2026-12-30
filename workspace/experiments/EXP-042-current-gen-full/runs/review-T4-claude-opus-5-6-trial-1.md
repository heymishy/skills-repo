# Review: Staff Report Export Tool, Run 1

**Scope:** S1.1, S1.3, S2.1 and S2.2, all 8 categories. No previous reviews were supplied, so I treated this as Run 1 with no diff.

**Result: 3 of 4 stories FAIL, with 5 HIGH findings.** S2.2 passes with MEDIUM findings to acknowledge.

**Not saved:** I have no file or command access in this run, so nothing has been written to disk. The report files, pipeline state and timing records are all outstanding (see the end).

---

## Feature-level findings

**1-M1 (MEDIUM): S1.2 is missing.** Numbering jumps from S1.1 to S1.3, and the propagation table skips it too. No story has a Line Manager persona, although discovery scope item 4 gives Line Managers access.
- **Action:** Restore S1.2, or record why it was removed and confirm which story owns Line Manager access.

**1-M2 (MEDIUM): The propagation summary gives false assurance.** "All constraints propagated to all stories" covers only C1 and C2. The two discovery performance requirements are not tracked: one is missing (1-H3) and one is contradicted (1-H5).
- **Action:** Add rows for 10-second generation and 3-second export.

---

## S1.1: Report column selector and filter interface

*Slug: `s1.1` | Review date: 2026-12-31*

### FINDINGS

**1-H1 (HIGH, scope/access): AC2 widens Line Manager access beyond C2.**
- **Line:** "only columns for staff in their **direct report hierarchy** are available — no data for staff outside their **management chain** appears."
- **Problem:** Discovery says "only their direct reports". A hierarchy or management chain includes indirect reports, so a correct build of AC2 could breach the access policy. AC2 also confuses columns (which fields) with rows (which staff).
- **Action:** Split it into two ACs:
  - *Given an authenticated Line Manager opens the column selector, when it loads, then it displays only the permitted columns.*
  - *Given a Line Manager previews a report, when the preview loads, then it contains only staff whose direct manager is that user, and excludes indirect reports.*

**1-H2 (HIGH, scope): AC1 exposes fields that discovery puts out of scope.**
- **Line:** "all staff data columns except salary, performance rating, and home address are available for selection."
- **Problem:** Discovery limits exports to "non-sensitive staff operational data (role, department, start date, location)". Under AC1, any other sensitive field in the schema, such as date of birth or bank details if held, would be selectable.
- **Action:** Replace the exclusion list with an explicit list of allowed columns.
- **Decision needed:** Discovery is itself inconsistent, because scope item 4 says coordinators can access "all staff data fields". Ben Nguyen should confirm the list, including whether staff name is allowed.

**1-M3 (MEDIUM, AC coverage): The role type filter has no AC.** The user story promises "department, role type, and date range", but only department and date range are covered.
- **Action:** Add a role type AC, plus one for combined filters.

**1-M4 (MEDIUM, AC coverage): C1 is not tested for every role or below the UI.** The constraint covers "any user role" at the data model layer. AC1 tests only the HR Coordinator's selector.
- **Action:** Add an AC that a request for an excluded field is rejected for both roles.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 4 | PASS | Links to M1 with a real mechanism |
| Scope integrity | 2 | **FAIL** | AC2 "direct report hierarchy" and AC1 "all staff data columns except…" both exceed discovery |
| AC quality | 3 | PASS | Given/When/Then format, but with coverage gaps |
| Completeness | 4 | PASS | All fields populated |

### VERDICT: FAIL ❌
Two ACs permit data access beyond what discovery approved.

---

## S1.3: Report generation engine

*Slug: `s1.3` | Review date: 2026-12-31*

### FINDINGS

**1-H3 (HIGH, completeness): The discovery performance requirement was dropped.**
- **Line:** "NFRs: None recorded."
- **Problem:** Discovery requires that "Report generation shall complete within 10 seconds for datasets up to 50,000 rows." This is the story that should carry it. I rated this above the usual MEDIUM for blank NFRs because an approved requirement has been lost.
- **Action:** Add the NFR: *Report generation completes within 10 seconds for datasets up to 50,000 rows, measured from clicking Generate to the report being available.* Including queue time matters because generation is asynchronous.

**1-H4 (HIGH, AC quality): No AC checks the generated report's contents.**
- **Lines:** The story promises "an accurate, complete dataset". AC1 to AC3 cover only the status indicator, success notification and failure handling.
- **Problem:** Every AC could pass while the report has wrong rows, excluded fields or staff outside the user's access. C1 and C2 are stated but never tested. I rated this HIGH because the story's core output is unverified.
- **Action:** Add ACs for:
  - The report contains exactly the selected columns and all rows matching the filters.
  - Excluded fields are absent from the generated dataset.
  - A Line Manager's report contains direct reports only.

**1-M5 (MEDIUM, AC gap): Users who leave the page have no defined notification.** AC2 applies only "when the coordinator is on the report builder page", which undercuts the purpose of a background job.
- **Action:** Add an AC for a user who leaves and returns, and name the notification channel.

**1-M6 (MEDIUM, AC quality): AC1 describes implementation.** "A background job is created" is not observable to the user.
- **Action:** Keep the visible status indicator in the AC and leave the job pattern in Architecture Constraints.

**1-L1 (LOW, traceability): The benefit link is thin.** It says this step produces the dataset, but not how generation time contributes to the 5-minute M1 target.
- **Action:** State generation's share of the 5 minutes.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 3 | PASS | M1 is named, but the mechanism is thin |
| Scope integrity | 4 | PASS | No excluded behaviour; async choice is explicit |
| AC quality | 2 | **FAIL** | AC1 to AC3 never test the "accurate, complete dataset" |
| Completeness | 2 | **FAIL** | "None recorded" omits the 10-second requirement |

### VERDICT: FAIL ❌
The story omits its approved performance target and never verifies its main output.

---

## S2.1: CSV export

*Slug: `s2.1` | Review date: 2026-12-31*

### FINDINGS

**1-H5 (HIGH, traceability): The export NFR contradicts discovery.**
- **Line:** "CSV export must be available within **5 minutes** of report generation completing."
- **Problem:** Discovery requires CSV export "within **3 seconds** for datasets up to 50,000 rows". The NFR is 100 times slower and has no dataset size. It would also use the entire 5-minute M1 target on export alone.
- **Action:** Replace it with: *CSV export completes within 3 seconds of the export request for datasets up to 50,000 rows.* If 3 seconds is not feasible, take that back to the discovery approvers rather than relaxing it here.

**1-M7 (MEDIUM, AC quality): AC2 is not testable.**
- **Line:** "then the report downloads successfully."
- **Problem:** "Successfully" has no pass condition. Nothing checks the file's format, completeness or encoding.
- **Action:** Rewrite as: *Given a prepared export, when the user clicks Download, then a UTF-8 .csv file is downloaded with a header row matching the selected columns and a row count equal to the generated report.*

**1-M8 (MEDIUM, AC coverage): Server-side exclusion is not directly tested.** C1 requires exclusion "regardless of what was selected", but AC1 follows only the normal UI path.
- **Action:** Add an AC for a tampered request that includes an excluded field.

**1-L2 (LOW, AC gap): Export failure has no AC.**
- **Action:** Define the message and retry behaviour.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 2 | **FAIL** | "within 5 minutes" contradicts discovery's "within 3 seconds" |
| Scope integrity | 4 | PASS | CSV only, with clear exclusions |
| AC quality | 3 | PASS | AC2 needs rewriting; AC3 is strong |
| Completeness | 4 | PASS | All fields populated |

### VERDICT: FAIL ❌
The performance target contradicts the approved requirement and puts M1 at risk.

---

## S2.2: Scheduled report delivery

*Slug: `s2.2` | Review date: 2026-12-31*

### FINDINGS

**1-M9 (MEDIUM, access control): Any email address can receive staff data.**
- **Line:** AC1 allows "a recipient email address" with no restriction.
- **Problem:** Access is checked for the schedule's owner, not its recipient. Reports could go to an unauthorised colleague or an external address. Discovery approved a "nominated email address", so this is an unresolved risk rather than a scope breach.
- **Action:** Ask Ben Nguyen for a recipient rule. I recommend internal addresses only, with an AC for rejecting others.

**1-M10 (MEDIUM, AC coverage): Access re-evaluation has no AC.** C2 says access is "re-evaluated at each scheduled run time", but nothing tests a changed role, changed direct reports or a departed owner.
- **Action:** Add ACs for reduced access and for a deactivated owner.

**1-M11 (MEDIUM, AC gap): Schedules cannot be changed or stopped.** AC4 only lists them, so an unwanted or misdirected delivery would continue indefinitely.
- **Action:** Add ACs for edit and cancel, or explicitly exclude them and name an interim way to stop a schedule.

**1-L3 (LOW, completeness): Estimated effort is blank.**
- **Action:** Add an estimate before planning.

**1-L4 (LOW, consistency): Delivery targets differ.** AC2 requires delivery within 5 minutes every time, while the NFR says "at p95".
- **Action:** Use one standard in both places.

**1-L5 (LOW, traceability): The M2 claim has no evidence.** Scheduled reports are said to remove "the most common category" of requests, with no source.
- **Action:** Cite platform team request data or soften the claim.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 4 | PASS | Clear M2 link; one unsupported claim |
| Scope integrity | 4 | PASS | Matches discovery scope item 3 |
| AC quality | 3 | PASS | Testable, but access and schedule control have gaps |
| Completeness | 3 | PASS | Effort is blank; recipient rule is missing |

### VERDICT: PASS ✅
There are no HIGH findings, but 1-M9 to 1-M11 must be acknowledged in /decisions if you proceed without fixing them.

---

## Categories E to H (all stories)

| Category | Result |
|---|---|
| E: Architecture | **Partial.** Architecture Constraints are populated in all four stories. The guardrails file was not supplied, so I could not check ADRs, patterns or anti-patterns, and I am not marking any guardrail as met. |
| F: journey.js fixtures | N/A: no journey.js-touching file in scope. Score 5. |
| G: skills.js fixtures | N/A: no skills.js-touching file in scope. Score 5. |
| H: journeys.js fixtures | N/A: no journeys.js-touching file in scope. Score 5. |

---

## Overall outcome: Review FAILED ❌, Run 1

| Story | HIGH | MEDIUM | LOW | Verdict | Next step |
|---|---|---|---|---|---|
| S1.1 | 2 | 2 | 0 | FAIL | Blocked from /test-plan |
| S1.3 | 2 | 2 | 1 | FAIL | Blocked from /test-plan |
| S2.1 | 1 | 2 | 1 | FAIL | Blocked from /test-plan |
| S2.2 | 0 | 3 | 3 | PASS | Eligible once MEDIUMs are acknowledged |
| Feature-level | 0 | 2 | 0 | n/a | Resolve before re-review |

**Recommended order:**
1. Get Ben Nguyen's decisions on allowed columns (1-H2) and email recipients (1-M9).
2. Correct Line Manager access (1-H1).
3. Restore the 10-second and 3-second targets (1-H3, 1-H5).
4. Add the report content ACs (1-H4).
5. Resolve the missing S1.2, then re-run /review on the failed stories.

I recommend holding S2.2's test plan until S1.3 is fixed, because scheduled runs depend on report generation.

---

## Outstanding writes

**Pipeline state has not been updated.** These still need to be done:

- **Review reports:** Save each story section to `artefacts/2026-02-14-staff-report-export/review/[story-slug]-review-1.md`.
- **Story state:** Apply these values in `.github/pipeline-state.json`, set `updatedAt` at write time, and update `workspace/state.json` to match:

```json
[
  { "slug": "s1.1", "stage": "review", "reviewStatus": "has-findings", "highFindings": 2, "health": "red" },
  { "slug": "s1.3", "stage": "review", "reviewStatus": "has-findings", "highFindings": 2, "health": "red" },
  { "slug": "s2.1", "stage": "review", "reviewStatus": "has-findings", "highFindings": 1, "health": "red" },
  { "slug": "s2.2", "stage": "review", "reviewStatus": "passed", "highFindings": 0, "health": "amber" }
]
```

- **Guardrails:** Leave `guardrails[]` unchanged until Category E is completed against the real file.
- **Timings:** No start times were captured, so do not backfill invented values.
- **Capture log:** Add this to `workspace/capture-log.md` (source: agent-auto): *Discovery performance requirements were lost or altered in the stories because the propagation table tracked only numbered constraints (1-M2, 1-H3, 1-H5).*