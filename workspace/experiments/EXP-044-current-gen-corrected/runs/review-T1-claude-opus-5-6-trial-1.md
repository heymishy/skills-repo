# Review: Payment Platform Disaster Recovery, Run 1 (2026-12-31)

**Stories in scope:** S1.1, S1.2, S2.1, S2.2 and S2.3. No previous reviews were supplied, so I treated this as Run 1 for all five, across categories A–H.

**Nothing has been saved.** I have no file access in this run, so the reports, pipeline state, timings and capture log are unwritten. The content to write is at the end.

**Assumed or not checked**
- The epic, discovery and benefit-metric artefacts are assumed to exist and to have passed.
- `architecture-guardrails.md`, `context.yml` and the epic out-of-scope sections were not supplied. I checked Category E against C1–C3 and ADR-019 as quoted in the definition only.
- Categories F, G and H are N/A for every story, because no journey.js, skills.js or journeys.js test files are in scope. Each scores 5.

Finding IDs run across the whole batch. "Metric M1/M2" always means the benefit metrics.

---

## S2.2: Automated failover activation

### FINDINGS

**1-H1 (HIGH, AC quality): none of the three ACs is testable or in Given/When/Then format.**

| Line | Problem |
|---|---|
| AC1: "The failover should complete quickly." | No trigger, start or end point, or time limit. C3 sets 4 hours, but the AC doesn't use it. |
| AC2: "The system should handle load gracefully during failover." | "Gracefully" is undefined. There is no load level, error rate or treatment of in-flight transactions. |
| AC3: "Monitoring alerts should fire promptly when failover is activated." | No channel, severity, recipient or time limit. S2.1 doesn't define a failover-activation alert either. |

All three also use "should". This story is the "primary delivery mechanism for Metric M1", so the RTO currently has no acceptance test here.

*Action:* Rewrite all three through /definition:
- **AC1:** state the start event, the end event (a live transaction processed on standby) and a maximum duration.
- **AC2:** state the TPS level, the acceptable error rate and what happens to in-flight transactions. S1.2's 10,000 TPS peak is the obvious reference.
- **AC3:** state the channel, severity, time limit and alert content.

**1-H2 (HIGH, AC quality / architecture): the QSA gate has no AC.** The constraint says the acceptance letter "must be present before the activation script can proceed to live transaction mode". No AC tests this, so a script that ignores the gate would pass acceptance. The rubric doesn't list this case. I rated it HIGH because it leaves a mandatory PCI DSS constraint (C2) unverified at the point it applies.

*Action:* Add one AC for letter absent (script stops before live mode, with a logged reason) and one for letter present. Define how the script verifies the letter.

**1-M7 (MEDIUM, AC quality): no failure or split-brain cases.** Nothing covers:
- the primary still accepting writes when the standby is promoted
- a step failing partway through
- replication lag exceeding the RPO at the moment of promotion

In an active-passive design, the first case risks divergent payment records.

*Action:* Add a separate AC for each.

**1-M8 (MEDIUM, completeness): the NFR and time budget are not usable.** "Must comply with RTO requirements" only restates C3. The constraint also lets the script use the full "RTO window", but the RTO clock starts at incident declaration. That leaves no time for the decision, preparation or validation.

*Action:* Set a script-specific time budget below 4 hours, and add NFRs for audit logging and access control.

**1-M11 (MEDIUM, definition-level coverage): no story delivers a standby that can process transactions.** Metric M1 ends at "standby processing live transactions". S1.2 is "database layer only", and S2.2 promotes only "the standby database". No story covers standby application services, message queues or traffic redirection.

*Action:* Confirm these already exist at the secondary Auckland facility and record that as a dependency. Otherwise, add a story.

**1-L5 (LOW, scope):** Failback is deferred to a "separate story", but none exists in this definition. *Action:* Link a backlog item or record the deferral.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 4 | PASS | Clear link to Metric M1; coverage gap in 1-M11 |
| Scope integrity | 4 | PASS | No scope breach; failback story is missing |
| AC quality | **1** | **FAIL** | All three ACs untestable; QSA gate untested |
| Completeness | 3 | PASS | All fields present, but the NFR has no usable content |

### VERDICT

**FAIL.** AC quality scores 1 and two HIGH findings are open, so this story cannot go to /test-plan.

