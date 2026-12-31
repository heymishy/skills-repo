# Discovery: Inbound Real-Time Payments (RTP)

**Two issues need attention before anything else:**

1. **The go-live date has passed.** Your brief says 2026-09-01, and today is 2026-12-31. If the date is right, 121 days have elapsed, or about **$6.05M** at $50,000 per day, with suspension possible. If it's a typo or has been renegotiated, the plan changes completely.
2. **The stated figures don't fit the 10-second window if screening runs in sequence.** Fraud (2-4s) plus AML (8s P99) takes 10-12s before any other step.

**Run notes**
- I have no file access here, so nothing has been saved and I couldn't check `product/`, reference materials, `context.yml` or the EA registry. Everything below comes from your brief.
- I chose the slug `2026-12-31-rtp-inbound-payments`.
- Save the artefact to `artefacts/2026-12-31-rtp-inbound-payments/discovery.md`.

---

**Status:** Draft, not approved
**Feature slug:** 2026-12-31-rtp-inbound-payments
**Date:** 2026-12-31

## Problem Statement

The enterprise must participate in the Payments NZ RTP scheme but cannot currently meet its obligations for inbound payments. The scheme requires payments to be received within 60 seconds, 24/7/365, with immediate fund availability and an acknowledgement within 10 seconds of receipt.

| Scheme need | Current state |
|---|---|
| Real-time crediting, 24/7/365 | Core banking processes in batch windows |
| Fraud screening on all inbound payments | Fraud system is batch only, with no real-time API |
| AML screening above $1,000 | Real-time API exists, but P99 is 8s under load and it is untested at RTP volumes |
| Acknowledgement within 10s | No end-to-end timing has been established |

Until this is resolved, customers cannot receive RTP payments and the enterprise is exposed to penalties and suspension.

### Acknowledgement window feasibility

| Scenario (payment above $1,000) | Fraud + AML | Left for all other steps |
|---|---|---|
| Sequential, fraud at 2s | 10s | 0s |
| Sequential, fraud at 4s | 12s | -2s |
| Concurrent, fraud at 4s | 8s | 2s |

- "All other steps" covers message receipt, validation, account checks, crediting, sending the acknowledgement and network time. None has been measured.
- Even the concurrent case is fragile. By definition, about 1% of AML calls take longer than 8s.
- Peak volume of 40,000 per hour averages about 11 per second, and bursts will be higher. AML latency at that load is unknown.
- The fraud figure is an estimate for a capability that does not exist yet.
- Payments of $1,000 or less avoid the AML step, so they have more headroom.

**The open question is what the scheme allows when screening has not finished in time:** reject, hold, or acknowledge receipt before a final decision. The answer could matter more than any latency tuning.

## Who It Affects

These personas are inferred from the brief and need confirming.

- **Retail account holder:** expects money sent to them to be usable immediately, including nights and weekends. Today they wait for batch processing.
- **Business account holder:** relies on incoming payments for cash flow or to release goods. Delayed or uncertain receipt holds up their operations.
- **Payments operations analyst:** handles exceptions and reconciles the day's payments. They will face 24/7 exceptions and possible mismatches between real-time credits and the batch core.
- **Fraud or AML analyst:** investigates flagged payments. Currently works with batch fraud output, but will need to deal with decisions made in seconds on funds that can be spent immediately.
- **Scheme compliance owner:** accountable for scheme obligations, and carries the penalty and suspension exposure.

## Why Now

Participation is mandatory. The agreement sets a live date of 2026-09-01, with a $50,000 daily penalty and potential suspension for missing it. That date has passed, so the immediate need is to establish the actual contractual position and any available relief.

## MVP Scope

**The smallest valuable outcome:** an eligible customer receives an inbound RTP payment at any hour, can spend it immediately, and the scheme receives a compliant acknowledgement within 10 seconds.

In scope:
- Receiving inbound ISO 20022 payment messages from the Payments NZ central infrastructure
- Fraud screening on every inbound payment
- AML screening on inbound payments above $1,000
- Real-time crediting with immediate fund availability
- Scheme acknowledgements, including rejection and timeout outcomes
- End-of-day reconciliation with the batch core
- Handling for failed, duplicate, held and unmatched payments

**Validate first, before committing to the full build:**
1. Confirm the deadline, the penalty position, and whether receive-only participation is compliant.
2. Confirm the scheme's rules for incomplete screening and what stops the 10-second clock.
3. Load-test AML at peak and burst volumes.
4. Establish whether real-time fraud screening is achievable, and at what latency.

**Proposed solution, not yet validated:** the brief suggests a thin real-time layer that reconciles with the batch core at end of day. Its key test is whether cards, ATMs and digital banking would see the new balance. If those channels read only the batch core, a credit in the new layer would not make funds available, and the layer may not be thin.

## Out of Scope

- **Sending outbound RTP payments:** the brief puts receiving first. The scheme requires both, so this is a deferral that needs a compliance check, not a removal.
- **Replacing the core banking system:** much larger than the inbound obligation requires.
- **Migrating existing batch payment rails to RTP:** existing domestic payments can continue separately.
- **Real-time fraud or AML screening for non-RTP payments:** not needed to meet this obligation.

## Assumptions and Risks

### Assumptions

