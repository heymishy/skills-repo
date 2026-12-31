# Review: Payment Platform DR, Run 1

**Scope:** All 5 stories (S1.1, S1.2, S2.1, S2.2, S2.3). None has a prior review, so this is Run 1 and there is no diff section. All categories A–H were run.

**Notes on the run:**
- Category E was assessed against the constraints (C1–C3) and ADR-019 as cited in the stories. The contents of `.github/architecture-guardrails.md` were not supplied, so no guardrail-specific checks were possible.
- Categories F–H are N/A because no test files are in story scope.
- I have no file tools in this session, so nothing has been written to disk. The artefacts and state updates are listed at the end for you to save.

---

## Batch-level findings

**1-H1 · HIGH · Category A (coverage)**
Discovery MVP item 1 is "Standby data centre with continuous database replication." No story provisions the standby site, the VLAN 402 replication segment required by C1, or the standby database server that S1.2 assumes already exists. Epic 1 is titled "Standby Infrastructure Readiness," but no story delivers that. Traffic cutover is also uncovered: M1 is defined as "standby processing live transactions," and no story covers redirecting traffic to the standby.
*Action:* Add stories for standby site and network provisioning (including VLAN 402). Either add a cutover story or state explicitly that cutover is part of S2.2's sequence and then write an AC for it.

**1-M1 · MEDIUM · Category A (traceability)**
No story body references its parent epic, the discovery artefact, or the benefit-metric artefact.
*Action:* Add a traceability block to each story.

**1-L1 · LOW · Constraint summary**
The table states "All constraints propagated to all triggering stories," which the findings below do not support (see 1-H2 and 1-M6).
*Action:* Correct the table after the fixes.

---

## S1.1 — QSA engagement and CDE scope mapping

### Findings
- **1-M1 · MEDIUM** (carried from batch): no explicit artefact references.
- **1-L2 · LOW · Completeness:** "Estimated effort: L (5 days)" excludes the 15-business-day QSA determination window in AC1, so the elapsed-time risk is not visible. *Action:* State the external elapsed-time dependency separately from effort.

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 4 | Metric linkage is clear; artefact references are missing (1-M1). |
| Scope integrity | 5 | Out-of-scope is specific and does not conflict with discovery. |
| AC quality | 4 | Given/When/Then, observable, and testable. AC1 depends on an external party's turnaround. |
| Completeness | 4 | Effort/timeline note (1-L2). |

### Verdict
**PASS.** No HIGH findings. Carry 1-M1.

---

## S1.2 — Primary-to-standby database replication pipeline

### Findings
- **1-M2 · MEDIUM · Category C (AC quality):** C3 requires the RPO "under all load conditions including peak transaction volume." The NFR sets 10,000 TPS, but no AC verifies peak. AC1 covers normal load only, so the NFR cannot be verified. *Action:* Add an AC that measures replication lag at peak load against the 60-minute RPO window.
- **1-M1** (carried from batch).

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 4 | M2 linkage is clear; artefact references missing (1-M1). |
| Scope integrity | 5 | Out-of-scope is specific. |
| AC quality | 3 | Peak-load NFR has no verifying AC (1-M2). Addressable without rework. |
| Completeness | 4 | Carries 1-M1. |

### Verdict
**PASS.** No HIGH findings. Carry 1-M1 and 1-M2.

---

## S2.1 — Replication health monitoring and alerting

### Findings
- **1-H2 · HIGH · Category E (ADR-019 / C2):** The Architecture Constraints state "No new CDE-scoped systems are introduced." However, the monitoring agent reads the replication status endpoint on the path that S1.2 describes as CDE-scoped. ADR-019 requires any story that connects infrastructure to the CDE to reference the QSA gate, and S2.1 does not. The "no new CDE-scoped systems" claim is unverified, and monitoring systems that touch CDE data can fall in scope themselves. *Action:* Add the C2 / ADR-019 reference. State that the QSA gate applies to the monitoring agent and endpoint, and get the QSA's view on whether the monitoring system is in scope.
- **1-M4 · MEDIUM · Category C (consistency):** AC1 fires a P3 Slack alert when lag exceeds 60 seconds. S1.2 AC1 sets the normal-load target at p95 ≤ 60 seconds. The alert will therefore fire during normal operation. *Action:* Reconcile the thresholds, for example by setting the warning above steady-state lag, and cross-reference S1.2 AC2.
- **1-L3 · LOW · Category E:** The network path for monitoring traffic is not stated. *Action:* Confirm it does not traverse VLAN 402 (C1).

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 4 | M2 linkage is clear. |
| Scope integrity | 4 | The "no new CDE systems" claim is unverified (1-H2). |
| AC quality | 3 | P3 threshold conflicts with S1.2 target (1-M4). |
| Completeness | 4 | Network path not stated (1-L3). |
| Category E | 2 | ADR-019 gate reference missing (1-H2). |

### Verdict
**FAIL.** 1 HIGH finding (1-H2).

---

## S2.2 — Automated failover activation

### Findings
- **1-H3 · HIGH · Category C (AC quality):** None of the three ACs is in Given/When/Then, and none is measurable.
  - AC1: "The failover should complete quickly."
  - AC2: "The system should handle load gracefully during failover."
  - AC3: "Monitoring alerts should fire promptly when failover is activated."

  This story is the primary mechanism for M1 (RTO ≤ 4 hours), yet no AC measures RTO. *Action:* Rewrite as Given/When/Then with the RTO clock defined as incident declaration to standby processing live transactions, with a ≤ 4-hour bound and per-step timings. Add a load AC at 10,000 TPS. Give the alert AC an explicit latency and channel, and cross-reference S2.1 AC2.
