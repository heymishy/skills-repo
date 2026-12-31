# Discovery: Trans-Tasman payments (NZ to Australia)

**Slug:** `2026-12-31-trans-tasman-payments` (recommended option taken)
**Status:** Draft, not approved
**Date:** 2026-12-31

**Resolve these before committing to a build or a date:**
1. **The routing agreement covers internal treasury flows.** Nothing provided shows it permits customer payments.
2. **AML/CFT coverage is not yet demonstrated.** A new channel may not trigger the screening and reporting that the SWIFT flow does. The Australian end carries its own obligations.
3. **"Standard notifications" may understate the work.** If any regulator approval or non-objection is needed, the six-month plan is at risk.
4. **Currency conversion is not mentioned.** The exchange rate margin affects whether this is cheaper than Wise, and whether it pays.

## Problem statement

Retail customers with family or business connections in Australia find the current SWIFT-based payment slow (1–2 business days) and expensive (NZD 18–25 per transaction). Most of these customers are reported to use Wise or other remittance services instead. The estimated loss is NZD 4.2M in annual payment revenue.

## Who it affects

These personas are inferred from your description and have not been validated.

| Persona | When they hit the problem | Cost or impact |
|---|---|---|
| **Family sender:** NZ retail customer supporting or repaying family in Australia | Sending regular or urgent money | Pays NZD 18–25 and waits 1–2 business days, or leaves for another provider |
| **Business-connected sender:** NZ retail customer paying a business contact in Australia | Paying an invoice or obligation with a due date | Fee and delay, or the effort of using a separate service |
| **Compliance and operations staff** (internal) | Screening, investigating and reporting payments | Would carry a new channel's alerts, exceptions and reporting |

## Why now

The competitive gap is felt keenly and revenue is being lost to alternatives. No specific trigger or deadline was given.

## MVP scope

**Gate before build:** written confirmation from legal, compliance, regulatory and treasury that customer payments may use this channel, and on what conditions.

**Pilot:**
- A small cohort of retail customers
- NZ to Australia only
- Payments up to NZD 10,000 (currency assumed)
- Price under NZD 5
- Customer-facing completion within 2 hours
- Screening, reporting, fraud controls and failed-payment returns working from the first transaction

"Any Australian bank account" remains the goal. Accounts at other Australian banks need an onward domestic payment from your counterpart, so the 2-hour promise must be tested for them separately.

## Out of scope

| Item | Reason | Source |
|---|---|---|
| Australia-to-NZ payments | Future phase, dependent on pilot performance | Stated |
| Payments above NZD 10,000 on the new channel | These stay on SWIFT at existing pricing | Stated |
| Corridors other than NZ to Australia | The channel depends on the Australian counterpart | Proposed |
| Scheduled and recurring payments | Not needed to test speed, price and demand | Proposed |

## Assumptions and risks

### Assumptions

- [ASSUMPTION] The reciprocal routing agreement permits, or can be amended to permit, customer payments — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Existing AML/CFT screening and reporting will operate correctly on a non-SWIFT channel — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Australian-side AML/CTF, sanctions and reporting obligations are met by the counterpart — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Only notifications, not approvals or non-objections, are needed in either country — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] End-of-day net settlement through group treasury is permitted and within related-party exposure and liquidity limits — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The counterpart can credit accounts at any Australian bank within 2 hours, including outside business hours — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A fee under NZD 5 plus the exchange rate margin is competitive with Wise and covers cost — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The NZD 4.2M figure is a sound estimate and a material share is recoverable — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Customers will switch back for this price and speed — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A build and pilot readiness fit within 6 months — unconfirmed, requires /clarify before scope is locked.

### Points to check with compliance and regulatory teams

These are prompts for your specialists, not confirmed obligations.

- **Reporting recipient:** you mention "RBNZ AML/CFT threshold reporting". NZ prescribed transaction reports go to the Police Financial Intelligence Unit, not RBNZ. Please confirm what the current flow actually files, and who your AML/CFT supervisor now is.
- **NZ wire transfer duties:** do originator and beneficiary information travel with each payment, and do reports trigger for international transfers of NZD 1,000 or more?
- **Netting:** end-of-day net settlement must not replace screening, records or reporting for each individual payment.
- **Australia:** AUSTRAC obligations changed under the 2024 amendments, so the counterpart should assess this flow against current rules.
- **Prudential and legal:** check outsourcing and separability requirements, related-party limits, and whether netting holds if either entity fails.
- **Customer protection and privacy:** check fee and exchange rate disclosure, scam liability, and cross-border transfer of personal information.

