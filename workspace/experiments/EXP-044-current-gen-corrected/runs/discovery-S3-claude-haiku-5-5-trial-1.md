# Discovery Artefact: Inbound Real-Time Payments (RTP) Receiving

**Feature slug:** `2026-12-31-rtp-inbound-receiving`
**Status:** Draft, pending approval
**Mode:** Single-turn non-interactive run (`eval_mode.single_turn`). Clarifying questions are recorded in this artefact rather than asked interactively. Recommended options were selected and are labelled as such.

---

## ⚠️ Critical flags (read before approving)

**1. The go-live deadline has passed.** The scheme participation agreement requires live operation by **2026-09-01**. Today is **2026-12-31**, which is 121 days later. Either the date in the brief is wrong, or the enterprise is already in breach. If the $50,000/day penalty applies from 2026-09-01 without waiver, cumulative exposure is about **$6.05M** (121 × $50,000), plus suspension risk. This needs to be confirmed with the scheme agreement and legal before any other scope work proceeds. The rest of this artefact assumes the requirement is still live and the date needs re-baselining.

**2. The latency budget does not close under serial processing.** The acknowledgement window is 10 seconds from receipt. Fraud screening adds 2–4 seconds, and AML at P99 takes 8 seconds for payments above $1,000. Run serially, these alone total 10–12 seconds, which exceeds the window before parsing, account credit, or acknowledgement generation. The design must change or the scheme rules must allow a different ordering. See Assumptions A3 and A4.

---

## Attribution

**Contributors:**
- Not provided in this run. **Action required:** populate names and roles.

**Reviewers:**
- Pending

**Approved By:**
- Pending. **Action required:** a named approver is required. A non-engineering approver is expected for M3 measurement.

---

## 1. Problem statement

The enterprise must become a Payments NZ RTP scheme member. Current domestic rails use batch processing with same-day settlement. The scheme requires the enterprise to receive and send payments within 60 seconds, 24/7/365, with immediate fund availability. It also requires a scheme acknowledgement within 10 seconds of receipt.

Today the enterprise cannot receive a payment that is available to the customer within 60 seconds, and cannot acknowledge an inbound message within the scheme window. The core banking system is batch-based and cannot credit accounts in real time.

Unresolved, the enterprise is not scheme-compliant, faces financial penalties, and risks suspension from the scheme.

**Scope of this discovery:** the receiving side only (inbound RTP payments to customer accounts). Outbound sending is deferred.

---

## 2. Who it affects

**P1: Retail and business account holder (payee).** Expects funds to appear immediately after a counterparty pays them via RTP. Cost if unresolved: payments are delayed or rejected, and the customer experiences the bank as non-compliant with the new scheme.

**P2: Payments operations team.** Monitors inbound RTP flow, handles exceptions, and runs end-of-day reconciliation between the real-time layer and the batch core. Cost if unresolved: manual reconciliation effort and unexplained variances.

**P3: Fraud and AML analysts.** Review screening alerts on inbound payments. Cost if unresolved: alert backlogs, or screening that is bypassed under time pressure, which is a compliance failure.

**P4: Scheme compliance and Payments NZ liaison.** Owns the scheme agreement and attests to readiness. Cost if unresolved: penalties, suspension, and reputational damage.

---

## 3. Why now

The scheme go-live date is fixed by the participation agreement. The brief's date (2026-09-01) has passed, so the trigger is now an overdue compliance obligation rather than a forward-looking one. **[ASSUMPTION] The go-live date has been extended or waived and the brief is out of date. Confirm this before proceeding.** — unconfirmed, requires /clarify before scope is locked.

---

## 4. MVP scope

The smallest bounded subset that makes the enterprise able to receive RTP payments compliantly:

1. Connect to Payments NZ central infrastructure for inbound messages.
2. Parse inbound ISO 20022 messages and validate them against the scheme specification.
3. Run fraud screening on every inbound payment.
4. Run AML screening on inbound payments above $1,000.
5. Credit the customer account through a thin real-time processing layer, making funds immediately available.
6. Send the scheme acknowledgement within the 10-second window.
7. Reconcile real-time credits against the batch core at end of day, with variances reported to P2.

