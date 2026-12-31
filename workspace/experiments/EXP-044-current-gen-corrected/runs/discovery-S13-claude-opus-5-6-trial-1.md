# Discovery: Trans-Tasman Retail Payments

**The main finding:** this should not go to approval or `/benefit-metric` yet. Two parts of the brief don't hold as written:

1. **Compliance coverage:** extending the existing SWIFT screening does not establish that the new channel is compliant. It replaces a bank-to-bank wire with a group-book settlement, which raises separate questions in both countries.
2. **Revenue case:** at under $5 per payment, winning back all the lost volume recovers roughly $0.84M-$1.17M in fees, not $4.2M.

**Choices I made in place of your replies**
- **Slug:** `2026-12-31-trans-tasman-payments`
- **Next step:** option 1, run `/clarify`
- **Pilot scope:** narrowed to recipients who bank with the Australian counterpart

I had no file access in this run, so I didn't check product context, reference materials, `context.yml` or the EA registry. Nothing has been saved.

---

**Intended path:** `artefacts/2026-12-31-trans-tasman-payments/discovery.md`
**Status:** Draft, not approved
**Date:** 2026-12-31

## Problem statement

Retail customers who send money to Australia face a 1-2 business day wait and an $18-25 fee per payment through our SWIFT-based service. Most customers with Australian family or business connections use Wise or other remittance services instead. We estimate this costs us about NZD 4.2M in annual payment revenue.

The problem is the speed and cost of small trans-Tasman payments. The proposed group treasury channel is one possible answer, and its feasibility is unproven.

## Who it affects

| Persona | When they hit the problem | Cost or impact |
|---|---|---|
| **Family sender:** NZ retail customer supporting family in Australia | Sending modest, often time-sensitive amounts | On a $200 payment, the fee is 9-12.5% of the value |
| **Customer with Australian business ties:** retail customer paying a supplier, contractor or associate | Paying invoices or shared costs | Delays, uncertain arrival and repeated fees |
| **Australian recipient:** may bank with any Australian institution | Waiting for funds | 1-2 business days without the money |
| **AML/CFT and payments operations staff:** in both entities | Screening, reporting, investigating and reconciling payments | Carry the regulatory and operational risk if responsibilities are unclear |

The personas are drawn from the brief and have not been validated with customer research.

## Why now

- Customers already have faster, cheaper alternatives and are using them.
- The group relationship and reciprocal routing agreement may offer a route competitors lack.
- No regulatory deadline or other fixed trigger was given. The case for urgency rests on competitive loss, so there is time to settle legality before building.

## MVP scope

**Hypothesis to validate:** customers who now use alternatives will choose our service if payments arrive within 2 hours for under $5, and we can operate it compliantly in both countries.

**Included in the pilot**
- A small, invited cohort of existing, identity-verified retail customers
- NZ-to-Australia payments only, up to $10,000
- Recipients with accounts at the Australian counterpart
- Total cost, including any exchange-rate margin, shown before the customer confirms
- Payment status, and a defined process for failed, held, returned or disputed payments
- AML/CFT, sanctions and fraud controls agreed by both entities

**Deferred to full rollout:** recipients at other Australian banks. The "any Australian bank account" goal remains, but an internal group channel only directly reaches accounts at the counterpart. Other banks need an onward domestic payment leg, with its own cost, timing and data requirements.

**Entry condition for any live customer payment:** written legal and compliance sign-off covering both jurisdictions, plus any required regulator approval or non-objection. A small pilot is still a live regulated service.

## Out of scope

- **AU-to-NZ payments:** a future phase, dependent on pilot results.
- **Payments above $10,000:** these stay on SWIFT at existing pricing.
- **Other destination countries:** the group relationship and business case are specific to Australia.
- **Business and institutional customers:** the request is for retail customers, and business due diligence differs.
- **Replacing or repricing the SWIFT service:** it remains the route for larger payments and a possible fallback.

## Assumptions and risks

### Unconfirmed assumptions

[ASSUMPTION] The proposed channel is legally permitted for customer payments in both New Zealand and Australia — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The existing SWIFT AML/CFT process meets all obligations for the new channel — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The Australian counterpart accepts, and can meet, its own reporting, screening and due diligence obligations for these payments — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The reciprocal routing agreement, written for internal treasury flows, can cover third-party customer payments — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Regulators require only standard notifications, not approval, non-objection or changes to registration conditions — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Intraday and end-of-day positions with the counterpart fit within related-party exposure, liquidity and outsourcing limits — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Payments can reach any Australian bank within 2 hours, including evenings, weekends and public holidays — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The service is commercially viable at under $5 after screening, onward payment, fraud, currency and support costs — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The $10,000 limit is in NZD and applies per payment, with no cumulative limit — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Customers left because of price and speed, not exchange rate, user experience or trust — unconfirmed, requires /clarify before scope is locked.

### Risk 1: AML/CFT coverage (potential blocker)

"Compliance is comfortable" is not enough evidence to proceed. The new channel changes the parties, the data flow and the settlement method. Specialist counsel in both countries should confirm the current rules, particularly these points:

- **NZ reporting:** the brief refers to "RBNZ threshold reporting". Prescribed transaction reports go to the NZ Police Financial Intelligence Unit, and the international wire threshold is NZD 1,000, not $10,000. Many pilot payments would therefore be reportable. Check what the current process does, and which agency is now the supervisor.
- **Australian reporting:** the counterpart has separate AUSTRAC obligations. International funds transfer reporting has had no minimum value, so small payments are not exempt.
- **Originator and recipient information:** SWIFT messages carry structured party data. The new channel must provide equivalent required information with each payment.
- **Net settlement:** a single end-of-day position can obscure the underlying customer payments. Each payment must remain individually traceable, screened, reportable and reconcilable.
- **Risk assessment:** the new product and channel need assessment before launch. The group relationship does not remove the need for due diligence on the counterpart.
- **Sanctions:** both jurisdictions' requirements apply, and lists and match handling may differ.
- **Structuring:** a low-cost channel capped at $10,000 invites customers to split larger payments. Monitoring must cover cumulative activity.

