# Review, Run 1: Hamilton Compliance Dashboard Export

**Result: both stories FAIL, with one HIGH finding each.** Neither can go to /test-plan yet.

**Scope:** ham.14 and ham.15, all 8 categories (A–H). I treated this as a first run, since I couldn't check for earlier review files. Documents not included here (epic, benefit-metric, NFR profile, coverage matrix) are assumed to exist and to have passed.

---

## ham.14: Scheduled compliance report export
**Slug:** `ham.14-scheduled-compliance-report-export` | **Review date:** 2026-12-31

### FINDINGS

**1-H1 (HIGH, AC quality): No AC requires delivery to the shared network drive.**
- AC1 says only "a CSV file is written containing column headers…", with no destination.
- A job that writes to local temporary storage would pass all four ACs while missing discovery MVP item 2, "Delivery to compliance team shared network drive".
- No AC covers the drive being unmounted, full or read-only, or a write failing part-way. ham.15 depends on a non-zero exit to detect these.
- **Action:** Amend AC1 to "…a CSV file is written to `COMPLIANCE_EXPORT_PATH` on the compliance team shared network drive". Add an AC: given the drive cannot be written to, the job exits with code 1, writes a structured error, and leaves no partial file at the final filename.

**1-M1 (MEDIUM, AC quality): The schedule timezone is wrong for half the year.**
- "runs at 06:00 NZST" is literally UTC+12. During daylight saving (NZDT, UTC+13, including today), that is 07:00 local time.
- **Action:** Specify "06:00 Pacific/Auckland local time" and apply the same to `jobDate` and ham.15.

**1-M2 (MEDIUM, AC quality): The CSV contents are not defined enough to test.**
- "one row per indicator per day for the preceding 90-day rolling window" and "fixed-decimal strings" leave these open:
  - the `metric_name` values
  - whether the window ends yesterday or includes today
  - decimal precision
  - the hit rate when there were no screenings
  - how days with no data appear
  - the filename, and whether each run overwrites the last
- **Action:** Specify each of these in AC1 or a linked data contract.

**1-M3 (MEDIUM, AC quality): The "allowed export directory" is never defined.**
- AC2 and the path constraint both rely on it, but neither says where it comes from. `COMPLIANCE_EXPORT_PATH` cannot also be the boundary it is validated against.
- **Action:** Name the separate setting or fixed root. Include absolute paths and symlinks that escape it as rejection cases.

**1-M4 (MEDIUM, AC quality): The error format is defined for only one failure.**
- AC3 gives `{ error, jobDate, retryable }`, but AC2 says only "a structured error". ham.15 reads the error reason from this log.
- **Action:** Define one error shape, with its error codes, for every failure path.

**1-M5 (MEDIUM, Traceability): "So that" does not connect to M1.**
- "So that I can provide the second-line risk team with consistent, automated daily data" describes a supply to another team, not report preparation time. The benefit linkage field does name M1.
- **Action:** Reword it around cutting daily report preparation to under 5 minutes. If the risk team is a real consumer, confirm that against discovery.

**1-L1 (LOW, AC quality): AC4's row limit does not match the scope.**
- "<= 9,000 rows", but 90 days × 3 indicators is 270 rows.
- **Action:** Correct the figure, or explain where the other rows come from. More indicators would be a scope change.

**1-L2 (LOW, AC quality): AC3 covers only slow connection failures.**
- "when the connection attempt exceeds 30 seconds" omits an immediately refused connection or a failed query.
- **Action:** Extend AC3, or add an AC for these.

### SCORE

| Criterion | Score | Pass/Fail | Justification |
|---|---|---|---|
| Traceability | 3 | PASS | References are present; "So that" misses M1 (1-M5). |
| Scope integrity | 5 | PASS | No out-of-scope behaviour found against the discovery list; exclusions are named. |
| AC quality | 2 | **FAIL** | Delivery, a core requirement, is untested (1-H1). |
| Completeness | 5 | PASS | All required fields are populated. |

