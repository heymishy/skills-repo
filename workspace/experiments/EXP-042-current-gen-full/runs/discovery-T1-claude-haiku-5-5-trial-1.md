# Discovery: Payment Failure Retry Triage

**Feature slug:** `2026-12-31-payment-failure-retry`
**Artefact path:** `artefacts/2026-12-31-payment-failure-retry/discovery.md`
**Status:** Draft, pending approval

## Run notes (non-interactive)

- **Clarification gate:** The input names a specific problem, a system (failed payments queue), personas, and baseline figures, so the gate does not block. Governance context (data residency, PCI scope, card-scheme rules) is absent, so those constraints are tagged `[ASSUMPTION]` rather than assumed.
- **Contributors:** Not provided. Left as placeholders. Approval requires a named approver, so the status stays Pending.
- **/clarify:** Recommended option 1 (run /clarify). The artefact has six unconfirmed assumptions, so the recommendation block is included below.
- **Product context and reference materials:** No `product/` files or `artefacts/[feature-slug]/reference/` folder were available to me, so none were read.
- **Estimate (E1):** Skipped. A focus-time estimate needs operator input, so `estimate.e1` is recorded as `null`.

---

## Problem

We process about 40,000 card payments per day. When a payment fails (network timeout, temporary issuer decline, or gateway error), it enters a failed payments queue and stays there until an operator reviews it manually. About 12% of these failures are retryable (transient timeouts and temporary decline codes), but they are handled the same as permanent failures. Merchants cannot tell whether to retry, which generates disputes. The operations team spends 2–3 hours per day on manual triage, and finance absorbs extra reconciliation work for disputes.

## Personas

- **Payment operations analyst:** Reviews the failed payments queue each day and decides by hand whether each failure is worth retrying. Cost: 2–3 hours per day, which will roughly double when two high-volume merchants onboard next month.
- **Merchant (integration or finance contact):** Does not know whether a failed payment should be retried, so they raise disputes. Cost: uncertainty about revenue and repeated support contact.
- **Finance reconciliation team:** Reconciles disputed and unresolved failures. Cost: manual overhead that scales with failure volume.

## Why now

Two high-volume merchants onboard next month and the current triage volume will roughly double. The manual process will not scale.

## MVP scope

A retry service that:
1. Reads the failed payments queue.
2. Classifies each failure code as retryable or permanent.
3. Automatically retries retryable failures with exponential backoff.
4. Leaves permanent failures in the queue for manual review.

**Deferred from MVP:** Any change to how failure codes are generated upstream, and any merchant-facing visibility of retry status.

## Out of scope

- **Circuit breaker logic:** A separate reliability concern. Retry behaviour must be validated first.
- **Proactive fraud screening on retried payments:** Requires a separate fraud-risk assessment before retries can be screened.
- **Merchant-facing retry status dashboard:** Adds product and UI scope that is not needed to reduce triage time.
- **Upstream error handling changes:** Owned by gateway and integration teams and outside this initiative's control.

## Assumptions and risks

- [ASSUMPTION] Retrying a payment whose original outcome is unknown (for example, a timeout after the issuer has authorised) must not create a duplicate charge. This depends on idempotency keys being available end to end. Unconfirmed; requires /clarify before scope is locked.
- [ASSUMPTION] Card scheme rules limit retry frequency and attempt count for declined transactions, and the MVP backoff policy must respect them. Unconfirmed; requires /clarify before scope is locked.
- [ASSUMPTION] PCI DSS applies to the failed payments queue and the retry service, so the design must stay within the existing compliance boundary. Unconfirmed; requires /clarify before scope is locked.
- [ASSUMPTION] Gateway and acquirer contracts permit automated re-submission of failed transactions. Unconfirmed; requires /clarify before scope is locked.
- [ASSUMPTION] Failure codes from issuers and gateways are consistent enough to classify retryable versus permanent reliably, and the 12% retryable figure holds across failure sources. Unconfirmed; requires /clarify before scope is locked.
- [ASSUMPTION] Merchant terms cover automatic retries of their transactions. Unconfirmed; requires /clarify before scope is locked.

