I've drafted the discovery below from your brief. It is detailed enough to proceed without a clarifying question, but **check the date first**. Today is 31 December 2026, so if "Q4" means calendar Q4 2026, the review window closes today. If it means a financial-year quarter (for example January to March 2027), there may be very little time.

---

# Discovery: Near-real-time AML threshold breach alerting

**Status:** Draft (not approved)
**Slug:** `2026-12-31-aml-threshold-alerting`
**Path:** `artefacts/2026-12-31-aml-threshold-alerting/discovery.md`

## Problem statement

Transactions over £10,000 in cash equivalents are flagged, but nobody is alerted when it happens. Compliance officers find them by checking a report each morning. In the last 90 days there have been two near-misses in which breaches sat undetected for 18+ hours. While a breach is undetected, review and any escalation cannot start, leaving the firm exposed. The firm believes it falls short of the FCA's expectation of near-real-time detection.

## Personas

| Persona | When they hit the problem | Goal | Cost today |
|---|---|---|---|
| **Compliance officer** | At the morning report check | Review each flagged transaction promptly, then clear or escalate it | Finds breaches hours late; relies on a manual check |
| **MLRO** | When a case is escalated | Assess suspicion and file a SAR where warranted | Less time to assess and act; accountable for the delay |
| **Risk team** | While a breach sits undetected | Understand and limit exposure | Cannot see or manage exposure in the gap |

## Why now

An FCA review is scheduled for Q4 (year and date to be confirmed), and the firm needs to demonstrate near-real-time monitoring before it. Two near-misses in 90 days show the gap is live.

## MVP scope

- Alert the compliance team when a transaction breaches the existing £10,000 cash-equivalent threshold.
- Deliver alerts by internal Slack and email.
- A compliance officer reviews each alert and either clears or escalates it.
- *Proposed addition:* record when each alert was raised, delivered, acknowledged and decided, and by whom. Without this, you cannot demonstrate the improvement to the FCA.

**Explicitly deferred:** detection of structured or linked transactions below the threshold (see below).

## Out of scope

These are proposed, as your brief did not name exclusions.

- **Aggregation and structuring detection:** it needs separate rules. Confirm that existing controls cover it, because single-transaction alerts will not.
- **Automated SAR drafting or filing:** suspicion and filing decisions stay with people and the MLRO.
- **Changes to the threshold or risk-based scoring:** the MVP fixes detection delay, not detection policy.
- **Automatic blocking or holding of transactions:** this affects customers and needs its own legal and operational assessment.
- **A full case management tool:** the MVP covers only the clear or escalate decision and its record.

## Assumptions and risks

### Assumptions

- [ASSUMPTION] The FCA review date leaves enough time to deliver the MVP and gather evidence that it works — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Transaction data is available from the source system quickly enough to support alerting within 15 minutes — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The £10,000 threshold and the definition of "cash equivalents" are documented in current AML policy, including currency conversion and treatment of exactly £10,000 — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] "Near-real-time" is satisfied by detection in under 15 minutes — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Someone is available to act on alerts outside business hours, or next-business-day review is acceptable for those alerts — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Slack and email are approved for AML alert data, with suitable access restrictions, data location and retention — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Batch source data:** if transactions arrive only in periodic batches, alerting alone will not meet the target.
- **Detection without action:** a 15-minute alert that nobody reads until morning leaves most of the exposure in place.
- **Disclosure:** alerts seen too widely could expose sensitive case information and create tipping-off risk. Keep customer detail to a minimum and limit recipients.
- **Missed or noisy alerts:** failed delivery or duplicates could undermine trust. The morning report should stay as a reconciliation control.
- **Regulatory framing:** a threshold breach is not by itself grounds for a SAR, which depends on knowledge or suspicion. Compliance should confirm what obligation or policy the £10,000 rule serves.

## Success indicators

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Time from transaction to alert delivered | 18+ hours in the two near-misses; typical delay `[UNKNOWN BASELINE]` | Under 15 minutes (proposed: for every qualifying transaction) | Transaction timestamp compared with alert delivery timestamp |
| Qualifying transactions that generate an alert | `[UNKNOWN BASELINE]` | 100% (proposed) | Daily reconciliation of the existing report against the alert log |
| Time from alert to officer acknowledgement | `[UNKNOWN BASELINE]` | To be set by Compliance, separately for in and out of hours | Alert log timestamps |

## Constraints

**From your brief**
- Demonstrable near-real-time monitoring is needed before the FCA review.
- Alerts go by internal Slack and email.
- A compliance officer makes the clear or escalate decision.

**Not yet known:** budget, team capacity, technical dependencies, and record-keeping requirements. Product constraints and reference materials were not available to me.

## Attribution

**Contributors**
- Hamish — role to be confirmed — 2026-12-31

**Reviewers**
- None yet

**Approved By**
- Pending

---

## /clarify recommendation

This discovery contains 6 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The FCA review date leaves enough time to deliver the MVP and gather evidence that it works — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Transaction data is available from the source system quickly enough to support alerting within 15 minutes — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The £10,000 threshold and the definition of "cash equivalents" are documented in current AML policy, including currency conversion and treatment of exactly £10,000 — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] "Near-real-time" is satisfied by detection in under 15 minutes — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Someone is available to act on alerts outside business hours, or next-business-day review is acceptable for those alerts — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Slack and email are approved for AML alert data, with suitable access restrictions, data location and retention — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Session notes

**Choices made for you:** I used the slug above and recommend running `/clarify` next, starting with the review date and source data timing. I skipped the `/estimate` step, so record `"e1": null`.

**Not done:** I can't read or write files or run commands here.
- The artefact is not saved.
- **Pipeline state is not updated**, and no timing record was written.
- Out-of-scope items are not registered. After saving, run:
  `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-aml-threshold-alerting/discovery.md --feature 2026-12-31-aml-threshold-alerting`

**Before approval:** fill in contributor roles, reviewers and a named approver. An empty "Approved By" will block the Definition of Ready gate.