# Review, Run 1: Staff Report Export Tool (S1.1, S1.3, S2.1, S2.2)

**Result: all four stories FAIL, with 8 HIGH, 8 MEDIUM and 5 LOW findings.** None should proceed to /test-plan.

Review date: 2026-12-31. I reviewed all four stories, treating this as the first run.

## FINDINGS

### Across stories

**1-H1 (HIGH, all four stories): Field exclusion is weaker than discovery requires**
- S1.1 AC1 says "all staff data columns except salary, performance rating, and home address are available".
- Discovery says exports are "restricted to non-sensitive staff operational data (role, department, start date, location)".
- Blocking only three fields would expose any other personal data in the schema, such as date of birth, personal phone or emergency contacts.
- **Action:** Define an approved allowlist of fields, apply it to all four stories and add a negative AC. I recommend starting with role, department, start date and location. Any addition, including staff name or ID, needs approval from the discovery approvers.

**1-M1 (MEDIUM, all): Traceability is incomplete at story level**
- No story itself references its discovery or benefit-metric artefact.
- No "So that" clause names M1 or M2. S1.3's "ready for review or export" and S2.1's "share it with stakeholders" describe features.
- **Action:** Add the references to each story and tie each "So that" to M1 or M2.

**1-M2 (MEDIUM, set): There are gaps in story coverage**
- Numbering jumps from S1.1 to S1.3.
- S2.1 AC1 ("opens a completed report") and S2.2 AC1 ("views a completed report") depend on a report view that no story delivers.
- Line Manager access has no user story of its own.
- **Action:** Confirm whether S1.2 is missing. Add or assign the report view and the Line Manager journey.

**1-M3 (MEDIUM, set): The constraint propagation summary overstates coverage**
- It says "All constraints propagated to all stories".
- S1.3 and S2.2 mention C1 and C2 under Architecture Constraints, but no AC tests either one.
- **Action:** Mark a constraint ✓ only where an AC verifies it.

**1-L1 (LOW, set):** No benefit coverage matrix is included. **Action:** Add or link one.

---

### S1.1: Column selector and filters

**Findings** (also 1-H1, 1-M1)

**1-H2 (HIGH): Line Manager access is widened and garbled**
- AC2 says "direct report **hierarchy**" and "management chain", which would include indirect reports. Discovery and C2 say direct reports only.
- "Only columns for staff" also confuses column visibility with row access.
- **Action:** Rewrite as: "Given a Line Manager, when the preview loads, then it contains only rows for their direct reports; indirect reports do not appear." Specify the permitted columns separately.

**1-H3 (HIGH): The role type filter has no AC**
- The story promises filters "by department, role type, and date range", but ACs cover only department (AC3) and date range (AC4).
- **Action:** Add a role type AC and one for combined filters.

**1-M4 (MEDIUM): The "report preview" is undefined**
- AC3, AC4 and an NFR depend on it, but neither discovery scope nor any story defines it.
- **Action:** Add an AC defining the preview, or record it as a scope addition with approval.

**1-L2 (LOW):** Date range boundaries (inclusive or exclusive) and empty results are unspecified. **Action:** Add ACs for both.

**Score**

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 3 | PASS | M1 mechanism is stated; references are missing (1-M1) |
| Scope integrity | 2 | FAIL | "all staff data columns except…" (1-H1); "direct report hierarchy" (1-H2) |
| AC quality | 2 | FAIL | AC2 tests the wrong boundary (1-H2); no role type AC (1-H3) |
| Completeness | 4 | PASS | Template fields are populated |

**Verdict: FAIL.** Two criteria are below threshold.

---

### S1.3: Report generation engine

**Findings** (also 1-H1, 1-M1, 1-M2)

**1-H4 (HIGH): The discovery performance requirement is missing**
- The story says "NFRs: None recorded".
- Discovery requires generation "within 10 seconds for datasets up to 50,000 rows".
- "None recorded" is also not a confirmed "None".
- **Action:** Add the 10-second, 50,000-row NFR, measured from clicking Generate to the report being available.

**1-H5 (HIGH): No AC checks what is generated**
- The story promises "an accurate, complete dataset", but AC1–AC3 cover only job status, success and failure.
- A report with the wrong rows, ignored filters or salary data would pass.
- **Action:** Add ACs for selected columns, applied filters, excluded fields and Line Manager row scoping.

**1-M5 (MEDIUM): Async design is fixed without a source, and notification is incomplete**
- "Report generation runs as a background job" and AC1's "a background job is created" prescribe implementation. Discovery does not ask for this.
- AC2 covers only the case where "the coordinator is on the report builder page".
- **Action:** Describe the observable status behaviour, record the async choice as an architecture decision, and define what happens if the user has left the page.

