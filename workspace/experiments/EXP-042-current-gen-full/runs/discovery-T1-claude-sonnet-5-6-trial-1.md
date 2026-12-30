**Resolve two things before approving this draft:**

1. **The triage target may be out of reach.** If each queue item takes similar effort, automating 12% saves about 14–22 minutes of today's 2–3 hours. Getting under 30 minutes needs a 75–83% reduction.
2. **A timeout does not prove a payment failed.** Retrying one that actually succeeded could charge the cardholder twice.

Choices made for this single-turn run: slug `2026-12-31-failed-payment-auto-retry`, and `/clarify` next (option 1).

---

# Discovery: Automated retry for failed card payments

**Status:** Draft, not approved
**Date:** 2026-12-31
**Feature slug:** `2026-12-31-failed-payment-auto-retry`

## Problem statement

About 40,000 card payments are processed each day. Failed payments, whether from a network timeout, temporary issuer decline or gateway error, wait in a queue until an operator reviews them. About 12% of failures are retryable but are handled the same way as permanent ones.

As a result:
- Operations spends 2–3 hours a day on manual triage.
- Merchants don't know whether to retry, and raise disputes.
- Finance carries extra dispute reconciliation work.

## Who it affects

| Persona | When they hit the problem | Cost to them |
|---|---|---|
| **Payment operations analyst** | Working the failed payments queue each day | 2–3 hours of daily triage, expected to double |
| **Merchant payments contact** | A payment fails and its next step is unclear | Uncertainty, possible lost sales, disputes |
| **Finance reconciliation analyst** | Reconciling disputed payments | Extra reconciliation work (not yet quantified) |

Cardholders are also exposed: a badly designed retry could charge them twice.

## Why now

Two high-volume merchants are being onboarded next month (January 2027). Triage volume is expected to double, which suggests 4–6 hours a day, and the manual process won't scale.

## MVP scope

- Read the failed payments queue.
- Classify failure codes as retryable or permanent.
- Automatically retry retryable failures with exponential backoff.
- Leave permanent failures in the queue for manual review.

**Proposed safety additions (not in your description, to be confirmed):**
- Treat unknown-outcome timeouts separately, and retry only after confirming the original did not succeed, or where idempotency is guaranteed.
- Cap the number of attempts and the age of a payment eligible for retry.
- Send unrecognised codes, and payments that exhaust their retries, to manual review.
- Record every attempt and its result.
- Provide a way to switch automatic retry off.

## Out of scope

The items are yours. The reasons are inferred and need confirmation.

| Item | Reason for deferral |
|---|---|
| Circuit breaker logic | Keeps the MVP focused on per-payment retry. Attempt caps matter more without it, because retries can add load during an outage. |
| Proactive fraud screening on retried payments | A separate capability. Whether existing fraud controls apply to retries still needs checking. |
| Merchant-facing retry status dashboard | Not needed to remove manual retry work. This leaves merchant uncertainty largely unaddressed. |
| Upstream error handling changes | The MVP works with the failure codes as they are today. |

## Assumptions and risks

### Assumptions

[ASSUMPTION] The original outcome of a timed-out payment can be verified, or the gateway supports idempotent resubmission — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Card scheme and acquirer rules permit automatic reattempts for the codes classed as retryable, within known attempt limits — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Retrying can be done within existing PCI DSS controls without newly storing or exposing card data — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Failure codes are consistent and detailed enough to separate retryable from permanent failures — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Merchants will not retry the same payment while the system is retrying it, or such duplicates can be detected — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Retryable failures account for enough triage time to bring the daily total under 30 minutes — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The MVP can be delivered in time for next month's merchant onboarding, or an interim process can absorb the added volume — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Duplicate charges** would create more disputes and harm cardholders.
- **Disputes may not fall**, since merchants get no new visibility in the MVP.
- **The capacity problem may remain.** At 4–6 hours a day, removing 12% of the effort still leaves about 3.5–5.3 hours.
- **The case for building weakens** if retried payments rarely succeed or most triage time goes on permanent failures.

## Directional success indicators

| Indicator | Baseline | Target | How measured |
|---|---|---|---|
| Daily triage time | 2–3 hours | Under 30 minutes | Operator time log or queue timestamps |
| Retryable failures handled without manual triage | 0% (all are reviewed manually) | 100%, excluding exhausted retries and unverifiable outcomes | Queue and retry logs |
| Retried payments that succeed | `[UNKNOWN BASELINE]` | Higher than the manual retry success rate | Gateway transaction records |
| Merchant disputes about failed or retried payments | `[UNKNOWN BASELINE]` | Lower than baseline, per unit of payment volume | Dispute records |
| Duplicate charges caused by retry | 0 from automatic retry (none exists yet) | 0 | Transaction reconciliation |

## Constraints

- Two high-volume merchants onboard next month.
- No budget, team capacity, technical or regulatory constraints have been confirmed. Possible ones are listed under Assumptions.

## Attribution

**Contributors:**
- Hamish ([redacted-email]) — role not stated — 2026-12-31

**Reviewers:**
- None yet

**Approved By:**
- Pending

## /clarify recommendation

This discovery contains 7 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The original outcome of a timed-out payment can be verified, or the gateway supports idempotent resubmission — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Card scheme and acquirer rules permit automatic reattempts for the codes classed as retryable, within known attempt limits — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Retrying can be done within existing PCI DSS controls without newly storing or exposing card data — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Failure codes are consistent and detailed enough to separate retryable from permanent failures — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Merchants will not retry the same payment while the system is retrying it, or such duplicates can be detected — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Retryable failures account for enough triage time to bring the daily total under 30 minutes — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The MVP can be delivered in time for next month's merchant onboarding, or an interim process can absorb the added volume — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Next steps

**Run `/clarify`**, starting with these:
1. How is the 2–3 hours split between retryable and permanent failures?
2. Can you confirm whether a timed-out payment actually succeeded?

Before approval, add your role, reviewers and a named approver. A non-engineering approver is expected, and an empty Approved By field will block Definition of Ready.

**Estimate (E1):** run `/estimate` for a rough focus-time forecast, or `skip`.

**Not done in this run (no file or command tools):**
- **Context:** I did not read product files, `context.yml`, reference materials or any legacy-system corpus.
- **Artefact:** it is not saved. The intended path is `artefacts/2026-12-31-failed-payment-auto-retry/discovery.md`.
- **Records:** pipeline state, compliance fields, timing and the estimate field are not updated.
- **Deferred items:** they are not registered. After saving the file, run:

```
node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-failed-payment-auto-retry/discovery.md --feature 2026-12-31-failed-payment-auto-retry
```