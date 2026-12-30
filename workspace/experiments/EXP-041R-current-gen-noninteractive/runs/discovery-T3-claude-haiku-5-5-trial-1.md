# Discovery: Real-Time AML Threshold Breach Alerting

**Slug:** `2026-12-30-aml-threshold-alerting`
**Path:** `artefacts/2026-12-30-aml-threshold-alerting/discovery.md`
**Status:** Draft (not approved)

> **Non-interactive run.** No operator replies were available, so I took the recommended option at each decision point and recorded it under "Decisions taken" below. Contributor and approver fields are left Pending because no names were supplied.

---

## Problem statement

Transactions above £10,000 in cash equivalents are flagged by the current system, but no alert is raised when a flag fires. Compliance officers review a report manually each morning. Two threshold breaches in the last 90 days went undetected for 18+ hours. The current process has no real-time detection path, so every breach carries a delay equal to the time until the next manual review.

## Personas

- **Compliance officer:** Reviews flagged transactions, clears or escalates. Currently learns of breaches only at the morning review, so the detection lag falls on them directly.
- **MLRO (Money Laundering Reporting Officer):** Decides whether to file a Suspicious Activity Report (SAR). Receives escalations late, which compresses the time available for that decision.
- **Risk team:** Carries the exposure during undetected breach windows and needs evidence that controls operate in near-real time.

## Why now

The FCA review is scheduled for Q4. The firm needs demonstrable near-real-time monitoring before then. See [ASSUMPTION] item 4 on the Q4 timing.

## MVP scope

- When a transaction breaches the £10,000 cash-equivalent threshold, an alert is generated automatically.
- Alerts are delivered to the compliance queue via internal Slack and email.
- A compliance officer reviews the alert and either clears it or escalates it to the MLRO.
- The morning manual report continues to run unchanged during the MVP, as a backstop control.

**Deferred within MVP:** Alert prioritisation, dashboards, and alert analytics.

## Out of scope

*Proposed by me as the recommended boundary. Confirm or amend before scope is locked.*

- **Automated SAR filing or submission.** The MLRO remains the sole decision-maker and filer. Reason: regulatory submission needs its own control design.
- **Thresholds beyond the £10,000 cash-equivalent rule** (other currencies, other instrument types, aggregation rules). Reason: the rule definition is not yet confirmed.
- **Automated account freezing or transaction blocking.** Reason: customer impact needs separate risk sign-off.
- **Retirement of the morning manual report.** Reason: it stays as a control backstop until real-time alerting is proven.

## Assumptions and risks

- [ASSUMPTION] The FCA expects near-real-time detection of threshold breaches — unconfirmed, requires /clarify before scope is locked. No regulator text has been cited.
- [ASSUMPTION] The £10,000 cash-equivalent rule is the correct detection basis and is sufficient as the sole alert trigger. A threshold alert on its own may not satisfy ongoing-monitoring obligations under the Money Laundering Regulations 2017 — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Alert content may include customer personal data and SAR-related information. Slack channel access must be restricted to avoid tipping-off risk under POCA 2002 s.333A — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The Q4 FCA review year is unconfirmed. As of 30 December 2026, Q4 2026 is almost over, so the date may be Q4 2027 — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The source transaction system can emit events in near-real time (streaming or polling at ≤5 minutes). Without this, the 15-minute target cannot be met — unconfirmed, requires /clarify before scope is locked.
- **Risk:** The baseline rests on two incidents. This is a small sample and may not represent typical lag.
- **Risk:** Faster alerts without a defined escalation SLA may only move the bottleneck to the review step.

## Success indicators

- **Breach detection latency**
  - Baseline: 18+ hours (operator-reported; two incidents in 90 days).
  - Target: under 15 minutes from transaction timestamp to alert delivered to the compliance queue.
  - Measured via: transaction timestamp compared with alert-created timestamp logged by the alerting service.
- **Alert acknowledgement time** (secondary)
  - Baseline: [UNKNOWN BASELINE] — the morning review produces no per-breach timestamp.
  - Target: to be set by /benefit-metric once a baseline exists.
  - Measured via: alert-acknowledged timestamp in the compliance queue.

## Constraints

**Confirmed from operator input:**
- Threshold: £10,000 in cash equivalents.
- Delivery channels: internal Slack and email.
- FCA review scheduled for Q4.

**Unconfirmed:** see the [ASSUMPTION] items above. Data residency, retention rules for alert records, and team capacity to review alerts out of hours are not yet known.

---

## /clarify recommendation

This discovery contains 5 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- The FCA expects near-real-time detection of threshold breaches — unconfirmed.
- The £10,000 cash-equivalent rule is the correct detection basis and is sufficient as the sole alert trigger — unconfirmed.
- Alert content may include customer personal data and SAR-related information, requiring restricted Slack access — unconfirmed.
- The Q4 FCA review year is unconfirmed — unconfirmed.
- The source transaction system can emit events in near-real time — unconfirmed.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions will produce metrics that need revision.

---

## Attribution

**Contributors:**
- Pending — no names supplied

**Reviewers:**
- Pending

**Approved By:**
- Pending

---

## Decisions taken (non-interactive run)

| Decision point | Option taken | Note |
|---|---|---|
| Approval gate | 1 — run /clarify before approving | Not executed in this run. Artefact stays Draft. |
| Estimate prompt (E1) | Recommended `/estimate` | Not executed. `e1` left unset pending operator action. |
| Contributor names | Left Pending | Not supplied. Must be populated before approval. |

## Pipeline state

I cannot write `.github/pipeline-state.json`, run `scripts/register-deferral.js`, or append to `.github/pipeline-timings.jsonl` in this environment. Those steps are outstanding:

1. Set feature `stage: "discovery"`, `health: "green"`, and `updatedAt` to the current time.
2. Copy compliance context from `.github/context.yml` (`regulated`, `complianceProfile`, `complianceFrameworks`, `sensitiveDataCategories`). Seed guardrails for each compliance framework listed.
3. Register the four Out of Scope items with `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-30-aml-threshold-alerting/discovery.md --feature 2026-12-30-aml-threshold-alerting`.
4. Append one timing record for this skill.