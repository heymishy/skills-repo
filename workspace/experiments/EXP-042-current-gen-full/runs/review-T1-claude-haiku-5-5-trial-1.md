# Review: Payment Platform DR (Run 1)

**Scope:** 5 stories (S1.1, S1.2, S2.1, S2.2, S2.3), all 8 categories. No prior review artefacts were supplied, so this is Run 1.

**Important:** I have no file-write or command tools in this environment. Nothing below has been saved to disk. The per-story artefacts, `pipeline-state.json`, `workspace/state.json`, the timing record, and the capture log are provided as content at the end for you to persist.

**Inputs assumed:** The epic artefact and benefit coverage matrix were not supplied, and I could not read `architecture-guardrails.md` or `templates/story.md`. Per the run conditions I assumed these exist and passed. Category E is therefore checked only against ADR-019 as cited in the stories.

---

## FINDINGS

### HIGH (block progression)

**1-H1 · S1.2 · Traceability and AC coverage (C1)**
Architecture Constraints: *"Application traffic VLANs must have no replication traffic present."* No AC tests this negative condition. AC3 only checks that replication packets are on VLAN 402.
**Action:** Add an AC: *Given replication is running, when traffic on application VLANs is captured for at least 1 hour, then zero replication flows are observed.*

**1-H2 · S1.2 · AC coverage (C3 peak load)**
C3 requires RPO "under all load conditions including peak transaction volume." AC1 explicitly tests "normal load." The only peak coverage is an NFR, *"without lag accumulation exceeding 30 seconds per 60-minute window"*, which is a different metric from the RPO bound.
**Action:** Add an AC: *Given production peak load (10,000 TPS), when lag is measured over a 60-minute window, then p95 lag is ≤ 60 seconds and no measurement exceeds 3,600 seconds.*

**1-H3 · S2.1 · Architecture compliance (ADR-019)**
The story states *"No new CDE-scoped systems are introduced"* but has the monitoring agent read the replication status endpoint on the CDE-scoped replication host (S1.2). ADR-019 requires any story that connects infrastructure to the CDE to reference the QSA gate. There is no such reference.
**Action:** Add the QSA gate reference, or cite evidence from the S1.1 QSA scope determination that the endpoint is outside CDE scope.

**1-H4 · S2.2 · AC quality (not Given/When/Then, unmeasurable)**
- *"AC1: The failover should complete quickly."*
- *"AC2: The system should handle load gracefully during failover."*
- *"AC3: Monitoring alerts should fire promptly when failover is activated."*

**Action:** Rewrite all three in Given/When/Then with numeric bounds. AC1 must carry the C3 RTO bound (≤ 4 hours from declaration). AC2 must define the load and the success criteria. AC3 must name the alert (S2.1 AC1 or AC2) and its time bound.

**1-H5 · S2.2 · NFR not measurable**
*"NFRs: Must comply with RTO requirements."* This restates the constraint without a testable threshold.
**Action:** Replace with the C3 bound, e.g. *"Live transaction processing on standby begins ≤ 4 hours from incident declaration."*

**1-H6 · S2.2 · Constraint coverage (C3)**
Architecture Constraints: *"The activation script must complete the full promotion sequence within the RTO window."* The propagation table marks C3 ✓ for S2.2, but no AC verifies it. The table overstates coverage.
**Action:** Add an AC with the RTO bound (resolved by 1-H5), or correct the propagation table.

**1-H7 · S2.2 · Constraint coverage (C2 gate)**
Architecture Constraints: *"The QSA acceptance letter obtained in S1.1 must be present before the activation script can proceed to live transaction mode."* No AC enforces this gate.
**Action:** Add an AC: *Given no QSA acceptance letter exists in the compliance artefact repository, when activation is invoked, then the script halts before live transaction mode and records the reason.* Also add the ADR-019 reference (see 1-M5).

**1-H8 · Batch · Scope coverage (Discovery MVP item 1)**
Discovery MVP item 1 is *"Standby data centre with continuous database replication."* No story provisions the standby data centre infrastructure. S1.2 assumes a standby database server already exists.
**Action:** Add a standby infrastructure provisioning story, or, if the epic artefact covers it, reference that coverage explicitly.

### MEDIUM (acknowledge in /decisions if proceeding)

