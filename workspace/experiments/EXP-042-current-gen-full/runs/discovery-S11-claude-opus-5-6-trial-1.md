# Discovery: Consent Management API (Open Banking)

**Run notes**
- **Nothing has been saved.** I have no file access in this session, so the artefact is inline below. I also couldn't check `product/`, reference materials or the EA registry.
- **Slug:** I chose `2026-12-31-consent-management-api`. Save the artefact to `artefacts/2026-12-31-consent-management-api/discovery.md`.
- **Main finding:** launching enriched insights on day one isn't supported by the brief as written. Privacy has reviewed the "overall consent model", but nothing shows it reviewed the disclosure of *inferred* data. I made that tier conditional in the MVP rather than dropping it.

---

**Status:** Draft, awaiting /clarify and approval
**Created:** 2026-12-31
**Programme:** Enterprise open banking

## Problem Statement

Customers have no consented, controllable way to share the financial data we hold about them with the third-party services they want to use. They can't choose which data goes to which party, limit how long access lasts, or withdraw it. Accredited fintechs, comparison services and aggregators therefore have no sanctioned access to that data.

The brief describes the solution more than the problem. It gives no evidence of current customer workarounds, demand or cost, so the scale is [UNKNOWN] (see A1).

## Who It Affects

| Persona | When they hit the problem | Cost or impact |
|---|---|---|
| **Data-sharing customer:** a member using the portal who wants a budgeting, comparison or aggregation service | When connecting a third party, reviewing who has access, or withdrawing it | No granular control today; time or money cost [UNKNOWN] |
| **Accredited third-party product owner:** fintech, comparison service or aggregator | When building or running a service that needs permissioned customer data | No sanctioned feed; commercial impact [UNKNOWN] |
| **Privacy and compliance owner:** internal | When showing that each disclosure matched a valid consent, or handling a complaint or revocation | Carries the regulatory exposure if data is over-shared or not deleted |
| **Open banking partner manager:** internal | When onboarding the cohort or responding to a lost accreditation | Carries delivery risk for 10 partners in 6 months |

**Also affected, but not consenting:** joint account holders, and people identifiable in a customer's transactions.

## Why Now

- The work is part of the enterprise's open banking programme.
- The target is 10 accredited partners within 6 months, or about 30 June 2027 if counted from today.
- The brief doesn't say whether that date is a regulatory deadline or a commercial target. This determines whether scope or date should give way (see A2).

## MVP Scope

**Core launch scope**
1. Customers grant consent in the member portal per data type and per third party, for up to 12 months.
2. Customers can view and revoke active consents at any time.
3. Accredited third parties can access three data types through the API:
   - transaction history, up to 12 months
   - current balances and available credit
   - credit card summaries: statement balance, payment due date and utilisation
4. Consent and accreditation are both validated on every API call. Access is refused if either is invalid.
5. Revocation blocks further access and notifies the third party of its deletion obligation.
6. Consent, access and revocation events are recorded as evidence.
7. The initial cohort is 10 accredited partners.

**Conditional scope: enriched insights**

Spending categories, estimated monthly income and the 90-day projected balance are requested for day one. They enter launch scope only if all of these are resolved:

| Gate | Why it matters |
|---|---|
| **Legal basis and regime coverage** | Insights are created by us, not supplied by the customer or held in core banking. They may be treated differently from raw data under the applicable open banking rules, and use for internal analytics may not cover external disclosure. |
| **Informed consent** | Customers may not know we estimate their income or project their balance. They need to understand, and ideally see, an inference before agreeing to share it. |
| **Leakage between data types** | A customer could share insights but decline transactions, yet the categories still reveal transaction behaviour, possibly including health, religion or other sensitive matters. This tests the commitment not to share more than was consented. |
| **Accuracy and liability** | A third party could use a wrong income estimate in a lending or eligibility decision. Accuracy, correction, explanation and liability all need an owner. |
| **Fitness for external use** | The analytics engine was described as internal. Its quality, licensing and support for external disclosure are unconfirmed. |

**Recommendation:** commit to the core scope now and run the insights review in parallel. If the gates aren't cleared before scope is locked, insights become a fast follow and don't hold up the core launch.

**Smallest useful validation:** one customer grants one accredited partner access to one data type, the partner retrieves only that data, and access stops when the customer revokes.

## Out of Scope

- **Payment or action initiation:** the brief covers data access only, and moving money has a different risk profile.
- **Unaccredited third parties:** accreditation is a stated precondition for receiving any data.
- **Partners beyond the initial 10:** wider onboarding should follow evidence from the first cohort.
- **Transaction history older than 12 months:** this exceeds the stated limit.
- **Other data types, such as loan, investment or identity data:** these aren't in the brief and would need their own consent review.
- **Receiving customer data from other institutions:** this initiative covers outbound sharing only.

## Assumptions and Risks

### Assumptions

