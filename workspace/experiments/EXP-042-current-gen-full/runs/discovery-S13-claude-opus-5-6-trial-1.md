# Discovery: Trans-Tasman Low-Cost Payments (NZ to Australia)

**Slug:** `2026-12-31-trans-tasman-payments`
**Status:** Draft, not approved
**Date:** 2026-12-31

## Must resolve before scope is locked

1. **The channel is agreed for internal treasury flows, not customer payments.** Moving customer money through it changes its legal character. The existing agreement, controls and any regulatory treatment may not carry over.
2. **Extending the current AML/CFT screening may not be enough.** Screening is one obligation. Transaction reporting, originator and beneficiary information, and the Australian side's own obligations are separate, and may currently depend on SWIFT message data that this channel removes.
3. **"Standard notifications" is untested.** Some items may need regulator engagement, non-objection or approval, which could break the 6-month plan.
4. **The $4.2M is not recoverable at the target price on current volumes.** See the revenue check under Success indicators.

## Problem statement

Retail customers who send money to Australia face a 1–2 business day wait and an $18–25 fee per payment. Most customers with family or business connections there use Wise or other remittance services instead. The enterprise estimates this costs it about NZD 4.2M a year in payment revenue.

The problem is the speed and cost of sending money. The internal routing channel is a proposed solution, recorded below as a hypothesis.

## Who it affects

| Persona | When they hit the problem | Cost to them |
|---|---|---|
| **Family sender:** retail customer supporting relatives in Australia | Sending modest, often repeated or urgent amounts | The fee is a large share of a small payment (9–12.5% of $200), plus the delay |
| **Customer with Australian business ties:** retail customer paying a supplier, contractor or associate | Paying an invoice or shared cost by a due date | Late payment risk, and fees on each payment |
| **Australian recipient:** may bank anywhere in Australia | Waiting for funds | Uncertain arrival time |
| **Financial crime and payments operations staff** | Screening, reporting, investigating and recalling payments | Less time to intervene when payments complete in 2 hours |

The brief identifies the first two groups. Their usage details are inferred and need customer evidence. It is also unclear whether business entities are in scope or only individuals.

## Why now

- Customers are already using faster, cheaper alternatives.
- The brief describes shared group infrastructure and a reciprocal routing agreement, which may offer a quicker starting point than a new partnership.
- No external deadline was given. Urgency is commercial, so there is room to settle the regulatory position before build.

## Proposed approach (hypothesis, not a decision)

The NZ entity processes the instruction, the Australian counterpart credits the recipient, and the two entities settle net positions at end of day through treasury books.

**Main challenge:** the recipient is paid before the entities settle. This creates an intragroup exposure on customer flows until end of day. Netting also separates individual customer payments from the settlement movement, so each payment needs its own complete audit trail.

**Alternatives to compare before committing:**
- Repricing or speeding up the existing SWIFT service
- Using the counterpart as a formal correspondent, with full payment messaging
- Partnering with a licensed cross-border payment provider

## MVP scope

A capped pilot testing whether customers will choose this service over their current provider, and whether each payment can be fully screened, reported and traced.

**In scope:**
- NZ-to-Australia payments up to $10,000, for a small invited cohort of existing retail customers
- Recipients with accounts at the Australian counterpart
- Total cost, exchange rate and expected arrival time shown before the customer confirms
- Screening, reporting and record-keeping for every payment
- Handling for held, rejected, returned and recalled payments
- Cohort, value and daily exposure limits, with the ability to stop the pilot

**My scoping recommendation:** the brief asks for "any Australian bank account". I have limited the pilot to counterpart accounts because crediting other banks needs an additional Australian payment leg, with its own rules, cost and timing. If that leg is confirmed early, bring it into the pilot. It is required for full rollout.

**Entry condition for the pilot:** written NZ and Australian legal and compliance positions on the customer-payment use of the channel. Obtain these before committing to the build, not just before launch.

## Out of scope

- **Australia-to-NZ payments:** future phase, dependent on pilot performance.
- **Payments above $10,000:** remain on SWIFT at existing pricing.
- **Recipients at other Australian banks, for the pilot only:** deferred until the onward payment leg is confirmed.
- **Other destination countries:** the proposed channel is specific to the Australian counterpart.
- **Changes to internal treasury flows:** customer flows must be distinguishable from these.

## Assumptions and risks

### Unconfirmed assumptions

[ASSUMPTION] A1: The reciprocal routing agreement permits third-party customer payments, not only internal treasury flows — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A2: Both entities' existing licences, registrations and regulatory permissions cover this service — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A3: Compliance's comfort with the existing AML/CFT process was based on this channel and its net settlement design, not only on the SWIFT flow — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A4: Transaction reporting and originator and beneficiary information will work without SWIFT messages — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A5: The Australian counterpart accepts, and can meet, its own screening, reporting and record-keeping obligations for these payments — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A6: Regulatory engagement is limited to notifications and fits within 6 months — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A7: Intragroup exposure before end-of-day settlement fits within both entities' prudential and internal limits — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A8: The counterpart can credit accounts at any Australian bank within 2 hours, including outside business hours — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A9: The under-$5 price is commercially viable and its relationship to any exchange rate margin is defined — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A10: The NZD 4.2M loss estimate is sound and price and speed are the main reasons customers leave — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A11: The $10,000 limit is in NZD and applies per payment, with no cumulative limit yet defined — unconfirmed, requires /clarify before scope is locked.

### Key risks

