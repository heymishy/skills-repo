# Review: Payment Platform Disaster Recovery, Run 1 (2026-12-31)

**Scope:** S1.1, S1.2, S2.1, S2.2 and S2.3, categories A-H. No previous reviews were supplied, so this is Run 1 with no diff.

**Persistence:** I have no file access in this session, so nothing has been saved to disk or pipeline state. Each story section below is the content for its own review file.

**Assumptions:**
- The epic files and `.github/context.yml` weren't included. I assumed they exist and passed, and applied no policy overlays.
- `architecture-guardrails.md` wasn't included either. Category E covers only C1-C3 and ADR-019, as quoted in the definition.
- Categories F, G and H are N/A for every story: no journey.js, skills.js or journeys.js test files are in scope.

Finding IDs restart for each story, so cite them with the story, e.g. `S2.2 / 1-H1`.

---

## S2.2: Automated failover activation
`review/s2.2-review-1.md`

### FINDINGS

**1-H1 (HIGH, AC quality): No AC is in Given/When/Then format or testable.**

| Line | Problem |
|---|---|
| "AC1: The failover should complete quickly." | "Quickly" has no threshold, although C3 sets RTO ≤ 4 hours. There is no start or end event, and it uses "should". |
| "AC2: The system should handle load gracefully during failover." | "Gracefully" isn't observable, and no load level or pass condition is given. |
| "AC3: Monitoring alerts should fire promptly when failover is activated." | No alert, severity, channel, recipient or time limit is named. |

This story is the "primary delivery mechanism for Metric M1", yet it could be accepted without showing the RTO is met.

*Action:* Rewrite all three ACs. AC1 must measure from incident declaration to the standby processing live transactions, in ≤ 4 hours.

**1-H2 (HIGH, AC quality / Architecture): No AC enforces the PCI DSS QSA gate (C2).**
The constraint says: "The QSA acceptance letter obtained in S1.1 must be present before the activation script can proceed to live transaction mode." No AC tests this. A script with no gate would satisfy the story as written and could activate production without sign-off. I rated this HIGH because C2 is a mandatory compliance constraint.

*Action:* Add two ACs:
- With no valid letter, the script refuses live mode, reports why and logs the attempt.
- With a valid letter, the script proceeds.

**1-M1 (MEDIUM, AC quality): Failure paths are missing.**
Nothing covers:
- the old primary still accepting writes after promotion (split-brain, a transaction integrity risk)
- a step failing partway through
- replication lag exceeding the 1-hour RPO at promotion

*Action:* Add a separate AC for each.

**1-M2 (MEDIUM, Completeness): The NFR is not usable.**
"Must comply with RTO requirements" restates C3 without a value. There are no NFRs for load, audit logging or who may run the script.

*Action:* State measurable values. If 10,000 TPS (from S1.2) is the required post-failover load, say so.

**1-M3 (MEDIUM, Completeness; feature-wide): No story covers the full path to live processing.**
M1 ends when the standby is "processing live transactions". This story only "promotes the standby database", and S1.2 is "database layer only". No story covers standby provisioning, the payment application tier or traffic redirection.

*Action:* Confirm these already exist and record them as dependencies, or add stories.

**1-L1 (LOW, Scope): The failback story doesn't exist.**
Failback is deferred to a "separate story" that isn't in this definition.

*Action:* Link it, or record it as post-MVP.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 4 | PASS | Clear M1 mechanism, but the ACs don't carry it through |
| Scope integrity | 4 | PASS | Exclusion named, failback story unlinked |
| AC quality | 1 | **FAIL** | All three ACs are untestable and C2 is not covered (lines quoted in 1-H1 and 1-H2) |
| Completeness | 3 | PASS | Fields populated, but the NFR has no usable content |

### VERDICT

**FAIL ❌** 2 HIGH, 3 MEDIUM, 1 LOW. The ACs must be rewritten and the QSA gate made testable before /test-plan.

---

## S1.1: QSA engagement and CDE scope mapping
`review/s1.1-review-1.md`

### FINDINGS

**1-M1 (MEDIUM, AC quality): AC1's timing is circular.**
"When the QSA scope review is complete, then the QSA provides a written scope determination within 15 business days" starts the clock at completion, not submission. It also makes acceptance depend on an external party's speed.

*Action:* Start the clock at submission, and add what the team does if the date is missed.

**1-M2 (MEDIUM, AC quality): There is no path for an adverse QSA outcome.**
AC3 assumes that requesting the final assessment produces a signed letter.

*Action:* Add an AC for rejection or new gaps: items are registered, and activation stays blocked.

**1-M3 (MEDIUM, AC quality): The replication path isn't explicitly in the assessment scope.**
S1.2 says the assessment "must include the replication path in its scope". AC1 only says "all in-scope systems".

*Action:* Name the standby database, VLAN 402, the activation path and the monitoring agent in the submission.

**1-M4 (MEDIUM, Completeness): Stability and effort conflict with the stated unknowns.**
"Scope stability: Stable" conflicts with "remediation scope unknown until assessment is complete". The 5-day estimate doesn't say whether it includes remediation, which AC3 requires to be finished.

