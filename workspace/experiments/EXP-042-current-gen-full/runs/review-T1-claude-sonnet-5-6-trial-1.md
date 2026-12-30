# Review: Payment Platform Disaster Recovery, Run 1 (2026-12-31)

**Scope:** all 5 stories (S1.1, S1.2, S2.1, S2.2, S2.3), categories A–H. I assumed there are no previous reviews, so there is no diff. **Result: S2.2 fails with 3 HIGH findings. The other four pass with findings.**

**Limits on this review**
- **Category E is partial.** The contents of `architecture-guardrails.md` weren't provided, so I checked only ADR-019 and the constraints quoted in the definition.
- **Categories F, G and H are N/A for every story (score 5).** No story names a file touching `journey.js`, `skills.js` or `journeys.js`.
- **Nothing has been saved.** I can't write files or run scripts here. Each story section below is ready to save to `artefacts/2026-03-10-payment-platform-dr/review/`.

---

## S2.2: Automated failover activation (`s2.2-review-1.md`)

### Findings

**HIGH**

- **1-H1: No AC is in Given/When/Then form or testable.**
  - AC1: "The failover should complete quickly."
  - AC2: "The system should handle load gracefully during failover."
  - AC3: "Monitoring alerts should fire promptly when failover is activated."
  - All three use "should", and "quickly", "gracefully" and "promptly" have no thresholds.
  - *Action:* rewrite all three (suggested text below).
- **1-H2: No AC verifies RTO ≤ 4 hours (C3, M1).** This is the primary delivery story for M1, yet it could be accepted without ever being timed.
  - *Action:* add an AC timed from incident declaration to live transaction processing on standby.
- **1-H3: No AC tests the QSA gate (C2).** The constraint says the letter "must be present before the activation script can proceed to live transaction mode", but no AC checks this. The script could ship able to activate an unassessed CDE in production. I rate this HIGH on judgement, as it goes beyond the rubric's listed examples.
  - *Action:* add a negative-path AC showing that activation is blocked without the letter.

**MEDIUM**

- **1-M9:** The NFR "Must comply with RTO requirements" has no number or measure. *Action:* state the script's time budget within the 4 hours.
- **1-M10:** Nothing prevents both sites processing at once (split-brain), or checks replication lag before promotion. *Action:* add ACs for isolating the primary and for what happens when lag exceeds the RPO.
- **1-M11:** The story promotes only the database. M1 requires the standby to process live transactions, and no story covers the standby application tier, queues or traffic cutover. S1.2 explicitly excludes application-layer and queue replication. *Action:* add stories for these, or record where they are already provided.
- **1-M12:** ADR-019 is not referenced in Architecture Constraints, although C2 is. *Action:* cite it.

**LOW**

- **1-L7:** Failback is deferred to a "separate story" that isn't in this definition. *Action:* create it or record the deferral in `/decisions`.
- **1-L8:** The story has no links of its own to the discovery or benefit-metric artefacts. *Action:* add them.

**Suggested replacement ACs**
- **Timing:** Given an incident has been declared, when the on-call engineer runs the activation procedure, then the standby is processing live transactions within 4 hours of the declaration.
- **QSA gate:** Given no QSA acceptance letter is recorded, when the script is run in production, then it stops before live transaction mode and logs the reason.
- **Load:** Given replayed traffic at 10,000 TPS in a test environment, when failover completes, then the standby sustains that rate within an agreed error rate and latency (*values to be decided*).
- **Alerting:** Given activation has started, when the script begins promotion, then a named alert reaches the on-call engineer within 30 seconds.
- **Data loss and isolation:** Given lag exceeds 60 minutes or the primary is not confirmed isolated, when the script reaches promotion, then it halts and requires a recorded operator decision.

### Score

| Criterion | Score | Justification |
|---|---|---|
| Traceability | 4 | M1 linkage is clear; artefact links are inherited only. |
| Scope integrity | 4 | No out-of-scope work; the failback story is missing. |
| AC quality | **1** | All three ACs fail format and testability (lines quoted in 1-H1). |
| Completeness | 3 | All fields are filled, but the NFR is empty of substance. |

### Verdict: **FAIL**
The story cannot show that failover meets the RTO or respects the QSA gate.

---

## S1.1: QSA engagement and CDE scope mapping (`s1.1-review-1.md`)

### Findings
- **1-M1 (MEDIUM):** "So that we have a clear, auditor-confirmed list of remediation items" names a deliverable, not a metric. *Action:* tie it to being able to activate DR in production for M1 and M2.
- **1-M2 (MEDIUM):** AC1's "the QSA provides a written scope determination within 15 business days" tests a third party's turnaround. *Action:* make it a contractual term, with an AC for what the team does and an escalation path if the date slips.
- **1-L1 (LOW):** "Scope stability: Stable" conflicts with "remediation scope unknown until assessment is complete". *Action:* mark it Unstable.
- **1-L2 (LOW):** No story-level discovery or benefit-metric links. *Action:* add them.

### Score
Traceability 4 (metric is in the linkage field, not the "So that") · Scope 5 (exclusion named) · AC quality 4 (third-party dependency in AC1) · Completeness 5 (all fields filled)