---

## S1.2: Primary-to-standby database replication pipeline

### FINDINGS

**1-M1 (MEDIUM, AC quality): AC3 doesn't prove C1.**
- It checks that "captured replication packets are confirmed to be on VLAN 402". It never checks that application VLANs carry no replication traffic, which the constraint requires.
- It accepts any "TLS-encrypted" traffic, while the constraint requires TLS 1.3 or higher.

*Action:* Add a capture on the application VLANs showing no replication traffic, and assert the TLS version.

**1-M2 (MEDIUM, AC quality): peak load has no AC.** C3 requires the RPO "under all load conditions including peak transaction volume". AC1 covers "normal load" and AC4 states no load. The 10,000 TPS figure appears only in an NFR, whose "lag accumulation exceeding 30 seconds per 60-minute window" is ambiguous: lag growing 30 seconds every hour would pass.

*Action:* Add a peak-load AC with an absolute lag ceiling, a duration and a sampling interval. Add the sampling interval to AC4 too.

**1-M3 (MEDIUM, architecture): production card data may reach the standby before QSA review.** The story gates only "production activation", but replicating the production database brings the standby into the CDE as soon as data flows.

*Action:* Get the QSA's position on when production replication may start, and record it in /decisions. Until then, state which data is used for testing.

**1-M4 (MEDIUM, scope): alerting and dashboard ownership overlaps with S2.1.** AC2 delivers a P2 alert and a "replication dashboard" red status. S2.1 owns alerting and the DR dashboard, and its AC4 relies on a P2 alert defined only here.

*Action:* Move AC2 to S2.1, or state the split and dependency in both stories.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 5 | PASS | Direct mechanism for Metric M2 |
| Scope integrity | 4 | PASS | Overlap with S2.1 |
| AC quality | 3 | PASS | Well formed, but C1 and peak load are only partly tested |
| Completeness | 4 | PASS | All fields present; one ambiguous NFR |

### VERDICT

**PASS with 4 MEDIUM findings.** Fix 1-M1 and 1-M2 before writing tests, because both change what is tested.

---

## S2.1: Replication health monitoring and alerting

### FINDINGS

**1-M5 (MEDIUM, architecture): the CDE exemption is unsupported.** The story says "No new CDE-scoped systems are introduced", and the propagation table marks C2 as N/A. However, the monitoring agent connects to replication on CDE-scoped databases. ADR-019 requires "any story that connects infrastructure to the CDE" to reference the QSA gate. The summary claim "All constraints propagated to all triggering stories" is therefore not supported.

*Action:* Reference ADR-019 and C2, add the agent and dashboard to S1.1's scope submission, and correct the table.

**1-M6 (MEDIUM, AC quality): alert and status thresholds are inconsistent or missing.**
- AC1 alerts when lag "exceeds 60 seconds". S1.2 AC1 allows 5% of transactions to take longer than that at normal load, so a compliant pipeline can trigger alerts.
- AC3 requires "green/amber/red" without defining the boundaries.
- No alert is tied to approaching or breaching the 60-minute RPO.

*Action:* Define one threshold ladder covering P3, P2, P1 and the status colours, with a sustained-duration condition for the 60-second alert.

**1-L4 (LOW, AC quality):** The "read-only access" constraint has no AC. *Action:* Add one showing that write and administrative attempts are rejected.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 5 | PASS | Clear mechanism for Metric M2 |
| Scope integrity | 4 | PASS | Within scope; overlap with S1.2 |
| AC quality | 3 | PASS | Good format, but thresholds need resolving |
| Completeness | 4 | PASS | All fields present; C2 exemption is wrong or unproven |

### VERDICT

**PASS with 2 MEDIUM findings.** Settle 1-M6 together with 1-M4.

---

## S2.3: DR runbook and team drills

### FINDINGS

**1-M9 (MEDIUM, AC quality): the quarterly schedule has no AC.** The story asks for "a schedule of quarterly failover drills", and it is discovery MVP item 4. It appears only as an NFR, so all three ACs could pass after a single drill.

*Action:* Add an AC for the published schedule, including owner and dates.

**1-M10 (MEDIUM, completeness): the RTO is first tested after go-live.** The NFR sets the first drill "within 30 days of production activation". The platform could therefore rely on DR for up to 30 days without evidence that 4 hours is achievable.