- **1-H4 · HIGH · Category E (C2):** The Architecture Constraints require the QSA acceptance letter to be present before the script proceeds to live transaction mode. No AC enforces this, and there is no failure case for a missing letter. A mandatory constraint is therefore unimplemented. *Action:* Add an AC such as: *Given the QSA acceptance letter is absent from the compliance artefact repository, when production activation is requested, then the script refuses to enter live transaction mode and logs the reason.* Add a matching happy-path AC.
- **1-M5 · MEDIUM · Category D (completeness):** The NFR "Must comply with RTO requirements" is not measurable. *Action:* State the 4-hour value and the clock definition, and link to the drill measurement in S2.3 AC2.

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 3 | M1 is referenced, but no AC or NFR can measure it. Addressable. |
| Scope integrity | 5 | Failback is correctly excluded. |
| AC quality | 1 | Fundamental: "The failover should complete quickly." / "should handle load gracefully" / "should fire promptly." None is testable. |
| Completeness | 2 | NFR is non-measurable (1-M5); the C2 gate has no AC (1-H4). |
| Category E | 2 | Mandatory C2 constraint not implemented (1-H4). |

### Verdict
**FAIL.** 2 HIGH findings (1-H3, 1-H4).

---

## S2.3 — DR runbook and team drills

### Findings
- **1-M6 · MEDIUM · Category E (C2):** The Architecture Constraints do not reference C2, but the runbook executes a CDE-expanding activation. *Action:* Add the C2 reference and a runbook step that checks for the QSA acceptance letter before the activation step.
- **1-M7 · MEDIUM · Completeness (sequencing):** The NFR requires the first drill "within 30 days of production activation." The runbook and RTO would therefore first be exercised on live production. *Action:* Add an NFR requiring at least one drill in staging before production activation.

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 4 | Carries batch artefact-reference gap (1-M1). |
| Scope integrity | 5 | DR scope correctly limited to payment platform. |
| AC quality | 4 | ACs are observable and time-bounded. |
| Completeness | 4 | Drill sequencing (1-M7). |
| Category E | 3 | C2 not referenced (1-M6). |

### Verdict
**PASS.** No HIGH findings. Carry 1-M1, 1-M6, 1-M7.

---

## Categories F, G, H
N/A for all stories. No test files are in scope.

---

## Summary

| Story | Traceability | Scope | AC quality | Completeness | Category E | Verdict |
|---|---|---|---|---|---|---|
| S1.1 | 4 | 5 | 4 | 4 | — | PASS |
| S1.2 | 4 | 5 | 3 | 4 | — | PASS |
| S2.1 | 4 | 4 | 3 | 4 | 2 | FAIL |
| S2.2 | 3 | 5 | **1** | 2 | 2 | FAIL |
| S2.3 | 4 | 5 | 4 | 4 | 3 | PASS |

**Findings:** 4 HIGH (1-H1 to 1-H4), 7 MEDIUM (1-M1 to 1-M7), 3 LOW (1-L1 to 1-L3).

**Run verdict: Review FAILED ❌, Run 1**

4 HIGH findings must be resolved before /test-plan. 1-H1 is batch-level and blocks the feature until a story covers standby provisioning and cutover.

**Oldest open finding:** 1-H1. Standby site, VLAN 402, and traffic cutover are not covered by any story.

---

## Artefacts and state to save manually

I could not write these to disk. Please save them as follows.

**Review report:** `artefacts/payment-platform-dr/review/[story-slug]-review-1.md` for each story (S1.1, S1.2, S2.1, S2.2, S2.3), plus the batch-level findings in a file of their own. Each file needs story slug, review date, severity-labelled findings with recommended actions, and the score and verdict. The content above contains all of these.

**`.github/pipeline-state.json`, per story** (I chose `health: amber` for PASS with MEDIUM-only findings, following the "amber if MEDIUM only" rule; the "green if passed" rule would give green instead):

| Story | stage | reviewStatus | highFindings | health |
|---|---|---|---|---|
| S1.1 | review | passed | 0 | amber |
| S1.2 | review | passed | 0 | amber |
| S2.1 | review | has-findings | 1 | red |
| S2.2 | review | has-findings | 2 | red |
| S2.3 | review | passed | 0 | amber |

The batch-level 1-H1 is recorded at feature level, not against a single story.

**Guardrails array (feature level):** `ADR-019` and `C2` are `not-met` (evidence 1-H2 and 1-H4). `C3` (RTO) is `not-met` (evidence 1-H3). `C1` is `not-met` pending standby network provisioning (evidence 1-H1).

**Timing record:** Append one record per story to `.github/pipeline-timings.jsonl` with `skill: "review"`, `stage: "review"`, and the story's own slug and start time.

**Capture log (`workspace/capture-log.md`, source: agent-auto):**
- Stories defining an RTO or load NFR without a measurable AC (S2.2).
- Monitoring that touches CDE endpoints without an ADR-019 QSA-gate reference (S2.1).

**Next step:** Resolve 1-H1 through 1-H4, then re-run `/review` on S2.1 and S2.2, and add the new standby infrastructure stories to the review.