- **1-M1 · S1.1 · Completeness:** Scope stability is "Stable," but the complexity note says *"remediation scope unknown until assessment is complete."* These contradict each other. **Action:** Declare scope stability as "Unstable — pending QSA determination," or remove the contradiction.
- **1-M2 · S1.1 · AC3:** The Then clause (*"a signed QSA acceptance letter is obtained"*) depends on a third party's outcome. The team cannot control it, so it is not testable as written. **Action:** Restate the Then as the team's observable action, e.g. *"the request is submitted and the response is filed in the repository."*
- **1-M3 · S1.2 · AC1:** *"Normal load"* is undefined. **Action:** Define it numerically, e.g. "≤ 50% of the 10,000 TPS peak."
- **1-M4 · S1.2 · Architecture (ADR-019):** The story connects the standby DB to the CDE-scoped primary but does not reference ADR-019. **Action:** Add the reference.
- **1-M5 · S2.2 · Architecture (ADR-019):** The story describes a CDE-expanding event but does not reference ADR-019. **Action:** Add the reference.
- **1-M6 · S1.2 / S2.1 · Alert ownership:** Replication lag alerting is split across two stories with different thresholds: P3 Slack at 60s (S2.1 AC1) and P2 PagerDuty at 300s (S1.2 AC2). Both are plausible, but ownership is unclear. **Action:** Designate one owner per alert tier, or state explicitly that the tiers are complementary.
- **1-M7 · S2.3 · Drill scope and C2:** Drills will likely execute the S2.2 activation script, which is CDE-expanding. The drill environment and the QSA gate treatment for drills are unspecified. **Action:** State whether drills run in staging or production, and how the C2 gate applies.
- **1-M8 · Batch · Traceability:** No story references the discovery or benefit-metric artefacts by ID. The "So that" clauses in S1.1, S2.1, and S2.3 do not name a metric. The template was not supplied, so I cannot confirm these fields are required. **Action:** Add the artefact references and name M1 or M2 in the "So that" clauses.

### LOW (note only)

- **1-L1 · S2.1 · AC2:** "Within 30 seconds" lacks a defined start point. Does the 10-second window start at connectivity loss or at the threshold breach?
- **1-L2 · S1.2 · NFRs:** The 10,000 TPS volume and 5 ms p99 latency are not traceable to any discovery constraint. Confirm their source.
- **1-L3 · S2.3 · AC3:** "Clear description" is subjective. Consider specifying required fields.
- **1-L4 · S2.2 · Out-of-scope:** Failback is deferred to a "separate story" that is not in this batch. Confirm it exists.
- **1-L5 · Batch · Traceability:** The benefit coverage matrix was not supplied, so metric entries could not be verified.

---

## SCORE

| Story | Traceability | Scope integrity | AC quality | Completeness | HIGH | Result |
|---|---|---|---|---|---|---|
| S1.1 QSA engagement | 4 | 5 | 3 | 4 | 0 | **PASS** |
| S1.2 Replication pipeline | 3 | 5 | 3 | 4 | 2 | **FAIL** |
| S2.1 Monitoring & alerting | 4 | 5 | 4 | 4 | 1 | **FAIL** |
| S2.2 Automated failover | 2 | 4 | 1 | 2 | 4 | **FAIL** |
| S2.3 DR runbook & drills | 4 | 4 | 4 | 4 | 0 | **PASS** |

Category E (architecture): H3 (ADR-019, S2.1), M4 (S1.2), M5 (S2.2).
Categories F, G, H: N/A — no code or test files in scope.

---

## VERDICT

**FAIL — batch blocked.** Eight HIGH findings are open. I applied both rules: a story passes only if it has no HIGH findings and every criterion scores 3 or above. The skill's score-based rule alone would have passed S2.1, so the HIGH rule is the binding one here.

**Progression:**
- **S1.1 and S2.3** may proceed to /test-plan. I recommend proceeding with these now.
- **S1.2 and S2.1** are blocked until their HIGH findings are resolved and the review is re-run.
- **S2.2** is blocked and needs a substantial rewrite of its ACs and NFRs.
- **Epic:** blocked by 1-H8 until the standby infrastructure gap is resolved.

I have not offered to walk through the findings interactively, since this run is non-interactive. The fix guidance above is intended to be actionable as written.

---

## PERSISTENCE (not written — please save)

**Per-story artefacts** → `artefacts/payment-platform-dr/review/[slug]-review-1.md`, one per story, using the findings above.

**`pipeline-state.json`** (per story, feature `payment-platform-dr`):

```json
{ "storySlug": "s1-1-qsa-engagement-cde-scope", "stage": "review", "reviewStatus": "passed", "highFindings": 0, "health": "green" }
{ "storySlug": "s1-2-db-replication-pipeline", "stage": "review", "reviewStatus": "has-findings", "highFindings": 2, "health": "red" }
{ "storySlug": "s2-1-replication-monitoring-alerting", "stage": "review", "reviewStatus": "has-findings", "highFindings": 1, "health": "red" }
{ "storySlug": "s2-2-automated-failover-activation", "stage": "review", "reviewStatus": "has-findings", "highFindings": 4, "health": "red" }
{ "storySlug": "s2-3-dr-runbook-drills", "stage": "review", "reviewStatus": "passed", "highFindings": 0, "health": "green" }
```

**Guardrails array:** not updated. The guardrails registry was not supplied.

**Timing records:** not written. Please append one `review` record per story via `appendTimingRecord`.

**Capture log (`workspace/capture-log.md`, source: agent-auto):**
- S2.2 shipped with non-Given/When/Then, unmeasurable ACs. Pattern worth checking in other stories.
- Constraint propagation table marked C2 and C3 as covered for S2.2 without matching ACs. The table should be verified against AC content, not assumed.
- Standby infrastructure provisioning was missing from the story set. Check epic-level coverage against discovery MVP items.