### Risks

- **Compliance comfort without a documented assessment:** a gap could stop the pilot or lead to a breach.
- **Intraday exposure:** the counterpart pays recipients before the group settles.
- **Fraud and scams:** faster payments leave less time to stop or recover funds.
- **Splitting payments:** customers may break up amounts to stay under NZD 10,000. Monitoring should detect this.
- **Revenue:** at NZD 5 in fees alone, replacing NZD 4.2M would take at least 840,000 payments a year. Lower pricing will also reduce revenue from customers who use SWIFT today. The exchange rate margin is therefore central to the case.
- **Customer wording:** "settled within 2 hours" could mislead, since interbank settlement happens at end of day. "Recipient credited" is clearer.

**What could make this not worth building:** the agreement or regulators do not allow the channel, compliance costs remove the margin, or the total price does not beat alternatives.

## Success indicators

Targets marked "proposed" need your agreement.

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Time until recipient is credited | 1–2 business days | Within 2 hours for at least 95% of payments (percentage proposed) | Timestamps from instruction to Australian credit |
| Fee per payment up to NZD 10,000 | NZD 18–25 | Under NZD 5 | Pricing and fee ledger |
| Total cost to customer, including exchange rate | [UNKNOWN BASELINE] | At or below Wise for sampled amounts (proposed) | Regular price comparison |
| Pilot customers who use it again | [UNKNOWN BASELINE] (new service) | At least 50% within 90 days (proposed) | Transaction data |
| Recovered annual revenue | NZD 0 recovered, against NZD 4.2M estimated loss | To be set once the loss model is validated | Finance reporting for returning customers, net of lost SWIFT fees |
| Payments screened, and reportable payments filed on time | [UNKNOWN BASELINE] | 100% | Reconciliation of payments to screening logs and filed reports |

## Constraints

- Price under NZD 5 for payments up to NZD 10,000
- Payments above that use SWIFT at existing pricing
- NZ to Australia only at launch
- AML/CFT obligations apply, including sanctions screening and threshold reporting
- Regulatory notifications are required before launch
- 6-month build, with a small pilot before full rollout
- Proposed mechanism: the internal routing channel, with end-of-day net settlement in treasury books

## /clarify recommendation

This discovery contains 10 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- The reciprocal routing agreement permits, or can be amended to permit, customer payments
- Existing AML/CFT screening and reporting will operate correctly on a non-SWIFT channel
- Australian-side AML/CTF, sanctions and reporting obligations are met by the counterpart
- Only notifications, not approvals or non-objections, are needed in either country
- End-of-day net settlement through group treasury is permitted and within related-party exposure and liquidity limits
- The counterpart can credit accounts at any Australian bank within 2 hours, including outside business hours
- A fee under NZD 5 plus the exchange rate margin is competitive with Wise and covers cost
- The NZD 4.2M figure is a sound estimate and a material share is recoverable
- Customers will switch back for this price and speed
- A build and pilot readiness fit within 6 months

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

## Attribution

**Contributors:**
- Hamish ([redacted-email]) — Role to be confirmed — 2026-12-31

**Reviewers:**
- None yet

**Approved By:**
- Pending

---

## Session notes

- **Next step:** I recommend option 1, run `/clarify`. Start with the agreement, AML/CFT and regulatory approval questions.
- **Before approval:** add all contributors, reviewers and a named approver. An empty "Approved By" blocks Definition of Ready.
- **Estimate (E1):** skipped, so record `"e1": null`.
- **Not checked:** I had no product context, `context.yml`, EA registry or reference files.
- **Not done:** I can't write files or run commands here, so the artefact is not saved and pipeline state and timings are **not** updated.
- **To do after saving** to `artefacts/2026-12-31-trans-tasman-payments/discovery.md`:
  - Add the feature to `.github/pipeline-state.json` with `stage: "discovery"`, plus the compliance fields from `context.yml`.
  - Append the timing record.
  - Run `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-trans-tasman-payments/discovery.md --feature 2026-12-31-trans-tasman-payments`.