# Discovery: Inbound real-time payments (RTP receive)

**Two issues need answers before approval:**

1. **The go-live date has passed.** The brief says 2026-09-01; today is 2026-12-31. If the date is right and nothing has been renegotiated, penalties could be about **$6.05M** (121 days × $50,000), with suspension possible. If it's a typo or has been extended, the plan changes completely.
2. **The brief's own figures don't fit the 10-second window if screening runs in sequence.** Fraud (2–4s) plus AML at P99 (8s) is **10–12s** before parsing, crediting or acknowledgement.

I had no file access in this run, so **nothing has been saved** and I couldn't check product context, reference materials or the EA registry.

---

**Feature slug:** `2026-12-31-rtp-inbound-payments` (my choice)
**Intended path:** `artefacts/2026-12-31-rtp-inbound-payments/discovery.md`
**Status:** Draft, not approved

## Problem statement

The enterprise must participate in the Payments NZ RTP scheme but cannot currently receive a payment under its rules. Domestic payments run in batches with same-day settlement. The scheme requires receipt within 60 seconds, 24/7/365, with immediate fund availability and an acknowledgement within 10 seconds of receipt.

| Scheme need | Current state | Gap |
|---|---|---|
| Real-time crediting, 24/7 | Core processes in batch windows | No immediate credit |
| Fraud screening on all inbound payments | Batch job, no real-time API | Capability does not exist; 2–4s is an estimate |
| AML screening above $1,000 | Real-time API, P99 8s under load | Not tested at RTP volumes |
| Acknowledgement within 10s | None described | Combined processing time unconfirmed |

**Latency budget**

| Arrangement | Screening time | Left for all other steps |
|---|---|---|
| Fraud then AML | 10–12s | None: 0 to −2s |
| Fraud and AML in parallel | About 8s | About 2s |
| Fraud only ($1,000 or below) | 2–4s | 6–8s |

- These combine an estimate with a P99, so they are indicative only.
- Even in parallel, about 1% of AML checks would take longer than 8s.
- Peak volume of 40,000 per hour averages about 11 per second. Bursts could be higher.

## Who it affects

These personas are inferred from the brief and need confirmation.

- **Receiving customer (personal or business):** expects to use incoming money immediately, including nights and weekends. Today they wait for batch processing.
- **Payments operations analyst:** handles exceptions, timeouts and reconciliation breaks. Work now tied to batch windows becomes continuous.
- **Fraud and AML analyst:** reviews alerts on payments that may already be credited and spent, leaving less opportunity to intervene.
- **Scheme participation owner:** accountable for meeting scheme obligations and exposed to the penalty and suspension risk.

## Why now

Participation is mandatory. The agreement sets a live date of 2026-09-01, with a $50,000 daily penalty and potential suspension for missing it. As that date has passed, the first task is to establish the current contractual position.

## MVP scope

**Smallest useful outcome:** a customer with an eligible account receives an inbound RTP payment at any hour, can use the money immediately, and the scheme receives a valid acknowledgement on time.

**In scope**
- Receiving inbound ISO 20022 payment messages from the Payments NZ central infrastructure
- Fraud screening on every payment and AML screening above $1,000
- Immediate credit and availability for one initial account category, to be chosen
- Acknowledgement within the scheme window, including rejection and timeout outcomes
- Protection against duplicate credits
- End-of-day reconciliation with the batch core

**Validate before committing to delivery:** measure AML latency at peak RTP volume, and establish whether real-time fraud screening is achievable within the window.

**Explicit deferral:** other account categories follow the initial one, *if scheme rules allow phased coverage*. If not, the MVP must cover all required accounts.

## Out of scope

- **Sending RTP payments:** receiving comes first. This remains a scheme obligation and needs its own dated plan.
- **Replacing the core banking system:** much larger than the receive obligation requires.
- **Migrating existing batch payments to RTP:** not needed for inbound participation.
- **New customer features, such as payment requests or enhanced notifications:** not needed to receive and use funds.

## Assumptions and risks

### Assumptions

[ASSUMPTION] The 2026-09-01 live date is incorrect or has been formally extended — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Receive-only participation satisfies the live-date obligation, with sending delivered later — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Fraud and AML screening must both finish before the 10-second acknowledgement — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Real-time fraud screening can be provided within the estimated 2–4 seconds — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The AML system can sustain peak RTP volumes without exceeding its 8-second P99 — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Scheme rules define a permitted response for payments that are suspicious or cannot be screened in time — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A thin real-time layer can make funds spendable across all channels while the core remains batch-based — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The scheme permits launch with a limited set of account types — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The fraud, AML and supporting systems can operate 24/7/365, including during batch windows and maintenance — unconfirmed, requires /clarify before scope is locked.

