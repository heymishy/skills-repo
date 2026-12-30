# Discovery: Automatic retry of retryable failed payments

**Your success target doesn't follow from your MVP.** Only 12% of failures are retryable, so 88% still need manual review. If triage time tracks item count, today's 2-3 hours falls only to about 1.8-2.6 hours, then rises to about 3.5-5.3 hours when volume doubles. Getting under 30 minutes also requires faster handling of permanent failures.

**Choices made without a reply:**
- **Clarification gate:** not triggered, because the problem, people and baseline are specific.
- **Slug:** `2026-12-31-failed-payment-auto-retry`
- **Next step:** option 1, run `/clarify` before approval.
- **Contributor:** taken from your account, with the role left open.

I had no file access, so I haven't checked `product/`, the reference materials, `context.yml` or the EA registry.

---

**Save to:** `artefacts/2026-12-31-failed-payment-auto-retry/discovery.md`

**Status:** Draft - awaiting `/clarify` and approval
**Created:** 2026-12-31

## Problem Statement

We process around 40,000 card payments per day. Payments that fail through a network timeout, temporary issuer decline or gateway error sit in a queue until an operator reviews them.

About 12% of these failures are retryable, but they are treated the same as permanent ones. This has two effects:
- Operations spends 2-3 hours per day triaging manually.
- Merchants don't know whether to retry, and are raising disputes as a result.

The daily number of failed payments was not supplied: `[UNKNOWN BASELINE]`.

## Who It Affects

| Persona | When they hit the problem | Cost |
|---|---|---|
| **Payment operations analyst** | Working through the failed payments queue each day | 2-3 hours/day across the team |
| **Merchant payments contact** | A payment fails and nothing says whether to retry | Uncertainty, delayed revenue, disputes raised |
| **Finance reconciliation analyst** | Merchant disputes arrive for reconciliation | Overhead `[UNKNOWN BASELINE]` |

Cardholders are also indirectly affected, because a wrongly retried payment could charge them twice.

## Why Now

Two high-volume merchants are due to onboard next month (January 2027), and triage volume is expected to double. At the current pace, that means roughly 4-6 hours of triage per day.

## MVP Scope

**In scope:**
- Classify each failed payment in the queue as retryable or permanent from its failure code.
- Automatically retry retryable failures, with increasing intervals between attempts (exponential backoff, as you specified).
- Leave permanent failures in the queue for manual review.

**Proposed boundary conditions, for confirmation:**
- Retries are limited. Exhausted payments return to the manual queue.
- Unrecognised codes are treated as permanent.
- A payment with an unknown outcome, such as a timeout, is not retried until its original result is established.
- Every classification and retry is recorded so operations and finance can trace it.

**What it validates:** retryable failures can be resolved safely without an operator.

**Gaps between the MVP and the stated problem:**

1. **Triage time:** the MVP removes about 12% of items. Options are to:
   - add grouping or bulk handling of permanent failures (recommended if triage data supports it)
   - revise the 30-minute target
   - show that retryable items take a disproportionate share of triage time
2. **Merchant uncertainty:** with the status dashboard out of scope, merchants still won't know whether to retry. They may also retry while we do, creating duplicates. The minimum fix may be a published retry policy, not a dashboard.

## Out of Scope

The items are yours. The reasons are my inference and need confirming.

- **Circuit breaker logic** - resilience during sustained outages is separate from handling individual failures. Retry limits are still needed to avoid adding load to a failing gateway.
- **Proactive fraud screening on retried payments** - a separate risk capability. Confirm that existing fraud controls still apply to retries.
- **Merchant-facing retry status dashboard** - deferred until automatic retry is proven. See gap 2.
- **Upstream error handling changes** - the MVP works with failure codes as they arrive today.

## Assumptions and Risks

### Assumptions

