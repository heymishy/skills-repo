# Discovery run: Trans-Tasman Payments (NZ → AU)

**Run mode:** Non-interactive, single-turn. Choices made on the operator's behalf:
- **Feature slug:** `2026-12-31-trans-tasman-payments` (proposed convention, accepted).
- **/clarify:** Option 1, recommended. Run it before /benefit-metric (see the recommendation block at the end).
- **/estimate (E1):** Skipped. `"e1": null`.
- **Attribution:** Contributors not supplied, so marked Pending. The artefact cannot be approved until they are named.
- **File writes:** This environment has no file tools, so the artefact, state update, timing record, and eval result are shown inline below and must be saved by the operator.

---

## ⚠ Review flags (read before scope is locked)

The request is clear enough to scope, but the proposed mechanism carries a risk that could invalidate the feature as described. Compliance's view that "the existing AML/CFT process covers the requirements" is not supported by the description and needs written legal confirmation.

1. **Regulatory character of the channel.** Customer funds would move NZ → AU to third-party recipients through an intra-group treasury arrangement, with net positions settled at end of day. This may be a regulated remittance or value-transfer service in both NZ and Australia, requiring licensing or registration rather than notification. Treat "standard notifications" as unconfirmed until legal has classified the service.
2. **Screening and travel-rule integrity.** SWIFT screening and reporting depend on message content travelling with each payment. A non-SWIFT channel with netted settlement may not carry originator and beneficiary information end to end, and may break per-transaction audit trails. "Extending the same screening logic" needs a documented data-flow mapping, not an assertion.
3. **The $10,000 boundary creates a structuring incentive.** Routing everything under $10k through the cheaper channel invites splitting. Anti-structuring controls must be designed in, not assumed.
4. **Reciprocal agreement scope.** The existing treasury routing agreement covers internal flows. Whether it can lawfully carry third-party customer payments is unknown and is likely not covered.
5. **Settlement timing and credit exposure.** A recipient credit within 2 hours is compatible with end-of-day netting only if the Australian counterpart pre-funds or extends credit. That is an intraday liquidity and counterparty risk, not just a product detail.

---

## Problem

Enterprise retail customers with family or business connections in Australia currently send international payments via SWIFT, which takes 1–2 business days and costs $18–25 per transaction. Many are moving this volume to Wise and other remittance providers. Operator estimate: about NZD $4.2M annual payment revenue is lost to these alternatives.

*Source: operator input. Revenue figure not yet verified against transaction data.*

## Personas

- **Persona 1: NZ retail customer (sender).** Individual or small-business account holder with regular payments to Australia for family support or supplier payments. Encounters the problem every time they send a payment; cost is the $18–25 fee plus 1–2 days' delay, and often the decision to leave for a competitor.
- **Persona 2: AU recipient.** Family member or business payee receiving funds into an Australian bank account. Impact is delayed or costly receipt.
- **Persona 3: Enterprise compliance and operations.** Responsible for AML/CFT, sanctions screening, and regulatory reporting on the new channel. Bears the risk if the channel is not compliant.

*Specific customer segment and volume data not provided; placeholder: [UNKNOWN — requires clarification].*

## Why now

Competitive pressure: ongoing loss of payment revenue to Wise and remittance services. The operator has not stated a specific trigger (contract renewal, regulatory change, volume threshold). Clarification needed.

## MVP scope

- NZ → Australia payments only.
- Retail enterprise customers, a small pilot cohort first, then full rollout.
- Payments up to NZD $10,000 (or equivalent) via the new channel.
- Customer-facing settlement indicator showing recipient credit within 2 hours.
- Target price under $5 per transaction.

*Deferred within MVP: payments above $10,000 remain on SWIFT (existing pricing); pilot-cohort selection criteria are not yet defined.*

## Out of scope

- **AU → NZ payments.** Deferred to a future phase, contingent on pilot results.
- **Payments above $10,000.** Stay on the existing SWIFT channel.
- **Corporate and treasury payment customers.** This discovery covers retail only.
- **Destinations other than Australia.** Not part of this initiative.
- **Changes to the existing SWIFT flow.** Not in scope.

## Assumptions and risks

- [ASSUMPTION] The NZ→AU channel does not require a new licence or registration beyond standard notifications — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The reciprocal treasury routing agreement can lawfully carry third-party customer payments — unconfirmed, likely not, requires /clarify before scope is locked.
- [ASSUMPTION] The Australian counterparty holds the authority and licences to receive and credit funds for third-party recipients — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Existing SWIFT sanctions screening and RBNZ threshold reporting can be applied to the new channel without loss of travel-rule data — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Netted end-of-day settlement preserves per-transaction records sufficient for AML/CFT reporting and audit — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The 2-hour recipient credit is funded by pre-funding or credit extended by the Australian counterparty, and the associated liquidity and counterparty risk is acceptable — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Sub-$5 pricing is commercially viable and fees are not restricted by any applicable disclosure rules — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The NZD↔AUD conversion method, rate source, and spread disclosure are compliant — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Anti-structuring controls around the $10,000 boundary are feasible — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A 6-month build plus pilot timeline is achievable given the regulatory pre-work — unconfirmed, requires /clarify before scope is locked.