### Verdict: **PASS**
There are no HIGH findings.

---

## S1.2: Replication pipeline (`s1.2-review-1.md`)

### Findings
- **1-M3 (MEDIUM):** AC3 does not fully verify its constraints. A capture "at the VLAN boundary" cannot show that application VLANs carry no replication traffic, and "TLS-encrypted" drops the TLS 1.3 minimum. *Action:* also capture on the application VLANs and assert TLS 1.3 or higher.
- **1-M4 (MEDIUM):** C3 requires RPO under peak load, but AC1 covers "normal load" and AC4 sets no load. The 10,000 TPS figure appears only in the NFRs. *Action:* add a peak-load AC.
- **1-M5 (MEDIUM):** AC2's alert and "replication dashboard" overlap S2.1, which has a different alert threshold (60s against 300s). *Action:* give alerting and the dashboard one owning story, with one threshold table.
- **1-M6 (MEDIUM):** The QSA gate is referenced, but ADR-019 isn't. *Action:* cite it.
- **1-L3 (LOW):** "Normal load" is undefined. *Action:* give a TPS figure.
- **1-L4 (LOW):** No story-level discovery or benefit-metric links. *Action:* add them.

### Score
Traceability 4 (M2 linkage is clear) · Scope 5 (database layer only) · AC quality 3 (gaps in 1-M3 and 1-M4) · Completeness 5 (all fields filled)

### Verdict: **PASS**
There are no HIGH findings, but fix 1-M3 and 1-M4 before writing tests.

---

## S2.1: Monitoring and alerting (`s2.1-review-1.md`)

### Findings
- **1-M7 (MEDIUM):** "No new CDE-scoped systems are introduced" is unsupported. A monitoring agent connected to a CDE database is likely in PCI DSS scope, even with read-only access, and ADR-019 is not referenced. *Action:* include the agent in the S1.1 QSA submission and cite the ADR.
- **1-M8 (MEDIUM):** AC3's "green/amber/red" health status has no thresholds. *Action:* define each state.
- **1-L5 (LOW):** AC4 refers to P2 alerts, which only S1.2 defines. *Action:* resolve with 1-M5.
- **1-L6 (LOW):** No story-level discovery or benefit-metric links. *Action:* add them.

### Score
Traceability 4 (M2 linkage is clear) · Scope 5 (remediation excluded) · AC quality 4 (undefined states) · Completeness 5 (all fields filled)

### Verdict: **PASS**
There are no HIGH findings.

---

## S2.3: Runbook and drills (`s2.3-review-1.md`)

### Findings
- **1-M13 (MEDIUM):** No AC covers the quarterly schedule, which is MVP item 4. It appears only in the NFRs. *Action:* add an AC for the schedule and its cadence.
- **1-M14 (MEDIUM):** The drill report measures RTO but not data loss, and Architecture Constraints omits C3 although the summary table ticks it. *Action:* record achieved RPO in AC2, extend AC3 to RPO misses and cite C3.
- **1-M15 (MEDIUM):** AC1's "accuracy and completeness" has no criteria. *Action:* require the incident declaration step, QSA gate check and abort path, and have the reviewers walk through the runbook.
- **1-M16 (MEDIUM):** "So that on-call engineers can execute failover reliably" names no metric. *Action:* reference the RTO target (M1).
- **1-L9 (LOW):** No story-level discovery or benefit-metric links. *Action:* add them.

### Score
Traceability 3 (weak "So that") · Scope 5 (wider continuity exercises excluded) · AC quality 3 (gaps in 1-M13 to 1-M15) · Completeness 4 (C3 omitted from constraints)

### Verdict: **PASS**
There are no HIGH findings.

---

## Across stories
- The summary's "All constraints propagated" overstates coverage. See 1-H2, 1-H3 and 1-M14.
- The first drill is due *after* production activation, so M1 could go live unproven. I recommend a full rehearsal in a non-production environment beforehand.

## Summary

| Story | Verdict | HIGH | MEDIUM | LOW | `reviewStatus` | `health` |
|---|---|---|---|---|---|---|
| S1.1 | PASS | 0 | 2 | 2 | passed | amber |
| S1.2 | PASS | 0 | 4 | 2 | passed | amber |
| S2.1 | PASS | 0 | 2 | 2 | passed | amber |
| S2.2 | **FAIL** | 3 | 4 | 2 | has-findings | red |
| S2.3 | PASS | 0 | 4 | 1 | passed | amber |

**Review FAILED ❌ for the batch:** resolve 1-H1 to 1-H3 before S2.2 goes to `/test-plan`. The oldest open finding is 1-H1. The other four stories can proceed once their MEDIUM findings are acknowledged in `/decisions`.

**Still to do (pipeline state was not updated):**
- Save the five reports.
- In `.github/pipeline-state.json` and `workspace/state.json`, set each story's `stage: "review"`, `updatedAt`, `highFindings`, and the `reviewStatus` and `health` values above.
- Add to `workspace/capture-log.md` (source: agent-auto): "Constraints ticked in the propagation table were not testable in ACs (C2 and C3 in S2.2)."
- Update the `guardrails[]` array once the guardrails registry is available.
- No timing records were written to `pipeline-timings.jsonl`.