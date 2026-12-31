# Review Report: Payment Platform Disaster Recovery (Run 1)

**Feature:** `2026-03-10-payment-platform-dr` | **Review date:** 2026-12-31
**Scope:** all 5 stories, categories A-H. There are no previous reviews in the input, so this is treated as Run 1 with no diff.

**Assumptions**
- The epic, benefit-metric and `architecture-guardrails.md` artefacts were not included, so I assumed they exist and passed.
- Category E was checked against C1-C3 and ADR-019 as quoted in the definition. The guardrails registry itself was not visible.

---

# FINDINGS

## HIGH: must be resolved before /test-plan

### 1-H1: S1.2 omits the mandatory QSA gate, but the summary says it is present
**Category E (C2, ADR-019)**

- S1.1 states: *"All subsequent stories that expand the CDE perimeter must include a C2 reference in their Architecture Constraints."* ADR-019 requires the same of *"any story that connects infrastructure to the CDE"*.
- S1.2 copies the live payments database to a new facility, which is the clearest CDE expansion in the set. Its Architecture Constraints list only C1 and C3.
- The propagation table marks S1.2 / C2 as ✓, and the summary says *"ALL CONSTRAINTS PROPAGATED ✓"*. Both are incorrect.

**Action:**
- Add C2 and ADR-019 to S1.2's Architecture Constraints.
- State whether production cardholder data may replicate to the standby before QSA acceptance, and add an AC enforcing the answer.
- Correct the summary.

### 1-H2: S2.2 can activate production failover without QSA sign-off
**Category E (C2, ADR-019)**

- C2 requires *"QSA sign-off ... before production failover activation"*. S2.2 builds that activation, but its Architecture Constraints list only C3 and the script paths.
- No AC checks for the QSA acceptance letter. AC2 refers only to *"all pre-failover health checks"*, which are not defined.
- The story acknowledges the issue in its Complexity field: *"CDE expansion at activation time requires careful sequencing"*.
- The table again marks C2 as ✓ incorrectly.

**Action:**
- Add C2 and ADR-019 to the Architecture Constraints.
- Add an AC, for example: *"Given no valid QSA acceptance letter is recorded, when production activation is invoked, then the script exits non-zero, logs the reason, and changes no service mode."*
- Correct the summary.

### 1-H3: S2.2 AC1 blocks failover in disasters it should handle
**Categories C and E (C3)**

- AC1: *"when the standby replication lag is greater than 300 seconds at activation time, then the script aborts with exit code 1"*.
- C3 permits up to 1 hour of data loss. A lag of 301-3,600 seconds is within RPO, yet failover is refused.
- If the primary is lost, replication has stopped and the lag cannot recover. The abort is then permanent, there is no override, and the 4-hour RTO cannot be met by this script.

**Action:** Decide the policy with the discovery approvers. I recommend three bands:
- **≤ 300s:** proceed.
- **301-3,600s:** warn, then require explicit, logged operator acceptance of the data loss.
- **> 3,600s:** block unless a named senior authority overrides.

Give each band its own AC.

---

## MEDIUM: resolve, or acknowledge in /decisions

### S1.1

**1-M1: ACs assume the QSA outcome is favourable (C).**
- AC3 says *"a signed QSA acceptance letter is obtained"*, with no AC for rejection or new findings.
- AC1 is circular: *"when the QSA scope review is complete, then the QSA provides a written scope determination within 15 business days"*. The start of the 15 days is unclear.
- **Action:** Start the clock at submission. Add an AC for a rejected or conditional assessment that keeps activation blocked.

**1-M2: "Production activation" is undefined (C).**
- It could mean DR capability go-live or an actual failover event. S1.1 deadlines, C2 and S2.3 drill timing all depend on it.
- A letter *"at least 2 weeks before any planned DR production activation"* makes sense only for go-live.
- **Action:** Define two separate terms and use them consistently across all stories.

### S1.2

**1-M3: AC3 does not fully verify C1 (C, E).**
- The constraint requires *"TLS 1.3 or higher"*, but AC3 checks only *"TLS-encrypted"*.
- The constraint also says application VLANs must carry no replication traffic. AC3 never requires a capture on those VLANs.
- **Action:** Assert TLS 1.3 or higher, and add a separate AC for application VLAN captures.

