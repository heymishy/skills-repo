# Discovery: Failed payment auto-retry

I had no file or command access in this run, so nothing has been saved. The full artefact is below, followed by the steps still to do.

**Two issues need your attention first:**
1. **The triage target doesn't follow from the MVP as scoped.** Retryable failures are 12% of the queue, but the target needs a 75-83% cut in triage time.
2. **Retrying timeouts could charge cardholders twice.** A timeout doesn't prove the original payment failed.

**Choices I made without a reply:**
- **Slug:** `2026-12-31-failed-payment-auto-retry`
- **Next step:** `/clarify` before approval (option 1, recommended)
- **Status:** left as Draft, because approval needs a named person

---

**Save to:** `artefacts/2026-12-31-failed-payment-auto-retry/discovery.md`

# Discovery: Failed payment auto-retry

**Status:** Draft, awaiting /clarify and approval
**Created:** 2026-12-31

## Problem Statement

We process around 40,000 card payments per day. Failed payments go into a single queue and stay there until an operator reviews them, whatever the cause.

About 12% of these failures are retryable (temporary decline codes, transient timeouts), but they are handled the same way as permanent failures. This has three effects:
- Operations spends 2-3 hours per day on manual triage.
- Recoverable payments wait for a person to act on them.
- Merchants don't know whether to retry, and are raising disputes.

The number of failures per day was not supplied, so queue size and the value of recoverable payments are unknown.

## Who It Affects

| Persona | When they encounter it | Cost or impact |
|---|---|---|
| **Payment operations analyst** | Daily, working through the failed payments queue | 2-3 hours/day across the team, expected to double |
| **Merchant payments or support contact** | When a customer's payment fails and its status is unclear | Can't tell whether to retry; raises disputes. Volume [UNKNOWN] |
| **Finance reconciliation analyst** | When disputes need reconciling | Added overhead. Hours [UNKNOWN] |

Cardholders are also indirectly affected, as they bear the immediate impact of any duplicate charge.

## Why Now

Two high-volume merchants are being onboarded next month (January 2027), and triage volume is expected to double. At the current effort per item, that means about 4-6 hours of triage per day.

## MVP Scope

The smallest version worth validating:
1. Classify each failure in the queue as retryable or permanent, based on its failure code.
2. Automatically retry retryable failures, with increasing delays between attempts (exponential backoff, as requested) and a fixed attempt limit.
3. Keep permanent failures in the queue for manual review.

**Boundaries needed to make this safe:**
- Unrecognised or ambiguous codes go to manual review.
- Payments that use up their retries return to the queue.
- A payment with an unknown outcome is not retried until it is confirmed that the original did not succeed.
- Each retry and its result is traceable for operations and finance.

**First useful outcome:** an operations analyst opens the queue and no longer has to handle failures that were safely recovered.

**Explicit deferral:** merchants get no new view of retry status in this release.

### Scope tension: the triage target

| | Today | After volume doubles |
|---|---|---|
| Current process | 2-3 h/day | 4-6 h/day |
| After removing 12% of items | about 1.8-2.6 h/day | about 3.5-5.3 h/day |
| Target | under 0.5 h/day | under 0.5 h/day |

This assumes each item takes similar effort. To reach the target today, retryable items would need to account for at least 75-83% of triage time. After volume doubles, that rises to about 88-92%.

Options to resolve this:
- **A. Measure first (recommended).** Time a sample of triage work. Sorting retryable from permanent failures may take most of the effort, in which case classification alone could save more than 12%.
- **B. Expand scope** to reduce the effort spent on permanent failures.
- **C. Revise the target** to match what retrying alone can deliver.

## Out of Scope

The items are from the brief; the reasons are proposed and need confirming.

- **Circuit breaker logic:** a separate resilience capability. Without it, retries could add load during a gateway outage, so the attempt limit matters.
- **Proactive fraud screening on retried payments:** a separate risk capability. Whether existing fraud checks still apply to retries needs confirming.
- **Merchant-facing retry status dashboard:** deferred to keep the MVP focused on operations. This leaves merchant uncertainty only partly addressed.
- **Upstream error handling changes:** the MVP works with failure codes as they arrive today.

