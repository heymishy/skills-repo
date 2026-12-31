I've drafted the discovery, but **the success target doesn't follow from the numbers as given, so resolve that before approval.**

If 12% of failures are retryable and each item takes about the same effort, automating them saves only 14–22 minutes of the current 2–3 hours per day. That leaves about 1h 45m to 2h 40m, or 3.5 to 5.3 hours if volume doubles, against a target of under 30 minutes.

I didn't apply the clarification gate, since the problem, affected people, scope and success measure are all stated.

---

# Discovery: Automatic retry of retryable failed card payments

**Status:** Draft, not approved
**Slug:** `2026-12-31-failed-payment-auto-retry` (my recommended option)
**Date:** 2026-12-31

## Problem statement

About 40,000 card payments are processed each day. Payments that fail through network timeout, temporary issuer decline or gateway error go into a failed payments queue and wait for manual review. About 12% of failures are retryable but are handled the same way as permanent failures.

As a result:
- Operations spends 2–3 hours a day on manual triage.
- Merchants don't know whether to retry, and are raising disputes.
- Finance carries dispute reconciliation overhead.

## Who it affects

| Persona | When they hit the problem | What they're trying to do | Cost |
|---|---|---|---|
| Payment operations analyst | Daily queue review | Resolve failed payments | 2–3 hours a day of triage |
| Merchant | A payment fails and its outcome or next step is unclear | Get paid once, and know whether to retry | Uncertainty and disputes |
| Finance team member | A dispute needs reconciling | Establish what happened to a payment | Reconciliation overhead (not yet quantified) |

Cardholders are also exposed: a badly handled retry could charge them twice.

## Why now

Two new high-volume merchants onboard next month (January 2027). Triage volume is expected to double, and the manual process won't scale.

## MVP scope

- Read the failed payments queue.
- Classify failure codes as retryable or permanent.
- Automatically retry retryable failures with exponential backoff.
- Leave permanent failures in the queue for manual review.

**Proposed safety conditions** (my additions, to confirm):
- A payment with an unknown outcome, such as some timeouts, is not retried until it is established that the original did not succeed.
- Unrecognised codes are treated as not retryable.
- Retries are capped, and exhausted payments return to manual review.

**Explicitly deferred:** the items under Out of scope.

## Out of scope

The items are yours. The reasons are my proposals.

| Item | Reason for deferral |
|---|---|
| Circuit breaker logic | Keeps the MVP to per-payment retry. Retry behaviour during a gateway outage remains a risk. |
| Proactive fraud screening on retried payments | Treated as a separate capability. This relies on existing controls being adequate for retries. |
| Merchant-facing retry status dashboard | Not needed to validate automatic retry. Merchant uncertainty may persist without it. |
| Upstream error handling changes | The MVP works from failures as they currently reach the queue. |

## Assumptions and risks

### Assumptions

- [ASSUMPTION] Retryable failures account for enough triage effort to bring the daily total under 30 minutes — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Failure codes reliably distinguish retryable from permanent failures — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] It can be established whether a timed-out payment succeeded before it is retried — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Card scheme and acquirer rules permit the intended automatic retries, within limits on number and timing — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] PCI DSS obligations apply, and retries can be performed without new storage or exposure of card data — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Merchant agreements allow payments to be retried on the merchant's behalf — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Existing fraud controls are adequate for retried payments — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Merchants can avoid retrying a payment that is also being retried automatically, without a dashboard — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The MVP can be delivered in time for the January 2027 onboarding — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Duplicate charges:** retrying a payment that already succeeded, or one the merchant has also retried.
- **Retry surges:** without circuit breaking, an outage could produce a large volume of repeat attempts.
- **Disputes unchanged:** automation alone doesn't tell merchants what is happening.
- **Limited value:** if retryable items are a small share of triage effort, the MVP won't absorb the new volume.

## Directional success indicators

| Indicator | Baseline | Target | Measurement (proposed) |
|---|---|---|---|
| Daily operations triage time | 2–3 hours (stated) | Under 30 minutes (stated; feasibility unconfirmed) | Daily time log, started before release |
| Retryable failures handled without manual triage | 0%, as all are currently reviewed manually | 100%, except those that exhaust retries or have unknown outcomes | Queue and retry records |
| Retried payments that succeed | [UNKNOWN BASELINE] | To be set after sampling past manual retries | Payment outcome records |
| Duplicate charges caused by automatic retry | 0, as there is no automatic retry today | 0 | Reconciliation and dispute records |
| Merchant disputes about retry uncertainty | [UNKNOWN BASELINE] | Reduction from baseline, size to be set | Dispute records tagged by reason |

## Constraints

- **Timing:** two high-volume merchants onboard in January 2027.
- **Volume:** about 40,000 card payments a day now. The post-onboarding payment volume is not stated.
- **Regulatory, scheme, budget, team and technical constraints:** none were stated. This doesn't mean none exist; see Assumptions.

## Attribution

**Contributors:**
- Hamish — role not stated — 2026-12-31

**Reviewers:**
- None yet

**Approved By:**
- Pending

## /clarify recommendation

This discovery contains 9 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] Retryable failures account for enough triage effort to bring the daily total under 30 minutes — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Failure codes reliably distinguish retryable from permanent failures — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] It can be established whether a timed-out payment succeeded before it is retried — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Card scheme and acquirer rules permit the intended automatic retries, within limits on number and timing — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] PCI DSS obligations apply, and retries can be performed without new storage or exposure of card data — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Merchant agreements allow payments to be retried on the merchant's behalf — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Existing fraud controls are adequate for retried payments — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Merchants can avoid retrying a payment that is also being retried automatically, without a dashboard — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The MVP can be delivered in time for the January 2027 onboarding — unconfirmed, requires /clarify before scope is locked.

---

## Next steps

**Run `/clarify` (option 1, recommended).** Start with this question: *of the 2–3 hours of daily triage, how much is spent on failures that turn out to be retryable?* If it's a small share, either the target or the scope needs to change.

**Estimate:** skipped for now (`e1: null`). Run `/estimate` once scope is settled.

**Not done, because I can't read or write files or run commands here:**
- **Context:** I haven't checked product files, reference materials, `context.yml`, any reverse-engineered reference corpus or an EA registry.
- **Saving:** save the draft to `artefacts/2026-12-31-failed-payment-auto-retry/discovery.md`. I used my own layout, so check it against `templates/discovery.md`.
- **Pipeline state:** **not updated.** `.github/pipeline-state.json` needs `stage: "discovery"`, `health: "green"`, `updatedAt` and `estimate.e1: null` in `workspace/state.json`. Take the compliance fields and any governance gates from `context.yml`.
- **Timing:** no record was added to `.github/pipeline-timings.jsonl`.
- **Deferred items:** after saving, run:

```bash
node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-failed-payment-auto-retry/discovery.md --feature 2026-12-31-failed-payment-auto-retry
```

Before approval, fill in contributor roles, reviewers and a named approver. An empty approver blocks Definition of Ready.