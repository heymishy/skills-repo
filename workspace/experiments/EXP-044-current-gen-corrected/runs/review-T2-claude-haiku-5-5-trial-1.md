# Review: Payment Platform DR (Run 1)

**Scope:** S1.1, S1.2, S2.1, S2.2, S2.3, plus a set-level check across all five. No prior review artefacts were provided, so this is Run 1.

**Entry conditions:** Met on the basis of the supplied content. Discovery is Approved, the benefit metric is Active, and the epics are present. The `architecture-guardrails.md` file was not supplied, so **Category E is run only against ADR-019 and C2 as quoted in the story text**. Categories F, G and H are N/A because no journey, skills or journeys test files are in scope.

**Tooling limit:** I cannot read or write files in this session. The artefact below must be saved to `artefacts/2026-03-10-payment-platform-dr/review/[story-slug]-review-1.md`, and the state changes listed at the end must be applied manually. I have not updated `pipeline-state.json`, `pipeline-timings.jsonl` or `capture-log.md`, so I cannot confirm pipeline state was updated.

---

## FINDINGS

### Set-level (cross-story)

**1-H1 (HIGH): Discovery MVP item 1 is not delivered by any story.**
Discovery MVP item 1 is "Standby data centre with continuous database replication". S1.2 covers replication only. No story provisions the standby processing stack, the standby payment service, or the VLAN 402 network. S2.2 promotes a standby service that no story deploys.
*Fix:* Add a story under Epic 1 for standby stack provisioning and VLAN 402 isolation. Its ACs should prove the standby service is deployable and that VLAN 402 carries replication traffic only (C1).

**1-M9 (MEDIUM): No story owns remediation delivery.**
S1.1 AC2 and AC3 require QSA remediation items to be resolved before activation, but no story delivers that work.
*Fix:* Add a remediation tracking story or name the owning backlog and an AC that links it to the QSA gate.

### S1.1: QSA engagement and CDE scope mapping

**1-M8 (MEDIUM): Scope stability contradicts the complexity rationale.** The story is marked "Stable", but its own complexity note says "remediation scope unknown until assessment is complete".
*Fix:* Change scope stability to "Unstable — pending QSA determination".

**1-M11 (MEDIUM, part): The "So that" clause does not name a metric.** It refers to an auditor-confirmed remediation list, not M1 or M2. The benefit linkage field does name them.
*Fix:* Rewrite the "So that" clause to reference M1 and M2.

**1-L4 (LOW): Benefit coverage matrix not supplied.** Metric existence in the matrix cannot be verified.

### S1.2: Primary-to-standby replication

**1-H2 (HIGH, shared with S2.2): C2 / ADR-019 gate is missing, but the propagation table says ✓.** S1.2 connects infrastructure to the CDE. Its Architecture Constraints contain only C1 and C3, with no C2 or QSA gate reference. The propagation table marks C2 as ✓ for S1.2 and S2.2, which is a false compliance claim on a PCI gate.
*Fix:* Add a C2 / ADR-019 reference to the Architecture Constraints of S1.2 and S2.2. Correct the propagation table.

**1-M1 (MEDIUM): C1 isolation is only verified in one direction.** AC3 confirms replication packets are on VLAN 402. No AC confirms application VLANs carry no replication traffic.
*Fix:* Add an AC for the reverse check.

**1-M2 (MEDIUM): Peak-load RPO is not verified by any AC.** C3 requires RPO ≤ 1h "under all load conditions including peak". The 10,000 TPS NFR is not tied to an AC, and AC1 tests normal load only.
*Fix:* Add an AC for RPO compliance at peak volume.

**1-M3 (MEDIUM): "at all measurement points" is undefined.** AC4 cannot be tested without defined measurement points.
*Fix:* Define the sampling points and interval.

**1-L1 (LOW): Complexity 2 does not match effort XL (8 days).** Re-check one of these.

**1-L3 (LOW): TLS version is not verified.** C1 requires TLS 1.3 or higher, but AC3 checks encryption only.

### S2.1: Replication health monitoring

**1-M4 (MEDIUM): The C2 N/A is asserted without support.** The story says "No new CDE-scoped systems are introduced", but the monitoring agent connects to the replication status endpoint of a CDE-expanding system. ADR-019 is triggered by connecting infrastructure to the CDE.
*Fix:* Reference the QSA scope determination that supports the N/A, or add the C2 reference.

**1-M5 (MEDIUM): Alert thresholds conflict across stories.** S1.2 AC2 fires a P2 PagerDuty alert at 300s lag. S2.1 AC1 fires a P3 Slack alert at 60s lag. The Architecture Constraints for S2.1 say compliance is measured against the "60-minute RPO threshold", while AC1 uses 60 seconds.
*Fix:* Create one alert threshold table with a single owner per alert.

**1-L2 (LOW): AC4 has no lag value for connectivity alerts.** P1 connectivity alerts may not have a meaningful lag value at acknowledgement.

**1-L6 (LOW): Read-only monitoring access is unverified.** It appears only in Architecture Constraints, with no AC.

