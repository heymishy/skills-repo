# Review: Payment Platform Disaster Recovery (Run 1, 2026-12-31)

**Scope:** all 5 stories, all categories A–H. I found no previous review in what was provided, so this is Run 1 with no diff.

**Not saved:** I have no file tools here, so no review files, pipeline state, timings or capture log were written. Each story section below is ready to save to `artefacts/2026-03-10-payment-platform-dr/review/[slug]-review-1.md`.

**Limits:** `architecture-guardrails.md` wasn't included, so Category E covers only ADR-019 and the constraints quoted in the definition.

**The "ALL CONSTRAINTS PROPAGATED ✓" summary is wrong.** It ticks C2 for S1.2 and S2.2, but neither story mentions C2.

---

## S1.1: QSA engagement and CDE scope mapping
Slug: `s1.1-qsa-cde-scope` · Review date: 2026-12-31

### Findings
| ID | Cat | Finding | Recommended action |
|---|---|---|---|
| 1-M1 | A | "So that we have a clear, auditor-confirmed list of remediation items" names no metric. Only the benefit linkage field does. | Tie the clause to M1 and M2, for example "so that the DR capability can legally be activated to meet RTO and RPO". |
| 1-M2 | E | The QSA gate applies to "production activation", but S1.2 replicates "a copy of production data" to the standby. Nothing says whether that may start before sign-off. The NFR also delays engagement until "the DR system entering the staging environment", so scope gaps may surface after the design is built. | Ask the QSA whether live replication needs prior acceptance, and record the answer. Start scoping when the architecture diagram is final. |
| 1-L1 | A | No story-level links to the epic, discovery or benefit-metric artefacts. | Add all three links. |
| 1-L2 | C | AC1 tests the QSA's turnaround time, and no AC covers the QSA refusing acceptance. | Make the 15 days a contract term and add a refusal path. |

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 3 | Metrics are named in the linkage field only. |
| Scope integrity | 5 | No out-of-scope work found. |
| AC quality | 3 | Three testable ACs, but no failure path. |
| Completeness | 5 | All required fields are populated. |

### Verdict
**PASS**: all criteria score 3 or above and there are no HIGH findings.

---

## S1.2: Primary-to-standby database replication pipeline
Slug: `s1.2-db-replication` · Review date: 2026-12-31

### Findings
| ID | Cat | Finding | Recommended action |
|---|---|---|---|
| 1-H1 | E | Architecture Constraints list only C1 and C3. This story puts payment data on the standby, so both S1.1 and ADR-019 require a C2 / QSA gate reference. | Add the C2 and ADR-019 reference, with whatever precondition comes out of 1-M2. |
| 1-H2 | D (set-level) | MVP item 1 is a "Standby data centre with continuous database replication". No story provisions the standby hosts, network (including VLAN 402) or payment processing service. S2.2 assumes they exist. | Add a provisioning story to Epic 1, or name the team and deliverable as an explicit dependency. |
| 1-M3 | C | AC3 captures "at the VLAN boundary" and confirms packets are on VLAN 402. It does not test C1's other half: "Application traffic VLANs must have no replication traffic present." | Add an AC that captures on the application VLANs and finds no replication traffic. |
| 1-M4 | C | No AC tests the 10,000 TPS NFR or C3's "all load conditions including peak". AC1 covers "normal load" only, and AC4 is a single 24-hour window. | Add a peak-load AC with a lag limit. |
| 1-M5 | B/C | AC2 requires a PagerDuty alert and a "replication dashboard", which overlap S2.1's monitoring work. | Move AC2 to S2.1, or declare the dependency and order. |
| 1-L3 | A | No story-level artefact links. | Add them. |

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 3 | M2 is linked, but the claimed C2 propagation is absent. |
| Scope integrity | 5 | Stays within active-passive and the database layer. |
| AC quality | 3 | Testable, but isolation and peak load are not verified. |
| Completeness | 4 | Fields are populated; the epic has a provisioning gap. |

### Verdict
**FAIL**: 1-H1 and 1-H2 block `/test-plan`.

---

## S2.1: Replication health monitoring and alerting
Slug: `s2.1-replication-monitoring` · Review date: 2026-12-31

### Findings
| ID | Cat | Finding | Recommended action |
|---|---|---|---|
| 1-H3 | E | "No new CDE-scoped systems are introduced by this story." The story adds a monitoring agent that reads the replication status endpoint. ADR-019 applies to "any story that connects infrastructure to the CDE". | Add the C2 / ADR-019 reference and have the QSA confirm whether the agent and dashboard are in scope. |
| 1-M6 | C | AC3's "green/amber/red" and "RPO compliance status" have no thresholds. AC4 refers to P2 alerts, but this story defines only P3 and P1. | Define each state and its threshold, and align alert severities with S1.2. |
| 1-M7 | C | No AC covers the monitor itself failing or showing stale data, so the dashboard could stay green. | Add an AC that alerts on missing metrics, and host monitoring so it survives loss of the primary. |
| 1-L4 | E | The network path between the monitoring agent and the replication endpoint is unstated (C1). | State which segment it uses. |
| 1-L5 | A | No story-level artefact links. | Add them. |

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 4 | M2 linkage is clear; links are missing. |
| Scope integrity | 5 | Alerting only, with remediation excluded. |
| AC quality | 3 | Status states and monitor failure are undefined. |
| Completeness | 5 | All required fields are populated. |

