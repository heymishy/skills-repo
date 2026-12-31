# Discovery Artefact: Automated Retry Triage for Retryable Failed Payments

**Feature slug:** `2026-12-31-failed-payment-retry-triage`
**Status:** Draft. Not approved. Run `/clarify` before approval (see the recommendation at the end).
**Output location:** `artefacts/2026-12-31-failed-payment-retry-triage/discovery.md`

I can't write files or update `.github/pipeline-state.json` in this session, so the artefact is below as text. The state update, the `register-deferral.js` run, and the `/estimate` prompt are not done. They need to be run from the project repository.

---

## Problem

Of roughly 40,000 card payments per day, a share fails for transient reasons: network timeouts, temporary issuer declines, and gateway errors. Every failure goes into one failed-payments queue, and an operator must review each item manually before anything happens.

About 12% of failures are retryable (temporary decline codes, transient timeouts), which is roughly 4,800 payments per day. They are treated the same as permanent failures, so each one waits for human review even though a retry would likely succeed.

Consequences:
- Operations spends 2–3 hours per day triaging the queue.
- Merchants cannot tell whether to retry a failed payment, which generates disputes.
- Finance spends time reconciling disputes that would not exist if retryable failures were handled automatically.

## Personas

- **Payment operations analyst.** Works the failed-payments queue daily. Spends 2–3 hours per day classifying failures by hand. Cost: most of their shift is spent on routine triage, not on the permanent failures that need judgement.
- **Merchant (high-volume and existing).** Submits payments and sees failures with no clear guidance. Does not know whether to retry. Cost: uncertainty leads to disputes and lost sales. Two new high-volume merchants are onboarding next month.
- **Finance reconciliation team.** Resolves merchant disputes and reconciles failed-then-recovered payments. Cost: manual reconciliation overhead that grows with failure volume.

## Why now

Two new high-volume merchants are onboarding next month. Operations has said current triage volume will roughly double, and the manual process does not scale to that load. Fixing triage before onboarding avoids a staffing or backlog problem that would otherwise land on the new merchants first.

## MVP scope

A retry service that:
1. Reads the failed-payments queue.
2. Classifies each failure code as retryable or permanent using a defined code mapping.
3. Automatically retries retryable failures with exponential backoff, within a bounded retry limit.
4. Leaves permanent failures in the queue for manual review, unchanged.

**Deferred within MVP:** The retry-limit value, the backoff schedule, and the final code-to-class mapping are set during /definition and validated with the payments team. They are not decided here.

## Out of scope

- **Circuit breaker logic.** Separate reliability concern, and it changes how the gateway behaves under load, not what happens to a failed payment.
- **Proactive fraud screening on retried payments.** Needs its own risk review. Retrying without fraud screening is an accepted MVP risk, flagged below.
- **Merchant-facing retry status dashboard.** Merchant communication is a separate initiative. This MVP reduces the need for merchants to ask, but does not give them visibility.
- **Upstream error handling changes.** Changing how the gateway or issuers report errors is a separate scope. This MVP works with the codes it receives.

## Assumptions and risks

- [ASSUMPTION] Retrying a payment will not create a duplicate charge. This depends on idempotency keys or equivalent deduplication being in place for every retried transaction. Unconfirmed; requires /clarify before scope is locked.
- [ASSUMPTION] Card network and acquirer rules permit automated retries of issuer declines within the proposed limits, and the retry pattern will not trigger network penalties or excessive-retry fees. Unconfirmed; requires /clarify before scope is locked.
- [ASSUMPTION] The existing failure codes are sufficient to classify retryable versus permanent with acceptable accuracy, and the 12% figure is reliable. Unconfirmed; requires /clarify before scope is locked.
- [ASSUMPTION] Payments with a retryable decline code do not include a meaningful fraud signal that automated retry would bypass. Unconfirmed; fraud screening is out of scope, so this is a known gap.
- Risk: a retry could succeed on a payment the cardholder has since disputed or cancelled, creating a chargeback exposure.
- Risk: if merchants are not informed when a retry succeeds or fails, disputes may fall only partly. Merchant communication is out of scope.

## Success indicators

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Operations triage time per day | 2–3 hours (operator-reported) | Under 30 minutes | Operator time logging or shift records. Method to be confirmed. |
| Retryable failures processed without manual triage | 0% (all treated as manual) | Majority of the ~12% retryable share, subject to retry limit | Queue and retry-service logs. |
| Merchant disputes about retry behaviour | [UNKNOWN BASELINE] | Reduction (target to be set by /benefit-metric) | Dispute records, finance team. |
| Finance reconciliation effort on failed-then-recovered payments | [UNKNOWN BASELINE] | Reduction (target to be set by /benefit-metric) | Finance team time or ticket volume. |

## Constraints

Sourced from the operator input. No product constraints file was provided, so nothing below is confirmed against `product/constraints.md`.

- Volume: about 40,000 card payments per day, with two high-volume merchants onboarding next month.
- Timing: triage volume is expected to double on onboarding.
- Payment data handling: the operator has not stated the applicable regime (e.g. PCI DSS scope). Not assumed here; must be confirmed.

[ASSUMPTION] Retry behaviour is subject to PCI DSS and card network rules. Unconfirmed; requires /clarify before scope is locked.

---

## Attribution

**Contributors:**
- Not provided in this session. Operator to supply names and roles.

**Reviewers:**
- Pending.

**Approved By:**
- Pending.

---

## Approval gate

Discovery is **not approved**. Recommended path taken for this non-interactive run: run `/clarify` before approval.

---

## /clarify recommendation

This discovery contains **4** unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- Retrying a payment will not create a duplicate charge. This depends on idempotency keys or equivalent deduplication being in place for every retried transaction.
- Card network and acquirer rules permit automated retries of issuer declines within the proposed limits, and the retry pattern will not trigger network penalties or excessive-retry fees.
- The existing failure codes are sufficient to classify retryable versus permanent with acceptable accuracy, and the 12% figure is reliable.
- Payments with a retryable decline code do not include a meaningful fraud signal that automated retry would bypass.
- Retry behaviour is subject to PCI DSS and card network rules.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will need revision after clarification. The duplicate-charge assumption is the most important to resolve, because a retry without idempotency could double-charge customers.

---

## Skipped steps (non-interactive run)

- **Contributor prompt:** No contributor names were given. Attribution is left pending.
- **`/estimate` (E1):** Skipped. It needs an operator to supply the estimate. Record `"e1": null` in `workspace/state.json` when the pipeline is run interactively.
- **Pipeline state update:** Not written. From the project repository, set `stage: "discovery"`, `health: "green"`, and `updatedAt` for this feature in `.github/pipeline-state.json`, and copy the compliance fields from `.github/context.yml`.
- **Deferred-item registration:** Not run. From the project repository, run `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-failed-payment-retry-triage/discovery.md --feature 2026-12-31-failed-payment-retry-triage`. There are 4 out-of-scope items.