**Explicit deferrals within MVP:** automated exception resolution (manual handling is acceptable for MVP), real-time reporting dashboards (batch reporting is acceptable), and fraud model re-training.

---

## 5. Out of scope

- **Outbound RTP sending.** A separate initiative, to follow once inbound is live. Reason: the brief scopes this to receiving first.
- **Replacing the core banking system.** Reason: the thin real-time layer plus end-of-day reconciliation is the agreed approach. Core replacement is a separate, much larger decision.
- **Redesigning the fraud or AML systems.** Reason: the brief uses the existing systems. Latency and capacity problems are handled through architecture, not replacement, in this discovery.
- **Changes to existing batch payment rails.** Reason: they continue to operate unchanged.
- **Customer-facing notification design beyond scheme requirements.** Reason: a separate UX initiative.

---

## 6. Success indicators

| Indicator | Baseline | Target | Measured via |
|---|---|---|---|
| Inbound acknowledgement within 10 s | Not live (0% compliant) | 100% of acknowledgements within window. Proposed P99 ≤ 8 s to retain 2 s headroom | Processing latency logs from message receipt to ack send |
| End-to-end availability of funds within 60 s | Not live | 100% of credited payments available within 60 s | Timestamp comparison: scheme receipt to account credit |
| Fraud and AML screening coverage | Not live | 100% of inbound payments screened. AML on 100% of payments above $1,000 | Screening audit log reconciled to inbound message count |
| Unexplained reconciliation variance at end of day | [UNKNOWN BASELINE] (no real-time layer exists) | Zero unexplained variance | End-of-day reconciliation report |
| Scheme go-live compliance | Not live. Deadline 2026-09-01 has passed | Live, with written scheme acceptance | Scheme acceptance record |

**Load validation:** AML must be load-tested at 40,000 transactions per hour peak (about 11 per second) before go-live. Target: P99 under peak load within the agreed budget. Baseline: not tested.

---

## 7. Constraints

**Confirmed (from the brief):**
- Scheme requires 10 s acknowledgement from receipt and 60 s end-to-end availability.
- Operation 24/7/365 with immediate fund availability.
- ISO 20022 message format.
- Fraud screening is mandatory on all inbound payments.
- AML screening is mandatory on inbound payments above $1,000.
- Fraud system is batch-only and has no real-time API.
- AML system has a real-time API with P99 latency of 8 s under load, not yet load-tested at RTP volumes.
- Core banking is batch-based.
- Go-live date 2026-09-01. Penalty of $50,000/day and suspension risk.

**Assumed (unconfirmed):**
- [ASSUMPTION] The fraud system cannot be made real-time within the go-live timeframe. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Scheme rules do not permit acknowledging before fraud or AML screening is complete. Unconfirmed, requires /clarify before scope is locked. This determines the architecture options in Assumption A3.
- [ASSUMPTION] Scheme rules permit provisional credit with screening completed afterwards, with a defined reversal process. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The applicable regulatory obligations include the AML/CFT Act 2009 (NZ) for screening, and the Privacy Act 2020 (NZ) for personal data in messages. Unconfirmed, requires /clarify before scope is locked. These are likely but not stated in the brief.

---

## 8. Assumptions and risks

