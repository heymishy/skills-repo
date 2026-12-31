# Story review: Payment Platform Disaster Recovery (Run 1, 2026-12-31)

Reviewing all 5 stories, categories A–H. I have no file access, so I treated this as a first run and the reports appear inline rather than saved.

**Basis and limits**
- Documents not included (epic, benefit-metric, story template, coverage matrix) are assumed to exist and to have passed.
- **Category E is partial.** I checked only ADR-019 and the constraints quoted in the stories, not the full guardrails file.
- **Categories F, G and H are N/A for all five stories.** No story names a touched file involving `journey.js`, `skills.js` or `journeys.js`. Each scores 5.

---

## S1.1: QSA engagement and CDE scope mapping

### Findings

| ID | Finding | Action |
|---|---|---|
| 1-M1 | AC3: "then a signed QSA acceptance letter is obtained". This assumes a favourable result. No AC covers refusal, conditional acceptance or new gaps at final assessment. | Add an AC stating that activation stays blocked and new items go into the register with owners and dates. |
| 1-L1 | "So that we have a clear… list of remediation items" names no metric. The benefit linkage does (M1, M2). | Tie the "So that" to permitting production DR capability for M1 and M2. |
| 1-L2 | "Scope stability: Stable", although "remediation scope unknown until assessment is complete". | Mark it Unstable, or record why it is Stable. |
| 1-L3 | AC1's 15-business-day turnaround depends on the QSA's performance, which the team does not control. | Confirm it in the QSA engagement terms and add an escalation path if it is missed. |

### Score

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 4 | PASS | Metric linkage is in the benefit field, not the "So that" |
| Scope integrity | 5 | PASS | Bounded to the DR change boundary |
| AC quality | 3 | PASS | No unfavourable path |
| Completeness | 4 | PASS | All fields populated |

### Verdict: PASS (0 HIGH, 1 MEDIUM, 3 LOW)

---

## S1.2: Primary-to-standby database replication pipeline

### Findings

| ID | Finding | Action |
|---|---|---|
| 1-M1 | AC3 says "TLS-encrypted", but the constraint requires "TLS 1.3 or higher". A TLS 1.2 link would pass. | State TLS 1.3 or higher in AC3. |
| 1-M2 | AC3 captures "at the VLAN boundary". This does not prove that "Application traffic VLANs… have no replication traffic". | Add a negative check: captures on application VLANs show no replication traffic. |
| 1-M3 | The 10,000 TPS NFR has no AC. AC1 covers only "normal load", and AC4 names no load level, yet C3 applies at peak. | Add a peak-load AC with duration and lag limit. |
| 1-M4 | AC4: "within 60 minutes of primary data age at all measurement points". The wording is unclear, and there is no sampling interval or environment. | Rewrite as "lag ≤ 3,600 s at every sample, taken every [n] seconds, in [environment]". |
| 1-M5 | ADR-019 applies (the standby joins the CDE) but is not cited. | Cite ADR-019 in Architecture Constraints. |
| 1-M6 | The QSA gate is tied to "before production activation", but replicating production data may bring the standby into the CDE as soon as replication starts. | Ask the QSA whether production data may replicate before sign-off. Until then, state which data this story uses. |
| 1-L1 | AC2's alerting and dashboard behaviour overlaps S2.1. | Give one story ownership and record the dependency. |

### Score

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 4 | PASS | RPO linkage is explicit; artefact references are only inherited |
| Scope integrity | 4 | PASS | Minor overlap with S2.1 |
| AC quality | 3 | PASS | Gaps in TLS version, isolation and peak load |
| Completeness | 5 | PASS | All fields populated |

### Verdict: PASS (0 HIGH, 6 MEDIUM, 1 LOW)

---

## S2.1: Replication health monitoring and alerting

### Findings

