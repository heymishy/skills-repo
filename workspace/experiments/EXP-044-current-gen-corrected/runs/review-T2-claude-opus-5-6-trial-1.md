# Review Report: Payment Platform Disaster Recovery, Run 1

**Scope:** all 5 stories, all 8 categories (A-H). No earlier review was supplied, so this is Run 1 with no diff.
**Review date:** 2026-12-31

**Checked on assumption:**
- The full epic, discovery and benefit-metric files, the coverage matrix and `.github/context.yml` were not included, so I assumed they exist and passed.
- `.github/architecture-guardrails.md` was not included either. Category E covers only C1-C3 and ADR-019 as quoted in the definition.

## FINDINGS

**The definition's "ALL CONSTRAINTS PROPAGATED ✓" claim is false.** The table marks three constraints as present that do not appear in the stories:

| Story | Table says | Story's Architecture Constraints contain | Finding |
|---|---|---|---|
| S1.2 | C2 ✓ | C1 and C3 only | 1-H1 |
| S2.2 | C2 ✓ | C3 only | 1-H2 |
| S2.3 | C3 ✓ | No constraint reference | 1-M10 |

### S1.1: QSA engagement and CDE scope mapping

**1-L1 (D): Scope stability contradicts the complexity note.**
- **Line:** "Scope stability: Stable" against "remediation scope unknown until assessment is complete".
- **Problem:** No story or allowance covers the remediation work itself.
- **Action:** Mark the scope Unstable, and state that remediation will be raised as separate stories.

**1-L2 (C): AC1 depends on an external party's turnaround.**
- **Line:** "the QSA provides a written scope determination within 15 business days".
- **Problem:** The team can fail this AC without doing anything wrong.
- **Action:** Move the 15 days into the QSA engagement terms. Keep the AC on the content of the determination.

### S1.2: Primary-to-standby database replication pipeline

**1-H1 (E): The mandatory QSA gate reference is missing.**
- **Line:** Architecture Constraints list only "C1: All replication traffic…" and "C3: Replication must sustain…".
- **Problem:** This story copies the payments database to a new data centre, which connects infrastructure to the CDE. ADR-019 says such a story "must include a reference to the QSA gate", and S1.1 repeats this for C2. As written, an implementer would not know the work falls within QSA scope.
- **Severity:** An unreferenced ADR is normally MEDIUM. This is HIGH because the reference is itself what ADR-019 requires, and the table wrongly reports it as present.
- **Action:** Add: "C2 / ADR-019: this story extends the CDE to the standby facility. It must be included in the S1.1 QSA scope assessment, and production failover activation is blocked until the QSA acceptance letter is obtained." Also state whether production cardholder data may replicate before QSA sign-off.

**1-M1 (C): Peak load has no AC.**
- **Line:** C3 requires the RPO "under all load conditions including peak transaction volume", but AC1 tests "at normal load" and AC4 names no load.
- **Problem:** The 10,000 TPS requirement appears only as an NFR. Its wording, "lag accumulation exceeding 30 seconds per 60-minute window", could also allow lag to keep growing hour after hour.
- **Action:** Add a peak-load AC with an absolute lag ceiling.

**1-M2 (C/E): AC3 does not fully verify C1.**
- **Line:** "all captured replication packets are confirmed to be on VLAN 402 and TLS-encrypted".
- **Problem:** It does not check that application VLANs carry no replication traffic, or that TLS is 1.3 or higher. The story requires both.
- **Action:** Add a capture on the application VLANs and assert the negotiated TLS version.

**1-M3 (A): No story delivers the standby environment.**
- **Line:** Discovery MVP item 1 is "Standby data centre with continuous database replication", but this story is "database layer only".
- **Problem:** S2.2 activates a "standby payment processing service" that no story provisions or deploys.
- **Action:** Add a story for the standby environment, or name the existing work that delivers it as a dependency.

**1-L3 (B): AC2 overlaps S2.1.**
- **Line:** "the replication dashboard shows a red status indicator".
- **Problem:** S2.1 delivers the dashboard and alerting, so S1.2 cannot be completed independently.
- **Action:** Move AC2 to S2.1, or declare the dependency.

### S2.1: Replication health monitoring and alerting

**1-M4 (E): The CDE exemption is asserted, not established.**
- **Line:** "No new CDE-scoped systems are introduced by this story."
- **Problem:** The monitoring agent connects to replication hosts that handle payment data. ADR-019 applies to stories that connect infrastructure to the CDE, and connected systems can fall within PCI DSS scope.
- **Action:** Add a C2/ADR-019 reference, or cite the QSA determination that excludes the agent.

