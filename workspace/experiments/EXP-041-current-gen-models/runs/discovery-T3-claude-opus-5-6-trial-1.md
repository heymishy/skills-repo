# Discovery: AML threshold breach alerting

You gave me enough to draft every section. This is an **unsaved draft**: I can't read or write files here, so I haven't checked `product/`, `.github/context.yml`, reference materials or the EA registry, and pipeline state is not updated.

**Status:** Draft, not approved
**Proposed slug:** `2026-12-30-aml-threshold-alerting`

## Problem statement
Transactions over £10,000 in cash equivalents are flagged, but nobody is notified. Compliance officers only see them in a report checked manually each morning. In the last 90 days, two near-misses sat undetected for 18+ hours.

## Who it affects
- **Compliance officer:** finds breaches in the morning report, so review starts up to a day late.
- **MLRO:** is responsible for filing SARs, but receives escalations late, leaving less time to assess them.
- **Risk team:** carries unquantified exposure while breaches sit undetected.

## Why now
An FCA review is scheduled for Q4, and near-real-time monitoring must be demonstrable before then. The two near-misses show the gap is already causing problems.

## MVP scope
- Detect transactions that breach the existing £10,000 threshold
- Alert the compliance team by internal Slack and email
- Let a compliance officer review each alert, then clear or escalate it

**Proposed addition:** record who was alerted, when, and the outcome, as evidence for the FCA.

## Out of scope
*Proposed by me; please confirm.*
- **Structuring or pattern detection:** the MVP covers single transactions, so linked sub-threshold transactions remain a known gap.
- **Automated SAR filing:** the decision stays with the MLRO.
- **Automatic transaction blocking:** this has a different risk profile and customer impact.
- **Changes to the £10,000 threshold:** this is a separate policy decision.

## Assumptions and risks
- [ASSUMPTION] The FCA expects near-real-time detection, and under 15 minutes satisfies it — unconfirmed, requires /clarify before scope is locked. *I'm not aware of a prescribed FCA detection time, so identify the source.*
- [ASSUMPTION] Transaction data is available quickly enough to alert within 15 minutes — unconfirmed, requires /clarify before scope is locked. *If the feed is an overnight batch, the scope changes substantially.*
- [ASSUMPTION] Slack and email are approved for AML alert data — unconfirmed, requires /clarify before scope is locked. *Broad visibility could create confidentiality and tipping-off risks.*
- [ASSUMPTION] Someone is available to act on alerts out of hours — unconfirmed, requires /clarify before scope is locked. *Otherwise, a fast alert could still wait overnight.*
- [ASSUMPTION] Alert volume is manageable for the current team — unconfirmed, requires /clarify before scope is locked.

**Main risk:** faster alerts may not lead to faster action, and threshold alerting alone may not demonstrate adequate monitoring. SAR obligations are based on suspicion, not a £10,000 trigger.

## Success indicators

| Indicator | Baseline | Target | Measured by |
|---|---|---|---|
| Breach to alert delivered | 18+ hours (two near-misses) | Under 15 minutes | Transaction and alert timestamps |
| Alert to officer review | [UNKNOWN BASELINE] | To be agreed | Alert and review timestamps |
| Breaches with a recorded outcome | [UNKNOWN BASELINE] | 100% (proposed) | Reconciliation of flagged transactions to outcomes |

## Constraints
- Must be demonstrable before the Q4 FCA review
- Alerts go through internal Slack and email
- A compliance officer makes the clear or escalate decision
- Budget, team capacity and data retention requirements: not provided

## Attribution
- **Contributors:** Pending
- **Reviewers:** Pending
- **Approved By:** Pending

---

## /clarify recommendation
This discovery contains 5 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The FCA expects near-real-time detection, and under 15 minutes satisfies it — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Transaction data is available quickly enough to alert within 15 minutes — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Slack and email are approved for AML alert data — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Someone is available to act on alerts out of hours — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Alert volume is manageable for the current team — unconfirmed, requires /clarify before scope is locked.

---

**First question: what is the actual date of the FCA review?** Today is 30 December 2026, so calendar Q4 ends tomorrow. Do you mean a financial-year Q4 (possibly January to March 2027) or Q4 2027? The answer determines whether this MVP is realistic or you need an interim control first, such as more frequent report checks.