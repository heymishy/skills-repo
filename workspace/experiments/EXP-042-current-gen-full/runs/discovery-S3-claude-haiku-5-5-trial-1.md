# Discovery: Real-Time Payments (RTP) Inbound Receiving

**Status:** Draft, not approved
**Feature slug:** `2026-12-31-rtp-inbound-receiving`
**Artefact path:** `artefacts/2026-12-31-rtp-inbound-receiving/discovery.md`

> **Run notes (non-interactive):** Feature slug, MVP scope, and the /clarify option were chosen by the skill's recommended default. I have no file-write tools in this run, so the artefact and state updates below are output for you to save. No contributor or approver names were supplied, so those fields are Pending.

---

## Critical flag: the scheme go-live date has passed

The scheme participation agreement requires go-live by **2026-09-01**. Today is **2026-12-31**, 122 days later. Before any further scoping, confirm:

1. Whether the enterprise is already in breach, or whether an extension or waiver was agreed.
2. The exact penalty clause. If $50,000/day has accrued continuously from 1 September, exposure is about **$6.1M** (122 days × $50,000). The actual figure depends on the contract's start date, grace periods, and whether the penalty is capped.
3. The scheme's current position on suspension risk.

I have not locked scope on the assumption of a live date. Every timeline in this artefact is relative until a new go-live date is confirmed in writing.

---

## Problem statement

The enterprise must receive inbound RTP payments from the Payments NZ central infrastructure. Its current domestic rails are batch-based with same-day settlement. The scheme requires:

- Receipt and acknowledgement of inbound payments within **10 seconds** of receipt.
- Availability **24/7/365**.
- **Immediate fund availability** on credit.
- **Fraud screening** on all inbound payments.
- **AML screening** on inbound payments above **$1,000**.

Three constraints currently conflict:

1. **Latency budget.** Fraud adds an estimated 2–4 seconds, and the AML system has a P99 of 8 seconds under load. Run sequentially, that is 10–12 seconds before ISO 20022 parsing, ledger posting, or network hops. Even if fraud and AML run in parallel, the AML P99 alone is 8 seconds, leaving roughly 2 seconds for everything else. The 10-second window is not achievable with the current AML system at its P99.
2. **Throughput.** The AML system has not been load-tested at the estimated 40,000 transactions/hour at peak (about 11 TPS). The fraud system has no real-time API.
3. **Ledger model.** The core banking system is batch. Immediate crediting requires a thin real-time layer that reconciles with the batch core at end of day. This layer effectively becomes a second source of truth for in-flight balances.

**Cost if unresolved:** Scheme non-compliance, penalties, suspension, and customers who are not credited in time.

---

## Personas

**1. SME account holder (receiving party)**
- **Role:** Business customer expecting a same-minute payment from a counterparty.
- **Encounters the problem:** When a payment from a counterparty is delayed, rejected, or shows as unavailable.
- **Cost:** Failed supplier payments, late payroll, and loss of trust in the enterprise's real-time offering.

**2. Payments operations analyst**
- **Role:** Monitors inbound RTP flow and reconciles the real-time layer with the batch core.
- **Encounters the problem:** At end-of-day reconciliation, and when acknowledgements time out.
- **Cost:** Manual investigation of unreconciled items and reportable scheme exceptions.

**3. Financial crime (AML) analyst**
- **Role:** Reviews alerts on inbound payments above $1,000.
- **Encounters the problem:** When alert volume or screening latency forces a choice between blocking payments and missing screening obligations.
- **Cost:** Regulatory exposure if screening is skipped or delayed.

**4. Head of Payments / scheme compliance owner**
- **Role:** Accountable for the scheme participation agreement and the go-live date.
- **Encounters the problem:** When the go-live date is missed or the design cannot meet scheme rules.
- **Cost:** Financial penalties and possible suspension from the scheme.

---

## Why now

The scheme deadline (2026-09-01) has already passed. The trigger is no longer a future date but an active compliance and financial exposure. Any further delay increases the penalty and suspension risk.

---

## MVP scope

**Receive-only, single customer account type.** The MVP covers:

- Accepting inbound RTP payment messages from the Payments NZ central infrastructure in ISO 20022 format.
- Running fraud screening on every inbound payment.
- Running AML screening on inbound payments above $1,000, subject to the latency decision in the Constraints section.
- Sending the scheme-required acknowledgement within the timeout window.
- Crediting eligible customer accounts through a thin real-time layer.
- Reconciling real-time credits with the batch core at end of day.

**Explicitly deferred within MVP:** Customer-facing notification redesign. Only statement-line visibility is in scope.

---

## Out of scope

1. **Outbound RTP payments.** Sending is a separate scheme obligation with separate acknowledgement and recall rules. Including it would double the design surface before receiving is proven.
2. **Replacement of the batch core or the AML system.** A replacement cannot be delivered by the deadline. The MVP works around both systems through a bridge layer.
3. **Request-to-pay and recall/return flows.** These are scheme features beyond the receiving requirement and need their own discovery.
4. **Multi-currency and non-NZD accounts.** The scheme and the current product scope are NZD only.
5. **Full real-time migration of the fraud system.** The MVP requires a real-time interface to the fraud system but not a rebuild of its models.

---

## Assumptions and risks

