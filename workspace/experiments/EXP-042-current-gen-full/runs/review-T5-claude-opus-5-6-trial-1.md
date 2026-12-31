# Review: Staff Report Export Tool, Run 1

**Scope:** S1.1, S1.3, S2.1 and S2.2, categories A-H. No previous reviews were supplied, so I treated this as Run 1 with no diff.

**Not saved:** I have no file access here, so no reports, pipeline state or timing records have been written. The content to save is below.

**Result:** S1.1, S1.3 and S2.2 fail. S2.1 passes but should wait for S1.1. One HIGH finding applies to the whole set.

## Set-level findings

**SET-1-H1 (HIGH): Story S1.2 is missing, and access control has no owning story.**
- Numbering jumps from S1.1 to S1.3 with no explanation.
- Discovery MVP item 4 ("report access is role-gated") is only partly covered, by S1.1 AC2 and S2.1 AC3. No AC says what happens to a user who is neither an HR Coordinator nor a Line Manager.
- I can't tell whether S1.2 was meant to cover this.
- **Action:** Restore S1.2 or record why it was dropped. Either way, add an AC that denies users without a permitted role, and name the source of role and reporting-line data.

**SET-1-M1 (MEDIUM): The constraint propagation summary overstates coverage.**
- It says "All constraints propagated to all stories", but the ticks reflect Architecture Constraints text, not ACs. S1.3 and S2.2 have no AC for C1 or C2.
- **Action:** Rebuild the table to cite the AC that verifies each constraint.

---

## S1.1: Report column selector and filter interface

**Story slug:** s1.1 | **Review date:** 2026-12-31 | **Save as:** `s1.1-review-1.md`

### FINDINGS

**1-H1 (HIGH, C/E): AC2 grants wider access than C2 allows.**
- AC2 says "staff in their **direct report hierarchy**" and "outside their **management chain**". Both can include indirect reports. C2 allows "only their direct reports".
- AC2 also mixes up columns and rows: "only columns for staff in…" is not testable, because reporting line restricts records, not columns.
- **Action:** Split it into two ACs:
  - *Given a Line Manager opens the report builder, when they view the column selector, then it displays only the columns permitted for that role.*
  - *Given a Line Manager previews a report, when the preview loads, then it contains only records of staff who report directly to them, and no indirect reports.*

**1-H2 (HIGH, B): AC1 offers fields that discovery puts out of scope.**
- AC1 makes available "**all staff data columns except** salary, performance rating, and home address".
- Discovery restricts exports to "non-sensitive staff operational data (role, department, start date, location)". Under AC1, any other sensitive field in the schema, such as date of birth or bank details, would be selectable.
- Discovery is itself inconsistent: MVP item 4 gives coordinators "all staff data fields".
- **Action:** Ben Nguyen should confirm an explicit list of permitted fields, including whether staff name is allowed. Rewrite AC1 against that list.

**1-M1 (MEDIUM, C): The role type filter has no AC.**
- The user story and MVP item 1 both include it. ACs cover only department (AC3) and date range (AC4).
- **Action:** Add a role type AC matching AC3.

**1-L1 (LOW, C): Combined filters and empty results are not covered.**
- **Action:** Add an AC for each.

**1-L2 (LOW, A): The "So that" clause and benefit linkage point to different metrics.**
- "Without requesting a custom extract from the platform team" describes M2, but only M1 is linked.
- **Action:** Link both metrics.

**1-L3 (LOW, C): AC3 and AC4 set an absolute 2 seconds, while the NFR says p95.**
- **Action:** Use p95 in both places.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 4 | PASS | Real mechanism given; M2 link missing |
| Scope integrity | 2 | FAIL | AC1: "all staff data columns except…" exceeds the discovery limit |
| AC quality | 2 | FAIL | AC2: "direct report hierarchy" contradicts C2; role type AC missing |
| Completeness | 5 | PASS | All fields populated |

### VERDICT

**FAIL:** two criteria are below threshold, and two HIGH findings concern who can see which staff data.

---

## S1.3: Report generation engine

**Story slug:** s1.3 | **Review date:** 2026-12-31 | **Save as:** `s1.3-review-1.md`

### FINDINGS

**1-H1 (HIGH, C/E): No AC checks what the generated report contains.**
- The story promises "an accurate, complete dataset", but AC1-AC4 cover only job status, notification, failure and timing. A report with the wrong rows, or another manager's staff, would pass all four.
- C1 (query-layer exclusion) and C2 (query-time scoping) are stated as constraints but have no AC. A test plan built from these ACs would miss both.
- **Action:** Add three ACs:
  - *Given a configured report, when generation completes, then it contains exactly the selected columns and every record matching the filters.*
  - *Given a generation request that names an excluded field, when it is processed, then that field is not queried or returned.*
  - *Given a Line Manager generates a report, when it completes, then it contains only their direct reports.*