**1-M4: Peak-load behaviour has no AC (C).**
- C3 applies *"under all load conditions including peak transaction volume"*. AC1 covers only *"normal load"*, and AC4 specifies no load.
- The 10,000 TPS target appears only in an NFR, whose wording, *"lag accumulation exceeding 30 seconds per 60-minute window"*, is ambiguous.
- **Action:** Add an AC for lag at 10,000 TPS over a stated duration, and clarify the NFR.

**1-M5: No security NFRs for the standby data store (D).**
- NFRs cover throughput and latency only. Encryption at rest, access control and audit logging are missing for a full copy of payment data.
- **Action:** Add these NFRs, aligned with the QSA scope.

**1-M6: No story delivers the standby environment (epic-level, A).**
- Discovery MVP item 1 is a *"Standby data centre with continuous database replication"*. S1.2 covers *"database layer only"*.
- S2.2 AC3 relies on a *"standby payment processing service"* that no story provisions.
- **Action:** Add a story for standby compute, services and network, or record it as an existing dependency with an owner.

### S2.1

**1-M7: ADR-019 is not addressed (E).**
- The story says *"No new CDE-scoped systems are introduced"*, but it connects a monitoring agent to the payment replication system. ADR-019 covers connecting infrastructure to the CDE.
- **Action:** Reference ADR-019 and C2, and have the QSA confirm whether the agent is in scope.

**1-M8: The alert threshold conflicts with accepted performance (C).**
- S1.2 AC1 accepts replication within 60 seconds at p95, so up to 5% of transactions may exceed it in healthy operation.
- S2.1 AC1 alerts whenever lag *"exceeds 60 seconds"*, which risks routine false alarms.
- **Action:** Add a sustained duration or raise the threshold.

### S2.2

**1-M9: The RTO clock starts too late (E, C3).**
- C3 and M1 measure from *incident declaration*. S2.2 measures *"from invocation"* and gives the script the full *"4 hours at p95"*.
- A compliant script could still miss the RTO once triage and decision time are included.
- **Action:** Allocate the 4 hours across declaration, decision, script and traffic cutover, then give the script its own smaller limit.

**1-M10: An unreachable primary is not covered (C).**
- AC3 requires *"the primary is set to `mode: passive`"*, which may be impossible in a site loss.
- There is no AC preventing both sites from being active if the primary returns.
- **Action:** Add ACs for an unreachable primary and for fencing it on recovery.

**1-M11: Failure and resume paths have no ACs (C).**
- Missing cases are a failed health check, an operator declining the plan, and a step failing mid-promotion.
- The requirement to *"resume from the last completed step"* appears only as an NFR.
- **Action:** Add one AC per case.

**1-M12: Traffic cutover is an untracked dependency (B).**
- *"Load balancer reconfiguration — handled by infrastructure team"* is out of scope, yet AC4 needs live transactions to reach the standby.
- **Action:** Record the dependency, owner, trigger and time allowance in the story and runbook.

### S2.3

**1-M13: C3 is marked as propagated but is absent (E).**
- The table shows S2.3 / C3 as ✓. The Architecture Constraints contain only *"no system changes"* and the script reference.
- **Action:** Add C3, including the declaration-based RTO clock, or correct the table.

**1-M14: Drills have no route back to the primary (B).**
- S2.2 defers failback to a *"separate story"*, but none exists here. A live quarterly drill would leave production on the standby.
- **Action:** Add a failback story or a documented manual procedure, or specify that drills run in isolation.

**1-M15: Drill commitments are untested, and the first drill comes too late (C).**
- Quarterly drills are MVP item 4, but the schedule appears only in the NFRs.
- *"First DR drill must occur within 30 days of production activation"* allows go-live without a demonstrated RTO.
- **Action:** Add a schedule AC and require a successful drill or rehearsal before go-live.

---

## LOW

