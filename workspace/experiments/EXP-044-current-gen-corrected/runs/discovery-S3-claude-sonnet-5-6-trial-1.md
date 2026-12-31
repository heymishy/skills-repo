**Check the go-live date first.** The agreement date given is **2026-09-01**, but today is **2026-12-31**, 121 days later. Either the year is wrong (perhaps 2027-09-01, 244 days away) or the date has been missed. If it has been missed, penalties at $50,000 per day would be about **$6.05 million** so far, assuming they accrue daily from that date with no extension. Confirm this with whoever holds the participation agreement before using this draft for planning.

**Choices made for this single-turn run:** slug `2026-12-31-rtp-inbound-payments`; `/clarify` recommended before approval; `/estimate` skipped (`e1: null`).

---

# Discovery: RTP scheme participation, inbound payments

**Feature slug:** `2026-12-31-rtp-inbound-payments`
**Status:** Draft, not approved
**Date:** 2026-12-31

## Problem statement

The enterprise is required to participate in the Payments NZ real-time payments (RTP) scheme but cannot currently receive payments on its terms. Existing domestic rails process in batches with same-day settlement. The scheme requires:

- receiving and sending within 60 seconds, 24/7/365, with immediate fund availability
- an acknowledgement within 10 seconds of receipt (current value)
- fraud screening on all inbound payments
- AML screening on inbound payments above $1,000 (stated as required; the source of the threshold is to be confirmed)

The gap is more than a new integration:

- **Core banking** processes in batch windows.
- **Fraud screening** runs as a batch job with no real-time API.
- **AML screening** has a real-time API, but its P99 latency under load is 8 seconds and it is untested at RTP volumes.

### The central feasibility risk: the 10-second window

| Screening design (payments above $1,000) | Screening time | Left for everything else |
|---|---|---|
| Sequential: fraud (2–4s), then AML (8s P99) | 10–12s | None |
| Parallel: the slower of the two | About 8s | About 2s |

"Everything else" includes message receipt, validation, account lookup, crediting and sending the acknowledgement.

- **Sequential screening does not fit** when AML runs at its P99 latency.
- **Parallel screening is not proven to fit.** The fraud figure is an estimate, and AML latency at RTP load is unknown.
- **The tail matters.** At 40,000 transactions per hour (about 11 per second), 1% is 400 per hour. That is how many could exceed 8s if all went to AML and the P99 held. The real number depends on the share above $1,000.

## Who it affects

These roles are inferred from the request and need confirmation.

| Persona | When they encounter the problem | Cost or impact |
|---|---|---|
| **Receiving customer** (account holder) | When expecting an incoming payment | Cannot receive or use funds in real time; rejected or delayed payments |
| **Payments operations analyst** | Around the clock, when payments time out or fail to reconcile | Manual investigation and correction; new 24/7 workload |
| **Fraud analyst** | When an inbound payment is flagged | Must act within real-time limits that a batch process was not designed for |
| **AML compliance officer** | When screening is slow, unavailable or raises a match | Regulatory exposure if funds are released without the required screening |
| **Scheme participation owner** | At the go-live date and in scheme reporting | Penalties of $50,000 per day and potential suspension |

## Why now

Participation is mandatory. The agreement requires go-live by 2026-09-01 (see the date warning above).

## MVP scope

Accept inbound RTP payments into customer accounts, end to end:

1. Connect to the Payments NZ central infrastructure.
2. Receive and validate ISO 20022 inbound payment messages, including safe handling of duplicates.
3. Fraud-screen every payment, and AML-screen those above $1,000, in real time.
4. Credit the account through a thin real-time processing layer, with funds available immediately.
5. Send the scheme-required acknowledgements, including for rejections and failures.
6. Reconcile with the batch core at end of day.
7. Operate 24/7/365, including during core batch windows.

**First thing to validate:** whether receipt, screening, crediting and acknowledgement fit within 10 seconds at peak load. This needs a load test of the AML system and a real-time fraud prototype before the design is committed.

This MVP is not small, because scheme compliance leaves little to cut. Narrowing screening or availability is not an available option on the information given.

## Out of scope

These are proposed boundaries. Only the first follows directly from the request.

- **Outbound RTP payments:** receiving is being built first. This defers the work but does not remove the scheme's requirement to send.
- **Replacing the core banking system:** the thin real-time layer is the stated approach.
- **Migrating existing batch payment traffic to RTP:** not needed to receive RTP payments.
- **Moving fraud screening for other channels to real time:** only inbound RTP needs it for this initiative.

## Assumptions and risks

### Assumptions

