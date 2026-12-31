# Non-interactive run: decisions taken

- **Clarification gate:** Not triggered. The input names a specific problem, a baseline (18+ hours), named personas, a system type, and a regulated context. I proceeded to the artefact.
- **Recommended option taken at the approval gate:** Option 1, run /clarify before approval. The artefact is therefore Draft, not Approved.
- **Not done:** I have no file-write tools, so the artefact is inline below. Intended path: `artefacts/2026-12-31-aml-threshold-alerting/discovery.md`.
- **Attribution:** Contributor names were not provided and cannot be requested in this run. Left as Pending.
- **Estimate prompt (E1):** Skipped. `estimate.e1` should be recorded as `null`.
- **Pipeline state and deferred-item registration:** Not executed (no tool access). Both must be run in the project repository before closing.

---

# Discovery: AML Transaction Threshold Alerting

**Feature slug:** `2026-12-31-aml-threshold-alerting`
**Status:** Draft (not approved)
**Date:** 2026-12-31

## Problem statement

Transactions in cash equivalents above £10,000 are flagged by the existing system, but nobody is alerted when this happens. Compliance officers review a report manually each morning. Two near-miss breaches in the last 90 days went undetected for 18+ hours. Detection depends on a daily batch process, so breaches can sit unreviewed for most of a working day or longer.

The problem is detection latency, not detection capability. The flagging logic already exists.

## Why now

- An FCA review is scheduled for Q4.
- The firm needs demonstrable near-real-time monitoring before that review.
- **Timing risk:** Today is 31 December 2026, so Q4 2026 ends today. Either the review is in Q4 2027, or it is imminent and the MVP timeline is far tighter than assumed. This must be confirmed (see Assumptions).

## Personas

| Persona | Role in this problem | When they encounter it | Cost of the gap |
|---|---|---|---|
| **Compliance officer** | Primary user. Reviews alerts and clears or escalates. | Each morning, via a manual report, after breaches have already occurred. | Breaches sit unreviewed for 18+ hours. Manual review is slow and easy to miss. |
| **MLRO** (Money Laundering Reporting Officer) | Receives escalations and decides on SAR (Suspicious Activity Report) filing. | Only after a compliance officer escalates. | Late escalation delays SAR decisions and weakens the firm's regulatory position. |
| **Risk team** | Consumer of exposure information. The MVP does not directly serve them. | Exposure exists while breaches are undetected. | Unquantified exposure during the detection gap. |

## MVP scope

1. **Real-time alert generation:** When a cash-equivalent transaction above £10,000 is recorded, generate an alert within the MVP's latency target.
2. **Delivery:** Post the alert to an internal Slack channel and send it by email to the compliance queue.
3. **Review action:** The compliance officer records one of two outcomes, cleared or escalated. Escalated alerts route to the MLRO.
4. **Audit trail:** Log each alert's timestamps (transaction, alert generated, alert delivered, decision) and the decision rationale. This supports FCA evidence requests.
5. **Control retained:** The existing morning batch report continues to run as a reconciliation control during the MVP.

**Deferred within the MVP boundary:**
- Alert prioritisation or scoring. All breaches alert at the same priority.
- Dashboards or trend reporting.

## Out of scope

1. **Automated SAR filing.** The MLRO retains this decision, so automation would remove a human control the regulator expects to see.
2. **Aggregation and structuring detection.** Linked or split transactions designed to stay below £10,000 are not covered. Detecting them needs a separate rule set and is a candidate for a follow-on discovery.
3. **Customer-facing transaction blocking or holds.** This is a detection and alerting feature, not a payments control change.
4. **Replacing the batch report.** It remains the reconciliation control during the MVP.
5. **Non-cash channels and sanctions screening.** These are separate monitoring obligations.

## Assumptions and risks

- [ASSUMPTION] The £10,000 threshold is an internal monitoring threshold set by the firm, not a fixed regulatory trigger, and it is the correct alerting threshold — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Cash-equivalent transaction events are available as a near-real-time feed from source systems, not only as end-of-day extracts — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Slack and email are approved channels for AML-related alert content under the firm's data-handling and tipping-off controls (POCA 2002 s.333A) — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The FCA review date is in Q4 2026 or Q4 2027, and the timeline is confirmed — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A 15-minute detection target is sufficient to meet the FCA's expectation of near-real-time detection. The regulator's expectation has not been quoted from a source — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Single-transaction threshold detection is acceptable for MVP, with aggregation handled by a separate capability — unconfirmed, requires /clarify before scope is locked.