**Risks:**
- Duplicate charges if retry logic runs on ambiguous outcomes.
- Retry storms during a gateway or issuer outage, which could degrade service or trigger issuer fraud controls.
- Repeated declines could affect merchant standing with acquirers.

## Directional success indicators

- **Operations triage time.** Baseline: 2–3 hours per day (operator-reported). Target: under 30 minutes per day. Measured via: ops time tracking or shift logs.
- **Retryable failures processed without manual triage.** Baseline: 0% automated (all failures are manually triaged today). Target: all failures classified as retryable are retried automatically. Measured via: retry service logs against queue classification.
- **Merchant disputes about retry behaviour.** Baseline: [UNKNOWN BASELINE]. Target: a reduction from baseline. Measured via: dispute log tagged by reason.
- **Retry recovery rate.** Baseline: [UNKNOWN BASELINE]. Target: a measurable share of retryable failures succeed on retry. Measured via: retry outcome logs.
- **Daily failure volume.** Baseline: [UNKNOWN BASELINE] (total failure rate is not stated). Measured via: queue metrics.

## Constraints

Confirmed from the input:
- Triage volume will roughly double when two high-volume merchants onboard next month.

Unconfirmed (see the assumptions above): idempotency, card-scheme retry rules, PCI scope, gateway and acquirer permissions, failure code consistency, merchant terms.

---

## /clarify recommendation

This discovery contains 6 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- Retrying a payment whose original outcome is unknown must not create a duplicate charge. Requires idempotency confirmation.
- Card scheme rules limit retry frequency and attempt count. Backoff policy must comply.
- PCI DSS applies to the failed payments queue and retry service.
- Gateway and acquirer contracts permit automated re-submission.
- Failure codes classify consistently, and the 12% retryable figure holds across sources.
- Merchant terms cover automatic retries.

These must be confirmed or refuted before scope is locked. Running `/benefit-metric` with them unresolved will produce metrics that need revision.

---

## Attribution

**Contributors:**
- [Name — Role — 2026-12-31] (required before approval)

**Reviewers:**
- Pending

**Approved By:**
- Pending (a named approver, ideally non-engineering, is required before Status can be set to Approved)

---

## Approval gate

**Status: Pending.** The discovery is not approved. Recommended next step: run `/clarify` to resolve the six assumptions above, then populate Contributors and Approved By.

---

## Pipeline state (not yet written)

I have no file-write tools in this run, so the state update below must be applied by you. Do not set `stage: "discovery"` as approved until the artefact is approved.

Proposed `.github/pipeline-state.json` entry (apply after approval):

```json
{
  "feature": "2026-12-31-payment-failure-retry",
  "stage": "discovery",
  "health": "green",
  "updatedAt": "2026-12-31",
  "regulated": "[read from context.yml meta.regulated]",
  "complianceProfile": "[regulated if meta.regulated is true, else standard]",
  "complianceFrameworks": "[read from context.yml compliance.frameworks]",
  "sensitiveDataCategories": "[read from context.yml compliance.sensitive_data_categories]"
}
```

Seed `guardrails[]` with `CF-PCI-DSS` (`status: "not-assessed"`) if PCI DSS is listed in `compliance.frameworks`.

**Timing record (not written):** Append to `.github/pipeline-timings.jsonl` with `skill: "discovery"`, `stage: "discovery"`, `storySlug: null`, and the start time of this run.

**Deferred items (not written):** Run `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-payment-failure-retry/discovery.md --feature 2026-12-31-payment-failure-retry` once the artefact is saved.

**E1 estimate:** `"e1": null` (skipped).

---

## eval-run-result.json

```json
{
  "skill": "discovery",
  "caseId": null,
  "model": "claude-haiku-5-5",
  "completedAt": "2026-12-31T00:00:00Z",
  "artefactPath": "artefacts/2026-12-31-payment-failure-retry/discovery.md",
  "dimensionsScored": null,
  "verdict": null
}
```

Replace `completedAt` with the actual completion time. Write this to `workspace/eval-run-result.json` (or the path in `evaluation.output_path`).

<!-- eval-mode: true -->