- **[ASSUMPTION]** The scheme rules require fraud screening to complete before the acknowledgement is sent — unconfirmed, requires /clarify before scope is locked.
- **[ASSUMPTION]** AML screening for inbound payments above $1,000 must complete before funds are made available — unconfirmed, requires /clarify before scope is locked. If the scheme permits asynchronous AML with a defined hold window, the latency problem changes materially.
- **[ASSUMPTION]** The 10-second acknowledgement window is measured from receipt at the enterprise edge, not from the central infrastructure's send time — unconfirmed, requires /clarify before scope is locked.
- **[ASSUMPTION]** 40,000 transactions/hour is a sustained peak, not a burst figure — unconfirmed, requires /clarify before scope is locked.
- **[ASSUMPTION]** A real-time wrapper around the batch fraud system can respond in 2–4 seconds at peak — unconfirmed, requires /clarify before scope is locked.
- **[ASSUMPTION]** The penalty clause runs from 2026-09-01 and has not been waived or extended — unconfirmed, requires /clarify before scope is locked.
- **[ASSUMPTION]** NZ AML/CFT obligations apply to inbound RTP payments in the same way as existing rails — unconfirmed, requires /clarify before scope is locked.
- **[ASSUMPTION]** The core banking system can accept real-time-posted entries and reconcile them end of day without changing the ledger of record — unconfirmed, requires /clarify before scope is locked.

**Risks:**
- The AML P99 breaches the acknowledgement window on a material share of transactions above $1,000. At P99, 1% of a 40,000/hour peak is about 400 breaches per hour if every transaction exceeds $1,000. The true figure depends on the share above the threshold.
- Immediate availability combined with a batch reconciliation creates a window where the real-time and batch balances diverge.
- Fraud and AML screening may need to run in parallel to fit the window, which requires both systems to be available at 24/7 peak.

---

## Success indicators

**1. Acknowledgement within the scheme window**
- **Baseline:** Not applicable (not built).
- **Target:** End-to-end acknowledgement at P99 ≤ 8 seconds under peak load, leaving margin inside the 10-second window.
- **Measured via:** Load test at 11+ TPS sustained, plus production latency telemetry per message.

**2. AML latency at RTP volume**
- **Baseline:** [UNKNOWN BASELINE] — the AML system has not been load-tested at RTP volume.
- **Target:** AML P99 within the latency budget agreed in the design phase.
- **Measured via:** Dedicated load test against the AML API at sustained and burst volumes.

**3. Scheme go-live date**
- **Baseline:** 2026-09-01 missed.
- **Target:** A new go-live date confirmed in writing by the scheme and the enterprise's compliance owner.
- **Measured via:** Signed scheme correspondence.

**4. Real-time to batch reconciliation**
- **Baseline:** Not applicable.
- **Target:** Zero unexplained differences between real-time credits and the batch core at end of day, above a threshold agreed with operations.
- **Measured via:** Daily reconciliation report.

---

## Constraints

- **Scheme deadline:** Go-live by 2026-09-01 is past. A penalty of $50,000/day applies per the agreement (clause terms unconfirmed).
- **Acknowledgement window:** 10 seconds from receipt.
- **Availability:** 24/7/365.
- **Fund availability:** Immediate on credit.
- **AML threshold:** Screening required above $1,000.
- **Message format:** ISO 20022.
- **Core banking:** Batch processing with batch windows; the real-time layer must reconcile with it.
- **Estimated peak volume:** 40,000 transactions/hour, not yet load-tested.

---

## Latency decision (required before design)

Choose one before design begins:

1. **Parallel screening with a time budget.** Run fraud and AML in parallel and set a hard timeout. Requires confirmation that the scheme accepts a timeout-driven decision.
2. **Asynchronous AML with hold-and-release.** Credit provisionally and hold for AML review. Requires confirmation that the scheme permits this.
3. **Accelerated AML.** Negotiate an SLA or optimisation with the AML vendor. Does not resolve the current P99 without evidence.

**Recommended option: 1, conditional on scheme confirmation.** It keeps the immediate-availability requirement and is the most testable within the time remaining. Option 2 is the fallback if the scheme permits it.

---

## Attribution

**Contributors:**
- Pending — operator to supply names and roles

**Reviewers:**
- Pending

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains **8 unconfirmed assumptions** that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- Scheme rules require fraud screening to complete before the acknowledgement is sent.
- AML screening above $1,000 must complete before funds are made available.
- The 10-second window is measured from receipt at the enterprise edge.
- 40,000 transactions/hour is a sustained peak, not a burst.
- A real-time wrapper around the batch fraud system responds in 2–4 seconds at peak.
- The penalty clause runs from 2026-09-01 and has not been waived or extended.
- NZ AML/CFT obligations apply to inbound RTP payments as they do to existing rails.
- The core banking system can reconcile real-time entries end of day without changing the ledger of record.

These must be confirmed or refuted before scope can be locked. Running `/benefit-metric` on unresolved assumptions will produce metrics that need revision.

---

## Approval gate

**Chosen option: 1 — run /clarify before approval.** The recommended path is selected because the go-live date, the penalty clause, and the scheme rules on AML timing all change scope.

**Before approval, confirm:**
- Out of scope has 5 items with reasons.
- Each assumption is a genuine uncertainty.
- Success indicators are observable.

Status remains **Draft** until a named approver signs off.

---

## Estimate prompt (E1)

**Not run in this session.** Recommended: run `/estimate` before `/benefit-metric`. Without an estimate, the normalisation model has no Phase 1 baseline for this feature.

---

## State update (output for saving)

I could not write `.github/pipeline-state.json` or the timing log in this run. Save this entry to the project repository:

```json
{
  "slug": "2026-12-31-rtp-inbound-receiving",
  "stage": "discovery",
  "health": "red",
  "updatedAt": "2026-12-31",
  "regulated": true,
  "complianceProfile": "regulated",
  "complianceFrameworks": [],
  "sensitiveDataCategories": [],
  "e1": null,
  "notes": "Scheme go-live date 2026-09-01 has passed. Artefact Draft. Requires /clarify before /benefit-metric."
}
```

`complianceFrameworks` and `sensitiveDataCategories` are empty because `.github/context.yml` was not provided. Populate them from that file before saving.