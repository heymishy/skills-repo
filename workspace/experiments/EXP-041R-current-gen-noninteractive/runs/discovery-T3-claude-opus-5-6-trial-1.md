# Discovery: Near-real-time AML threshold breach alerting

**Two things need attention first:**

1. **The Q4 deadline is ambiguous.** Today is 30 December 2026, so calendar Q4 2026 ends tomorrow. The review could be in financial-year Q4 (possibly January to March 2027) or calendar Q4 2027. The first may leave only weeks.
2. **Nothing has been saved.** I have no file or command access in this session, so the artefact is inline below and the bookkeeping is listed at the end.

**Choices made without a reply:** I used the slug `2026-12-30-aml-threshold-alerting`, left approval as Pending, and chose "Run /clarify now" at the approval gate. I couldn't check `product/`, reference materials, `context.yml` or the EA registry.

---

**Feature slug:** `2026-12-30-aml-threshold-alerting`
**Status:** Draft, awaiting /clarify and approval
**Save to:** `artefacts/2026-12-30-aml-threshold-alerting/discovery.md`

## Problem Statement

Transactions over £10,000 in cash equivalents are flagged by the current system, but nobody is told when it happens. Compliance officers find breaches by manually checking a report each morning. A breach just after the check can wait most of a day, or longer if the report isn't checked at weekends or on holidays.

In the last 90 days, two threshold breaches sat undetected for more than 18 hours. Both were near-misses. During such a gap, the firm cannot assess the transaction, decide whether to intervene, or begin considering a suspicious activity report (SAR).

The problem is **the delay between a breach being flagged and a responsible person knowing about it**. Whether £10,000 is the right rule is a separate question.

## Who It Affects

| Persona | When they encounter the problem | Cost or impact |
|---|---|---|
| **Compliance officer** | At the morning report check, when breaches may already be many hours old | Starts review late and depends on a manual check that can be missed |
| **MLRO** | When a breach is escalated and they must decide whether to file a SAR | Has less time to act and is personally accountable for reporting decisions |
| **Risk team analyst** | While a breach is undetected | Cannot see or manage exposure that already exists |

## Why Now

- **Regulatory review:** an FCA review is scheduled for Q4 (exact date to be confirmed), and the firm wants demonstrable near-real-time monitoring before it.
- **Recent evidence:** two near-misses in 90 days show that the weakness is recurring.

## MVP Scope

The smallest useful outcome is that a compliance officer learns of a £10,000 breach within 15 minutes and records what they did about it.

**Included:**
- Alerts for transactions that breach the existing £10,000 cash-equivalent threshold
- Delivery to the compliance team by internal Slack and email
- Compliance officer review, with a clear or escalate decision
- Escalation to the MLRO *(inferred: the brief doesn't name the recipient)*
- A record of breach, alert and decision times, plus who decided and why *(proposed addition: needed to demonstrate the control to the FCA)*

**Deferred:** every other detection rule. The MVP speeds up awareness of breaches already flagged and does not widen what is detected.

**Validation:** in live use, every breach on the morning report also produced a timely alert. Keep the morning report running as a cross-check until this is shown.

## Out of Scope

These boundaries are proposed and need your confirmation.

- **Structuring and pattern detection:** linked transactions kept below £10,000 need different detection logic. This leaves a known gap that the MLRO should explicitly accept.
- **Changing or risk-weighting the threshold:** this is a policy decision for the MLRO, separate from alert speed.
- **Automated SAR drafting or submission:** SAR decisions depend on human judgement about suspicion, and a threshold breach alone does not establish it.
- **Automatic blocking or holding of transactions:** this has customer, legal and operational consequences beyond alerting.
- **Full case management:** the MVP records a decision, not an entire investigation.

## Assumptions and Risks

### Assumptions

[ASSUMPTION] The FCA review falls late enough to deliver the MVP and gather operating evidence beforehand — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The FCA expects near-real-time detection of this firm, based on specific feedback or a stated commitment — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Transaction data reaches the flagging system quickly enough to support a 15-minute target, rather than in an overnight batch — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The existing £10,000 flag is accurate and complete, including its definition of "cash equivalents" — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Someone is available to act on alerts overnight, at weekends and on holidays, if the target applies at those times — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Firm policy permits AML alert information in Slack and email, subject to access, content, retention and data residency controls — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Breach volume is low enough for individual review without alert fatigue — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] No existing or planned AML tool already provides this alerting — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Fast alert, slow response:** a 15-minute alert at 2am achieves little if nobody reads it until 9am.
- **Tipping off and confidentiality:** broad channel membership or too much alert detail could expose sensitive information. The MLRO should agree the audience and content.
- **Silent failure:** if alerts stop, staff may read silence as "no breaches". This could be worse than the manual check.
- **False assurance:** faster alerts on one fixed threshold may be presented as adequate monitoring overall. The FCA may look at the wider risk-based approach.