## Assumptions and Risks

### Assumptions

[ASSUMPTION] Retryable failures account for enough triage time to make the under-30-minute target achievable — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The original outcome of a timed-out payment can be verified, or duplicates reliably prevented, before a retry — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Failure codes are consistent and detailed enough to separate retryable from permanent failures — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Card scheme, acquirer and gateway rules permit the planned retries, including limits on attempts and timing — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Payments can be resubmitted from the queue using permitted credentials, without retaining prohibited card data such as the CVV — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Merchants accept delayed automatic retries and will not also retry the same payment themselves — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The MVP must be live before the two merchants are onboarded next month — unconfirmed, requires /clarify before scope is locked.

### Risks

| Risk | Consequence |
|---|---|
| Original payment succeeded but the response was lost | Duplicate charge, refund and possible dispute |
| Merchant and system both retry | Duplicate charge, with more disputes rather than fewer |
| Late retry succeeds after the order was abandoned or paid another way | Unwanted charge |
| Permanent decline is misclassified as retryable | Possible scheme fees or breaches, and lower approval rates |
| Many retries during an outage | Added load on a struggling gateway |

**What could make this not worth building:** few retries succeed, retryable items take little triage time, or the original outcome of timeouts can't be verified.

## Directional Success Indicators

| Indicator | Baseline | Target | How measured |
|---|---|---|---|
| Operations triage time | 2-3 hours/day (operator-reported) | Under 30 minutes/day, subject to the scope tension above | Timed triage log before and after launch |
| Retryable failures handled without manual triage | 0%, inferred from all failures being reviewed manually | 100% of confirmed-retryable failures attempted automatically; the share needing no triage at all to be set in /benefit-metric | Queue records matched to retry outcomes |
| Recovery rate of retried payments | [UNKNOWN BASELINE] | To be set in /benefit-metric | Retry outcomes in payment records |
| Duplicate charges caused by automatic retry | 0, as no automatic retry exists | 0 | Reconciliation of original and retried payments |
| Disputes linked to unclear payment status | [UNKNOWN BASELINE] | Downward; figure to be set in /benefit-metric | Dispute records tagged by cause |

## Constraints

**Stated in the brief:**
- Two high-volume merchants join next month, with triage volume expected to double.
- Permanent failures must stay in manual review.
- Upstream error handling will not change.

**To confirm:** scheme and acquirer retry rules, card data handling, and the delivery deadline are recorded as assumptions above. Budget, team capacity and gateway capabilities were not supplied.

**Product context:** `product/` files, reference materials and the EA registry were not available to check.

## Attribution

**Contributors:**
- Hamish (name taken from account details, please confirm) — [role not supplied] — 2026-12-31

**Reviewers:**
- None recorded

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains 7 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] Retryable failures account for enough triage time to make the under-30-minute target achievable — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The original outcome of a timed-out payment can be verified, or duplicates reliably prevented, before a retry — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Failure codes are consistent and detailed enough to separate retryable from permanent failures — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Card scheme, acquirer and gateway rules permit the planned retries, including limits on attempts and timing — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Payments can be resubmitted from the queue using permitted credentials, without retaining prohibited card data such as the CVV — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Merchants accept delayed automatic retries and will not also retry the same payment themselves — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The MVP must be live before the two merchants are onboarded next month — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Still to do

**Pipeline state has not been updated.**

1. Save the artefact to the path above.
2. Run `/clarify`, starting with the triage target and timeout safety.
3. Confirm contributors and roles, then record reviewers and a named approver. An empty or Pending approver triggers a hard block at Definition of Ready.
4. Register the four out-of-scope items:
   `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-failed-payment-auto-retry/discovery.md --feature 2026-12-31-failed-payment-auto-retry`
5. Once approved, update `.github/pipeline-state.json` with the discovery stage, health, timestamp, and the compliance and governance fields from `.github/context.yml`.
6. Run `/estimate` for the E1 baseline, then `/benefit-metric`.

The timing record was also not written, as I couldn't capture a start time.