**1-M1 (MEDIUM, C): The timing requirements are ambiguous.**
- AC4 measures ≤ 10 seconds "from **job creation** to completion". The NFR lets a job wait up to 30 seconds "before starting".
- A job could therefore meet the queue NFR and take 40 seconds, against discovery's 10-second requirement. The two fit together only if long waits stay within the slowest 5%.
- **Action:** State whether the 10 seconds includes queue time. If it doesn't, get discovery approval for the longer wait.

**1-M2 (MEDIUM, C): Notification is undefined when the coordinator leaves the page.**
- AC2 applies only "when the coordinator is **on the report builder page**". The constraint promises a notification without that condition.
- **Action:** Add an AC for a coordinator who has navigated away or logged out.

**1-L1 (LOW, A): The "So that" clause describes the feature, not the outcome.**
- **Action:** Tie it to producing a report within 5 minutes (M1).

**1-L2 (LOW, C): Discovery's 10-second limit has become p95.**
- Discovery says "shall complete within 10 seconds", with no percentile.
- **Action:** Record the change in /decisions.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 4 | PASS | M1 linked; "So that" clause is feature-focused |
| Scope integrity | 5 | PASS | Within MVP item 1; exclusion named |
| AC quality | 2 | FAIL | AC1-AC4 never verify "accurate, complete dataset"; AC4 is unclear against the queue NFR |
| Completeness | 5 | PASS | All fields populated |

### VERDICT

**FAIL:** the ACs verify that a job runs, not that it returns the right data to the right person.

---

## S2.1: CSV export

**Story slug:** s2.1 | **Review date:** 2026-12-31 | **Save as:** `s2.1-review-1.md`

### FINDINGS

**1-M1 (MEDIUM, C): AC2 does not test the 3-second export requirement.**
- AC2 starts timing when the user clicks Download "**when the file is ready**", so preparation time in AC1 is not measured. Discovery requires export itself within 3 seconds.
- **Action:** Measure from clicking Export to CSV until the file is available.

**1-M2 (MEDIUM, B): Export enforces three excluded fields, not the discovery limit.**
- AC4 blocks only "salary, performance rating, or home address". Discovery's restriction applies specifically to exported files.
- I rated this MEDIUM because the root cause is S1.1 1-H2.
- **Action:** Use the same permitted-field list as S1.1, enforced server-side.

**1-M3 (MEDIUM, C/E): Access changes after generation are not covered.**
- AC3 tests only a report "generated by a different user". Someone who generates a full-staff report and then loses the HR Coordinator role could still export it.
- **Action:** Add an AC that checks current access at export time.

**1-L1 (LOW, C): AC4 combines encoding and field exclusion, and the BOM requirement has no AC.**
- **Action:** Split AC4 and add the BOM check.

**1-L2 (LOW, A): The "So that" clause describes using Excel, not a metric outcome.**
- **Action:** Tie it to M1.

**1-L3 (LOW, D): There is no NFR for logging exports of staff data.**
- **Action:** Add one, or record that it is not required.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 4 | PASS | M1 linked; "So that" clause is feature-focused |
| Scope integrity | 3 | PASS | Field restriction is incomplete but fixable in AC wording |
| AC quality | 3 | PASS | Timing and access-change gaps can be fixed without restructuring |
| Completeness | 4 | PASS | Populated; export logging not addressed |

### VERDICT

**PASS:** there are no HIGH findings, but hold /test-plan until S1.1's permitted-field list is settled, because AC1 and AC4 depend on it.

---

## S2.2: Scheduled report delivery

**Story slug:** s2.2 | **Review date:** 2026-12-31 | **Save as:** `s2.2-review-1.md`

### FINDINGS

**1-H1 (HIGH, C/E): Reports can be emailed to anyone, bypassing C2.**
- AC1 accepts "**a recipient email address**" with no restriction, and AC2 sends the CSV there. A full-staff report could go repeatedly to a Line Manager, a mistyped address or an external account.
- Access is re-evaluated for the schedule's owner, never the recipient. Discovery approved a "nominated email address" but did not reconcile it with C2.
- **Action:** Ben Nguyen and Christine Halliday should decide the recipient rule. I recommend internal addresses only, limited to users authorised for that data, or emailing a link that requires login. Add an AC for rejected recipients.