### Verdict
**FAIL**: 1-H3 blocks `/test-plan`.

---

## S2.2: Automated failover activation
Slug: `s2.2-failover-activation` · Review date: 2026-12-31

### Findings
| ID | Cat | Finding | Recommended action |
|---|---|---|---|
| 1-H4 | C | **AC1 can block failover during a real disaster.** "lag is greater than 300 seconds… Failover blocked." C3 tolerates up to 3,600 seconds of loss. If lag is time-based, it will also keep growing once the primary is down. No override exists. | Define lag as data loss at the point of primary failure. Block only above the RPO limit, or require a named approver to override with the loss shown. |
| 1-H5 | E | No C2 reference and no AC checks for QSA acceptance. The script can activate production failover without it. | Add C2 and ADR-019, plus an AC that aborts production activation when no acceptance is recorded. |
| 1-H6 | C | "Script execution time is measured from invocation" and the NFR says "within 4 hours at p95". C3 and M1 measure from **incident declaration**. The script could pass while M1 fails. | Measure from declaration, set a smaller time budget for the script, and treat 4 hours as a hard limit. |
| 1-H7 | C | AC3 sets "the primary… to `mode: passive`", with no behaviour for an unreachable primary and no fencing against two active processors. No AC verifies the database promotion named in the user story. | Add ACs for database promotion, an unreachable primary, and fencing before the standby goes active. |
| 1-H8 | D (set-level) | "Load balancer reconfiguration — handled by infrastructure team." Without traffic redirection the standby cannot process live transactions (AC4, M1). No story or dependency covers it. | Add a tracked dependency with an owner, a time budget within the RTO and inclusion in drills. |
| 1-M8 | C | "all pre-failover health checks pass" does not list the checks or a failure result. Idempotent resume is an NFR with no AC. | List the checks, and add ACs for a failed check and for resuming after partial failure. |
| 1-L6 | C | AC3 specifies internal mode flags and log file names, and there is no path for the operator declining at AC2. | Express outcomes as observable behaviour and add the decline path. |
| 1-L7 | A | No story-level artefact links. | Add them. |

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 3 | M1 is linked, but the claimed C2 propagation is absent. |
| Scope integrity | 5 | No out-of-scope work found. |
| AC quality | **2** | See the lines below. |
| Completeness | 3 | Fields are populated, but a critical dependency is untracked. |

Lines that need rework for AC quality:
- AC1: "greater than 300 seconds… Failover blocked" (1-H4)
- Architecture Constraints: "measured from invocation" (1-H6)
- AC3: "the primary is set to `mode: passive`" (1-H7)
- AC2: "all pre-failover health checks pass" (1-M8)

### Verdict
**FAIL**: AC quality is below threshold and 1-H4 to 1-H8 are open.

---

## S2.3: DR runbook and team drills
Slug: `s2.3-runbook-drills` · Review date: 2026-12-31

### Findings
| ID | Cat | Finding | Recommended action |
|---|---|---|---|
| 1-H9 | D (set-level) | Quarterly drills need a way back. S2.2 defers failback to a "separate story" that is not in this definition. | Add a failback story, or define drills that are isolated from production and state what they cannot prove. |
| 1-M9 | C | "First DR drill must occur within 30 days of production activation", so RTO is unproven at go-live. | Require a rehearsal in a non-production environment before activation. |
| 1-M10 | C | AC2 and AC3 measure RTO but not RPO, and the quarterly schedule has no AC. | Record data loss in each drill report and add an AC for the schedule. |
| 1-L8 | A/D | The runbook must reference the activation script but does not name `docs/dr-activation-runbook.md`, and AC1 uses a separate "documentation platform". | Name one authoritative runbook. |
| 1-L9 | A | No story-level artefact links. | Add them. |

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 4 | M1 is linked through drills. |
| Scope integrity | 5 | No out-of-scope work found. |
| AC quality | 3 | RPO and the schedule are not covered. |
| Completeness | 3 | The drill process depends on missing failback. |

### Verdict
**FAIL**: 1-H9 blocks `/test-plan`.

---

## Categories E–H
- **E:** ADR-019 is **not met** (1-H1, 1-H3, 1-H5).
- **F, G, H:** N/A. No story names a file touching `journey.js`, `skills.js` or `journeys.js`.

## Proposed state (not written)
| Story | `reviewStatus` | `highFindings` | `health` |
|---|---|---|---|
| S1.1 | passed | 0 | amber |
| S1.2 | has-findings | 2 | red |
| S2.1 | has-findings | 1 | red |
| S2.2 | has-findings | 5 | red |
| S2.3 | has-findings | 1 | red |

Each story also takes `stage: "review"`. The feature guardrail `ADR-019` should be `not-met`, citing 1-H1, 1-H3 and 1-H5, with `assessedBy: "/review"`.

**Capture-log entries (source: agent-auto):**
- The constraint summary ticked stories that never cite the constraint, so check ticks against story text.
- Activation safety thresholds need checking against the RPO and RTO definitions.
- Deferred or other-team work (failback, traffic routing) needs a tracked owner.

## Outcome
**Review FAILED ❌ (Run 1):** 9 HIGH, 10 MEDIUM, 9 LOW. S1.1 can go to `/test-plan`, with 1-M1 and 1-M2 acknowledged in `/decisions`. The other four cannot.

**Recommended next step:** fix through `/definition`, starting with **1-H4** and **1-H5**, then re-run `/review`.