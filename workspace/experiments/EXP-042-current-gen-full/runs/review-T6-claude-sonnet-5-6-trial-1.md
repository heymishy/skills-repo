# Review Run 1: Hamilton Compliance Dashboard Export (ham-comp-epic-1)

**Scope:** ham.14 and ham.15, all categories (A–H). I treated this as a first run, taking the recommended option of reviewing both stories.

**Result: both stories FAIL, with 5 HIGH findings. Neither can go to /test-plan.**

No files or pipeline state were written because I have no file tools here. The reports below are ready to save.

---

## Report 1: ham.14, Scheduled compliance report export

**Save to:** `artefacts/2026-05-01-hamilton-compliance-dashboard/review/ham.14-review-1.md`
**Story slug:** ham.14 | **Review date:** 2026-12-31 | **Run:** 1

### FINDINGS

| ID | Cat. | Finding | Recommended action |
|---|---|---|---|
| **1-H1** | A, D | **No metric linkage.** "So that I can provide the second-line risk team with consistent, automated daily data without manual extraction from the UI" does not name metric M1. There is no Benefit linkage field, and no story-level reference to the benefit-metric artefact or parent epic. | Add references and a mechanism sentence, such as: "Moves M1 (daily report preparation time, 45 min to < 5 min) by replacing manual extraction from the UI with a pre-built file." Confirm that this covers enough of the 45 minutes to reach the target. |
| **1-H2** | C | **Delivery to the shared drive is not tested.** This is MVP item 2. AC1 says only "a CSV file is written", with no destination. No AC ties `COMPLIANCE_EXPORT_PATH` or the "allowed export directory" to the share, or covers an unavailable share or failed write. The story could pass every AC without delivering anything to the compliance team. | Add an AC: the completed file appears in the compliance team's share under a stated filename. Add another: if the share is unavailable or the write fails, the job exits 1 with a structured error and leaves no partial file. State what happens on a rerun. |
| **1-M1** | B, D | **No Out of scope section.** The pointers to discovery's out-of-scope section inside Architecture Constraints do not replace it. | Add the section, for example: no transaction-level, real-time, on-demand or email exports. |
| **1-M2** | C | **The schedule is ambiguous.** "06:00 NZST" is standard time (UTC+12). During daylight saving (NZDT), a literal reading runs the job at 07:00 local time. | State "06:00 Pacific/Auckland local time" if that is the intent, and align ham.15. |
| **1-M3** | C | **The output content is not fully testable.** AC1 does not define the `metric_name` values, the hit-rate numerator, denominator and precision, or whether "preceding 90-day" ends yesterday and in which timezone. No AC verifies that the file contains only the three aggregate indicators. | Define these in AC1. Add an AC that the output contains no `metric_name` or column beyond the permitted set. |
| **1-M4** | C | **The AC4 volume does not match AC1.** Three indicators over 90 days gives about 270 rows, but AC4 allows up to 9,000. Either there are unstated dimensions or the bound is wrong. | Reconcile the two against the NFR profile. |
| **1-L1** | D | Complexity and Scope stability are not declared. | Add both. |

### SCORE

| Criterion | Score | Pass/Fail | Justification |
|---|---|---|---|
| Traceability | 2 | FAIL | No metric named and no benefit linkage (1-H1). |
| Scope integrity | 3 | PASS | No out-of-scope behaviour found, but the exclusion section is missing (1-M1). |
| AC quality | 2 | FAIL | Core delivery behaviour is untested (1-H2), and the output is underspecified (1-M3). |
| Completeness | 2 | FAIL | Missing "Benefit linkage", "Out of scope", "Complexity" and "Scope stability". |

- **E (Architecture):** Architecture Constraints is populated and I found no violation in what is shown. The guardrails file and ADRs were not included, so compliance with named items is assumed, not verified.
- **F, G, H (Fixture hygiene):** N/A. No touched test files are in scope at this stage.

The PCI DSS and GDPR exclusions match the discovery out-of-scope section and aggregate-only scope, so I raised no finding on them.

### VERDICT

**FAIL.** Three criteria are below threshold, with 2 HIGH, 4 MEDIUM and 1 LOW findings.

---

## Report 2: ham.15, Compliance export delivery monitoring

