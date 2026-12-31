# Review: Payment Platform Disaster Recovery, Run 1 (2026-12-31)

**Scope:** all 5 stories, categories A–H. No previous review artefacts were supplied, so this is treated as a first run with no diff. Referenced epic, discovery and benefit-metric artefacts are assumed to exist and to have passed.

**Result: 3 PASS, 2 FAIL.** S2.2 and S2.3 have 6 HIGH findings and are blocked from /test-plan.

**Limits of this run**
- **Category E is partial.** `.github/architecture-guardrails.md` was not available, so the full guardrails check was skipped. I checked only C1–C3 and ADR-019 as quoted in the definition.
- **Categories F, G and H:** N/A for all stories, as no story names a test file touching `journey.js`, `skills.js` or `journeys.js`.

## Cross-story finding

**1-M1: The constraint propagation summary is wrong.** It states "ALL CONSTRAINTS PROPAGATED ✓", but:
- S1.2 is marked ✓ for C2, and its Architecture Constraints list only C1 and C3.
- S2.2 is marked ✓ for C2, and its constraints list only C3.
- S2.3 is marked ✓ for C3, and its constraints never mention it.

*Action:* correct the story text first, then regenerate the table from it.

---

## S1.1: QSA engagement and CDE scope mapping

### Findings
- **1-M2 (AC quality):** AC1, "the QSA provides a written scope determination within 15 business days", tests a third party's turnaround rather than a deliverable the team controls. *Action:* make the 15 days a contractual term of the engagement, and have the AC verify that the determination is received and lists in-scope systems and gaps.
- **1-M3 (AC quality):** No AC covers a QSA refusal, or remediation that misses the "6 weeks before" date. *Action:* add an AC stating that activation is blocked or rescheduled, and who decides.
- **1-L1 (Traceability):** "So that we have a clear, auditor-confirmed list of remediation items" names no metric. M1 and M2 appear only in Benefit linkage. *Action:* name them in "So that".
- **1-L2 (Completeness):** The NFR "at least 2 weeks before any planned DR production activation" is not in AC3. *Action:* add it to AC3.

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 4 | Metric linkage is in Benefit linkage only |
| Scope integrity | 5 | No issues found |
| AC quality | 3 | External-party AC and no failure path |
| Completeness | 4 | One NFR condition is not reflected in the ACs |

### Verdict
**PASS**: no HIGH findings, and all criteria are 3 or above.

---

## S1.2: Primary-to-standby replication pipeline

### Findings
- **1-M4 (Architecture):** Architecture Constraints omit C2, although the story copies production payment data to the standby. S1.1 says CDE-expanding stories "must include a C2 reference", and ADR-019 requires it. *Action:* add C2 and ADR-019, and state whether production data may replicate before QSA acceptance.
- **1-M5 (AC quality):** C3 requires RPO "under all load conditions including peak", but AC1 tests only "at normal load". The 10,000 TPS requirement is an NFR with no AC. *Action:* add a peak-load AC with a measurable lag limit.
- **1-M6 (AC quality):** The constraint "Application traffic VLANs must have no replication traffic present" is not verified. AC3 captures only "at the VLAN boundary". *Action:* add a check that application VLANs carry no replication traffic.
- **1-M7 (Scope):** AC2 (P2 alert and dashboard red status) duplicates S2.1's monitoring and depends on a dashboard that S2.1 delivers. *Action:* move AC2 to S2.1.
- **1-M8 (Scope coverage):** Discovery MVP item 1 includes a "Standby data centre", but no story provisions it or the "standby payment processing service" that S2.2 activates. *Action:* add a story, or record the owning team and dependency.
- **1-L3 (AC quality):** AC4's "at all measurement points" gives no sampling interval. *Action:* specify one.

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 5 | M2 is named with a clear mechanism |
| Scope integrity | 3 | Overlaps S2.1, and standby provisioning is unassigned |
| AC quality | 3 | Peak load and VLAN exclusion are untested |
| Completeness | 5 | All required fields are populated |

### Verdict
**PASS**: no HIGH findings, but resolve 1-M4 before any production data is replicated.

---

## S2.1: Replication health monitoring and alerting

### Findings
- **1-M9 (AC quality):** No AC here alerts on breach of the 3,600 s RPO limit, or on the monitor receiving no lag data. A stalled monitor could look healthy. *Action:* add both ACs.
- **1-M10 (AC quality):** AC3 shows "green/amber/red" and "RPO compliance status" without defining thresholds. *Action:* state the values for each.
- **1-L4 (Architecture):** "No new CDE-scoped systems are introduced" is asserted, but a monitoring agent connected to a CDE system may itself be in PCI scope. *Action:* include it in the S1.1 QSA submission.
- **1-L5 (AC quality):** The read-only access constraint has no AC. *Action:* add one that verifies write and admin attempts are refused.

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 5 | M2 is named with a clear mechanism |
| Scope integrity | 5 | No issues within this story (overlap is recorded on S1.2) |
| AC quality | 3 | Missing failure cases and undefined thresholds |
| Completeness | 5 | All required fields are populated |