| ID | Story | Finding | Action |
|---|---|---|---|
| 1-L1 | S1.1 | *"Scope stability: Stable"* conflicts with *"remediation scope unknown until assessment is complete"*. The 5-day estimate also excludes QSA wait time. | Mark as unstable and separate effort from elapsed time. |
| 1-L2 | S1.2 | AC2 needs a replication dashboard and alerting, which S2.1 appears to own. | Assign ownership to one story and record the dependency. |
| 1-L3 | S2.1 | *"green/amber/red"* thresholds are undefined, and no alert is specified for breach of the 60-minute RPO. | Define the thresholds and add an RPO-breach alert. |
| 1-L4 | S2.2 | `docs/dr-activation-runbook.md` is named here, but S2.3 also owns the runbook. No S2.2 AC covers it. | State which story authors it. |
| 1-L5 | S2.3 | AC1 assumes *"both reviewers sign off"*, with no path for rejection. | Add an AC for review comments and re-review. |
| 1-L6 | All | Discovery and benefit-metric references appear only in the document header. | Add references to each story file. |

**Categories F, G and H:** N/A. No journey.js-, skills.js- or journeys.js-touching file is in scope. Each scores 5.

---

# SCORE

| Story | Traceability | Scope integrity | AC quality | Completeness | HIGH | MEDIUM | LOW* |
|---|---|---|---|---|---|---|---|
| S1.1 | 4 | 5 | 3 | 4 | 0 | 2 | 1 |
| S1.2 | 3 | 5 | 3 | 3 | 1 | 4 | 1 |
| S2.1 | 4 | 5 | 3 | 4 | 0 | 2 | 1 |
| S2.2 | 4 | 3 | **2, FAIL** | 4 | 2 | 4 | 1 |
| S2.3 | 4 | 3 | 3 | 4 | 0 | 3 | 1 |

*1-L6 applies to every story and is not included in the per-story counts.

**Justifications**
- **Traceability:** Metric links are real throughout, but references sit only in the header (1-L6). S1.2 scores lower for the MVP delivery gap (1-M6).
- **Scope integrity:** Nothing implements an excluded item. S2.2 and S2.3 lose points for exclusions they depend on (1-M12, 1-M14).
- **AC quality:** All stories have at least 3 Given/When/Then ACs, but failure paths are weak. S2.2 needs rework because of these lines:
  - AC1, *"the script aborts with exit code 1"*: blocks failover that is within RPO (1-H3).
  - AC2, *"when all pre-failover health checks pass"*: the checks are undefined and there is no failure outcome (1-H2, 1-M11).
  - AC3, *"the primary is set to `mode: passive`"*: may be impossible when the primary is lost (1-M10).
- **Completeness:** All template fields are populated with named personas. S1.2 lacks security NFRs (1-M5).

---

# VERDICT

**Review FAILED ❌ (Run 1): 3 HIGH, 15 MEDIUM and 6 LOW findings; S1.2 and S2.2 cannot proceed to /test-plan.**

| Story | Verdict | Reason |
|---|---|---|
| S1.1 | PASS | No HIGH findings; acknowledge or fix 1-M1 and 1-M2. |
| S1.2 | **FAIL** | 1-H1 blocks progression, although every criterion scores at least 3. |
| S2.1 | PASS | No HIGH findings; acknowledge or fix 1-M7 and 1-M8. |
| S2.2 | **FAIL** | 1-H2 and 1-H3 block progression, and AC quality is below 3. |
| S2.3 | PASS | No HIGH findings; acknowledge or fix 1-M13 to 1-M15. |

**Oldest open finding:** 1-H1, the missing C2/ADR-019 gate in S1.2.

**Recommended next step:** Fix the three HIGH findings and re-run /review on S1.2 and S2.2. I recommend holding /test-plan for the passing stories until 1-M2 and 1-M9 are settled, because those definitions affect tests across the set.

---

## Pipeline state: not updated

I had no file access in this run, so the review reports, `pipeline-state.json`, `workspace/state.json`, guardrails, timing records and capture log **have not been written**. These are the story values to apply:

| Story | stage | reviewStatus | highFindings | health |
|---|---|---|---|---|
| S1.1 | review | passed | 0 | amber |
| S1.2 | review | has-findings | 1 | red |
| S2.1 | review | passed | 0 | amber |
| S2.2 | review | has-findings | 2 | red |
| S2.3 | review | passed | 0 | amber |

- **Reports:** save one per story as `artefacts/2026-03-10-payment-platform-dr/review/[story-slug]-review-1.md`.
- **Guardrails:** if ADR-019 is in the registry, set it to `not-met`, citing 1-H1, 1-H2 and 1-M7.
- **Capture log:** record that the definition's propagation summary claimed full coverage while three ticked cells had no matching constraint in the story (1-H1, 1-H2, 1-M13).