*Action:* Mark the scope unstable, and split out remediation or exclude it explicitly.

**1-L1 (LOW, Traceability): "So that" ends at a remediation list.**
The metric connection appears only in the benefit linkage.

*Action:* Extend it to the sign-off that unlocks M1 and M2.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 4 | PASS | Prerequisite link to M1 and M2 is real but indirect |
| Scope integrity | 5 | PASS | Within MVP, exclusion named |
| AC quality | 3 | PASS | Correct format, but circular timing and no adverse path |
| Completeness | 3 | PASS | Stability and effort contradict the stated unknowns |

### VERDICT

**PASS ✅** 0 HIGH, 4 MEDIUM, 1 LOW. It can proceed once the MEDIUMs are fixed or acknowledged in /decisions.

---

## S1.2: Primary-to-standby database replication pipeline
`review/s1.2-review-1.md`

### FINDINGS

**1-M1 (MEDIUM, AC quality): RPO at peak load is untested.**
C3 requires the RPO "under all load conditions including peak transaction volume". AC1 covers "normal load", and AC4 names no load. The 10,000 TPS figure appears only in an NFR.

*Action:* Add a peak-load AC with a duration and a maximum lag.

**1-M2 (MEDIUM, AC quality): AC3 doesn't fully verify C1.**
- The constraint requires "TLS 1.3 or higher", but AC3 checks only "TLS-encrypted", so TLS 1.2 would pass.
- The constraint says application VLANs "must have no replication traffic present", but AC3 doesn't require a capture on those VLANs.

*Action:* Assert the TLS version, and add an AC for application VLAN captures.

**1-M3 (MEDIUM, AC quality): No AC covers interruption and recovery.**
Nothing defines what happens after a link drop or standby restart, although lost continuity directly threatens M2.

*Action:* Add an AC for resuming, catching up and confirming no missing transactions.

**1-L1 (LOW, AC quality): The lag NFR is ambiguous.**
"Lag accumulation exceeding 30 seconds per 60-minute window" could mean growth or absolute lag.

*Action:* Define the measure.

**1-L2 (LOW, Completeness): There is an undeclared dependency on S2.1.**
AC2 needs a "replication dashboard", but the dashboard is specified in S2.1.

*Action:* Move that clause to S2.1 or declare the dependency.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 5 | PASS | Direct mechanism for M2 |
| Scope integrity | 5 | PASS | Active-passive, database layer only |
| AC quality | 3 | PASS | Measurable, but with gaps on peak load, C1 and recovery |
| Completeness | 4 | PASS | All fields populated, one undeclared dependency |

### VERDICT

**PASS ✅** 0 HIGH, 3 MEDIUM, 2 LOW. It can proceed, but fix 1-M1 and 1-M2 first because they leave stated constraints unverified.

---

## S2.1: Replication health monitoring and alerting
`review/s2.1-review-1.md`

### FINDINGS

**1-M1 (MEDIUM, Architecture): The QSA gate reference required by ADR-019 is missing.**
ADR-019 applies to "any story that connects infrastructure to the CDE". This story connects a monitoring agent to the replication status endpoint, but says "No new CDE-scoped systems are introduced", and the summary marks C2 as N/A. Read-only access doesn't by itself put the agent out of scope.

*Action:* Reference ADR-019 and C2, and include the agent in the S1.1 submission. Let the QSA decide whether it is in scope.

**1-M2 (MEDIUM, AC quality): The alert threshold conflicts with S1.2.**
S1.2 AC1 allows 5% of transactions to exceed 60 seconds at p95. AC1 here alerts whenever lag "exceeds 60 seconds". A compliant pipeline could therefore alert routinely.

*Action:* Add a sustained-breach duration or raise the threshold. Document one ladder covering P3 here and P2 at 300 seconds in S1.2.

**1-M3 (MEDIUM, AC quality): Dashboard states are undefined.**
AC3 requires "green/amber/red" and "RPO compliance status" without saying what triggers each.

*Action:* Define the thresholds, including the 60-minute RPO limit.

**1-L1 (LOW, AC quality): Monitoring failure is not covered.**
If the agent stops, the dashboard could show stale healthy data.

*Action:* Add an AC for stale or missing data.

**1-L2 (LOW, AC quality): The read-only access constraint has no AC.**

*Action:* Add an AC confirming that write and administrative actions are denied.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 5 | PASS | Clear link to M2 |
| Scope integrity | 5 | PASS | Alerting only, remediation excluded |
| AC quality | 3 | PASS | Well formed, but with a threshold conflict and undefined states |
| Completeness | 4 | PASS | All fields populated, C2 applicability wrong |

### VERDICT

**PASS ✅** 0 HIGH, 3 MEDIUM, 2 LOW. It can proceed once the MEDIUMs are fixed or acknowledged in /decisions.

---

## S2.3: DR runbook and team drills
`review/s2.3-review-1.md`

### FINDINGS

