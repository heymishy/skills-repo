# Review Report: Payment Platform Disaster Recovery, Run 1

**Stories reviewed:** S1.1, S1.2, S2.1, S2.2, S2.3 (all 5, categories A–H)
**Previous review:** none (first run, no diff)
**Entry conditions:** Epic, benefit-metric and discovery content were supplied inline. Treated as present.

---

## FINDINGS

### HIGH (8): block progression to /test-plan

**1-H1: S1.2 is missing C2, and the constraint table is wrong**
- Story text: "Architecture Constraints: C1 … C3 …". There is no C2 and no QSA gate reference.
- S1.1 requires that "all subsequent stories that expand the CDE perimeter must include a C2 reference". Replicating to the standby brings it into the CDE, so the rule applies.
- The propagation table marks S1.2 as "C2 ✓". The story text does not support that tick.
- **Fix:** add a C2 and ADR-019 reference to S1.2, or record a QSA-confirmed justification that replication does not expand the CDE.

**1-H2: S1.2 has no AC for C3 under peak load**
- C3 requires RPO ≤ 1 hour "under all load conditions including peak transaction volume".
- AC1 is "at normal load". AC4 is a 24-hour window with no peak condition.
- The 10,000 TPS NFR is framed as "lag accumulation not exceeding 30 seconds per 60-minute window", which is not the RPO bound.
- **Fix:** add an AC: "Given peak load of 10,000 TPS is sustained for [N] minutes, when replication lag is measured, then lag ≤ 3600 s at all points (target ≤ 60 s p95)."

**1-H3: S2.1 connects a monitoring agent to the CDE without a QSA gate reference**
- Architecture Constraints: "No new CDE-scoped systems are introduced by this story."
- The agent reads the replication status endpoint on the standby database, which is CDE per the S1.1 scoping. S1.1's ADR-019 rule says any story that connects infrastructure to the CDE must reference the QSA gate.
- The claim of no CDE impact is unsupported.
- **Fix:** add the C2 / ADR-019 reference, or obtain and record QSA confirmation that a read-only monitoring connection is out of CDE scope.

**1-H4: S2.2 is missing C2, and no AC checks the QSA gate before activation**
- Architecture Constraints contain C3 and the script path only. There is no C2 reference.
- The complexity rationale itself says "CDE expansion at activation time", yet the propagation table marks S2.2 "C2 ✓".
- Discovery C2 requires QSA sign-off "prior to production failover activation". None of AC1–AC4 checks for the S1.1 acceptance letter.
- **Fix:** add a C2 / ADR-019 reference and an AC: "Given no QSA acceptance letter is recorded in the compliance artefact repository, when activation is invoked against production, then the script aborts with exit code 1 and logs a reason."

**1-H5: S2.2 measures RTO from the wrong start point**
- C3 and M1 define RTO as "from incident declaration to live transaction processing on standby".
- S2.2 states: "Script execution time is measured from invocation to live transaction confirmation."
- The time between declaration and invocation (triage, approval, prompt) is excluded. The story's NFR can pass while the discovery RTO is breached.
- **Fix:** measure from the incident declaration timestamp. Have the script record that timestamp as an input and log it.

**1-H6: S2.2 NFR weakens the hard RTO limit to p95**
- NFR: "within 4 hours at p95". C3 is "RTO ≤ 4 hours", with no percentile.
- At p95, 5% of activations may exceed the hard limit.
- **Fix:** change to "≤ 4 hours for every activation and drill". If p95 is intended, record that as a decision with an approver and rationale in /decisions.

**1-H7: S2.2 AC1 blocks failover above 300 s with no override**
- AC1 aborts activation when lag exceeds 300 s and "live transaction mode is not entered".
- C3 allows up to 3,600 s of data loss. A standby at 301–3,600 s lag is within the RPO but cannot be activated.
- Under incident conditions this can block failover and breach M1 (RTO).
- **Fix:** define an audited override for lag between 300 s and 3,600 s, with dual approval and its own AC. Alternatively, record in /decisions that 300 s is a hard stop, with approver and rationale.

**1-H8: Epic 1 has no story that provisions the standby (epic-level)**
- Discovery MVP item 1 is "Standby data centre with continuous database replication".
- No story builds the standby environment: hosts, database instance, VLAN 402 segment, or the C1 network isolation.
- S1.2 assumes all of these already exist.
- **Fix:** add a provisioning story to Epic 1 with ACs for C1 VLAN isolation, standby instance build, and TLS configuration. Or cite where that work is delivered.

### MEDIUM (5)

**1-M1: No story carries explicit traceability references (all stories)**
- None of the five stories references its parent epic, the discovery artefact (`artefacts/2026-03-10-payment-platform-dr/discovery.md`), or the benefit-metric artefact. Only the definition header does.
- **Fix:** add a Traceability line to each story.

**1-M2: S2.2 AC3 describes implementation, not behaviour**
- "set to `mode: active`", "set to `mode: passive`" and "written to `logs/dr-activation.jsonl`" are internal details.
- **Fix:** reword as observable outcomes, e.g. "the standby is the active processor, the primary accepts no live transactions, and an activation record with operator identity, timestamp and pre-activation lag is retained."

