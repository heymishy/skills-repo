**Check these two points before using the draft:**

1. **The Q4 date.** Today is 30 December 2026, so calendar Q4 ends tomorrow. If you mean a financial-year Q4 or Q4 2027, please correct it. If the review is happening now, this build won't be evidence for it, and you need an interim control and a remediation plan to show the FCA.
2. **The 15-minute target depends on your source data.** If transactions reach the current system only in batches, faster alerting alone won't meet it.

I've used the slug `2026-12-30-aml-threshold-alerting`. The intended path is `artefacts/2026-12-30-aml-threshold-alerting/discovery.md`.

---

# Discovery: Near-real-time AML threshold breach alerting

**Status:** Draft (not approved)
**Date:** 2026-12-30

## Problem statement

Transactions over £10,000 in cash equivalents are flagged, but nobody is alerted. Compliance officers find them by checking a report each morning. In the last 90 days there were two near-misses in which threshold breaches sat undetected for 18+ hours. While a breach is unseen, review and any escalation cannot start, and the firm remains exposed.

## Personas

| Persona | When they hit the problem | What they need | Cost or impact |
|---|---|---|---|
| **Compliance officer** | At the morning report check | To see a breach soon after it happens, then clear or escalate it | Review starts hours late |
| **MLRO** (Money Laundering Reporting Officer) | When a case is escalated for possible SAR (Suspicious Activity Report) filing | Timely escalations with a record of what was seen and decided | Less time to assess and act |
| **Risk team** | While a breach sits undetected | Visibility of open exposure | Unmanaged regulatory and financial crime risk |

## Why now

An FCA review is scheduled for Q4 (year and calendar basis to be confirmed). The firm needs to demonstrate near-real-time monitoring before it. The two recent near-misses show that the gap is a live one.

## MVP scope

- Detect transactions over £10,000 in cash equivalents, using the current flagging criteria
- Alert the compliance team by internal Slack and email
- Let a compliance officer clear or escalate each alert
- Record the timestamps and the decision for each alert (proposed addition, needed to evidence performance)
- Keep the morning report as a reconciliation backstop (proposed)

**First useful outcome:** an officer learns of a qualifying transaction within 15 minutes and records what they did about it.

## Out of scope (proposed, to be confirmed)

- **Detection of structuring or linked transactions.** This needs aggregation rules beyond the single-transaction threshold. The MVP will not catch amounts split to stay under £10,000, so this gap needs a named owner.
- **Automated SAR drafting or filing.** The judgement and filing stay with the MLRO.
- **Behavioural or risk-scoring models.** They are not needed to fix the detection delay.
- **A new case management system.** The MVP covers only clear or escalate, with a record of the decision.
- **Automatic blocking or holding of transactions.** This changes customer-facing payment handling and needs its own assessment.

## Assumptions and risks

### Assumptions

- [ASSUMPTION] Transaction data is available to the alerting process within a few minutes of the transaction — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The current flagging logic is accurate and complete, including the definition of "cash equivalents" and currency conversion — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A single-transaction threshold is enough for the MVP to address the FCA's concern — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The FCA expectation of near-real-time detection is documented for this firm, and 15 minutes satisfies it — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The £10,000 threshold is an internal control trigger for review, and a breach does not by itself require a SAR — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Slack and email are approved for this data, with restricted access, adequate retention and no tipping-off risk — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Someone is available to act on alerts whenever transactions occur, including nights and weekends — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Alert volume is low enough for the current team to review each one — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Fast alert, slow response:** a 15-minute alert has little value if nobody picks it up until the next morning.
- **Missed alerts:** Slack and email do not guarantee that anyone has seen or owns an alert.
- **Silent failure:** if the data feed or alerting stops, silence could look like "no breaches".
- **Deadline:** integration with the source system may not fit the time before the review.

## Success indicators

| Indicator | Baseline | Target | How measured |
|---|---|---|---|
| Time from transaction to alert delivered | 18+ hours (the reported near-misses) | Under 15 minutes for every qualifying transaction | Transaction and alert delivery timestamps |
| Qualifying transactions that generate an alert | `[UNKNOWN BASELINE]` (no alerting today) | 100% | Daily reconciliation against the existing report |
| Time from alert to clear or escalate decision | `[UNKNOWN BASELINE]` | To be agreed with the MLRO | Alert and decision timestamps |

## Constraints

**Stated in the input:**
- FCA review in Q4, with near-real-time monitoring to be demonstrable beforehand
- Threshold of £10,000 in cash equivalents
- Alerts by internal Slack and email
- A compliance officer reviews each alert and clears or escalates it

**Not yet known:** budget, team capacity, source system limitations, and data residency and retention rules. No product context or reference materials were available to this session.

## Attribution

**Contributors:**
- [redacted-email] — role not stated — 2026-12-30

**Reviewers:**
- None yet

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains 8 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] Transaction data is available to the alerting process within a few minutes of the transaction — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The current flagging logic is accurate and complete, including the definition of "cash equivalents" and currency conversion — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A single-transaction threshold is enough for the MVP to address the FCA's concern — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The FCA expectation of near-real-time detection is documented for this firm, and 15 minutes satisfies it — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The £10,000 threshold is an internal control trigger for review, and a breach does not by itself require a SAR — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Slack and email are approved for this data, with restricted access, adequate retention and no tipping-off risk — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Someone is available to act on alerts whenever transactions occur, including nights and weekends — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Alert volume is low enough for the current team to review each one — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Session close

**Next step:** I recommend running `/clarify` (option 1), starting with the review date and data latency. Before approval, add contributor names and roles, reviewers and a named approver. An empty approver will block Definition of Ready.

**Estimate:** I've skipped `/estimate` until the date and data questions are settled.

**Not done, because I can't read or write files or run commands here.** The pipeline state has **not** been updated.
- Save the artefact to the path above.
- Add the feature to `.github/pipeline-state.json` with `stage: "discovery"` and `health: "green"`, and copy the compliance and governance settings from `.github/context.yml`.
- Set `estimate.e1` to `null` in `workspace/state.json`.
- Append the timing record to `.github/pipeline-timings.jsonl`. I have no start timestamp for it.
- After saving, run:
  `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-30-aml-threshold-alerting/discovery.md --feature 2026-12-30-aml-threshold-alerting`