**1-L4 (C): The alert threshold sits at the normal performance limit.**
- **Line:** "when replication lag exceeds 60 seconds, then a P3 Slack alert fires".
- **Problem:** S1.2 AC1 accepts 60 seconds at p95, so a compliant pipeline can still trigger alerts regularly.
- **Action:** Require a sustained breach, or raise the threshold.

**1-L5 (C): Status colours are undefined.**
- **Line:** "standby health status (green/amber/red)".
- **Action:** Define the condition for each colour so AC3 can be tested.

### S2.2: Automated failover activation

**1-H2 (E/C): Production failover can be activated without QSA sign-off.**
- **Line:** AC2 proceeds when "replication lag is ≤ 300 seconds" and "all pre-failover health checks pass". AC3 then promotes the standby once "the operator confirms".
- **Problem:** C2 requires QSA sign-off before production failover activation, and this story performs that activation. It has no C2 or ADR-019 reference, no QSA precondition and no dependency on S1.1. Its own complexity note acknowledges "CDE expansion at activation time". A build that passes every AC could breach C2.
- **Action, part 1:** Add to Architecture Constraints: "C2 / ADR-019: production activation is prohibited until the signed QSA acceptance letter from S1.1 AC3 is stored in the compliance artefact repository."
- **Action, part 2:** Add an AC: "Given no valid QSA acceptance record exists, when the script is invoked against production, then it exits non-zero, logs the QSA gate as the reason, and changes neither the standby nor the primary mode."
- **Action, part 3:** Declare S1.1 as an upstream dependency.

**1-M5 (A/E): The RTO clock starts at the wrong point.**
- **Line:** "Script execution time is measured from invocation to live transaction confirmation", with an NFR of 4 hours at p95.
- **Problem:** M1 and C3 measure from **incident declaration**. A script taking the full 4 hours meets the NFR but misses the RTO once decision time is added. The p95 qualifier also loosens C3.
- **Action:** Set a script budget well below 4 hours, and allocate the remainder to declaration, decision and traffic cutover.

**1-M6 (C/E): The lag abort could block failover in a real disaster.**
- **Line:** "greater than 300 seconds… the script aborts with exit code 1".
- **Problem:** The RPO allows 3,600 seconds. If the primary is down and lag is measured by data age, it will pass 300 seconds within minutes. There is no override, so the script could refuse to run when it is most needed.
- **Action:** Define how lag is measured when the primary is unreachable. Align the threshold with the RPO, or add an authorised and logged override.

**1-M7 (C): An unreachable primary is not handled.**
- **Line:** "the primary is set to `mode: passive`".
- **Problem:** In a disaster the primary may not respond. No AC covers that case, or prevents both sites being active if the primary recovers. Two active sites would also breach the active-passive scope.
- **Action:** Add an AC for fencing an unreachable primary and preventing dual-active operation.

**1-M8 (C/D): Failure paths and access control are missing.**
- **Line:** "when all pre-failover health checks pass".
- **Problem:** The checks are not listed. No AC covers a failed check or an operator declining. Resuming after partial failure is only an NFR, and nothing states who may run the script.
- **Action:** List the checks, add ACs for failed checks, declined confirmation and resume, and add an authorisation NFR.

**1-M9 (B): Critical dependencies have no owner in this definition.**
- **Line:** "Load balancer reconfiguration — handled by infrastructure team" and "Failback automation… separate story".
- **Problem:** AC4 needs live traffic to reach the standby, which presumably depends on the load balancer change. The failback story is not in this definition.
- **Action:** Link a named owner and work item for each, and include cutover time in the RTO budget.

**1-L6 (C): AC4 assumes a PagerDuty incident already exists.**
- **Line:** "a P1 PagerDuty incident is automatically updated".
- **Action:** State whether the script creates an incident or requires an incident ID.

### S2.3: DR runbook and team drills

**1-M10 (E): The C3 reference is missing.**
- **Line:** "Process and documentation story — no system changes."
- **Problem:** The table marks C3 ✓, and AC2 and AC3 measure against the RTO, but the constraint is not listed.
- **Action:** Add C3 with the 4-hour target measured from incident declaration.

**1-M11 (C): No AC requires a drill or a schedule.**
- **Line:** "Given a DR drill is conducted".
- **Problem:** All three ACs could be satisfied without a quarterly schedule, which is discovery MVP item 4. It appears only in the NFRs.
- **Action:** Add ACs for the published quarterly schedule and completion of the first drill.

**1-M12 (B/E): Drill conditions are undefined.**
- **Line:** "First DR drill must occur within 30 days of production activation."
- **Problem:** The story does not say whether drills run in production. A production drill would trigger C2 and need a route back to the primary, but failback is out of scope in S2.2. The first drill also comes after go-live, so the RTO could be unproven at launch.
- **Action:** Define the drill environment, add C2 if it is production, document manual failback, and require a pre-activation rehearsal.