| ID | Finding | Action |
|---|---|---|
| 1-M1 | "No new CDE-scoped systems are introduced." The monitoring system connects to the standby database, so it may well be in PCI DSS scope. ADR-019 requires a QSA gate reference for infrastructure connected to the CDE, and the story has none. | Cite ADR-019 and C2, add the monitoring path to S1.1's assessment, and correct the constraint matrix. |
| 1-M2 | AC3 shows "green/amber/red" and "RPO compliance status" without defining thresholds. | Define each state and the compliance rule. |
| 1-L1 | AC4 refers to P2 alerts, which only S1.2 AC2 defines. | Record the dependency or move the P2 rule here. |
| 1-L2 | AC1 alerts at 60 s with no sustain period. S1.2 allows 5% of replication to exceed 60 s (p95), so alerts may be noisy. | Add a sustain duration. |
| 1-L3 | The read-only access constraint has no AC. | Add an AC showing that write and admin operations are refused. |

### Score

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 4 | PASS | RPO linkage is explicit; artefact references are only inherited |
| Scope integrity | 4 | PASS | Minor overlap with S1.2 |
| AC quality | 3 | PASS | Status thresholds undefined |
| Completeness | 5 | PASS | All fields populated |

### Verdict: PASS (0 HIGH, 2 MEDIUM, 3 LOW)

---

## S2.2: Automated failover activation

### Findings

| ID | Finding | Action |
|---|---|---|
| 1-H1 | AC1: "The failover should complete quickly." Not Given/When/Then, uses "should", has no threshold and cannot be tested. | Replace with a timed promotion AC (draft A). |
| 1-H2 | AC2: "The system should handle load gracefully during failover." No load level, observable outcome or pass condition. | Define the load and the expected transaction behaviour (draft B). |
| 1-H3 | AC3: "Monitoring alerts should fire promptly when failover is activated." Not Given/When/Then, "promptly" is undefined, and it tests monitoring rather than the script. | Move to S2.1, or restate with an alert, channel and time limit. |
| 1-H4 | No AC enforces "The QSA acceptance letter… must be present before the activation script can proceed". The script could be built and pass its ACs while ignoring C2. | Add a blocking-gate AC (draft C). |
| 1-M1 | NFR: "Must comply with RTO requirements." States no value or measurement point. | State the script's time budget within the 4-hour RTO, measured from incident declaration, and the RPO check. |
| 1-M2 | ADR-019 is not cited. | Cite it. |
| 1-M3 | No AC covers partial failure, re-running, or preventing the primary and standby both accepting writes. | Add drafts D and E. |
| 1-L1 | "Failback… separate story". No such story is in this definition. | Create it or record the deferral in /decisions. |

**Draft replacement ACs** (bracketed values need your decision):
- **A:** Given an incident is declared and the QSA letter is recorded, when the operator runs the activation script, then the standby accepts live transactions within [n] minutes and the script logs each step's duration.
- **B:** Given the standby has been promoted, when traffic arrives at [peak TPS], then it processes transactions at [success rate and latency limit].
- **C:** Given no QSA acceptance letter is recorded, when the script is run for live mode, then it stops before promotion, returns a non-zero exit code and reports the missing letter.
- **D:** Given a promotion step fails, when the script stops, then it reports the failed step and can be re-run without corrupting data.
- **E:** Given the primary is still reachable, when promotion starts, then the script confirms the primary cannot accept writes before the standby does.

### Score

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 4 | PASS | RTO linkage is explicit; artefact references are only inherited |
| Scope integrity | 3 | PASS | AC3 strays into S2.1's monitoring scope |
| AC quality | **1** | **FAIL** | None of the three ACs is testable (lines quoted in 1-H1 to 1-H3); the C2 gate is missing (1-H4) |
| Completeness | 3 | PASS | Fields present, but the NFR has no substance |

### Verdict: FAIL. The ACs do not define what the failover script must do, so S2.2 cannot go to /test-plan.

---

