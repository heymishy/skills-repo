# Review: ham.14 and ham.15 (Run 1)

**Scope:** Stories ham.14 and ham.15 under epic ham-comp-epic-1. No previous review was supplied, so this is Run 1. I could not read files in this environment, so I checked the stories against the text supplied in the request.

**Limits of this run:**
- The discovery artefact, epic body, benefit-metric artefact, `nfr-profile.md`, and `architecture-guardrails.md` were not supplied. References to them were checked for presence only.
- **Category E (architecture compliance) was not scored.** The guardrails file was not supplied, so I could not assume it passed. Both stories have a populated Architecture Constraints field.
- No files were written. The review artefacts, `pipeline-state.json` updates, `pipeline-timings.jsonl` records, and capture-log entries listed at the end need to be applied by the operator or a session with file access.

---

## FINDINGS

### ham.14: Scheduled compliance report export

| ID | Severity | Category | Finding | Recommended action |
|---|---|---|---|---|
| 1-M1 | MEDIUM | A: Traceability | The "So that" clause ("consistent, automated daily data") does not name metric M1 or reporting efficiency. Metric M1 is referenced only in the header. | Name M1 in the "So that" clause, or make the benefit linkage field the explicit metric statement. |
| 1-M2 | MEDIUM | C: AC quality | AC1 says "scheduled export job runs at 06:00 NZST". NZST is UTC+12. New Zealand observes NZDT (UTC+13) from late September to early April, so during NZDT a 06:00 NZST job runs at 07:00 local time. The same ambiguity affects ham.15's 06:05 check. | Replace "NZST" with "06:00 Pacific/Auckland local time". |
| 1-M3 | MEDIUM | C: AC quality | Discovery MVP item 2 requires delivery to the compliance team's shared network drive. No AC tests this. AC1 says "a CSV file is written" without a location, and COMPLIANCE_EXPORT_PATH is never linked to the shared drive. | Add an AC that verifies the file is written to the shared drive path, and state how COMPLIANCE_EXPORT_PATH maps to it. |
| 1-L1 | LOW | B: Scope | The 90-day rolling window and the 9,000-row ceiling in AC4 are not traced to discovery. Discovery lists three indicators, which gives about 270 rows over 90 days. 9,000 rows implies roughly 100 indicators. | Confirm the indicator count and correct the row ceiling, or note the basis for it. |
| 1-L2 | LOW | C: AC quality | AC2 tests one example path (`../../etc/passwd`). The architecture constraint requires the resolved path to stay inside the allowed directory, which also covers absolute paths and symlink escapes. | Add cases for absolute paths and symlink escape, or state that the single example is representative. |
| 1-L3 | LOW | C: AC quality | AC4 does not define where "end-to-end" timing starts (scheduler trigger, process start, or first byte read). | Define the start and stop points. |
| 1-L4 | LOW | C: AC quality | AC2 and AC3 describe the stderr payload as a JavaScript object literal (`{ error: ..., retryable: true }`), not a serialisation format. | Specify the format, for example one JSON object per line. |
| 1-L5 | LOW | D: Completeness | NFRs reference `nfr-profile.md`, which was not supplied. | Confirm the profile exists and states the same performance target as AC4. |

### ham.15: Compliance export delivery monitoring

