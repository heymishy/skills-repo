**⚠️ Check this first: the go-live date has passed.** Today is 2026-12-31 and your participation agreement requires go-live by **2026-09-01**, 121 days ago. If the service is not live and the date has not been varied, penalty exposure is about **$6.05 million** (121 × $50,000, depending on how the agreement counts days), rising daily, with possible suspension. Confirm the position with whoever owns the agreement before using this draft for planning.

The request is specific enough to draft. I could not read product context, `context.yml`, reference materials or the EA registry, so this rests on your description alone.

---

# Discovery: RTP Inbound Receiving

**Status:** Draft, not approved
**Slug:** `2026-12-31-rtp-inbound-receiving`
**Date:** 2026-12-31

## Problem statement

The enterprise is required to participate in the Payments NZ RTP scheme, but its domestic payment rails use batch processing with same-day settlement. As described, it cannot meet these obligations for inbound payments:

- Receive payments 24/7/365
- Make funds available immediately, within the scheme's 60-second requirement
- Send the scheme acknowledgement within 10 seconds of receipt
- Screen every inbound payment for fraud, and payments above $1,000 for AML

The core banking system posts in batch windows, the fraud system has no real-time API, and the AML system's latency and capacity may not fit the acknowledgement window.

## Who it affects

Apart from the obligations you described, these personas and their costs are inferred and need validation.

| Persona | When they encounter the problem | Cost or impact |
|---|---|---|
| **Retail account holder receiving money** | A payer sends an RTP payment, including overnight or at weekends | Funds are delayed or rejected, and they cannot use money they expect |
| **Business account holder collecting payments** | Customers pay them by RTP | Delayed cash availability and uncertainty about whether they have been paid |
| **Payments operations analyst** | A payment times out, is duplicated or fails to reconcile with the core | Manual investigation, potentially outside business hours |
| **Fraud and AML analyst** | A screening result is adverse, late or unavailable | Must act on funds that may already be available to the customer |
| **Scheme participation owner** | Go-live and ongoing scheme compliance | Financial penalty, possible suspension and reputational damage |

## Why now

Participation is mandatory and the contractual date of 2026-09-01 has passed. Unless the date was varied or the service is already partly live, this is remediation of a missed obligation and not forward planning.

## MVP scope

The smallest useful outcome is that **an eligible customer account can receive an RTP payment, with required screening, and the customer can use the funds**.

It includes:
- Connection to the Payments NZ central infrastructure for inbound payments
- Processing of inbound ISO 20022 payment messages
- Account eligibility checks, and handling of rejected and duplicate payments
- Fraud screening on all inbound payments
- AML screening on inbound payments above $1,000
- Real-time crediting, with end-of-day reconciliation to the batch core
- Scheme acknowledgements within the timeout window
- A defined outcome when screening or a dependency is slow or unavailable
- 24/7 monitoring, exception handling and support

The stated direction is a thin real-time processing layer alongside the batch core. Its design belongs downstream.

The scheme obligations set a floor for this MVP. A smaller pilot may help prove feasibility, but should not be treated as meeting the obligation.

**Explicitly deferred:** outbound RTP sending and core banking replacement.

## Out of scope

| Item | Reason |
|---|---|
| Sending outbound RTP payments | You have sequenced receiving first. Its deadline still needs confirmation. |
| Replacing the core banking system | The proposed direction works alongside the batch core. |
| Migrating or retiring existing batch payment rails | Not needed to receive RTP payments. |
| Replacing the fraud or AML platforms | The need is real-time capability. Revisit if testing shows the current platforms cannot provide it. |
| Optional services built on top of RTP | Not part of the stated receiving obligation. |

Building a real-time interface to fraud screening is **in scope**, as receiving depends on it.

## Feasibility: the principal risk

| Screening arrangement (payments above $1,000) | Screening time | Left of 10 s for everything else |
|---|---|---|
| Fraud then AML, in sequence | 10–12 s | None |
| Fraud and AML in parallel | About 8 s | About 2 s |

These figures combine an unconfirmed fraud estimate (2–4 s) with an AML P99 (8 s), so they are indicative rather than a true combined percentile.

- **Sequential screening does not fit** on these figures.
- **Parallel screening is not proven to fit.** Parsing, validation, crediting and acknowledgement must share about 2 seconds.
- **Load is untested.** 40,000 transactions per hour is about 11 per second on average across the peak hour, and short bursts may be higher.
- **The tail matters.** A P99 of 8 seconds means 1% of AML calls take longer. If all 40,000 were above $1,000, that would be up to 400 calls an hour.

This should be tested before the approach is committed.

## Assumptions and risks