**1-H2 (HIGH, C/E): C1 and C2 have no AC for scheduled runs.**
- The story says access is "re-evaluated at each scheduled run time", but no AC tests it. These runs are unattended, so a failure could go unnoticed.
- **Action:** Add ACs for:
  - excluded fields being absent from scheduled output
  - an owner whose access has been reduced since the schedule was created
  - an owner who has left or been deactivated

**1-M1 (MEDIUM, C): Schedules cannot be edited, paused or deleted.**
- AC4 only lists them. As written, a coordinator cannot stop a recurring email of staff data.
- **Action:** Add at least a delete or pause AC, or name these as out of scope with an interim way to stop a schedule.

**1-M2 (MEDIUM, C): The failure alert may depend on the system that failed.**
- AC3 sends "a **notification email**" after an "email delivery failure". If the SMTP relay is down, that email cannot be sent either.
- **Action:** Add an in-app failure notice, and keep email for failures where the relay still works.

**1-M3 (MEDIUM, A): The M2 benefit claim has no evidence.**
- The story says scheduling removes "the **most common category**" of extraction requests, but nothing supplied supports this.
- **Action:** Cite request data, or mark it as an assumption to validate.

**1-L1 (LOW, C): "Time of day" has no time zone, and monthly runs on the 29th-31st are undefined.**
- **Action:** Specify both.

**1-L2 (LOW, B): It is unclear whether Line Managers can schedule reports.**
- Discovery gives scheduling to coordinators, but the C2 text implies Line Managers can schedule within their own access.
- **Action:** State which roles can schedule.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 3 | PASS | M2 linked, but the claimed effect is unsupported |
| Scope integrity | 4 | PASS | Matches MVP item 3; Line Manager scheduling unclear |
| AC quality | 2 | FAIL | AC1: "a recipient email address" is unrestricted; AC3 may be impossible during a relay outage; no C1/C2 ACs |
| Completeness | 5 | PASS | All fields populated |

### VERDICT

**FAIL:** scheduled delivery can send staff data to people who are not entitled to see it.

---

## Categories E-H, all stories

- **E, Architecture:** Checked against C1 and C2 only. `architecture-guardrails.md` was not supplied, so ADR and guardrail compliance is unverified. No story cites an ADR, so check whether any apply to background jobs or the SMTP relay.
- **F, G and H, Fixture hygiene:** N/A, as no touched test files are listed. Score: 5 each.

## Completion

| Story | HIGH | MEDIUM | LOW | Verdict |
|---|---|---|---|---|
| Set-level | 1 | 1 | 0 | Blocks the set |
| S1.1 | 2 | 1 | 3 | FAIL |
| S1.3 | 1 | 2 | 2 | FAIL |
| S2.1 | 0 | 3 | 3 | PASS, on hold |
| S2.2 | 2 | 3 | 2 | FAIL |

> **Review FAILED ❌ Run 1**
>
> 6 HIGH findings must be resolved before /test-plan.

**Fix in this order:**
1. **Agree the permitted-field list** (S1.1 1-H2). S2.1 also depends on it.
2. **Decide the recipient rule** (S2.2 1-H1).
3. **Resolve the missing S1.2** and access denial (SET-1-H1).
4. **Correct or add the ACs** (S1.1 1-H1, S1.3 1-H1, S2.2 1-H2).
5. **Re-run /review** on all four stories. Record any MEDIUM findings you accept in /decisions.

The skill asks whether to walk through the HIGH fixes. I took "yes", so the guidance is in each finding.

## Pipeline state to apply

**Pipeline state has not been updated.** Apply these values to each story entry in `.github/pipeline-state.json`, set `updatedAt` when you write them, and update `workspace/state.json` to match:

```json
{
  "s1.1": { "stage": "review", "reviewStatus": "has-findings", "highFindings": 2, "health": "red" },
  "s1.3": { "stage": "review", "reviewStatus": "has-findings", "highFindings": 1, "health": "red" },
  "s2.1": { "stage": "review", "reviewStatus": "passed", "highFindings": 0, "health": "amber" },
  "s2.2": { "stage": "review", "reviewStatus": "has-findings", "highFindings": 2, "health": "red" }
}
```

- **Set-level finding:** SET-1-H1 has no story entry, so record it against the feature.
- **Guardrails:** Leave `guardrails[]` unchanged until Category E is run against the registry.
- **Capture log:** Add this pattern to `workspace/capture-log.md`: constraints were marked as propagated when they appeared only in Architecture Constraints, with no AC to verify them.