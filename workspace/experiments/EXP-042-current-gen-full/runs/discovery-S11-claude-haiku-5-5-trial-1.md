# Discovery: Open Banking Consent Management API

**Feature slug:** `2026-12-31-open-banking-consent-api`
**Status:** Draft (pending approval)
**Run mode:** Non-interactive, single-turn. Recommended options were selected where the skill asks for a choice. Items the operator would normally supply are marked `[ASSUMPTION]` or `[UNKNOWN]`.

---

## Problem statement

Customers have limited visibility into, and control over, which third parties can access their financial data. Accredited third parties (fintechs, comparison services, aggregators) cannot obtain customer financial data through a standard, consented, auditable channel, so products that depend on that data cannot be built with customer permission.

*[ASSUMPTION] Customers currently share credentials or consent through informal or unaudited routes, or cannot share at all. Current state is unconfirmed and requires /clarify before scope is locked.*

*[ASSUMPTION] Current demand from accredited third parties is confirmed by partner conversations. Source not provided.*

## Personas

1. **Retail customer (member):** An individual with a current account and/or credit card who wants to use a comparison or budgeting service without giving up control of their data. Encounters the problem when deciding whether to share data with a third party. Cost of the problem: unmanaged data exposure and loss of trust, and a higher barrier to using third-party services.
2. **Accredited third-party product owner / integration engineer:** Builds on the API. Encounters the problem when designing a product that needs transaction, balance, or insight data. Cost: cannot ship consented products without a standard integration.
3. **Privacy and compliance officer (internal):** Owns Privacy Act obligations. Encounters the problem when verifying that each data access is authorised. Cost: regulatory exposure if access exceeds consent.
4. **Accreditation authority (external):** Designated body that confirms third-party accreditation. Interacts with the API through an accreditation status check on each call.

## Why now

The enterprise's open banking programme has a committed launch target of 10 accredited partners within 6 months, with the enriched insights tier available from launch.

*[ASSUMPTION] A specific regulatory deadline or designation date drives the timeline. Not stated in input. Requires /clarify.*

## MVP scope

A bounded first release, recommended over the full request as stated:

- **Consent capture and revocation** in the member portal, granular by data type and by accredited third party, with time limits of up to 12 months.
- **Read endpoints for two data types:** current account balances and available credit, and transaction history (up to 12 months).
- **Per-call accreditation validation** against the accreditation authority, failing closed (deny on any failure or timeout).
- **Consent-scope enforcement** at the response layer, so each response contains only the fields and date range consented.
- **Revocation handling** that stops new access immediately and notifies the third party to delete data received.
- **Initial cohort** limited to partners whose accreditation and use case are confirmed.

**Deferred within the first release (conditional):**
- **Credit card summaries:** included only if the privacy review covers card-specific sensitivity.
- **Enriched insights (spending categories, estimated monthly income, 90-day projected balance):** recommended to move behind a gate. See Risks.

## Out of scope

1. **Payment initiation or any write access:** Not in the consent model described. Would need a separate consent and security review.
2. **Access by unaccredited parties:** Explicitly excluded by the accreditation requirement.
3. **Business and joint accounts:** Consent authority for these differs from individual consent and is not addressed in the input.
4. **Cross-border data transfer:** Not addressed in the input. Deferred until data residency is confirmed.
5. **Enriched insights as a day-one launch feature without a completed privacy impact assessment:** Deferred pending the gate in Risks. This is a scope recommendation, not a rejection of the feature.

## Assumptions and risks

**Enriched insights are derived personal information, not "not raw data."** The input frames insights as safe because they come from an analytics engine rather than the core banking system. Under the Privacy Act 2020, information about an identifiable individual remains personal information when derived or inferred. Estimated income and a 90-day balance projection are inferences about a person. Consent for these must be explicit, and their use must stay within the purpose consented to.

*[ASSUMPTION] Consent covers derived insights as a distinct data type with its own consent record. Unconfirmed; the input groups them under the same consent model. Requires /clarify before scope is locked.*

*[ASSUMPTION] The analytics engine's use of member data for insight generation is within the purpose members were told about. Unconfirmed; requires privacy review.*

**Accuracy and correction.** Estimated income and projected balance can be wrong. Customers' rights to request correction apply, and third parties who act on inaccurate projections create downstream harm. A correction and disclaimer mechanism is needed.

*[ASSUMPTION] Correction rights for derived insights are defined and can be propagated to third parties. Unconfirmed.*

**Privacy team sign-off is asserted but not evidenced.** The input states the privacy team has reviewed the consent model and is comfortable. No review record, scope, or date was provided. This artefact cannot rely on it.

*[ASSUMPTION] A written privacy review exists covering the consent model, derived insights, and the 12-month retention. Unconfirmed; attach the record before approval.*