**1-M3: S2.2 idempotency NFR has no AC**
- "Re-invocation after a partial failure must resume from the last completed step" is untested.
- **Fix:** add an AC: "Given activation fails at step N, when re-invoked, then execution resumes at step N and completed steps are not repeated."

**1-M4: S2.2 and S2.3 name different runbook locations**
- S2.2: `docs/dr-activation-runbook.md`. S2.3: "published to the internal documentation platform".
- **Fix:** name one source of truth and reference it from both stories.

**1-M5: S2.3 first drill occurs after production activation**
- The NFR says the first drill must occur "within 30 days of production activation". RTO is therefore first measured in production.
- Drills that run the activation script also expand the CDE (C2), and S2.3 has no C2 reference.
- **Fix:** require at least one pre-production drill before C2 sign-off. State whether drills run in production and under what C2 coverage.

### LOW (5)

- **1-L1** S1.2 AC3 verifies "TLS-encrypted" but Architecture Constraints require TLS 1.3 or higher. Add a version check.
- **1-L2** S1.2 NFR (5 ms p99 latency) has no corresponding AC.
- **1-L3** S2.1 NFR (dashboard render ≤ 2 s) has no corresponding AC.
- **1-L4** S2.1 out-of-scope should state that the dashboard is internal, to distinguish it from the discovery out-of-scope item (customer-facing SLA dashboard).
- **1-L5** S1.1 cites ADR-019, but the ADR text was not supplied, so the ADR could not be verified.

### Category E, F, G, H

- **E (architecture compliance): partial.** `architecture-guardrails.md` was not supplied. E was evaluated only against the ADR-019 references the stories cite. Full guardrail evaluation needs that file.
- **F, G, H (fixture hygiene): N/A.** No code or test files are in scope.

---

## SCORE

### Per story

| Story | Traceability | Scope integrity | AC quality | Completeness | Verdict |
|---|---|---|---|---|---|
| S1.1 QSA engagement | 4 | 5 | 4 | 4 | PASS (1 MEDIUM) |
| S1.2 Replication pipeline | 2 | 5 | 2 | 4 | FAIL |
| S2.1 Monitoring | 4 | 2 | 4 | 4 | FAIL |
| S2.2 Failover activation | 2 | 2 | 2 | 3 | FAIL |
| S2.3 Runbook and drills | 4 | 5 | 4 | 3 | PASS (2 MEDIUM) |

Scoring basis:
- **S1.2:** traceability drops for the C2 gap and the false table entry (1-H1). AC quality drops for the untested C3 peak-load bound (1-H2).
- **S2.1:** scope integrity drops for the unsupported "no CDE impact" claim (1-H3).
- **S2.2:** traceability drops for the RTO start-point mismatch and the false C2 entry (1-H4, 1-H5). Scope drops for CDE expansion without a QSA gate (1-H4). AC quality drops for the p95 NFR, the 300 s block, and implementation-level ACs (1-H6, 1-H7, 1-M2). Completeness is 3 because of the untested idempotency NFR (1-M3).

### Feature / epic level

| Criterion | Score | Pass/Fail |
|---|---|---|
| Completeness (epic coverage) | 2 | FAIL (1-H8: discovery MVP item 1 has no delivery story) |

---

## VERDICT

**FAIL.** Eight HIGH findings block progression to /test-plan: seven at story level and one at epic level. The oldest open finding is **1-H1**.

Stories S1.1 and S2.3 pass on their own. Their MEDIUM findings should be acknowledged in /decisions if the feature proceeds. The epic cannot proceed until 1-H8 is resolved.

**Recommended next step:** resolve the eight HIGH findings in the definition, then re-run /review as Run 2 for a diff against this report.

---

## State update

**I could not write these files.** This session has no file-write tool, so nothing was saved to `artefacts/[feature]/review/`, `pipeline-state.json`, `workspace/state.json` or `workspace/capture-log.md`. The timing record was also not appended. The content below is what should be written.

**Review artefacts to write** (one per story, using `templates/review-report.md`):
- `artefacts/payment-platform-dr/review/s1-1-qsa-engagement-cde-scope-review-1.md`
- `artefacts/payment-platform-dr/review/s1-2-db-replication-pipeline-review-1.md`
- `artefacts/payment-platform-dr/review/s2-1-replication-monitoring-review-1.md`
- `artefacts/payment-platform-dr/review/s2-2-automated-failover-activation-review-1.md`
- `artefacts/payment-platform-dr/review/s2-3-dr-runbook-drills-review-1.md`

**`pipeline-state.json` story entries:**

| Story | `reviewStatus` | `highFindings` | `health` |
|---|---|---|---|
| S1.1 | passed | 0 | amber |
| S1.2 | has-findings | 2 | red |
| S2.1 | has-findings | 1 | red |
| S2.2 | has-findings | 4 | red |
| S2.3 | passed | 0 | amber |

Set `stage: "review"` and `updatedAt` to the current time for each story. The epic-level finding 1-H8 should be recorded at feature level.

**Guardrails array:** not updated. Category E was only partially evaluated, so no guardrail status can be set reliably.

**Capture log (source: agent-auto):**
> Pattern: the constraint-propagation table in the definition marked C2 as ✓ for S1.2 and S2.2 without that constraint appearing in the story text (1-H1, 1-H4). Recommend /definition verify each table tick against the story's Architecture Constraints field before review.