[ASSUMPTION] The 2026-09-01 live date is correct and has not been extended or waived — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Receive-only participation satisfies the scheme agreement at go-live — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Fraud and AML decisions must both complete before the 10-second acknowledgement is sent — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Fraud and AML screening may run concurrently under scheme rules and internal policy — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A real-time fraud check can be delivered within the estimated 2–4 seconds — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The AML system can sustain 40,000 transactions per hour at peak without exceeding its 8-second P99 — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Customer channels can recognise real-time credits before the batch core is updated — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] End-of-day reconciliation is acceptable to finance, audit and the scheme — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The $1,000 AML threshold is complete, with no other screening required on smaller payments — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The fraud, AML and supporting systems can operate 24/7/365, including during batch windows and maintenance — unconfirmed, requires /clarify before scope is locked.

### Risks

| Risk | Consequence |
|---|---|
| Penalties are already accruing | Up to $50,000 for each further day of delay |
| Screening cannot finish within 10s | Scheme breaches, or pressure to weaken controls |
| Funds are spent before a fraud or AML concern emerges | Unrecoverable loss and compliance exposure |
| Real-time credits and the batch core diverge | Wrong balances, duplicate credits or unreconciled funds |
| AML slows down at peak | Many simultaneous timeouts |
| Deadline pressure leads to uncontrolled release | Customer harm and regulatory consequences beyond the scheme penalty |

**What could change the direction:** participation is mandatory, so the question is less whether to proceed than how. The proposed approach should be reconsidered if screening cannot fit the scheme rules, if channels cannot see real-time credits, or if receive-only is not compliant.

## Directional Success Indicators

Targets marked "proposed" are mine and need agreement.

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Acknowledgement time | [UNKNOWN BASELINE], no RTP capability | Within 10s of receipt; compliance percentage to come from scheme rules | Receipt and acknowledgement timestamps |
| Time to spendable funds | Batch, same-day settlement; exact time [UNKNOWN BASELINE] | Within 60s, at any hour | Receipt time against available balance in customer channels |
| Fraud screening coverage | 0% screened in real time | 100% of inbound RTP payments | Payment records matched to fraud decisions |
| AML screening coverage above $1,000 | 0 RTP payments processed; current AML coverage [UNKNOWN BASELINE] | 100% of qualifying payments | Payment records matched to AML decisions |
| Peak throughput | Not load-tested | 40,000 per hour with acknowledgements inside the window | Load test, then production monitoring |
| Reconciliation differences | [UNKNOWN BASELINE] | Zero unexplained differences at end of day (proposed) | Daily reconciliation report |

## Constraints

**Stated in the brief**
- Scheme membership is mandatory.
- Payments must be received and sent within 60 seconds, 24/7/365, with immediate fund availability.
- Acknowledgements are currently due within 10 seconds of receipt.
- Inbound messages use ISO 20022.
- All inbound payments require fraud screening, and those above $1,000 require AML screening.
- Core banking and fraud systems are batch based.
- The live date is 2026-09-01, with a $50,000 daily penalty and possible suspension.

**Not provided**
- Budget, team capacity and vendor lead times
- Scheme certification or testing requirements
- Data retention, privacy and security requirements
- Regulatory obligations beyond the screening rules above, which compliance should confirm

## Architecture / Technical Context

Systems named are core banking, fraud, AML and the Payments NZ central infrastructure. Customer channels are also likely to be affected. EA registry dependencies were not checked.

## Attribution

**Contributors**
- Hamish — [role to be confirmed] — 2026-12-31

**Reviewers**
- None recorded

**Approved By**
- Pending

---

## /clarify recommendation

This discovery contains 10 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The 2026-09-01 live date is correct and has not been extended or waived — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Receive-only participation satisfies the scheme agreement at go-live — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Fraud and AML decisions must both complete before the 10-second acknowledgement is sent — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Fraud and AML screening may run concurrently under scheme rules and internal policy — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A real-time fraud check can be delivered within the estimated 2–4 seconds — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The AML system can sustain 40,000 transactions per hour at peak without exceeding its 8-second P99 — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Customer channels can recognise real-time credits before the batch core is updated — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] End-of-day reconciliation is acceptable to finance, audit and the scheme — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The $1,000 AML threshold is complete, with no other screening required on smaller payments — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The fraud, AML and supporting systems can operate 24/7/365, including during batch windows and maintenance — unconfirmed, requires /clarify before scope is locked.

---

# Gate outcome and next steps

**The discovery draft is complete but not approved, and `/benefit-metric` remains blocked.** At the approval gate I chose **option 1, run /clarify now**. Start with the deadline, then receive-only compliance, then the screening rules, because those answers could reshape the scope.

1. **Escalate the deadline today** to the scheme compliance owner and legal. This should not wait for `/clarify`.
2. Save the artefact and run `/clarify`.
3. Add roles and reviewers, then have a named person approve it. An empty Approved By field hard-blocks Definition of Ready.
4. Run `/estimate` (my choice at the estimate prompt), then `/benefit-metric`.

**Still to do in the repository**
- **Pipeline state:** not updated. This is due once the artefact is saved and approved, including the compliance fields from `context.yml`.
- **Timing record:** not written.
- **Out-of-scope items:** not registered. After saving, run this from the repository root:

```bash
node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-rtp-inbound-payments/discovery.md --feature 2026-12-31-rtp-inbound-payments
```