**Score**

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 3 | PASS | M1 linkage is present; "So that" names no metric |
| Scope integrity | 2 | FAIL | "must exclude salary, performance rating, and home address" (1-H1) |
| AC quality | 2 | FAIL | No AC for output correctness or access (1-H5) |
| Completeness | 2 | FAIL | "None recorded" drops a required NFR (1-H4) |

**Verdict: FAIL.** Three criteria are below threshold.

---

### S2.1: CSV export

**Findings** (also 1-H1, 1-M1, 1-M2)

**1-H6 (HIGH): The export time contradicts discovery**
- The NFR says "available within 5 minutes of report generation completing".
- Discovery scope item 2 says CSV export "within 3 seconds for datasets up to 50,000 rows".
- Five minutes is 100 times longer, and on its own would use up M1's whole 5-minute target.
- **Action:** Replace with the 3-second, 50,000-row requirement. Ask the approvers to confirm how it relates to the 10-second generation requirement, which discovery also attributes to scope item 2.

**1-M6 (MEDIUM): The download ACs are not properly testable**
- AC1 says the file "is prepared for download".
- AC2 says "the report downloads successfully", which defines no observable result.
- **Action:** Merge them and state the expected file contents, columns, row count and encoding.

**1-L3 (LOW):** CSV formula injection and loss of access between generation and export are not covered. **Action:** Add ACs to neutralise formula-like cell values and to re-check access at export.

**Score**

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 3 | PASS | M1 linkage is present; "So that" names no metric |
| Scope integrity | 2 | FAIL | "must not contain salary, performance rating, or home address columns" (1-H1) |
| AC quality | 2 | FAIL | "downloads successfully" (1-M6) |
| Completeness | 4 | PASS | Fields are populated; the NFR value is wrong (1-H6) |

**Verdict: FAIL.** Two criteria are below threshold.

---

### S2.2: Scheduled report delivery

**Findings** (also 1-H1, 1-M1, 1-M2)

**1-H7 (HIGH): Staff data can be emailed to anyone**
- AC1 accepts "a recipient email address" with no restriction.
- This lets data bypass C2's role gating, including to external addresses.
- **Action:** Add an AC rejecting addresses that are not permitted. I recommend allowing only internal users whose role entitles them to the data. Get the approvers to confirm.

**1-H8 (HIGH): Access re-evaluation is never tested**
- The constraint says "Access level is re-evaluated at each scheduled run time", but no AC covers it.
- A schedule could keep sending after its owner changes role or leaves.
- **Action:** Add ACs for reduced access, revoked access and a deactivated owner.

**1-M7 (MEDIUM): Failure notification depends on the thing that failed**
- AC3 requires a notification email when "email delivery failure" occurs. If the SMTP relay is down, that email cannot be sent either.
- **Action:** Add an in-app failure status and alert, and define retry behaviour.

**1-M8 (MEDIUM): The schedule lifecycle is incomplete**
- AC4 only lists schedules. No AC lets a user edit, pause or delete one.
- No AC covers the act of saving, or how the "report name" is set.
- **Action:** Add save and delete ACs at minimum. Decide whether edit and pause are in scope.

**1-L4 (LOW):** "Estimated effort:" is blank. **Action:** Estimate it.

**1-L5 (LOW):** Time zone, monthly run day and attachment size limits are unspecified. **Action:** Define them.

**Score**

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 3 | PASS | M2 mechanism is stated; references are missing (1-M1) |
| Scope integrity | 2 | FAIL | "the same exclusion rules enforced at generation time" carries over 1-H1 |
| AC quality | 2 | FAIL | "a recipient email address" is unrestricted (1-H7); no access AC (1-H8) |
| Completeness | 3 | PASS | Effort is blank (1-L4) |

**Verdict: FAIL.** Two criteria are below threshold.

---

## Other categories
- **E, architecture compliance:** Not assessed, because I don't have the contents of `.github/architecture-guardrails.md`. No guardrail statuses are recorded.
- **F, G, H, fixture hygiene:** N/A, as no touched test files are in scope.

## Not saved
I have no file or command tools here, so **no review files, pipeline state, timings or capture-log entries were written**. The report above needs saving to `artefacts/2026-02-14-staff-report-export/review/[story-slug]-review-1.md`, including the shared findings in each story's file.

State to record for each story is `stage: "review"`, `reviewStatus: "has-findings"` and `health: "red"`:

| Story | `highFindings` |
|---|---|
| S1.1 | 3 |
| S1.3 | 3 |
| S2.1 | 2 |
| S2.2 | 3 |

## Next step
**Review FAILED ❌.** Start with 1-H1, since the field allowlist affects all four stories. Take it to Ben Nguyen and Christine Halliday along with the 3-second and 10-second question (1-H6) and the recipient restriction (1-H7). Then fix the stories and re-run /review.