**Risks:**
- **Alert fatigue:** Gross-amount thresholds may generate many false positives, and officers may start clearing alerts without proper review.
- **Out-of-hours coverage:** Breaches at weekends or overnight need a defined owner, or the same gap reappears.
- **Single point of failure:** If the alerting service fails silently, the firm is back to relying on the batch report with no warning.
- **Tipping-off exposure:** Alert content posted to a broad Slack channel could disclose SAR-relevant information to staff without a need to know.

## Success indicators

**1. Detection latency** (time from transaction timestamp to alert delivered to the compliance queue)
- **Baseline:** 18+ hours (operator-reported, from two near-miss incidents in 90 days). Not systematically measured. Systematic baseline: [UNKNOWN BASELINE].
- **Target (proposed):** 95th percentile under 15 minutes.
- **Measured via:** Source transaction timestamp compared with alert delivery log timestamp.

**2. Alert coverage** (proportion of threshold breaches that generate an alert)
- **Baseline:** [UNKNOWN BASELINE]
- **Target:** 100% of breaches, confirmed by reconciliation against the retained batch report.
- **Measured via:** Daily reconciliation between alert log and batch report.

**3. Review time** (time from alert delivered to clearance or escalation decision)
- **Baseline:** [UNKNOWN BASELINE]
- **Target:** To be set after the first month of operation.
- **Measured via:** Case decision timestamps in the audit log.

## Constraints

**Confirmed from input:**
- FCA review scheduled for Q4 (date to be confirmed; see Timing risk).
- The firm is FCA-regulated, and near-real-time monitoring is expected.
- Existing system flags transactions over £10,000 in cash equivalents.

**Not yet confirmed (applicable frameworks to verify):**
- [ASSUMPTION] Money Laundering Regulations 2017 apply to the monitoring and SAR obligations — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] FCA SYSC 6.3 (anti-money laundering systems and controls) applies — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] POCA 2002, including s.333A tipping-off offence, constrains alert content and distribution — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] JMLSG guidance is the reference standard for monitoring design — unconfirmed, requires /clarify before scope is locked.

## Attribution

**Contributors:**
- Pending (operator to supply names and roles)

**Reviewers:**
- Pending

**Approved By:**
- Pending. Non-engineering approver expected (MLRO or compliance lead recommended for M3 measurement). Required before Definition of Ready.

---

## /clarify recommendation

This discovery contains 10 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- The £10,000 threshold is an internal monitoring threshold set by the firm, not a fixed regulatory trigger, and it is the correct alerting threshold.
- Cash-equivalent transaction events are available as a near-real-time feed from source systems, not only as end-of-day extracts.
- Slack and email are approved channels for AML-related alert content under the firm's data-handling and tipping-off controls (POCA 2002 s.333A).
- The FCA review date is in Q4 2026 or Q4 2027, and the timeline is confirmed.
- A 15-minute detection target is sufficient to meet the FCA's expectation of near-real-time detection.
- Single-transaction threshold detection is acceptable for MVP, with aggregation handled by a separate capability.
- MLR 2017 applies to the monitoring and SAR obligations.
- FCA SYSC 6.3 applies.
- POCA 2002, including s.333A, constrains alert content and distribution.
- JMLSG guidance is the reference standard for monitoring design.

These must be confirmed or refuted before scope is locked. Running `/benefit-metric` with unresolved assumptions will produce metrics that need revision, particularly the latency target and the review-time baseline.

---

## Next steps

1. **Resolve the timing question first.** If the FCA review is imminent, the MVP scope may need to narrow to the detection-and-alert path only, with the audit trail and escalation workflow treated as a fast follow.
2. Run `/clarify` against the assumptions above.
3. Supply contributor and approver names for the Attribution section.
4. Run `/benefit-metric` once the assumptions are resolved and the artefact is approved.
5. In the project repository, run the deferred-item registration for the Out of Scope items, and update `workspace/pipeline-state.json` (stage `discovery`, health `green`, with the compliance fields from `context.yml`). Neither was executed in this run.