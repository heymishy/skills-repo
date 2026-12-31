# Discovery: AML threshold breach alerting

**Status:** Draft, not approved
**Slug:** `2026-12-31-aml-threshold-alerting` (my recommended name)
**Save to:** `artefacts/2026-12-31-aml-threshold-alerting/discovery.md`
**Created:** 2026-12-31

## Three things to settle first

1. **The Q4 deadline is unclear.** Today is the last day of calendar Q4 2026. The review could be in fiscal Q4 (possibly early 2027) or calendar Q4 2027, and the MVP's size depends on which.
2. **Fast alerts alone may not fix the lag.** An alert sent at 19:00 and first read at 09:00 is still a 14-hour delay. "Under 15 minutes" needs to say whether it covers alert delivery or human review.
3. **The FCA expectation needs a source.** I'm not aware of an FCA rule setting a specific detection time for threshold breaches. If the expectation comes from FCA correspondence or a previous finding, that document should anchor the scope.

## Problem statement

The current system flags cash-equivalent transactions over £10,000, but nobody is notified when this happens. Compliance officers only find out when they manually check a report each morning.

In the last 90 days, two near-misses involved breaches that sat undetected for 18+ hours. The delay is built into the process: with a once-daily check, a breach just after the morning review waits almost a full day, and longer if reports aren't checked at weekends. The two near-misses may therefore be the noticed cases of a routine delay.

While a breach is unseen, the firm cannot assess it, escalate it or decide whether a suspicious activity report (SAR) is needed.

## Who it affects

| Persona | When they encounter the problem | Impact |
|---|---|---|
| **Compliance officer** | At the morning report check | Starts review hours after the event, and must remember to check |
| **MLRO** (responsible for filing SARs) | When a breach is escalated | Has less time to assess suspicion and decide on a SAR; must account for the delay to the FCA |
| **Risk team** | While a breach is undetected | Carries exposure it cannot see or quantify |

## Why now

- An FCA review is scheduled for Q4, and the firm wants demonstrable near-real-time monitoring in place beforehand.
- Two near-misses in 90 days show that the current process is failing in practice.

## MVP scope

The smallest useful version lets a compliance officer learn of a £10,000 breach promptly, without opening the report, and record what they did about it.

**In scope**
- Detection of transactions that breach the existing £10,000 cash-equivalent threshold
- Alerts to the compliance team through internal Slack and email, as requested
- Compliance officer review, with an outcome of cleared or escalated
- A record of the breach, alert and review times, reviewer, outcome and reason *(my addition: without it, the improvement cannot be demonstrated to the FCA)*

**Validation question:** Do compliance officers review breaches materially sooner when alerted than they do using the morning report?

The morning report should continue as a fallback until alerting is shown to be reliable *(my recommendation)*.

## Out of scope

No exclusions were supplied. These are my proposals and need confirmation.

- **Structuring and pattern detection**, such as several £9,500 transactions: needs new detection logic. This leaves a known gap that the FCA may ask about.
- **Changing the £10,000 threshold or adding risk-based thresholds:** this is a policy decision, separate from detection speed.
- **Automated SAR drafting or submission:** the MLRO's judgement and existing filing process remain unchanged.
- **Automatic blocking or holding of transactions:** has customer and legal consequences that need separate assessment.
- **Full case management:** the MVP records only the review outcome.

## Assumptions and risks

### Assumptions

[ASSUMPTION] The FCA review date leaves enough time to deliver and evidence the MVP — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The FCA expects near-real-time detection of threshold breaches at this firm — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The 15-minute target runs from transaction recording to alert delivery, not to human review — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Compliance cover exists, or can be arranged, for alerts raised overnight and at weekends — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Transaction data is available soon enough after each event to support a 15-minute target, rather than arriving in a daily batch — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The existing flagging rule and its definition of "cash equivalents" are accurate and complete — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Firm policy permits AML alert information in Slack and email, with suitable access and retention controls — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Tipping off and confidentiality:** alerts visible beyond authorised staff could expose customer data or a potential investigation. Compliance or Legal should agree the audience and minimum alert content.
- **Alert fatigue:** breach volume is unknown. High volume could recreate the delay as an unread queue.
- **Silent failure:** if alerting stops, no alerts could be mistaken for no breaches.
- **False assurance:** faster threshold alerts do not show that AML monitoring is effective overall.

**What could make this not worth building as scoped:** transaction data arrives only in batches, nobody can respond out of hours, or the FCA's actual concern is monitoring coverage rather than speed.

## Directional success indicators

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| **Breach to alert delivery** | 18+ hours to detection in two near-misses; typical lag is [UNKNOWN BASELINE] | Under 15 minutes | Transaction timestamp compared with alert delivery timestamp |
| **Alert to first compliance review** | [UNKNOWN BASELINE] | To be set by the MLRO, including out of hours | Alert timestamp compared with review timestamp |
| **Breaches undetected for 18+ hours** | 2 known in 90 days | 0 in 90 days | Reconciliation of all flagged transactions against alert records |
| **Breaches with a complete review record** | [UNKNOWN BASELINE] | 100% | Audit of review records against flagged transactions |

## Constraints

**Stated by the operator**
- **Time:** must be demonstrable before the Q4 FCA review; exact date needed.
- **Regulatory:** the firm is subject to FCA review, and the MLRO retains responsibility for filing SARs.
- **Detection rule:** the £10,000 cash-equivalent threshold.
- **Channels:** internal Slack and email.

**Not yet known**
- Budget, team capacity and delivery ownership
- Source system and integration limits
- Record retention, data residency and access requirements

## Attribution

**Contributors**
- Hamish — Role to be confirmed — 2026-12-31

**Reviewers**
- None recorded. I recommend the MLRO and a compliance officer.

**Approved By**
- Pending

---

## /clarify recommendation

This discovery contains 7 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The FCA review date leaves enough time to deliver and evidence the MVP — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The FCA expects near-real-time detection of threshold breaches at this firm — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The 15-minute target runs from transaction recording to alert delivery, not to human review — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Compliance cover exists, or can be arranged, for alerts raised overnight and at weekends — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Transaction data is available soon enough after each event to support a 15-minute target, rather than arriving in a daily batch — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The existing flagging rule and its definition of "cash equivalents" are accurate and complete — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Firm policy permits AML alert information in Slack and email, with suitable access and retention controls — unconfirmed, requires /clarify before scope is locked.

---

# Session close

**Discovery draft complete. It is not approved, and `/benefit-metric` remains locked.**

- **Next step:** I chose option 1, run `/clarify`. Start with the FCA review date and the source of its expectation.
- **Approval:** a named approver must be recorded before the status changes. I recommend the MLRO, which would also provide the expected non-engineering approver.
- **Estimate:** I chose `skip` for now, because the assumptions could change the scope. Run `/estimate` after `/clarify`.

**Not done: I had no file or command access in this session.**
- The artefact has not been saved.
- Product context, reference materials, `.github/context.yml` and the EA registry were not checked. Any constraints there still need to be merged.
- **Pipeline state was not updated**, and no timing record or `"e1": null` estimate entry was written.
- Out-of-scope items were not registered. After saving and confirming them, run:

```bash
node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-aml-threshold-alerting/discovery.md --feature 2026-12-31-aml-threshold-alerting
```