### S2.2: Automated failover activation

**1-H3 (HIGH): RTO is measured from the wrong start point and against the wrong statistic.** M1 and C3 define RTO from incident declaration to live processing, with a bound of ≤ 4 hours. S2.2 measures from script invocation, and its NFR uses p95. This excludes detection, declaration and decision time, so the story can pass while M1 fails. A p95 is also not a bound.
*Fix:* Measure from declaration. Set the NFR as a maximum with a budget for pre-invocation steps.

**1-H4 (HIGH): A hard abort at lag > 300s has no override, and an unmeasurable lag case is undefined.** AC1 aborts activation when lag exceeds 300s. C3 accepts up to 1h of data loss, so this threshold is far stricter than the RPO. If the primary is down and lag cannot be measured, the behaviour is not defined. A legitimate failover could therefore be blocked indefinitely.
*Fix:* Add an authorised override path (dual approval, logged). Define behaviour when lag is unavailable. Reconcile the 300s threshold with the 1h RPO.

**1-H5 (HIGH): No fencing before standby goes active.** AC3 sets the primary to passive but assumes the primary is reachable. If it is not, both sides could process payments.
*Fix:* Add an AC requiring confirmed primary fencing, or documented manual confirmation, before the standby is set active. Add a failure path for the case where the primary cannot be reached.

**1-M6 (MEDIUM): Idempotency NFR has no AC.** Resume-from-last-step behaviour is not tested.
*Fix:* Add an AC for re-invocation after partial failure.

**1-M7 (MEDIUM): Load balancer dependency is undeclared.** Load balancer reconfiguration is out of scope, but AC4 (first live transaction on standby) cannot happen without it.
*Fix:* Declare the dependency and name the owning team's deliverable.

**1-L5 (LOW): AC4 has no timeout and no defined source for the PagerDuty incident ID.**

### S2.3: DR runbook and drills

**1-M10 (MEDIUM): Drill environment is unspecified.** If drills run against production, activation touches the CDE and needs the C2 gate.
*Fix:* Specify the environment, and add the C2 reference if production is in scope.

**1-M11 (MEDIUM, part): The "So that" clause does not name a metric.** It refers to reliable execution under pressure, not M1.
*Fix:* Reference M1.

---

## SCORE

| Story | Traceability | Scope integrity | AC quality | Completeness | Result |
|---|---|---|---|---|---|
| S1.1 | 3 | 4 | 4 | 4 | PASS |
| S1.2 | **2** | 4 | 3 | 4 | FAIL |
| S2.1 | 4 | 4 | 3 | 4 | PASS |
| S2.2 | **2** | 3 | 3 | 3 | FAIL |
| S2.3 | 3 | 4 | 4 | 4 | PASS |
| Set-level | — | **2** (1-H1) | — | — | FAIL |

**Justifications for sub-threshold scores:**
- S1.2 Traceability 2: C2 is claimed as propagated but is absent (1-H2).
- S2.2 Traceability 2: RTO basis and statistic contradict M1 and C3 (1-H2, 1-H3).
- S2.2 Scope 3: the standby service it promotes is not delivered by any story (1-H1), and the load balancer dependency is undeclared (1-M7).
- S2.2 Completeness 3: safety behaviours (fencing, override) and the idempotency NFR have no ACs (1-H4, 1-H5, 1-M6).
- Set-level Scope 2: MVP item 1 has no delivery story (1-H1).

---

## VERDICT

**FAIL.** Five HIGH findings block `/test-plan`. Three stories pass individually (S1.1, S2.1, S2.3), but the set fails on 1-H1.

**Oldest open HIGH:** 1-H1, the missing standby build scope.

**Fix guidance for each HIGH** (taking the recommended option, since this run cannot prompt):
1. **1-H1:** Add a standby provisioning and VLAN 402 story under Epic 1, as described above.
2. **1-H2:** Add the C2 / ADR-019 reference to S1.2 and S2.2. Add an S2.2 AC that blocks activation unless the S1.1 AC3 QSA acceptance letter is present and logged. Correct the propagation table.
3. **1-H3:** Restate the S2.2 RTO NFR as a maximum measured from incident declaration.
4. **1-H4:** Define a logged, dual-approved override in S2.2. Define the unmeasurable-lag behaviour. Reconcile the 300s threshold with the 1h RPO.
5. **1-H5:** Add a fencing AC to S2.2 with a failure path.

---

## Pipeline state changes to apply manually

- **S1.1, S2.1, S2.3:** `reviewStatus: "passed"`, `highFindings: 0`, `health: "green"`, `stage: "review"`. Note the set-level 1-H1 in the epic record.
- **S1.2:** `reviewStatus: "has-findings"`, `highFindings: 1`, `health: "red"`.
- **S2.2:** `reviewStatus: "has-findings"`, `highFindings: 4`, `health: "red"`.
- **Feature guardrails array:** not updated, because the registry was not supplied.
- **Capture log candidates (agent-auto):** the C2 propagation table was marked ✓ without the corresponding reference in the story text. The RTO start point was set at invocation rather than declaration.