## S2.3: DR runbook and team drills

### Findings

| ID | Finding | Action |
|---|---|---|
| 1-M1 | No AC covers the quarterly schedule or the first drill. Both appear only as NFRs, although quarterly drills are discovery MVP item 4. | Add an AC for each. |
| 1-M2 | "Runbook must reference the activation script" has no AC, and no AC sets minimum runbook content. | Require the script as primary path, plus incident declaration, the QSA check and manual fallback. |
| 1-M3 | AC2 and AC3 measure RTO only. C3 also sets RPO, and the matrix ticks C3 for this story. | Record achieved RPO in drill reports and raise actions for misses. |
| 1-M4 | "First DR drill must occur within 30 days of production activation". RTO could go unproven until after go-live. | Add a rehearsal in a non-production environment before activation. |
| 1-M5 | Quarterly drills have no defined way back to the primary, since failback automation is deferred and no story for it exists. | Add a manual failback procedure to the runbook, or state that drills never move production traffic. |
| 1-L1 | AC1: "then both reviewers sign off" assumes approval. | Add what happens when a reviewer rejects it. |

### Score

| Criterion | Score | Result | Justification |
|---|---|---|---|
| Traceability | 4 | PASS | M1 is in the benefit field; artefact references are only inherited |
| Scope integrity | 4 | PASS | Matches MVP item 4 |
| AC quality | 3 | PASS | Key obligations have no AC |
| Completeness | 4 | PASS | All fields populated |

### Verdict: PASS (0 HIGH, 5 MEDIUM, 1 LOW)

---

## Feature-level issues (need a human decision)

1. **The standby may be unable to process transactions.** M1 requires live processing on standby, but no story provisions or deploys the application tier or redirects traffic. S1.2 is "database layer only". Discovery MVP item 1 includes a standby data centre. Add a story, or record where this work is being done. This is the most serious gap after S2.2.
2. **"All constraints propagated to all triggering stories" is not accurate.** S2.1 marks C2 as N/A (see its 1-M1), and S2.3 covers only the RTO half of C3.
3. **Artefact links are implicit (LOW).** Stories rely on their epic heading and the document header. Add explicit epic, discovery and benefit-metric references to each story file.

---

## Review FAILED ❌ (Run 1)

| Story | Verdict | HIGH | MEDIUM | LOW |
|---|---|---|---|---|
| S1.1 | PASS | 0 | 1 | 3 |
| S1.2 | PASS | 0 | 6 | 1 |
| S2.1 | PASS | 0 | 2 | 3 |
| S2.2 | **FAIL** | **4** | 3 | 1 |
| S2.3 | PASS | 0 | 5 | 1 |

**Next step:** fix S2.2's four HIGH findings (oldest: 1-H1) and re-run /review. S1.1, S1.2 and S2.1 can go to /test-plan once their MEDIUM findings are acknowledged in /decisions. I recommend holding S2.3 until S2.2 is fixed, because its runbook depends on that script.

## Pipeline state: NOT updated

I could not write the review files, `pipeline-state.json`, `workspace/state.json`, timing records or the capture log. Apply these values manually, with `stage: "review"` and `updatedAt` set when written:

| Story | reviewStatus | highFindings | health |
|---|---|---|---|
| S1.1 | passed | 0 | amber |
| S1.2 | passed | 0 | amber |
| S2.1 | passed | 0 | amber |
| S2.2 | has-findings | 4 | red |
| S2.3 | passed | 0 | amber |

- **Guardrail:** set ADR-019 to `not-met` (evidence: S1.2 1-M5, S2.1 1-M1, S2.2 1-M2; assessed by /review).
- **Capture log (agent-auto):**
  - Constraints listed in Architecture Constraints are not always turned into ACs (S2.2 C2 gate, S1.2 peak load, S2.3 runbook).
  - ADR-019 is applied inconsistently.
  - No story covers the standby application tier.