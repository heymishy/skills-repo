# Review: Compliance Dashboard Reporting Automation (ham-comp-epic-1)

**Scope:** ham.14 and ham.15, all 8 categories. I treated this as Run 1 because no previous review was supplied. Documents not included are assumed to exist and to have passed.

**Nothing has been saved.** I have no file access in this run, so the reports, state entries and capture log text below still need to be written to disk.

---

## Report 1: `artefacts/2026-05-01-hamilton-compliance-dashboard/review/ham.14-review-1.md`

**Story:** ham.14 (Scheduled compliance report export) | **Date:** 2026-12-31 | **Run:** 1

### FINDINGS

#### HIGH

**1-H1: No metric linkage (Category A, D)**
- **Line:** "So that I can provide the second-line risk team with consistent, automated daily data without manual extraction from the UI."
- **Problem:** The story never names M1 and has no Benefit linkage field. The definition header lists M1, but nothing in the story says how the export achieves it.
- **Action:** Add a Benefit linkage field, for example: "M1 (daily report preparation time, 45 min to < 5 min): the scheduled CSV removes manual UI extraction from daily report preparation." Confirm that extraction accounts for enough of the 45 minutes to reach the target.

#### MEDIUM

**1-M1: Shared-drive delivery is not covered by any AC (Category C)**
- **Line:** AC1, "then a CSV file is written containing column headers…"
- **Problem:** Delivery to the shared network drive is discovery MVP item 2 and part of the user story, but AC1 gives no destination. A file written to local disk would pass. The link between the drive, `COMPLIANCE_EXPORT_PATH` and the "allowed export directory" is also undefined.
- **Action:** State in AC1 that the file is written to the shared drive location set by `COMPLIANCE_EXPORT_PATH`. Define the allowed directory, the filename convention and whether existing files are overwritten.

**1-M2: No AC for a failed write (Category C)**
- **Line:** AC3 covers only "Given the data store is unreachable".
- **Problem:** An unmounted, full or read-only drive has no defined behaviour, nor does a partly written file. ham.15 depends on a non-zero exit in these cases.
- **Action:** Add an AC: "Given the export destination is unavailable or not writable, when the job attempts to write, then it exits with code 1, writes a structured error to stderr, and leaves no partial file at the destination."

**1-M3: Performance volume contradicts the data volume (Category C)**
- **Lines:** AC1, "one row per indicator per day for the preceding 90-day rolling window"; AC4, "a 90-day window of <= 9,000 rows".
- **Problem:** Three indicators over 90 days is 270 rows. Reaching 9,000 would take 100 indicators per day. Either the threshold is wrong or there is an unstated breakdown, such as by branch or product, which would add scope and need its own column.
- **Action:** Correct the row count, or state the breakdown and get it approved. Marcus Webb reviewed this NFR, so confirm any change with him.

**1-M4: Schedule is ambiguous during daylight saving (Category C)**
- **Line:** AC1, "runs at 06:00 NZST"
- **Problem:** NZST is fixed at UTC+12. Read literally, the job runs at 07:00 local time during NZDT. If ham.14 and ham.15 are implemented differently, the check could run an hour before or after the export.
- **Action:** If local time is intended, use "06:00 Pacific/Auckland" in both stories.

**1-M5: No Out of scope section (Category B, D)**
- **Problem:** The constraints refer to discovery's exclusions, but the story has no section of its own.
- **Action:** Add one naming, at minimum, transaction-level exports, on-demand exports, real-time exports and email delivery.

#### LOW

- **1-L1: Complexity and scope stability not declared (Category D).** Action: add both ratings.
- **1-L2: Indicator values are underspecified (Category C).** AC1 allows "plain integers or fixed-decimal strings" but gives no `metric_name` values, AML hit rate precision, or ratio/percentage format. Action: list the three names and the rate format.
- **1-L3: `retryable: true` has no defined consumer (Category C).** AC3 emits it, but no retry behaviour is stated. Action: say who acts on it, or state that automatic retry is out of scope.
- **1-L4: The 90-day window is not in discovery (Category B).** Discovery specifies a daily export but no history length. Action: record the reason for the window in a scope note.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 2 | FAIL | "So that…" names no metric and there is no Benefit linkage field (1-H1) |
| Scope integrity | 3 | PASS | No excluded behaviour is implemented; the section is missing (1-M5) and the window is untraced (1-L4) |
| AC quality | 3 | PASS | Four testable Given/When/Then ACs, with gaps in delivery, write failure, volume and timezone |
| Completeness | 3 | PASS | Persona and NFRs are present; benefit linkage, out of scope, complexity and stability are missing |

**Other categories**
- **E, Architecture:** Constraints are populated and no violation is visible. The PCI DSS and GDPR exclusions are consistent with discovery and the aggregate-only output, so they raise no finding. The guardrails and ADR text was not supplied, so I could not check it item by item.
- **F, G, H, Fixture hygiene:** N/A. No journey.js-, skills.js- or journeys.js-touching test file is named in scope. No scripts were run.

### VERDICT

**FAIL:** Traceability is below threshold, and 1-H1 blocks /test-plan.

---

## Report 2: `artefacts/2026-05-01-hamilton-compliance-dashboard/review/ham.15-review-1.md`

**Story:** ham.15 (Compliance export delivery monitoring) | **Date:** 2026-12-31 | **Run:** 1

### FINDINGS

#### HIGH