| ID | Severity | Category | Finding | Recommended action |
|---|---|---|---|---|
| 1-H1 | HIGH | C: AC quality | **The story's trigger contradicts its ACs.** The story says the alert fires if the export "fails to write its output file by 06:05". AC1 fires on "the export job exits with a non-zero code". AC2 covers only "completes successfully". Not covered: the job exits 0 but writes no file, the job has not started by 06:05, or the job is still running at 06:05. The missing-file case is the failure this story exists to catch, and a test plan built from these ACs would not verify it. | Rewrite AC1 to trigger on the output file being absent at 06:05, regardless of exit code. Add ACs for "job not started" and "job still running at 06:05". Align the story statement with the final trigger. |
| 1-M4 | MEDIUM | A: Traceability | The "So that" clause says "the compliance team is notified", but every AC sends the alert to #hamilton-ops, the operations channel. Discovery MVP item 4 says "alert the operations team". The benefit linkage relies on the compliance team learning of the failure before 09:00. | Either correct the "So that" clause to the operations team and rework the M1 linkage, or add a compliance-team route and an AC for it. |
| 1-M5 | MEDIUM | C: AC quality | NFR "The alert is sent within 60 seconds of the 06:05 check" has no AC. The "So that" clause says "within 5 minutes". The two targets are not reconciled. | Add an AC for the 60-second delivery target, and state that it is stricter than the 5-minute outcome. |
| 1-M6 | MEDIUM | C: AC quality | AC3 covers a failed Slack call by writing to stderr and exiting 1. Nothing else is notified. If the webhook is down, no one is alerted, and this story's entire purpose depends on the alert. The gap is neither listed as out of scope nor accepted anywhere. | Record it as an accepted risk in `/decisions`, or add a secondary channel in scope. |
| 1-L6 | LOW | D: Completeness | The NFR "No personal data in the alert" has no AC. | Add an AC that checks the alert payload contains only jobDate, error reason, and timestamp. |
| 1-L7 | LOW | D: Completeness | Dependency ham.13 (Slack adapter) is not in the supplied artefacts and cannot be verified. | Confirm ham.13 is complete before `/test-plan`. |

### Cross-story

| ID | Severity | Finding | Recommended action |
|---|---|---|---|
| 1-L8 | LOW | ham.14 AC3 emits `retryable: true`, but ham.15 puts automatic re-run out of scope. The flag has no consumer. | State whether the flag is informational only, or remove it. |

---

## SCORE

### ham.14

| Criterion | Score | Pass/Fail | Justification |
|---|---|---|---|
| Traceability | 4 | PASS | References present. The "So that" clause does not name M1 (1-M1). |
| Scope integrity | 4 | PASS | Out-of-scope section names excluded behaviours. Window and row ceiling not traced (1-L1). |
| AC quality | 3 | PASS | Given/When/Then throughout. Timezone ambiguity (1-M2) and untested delivery location (1-M3). |
| Completeness | 4 | PASS | All template fields populated. |

**Verdict: PASS.** No HIGH findings. Three MEDIUM findings need acknowledgement in `/decisions` before `/test-plan`.

### ham.15

| Criterion | Score | Pass/Fail | Justification |
|---|---|---|---|
| Traceability | 3 | PASS | Outcome mismatch between the compliance team and the operations channel (1-M4). |
| Scope integrity | 4 | PASS | Out-of-scope alert channels and re-run are named. |
| AC quality | 2 | **FAIL** | The ACs do not test the story's stated trigger (1-H1). The 60-second NFR has no AC (1-M5). |
| Completeness | 4 | PASS | All template fields populated. |

**Verdict: FAIL.** One criterion is below threshold, and one HIGH finding is open.

---

## VERDICT

- **ham.14:** PASS. Proceed to `/test-plan` once the three MEDIUM findings are acknowledged.
- **ham.15:** FAIL. Resolve 1-H1 before `/test-plan`.

### Fix guidance for 1-H1

Replace AC1 with a file-based trigger, and add the two missing cases:

> **AC1:** Given the scheduled export has not written its output file for the job date, when the monitoring check runs at 06:05 local time, then a Slack alert is sent to #hamilton-ops containing the job date, the error reason (or "output file missing" if no stderr record exists), and the timestamp.
>
> **AC1a:** Given the export job exited with code 0 and wrote its output file, when the monitoring check runs at 06:05 local time, then no alert is sent. *(This is the existing AC2, restated.)*
>
> **AC1b:** Given the export job has not started or is still running at 06:05 local time, when the monitoring check runs, then a Slack alert is sent with reason "job not completed by 06:05".

---

## Pipeline state to apply (not written)

- **ham.14:** `stage: "review"`, `reviewStatus: "passed"`, `highFindings: 0`, `health: "amber"`
- **ham.15:** `stage: "review"`, `reviewStatus: "has-findings"`, `highFindings: 1`, `health: "red"`
- **Guardrails:** not updated, because Category E was not run.

## Timing record (not written)

Record one `pipeline-timings.jsonl` entry per story with `skill: "review"` and `stage: "review"`. Use each story's own start time.

## Capture-log candidates (not written)

- **Pattern:** A story's stated trigger differs from its ACs (ham.15, 1-H1). Worth checking in future definitions.
- **Pattern:** Timezone labels such as "NZST" are used where a named zone is needed (ham.14 and ham.15). Source: agent-auto.