# Discovery: Near-real-time alerting for AML threshold breaches

**Status:** Draft, awaiting /clarify and approval
**Feature slug:** `2026-12-31-aml-threshold-alerting`
**Created:** 2026-12-31
**Intended path:** `artefacts/2026-12-31-aml-threshold-alerting/discovery.md` (not saved, as I have no file access in this run)

> **Check first: the Q4 date.** Today is 31 December 2026, so calendar Q4 2026 ends today. The review must fall in a fiscal Q4, fall in Q4 2027, or be already due. This decides whether the MVP can be live in time or whether you need an interim control and a remediation plan to show the FCA.

## Problem statement

Transactions over £10,000 in cash equivalents are flagged by the current system, but nobody is told when that happens. Compliance officers find breaches by manually checking a report each morning, so a breach can sit unseen until the next check.

In the last 90 days, two near-misses sat undetected for 18+ hours. During that time the firm could not assess the activity, decide whether to intervene, or escalate to the MLRO.

A breach is a prompt for review, not proof of suspicion. UK SAR obligations arise from knowledge or suspicion of money laundering, not from a fixed £10,000 value. Faster alerts reduce the time to assessment but do not make the threshold an adequate monitoring control on its own.

## Who it affects

| Persona | When they encounter the problem | Impact |
|---|---|---|
| **Compliance officer** | At the morning report check | Starts the day with breaches that may be many hours old and has no prompt between checks |
| **MLRO** | When a breach is escalated and a SAR decision is needed | Receives escalations late, with less time to act; accountable for SAR decisions |
| **Risk team** | While a breach is undetected | Carries exposure it cannot see or quantify |

## Why now

- **FCA review:** scheduled for Q4 (date to be confirmed, as above). The firm wants to demonstrate near-real-time monitoring before it.
- **Recent evidence of failure:** two near-misses in 90 days show the lag is a recurring weakness.

## MVP scope

The smallest version that would validate this:

1. A transaction breaching the existing £10,000 cash-equivalent threshold triggers an alert to the compliance team in under 15 minutes.
2. Alerts are delivered by internal Slack and email.
3. A compliance officer reviews each alert and either clears it or escalates it to the MLRO.
4. Each decision is recorded with who, when, outcome and reason. *I added this: without it, the firm cannot evidence the control to the FCA.*

**Recommended:** keep the morning report running alongside the alerts as a fallback and to reveal missed alerts.

**Explicit deferral:** the threshold and flagging logic stay unchanged. The MVP speeds up notification of what is already flagged.

## Out of scope

The brief named no exclusions. These are my proposed boundaries for you to confirm:

- **Structuring and linked-transaction detection:** needs new detection logic. This leaves a known gap, since payments split below £10,000 will not trigger an alert. Be ready to explain this to the FCA.
- **Changing the threshold or adding risk-based rules:** a separate policy decision for the MLRO.
- **Automated SAR drafting or submission:** the SAR decision remains with the MLRO.
- **Automatic blocking or holding of transactions:** carries customer, legal and tipping-off implications that need separate assessment.
- **Replacing the transaction monitoring or case management system:** far larger than the alerting gap.

## Assumptions and risks

### Assumptions

[ASSUMPTION] The FCA review is still ahead, and its date leaves time to deliver and evidence the MVP — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The FCA's near-real-time expectation comes from a specific source, such as firm feedback or a supervisory letter, and under 15 minutes would satisfy it — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The current system flags transactions as they occur, or can do so, rather than in an overnight batch — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Both near-misses were caused by the wait for the morning report, not by a failure to flag — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Someone is available to act on alerts overnight, at weekends and on bank holidays — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Slack and email are approved for AML alert data, including access, data residency and retention requirements — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Daily breach volume is low enough for every alert to be reviewed individually — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] An existing system can hold the auditable record of review decisions — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Faster alert, same delay:** an 11pm alert unread until 9am meets the 15-minute target but leaves the exposure largely unchanged.
- **Tipping off and confidentiality:** alerts in a widely accessible channel could expose customer data or reveal a potential investigation. Restrict access and minimise alert content.
- **Silent failure:** if an alert fails to send and the morning check has been retired, a breach could go unseen for longer than today.
- **Alert fatigue:** high volumes could lead to cursory clearing.
- **False assurance:** the FCA may focus on the adequacy of a single static threshold rather than alert speed.

