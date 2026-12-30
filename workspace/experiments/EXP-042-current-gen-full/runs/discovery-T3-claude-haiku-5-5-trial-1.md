# Discovery: Real-Time AML Threshold Breach Alerting

*I have no file-write access in this run, so this artefact is inline. Save it to `artefacts/2026-12-31-aml-threshold-alerting/discovery.md`.*

**Status:** Draft, pending approval
**Feature slug:** `2026-12-31-aml-threshold-alerting` (proposed; confirm before saving)

---

## Problem statement

Transactions in cash equivalents above £10,000 are flagged by the existing system, but no real-time alert is raised. Compliance officers review a report manually each morning. Over the last 90 days, two threshold breaches went undetected for 18+ hours. The FCA expects near-real-time detection, and the current process falls short of that.

The problem is detection latency. The flagging logic exists; the delivery of the flag to a person who can act on it does not.

**Source:** operator input. [Grounded in: operator input]

---

## Personas

**Compliance officer (primary).** Reviews flagged transactions, then clears or escalates them. Currently learns of a breach only at the next morning's manual report, so a breach can sit for 18+ hours before anyone sees it.

**MLRO (Money Laundering Reporting Officer).** Accountable for filing SARs (Suspicious Activity Reports) and for the firm's AML framework. Needs confidence that escalations reach them promptly and that the detection timeline is defensible to the FCA.

**Risk team.** Carries the exposure while a breach is undetected. Needs visibility of open, unreviewed breaches and their age.

---

## Why now

The FCA review is scheduled for Q4. The firm needs demonstrable near-real-time monitoring in place before then. Two undetected breaches in 90 days are already on record and would likely be examined.

---

## MVP scope

Real-time alerting to the compliance team when a cash-equivalent transaction exceeds £10,000:

- Alert raised within the detection pipeline when the threshold is breached (not on the next batch or report).
- Delivered to a restricted compliance channel (Slack) and by email to a named compliance distribution list.
- Each alert records the transaction reference, the breach timestamp, the alert timestamp, and the recipient.
- A compliance officer can mark each alert as cleared or escalated, and the decision is logged with the officer's identity and time.
- Open alerts older than a set age are visible to the MLRO and risk team.

**Deferred within MVP:** Escalation routing rules beyond a single queue. Retrospective re-scanning of historical transactions.

---

## Out of scope

1. **Automated blocking or freezing of transactions.** Holding customer funds is a material business and customer decision that needs its own design, legal review, and sign-off. Alerting comes first.
2. **Automated SAR generation or filing.** The MLRO's judgement on whether to file must remain human. Automating it would change the control framework and needs separate approval.
3. **Replacement or re-platforming of the transaction monitoring system.** The MVP adds alert delivery on top of the existing threshold logic.
4. **Customer-facing notifications.** Any customer contact about a flagged transaction creates tipping-off risk and is outside this initiative.
5. **Non-cash transaction monitoring and customer risk scoring.** Both are separate AML control enhancements.

---

## Assumptions and risks

**Regulatory and control assumptions**

- [ASSUMPTION] The £10,000 threshold is a firm-set internal control, not a single statutory monitoring requirement, and it is the correct threshold for cash equivalents. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The FCA's expectation of near-real-time detection is documented in a supervisory communication or firm policy the firm can cite. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Under the firm's current AML policy, an 18-hour detection lag is a control failure that must be reported or remediated. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The two near-misses were breaches that a compliance officer would have needed to review, and they are not already recorded as resolved through another route. Unconfirmed, requires /clarify before scope is locked.

**Tipping-off and confidentiality risk**

- [ASSUMPTION] Posting alert details to Slack and email is permitted under the firm's data handling and tipping-off controls, and access can be restricted to named compliance staff. Unconfirmed, requires /clarify before scope is locked.
  - *Risk:* Under POCA 2002, disclosing that a SAR is being considered or filed to an unauthorised person can be an offence. A broad Slack channel or a shared mailbox could breach this. Alert content must be minimal, and recipient lists must be tightly controlled.

**Technical and data assumptions**

- [ASSUMPTION] The existing detection logic can emit an event or trigger at the point of breach without a batch dependency. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Internal Slack and email are permitted channels for this data, including retention and data residency requirements. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The firm's data residency obligations are satisfied by the current Slack and email tenancy. Unconfirmed, requires /clarify before scope is locked.

**Scope and delivery risks**