**Revocation deletion cannot be technically verified by the enterprise.** Requiring third parties to delete data is a contractual and attestation control, not a technical one, unless the third party's systems are integrated.

*[ASSUMPTION] Accreditation terms include deletion attestation, audit rights, and a defined response window. Unconfirmed.*

**Per-call accreditation dependency.** Every call depends on the accreditation authority's availability and latency. An outage would block all access. The fail-closed behaviour is correct for privacy but needs an agreed availability target and a cached-status policy with a short maximum age.

*[ASSUMPTION] The accreditation authority offers a status check API with an agreed SLA. Unconfirmed.*

**Timeline risk.** Six months to 10 live partners, with insights on day one, is tight given the consent model, accreditation integration, and privacy assessment for derived data.

*[ASSUMPTION] Team capacity and partner readiness support 10 partners by launch+6 months. Unconfirmed.*

**Data minimisation.** The consent grant must map exactly to response fields. Over-disclosure is the highest-severity failure in this design. The input says "we will not share more data than was consented," but enforcement is not described.

## Constraints

- Privacy Act 2020 obligations on collection, use, disclosure, access, and correction of personal information, including derived information.
- Accreditation required before any data access, validated per call.
- Consent maximum duration of 12 months; transaction history limited to 12 months.
- Revocation must stop new access immediately and trigger deletion by the third party.
- Launch target: 10 accredited partners within 6 months (by approximately 2027-06-30).

*[ASSUMPTION] Applicable regulatory framework beyond the Privacy Act (for example, a customer data right or open banking designation) is confirmed and its obligations are fully captured here. Unconfirmed; requires /clarify.*

## Success indicators

1. **Access outside consent scope:** Baseline: `[UNKNOWN BASELINE]`, as no API exists. Target: 0 instances, verified by automated response audit. Measured via: response-layer audit log compared to consent records.
2. **Accreditation check coverage:** Baseline: N/A. Target: 100% of data calls preceded by a valid accreditation check. Measured via: API gateway logs.
3. **Revocation propagation:** Baseline: N/A. Target: new access blocked within a defined window (value to be set by the operator). Measured via: revocation timestamp versus last successful call.
4. **Partner go-live:** Baseline: 0. Target: 10 accredited partners live within 6 months. Measured via: partner onboarding tracker.
5. **Customer consent completion rate:** Baseline: `[UNKNOWN BASELINE]`. Target: to be set by /benefit-metric. Measured via: portal funnel analytics.
6. **Consent-related complaints:** Baseline: `[UNKNOWN BASELINE]`. Target: no increase versus pre-launch baseline. Measured via: complaints log.

## Attribution

**Contributors:**
- `[Name — Role — Date not provided in run; to be completed]`

**Reviewers:**
- Pending

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains 10 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- Consent covers derived insights as a distinct data type with its own consent record.
- The analytics engine's use of member data for insight generation is within the purpose members were told about.
- Correction rights for derived insights are defined and can be propagated to third parties.
- A written privacy review exists covering the consent model, derived insights, and the 12-month retention.
- Accreditation terms include deletion attestation, audit rights, and a defined response window.
- The accreditation authority offers a status check API with an agreed SLA.
- Team capacity and partner readiness support 10 partners by launch+6 months.
- Current customer access routes and the problem's current state.
- The regulatory trigger and deadline behind the 6-month timeline.
- Applicable regulatory framework beyond the Privacy Act is fully captured.

These must be confirmed or refuted before scope is locked. Running `/benefit-metric` with unresolved assumptions will produce metrics that need revision.

---

## Approval gate (recommended option selected)

**Option 1 selected: run `/clarify` before approval.**

Reason: the enriched insights tier raises a privacy question that the current draft cannot resolve, and the privacy review is asserted but not evidenced.

**Before approval, the following must be attached or confirmed:**
- Written privacy review record covering derived insights
- Accreditation authority SLA and terms
- Confirmed applicable regulatory framework

**Recommendation on enriched insights:** Keep them in the programme but move them to a conditional tier that launches only after a completed privacy impact assessment for derived data. This does not block the 10-partner target, which can be met with balances and transactions.

---

## Pipeline state

I cannot write `.github/pipeline-state.json` or `workspace/eval-run-result.json` in this run because I have no file-write tools. The intended updates are:

- `pipeline-state.json`: feature `2026-12-31-open-banking-consent-api`, `stage: "discovery"`, `health: "green"`, `regulated: true` (confirm against `context.yml`), `complianceProfile: "regulated"`, `complianceFrameworks` and `sensitiveDataCategories` from `context.yml`.
- Timing record appended to `.github/pipeline-timings.jsonl`.
- Deferred items from the Out of Scope section registered via `scripts/register-deferral.js`.

**Proposed `eval-run-result.json` content:**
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

<!-- eval-mode: true -->