**What could make this not worth building as scoped:** if flagging is itself an overnight batch, alerts alone cannot reach 15 minutes. The work then becomes a data feed or monitoring system change.

## Directional success indicators

| Indicator | Baseline | Target | Measured by |
|---|---|---|---|
| **Detection lag** | 18+ hours in the two near-misses; typical lag [UNKNOWN BASELINE] | Under 15 minutes | Transaction timestamp to alert delivery timestamp |
| **Breaches undetected for 18+ hours** | 2 known in the last 90 days | 0 in any 90-day period | Morning report reconciled against alert log |
| **Time from alert to first review** | [UNKNOWN BASELINE] | To be set by the MLRO, with separate in-hours and out-of-hours targets | Alert delivery timestamp to first recorded action |
| **Alerts with a recorded decision** | [UNKNOWN BASELINE] | 100% | Alert log reconciled against decision records |

"Detection" here means that the alert was delivered, not that someone acted on it. Time to first review is tracked separately for that reason.

## Constraints

**Stated in the brief**
- Demonstrable monitoring is needed before the FCA review.
- The threshold is £10,000 in cash equivalents.
- Alerts go through internal Slack and email.
- Compliance officers make the clear-or-escalate decision.

**Applicable UK obligations, for MLRO or legal to confirm how they apply**
- **Money Laundering Regulations 2017:** ongoing monitoring and record-keeping.
- **Proceeds of Crime Act 2002:** suspicion-based reporting and tipping-off offences.
- **UK GDPR and Data Protection Act 2018:** personal data contained in alerts.

**Not provided:** budget, team capacity and the name of the current monitoring system.

## Attribution

**Contributors**
- Hamish — role not provided — 2026-12-31

**Reviewers**
- None recorded

**Approved By**
- Pending

An empty or Pending approver will be a hard block at Definition of Ready. The MLRO would be a natural approver.

---

## /clarify recommendation

This discovery contains 8 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The FCA review is still ahead, and its date leaves time to deliver and evidence the MVP — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The FCA's near-real-time expectation comes from a specific source, such as firm feedback or a supervisory letter, and under 15 minutes would satisfy it — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The current system flags transactions as they occur, or can do so, rather than in an overnight batch — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Both near-misses were caused by the wait for the morning report, not by a failure to flag — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Someone is available to act on alerts overnight, at weekends and on bank holidays — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Slack and email are approved for AML alert data, including access, data residency and retention requirements — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Daily breach volume is low enough for every alert to be reviewed individually — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] An existing system can hold the auditable record of review decisions — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

# Session close

**Options I chose for you**
- **Slug:** `2026-12-31-aml-threshold-alerting`
- **Approval gate:** option 1, run /clarify now. The artefact stays in Draft.
- **Estimate:** run `/estimate`, ideally after /clarify, because the flagging and out-of-hours answers could change the scope substantially.

**Not done, because I have no file or command access here**
- **Context checks:** I did not read `product/`, reference materials, `.github/context.yml` or the EA registry. Anything there may confirm or override the assumptions above.
- **Artefact:** save it to the path at the top.
- **Pipeline state: not updated.** Once the artefact is approved, add the feature to `.github/pipeline-state.json` with `stage: "discovery"` and `health: "green"`, plus the compliance and governance fields from `context.yml`.
- **Timing record:** not written to `.github/pipeline-timings.jsonl`.
- **Deferred items:** not registered. After saving, run:

```bash
node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-aml-threshold-alerting/discovery.md --feature 2026-12-31-aml-threshold-alerting
```

**Next step:** run `/clarify`, starting with the FCA review date and whether flagging is real-time or batch.