**1-L7 (D): Runbook ownership is unclear.**
- **Line:** S2.2 names "a corresponding runbook at `docs/dr-activation-runbook.md`", while S2.3 publishes "the DR runbook".
- **Action:** State whether these are the same document and which story writes it.

### Categories F, G and H

- **Category F:** N/A, no journey.js-touching file in scope.
- **Category G:** N/A, no skills.js-touching file in scope.
- **Category H:** N/A, no journeys.js-touching file in scope.

## SCORE

| Story | Traceability | Scope integrity | AC quality | Completeness | F / G / H |
|---|---|---|---|---|---|
| S1.1 | 5 | 5 | 4 | 4 | 5 / 5 / 5 |
| S1.2 | 3 | 4 | 3 | 4 | 5 / 5 / 5 |
| S2.1 | 5 | 5 | 4 | 5 | 5 / 5 / 5 |
| S2.2 | 3 | 3 | **2 (FAIL)** | 3 | 5 / 5 / 5 |
| S2.3 | 4 | 3 | 3 | 4 | 5 / 5 / 5 |

**Justifications**
- **S1.1:** References and scope are sound. AC1 relies on an external party, and the stability rating is contradictory.
- **S1.2:** The standby environment has no delivery story, AC2 overlaps S2.1, and peak load and full C1 checks are missing from the ACs.
- **S2.1:** The metric link is clear. The alert threshold and status colours need tightening.
- **S2.2:** The RTO clock differs from M1, dependencies are unlinked, and access control is absent. AC quality fails on these lines:
  - AC1, "the script aborts with exit code 1": no route forward in a real outage (1-M6).
  - AC2, "all pre-failover health checks pass": checks undefined, and no QSA precondition (1-H2, 1-M8).
  - AC3, "the primary is set to `mode: passive`": unreachable primary not handled (1-M7).
- **S2.3:** The metric link is clear, but drill conditions are undefined and no AC requires the schedule.

Category E has no numeric score in this skill. Its HIGH findings block progression regardless of the scores above.

## VERDICT

| Story | Verdict | HIGH | MEDIUM | LOW | Next step |
|---|---|---|---|---|---|
| S1.1 | PASS ✅ | 0 | 0 | 2 | Ready for /test-plan |
| S1.2 | **FAIL ❌** | 1 | 3 | 1 | Resolve 1-H1, then re-run /review |
| S2.1 | PASS ✅ | 0 | 1 | 2 | Acknowledge 1-M4 in /decisions, or fix it |
| S2.2 | **FAIL ❌** | 1 | 5 | 1 | Resolve 1-H2 and rework the ACs, then re-run /review |
| S2.3 | PASS ✅ | 0 | 3 | 1 | Acknowledge MEDIUMs in /decisions, or fix them |

**Review FAILED ❌, Run 1: 2 HIGH, 12 MEDIUM, 7 LOW.** The definition cannot progress as a set because the story that performs production failover does not enforce the mandatory PCI DSS QSA gate.

**Recommended fix order**
1. Fix 1-H1 and 1-H2, then correct the propagation table against the actual story text.
2. Rework the S2.2 ACs (1-M5 to 1-M8). 1-M6 and 1-M7 matter most because they affect whether failover works in a real outage.
3. Close the delivery gaps: standby environment, load balancer cutover and failback (1-M3, 1-M9, 1-M12).
4. Re-run /review on S1.2 and S2.2, plus any other story you edit.

I recommend holding S2.3's test plan until S2.2 is reworked, because its runbook depends on that script.

## State update: not written

I have no file access in this run, so **no review artefacts, pipeline state, timing records or capture-log entries were saved**. These are the values to apply to `.github/pipeline-state.json`, adding `updatedAt` at the time of writing:

```json
[
  { "story": "S1.1", "stage": "review", "reviewStatus": "passed", "highFindings": 0, "health": "green" },
  { "story": "S1.2", "stage": "review", "reviewStatus": "has-findings", "highFindings": 1, "health": "red" },
  { "story": "S2.1", "stage": "review", "reviewStatus": "passed", "highFindings": 0, "health": "amber" },
  { "story": "S2.2", "stage": "review", "reviewStatus": "has-findings", "highFindings": 1, "health": "red" },
  { "story": "S2.3", "stage": "review", "reviewStatus": "passed", "highFindings": 0, "health": "amber" }
]
```

- **Still to save:** one report per story at `artefacts/2026-03-10-payment-platform-dr/review/[story-slug]-review-1.md`, and the matching `workspace/state.json` updates.
- **Guardrails:** I have not proposed `guardrails[]` entries because I could not see the registry IDs.
- **For `workspace/capture-log.md` (agent-auto):** the constraint propagation summary reported ✓ for constraints missing from the story text. Check that table against each story's Architecture Constraints field before accepting it.