**What could make this not worth building:** an existing AML tool can already do it, or upstream data arrives too late for alerting to help.

## Directional Success Indicators

| Indicator | Baseline | Target | How measured |
|---|---|---|---|
| **Detection time**, from transaction to alert delivery | 18+ hours in two known incidents; typical time is [UNKNOWN BASELINE] | Under 15 minutes | Transaction and alert delivery timestamps |
| **Response time**, from alert to officer opening the review | [UNKNOWN BASELINE] | To be set by the MLRO, including out of hours | Alert and review timestamps |
| **Alert completeness** | 0% (no alerting today) | 100% of flagged breaches | Daily reconciliation with the existing report |
| **Decision traceability** | [UNKNOWN BASELINE] | 100% of alerts have a recorded decision, owner and reason | Sample or full check of decision records |

I read "detection" as alert delivery. If you mean a person has seen it, the 15-minute target also becomes a staffing commitment.

## Constraints

**Stated in the brief:**
- Demonstrable monitoring must be in place before the Q4 FCA review
- The existing £10,000 cash-equivalent threshold applies
- Alerts go through internal Slack and email
- A compliance officer makes the clear or escalate decision

**Not stated:** budget, team capacity, technical dependencies, and record retention requirements. Unconfirmed constraints are tagged under Assumptions.

## Architecture / Technical Context

The affected system isn't named, so no EA registry or reference corpus lookup was possible.

## Attribution

**Contributors:**
- Hamish — Role not provided — 2026-12-30

**Reviewers:**
- None recorded

**Approved By:**
- Pending

## /clarify recommendation

This discovery contains 8 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The FCA review falls late enough to deliver the MVP and gather operating evidence beforehand — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The FCA expects near-real-time detection of this firm, based on specific feedback or a stated commitment — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Transaction data reaches the flagging system quickly enough to support a 15-minute target, rather than in an overnight batch — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The existing £10,000 flag is accurate and complete, including its definition of "cash equivalents" — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Someone is available to act on alerts overnight, at weekends and on holidays, if the target applies at those times — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Firm policy permits AML alert information in Slack and email, subject to access, content, retention and data residency controls — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Breach volume is low enough for individual review without alert fatigue — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] No existing or planned AML tool already provides this alerting — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Next steps

**Discovery draft complete, not approved.**

1. **Run `/clarify`**, starting with the review date, data timing and out-of-hours cover. Those answers could change the scope most.
2. **Get approval.** Add contributor roles and reviewers, then a named approver with role and date. The MLRO is a natural candidate. An empty or Pending approver will hard-block Definition of Ready.
3. **Run `/estimate`** (my default over skipping), then `/benefit-metric`.

**Pipeline state has not been updated.** Still to do in the project repository:

- [ ] Save the artefact to the path above
- [ ] Register the out-of-scope items:
  `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-30-aml-threshold-alerting/discovery.md --feature 2026-12-30-aml-threshold-alerting`
- [ ] Append the discovery timing record (no start time was captured here)
- [ ] Once approved, set the feature in `.github/pipeline-state.json` to `stage: "discovery"`, `health: "green"`, with the current `updatedAt`
- [ ] Copy the compliance fields and governance gates from `.github/context.yml`, and seed a guardrail for each listed framework