- *Alert fatigue:* If the threshold generates high volume, compliance officers may start ignoring alerts. Volume must be measured before go-live.
- *Audit trail gaps:* Alerts sent through Slack or email are not, by default, a regulator-grade audit record. The alert log must be the system of record.
- *Dependency on the Q4 timeline:* Delivery must complete with enough time to evidence it to the FCA.

---

## Success indicators

**Primary: breach detection latency**
- **Baseline:** 18+ hours from breach to human awareness (observed in two cases in the last 90 days; sample is small).
- **Target:** Under 15 minutes from breach timestamp to alert delivered to a compliance officer.
- **Measured via:** Timestamp difference between the transaction breach event and the alert delivery record in the alert log.

**Secondary: review completion**
- **Baseline:** [UNKNOWN BASELINE]. Current time from alert to disposition does not exist because alerts are not raised in real time.
- **Target:** Direction only at this stage. Every alert reaches a cleared or escalated disposition within an agreed SLA, to be set by the MLRO.
- **Measured via:** Disposition timestamps in the alert log.

**Secondary: alert integrity**
- **Baseline:** [UNKNOWN BASELINE]. No alert log exists today.
- **Target:** 100% of threshold breaches generate an alert record. Verified by reconciling the breach log against the alert log.
- **Measured via:** Monthly reconciliation between the detection output and the alert log.

Quantitative targets and SLAs belong to /benefit-metric.

---

## Constraints

- **Regulatory:** FCA AML supervision expectations. Named in the input as a Q4 review driver. POCA 2002 tipping-off provisions apply to alert content and distribution. Exact applicable rules to be confirmed with the MLRO. [ASSUMPTION] Confirmed source for the near-real-time expectation (see above).
- **Timeline:** Operational before the Q4 FCA review.
- **Data handling:** Alert content must be minimal. Recipient lists must be restricted. [ASSUMPTION] Slack and email are approved for this data (see above).
- **Governance:** The MLRO must approve alert routing and the escalation process.

---

## /clarify recommendation

This discovery contains **9 unconfirmed assumptions** that affect scope, delivery channel, and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

1. The £10,000 threshold is a firm-set internal control, not a statutory monitoring requirement, and is the correct threshold for cash equivalents.
2. The FCA's near-real-time expectation is documented in a citable supervisory communication or firm policy.
3. An 18-hour detection lag is a control failure under current AML policy.
4. The two near-misses were breaches requiring compliance review, not already resolved another way.
5. Posting alert details to Slack and email is permitted under data handling and tipping-off controls, with access restricted to named staff.
6. The existing detection logic can emit an event at the point of breach without batch dependency.
7. Internal Slack and email are permitted channels for this data, including retention and residency.
8. The firm's data residency obligations are satisfied by the current Slack and email tenancy.
9. The Q4 FCA review timeline is fixed, and delivery can be evidenced before it.

These must be confirmed or refuted before scope is locked. The tipping-off question (item 5) should be resolved first, because it constrains the alert design.

---

## Attribution

**Contributors:**
- *Not provided in this run. Operator to supply names and roles.*

**Reviewers:**
- Pending

**Approved By:**
- Pending

---

## Quality checks

- Problem statement describes a problem, not a solution. ✔
- MVP is bounded to a single threshold, single alert path, and single disposition flow. ✔
- Out of scope has 5 items with reasons. ✔
- Success indicators are observable and include baseline, target, and measurement method. ✔
- Assumptions are marked as unconfirmed uncertainties, not facts. ✔
- No implementation detail (no technology choices or architecture). ✔ *(Slack and email are channels named in the input, not design decisions.)*

---

## Next steps and pipeline state

1. **Run `/clarify`** (recommended option 1). This is required before `/benefit-metric`, because the tipping-off and threshold assumptions affect scope.
2. **Collect attribution.** Contributors, reviewers, and the named approver are needed before the status can be set to Approved. A non-engineering approver is expected, probably the MLRO.
3. **Estimate (E1): skipped.** `/estimate` could not be run in this session, so `workspace/state.json` should record `"e1": null`.
4. **Deferred-item registration not run.** The five Out of Scope items should be registered with `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-aml-threshold-alerting/discovery.md --feature 2026-12-31-aml-threshold-alerting` once the file is saved.
5. **Pipeline state not written.** This run cannot update `.github/pipeline-state.json`. Set `stage: "discovery"`, `health: "green"`, and the compliance bridge fields (`regulated`, `complianceProfile`, `complianceFrameworks`, `sensitiveDataCategories`) from `.github/context.yml` when saving.