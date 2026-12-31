# Discovery draft: Consent Management API

**Not ready to approve. The main issue is enriched insights.** The brief says the privacy team is comfortable with the "overall consent model". It doesn't say they assessed sharing inferred data such as estimated income and projected balance. I've made insights a **conditional** part of launch, which departs from your request for a day-one commitment.

**Choices I made because no one could reply**

| Prompt | Option taken |
|---|---|
| Clarification gate | Proceeded, as the brief is specific enough to scope. Gaps are tagged as assumptions. |
| Feature slug | `2026-12-31-consent-management-api` |
| Enriched insights | Conditional on a specific sign-off, not in the committed MVP |
| Next step | Option 1, run `/clarify` before approval |
| Estimate (E1) | Run `/estimate`, after `/clarify` settles the insights scope |

I had no file access, so **nothing has been saved**. I also couldn't check `product/`, reference materials, the EA registry setting or `templates/discovery.md`.

---

# Discovery: Consent Management API

**Status:** Draft, awaiting /clarify
**Feature slug:** `2026-12-31-consent-management-api`
**Intended path:** `artefacts/2026-12-31-consent-management-api/discovery.md`
**Created:** 2026-12-31
**Programme:** Enterprise open banking

## Problem Statement

Customers have no means, under this programme, of giving an accredited third party controlled access to their financial data. They can't choose what is shared, with whom or for how long, and they can't withdraw that permission. Fintechs, comparison services and aggregators therefore have no permissioned route to build services on this data.

**Evidence gap:** The brief describes a solution and its aims, not the current pain. It doesn't say how customers share data today, how often they need to, or what it costs them. This statement is inferred from the aims and needs confirming.

## Who It Affects

| Persona | When they meet the problem | Cost or impact |
|---|---|---|
| **Data-sharing customer:** a member who wants to use a budgeting, comparison or lending service | When a third party needs their financial data | No granular or revocable control. May also be harmed by an inaccurate inference about them. |
| **Accredited third-party product owner:** at a fintech, comparison service or aggregator | When building or onboarding a service that needs bank data | No permissioned data source to build on |
| **Privacy and compliance officer:** internal | When asked to show that a disclosure matched a consent | Accountable for over-sharing, unclear consent and unverified deletion |
| **Customer support agent:** internal | When a customer disputes a disclosure, a revocation or an insight | Needs a consent and disclosure history to resolve it |

## Why Now

- The API is part of the enterprise's open banking programme.
- The target is 10 accredited partners within 6 months, or about **30 June 2027** if counted from today.
- The brief doesn't say whether the date is regulatory, contractual or internal. That determines whether scope or date should give way under pressure.

## MVP Scope

The MVP should show that customers will grant and manage consent, and that accredited partners can build on the data without any disclosure exceeding that consent.

**Committed for launch**

1. Granting consent in the member portal, per data type and per third party, for up to 12 months.
2. Viewing and revoking consent at any time, with new access blocked on revocation or expiry.
3. Three data types:
   - transaction history, up to 12 months
   - current balances and available credit
   - credit card summaries (statement balance, due date, utilisation)
4. Consent and accreditation checks on every API call, with access denied if either is invalid.
5. A deletion notice to the third party on revocation, with its acknowledgement recorded.
6. An auditable record of consents, disclosures, refusals and revocations.
7. An initial cohort of up to 10 accredited partners.

**Conditional for launch: enriched insights**

This covers spending categories, estimated monthly income and the 90-day projected balance. It joins the launch only if every condition below is met before scope is locked. Otherwise it is deferred to a later release.

| Condition | Why it matters | Suggested owner |
|---|---|---|
| Privacy and legal assess insights **specifically** | They are new personal information created by the enterprise, not data the customer supplied. Approval of the general model may not cover them. | Privacy lead, Legal |
| Their status under the open banking regime is confirmed | Derived data may be treated differently from core account data, so the regime's permissions and protections may not extend to it. | Legal, Compliance |
| Customers can understand what they are sharing | "Estimated income" needs a plain explanation and its own consent choice, never bundled with transactions. | Product, Privacy |
| Accuracy, correction and dispute handling are agreed | A partner could rely on a wrong estimate in a lending or eligibility decision. | Analytics owner, Risk |
| Permitted partner uses and liability are agreed | The enterprise becomes the source of an inference, not only a conduit for records. | Legal, Commercial |

If sign-off is partial, assess the three insights separately. Spending categories describe past activity, while estimated income and projected balance are predictions with greater potential for harm.

## Out of Scope

- Payment or action initiation: this initiative covers read access to data only.
- Access by unaccredited third parties: accreditation is a precondition for receiving any data.
- Operating the accreditation scheme: the designated authority decides accreditation, and this product only checks status.
- Partners beyond the initial 10: wider onboarding waits for evidence from the first cohort.
- Transaction history older than 12 months: this exceeds the limit in the brief.
- Data types not listed in the brief, such as loans, investments and identity documents: each needs its own consent and privacy assessment.
- New insight types or changes to the analytics engine: this initiative considers only the three existing outputs.

## Assumptions and Risks

### Assumptions