[ASSUMPTION] The original outcome of a timed-out payment can be determined, and retries can be made without charging the cardholder twice — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Card scheme and acquirer rules permit automatic retries for the in-scope codes, within known attempt and time limits — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Merchants permit us to retry on their behalf and will not retry the same payment themselves — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The payment data we hold can be lawfully and compliantly reused for a retry, including under PCI DSS — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Failure codes are consistent enough to separate retryable from permanent failures — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The 12% retryable share is representative and will hold for the two new merchants — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The MVP can reduce triage to under 30 minutes/day although about 88% of failures stay in the manual queue — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Automatic retry will reduce disputes without any change to merchant communication — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The MVP must be live before the new merchants onboard next month — unconfirmed, requires /clarify before scope is locked.

### Risks

| Risk | Consequence |
|---|---|
| A timed-out payment actually succeeded and is retried | Duplicate charge, refunds and more disputes |
| A permanent decline is misclassified and retried | Possible scheme penalties and issuer friction |
| A retry succeeds after the merchant cancelled the order or took payment another way | Unwanted charge and a new dispute |
| Many payments are retried during an outage | Extra load on a failing gateway |
| Onboarding happens before the MVP is ready | Triage roughly doubles with no relief |

**What could make this not worth building:** few retries succeed, or retryable items account for little of the triage time.

## Directional Success Indicators

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Operations triage time | 2-3 hours/day | Under 30 minutes/day, including after onboarding* | Operator time log, before and after launch |
| Retryable failures needing manual triage | 100% (all failures are reviewed manually) | 0%, excluding exhausted retries* | Queue and retry records |
| Retries that end in a successful payment | `[UNKNOWN BASELINE]` | Set after sampling past failures | Retry outcomes by failure code |
| Disputes linked to retry uncertainty | `[UNKNOWN BASELINE]` | Downward; value to be set in `/benefit-metric` | Finance dispute records, tagged by cause |
| Duplicate charges caused by retries | 0 (no automatic retries today) | 0* | Reconciliation of retries against settled payments |

*Includes my proposed interpretation or target. Please confirm.

## Constraints

**From your input:**
- **Timing:** two high-volume merchants onboard next month.
- **Capacity:** manual triage will not scale to double the volume.
- **Technical:** upstream error handling cannot change in this initiative.

**Unconfirmed:** scheme rules, PCI DSS, merchant permission and the delivery deadline are listed as assumptions above. Budget, team capacity and gateway capabilities were not supplied.

## Attribution

**Contributors:**
- Hamish — [role to be confirmed] — 2026-12-31

**Reviewers:**
- None recorded

**Approved By:**
- Pending

## /clarify recommendation

This discovery contains 9 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The original outcome of a timed-out payment can be determined, and retries can be made without charging the cardholder twice — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Card scheme and acquirer rules permit automatic retries for the in-scope codes, within known attempt and time limits — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Merchants permit us to retry on their behalf and will not retry the same payment themselves — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The payment data we hold can be lawfully and compliantly reused for a retry, including under PCI DSS — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Failure codes are consistent enough to separate retryable from permanent failures — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The 12% retryable share is representative and will hold for the two new merchants — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The MVP can reduce triage to under 30 minutes/day although about 88% of failures stay in the manual queue — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Automatic retry will reduce disputes without any change to merchant communication — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The MVP must be live before the new merchants onboard next month — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Approval and next steps

**Discovery is drafted, not approved.** `/benefit-metric` stays blocked until it is.

1. **Run `/clarify`.** Start with the triage target, then duplicate-charge safety, then merchant permission.
2. **Complete attribution.** Add Hamish's role, any reviewers and a named approver. An empty or Pending approver causes a hard block at Definition of Ready.
3. **Run `/estimate`** (the recommended option) before `/benefit-metric`. No estimate has been recorded.

**Pipeline state has not been updated.** With no file or command access, these steps remain:
- Save the artefact to the path above.
- Register the four deferred items from the project root:
  ```
  node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-failed-payment-auto-retry/discovery.md --feature 2026-12-31-failed-payment-auto-retry
  ```
- After approval, add the feature to `.github/pipeline-state.json` with `stage: "discovery"` and `health: "green"`, plus the compliance and governance fields from `context.yml`.
- The timing record was not written. This is non-fatal.