| Risk | Why it matters | Response needed |
|---|---|---|
| **Channel resembles informal value transfer** | Customer funds paid out in one country against net book settlement could obscure the payment trail | Legal characterisation in both countries, and payment-level traceability |
| **Reporting gap** | If reports are triggered by SWIFT messages, payments here could go unreported | Map each obligation to its trigger, data source and accountable entity |
| **Structuring** | A price and channel change at $10,000 encourages splitting payments | Cumulative limits and linked-payment monitoring |
| **Scams and mule accounts** | Fast payments leave less time to stop or recover funds | Fraud controls and recall arrangements suited to a 2-hour window |
| **Counterparty failure or dispute** | Recipients may be paid before settlement, or customers debited without payout | Defined liability, exposure limits and failure handling |
| **Misleading completion message** | "Settled" could be shown while funds are unavailable or interbank settlement is outstanding | Base the message on confirmed recipient credit |

**What could make this not worth building:** an adverse legal position on the channel, approval timelines that remove the speed advantage over alternatives, or unit economics that fail at under $5.

## Directional success indicators

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Time to recipient credit | 1–2 business days | Within 2 hours; required percentage to be set | Instruction time to confirmed credit time |
| Customer fee, up to $10,000 | $18–25 | Under $5, with exchange rate margin reported separately | Payment pricing records |
| Payment revenue lost to alternatives | About NZD 4.2M a year | Net reduction; amount to be set after the revenue check | Product revenue, less lost SWIFT revenue |
| Pilot customers choosing this service again | [UNKNOWN BASELINE] | Proposed: at least 50% make a second payment within 90 days | Payment records for the cohort |
| Payments with complete screening, reporting and audit records | [UNKNOWN BASELINE] for this channel | 100% | Payment-level reconciliation across both entities |

### Revenue check

If the $4.2M is fee revenue alone:

- At $18–25 per payment, it represents about **168,000–233,000 payments a year**.
- At $5, the same volume earns about **$0.84M–$1.17M**.
- Recovering $4.2M would need at least **840,000 payments a year**, before costs and before existing SWIFT customers switch to the cheaper service.

If the estimate includes exchange rate margin, the result changes. The business case should state this and may need to rest on retention as well as fees.

## Constraints

**Stated in the brief**
- Under $5 per payment up to $10,000, with SWIFT above that
- Customer-facing settlement within 2 hours
- 6-month build, with a small pilot before full rollout
- NZ-to-Australia only at first
- AML/CFT obligations apply, including sanctions screening and threshold reporting

**Regulatory questions for specialist confirmation**

These are prompts for the legal and compliance teams, not legal advice.

| Area | Question |
|---|---|
| **NZ AML/CFT Act 2009** | How will wire transfer information and prescribed transaction reporting work? International wire transfers are generally reportable from NZD 1,000, well below the $10,000 product limit. Does the risk assessment need updating for this channel? |
| **Reporting recipient** | The brief refers to "RBNZ threshold reporting". Prescribed transaction reports go to the Police Financial Intelligence Unit, not RBNZ. What does the current process file, and with whom? Also confirm the current AML/CFT supervisor, given NZ's supervisory reforms. |
| **Australian AML/CTF law (AUSTRAC)** | Which entity reports incoming international transfers, and what payer information must travel with them? NZ reporting does not discharge Australian obligations. Confirm the current rules, given recent reforms. |
| **Prudential (RBNZ and APRA)** | How do related-party exposure and outsourcing requirements apply, if these entities are subject to them? |
| **Sanctions** | Will payments be screened against both countries' requirements, and who resolves a match? |
| **Privacy and customer disclosure** | What permits sharing customer data with the counterpart? Are fees, exchange rates and timing presented fairly? |

## Attribution

**Contributors:**
- Hamish — role not supplied — 2026-12-31

**Reviewers:**
- None recorded. Recommended: financial crime compliance, legal (NZ and Australia), treasury, payments operations and the Australian counterpart.

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains 11 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] A1: The reciprocal routing agreement permits third-party customer payments, not only internal treasury flows — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A2: Both entities' existing licences, registrations and regulatory permissions cover this service — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A3: Compliance's comfort with the existing AML/CFT process was based on this channel and its net settlement design, not only on the SWIFT flow — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A4: Transaction reporting and originator and beneficiary information will work without SWIFT messages — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A5: The Australian counterpart accepts, and can meet, its own screening, reporting and record-keeping obligations for these payments — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A6: Regulatory engagement is limited to notifications and fits within 6 months — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A7: Intragroup exposure before end-of-day settlement fits within both entities' prudential and internal limits — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A8: The counterpart can credit accounts at any Australian bank within 2 hours, including outside business hours — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A9: The under-$5 price is commercially viable and its relationship to any exchange rate margin is defined — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A10: The NZD 4.2M loss estimate is sound and price and speed are the main reasons customers leave — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A11: The $10,000 limit is in NZD and applies per payment, with no cumulative limit yet defined — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

# Session close (not part of the artefact)

**Choices made for you**
- **Slug:** `2026-12-31-trans-tasman-payments`.
- **Next step:** option 1, run `/clarify`. Start with A1–A5, because an adverse answer could rule out the channel.
- **Estimate:** skipped for now. Run `/estimate` once the channel decision is clearer.

**Pipeline state not updated.** I had no file or command access in this session, so these remain to be done:
- Save the artefact to `artefacts/2026-12-31-trans-tasman-payments/discovery.md` and check it against `templates/discovery.md`.
- Check product context, reference materials, `.github/context.yml` and any EA registry entry. None were read, so existing constraints or blast-radius data may be missing here.
- Append the timing record, and set the `e1` estimate to `null` in `workspace/state.json`.
- Register the out-of-scope items: `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-trans-tasman-payments/discovery.md --feature 2026-12-31-trans-tasman-payments`
- After approval, update `.github/pipeline-state.json`, including the compliance fields.

**Before approval:** add your role, the reviewers and a named approver. An empty or pending Approved By field causes a hard block at Definition of Ready.