[ASSUMPTION] Privacy team approval covers enriched insights specifically, including inferred income and projected balance — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The applicable open banking regime permits derived insights to be shared through this API — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The governing jurisdiction, Privacy Act and accreditation authority have been identified, and their rules match the consent model in the brief — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Consent by data type and third party is sufficient without also recording the purpose of use — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Third parties can be legally required to delete all data on revocation, including derived copies and data passed onward, without conflicting retention duties — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The accreditation authority offers a status source current and available enough to check on every API call — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A consent journey that runs through the member portal satisfies any mandated open banking standard — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] One customer's consent is sufficient for joint accounts and accounts with delegated authority — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Ten accredited partners are willing and able to integrate within 6 months — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Third parties value enriched insights significantly more than raw transactions — unconfirmed, requires /clarify before scope is locked.

### Risks

| Risk | Consequence | Response to explore |
|---|---|---|
| Insights are shared on the strength of a general privacy review | Unlawful or unexpected disclosure, and loss of customer trust | Hold insights behind the conditions above |
| An inaccurate income or balance estimate informs a partner's decision | Customer harm, complaints and liability | Accuracy evidence, correction route and use restrictions |
| Deletion can't be technically verified once data has left the enterprise | "Must delete" becomes a promise to customers that can't be proven | Contract terms, attestation, audit rights and accurate customer wording |
| The accreditation source is stale or unavailable | Data goes to an ineligible party, or all partners lose service | Agree a freshness limit and fail-closed behaviour |
| A partner loses accreditation while holding customer data | Blocking new access leaves existing data unaddressed | Define the treatment of data already held and customer notification |
| Transactions reveal sensitive matters or other people's information | Customers disclose more than they realise | Assess in the privacy review and explain at consent |
| Coerced or poorly understood consent | Vulnerable customers are harmed | Consent comprehension testing and a safe revocation route |

**What could make this not worth building:** low customer willingness to consent, too few ready partners, or partners who only want insights that can't be cleared.

## Directional Success Indicators

Targets marked † are my proposals for `/benefit-metric` to test. The others come from the brief.

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Accredited partners live | 0 on this API (not yet built) | 10 within 6 months | Partner register matched to production API activity |
| Disclosures outside active consent | [UNKNOWN BASELINE] for existing sharing channels | 0 | Reconciliation of disclosure logs against consent records |
| Calls served to unaccredited parties | 0 on this API (not yet built) | 0 | API logs matched to accreditation status history |
| Customers completing a consent they start | [UNKNOWN BASELINE] | ≥ 70%† | Member portal funnel analytics |
| Customers who can correctly say what they shared, and with whom | [UNKNOWN BASELINE] | ≥ 80%† | Moderated testing before launch, then a post-consent survey |
| Revocations with deletion acknowledged by the partner | [UNKNOWN BASELINE] | 100%, within a period to be agreed† | Revocation events matched to partner acknowledgements |

## Constraints

**Stated in the brief**

- Explicit customer consent is required for each data type and each third party.
- Data shared must not exceed what was consented to.
- Consent lasts no more than 12 months and can be revoked at any time.
- Third parties must delete data received under a consent when it is revoked.
- Accreditation is checked on every API call, and loss of accreditation blocks new access immediately.
- Privacy Act obligations apply.
- Launch is targeted within 6 months with 10 partners.
- Enriched insights come from the internal analytics engine, not the core banking system. This adds a second source system and owner.

**Not provided:** budget, team capacity, mandated security or API standards, and record-retention rules.

## Architecture / Technical Context

The known touchpoints are the member portal, core banking system, internal analytics engine and accreditation status source. EA registry blast-radius was not checked.

## Attribution

**Contributors:**
- Hamish — Role to be confirmed — 2026-12-31

**Reviewers:**
- None recorded. The privacy team's earlier review needs a named reviewer, date and scope before it can be cited here.

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains 10 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] Privacy team approval covers enriched insights specifically, including inferred income and projected balance — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The applicable open banking regime permits derived insights to be shared through this API — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The governing jurisdiction, Privacy Act and accreditation authority have been identified, and their rules match the consent model in the brief — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Consent by data type and third party is sufficient without also recording the purpose of use — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Third parties can be legally required to delete all data on revocation, including derived copies and data passed onward, without conflicting retention duties — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The accreditation authority offers a status source current and available enough to check on every API call — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A consent journey that runs through the member portal satisfies any mandated open banking standard — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] One customer's consent is sufficient for joint accounts and accounts with delegated authority — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Ten accredited partners are willing and able to integrate within 6 months — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Third parties value enriched insights significantly more than raw transactions — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

# Gate result and next steps

**`/benefit-metric` stays blocked** until the assumptions are resolved and a named person approves the discovery. An empty or pending Approved By field also causes a hard block at Definition of Ready.

1. **Ask the privacy team first:** "Did your review specifically cover sharing estimated income, projected balance and spending categories with third parties? If so, where is that recorded, and on what conditions?"
2. Run `/clarify`, starting with the insights and jurisdiction assumptions.
3. Run `/estimate`, then complete the attribution and approval.

**Repository steps still to do**
- Save the artefact to the intended path and check it against `templates/discovery.md`.
- Once saved, run `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-consent-management-api/discovery.md --feature 2026-12-31-consent-management-api`.
- Append the timing record. No start time was captured in this run.
- Once approved, update `.github/pipeline-state.json`, including the compliance and governance fields from `.github/context.yml`. **Pipeline state has not been updated.**