### Risks

| Risk | Consequence |
|---|---|
| Screening exceeds the window | Missed acknowledgements, or pressure to release unscreened payments |
| Suspicious funds are credited before review | Money may be unrecoverable; compliance exposure |
| Real-time and core balances diverge | Double-spending, incorrect balances or failed withdrawals |
| Retries or timeouts create duplicates | Customers credited twice, or payment status disputed |
| Fraud capability takes longer than expected | It could determine the achievable live date |
| AML alert handling reveals too much to the customer | Possible legal breach; needs AML/legal advice |

**What could invalidate this approach:** screening is mandatory before acknowledgement, the systems cannot meet the window, and the scheme allows no pending or reject response. Participation would still be required, but this approach would not deliver it.

## Directional success indicators

Targets marked "proposed" are mine and need agreement.

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Acknowledgement within 10s | No RTP capability | 100% scheme obligation; operational tolerance to be confirmed | Receipt and acknowledgement timestamps |
| Funds available within 60s | Same-day batch settlement; exact time [UNKNOWN BASELINE] | All accepted payments | Receipt to spendable-balance timestamps |
| Required screening completed | 0 RTP payments screened in real time | 100% fraud; 100% AML above $1,000 | Payment records matched to screening logs |
| AML latency at peak | P99 8s under load; RTP volume untested | Within the agreed latency budget at 40,000/hour | Load test, then production monitoring |
| Unexplained reconciliation differences | [UNKNOWN BASELINE] | Zero at end of day (proposed) | Real-time ledger compared with core |
| Service availability | Batch windows only | 24/7/365; percentage per scheme rules | Service monitoring |

## Constraints

**Stated in the brief**
- **Scheme:** mandatory participation, both receive and send capability, and ISO 20022 messages for inbound payments
- **Time limits:** 60-second payment processing and 10-second acknowledgement, the latter described as "currently" 10 seconds and so possibly subject to change
- **Availability:** 24/7/365 with immediate access to funds
- **Screening:** fraud on all inbound payments; AML above $1,000
- **Commercial:** live by 2026-09-01; $50,000 daily penalty and potential suspension
- **Technical:** batch core, batch-only fraud system, AML P99 of 8s under load
- **Volume:** estimated peak of 40,000 transactions per hour

**Not supplied:** budget, team capacity, scheme certification requirements, and data retention or residency requirements.

## Architecture / technical context

The real-time processing layer is the brief's proposed approach, not a decision made here. EA registry blast radius was not checked. Likely affected systems are core banking, fraud, AML, customer channels and reconciliation.

## Attribution

**Contributors:**
- Hamish — Role not provided — 2026-12-31 (assumed from the account; please confirm)

**Reviewers:**
- None recorded

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains 9 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The 2026-09-01 live date is incorrect or has been formally extended — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Receive-only participation satisfies the live-date obligation, with sending delivered later — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Fraud and AML screening must both finish before the 10-second acknowledgement — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Real-time fraud screening can be provided within the estimated 2–4 seconds — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The AML system can sustain peak RTP volumes without exceeding its 8-second P99 — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Scheme rules define a permitted response for payments that are suspicious or cannot be screened in time — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A thin real-time layer can make funds spendable across all channels while the core remains batch-based — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The scheme permits launch with a limited set of account types — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The fraud, AML and supporting systems can operate 24/7/365, including during batch windows and maintenance — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Gate decision and next steps

**Selected: option 1, run `/clarify`.** The draft is not ready for approval or `/benefit-metric`.

1. **Scheme participation owner and legal:** confirm the live date, any extension, penalties accrued, and whether receive-only is sufficient.
2. **Scheme and compliance specialists:** confirm what must happen before acknowledgement, and the permitted outcomes for suspicious or timed-out payments.
3. **AML and fraud system owners:** load-test AML and test the fraud estimate.
4. **Approver:** once these are resolved, record a named approver, role and date. An empty Approved By field will block Definition of Ready.

**Still to do in the repository:** save this artefact, update the pipeline state, record timing and register the four out-of-scope deferrals. `/estimate` is also outstanding; I haven't supplied a forecast because the brief gives no basis for one.