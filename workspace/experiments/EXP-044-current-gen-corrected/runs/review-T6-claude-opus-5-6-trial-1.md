# Review: Compliance Dashboard Reporting Automation (ham-comp-epic-1)

**Stories found for review:** ham.14 and ham.15. No previous review was supplied, so both are Run 1. I reviewed both against all 8 categories (A–H).

**Not saved:** I have no file or command access in this run. The reports, state updates and timing records below have not been written to disk.

---

## Report 1: `ham.14-review-1.md`

**Story:** ham.14, Scheduled compliance report export | **Date:** 2026-12-31 | **Run:** 1

### FINDINGS

**HIGH:** none

**MEDIUM**

**1-M1: No AC verifies delivery to the shared network drive (Category C)**
- **Line:** AC1, "then a CSV file is written containing column headers…"
- **Problem:** The user story and discovery MVP item 2 both require delivery to the compliance team's shared drive. AC1 never says where the file goes, so a job writing to local disk would pass every AC.
- **Action:** State the destination in AC1, and define how the "allowed export directory" in AC2 relates to the shared drive.

**1-M2: No AC covers a failed write (Category C)**
- **Line:** AC3, "Given the data store is unreachable…"
- **Problem:** The ACs cover a bad path and an unreachable data store, but not an unmounted, full or read-only drive. A partly written file could also be mistaken for a complete one. ham.15 AC1 relies on this job exiting non-zero.
- **Action:** Add an AC for write failure covering the exit code, the structured error, and no partial file left at the destination.

**1-M3: The AC4 row count does not match AC1 (Category C)**
- **Lines:** AC1, "one row per indicator per day for the preceding 90-day rolling window"; AC4, "a 90-day window of <= 9,000 rows"
- **Problem:** Three indicators over 90 days is 270 rows, not something near 9,000. Either the bound is wrong or there is an unstated breakdown, such as by business unit, that the three-column CSV cannot represent.
- **Action:** Confirm the expected row count. Correct AC4, or add the missing dimension to AC1. If AC4 changes, check with Marcus Webb, who reviewed that NFR.

**LOW**

**1-L1: Daylight saving is unaddressed (Category C)**
- **Line:** AC1, "runs at 06:00 NZST"
- **Problem:** Read literally, NZST is 07:00 local time during NZDT. If this job and the ham.15 check interpret the timezone differently, they could run an hour out of step.
- **Action:** Specify either `Pacific/Auckland` local time or fixed UTC+12, and use the same choice in ham.15.

**1-L2: Output values are loosely specified (Category C)**
- **Line:** AC1, "plain integers or fixed-decimal strings"
- **Problem:** There is no decimal precision or unit for the AML hit rate (ratio or percentage), and the exact `metric_name` values are not listed.
- **Action:** List the three `metric_name` values, and the format of each.

**1-L3: The path-rejection error has no defined shape (Category C)**
- **Line:** AC2, "writing a structured error to stderr"
- **Problem:** AC3 defines its fields, but AC2 does not. ham.15 needs a job date and an error reason from every failure.
- **Action:** Use the AC3 structure for all failures.

**Checked, no finding**
- **PCI DSS and GDPR:** The exclusions are consistent with the discovery scope and the aggregate-only output. No additional compliance ACs are needed.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 5 | PASS | References are present, and the M1 mechanism is specific. |
| Scope integrity | 5 | PASS | Matches discovery items 1–3 and implements nothing excluded. |
| AC quality | 3 | PASS | Four Given/When/Then ACs, but with delivery, write-failure and volume gaps. |
| Completeness | 5 | PASS | All fields are populated, with a named persona. |

- **E, Architecture compliance:** No violation is visible in the story. The guardrails file was not supplied, so I assumed it exists and did not check individual guardrails or ADRs.
- **F, G, H, Fixture hygiene:** N/A, as no matching test file is named in scope. Score 5 each.

### VERDICT

**PASS:** no HIGH findings and every criterion scores 3 or above, with three MEDIUM findings to fix or acknowledge.

---

## Report 2: `ham.15-review-1.md`

**Story:** ham.15, Compliance export delivery monitoring | **Date:** 2026-12-31 | **Run:** 1

### FINDINGS

**HIGH:** none

**MEDIUM**

