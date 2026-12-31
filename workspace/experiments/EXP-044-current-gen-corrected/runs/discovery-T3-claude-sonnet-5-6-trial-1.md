**Check the Q4 date first.** Today is 31 December 2026, the last day of calendar Q4. If the FCA review is in Q4 2026, it is happening now or has passed. If you mean a financial-year Q4 or Q4 2027, the delivery window is very different. I've drafted on the basis that the review is still ahead, with its date unconfirmed.

**Choices made for this single-turn run:** slug `2026-12-31-aml-threshold-alerting`; run `/clarify` next; skip the `/estimate` prompt (`e1: null`).

---

# Discovery: Near-real-time AML threshold breach alerting

**Status:** Draft, not approved
**Slug:** `2026-12-31-aml-threshold-alerting`
**Path:** `artefacts/2026-12-31-aml-threshold-alerting/discovery.md`

## Problem statement

The current system flags transactions over £10,000 in cash equivalents, but nobody is alerted when it does. Compliance officers find breaches by checking a report manually each morning. In the last 90 days there were two near-misses where breaches sat undetected for more than 18 hours. While a breach is undetected, review and any escalation cannot start, leaving the firm exposed. The firm also needs to show near-real-time monitoring at an upcoming FCA review.

## Who it affects

| Persona | When they encounter the problem | Cost or impact |
|---|---|---|
| **Compliance officer** | At the morning report check | Learns of breaches hours late and starts review behind |
| **MLRO** (responsible for filing SARs) | When a case is escalated | Has less time to assess and act, and carries accountability for the gap |
| **Risk team** | While a breach is undetected | Holds exposure it cannot see or manage |

## Why now

- An FCA review is scheduled for "Q4" (exact date to be confirmed).
- Two near-misses in 90 days show the delay is a live problem.
- The stated view is that the FCA expects near-real-time detection and the firm is behind.

## MVP scope

- Detect when a transaction breaches the existing £10,000 threshold.
- Alert the compliance team by internal Slack and email.
- A compliance officer reviews each alert and either clears it or escalates it.
- *Proposed addition:* record when each transaction occurred, when the alert was sent and acknowledged, who decided, and the outcome. Without this, improvement is hard to demonstrate to the FCA.
- *Proposed addition:* keep the morning report running as a backstop until alerting has been reconciled against it.

**Explicit deferral:** the MVP covers only the existing single-transaction threshold rule. It adds no new detection logic.

## Out of scope

These are proposed, as the brief named no exclusions.

1. **Detection of structuring or linked transactions:** several smaller amounts that together exceed £10,000 need separate rules. This is a material monitoring gap to assess, not one this MVP closes.
2. **Automated SAR drafting or filing:** suspicion and filing decisions stay with people.
3. **Automated blocking or holding of transactions:** this affects customers and payment operations, and alerting does not require it.
4. **Behavioural or risk-scoring models:** these are not needed to fix the alerting delay.
5. **A full case management system:** the MVP only needs a record of alerts and decisions.

## Assumptions and risks

### Assumptions

> [ASSUMPTION] The FCA review date leaves enough time to deliver and evidence the MVP — unconfirmed, requires /clarify before scope is locked.

> [ASSUMPTION] Near-real-time detection, with under 15 minutes being sufficient, meets the FCA's expectation for this firm — unconfirmed, requires /clarify before scope is locked.

> [ASSUMPTION] The £10,000 threshold and the definition of "cash equivalents" are correct and documented in the firm's AML risk assessment — unconfirmed, requires /clarify before scope is locked.

> [ASSUMPTION] The source system can supply transactions continuously or often enough to alert within 15 minutes, rather than only in an overnight batch — unconfirmed, requires /clarify before scope is locked.

> [ASSUMPTION] Someone is available to act on alerts outside business hours, or the firm accepts that review waits until the next working period — unconfirmed, requires /clarify before scope is locked.

> [ASSUMPTION] Slack and email are approved channels for AML alert data, given access restriction, tipping-off risk, retention and data location — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Faster alerts without faster review:** an alert sent in 5 minutes at 2am may still sit until morning.
- **Alert fatigue:** if breach volume is high, Slack and email alerts may be missed. Current volume is unknown.
- **Silent failure:** if the feed or delivery stops, the team may read silence as "no breaches". Failures need to be detected.
- **Threshold breach is not the same as suspicion:** a breach should prompt review, not automatically a SAR.

## Directional success indicators

| Indicator | Baseline | Target | How measured |
|---|---|---|---|
| Time from transaction to alert delivered | 18+ hours in the two near-misses; typical value `[UNKNOWN BASELINE]` | Under 15 minutes for every breach | Transaction timestamp compared with alert delivery log |
| Time from alert to officer acknowledgement | `[UNKNOWN BASELINE]` | To be set with the MLRO, including out of hours | Alert record timestamps |
| Breaches with no alert delivered | `[UNKNOWN BASELINE]` | Zero | Daily reconciliation of the morning report against the alert log |

## Constraints

- **Regulatory timing:** an FCA review is scheduled for "Q4".
- **Regulatory expectation (as stated in the brief):** near-real-time detection.
- **Threshold:** £10,000 in cash equivalents, as currently flagged.
- **Channels:** internal Slack and email.
- **Budget, team capacity and technical dependencies:** not stated.

## Attribution

**Contributors:**
- Hamish (role not stated), 2026-12-31

**Reviewers:**
- None yet

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains 6 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The FCA review date leaves enough time to deliver and evidence the MVP — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Near-real-time detection, with under 15 minutes being sufficient, meets the FCA's expectation for this firm — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The £10,000 threshold and the definition of "cash equivalents" are correct and documented in the firm's AML risk assessment — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The source system can supply transactions continuously or often enough to alert within 15 minutes, rather than only in an overnight batch — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Someone is available to act on alerts outside business hours, or the firm accepts that review waits until the next working period — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Slack and email are approved channels for AML alert data, given access restriction, tipping-off risk, retention and data location — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Not done in this run

I can't read or write files or run commands here, so:

- **Artefact:** not saved. Copy the draft to the path above.
- **Context:** product files, reference materials and `.github/context.yml` were not read.
- **Pipeline state:** not updated. Add the feature to `.github/pipeline-state.json` with `stage: "discovery"` and `health: "green"`, and copy the compliance and governance fields from `context.yml`.
- **Timing:** no record added to `.github/pipeline-timings.jsonl`.
- **Deferred items:** after saving, run `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-aml-threshold-alerting/discovery.md --feature 2026-12-31-aml-threshold-alerting`.

Before approval, add contributor roles, reviewers and a named approver. An empty Approved By field will block Definition of Ready.