**1-H1: Only two ACs, and the main silent failures are missed (Category C)**
- **Lines:** User story, "if the scheduled compliance export fails to write its output file by 06:05 NZST"; AC1, "Given the export job exits with a non-zero code".
- **Problem:** The minimum is three ACs. AC1 also tests a narrower condition than the story promises. If the job never starts or is still running at 06:05, there is no exit code and no alert. If it exits 0 without a file, AC2 requires silence.
- **Action:** Add these ACs and base AC2 on the file being present as well as the job succeeding:
  - "Given the job has not started or has not finished, when the check runs at 06:05, then an alert is sent with the job date, reason `job_not_completed`, and timestamp."
  - "Given the job exited 0 but the expected file is absent from the destination, when the check runs at 06:05, then an alert is sent with the job date, reason `output_file_missing`, and timestamp."

**1-H2: No metric linkage (Category A, D)**
- **Line:** "So that the compliance team is notified of export failures within 5 minutes rather than discovering a missing file at 09:00."
- **Problem:** This names an operational outcome, not M1, and there is no Benefit linkage field. The 5-minute notification time is not M1's 5-minute preparation target.
- **Action:** Add a Benefit linkage field, for example: "M1: early failure detection allows the export to be restored before daily preparation begins, avoiding a return to the 45-minute manual process."

#### MEDIUM

**1-M1: The alert does not reach the stated beneficiary (Category C)**
- **Lines:** "So that the compliance team is notified"; AC1, "a Slack alert is sent to #hamilton-ops".
- **Problem:** The alert goes to operations. Nothing shows that compliance sees that channel or that operations passes the message on, so both ACs can pass without delivering the benefit.
- **Action:** Either change the benefit to say operations is notified, or add a compliance-facing channel and an AC for it. I recommend the first, as it fits the persona and the existing webhook.

**1-M2: Scope addition without a scope note (Category B)**
- **Problem:** Discovery's MVP covers export, delivery and indicators, not monitoring or alerting. Monitoring is not explicitly excluded, so this is not HIGH, but no approved addition is cited.
- **Action:** Get a scope note approved and link it to discovery, or defer the story.

**1-M3: NFRs missing (Category D)**
- **Problem:** There is no NFR field. Alert latency, webhook secret handling and behaviour when Slack is unavailable are not addressed.
- **Action:** Add the NFRs or reference the profile. If none apply, write "None — confirmed".

**1-M4: No Out of scope section (Category B, D)**
- **Action:** Add one, for example: automatic retry, email alerts, and validation of CSV contents.

**1-M5: Schedule is ambiguous during daylight saving (Category C)**
- **Line:** "06:05 NZST"
- **Problem:** This is the same issue as ham.14 1-M4.
- **Action:** Fix both stories together, using the same named timezone.

#### LOW

- **1-L1: Complexity and scope stability not declared (Category D).** Action: add both ratings.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 2 | FAIL | "So that the compliance team is notified…" names no metric and there is no Benefit linkage field (1-H2) |
| Scope integrity | 3 | PASS | Nothing explicitly excluded is built; the scope note (1-M2) and section (1-M4) are missing |
| AC quality | 2 | FAIL | Two ACs against a minimum of three; "exits with a non-zero code" misses jobs that never start, hang or produce no file (1-H1) |
| Completeness | 2 | FAIL | Five fields are absent: Benefit linkage (1-H2), NFRs (1-M3), Out of scope (1-M4), and Complexity and Scope stability (1-L1) |

**Other categories**
- **E, Architecture:** Constraints are populated and reuse the existing webhook and harness. No violation is visible, with the same limit on checking guardrails and ADRs as ham.14.
- **F, G, H, Fixture hygiene:** N/A. No matching test file is named in scope. No scripts were run.

### VERDICT

**FAIL:** Three criteria are below threshold, and 1-H1 and 1-H2 block /test-plan.

---

## Review FAILED ❌ — Run 1

| Story | HIGH | MEDIUM | LOW | Verdict |
|---|---|---|---|---|
| ham.14 | 1 | 5 | 4 | FAIL |
| ham.15 | 2 | 5 | 1 | FAIL |

Three HIGH findings must be resolved before /test-plan. The first is ham.14 1-H1, missing metric linkage.

**Recommended order:**
1. Add the M1 linkage to both stories.
2. Add the missing ham.15 ACs, together with ham.14's write-failure AC, because they share the same failure behaviour.
3. Resolve the 270 versus 9,000 row mismatch, as it may reveal unapproved scope.
4. Get a scope decision on ham.15.
5. Complete the remaining fields and re-run /review.

### Pending writes

**Pipeline state has not been updated.** Merge these values into the existing story entries in `.github/pipeline-state.json`, set `updatedAt` when writing, and make the matching update in `workspace/state.json`:

```json
[
  { "id": "ham.14", "stage": "review", "reviewStatus": "has-findings", "highFindings": 1, "health": "red" },
  { "id": "ham.15", "stage": "review", "reviewStatus": "has-findings", "highFindings": 2, "health": "red" }
]
```

- **Guardrails:** Leave `guardrails[]` unchanged until the stories are checked against the registry.
- **Timings:** No `startedAt` values were captured, so there are no valid timing records to append.
- **Capture log:** Add this to `workspace/capture-log.md`:

> 2026-12-31 | source: agent-auto | /review | ham.14, ham.15: both stories lack Benefit linkage, Out of scope, Complexity and Scope stability, which suggests /definition is not enforcing the story template. ham.15 also detects failure by exit code only, missing jobs that never start or hang.