### VERDICT: FAIL
The ACs can all pass without the file ever reaching the compliance team.

---

## ham.15: Compliance export delivery monitoring
**Slug:** `ham.15-compliance-export-delivery-monitoring` | **Review date:** 2026-12-31

### FINDINGS

**1-H1 (HIGH, AC quality): Some missed exports raise no alert.**
- The user story says an alert fires if the export "fails to write its output file by 06:05".
- AC1 fires only when "the export job exits with a non-zero code".
- A job that never starts, is still hung at 06:05, or exits 0 without producing the file is not covered by AC1 or AC2.
- **Action:** Make AC1 trigger when today's complete file is absent at 06:05, whatever the exit code. Add ACs for "job never ran" and "job still running", with a fallback error reason for when there is no stderr log.

**1-M1 (MEDIUM, Traceability): The stated beneficiary is not the alert recipient.**
- "So that the compliance team is notified", but AC1 alerts `#hamilton-ops`. Discovery asks for the operations team to be alerted.
- The linkage "the team does not fall back to 45 minutes of manual preparation" does not follow. Automatic re-run is out of scope, and no step for recovery or telling compliance is given.
- **Action:** Reword to "so that operations can act before 09:00", and state the manual recovery or notification step that protects M1.

**1-M2 (MEDIUM, AC quality): A failed alert can go unnoticed.**
- AC3 ends at "written to stderr… exits with code 1", with nothing saying who sees it.
- **Action:** State how the existing monitoring harness surfaces a failed check.

**1-M3 (MEDIUM, AC quality): "06:05 NZST" has the same daylight saving problem as ham.14.**
- **Action:** Use Pacific/Auckland local time in both stories.

**1-L1 (LOW, Completeness): The timing promises conflict.**
- "within 5 minutes" of a 06:00 failure does not match an NFR allowing 60 seconds after the 06:05 check, which is up to 6 minutes.
- **Action:** Change one of the two figures.

### SCORE

| Criterion | Score | Pass/Fail | Justification |
|---|---|---|---|
| Traceability | 3 | PASS | M1 is referenced, but the mechanism is weak (1-M1). |
| Scope integrity | 5 | PASS | Matches MVP item 4; exclusions are named. |
| AC quality | 2 | **FAIL** | The trigger does not match the story's own failure condition (1-H1). |
| Completeness | 4 | PASS | All fields are populated; minor timing conflict (1-L1). |

### VERDICT: FAIL
The monitor can stay silent when no export file has been produced.

---

## Categories E–H (both stories)

- **E, Architecture compliance:** Only partly assessed. Both stories have Architecture Constraints filled in. I haven't seen `architecture-guardrails.md`, so named patterns, anti-patterns and ADRs are **not verified**, and no guardrail statuses are recorded.
- **F, G, H, Fixture hygiene:** N/A. Neither story names a file touching `journey.js`, `skills.js` or `journeys.js`. No check scripts were run.

## Records not written

I can't write files or run commands here, so **no review reports, pipeline state, timing records or capture log entries were saved**.

- **Reports:** save each story section, with the E–H notes, to `artefacts/2026-05-01-hamilton-compliance-dashboard/review/[slug]-review-1.md`.
- **State:** for both stories, set the following in `.github/pipeline-state.json`, and mirror it in `workspace/state.json`. Set `updatedAt` when you write it.
  - `stage: "review"`
  - `reviewStatus: "has-findings"`
  - `highFindings: 1`
  - `health: "red"`
- **Capture log** (`workspace/capture-log.md`, source: agent-auto): "Failure and delivery paths under-specified: ACs tested file content and exit codes, but not that the file arrived."

## Next step

Fix **ham.14 1-H1** and **ham.15 1-H1**, then re-run /review. Fix them together, because the monitor's file check depends on ham.14 defining the destination, filename and complete-file behaviour.