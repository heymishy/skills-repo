# Review: ham.14 and ham.15 (Run 1)

No prior reviews exist for these stories, so this is Run 1 and no diff applies. Categories F, G and H are N/A because no touched test files are in scope. Category E was skipped because `architecture-guardrails.md` was not in the inputs. I could not write the review artefacts or update pipeline state, which is covered at the end.

---

## ham.14: Scheduled compliance report export

### FINDINGS

**1-H1 (HIGH): No benefit metric linkage**
- The "So that" clause reads: "consistent, automated daily data without manual extraction from the UI." It names no metric.
- Metric M1 (daily report preparation time, <5 min from 45 min) is not referenced anywhere in the story.
- There is no Benefit linkage field.
- *Action:* Add a Benefit linkage field that names M1 and states the mechanism (the export removes the manual extraction step from the 45-minute baseline). Reword "So that" to reference M1.

**1-M1 (MEDIUM): Out-of-scope section missing**
- The story has no Out of scope section.
- *Action:* Add one that names at least: individual transaction-level exports, GDPR Article 15 DSARs, PCI cardholder data exports, real-time exports, email delivery, and on-demand exports (all from discovery).

**1-M2 (MEDIUM): Unapproved scope addition, 90-day rolling window**
- AC1: "for the preceding 90-day rolling window." Discovery specifies a daily export and says nothing about a 90-day window.
- *Action:* Record a scope note approving the window, linked to discovery, or reduce it to what discovery sanctions.

**1-M3 (MEDIUM): AC1 cannot be independently tested**
- AC1: "one row per indicator per day." The indicators are never listed. Discovery names three: transaction volume count, flagged-transaction count, and AML screening hit rate.
- *Action:* Enumerate the indicators in AC1 by their exact `metric_name` values.

**1-M4 (MEDIUM): Time zone label is wrong for the run date**
- AC1: "runs at 06:00 NZST." On 2026-12-31 New Zealand is on NZDT (UTC+13), not NZST (UTC+12). The label is ambiguous and will misfire for half the year.
- *Action:* Write "06:00 Pacific/Auckland local time." Make the same change in ham.15 AC1.

**1-M5 (MEDIUM): Compliance determinations stated as settled**
- Architecture Constraints states "PCI DSS … does NOT apply" and "No GDPR Article 15/17 obligations apply." Discovery's out-of-scope list excludes these export types. It does not establish CDE scoping or anonymisation, so the story is overreaching.
- *Action:* Cite the specific CPO or PCI scoping confirmation for each determination, or mark them as "per discovery, to be confirmed by CPO."

**1-M6 (MEDIUM): Path-traversal coverage is one example**
- AC2 covers only `../../etc/passwd`. Absolute paths outside the export directory and symlink escapes are not covered.
- *Action:* Add separate ACs for absolute-path and symlink cases.

**1-M7 (MEDIUM): Stderr contract undefined for AC2**
- AC2 says "writing a structured error to stderr" with no schema. ham.15 depends on this structure for its alert content.
- *Action:* Define the AC2 error schema to match AC3, or reference a shared schema.

**1-M8 (MEDIUM): AC3 leaves partial output unspecified**
- AC3 covers the exit code and stderr but not whether a partial or empty CSV is left on disk. A corrupt file would pass ham.15's existence check.
- *Action:* State explicitly whether a file is written on this path. If not, say so.

**1-L1 (LOW): AC4 has no measurement point**
- "Measured end-to-end" does not say from when to when, or in what environment.

**1-L2 (LOW): Complexity and scope stability not rated**

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 2 | FAIL | 1-H1: no metric linkage, no Benefit linkage field |
| Scope integrity | 3 | PASS | MEDIUM only (1-M1, 1-M2, 1-M5); nothing out of scope is implemented |
| AC quality | 3 | PASS | Given/When/Then used throughout; MEDIUM issues (1-M3, 1-M4, 1-M6, 1-M7, 1-M8) |
| Completeness | 3 | PASS | Out of scope and Benefit linkage missing (MEDIUM); complexity unrated (LOW) |

**Verdict: FAIL.** Traceability is below 3.

---

## ham.15: Compliance export delivery monitoring

### FINDINGS

**2-H1 (HIGH): No parent epic, discovery, or metric references**
- The story references only its upstream dependencies. It does not reference the epic (ham-comp-epic-1), the discovery artefact, or metric M1.
- "So that … notified within 5 minutes rather than discovering a missing file at 09:00" describes an alert latency, not the metric.
- *Action:* Add epic, discovery and benefit-metric references. Reword "So that" to name M1 with the mechanism.