*Action:* Require a successful non-production rehearsal before activation, or record the accepted risk in /decisions.

**1-L6 (LOW, architecture / AC quality):** The propagation table marks C3 as applied, but the story's Architecture Constraints don't list it. AC2 also reports only on RTO, not data loss against the RPO. *Action:* Add C3 and an RPO measurement to the drill report.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 4 | PASS | Metric M1 linked; Metric M2 not measured in drills |
| Scope integrity | 5 | PASS | Clear, specific exclusion |
| AC quality | 3 | PASS | Testable, but the core schedule deliverable is missing |
| Completeness | 4 | PASS | All fields present; first-drill timing is weak |

### VERDICT

**PASS with 2 MEDIUM findings.** The runbook depends on S2.2's script, so finalise its test plan after S2.2 is rewritten.

---

## S1.1: QSA engagement and CDE scope mapping

### FINDINGS

**1-L1 (LOW, completeness):** The estimate is "L (5 days)", but AC1 alone allows 15 business days, and AC3 can't close until remediation is finished. *Action:* Separate effort from elapsed time, or split scope determination from final acceptance.

**1-L2 (LOW, AC quality):** Only the successful path is covered. *Action:* Add an AC for the QSA declining sign-off or raising new gaps at final assessment.

**1-L3 (LOW, traceability):** The "So that" clause ends at a list of remediation items and names no metric; the benefit linkage field does. *Action:* Tie the clause to enabling Metrics M1 and M2.

**1-L7 (LOW, definition-level traceability):** No benefit coverage matrix is included; the only table covers constraints. *Action:* Add one, or link to it.

### SCORE

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 4 | PASS | Metrics linked, but not in the "So that" clause |
| Scope integrity | 5 | PASS | Clear boundary |
| AC quality | 4 | PASS | Specific and testable; no failure path |
| Completeness | 4 | PASS | Estimate doesn't reflect elapsed time |

### VERDICT

**PASS.** There are only LOW findings.

---

## Review FAILED ❌ — Run 1

**Totals:** 2 HIGH, 11 MEDIUM, 7 LOW

| Story | HIGH | MEDIUM | LOW | Verdict | /test-plan |
|---|---|---|---|---|---|
| S1.1 | 0 | 0 | 4 | PASS | Ready |
| S1.2 | 0 | 4 | 0 | PASS | Allowed; acknowledge MEDIUMs in /decisions |
| S2.1 | 0 | 2 | 1 | PASS | Allowed; acknowledge MEDIUMs in /decisions |
| S2.2 | 2 | 3 | 1 | **FAIL** | **Blocked** |
| S2.3 | 0 | 2 | 1 | PASS | Allowed; best held until S2.2 is fixed |

**Oldest open HIGH finding:** 1-H1, S2.2's ACs are untestable.

**Recommended order**
1. Rewrite S2.2's ACs through /definition, covering 1-H1, 1-H2, 1-M7 and 1-M8.
2. Resolve 1-M11, since it may add a story.
3. Settle the alert ladder and ownership across S1.2 and S2.1 (1-M4, 1-M6).
4. Take 1-M3 and 1-M5 to the QSA together.
5. Re-run /review on S2.2 and any other story that changes.

## Pending writes

**Reports:** save each story section to `artefacts/2026-03-10-payment-platform-dr/review/[story-slug]-review-1.md`.

**`pipeline-state.json`** (also set `updatedAt` at the time of writing):

| Story | stage | reviewStatus | highFindings | health |
|---|---|---|---|---|
| S1.1 | review | passed | 0 | green |
| S1.2 | review | passed | 0 | amber |
| S2.1 | review | passed | 0 | amber |
| S2.2 | review | has-findings | 2 | red |
| S2.3 | review | passed | 0 | amber |

- **`workspace/state.json`:** needs the matching per-story updates.
- **Guardrails:** if ADR-019 is in the registry, set it to `not-met` with evidence `1-M5`. Other entries need the registry file.
- **Timings:** no start times were captured, so I have no valid records to supply.
- **Capture log (source: agent-auto):**
  - Constraints were listed in stories without ACs that test them (1-H2, 1-M1, 1-M2).
  - The propagation summary claimed full coverage despite a gap (1-M5).