**1-M1: A missing file does not trigger an alert unless the job exits non-zero (Category C)**
- **Lines:** User story, "fails to write its output file by 06:05 NZST"; AC1, "Given the export job exits with a non-zero code"
- **Problem:** No AC covers a job that never started, is still running at 06:05, or exits 0 without producing a file. An implementation could stay silent in all three cases and still pass. **This is the most important finding in the review.**
- **Action:** Add an AC that alerts when the expected file for that job date is absent at 06:05, whatever the exit status. Define the "error reason" to show when no stderr log exists.
- **Severity note:** This is MEDIUM because the skill's HIGH criteria for ACs cover only format and minimum count. I recommend fixing it before /test-plan anyway.

**1-M2: The stated outcome names a different recipient from the AC (Category C)**
- **Lines:** "So that the compliance team is notified of export failures within 5 minutes"; AC1, "a Slack alert is sent to #hamilton-ops"
- **Problem:** The alert reaches operations, as discovery item 4 requires. Nothing shows how the compliance team is told.
- **Action:** Reword the outcome around operations, or state how operations informs the compliance team.

**1-M3: The benefit linkage skips the recovery step (Category A)**
- **Line:** "a missed export is known at 06:05, so the team does not fall back to 45 minutes of manual preparation at 09:00"
- **Problem:** Knowing about a failure does not produce the file. Automatic re-run is out of scope here, and discovery excludes user-triggered on-demand exports. M1 is protected only if someone can restore the export before 09:00.
- **Action:** Name the recovery route, such as an operations runbook, and confirm that an operator re-run is not an excluded "on-demand export". Otherwise, reduce the benefit claim.

**LOW**

**1-L1: The timing promise is inconsistent (Category C)**
- **Lines:** "within 5 minutes"; NFR, "within 60 seconds of the 06:05 check"
- **Problem:** An alert can arrive at 06:06, six minutes after the scheduled start.
- **Action:** State the target as "by 06:06", or define what the five minutes is measured from. Apply the timezone decision from ham.14 1-L1 here too.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 3 | PASS | References are intact, but the M1 mechanism lacks its recovery step. |
| Scope integrity | 5 | PASS | Matches discovery item 4, with clear exclusions. |
| AC quality | 3 | PASS | Three testable Given/When/Then ACs, but missing-file cases are uncovered. |
| Completeness | 5 | PASS | All required fields are populated. |

- **E, Architecture compliance:** No violation is visible. The story reuses the existing webhook and monitoring harness. The same guardrails limitation applies as for ham.14.
- **F, G, H, Fixture hygiene:** N/A, as no matching test file is named in scope. Score 5 each.

### VERDICT

**PASS:** no HIGH findings and every criterion scores 3 or above, but 1-M1 should be fixed before tests are derived from these ACs.

---

## Completion

> **Review PASSED ✅ — Run 1 (both stories)**
>
> | Story | HIGH | MEDIUM | LOW |
> |---|---|---|---|
> | ham.14 | 0 | 3 | 3 |
> | ham.15 | 0 | 3 | 1 |

**Next step:** Neither story is blocked from /test-plan. My recommended option is to amend the ACs first and then re-run /review, prioritising ham.15 1-M1, then ham.14 1-M1 to 1-M3. If you proceed without changes, record the MEDIUM findings in /decisions.

### Pipeline state: not updated

These are the values to apply to `.github/pipeline-state.json`:

| Field | ham.14 | ham.15 |
|---|---|---|
| `stage` | `"review"` | `"review"` |
| `reviewStatus` | `"passed"` | `"passed"` |
| `highFindings` | `0` | `0` |
| `health` | `"amber"` | `"amber"` |
| `updatedAt` | time of write | time of write |

Still outstanding:
- **Reports:** save both to `artefacts/2026-05-01-hamilton-compliance-dashboard/review/`.
- **Session state:** update `workspace/state.json` for each story.
- **Timing records:** none were captured for `.github/pipeline-timings.jsonl`.
- **Guardrails:** `guardrails[]` needs the registry file. I have not marked any guardrail as met.
- **Capture log:** add this to `workspace/capture-log.md` (source: agent-auto): "Monitoring ACs keyed to exit codes miss jobs that never start, hang, or exit 0 without output. Check for the expected output itself."