**2-H2 (HIGH): Only two ACs; minimum is three**
- The story has AC1 and AC2 only. Category C requires at least three.
- *Action:* Add at least one AC for the Slack delivery failure case (see 2-M3) and one for the "file missing, exit 0" case (see 2-H3).

**2-H3 (HIGH): Alert trigger does not match the stated requirement**
- The title says "fails to write its output file by 06:05." AC1 triggers only on "exits with a non-zero code."
- Three failure modes produce no alert under AC1:
  - the job exits 0 but writes no file
  - the job never starts (scheduler failure)
  - the job is killed before it can set an exit code
- A silent failure is exactly what this story exists to prevent.
- *Action:* Change the trigger to "output file absent or not valid at 06:05 NZST," and add ACs covering the exit-0-no-file and job-not-started cases.

**2-M1 (MEDIUM): Out-of-scope section missing**
- *Action:* Add one. Note that email delivery is out of scope per discovery, so the Slack-only channel should be stated explicitly.

**2-M2 (MEDIUM): NFRs field absent**
- There is no NFRs field. Delivery latency ("within 5 minutes") is stated only in the "So that" clause and is not a testable requirement.
- *Action:* Add an NFR for alert delivery latency, or state "None — confirmed."

**2-M3 (MEDIUM): No AC for Slack webhook failure**
- If the ham.13 adapter fails, the alert is lost silently. No AC covers retry or fallback.
- *Action:* Add an AC for the webhook-failure path, or state explicitly that delivery is best-effort.

**2-M4 (MEDIUM): Time zone label (same as 1-M4)**
- AC1 and AC2 use "06:05 NZST." Change to "Pacific/Auckland local time."

**2-M5 (MEDIUM): Dependency contract not verified**
- AC1 takes the error reason "from stderr structured log," which depends on ham.14 AC2/AC3. As noted in 1-M7, AC2's schema is undefined.
- *Action:* Confirm the contract with ham.14 and reference it explicitly here.

**2-L1 (LOW): Monitoring harness not named**
- "Reuse existing monitoring harness" does not identify which harness or what schedules the 06:05 check. Category E was skipped, so this is noted here.

**2-L2 (LOW): Complexity and scope stability not rated**

**2-L3 (LOW): `retryable` flag not carried into the alert**
- ham.14 AC3 emits `retryable: true`. AC1 here lists only job date, error reason and timestamp.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 2 | FAIL | 2-H1: no epic, discovery or metric references |
| Scope integrity | 3 | PASS | MEDIUM only (2-M1); nothing out of scope is implemented |
| AC quality | 2 | FAIL | 2-H2 (two ACs, not three) and 2-H3 (trigger misses silent failures) |
| Completeness | 3 | PASS | MEDIUM only (2-M1, 2-M2); persona named; LOW items noted |

**Verdict: FAIL.** Three criteria are below threshold, with three HIGH findings.

---

## Completion

**Review FAILED ❌ — Run 1, both stories**

- **ham.14:** 1 HIGH (1-H1). Blocks /test-plan.
- **ham.15:** 3 HIGH (2-H1, 2-H2, 2-H3). Blocks /test-plan.

Oldest open finding: **1-H1**, no benefit metric linkage in ham.14.

**Recommended next step:** Fix the HIGH findings in both stories, then re-run /review. Fix the MEDIUM findings in the same pass, because 1-M7 and 2-M5 are a cross-story contract that should be settled once.

---

## Not completed in this run

I have no file-write or state-update tools here, so the following did not happen:

- **Review artefacts** were not saved. The intended paths are:
  - `artefacts/2026-05-01-hamilton-compliance-dashboard/review/ham-14-review-1.md`
  - `artefacts/2026-05-01-hamilton-compliance-dashboard/review/ham-15-review-1.md`
- **Pipeline state** was not updated. Apply these values to `.github/pipeline-state.json` and `workspace/state.json`:
  - ham.14: `stage: "review"`, `reviewStatus: "has-findings"`, `highFindings: 1`, `health: "red"`
  - ham.15: `stage: "review"`, `reviewStatus: "has-findings"`, `highFindings: 3`, `health: "red"`
- **Guardrails array** was not updated, because the guardrails registry was not provided.
- **Capture log** entries for 1-M4 / 2-M4 (time zone) and 1-M7 / 2-M5 (stderr contract) should be written to `workspace/capture-log.md`, since they reveal a pattern that is likely to recur.
- **Timing record** for each story was not appended to `.github/pipeline-timings.jsonl`.