**Save to:** `artefacts/2026-05-01-hamilton-compliance-dashboard/review/ham.15-review-1.md`
**Story slug:** ham.15 | **Review date:** 2026-12-31 | **Run:** 1

### FINDINGS

| ID | Cat. | Finding | Recommended action |
|---|---|---|---|
| **1-H1** | A, D | **No metric linkage or artefact references.** "So that the compliance team is notified of export failures within 5 minutes" names no benefit metric. Its "5 minutes" is a detection time, not M1's preparation time. There is no Benefit linkage field, and no reference to the epic, discovery or benefit metric. | Add the references and explain how this protects M1, for example by prompting action before the team finds the file missing and loses preparation time. |
| **1-H2** | C | **Only 2 ACs.** The minimum is 3. | Add the ACs described in 1-H3. |
| **1-H3** | C | **Missing files can go undetected.** The story promises an alert if the job "fails to write its output file by 06:05", but AC1 triggers only when "the export job exits with a non-zero code". A job that never starts, is still hanging, or exits 0 without a file has no specified alert. | Make the check test for today's file on the share. Add ACs for "no file and no exit code", with a fallback error reason, and for "exit 0 but file missing or incomplete". |
| **1-M1** | B, D | **No Out of scope section.** | Add one, for example: no automatic retry and no new monitoring infrastructure. |
| **1-M2** | B | **Scope addition without a scope note.** Alerting is not among the three discovery MVP items. | Record an approved scope note, or add monitoring to the discovery MVP. |
| **1-M3** | C | **The recipient does not match the stated benefit.** The story says "the compliance team is notified", but AC1 sends only to #hamilton-ops. | Confirm the compliance team monitors that channel, add their channel, or reword the benefit to say operations notifies them. |
| **1-M4** | C | **The error contract is incomplete.** AC1 needs an "error reason" and job date, but ham.14 defines the full payload only for `data_store_unavailable`. Path rejection is just "a structured error". | Define one error schema in ham.14 for every failure, and reference it here. |
| **1-M5** | D | **No NFRs section.** | Add NFRs, including what happens if the Slack webhook fails, or state "None — confirmed". |
| **1-L1** | D | Complexity and Scope stability are not declared. | Add both. |

### SCORE

| Criterion | Score | Pass/Fail | Justification |
|---|---|---|---|
| Traceability | 2 | FAIL | No references and no metric linkage (1-H1). |
| Scope integrity | 3 | PASS | Nothing explicitly excluded is implemented, but there is no scope note or exclusion section. |
| AC quality | 2 | FAIL | Too few ACs, and they miss failures the story promises to catch (1-H2, 1-H3). |
| Completeness | 2 | FAIL | Missing "Benefit linkage", "Out of scope", "NFRs", "Complexity" and "Scope stability". |

- **E (Architecture):** Architecture Constraints is populated and reuses the existing webhook and harness. Named guardrails and ADRs are assumed, not verified.
- **F, G, H (Fixture hygiene):** N/A. No touched test files are in scope at this stage.

### VERDICT

**FAIL.** Three criteria are below threshold, with 3 HIGH, 5 MEDIUM and 1 LOW findings.

---

## Completion

**Review FAILED ❌ (Run 1).** 5 HIGH findings must be resolved before /test-plan. Start with ham.14 1-H1, then fix 1-H2 before ham.15 1-H3, since the monitoring check depends on where the file is delivered. Then re-run /review.

### Not done: apply when saving

- **`pipeline-state.json` and `workspace/state.json` (not updated):**

| Story | `stage` | `reviewStatus` | `highFindings` | `health` |
|---|---|---|---|---|
| ham.14 | `review` | `has-findings` | 2 | `red` |
| ham.15 | `review` | `has-findings` | 3 | `red` |

  Set `updatedAt` to the time of writing.
- **Timings and guardrails:** no records were added to `.github/pipeline-timings.jsonl`. The `guardrails[]` array was not updated, because the registry was not available.
- **Proposed `workspace/capture-log.md` entries (source: agent-auto):**
  - Stories omit template fields (benefit linkage, out of scope, complexity, scope stability).
  - An MVP delivery requirement appeared in the story text but in no AC.
  - Failure monitoring was keyed to exit codes rather than the promised outcome, a file on the share.