- **A1 — Go-live date status.** [ASSUMPTION] The 2026-09-01 deadline has been extended or waived. Unconfirmed, requires /clarify before scope is locked. **Highest priority.** If not resolved, every other decision is secondary to penalty exposure.
- **A2 — Message type.** [ASSUMPTION] The inbound message type is the ISO 20022 credit transfer message specified by the scheme. Unconfirmed, requires /clarify before scope is locked. Confirm the exact message type against the Payments NZ specification.
- **A3 — Screening order and ack timing.** [ASSUMPTION] Fraud and AML can be run in parallel, or screening can follow acknowledgement under the scheme rules. Unconfirmed, requires /clarify before scope is locked. This is the main architecture decision.
- **A4 — Latency budget.** [ASSUMPTION] The 10 s window can absorb fraud (2–4 s) plus AML (8 s P99) if run in parallel, leaving about 2 s for parsing, credit, and acknowledgement. Unconfirmed, requires /clarify before scope is locked. Serial processing does not fit.
- **A5 — AML capacity.** [ASSUMPTION] The AML system can sustain about 11 transactions per second at peak with P99 ≤ 8 s. Unconfirmed, requires /clarify before scope is locked. Not load-tested.
- **A6 — Fraud batch dependency.** [ASSUMPTION] A real-time fraud check can be provided by a lightweight rules or scoring layer without a full batch-system change. Unconfirmed, requires /clarify before scope is locked. The brief says the fraud system has no real-time API, so this may need a new component.
- **A7 — Reconciliation.** [ASSUMPTION] End-of-day reconciliation between the real-time layer and the batch core can be automated. Unconfirmed, requires /clarify before scope is locked.

**Key risks:**
- Penalty and suspension exposure if the date is still binding (see A1).
- Latency failure on AML P99 under load, causing acknowledgement timeouts (see A3–A5).
- Fraud screening being bypassed or delayed under time pressure, a compliance breach.
- Reconciliation variances building up unnoticed between batch windows.

---

## 9. Architecture and technical context (for downstream skills)

- Real-time credit layer sits beside the batch core. End-of-day reconciliation reconciles it back.
- Fraud and AML screening are integration points. The AML real-time API is usable but load-constrained. The fraud system needs a real-time adapter or replacement (A6).
- No EA registry blast-radius data was supplied for this run. Run blast-radius analysis for the core banking system, fraud system, and AML system before scope lock.

---

## Recommended options taken in this run

- **Screening order:** Recommended to run fraud and AML in parallel and design for a 10 s budget. Serial processing is rejected. Pending scheme confirmation (A3).
- **Date:** Recommended to treat the deadline as binding until written confirmation says otherwise (A1).
- **Approval:** Not approved. No named approver was available, so the status remains Draft.
- **Estimate (E1):** Skipped. `"e1": null`.

---

## /clarify recommendation

This discovery contains **7 unconfirmed assumptions** that affect scope, architecture, and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The 2026-09-01 deadline has been extended or waived. (A1, highest priority)
- [ASSUMPTION] The inbound message type is the scheme ISO 20022 credit transfer message. (A2)
- [ASSUMPTION] Scheme rules do not permit acknowledging before fraud or AML screening completes. (A3)
- [ASSUMPTION] Scheme rules permit provisional credit with post-ack screening and a reversal process. (A3)
- [ASSUMPTION] The 10 s window can absorb parallel fraud and AML screening. (A4)
- [ASSUMPTION] AML sustains about 11 TPS at peak with P99 ≤ 8 s. (A5)
- [ASSUMPTION] A real-time fraud layer can be built without a full batch-system change. (A6)

Running `/benefit-metric` with these unresolved produces metrics that will need revision.

---

## Pipeline state update (not written in this run)

This run has no file-write tools, so the following writes are **pending** and must be applied by an operator or a follow-up run:

- `.github/pipeline-state.json`: add feature `2026-12-31-rtp-inbound-receiving` with `stage: "discovery"`, `health: "red"` (deadline breach), `updatedAt: 2026-12-31`.
- Compliance bridge: `regulated` and `complianceFrameworks` taken from `.github/context.yml`, which was not supplied in this run.
- `workspace/incidents.json`: register the Out of Scope items as deferred-item records via `scripts/register-deferral.js`.
- Timing record: append to `.github/pipeline-timings.jsonl` via `appendTimingRecord`.
- Artefact path: `artefacts/2026-12-31-rtp-inbound-receiving/discovery.md`. This output is eval-mode, so it must not be committed to a production path.

**eval-run-result.json** (to be written to `workspace/eval-run-result.json`):
```json
{
  "skill": "discovery",
  "caseId": null,
  "model": "claude-haiku-5-5",
  "completedAt": "2026-12-31T00:00:00Z",
  "artefactPath": null,
  "dimensionsScored": null,
  "verdict": null
}
```

<!-- eval-mode: true -->