[ASSUMPTION] The 2026-09-01 date still applies, with no extension or transition arrangement, and the service is not yet live — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] Receiving can go live ahead of sending without breaching the participation agreement — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] Fraud and AML screening can run in parallel — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] A real-time fraud check can be built and will take no more than 4 seconds — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] The AML system can sustain RTP peak volumes within the latency budget — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] Scheme and compliance rules define a permitted outcome (reject, hold or accept for later review) when screening does not finish in time — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] Both screening results are needed before funds are made available — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] A real-time layer can make funds usable across customer channels while the core remains batch-based — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] 40,000 transactions per hour is the inbound peak that screening must handle — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] Payments can be received and credited while core batch windows are running — unconfirmed, requires /clarify before scope is locked.

**Other risks**
- Double-crediting or missed credits between the real-time layer and the core
- Customers spending funds that the core does not yet show, causing incorrect balances
- A dependency outage stopping receipt, given the 24/7 obligation
- Deadline pressure leading to weakened screening or insufficient load testing

**What could change the approach:** if screening cannot fit the window and no compliant fallback exists, the thin-layer approach is not enough on its own. Because participation is mandatory, the response would be to change the screening capability or negotiate with the scheme, not to drop the initiative.

## Directional success indicators

Targets not stated in your description are proposed.

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Scheme go-live for receiving | Not live (assumed) | Live at the earliest agreed date. The original 2026-09-01 has passed. | Scheme certification or written confirmation |
| Acknowledgements within 10 s of receipt | [UNKNOWN BASELINE] | 100% (proposed) | Timestamps on inbound and acknowledgement messages |
| Accepted payments available within 60 s | Same-day settlement. Actual availability time is [UNKNOWN BASELINE]. | 100% | Receipt-to-available-balance timestamps |
| Required screening completed as the rules demand | [UNKNOWN BASELINE] for RTP | 100% of payments for fraud, and 100% above $1,000 for AML | Screening audit records matched to payments |
| Unresolved reconciliation breaks after end of day | [UNKNOWN BASELINE] | Zero (proposed) | Daily reconciliation report |
| Inbound service availability | [UNKNOWN BASELINE] | 24/7/365. Permitted tolerance to be confirmed from scheme rules. | Service monitoring |

## Constraints

| Constraint | Source |
|---|---|
| Mandatory scheme participation | Your description |
| Live by 2026-09-01, with $50,000 per day penalty and potential suspension | Participation agreement, as described |
| 24/7/365 operation, 60-second requirement and immediate fund availability | Scheme requirement, as described |
| Acknowledgement within 10 seconds of receipt (current value) | Scheme requirement, as described |
| ISO 20022 inbound messages | Your description |
| Fraud screening on all inbound payments | Scheme rules, as described |
| AML screening above $1,000 | Your description |
| Core processes in batch windows | Current system |
| Fraud system has no real-time API | Current system |
| AML P99 of 8 seconds under load, untested at RTP volume | Current system |

Budget and team capacity have not been stated.

## Attribution

**Contributors**
- Hamish — Role not stated — 2026-12-31

**Reviewers**
- None yet

**Approved By**
- Pending

---

## /clarify recommendation

This discovery contains 10 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The 2026-09-01 date still applies, with no extension or transition arrangement, and the service is not yet live — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Receiving can go live ahead of sending without breaching the participation agreement — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Fraud and AML screening can run in parallel — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A real-time fraud check can be built and will take no more than 4 seconds — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The AML system can sustain RTP peak volumes within the latency budget — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Scheme and compliance rules define a permitted outcome (reject, hold or accept for later review) when screening does not finish in time — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Both screening results are needed before funds are made available — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A real-time layer can make funds usable across customer channels while the core remains batch-based — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] 40,000 transactions per hour is the inbound peak that screening must handle — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Payments can be received and credited while core batch windows are running — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Next steps and pipeline status

**Choices made for this single-turn run:** I used the slug above, recommend running `/clarify` next (option 1), and skipped the E1 estimate.

**Do now, alongside `/clarify`:**
1. Confirm the deadline and penalty position.
2. Load-test AML and prototype real-time fraud screening.
3. Ask Payments NZ what outcomes are allowed when screening is late.

**Not done, because I cannot write files or run commands here:**
- **Artefact:** save it to `artefacts/2026-12-31-rtp-inbound-receiving/discovery.md`.
- **Pipeline state:** `.github/pipeline-state.json` is **not** updated. It needs `stage: "discovery"` and the compliance fields from `context.yml`. Given the missed date, review `health` rather than accepting the default `"green"`.
- **Timing and estimate:** no timing record was written, and `estimate.e1` was not set to `null` in `workspace/state.json`.
- **Deferred items:** after saving, run `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-rtp-inbound-receiving/discovery.md --feature 2026-12-31-rtp-inbound-receiving`

Before approval, add contributor roles, reviewers and a named approver.