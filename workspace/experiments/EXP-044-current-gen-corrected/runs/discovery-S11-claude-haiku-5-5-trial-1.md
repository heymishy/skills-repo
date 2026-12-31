# Discovery: Open Banking Consent Management API

**Status:** Draft (not approved)
**Feature slug:** `2026-12-31-open-banking-consent-api`
**Artefact path:** `artefacts/2026-12-31-open-banking-consent-api/discovery.md`
**Run mode:** Non-interactive, single pass. Choices that would normally be confirmed with the operator are recorded below with the option taken and the reason.

---

## Problem

Customers have no practical, granular way to decide which of their financial data third parties can access, and third parties have no sanctioned, consistent channel to request it. Without one, data sharing either happens through unsanctioned means (for example, credential sharing) or does not happen, and customers lose the benefit of comparison, budgeting, and lending services built on their data.

The enterprise wants to provide a single consent-governed API that:
- lets customers grant, scope, time-limit, and revoke sharing of specific data types with specific accredited third parties; and
- lets accredited third parties access only the data a customer has consented to.

The problem is customer control and lawful, auditable sharing. It is not a request for a particular API technology.

## Personas

1. **Retail customer (primary data subject).** Has an active account with the enterprise and wants to share transaction history, balances, or credit card summaries with a comparison or budgeting service. Encounters the problem when a third party asks for access and the customer cannot see or limit what is shared. Impact: loss of control over personal financial information, and no reliable way to stop access.
2. **Accredited third-party integrator (fintech, comparison service, aggregator).** Technical lead responsible for integrating with the API and honouring consent and deletion obligations. Encounters the problem when there is no sanctioned, documented route to customer data. Impact: slower product delivery and higher compliance burden if they must build their own consent handling.
3. **Privacy and compliance officer (internal).** Responsible for demonstrating that every data access is consented, scoped, and revocable. Encounters the problem when sharing cannot be evidenced per data type, per partner, per time window. Impact: regulatory exposure under the Privacy Act and any applicable open banking regime.
4. **Accreditation authority (external, unnamed).** Determines whether a third party may receive data. Its register status must be checked on every call. Impact: the enterprise's controls are only as current as its accreditation lookup.

## Why now

The programme has a six-month launch target with an initial cohort of 10 accredited partners. The stated trigger is the open banking programme itself. The enterprise's privacy team has reportedly reviewed the consent model. The regulatory trigger (whether an open banking or consumer data right obligation is driving the timeline) is not stated and is recorded as an assumption below.

## MVP scope

The smallest launch that tests whether the consent model works end to end:

- **Consent capture in the member portal.** Customer selects data types and one accredited third party, sets a duration of up to 12 months, and confirms. Consent is recorded as an auditable grant.
- **Data types in launch scope:**
  - Transaction history (up to 12 months)
  - Current account balances and available credit
  - Credit card summaries (statement balance, payment due date, utilisation)
  - Enriched insights (spending category breakdown, estimated monthly income, 90-day projected balance). **Conditional on legal sign-off (see Assumptions).**
- **Per-call enforcement.** Every API request is checked against (a) an active, unexpired consent for that data type and partner and (b) the partner's current accreditation status. Any failure returns no data.
- **Revocation.** Customer can revoke in the portal. Revocation blocks all further access immediately and triggers a deletion notice to the partner.
- **Cohort.** Up to 10 accredited partners, onboarded through a controlled process.

Explicitly deferred even within MVP: bulk or batch access, partner self-service onboarding, and consent for joint or business accounts (see Out of Scope).

## Out of scope

1. **Payment initiation.** Third parties cannot move money or initiate payments through this API. *Reason:* a different risk and authorisation model; mixing it into consent would widen the approval surface and delay launch.
2. **Joint, business, and third-party-authorised accounts.** *Reason:* consent authority for these account types is a separate legal question that has not been analysed.
3. **Real-time streaming or event feeds.** Access is request-based only. *Reason:* streaming multiplies the deletion and revocation problem and needs its own design.
4. **Consent for data from other institutions** (aggregated or screen-scraped data). *Reason:* this discovery covers only the enterprise's own data.
5. **Third-party verification of the partner's deletion.** MVP relies on contractual and attestation-based deletion, not technical verification. *Reason:* no reliable verification mechanism is yet defined; this is a known gap, not a solved one.

## Assumptions and risks