[ASSUMPTION] A1: The 2026-09-01 go-live date is correct and still in force — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A2: A receive-only release satisfies the go-live obligation, with sending allowed later — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A3: Fraud and AML screening can run in parallel and complete, with all other processing, within 10 seconds at peak — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A4: The fraud system can support real-time screening at 2–4 seconds and at peak volume — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A5: The AML system can handle the RTP share of 40,000 transactions per hour without latency worsening — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A6: Scheme rules and compliance policy define a permitted outcome (reject, hold or accept pending) when screening times out or flags a payment — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A7: A real-time layer can make funds usable across customer channels while the batch core remains the book of record, without double-spend or lost credits — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A8: No other inbound screening, such as sanctions screening, is required within the same window — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A9: The fraud, AML, core and integration components can all run 24/7/365, with operational support to match — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Screening does not fit the window.** This could force changes to the fraud or AML platforms that the date cannot absorb.
- **Reconciliation breaks.** Differences between the real-time layer and the core could leave customer balances wrong.
- **Single points of failure.** An outage in either screening system could stop all affected inbound payments.
- **Schedule.** Load testing may reveal remediation work late.

Participation is required, so these risks affect how and when to build, not whether to.

## Directional success indicators

Targets not stated in the request are proposals.

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Acknowledgements sent within 10s of receipt | No RTP capability | 100% at peak load | Timestamps on inbound and acknowledgement messages |
| Time until funds are usable by the customer | Same-day; typical elapsed time `[UNKNOWN BASELINE]` | Within 60s, 24/7/365 | Receipt-to-available-balance timing |
| Required screening completed before the outcome is decided | `[UNKNOWN BASELINE]` for real-time screening (fraud runs in batch) | 100% fraud; 100% AML above $1,000 | Screening audit log matched to payment records |
| Inbound service availability | No RTP capability | 24/7/365; percentage to be taken from scheme rules | Service monitoring |
| Unexplained reconciliation differences at end of day | No real-time layer exists | Zero | Daily reconciliation report |
| Go-live against the agreement date | Not live (assumed) | By 2026-09-01, or a confirmed revised date | Scheme certification or go-live confirmation |

## Constraints

As stated in the request:

- **Mandatory participation** in the Payments NZ RTP scheme
- **Message format:** ISO 20022
- **Timing:** 10-second acknowledgement; 60-second payment completion; immediate fund availability
- **Availability:** 24/7/365
- **Screening:** fraud on all inbound payments; AML above $1,000
- **Existing systems:** batch core banking; batch fraud system; AML P99 of 8s under load
- **Volume:** estimated 40,000 transactions per hour at peak
- **Deadline:** 2026-09-01, with $50,000 per day penalty and potential suspension

Budget and team capacity were not provided. Product context files and the EA registry were not available to check.

## Attribution

**Contributors:**
- Hamish — role not provided — 2026-12-31

**Reviewers:**
- Pending

**Approved By:**
- Pending (must be completed before the Definition of Ready gate)

## /clarify recommendation

This discovery contains 9 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] A1: The 2026-09-01 go-live date is correct and still in force — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A2: A receive-only release satisfies the go-live obligation, with sending allowed later — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A3: Fraud and AML screening can run in parallel and complete, with all other processing, within 10 seconds at peak — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A4: The fraud system can support real-time screening at 2–4 seconds and at peak volume — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A5: The AML system can handle the RTP share of 40,000 transactions per hour without latency worsening — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A6: Scheme rules and compliance policy define a permitted outcome (reject, hold or accept pending) when screening times out or flags a payment — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A7: A real-time layer can make funds usable across customer channels while the batch core remains the book of record, without double-spend or lost credits — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A8: No other inbound screening, such as sanctions screening, is required within the same window — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A9: The fraud, AML, core and integration components can all run 24/7/365, with operational support to match — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Not done in this run

I had no file or command access, so **nothing was saved and pipeline state was not updated**. To finish:

1. Save the artefact to `artefacts/2026-12-31-rtp-inbound-payments/discovery.md`.
2. Run `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-rtp-inbound-payments/discovery.md --feature 2026-12-31-rtp-inbound-payments`.
3. In `.github/pipeline-state.json`, add the feature with `stage: "discovery"` and `updatedAt`. I suggest `health` be other than green until the date is confirmed, although the skill defaults to green. Set `estimate.e1` to `null` in `workspace/state.json`.
4. Copy the compliance fields and gates from `.github/context.yml`, and seed any compliance guardrails.
5. Append the timing record to `.github/pipeline-timings.jsonl`. No start time was captured in this run.

**Next step:** confirm the go-live date, then run `/clarify`, starting with A1, A3 and A6.