**1-M1 (MEDIUM, Completeness): RTO isn't proven before go-live.**
"First DR drill must occur within 30 days of production activation" allows the first rehearsal to happen after activation.

*Action:* Require a successful rehearsal, in a non-production environment if necessary, before activation.

**1-M2 (MEDIUM, AC quality): The quarterly drills have no AC.**
They are half of the "I want" and MVP scope item 4, but the schedule appears only as an NFR.

*Action:* Add an AC covering the published schedule and what happens when a drill is missed.

**1-M3 (MEDIUM, AC quality): Drills don't measure RPO.**
AC2 records elapsed time against RTO only, and AC3 triggers corrective action only for an RTO miss. M2 is never checked in a drill.

*Action:* Record actual data loss against the 1-hour limit, and extend AC3 to RPO misses.

**1-M4 (MEDIUM, Architecture): C3 is marked as propagated but isn't in the story's constraints.**
The summary shows C3 ✓, but Architecture Constraints doesn't mention it. The required reference to the S2.2 script isn't tested by an AC either.

*Action:* Add C3 with its values, and an AC that the runbook uses the S2.2 script and includes its QSA gate check.

**1-L1 (LOW, AC quality): AC1 is only a reading exercise.**
Sign-off on "accuracy and completeness" doesn't show that an engineer can follow the runbook.

*Action:* Have a non-author execute it in a rehearsal.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 4 | PASS | M1 linked, M2 omitted |
| Scope integrity | 5 | PASS | Matches MVP item 4, exclusion named |
| AC quality | 3 | PASS | Testable, but drill schedule and RPO not covered |
| Completeness | 3 | PASS | C3 missing, first drill timed too late |

### VERDICT

**PASS ✅** 0 HIGH, 4 MEDIUM, 1 LOW. I recommend holding /test-plan until S2.2 is rewritten, because the runbook depends on that script.

---

## Overall result

| Story | Trace | Scope | AC | Complete | HIGH | MED | LOW | Verdict |
|---|---|---|---|---|---|---|---|---|
| S1.1 | 4 | 5 | 3 | 3 | 0 | 4 | 1 | PASS |
| S1.2 | 5 | 5 | 3 | 4 | 0 | 3 | 2 | PASS |
| S2.1 | 5 | 5 | 3 | 4 | 0 | 3 | 2 | PASS |
| S2.2 | 4 | 4 | **1** | 3 | **2** | 3 | 1 | **FAIL** |
| S2.3 | 4 | 5 | 3 | 3 | 0 | 4 | 1 | PASS |

**The constraint propagation summary is unreliable.** "All constraints propagated to all triggering stories" is not supported:
- **S2.2:** C2 is listed as a constraint but has no AC.
- **S2.1:** C2 is marked N/A despite the CDE connection.
- **S2.3:** C3 is ticked but missing from the story's constraints.

**Review FAILED ❌, Run 1.** Two HIGH findings on S2.2 must be resolved before its /test-plan. The oldest open finding is `S2.2 / 1-H1`: no AC is testable.

### Fix guidance for the HIGH findings
The skill offers this walkthrough, and I took the recommended "yes". These are starting points for the story author; bracketed values need a decision.

- **RTO (1-H1):** Given an incident is declared and the standby is healthy, when the operator runs the activation script, then the standby is processing live transactions within 4 hours of the recorded declaration time.
- **Load (1-H1):** Given failover is complete, when traffic reaches [peak TPS], then the standby processes it with an error rate of at most [x%] and p99 latency of at most [y ms].
- **Alerting (1-H1):** Given the script is started, when activation begins, then a [severity] alert reaches [channel] within [n] seconds with the operator ID and start time.
- **Gate closed (1-H2):** Given no valid QSA acceptance letter is recorded, when live mode is requested, then the script stops before promotion, displays the reason and logs the attempt.
- **Gate open (1-H2):** Given a valid letter is recorded, when live mode is requested, then the script logs the letter reference and proceeds.

### Next steps
1. Rewrite the S2.2 ACs and re-run /review on S2.2.
2. Resolve `S2.2 / 1-M3` early, as it may add stories.
3. Fix the MEDIUMs on S1.1, S1.2 and S2.1, or acknowledge them in /decisions, then run /test-plan on those stories.

## Pipeline state: not updated
These values still need to be applied to `.github/pipeline-state.json`, with `updatedAt` set at the time of writing:

| Story | stage | reviewStatus | highFindings | health |
|---|---|---|---|---|
| S1.1 | review | passed | 0 | amber |
| S1.2 | review | passed | 0 | amber |
| S2.1 | review | passed | 0 | amber |
| S2.2 | review | has-findings | 2 | red |
| S2.3 | review | passed | 0 | amber |

- **Guardrails:** ADR-019 is `not-met` (evidence: `S2.1 / 1-M1`). Other registry entries were not assessed.
- **Also outstanding:** the five review files, `workspace/state.json`, the timing records (no start times were captured) and the capture-log entry.
- **Suggested capture-log entry:** "Constraints marked as propagated were not carried through to ACs or story constraints (S2.2 C2, S2.3 C3). Check AC coverage, not just the summary table."