### Risk 2: Prudential and settlement exposure (potential blocker)

If the counterpart credits recipients before end-of-day settlement, one entity is extending credit to the other. This raises related-party exposure, liquidity, currency and counterparty-failure questions. RBNZ and APRA requirements may both apply, including RBNZ outsourcing policy if we are in scope.

"Settlement within 2 hours" is also potentially misleading. The recipient may have funds within 2 hours while the two entities settle later. Customer wording should refer to when **funds are available**.

### Risk 3: Revenue case

| Measure | Calculation | Result |
|---|---|---|
| Implied lost payments | $4.2M ÷ $25 to $18 | About 168,000-233,000 a year |
| Fee revenue if **all** return at $5 | Volume × $5 | About **$0.84M-$1.17M** a year |
| Payments needed to recover $4.2M at $5 | $4.2M ÷ $5 | **840,000** a year |

This assumes the $4.2M is fee revenue only. If it includes exchange-rate margin, the result changes. The case must also count revenue lost when existing SWIFT customers move to the cheaper service.

### Other risks

- **Fraud and scams:** faster payments leave less time to stop or recover funds.
- **Price transparency:** a sub-$5 fee may mislead customers if a material exchange-rate margin is not clearly shown.
- **Screening delays:** held payments will miss 2 hours, so the promise needs an exception. Staff must not reveal protected details about suspicious activity.
- **Timeline:** six months is a build estimate. It does not visibly include legal determination, regulator engagement or changes to the agreement.

### What would make this not worth building

- Either jurisdiction prohibits the structure or imposes uneconomic conditions.
- Exposure limits cannot support expected volumes.
- Unit economics are negative after currency margin and cannibalisation.
- Customers mainly choose alternatives for reasons this does not address.

If the group channel fails, the customer problem remains. Other payment routes or a partner should then be compared.

## Directional success indicators

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Time until recipient has funds | 1-2 business days | At least 95% within 2 hours *(proposed percentage)* | Timestamps from customer confirmation to recipient credit, with held payments reported separately |
| Customer fee, up to $10,000 | $18-25 | Under $5, with exchange-rate margin reported separately | Transaction pricing records |
| Trans-Tasman payments retained | [UNKNOWN BASELINE]; about NZD 4.2M annual revenue loss estimated | Increase in the pilot cohort; value to be set in `/benefit-metric` | Cohort payment volumes before and after, plus customer survey |
| Net contribution per payment | [UNKNOWN BASELINE] | Above zero after all costs and cannibalisation | Finance unit-economics model using pilot actuals |
| Regulatory control performance | [UNKNOWN BASELINE] | 100% of payments screened and required reports filed on time | Daily reconciliation of payments, screening records and reports in both entities |

## Constraints

**Stated in the brief**
- NZ-to-Australia only at first
- Under $5 per payment up to $10,000; SWIFT above that
- Customer-facing time of 2 hours
- Pilot before full rollout
- Six-month build expectation
- AML/CFT, sanctions and reporting obligations apply
- Preferred mechanism: the group treasury channel with end-of-day net settlement

**Unconfirmed:** the legal, prudential, agreement and operating-hours constraints are listed as assumptions above. Cross-border sharing of customer information also needs a privacy review.

**Architecture / technical context:** no EA registry data was available. The impact on payment, screening, reporting and treasury systems is unknown.

## Attribution

**Contributors**
- Hamish — [role to confirm] — 2026-12-31

**Reviewers**
- None recorded. Suggested: AML/CFT compliance, legal, treasury, prudential risk, and the Australian counterpart.

**Approved By**
- Pending

---

## /clarify recommendation

This discovery contains 10 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The proposed channel is legally permitted for customer payments in both New Zealand and Australia — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The existing SWIFT AML/CFT process meets all obligations for the new channel — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The Australian counterpart accepts, and can meet, its own reporting, screening and due diligence obligations for these payments — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The reciprocal routing agreement, written for internal treasury flows, can cover third-party customer payments — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Regulators require only standard notifications, not approval, non-objection or changes to registration conditions — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Intraday and end-of-day positions with the counterpart fit within related-party exposure, liquidity and outsourcing limits — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Payments can reach any Australian bank within 2 hours, including evenings, weekends and public holidays — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The service is commercially viable at under $5 after screening, onward payment, fraud, currency and support costs — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The $10,000 limit is in NZD and applies per payment, with no cumulative limit — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Customers left because of price and speed, not exchange rate, user experience or trust — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Next steps

1. **Run `/clarify`**, starting with legal permission and AML/CFT coverage. Ask compliance for its written analysis of **this channel**, and get the counterpart's position too.
2. **Rework the revenue case** with finance, including exchange-rate margin and cannibalisation.
3. **Complete the attribution:** confirm Hamish's role, add reviewers and name an approver. An empty Approved By field will block Definition of Ready.
4. **Run `/estimate`** before `/benefit-metric`. I recommend this over skipping, but it has not been run.

**Pipeline state was not updated.** The artefact save, timing record and out-of-scope deferral registration are also outstanding. The feature's state entry should be written once the discovery is saved and approved.