- [ASSUMPTION] Enriched insights may be shared with third parties under the same consent as raw data, given they are derived from customer data. Their status as "customer data" under the Privacy Act (and any open banking regime) is unconfirmed, requires /clarify and legal opinion before scope is locked.
- [ASSUMPTION] The jurisdiction is New Zealand, inferred from the Privacy Act reference and the operator's domain. Unconfirmed; requires /clarify before scope is locked.
- [ASSUMPTION] A designated accreditation authority exists and exposes a queryable register with a status lookup suitable for per-call checks. The authority, its API, its latency, and its availability SLA are not named. Unconfirmed; requires /clarify before scope is locked.
- [ASSUMPTION] Deletion of data held by a third party on revocation can be enforced contractually and evidenced by attestation. Technical enforcement is not assumed. Unconfirmed; requires /clarify before scope is locked.
- [ASSUMPTION] The privacy team's approval covers enriched insights specifically, not only the general consent model. The operator reports the team is "comfortable with the approach", but no review record is attached. Unconfirmed; requires /clarify before scope is locked.
- [ASSUMPTION] Insights are derived only from data the customer has consented to share. The brief does not state this. If the analytics engine uses wider data, insights would disclose more than consented, which breaches the stated "no more than consented" requirement. Unconfirmed; requires /clarify before scope is locked.
- [ASSUMPTION] Six months is achievable for 10 partners, including accreditation checks, contracts, and certification of the consent flow. Not validated.

**Risks**
- **R1 (highest): Enriched insights in launch scope on day one.** These are the highest-value and highest-risk data type. They are model outputs, so they can be wrong (for example, an incorrect estimated income). They are also the most likely to be argued as falling outside consent. Recommendation taken: keep insights in the artefact but make their launch inclusion conditional on the legal opinion above. If the opinion is not received in time, launch without insights and add them later.
- **R2: Stale accreditation.** Per-call validation reduces the window but does not remove it if the register lags. Requires a defined maximum staleness and a fail-closed rule.
- **R3: Consent drift.** Consent scope and the data actually returned must be reconciled. Any mismatch is a privacy incident.
- **R4: Deletion is not technically enforceable.** Customer expectations of "delete everything" may exceed what the enterprise can verify.

## Success indicators

| Indicator | Baseline | Target | Measured via |
|---|---|---|---|
| Accredited partners live on the API | 0 | 10 within 6 months | Partner onboarding records and accreditation register |
| Data calls returned without an active matching consent (any data type or partner) | Not applicable (no system yet) | 0 | API gateway logs reconciled against consent records, audited weekly |
| Data calls served after accreditation has lapsed | Not applicable | 0 | Accreditation check logs compared to the register |
| Revocations honoured (no data served after revocation is recorded) | Not applicable | 100% | Revocation event timestamps against access logs |
| Customers completing a consent grant without support contact | [UNKNOWN BASELINE] | [UNKNOWN TARGET, set by product] | Portal analytics |
| Enriched insight accuracy against actual outcomes | [UNKNOWN BASELINE] | [UNKNOWN TARGET, set with analytics team] | Back-test against realised transactions |

/benefit-metric will need to resolve the three UNKNOWN entries.

## Constraints

- **Regulatory:** Privacy Act obligations on consent, purpose, and disclosure. Accreditation required before any data is shared. Any open banking or consumer data right regime that applies (not yet named).
- **Consent:** Maximum 12-month duration. Granular by data type and by partner. Revocable at any time.
- **Timeline:** Launch within six months.
- **Cohort:** 10 initial partners.
- **Technical dependency:** Per-call accreditation lookup depends on an external register whose interface is not yet defined.

No constraints were read from `product/constraints.md`; that file was not provided.

---

## /clarify recommendation

This discovery contains 7 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- Enriched insights are customer data under the Privacy Act and any applicable open banking regime, and can be shared under the same consent as raw data.
- The jurisdiction is New Zealand.
- A designated accreditation authority exists with a queryable per-call status register.
- Deletion on revocation can be enforced contractually and evidenced by attestation.
- The privacy team's approval covers enriched insights specifically.
- Insights are derived only from consented data sources.
- Six months is achievable for 10 partners.

These must be confirmed or refuted before scope is locked. In particular, the enriched insights decision (R1) should not be locked until the legal and derivation questions are answered.

---

## Attribution

**Contributors** (one or more names and roles):
- Pending: the operator must supply names and roles. Not provided in this run.

**Reviewers** (optional):
- Pending

**Approved By** (Name — Role — Date):
- Pending. Must be a named individual before the Status can be set to Approved. A non-engineering approver is expected, and the privacy or legal lead is the appropriate choice for this feature.

---

## Approval gate

**Recommended action: run /clarify first (option 1).** Do not approve this draft as it stands. Enriched insights and the accreditation dependency are unresolved, and approving now would pass both into /definition.

Status remains **Draft**.

---

## Run notes

- **Estimate (E1):** Skipped, because this run is non-interactive. Record `"e1": null` in `workspace/state.json`.
- **Pipeline state and timing record:** Not written. This run has no file access, so `.github/pipeline-state.json`, `.github/pipeline-timings.jsonl`, and the out-of-scope deferral registration (`scripts/register-deferral.js`) must be run once the artefact is saved to the path above. The deferred items are the five Out of Scope entries.
- **Compliance context bridge:** Not applied, because `.github/context.yml` was not provided. Re-run the state update with `meta.regulated` and `compliance.frameworks` set before /benefit-metric.