**Commercial risk:** The price target is 70–80% below current per-transaction fees. Net revenue impact depends on volume uplift and is not yet modelled. Retaining the $4.2M at lower unit pricing may yield less revenue than the current figure implies.

## Success indicators

- **Recovered payment volume:** Baseline: NZD $4.2M annual revenue lost to alternatives (operator estimate, [UNVERIFIED]). Target: [UNKNOWN — requires /benefit-metric]. Measured via: payment ledger and customer-cohort analysis.
- **Per-transaction cost:** Baseline: $18–25 (SWIFT). Target: under $5 for payments up to $10,000. Measured via: pricing and billing data.
- **Settlement time:** Baseline: 1–2 business days. Target: recipient credit within 2 hours. Measured via: transaction timestamps from initiation to credit confirmation.
- **Compliance integrity (guardrail):** Baseline: [UNKNOWN BASELINE]. Target: zero unscreened transactions and full travel-rule data retention. Measured via: screening logs and audit sampling.
- **Pilot retention:** Baseline: [UNKNOWN BASELINE] for competitor-using cohort. Target: [UNKNOWN — requires /benefit-metric]. Measured via: customer activity data.

## Constraints

- [ASSUMPTION] NZ AML/CFT Act 2009 obligations apply to the new channel, including reporting and record-keeping — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Australian AML/CTF obligations, including any remittance-provider registration requirements with AUSTRAC, apply to the Australian counterparty and possibly to the enterprise — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] NZ and Australian payment-service licensing and registration requirements apply to the channel — unconfirmed, requires /clarify before scope is locked.
- Timeline: 6 months, including pilot. Regulatory notification lead times are not stated.
- Sanctions screening and RBNZ threshold reporting are required for existing international payments (operator-confirmed).

## Architecture and technical context

- EA registry blast-radius check: `architecture.ea_registry_authoritative` was not provided in this run, so the check is skipped. Confirm before /definition.
- Interacts with the existing SWIFT payment flow, sanctions screening, and treasury routing infrastructure. Dependencies not mapped.

---

## Attribution

**Contributors:**
- [Name — Role — Date]: **Pending**. Not supplied in this run.

**Reviewers:**
- Pending

**Approved By:**
- Pending

**Status:** Draft. Not approved.

<!-- approved-by-required -->

---

## /clarify recommendation

This discovery contains **10 unconfirmed assumptions** that affect scope, legal classification, and benefit measurement. Run `/clarify` before `/benefit-metric`, resolving at minimum:

- Whether the NZ→AU channel is a regulated remittance or value-transfer service in NZ and Australia, and what licence or registration applies.
- Whether the reciprocal treasury agreement lawfully covers third-party customer payments.
- Whether the Australian counterparty can lawfully receive and credit third-party funds.
- How originator and beneficiary data travel with each payment, and whether SWIFT screening applies end to end.
- How per-transaction records are kept under netted settlement.
- How the 2-hour credit is funded and what liquidity and counterparty exposure results.
- The anti-structuring design around the $10,000 boundary.
- The FX method and rate disclosure.
- Commercial modelling of net revenue at $5 per transaction.
- Feasibility of the 6-month timeline given the regulatory pre-work.

Scope should not be locked until the regulatory classification is confirmed in writing by legal.

<!-- eval-mode: true -->

---

## Closing notes (non-interactive run)

- **State update (`.github/pipeline-state.json`):** Not written; no file tools. Intended entry: `stage: "discovery"`, `health: "green"`, `regulated: true`, `complianceProfile: "regulated"`. Health should be set to `"amber"` given the review flags above. Operator to apply and confirm.
- **Timing record:** Not appended; no file tools. Operator to run `appendTimingRecord({skill: "discovery", featureSlug: "2026-12-31-trans-tasman-payments", storySlug: null, stage: "discovery", startedAt: [run start]})`.
- **Deferred items:** Out-of-scope items exist. Operator to run `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-trans-tasman-payments/discovery.md --feature 2026-12-31-trans-tasman-payments`.
- **eval-run-result.json** (for the configured output path):

```json
{
  "skill": "discovery",
  "caseId": null,
  "model": "claude-haiku-5-5",
  "completedAt": "2026-12-31T00:00:00Z",
  "artefactPath": null,
  "dimensionsScored": null,
  "verdict": null
}
```