[ASSUMPTION] A1: Customers and accredited third parties have material unmet demand for these data types — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A2: The 6-month launch is a commercial target rather than a regulatory deadline — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A3: The governing jurisdiction, open banking regime, technical standards and accreditation authority are identified, and this design conforms to them — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A4: The privacy team's review specifically covered external disclosure of enriched insights, including estimated income and projected balance — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A5: Enriched insights may lawfully be shared under the same consent model and regime as raw banking data — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A6: The internal analytics engine is accurate, explainable, licensed and supported well enough for external use — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A7: Third parties can be legally and contractually required to delete all received data on revocation, including copies, derived data and data passed onward, without conflicting with their own retention duties — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A8: The accreditation authority offers a status source that is current and available enough to support a check on every API call — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A9: One customer's consent is sufficient for joint accounts and for transactions containing other people's information — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A10: Consent managed through the member portal is compatible with the applicable standards and with journeys that start in a third party's app — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A11: Ten accredited partners are identified and can be ready within 6 months — unconfirmed, requires /clarify before scope is locked.

### Risks

| Risk | Consequence | Discovery response |
|---|---|---|
| Insights are disclosed without a valid basis or informed consent | Privacy breach, complaints, loss of trust | Keep insights conditional; obtain a specific written privacy and legal position |
| Deletion can't be verified once data leaves us | The customer promise is stronger than what we can enforce | Agree evidence, timeframe and remedies; word customer messaging to match |
| A third party loses accreditation while holding data | New access is blocked, but existing data remains exposed | Decide what happens to held data and active consents; the brief is silent |
| The accreditation source is unavailable | Either an outage or access by an unverified party | Agree the policy; refusing access is the recommended default |
| Customers are coerced or deceived into consenting | Financial harm, especially to vulnerable customers | Bring fraud and customer-care teams into /clarify |
| Insights delay the whole launch | The partner date is missed | Keep the core launch independent of insights |

**What could make this not worth building:** weak partner or customer demand, a regime that requires a materially different model, or partners who only want insights that we can't lawfully share.

## Directional Success Indicators

Targets marked † are my proposals and need sponsor confirmation.

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Accredited partners live | [UNKNOWN BASELINE], presumed 0 before launch | 10 within 6 months | Partner register matched to production API activity |
| Data responses outside consent scope | [UNKNOWN BASELINE], no API yet | 0 | Reconciliation of access logs against consent records |
| Data served to parties without current accreditation | [UNKNOWN BASELINE], no API yet | 0 | Access logs matched to accreditation status history |
| Access after revocation | [UNKNOWN BASELINE], no API yet | 0 successful calls once revocation is effective | Revocation timestamps compared with access logs |
| Third-party deletion confirmed | [UNKNOWN BASELINE] | 100% within an agreed period† | Partner attestations, plus sampled audits |
| Customers completing consent once started | [UNKNOWN BASELINE] | At least 70%† | Portal funnel analytics |
| Customers who understand what they shared | [UNKNOWN BASELINE] | At least 80% correctly identify data type and recipient† | Usability testing and post-consent survey |

## Constraints

**Stated in the brief**
- Explicit customer consent is required for each data type and each third party.
- No data may be shared beyond what was consented.
- Consent lasts no more than 12 months and can be revoked at any time.
- Third parties must delete all data received under a revoked consent.
- Accreditation is required before any access and is checked on every call.
- Loss of accreditation blocks new access immediately.
- Privacy Act obligations apply. The brief doesn't name the jurisdiction (see A3).
- Consent is given through the member portal.
- The initial cohort is 10 partners within 6 months.

**Not stated**
- Budget, team capacity, data residency, consent-record retention and security standards are [UNKNOWN].

## Architecture / Technical Context

Known dependencies are the core banking system, internal analytics engine, member portal and external accreditation status source. EA registry blast-radius was not checked.

## Attribution

**Contributors:**
- [Name required] — [Role required] — 2026-12-31

**Reviewers:**
- None recorded. The privacy team reviewed the overall consent model, but no reviewer, date or document was supplied.

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains 11 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] A1: Customers and accredited third parties have material unmet demand for these data types — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A2: The 6-month launch is a commercial target rather than a regulatory deadline — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A3: The governing jurisdiction, open banking regime, technical standards and accreditation authority are identified, and this design conforms to them — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A4: The privacy team's review specifically covered external disclosure of enriched insights, including estimated income and projected balance — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A5: Enriched insights may lawfully be shared under the same consent model and regime as raw banking data — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A6: The internal analytics engine is accurate, explainable, licensed and supported well enough for external use — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A7: Third parties can be legally and contractually required to delete all received data on revocation, including copies, derived data and data passed onward, without conflicting with their own retention duties — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A8: The accreditation authority offers a status source that is current and available enough to support a check on every API call — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A9: One customer's consent is sufficient for joint accounts and for transactions containing other people's information — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A10: Consent managed through the member portal is compatible with the applicable standards and with journeys that start in a third party's app — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A11: Ten accredited partners are identified and can be ready within 6 months — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Gate outcome and next steps

**Discovery draft complete, not approved.** I took option 1, **run /clarify now**. Start with A3, A4 and A5, since they decide whether insights can launch on day one.

1. Save the artefact and run `/clarify`.
2. Get a written privacy and legal position on enriched insights.
3. Fill in the contributors, reviewers and a named approver. An empty or Pending **Approved By** field is a hard block at Definition of Ready.
4. Run `/estimate` (my recommended choice over `skip`) before `/benefit-metric`.

**Pipeline housekeeping still to do:**
- Append the timing record.
- After saving, register the out-of-scope items:
  `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-consent-management-api/discovery.md --feature 2026-12-31-consent-management-api`
- After approval, update `.github/pipeline-state.json`, including the compliance fields from `.github/context.yml`. **Pipeline state has not been updated.**