### Verdict
**PASS**: no HIGH findings, and all criteria are 3 or above.

---

## S2.2: Automated failover activation

### Findings
- **1-H1 (AC quality):** AC1 aborts when "replication lag is greater than 300 seconds", but the RPO allows 3,600 s. Failover would be refused while still within RPO. If lag is measured as data age, it also keeps rising once the primary stops, so a real disaster could permanently block failover. *Action:* define how lag is measured at primary failure, align the threshold to C3, and add an authorised, logged override.
- **1-H2 (AC quality):** The NFR allows "script invocation to first live transaction" to take "4 hours at p95". C3 and M1 start the clock at **incident declaration**, so this gives the script the whole budget. p95 also permits misses against a stated limit. *Action:* measure from declaration and give the script its own smaller time budget.
- **1-H3 (Architecture/C2):** No AC stops production activation without the QSA acceptance letter. The script proceeds when lag and "health checks pass" and the operator confirms. *Action:* add C2 and ADR-019 to the constraints, and an AC that blocks production activation without recorded QSA acceptance.
- **1-H4 (AC quality):** AC3 sets "the primary is set to `mode: passive`" and assumes the primary is reachable. No AC fences an unreachable or recovering primary, which risks two active processors and duplicate or divergent transactions. *Action:* add fencing ACs, including the unreachable-primary case.
- **1-H5 (Scope coverage):** "Load balancer reconfiguration — handled by infrastructure team" is excluded with no story, owner deliverable or AC. AC4 needs live traffic to reach the standby. *Action:* record a tracked dependency with its time allowance in the RTO, and include it in the activation sequence.
- **1-M11 (AC quality):** The idempotency and resume requirement is only an NFR. *Action:* add an AC for partial failure and re-invocation.
- **1-M12 (AC quality):** The story says the script "promotes the standby database", but no AC verifies database promotion. No AC covers failed health checks or a declined confirmation. *Action:* add these.

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 5 | M1 is named with a clear mechanism |
| Scope integrity | 3 | A required traffic-routing step has no tracked delivery |
| AC quality | **2 (FAIL)** | See 1-H1 to 1-H4, which require story rework |
| Completeness | 4 | Fields are populated; the NFR content error is scored under AC quality |

### Verdict
**FAIL**: the story could block a legitimate failover, allow a non-compliant one, or leave two active processors.

---

## S2.3: DR runbook and team drills

### Findings
- **1-H6 (AC quality):** AC2 requires drills, but S2.2 excludes failback as a "separate story" that is not in this definition, and no drill environment is specified. A production drill would have no defined way back. *Action:* state where drills run and how the primary is restored, adding a failback story or manual procedure. If discovery scope needs to change, record that decision.
- **1-M13 (Completeness):** The quarterly schedule, which is discovery MVP item 4, appears only in NFRs. *Action:* add an AC for it.
- **1-M14 (AC quality):** "First DR drill must occur within 30 days of production activation" means RTO may be unproven at go-live. *Action:* require a successful pre-production drill before activation.
- **1-M15 (AC quality):** AC3 raises corrective actions only for RTO misses, not RPO misses. *Action:* cover both.
- **1-L6 (Traceability):** "So that on-call engineers can execute failover reliably" does not name M1. The Architecture Constraints also omit C3. *Action:* add both.

### Score
| Criterion | Score | Justification |
|---|---|---|
| Traceability | 4 | M1 appears in Benefit linkage only |
| Scope integrity | 4 | No out-of-scope work; the failback dependency is unresolved |
| AC quality | **2 (FAIL)** | AC2 cannot be safely carried out as written (1-H6) |
| Completeness | 4 | All fields are populated; the drill schedule lacks an AC |

### Verdict
**FAIL**: the drills have no defined environment or return path.

---

## State and records

I have no file tools, so **no review reports, pipeline state, timings, guardrails entries or capture log were written**. Save each story section above to `artefacts/2026-03-10-payment-platform-dr/review/[story-slug]-review-1.md`, including 1-M1 with S1.2, S2.2 and S2.3. The values for `pipeline-state.json` (`stage: "review"`) are:

| Story | reviewStatus | highFindings | health |
|---|---|---|---|
| S1.1 | passed | 0 | amber |
| S1.2 | passed | 0 | amber |
| S2.1 | passed | 0 | amber |
| S2.2 | has-findings | 5 | red |
| S2.3 | has-findings | 1 | red |

**Suggested `capture-log.md` entry (agent-auto):** the propagation table marked constraints as present when the story text omitted them. RTO and RPO thresholds in stories also need checking against the discovery definitions.

## Next step

**Review FAILED ❌ for S2.2 and S2.3.** The oldest open HIGH finding is **1-H1**, the 300 s abort threshold. I recommend fixing 1-H1 to 1-H6 in /definition and then re-running /review. S1.1, S1.2 and S2.1 can go to /test-plan once their MEDIUM findings are fixed or acknowledged in /decisions. I recommend fixing 1-M4 and 1-M7 first, because they change the story text that tests would be written against.