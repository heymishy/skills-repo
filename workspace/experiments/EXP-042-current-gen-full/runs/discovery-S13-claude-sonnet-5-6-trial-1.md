**Resolve two things before committing to the 6-month plan:**

1. **AML/CFT coverage is not established.** Your SWIFT controls were presumably designed around SWIFT messages and their processing path. A book-transfer channel with net settlement is a different flow, so reusing the screening logic doesn't show that screening, originator information or reporting will work.
2. **The revenue case may not hold at under $5.** If the NZD $4.2M were all transaction fees at $18–25, it would equal about 168,000–233,000 payments a year. Winning back every one at $5 would earn at most about $0.84M–1.17M in fees. FX margin could change this considerably, and the brief doesn't mention it.

The brief was specific enough to draft from. No one can reply, so where the skill asks for a choice I have taken my recommended option.

---

# Discovery: Trans-Tasman retail payments (NZ to Australia)

**Status:** Draft, not approved
**Slug:** `2026-12-31-trans-tasman-payments`
**Date:** 2026-12-31

## Problem statement

Retail customers sending money from NZ to Australia face a 1–2 business day wait and a fee of $18–25 through the current SWIFT-based service. You report that most customers with Australian family or business connections use Wise or other remittance services instead, at an estimated cost of NZD $4.2M a year in payment revenue. The basis of that estimate is not stated.

## Who it affects

These personas are proposed from the brief and have not been validated with customers.

| Persona | When they hit the problem | Cost or impact |
|---|---|---|
| **Family sender:** NZ retail customer supporting or repaying family in Australia | Regular or urgent personal transfers | High fee relative to small amounts and slow arrival, so they use a third party |
| **Cross-Tasman business owner:** customer paying Australian suppliers or contractors | Invoice payments | Delay and fees; possibly moves more banking elsewhere |
| **Financial crime officer** (internal) | Every payment on a new channel | Accountable for screening, monitoring and reporting gaps |
| **Payments and treasury operations** (internal, both sides of the Tasman) | Exceptions, returns and end-of-day netting | Manual workload and intra-group exposure |

## Why now

This is a competitive gap you feel keenly, with ongoing revenue leakage to alternatives. No specific trigger or deadline was given.

## Proposed approach (as supplied, not a design decision)

The NZ entity takes the instruction, the Australian counterpart credits the recipient, and net positions settle end of day through group treasury books. The existing reciprocal routing agreement covers internal treasury flows. Its application to customer payments is unconfirmed.

## MVP scope

A controlled pilot of:
- NZ-to-Australia only
- Personal retail customers in a small invited cohort
- Payments up to $10,000 (assumed NZD)
- Upfront display of fee, exchange rate, AUD amount received and expected arrival
- Screening, monitoring, reporting, and handling of rejected or returned payments
- Per-customer cumulative limits and detection of payments split to stay under $10,000

**Entry gate:** no live customer payments until financial crime and regulatory teams have assessed this specific flow in writing, on both sides of the Tasman.

**Explicit deferral:** business customers follow the personal pilot. This is my recommendation, as business payments add verification and use-case complexity.

## Out of scope

- **AU-to-NZ payments:** deferred until the NZ-to-AU pilot has performed well.
- **Payments above $10,000:** these stay on SWIFT at existing pricing.
- **Business customers in the pilot:** proposed deferral to limit the first release.
- **Destinations other than Australia:** the mechanism depends on the Australian counterpart.

## Assumptions and risks

### Assumptions

[ASSUMPTION] Existing AML/CFT processes cover the new channel, including screening, monitoring, originator and beneficiary information, and reporting on each customer payment rather than the net settlement — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] The Australian counterpart can meet its own AML/CTF, sanctions and reporting obligations for these payments — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] Only regulatory notifications are needed, with no approval, non-objection or licensing step — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] The reciprocal routing agreement and shared infrastructure can legally and operationally carry retail customer payments — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] End-of-day net settlement is acceptable under related-party exposure, outsourcing and resilience requirements — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] The counterpart can credit accounts at any Australian bank, not only its own, within 2 hours — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] The 2-hour experience can be met across cut-offs, weekends, holidays, time differences and screening holds — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] The fee and exchange rate together will be competitive with Wise and still commercially viable — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] The NZD $4.2M estimate is sound and a material share is recoverable through this feature — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] Customers left mainly because of price and speed, and will return if both improve — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] Build, assessment and pilot readiness fit within 6 months — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Regulatory:** a late finding could force redesign of the settlement model.
- **Fraud and scams:** faster payments leave less time to stop or recover funds.
- **Cannibalisation:** some current $18–25 SWIFT payments will move to the cheaper channel.
- **Concentration:** the service depends on one counterpart.
- **Not worth building if:** the flow cannot be made compliant, most accounts cannot be reached in time, or recoverable revenue does not cover build and run costs.

## Directional success indicators

Targets marked "proposed" are mine and need your agreement.

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Fee per eligible payment | $18–25 | Under $5 | Fee records |
| Total customer cost, including FX margin | [UNKNOWN BASELINE] | Competitive with Wise; threshold to be set | Periodic like-for-like quotes |
| Time to recipient credit | 1–2 business days | 95% within 2 hours (proposed) | Timestamps from instruction to Australian credit |
| Pilot cohort's Australia-bound payments made through us | [UNKNOWN BASELINE] | Increase; size to be set after baselining | Outbound payment data to remitters, plus cohort survey |
| Net revenue from trans-Tasman payments | [UNKNOWN BASELINE]; estimated leakage is $4.2M | Positive net of cannibalisation; value to be set | Product profit and loss |
| Payments screened, and reportable payments reported on time | [UNKNOWN BASELINE] for this new channel | 100% | Reconciliation of payments to screening and report logs |

## Constraints

**Stated in your brief**
- International payments carry AML/CFT obligations.
- NZ-to-Australia only at first.
- $10,000 channel threshold and target fee under $5.
- 6-month build, then pilot before full rollout.

**For regulatory and financial crime teams to check**

These come from my general knowledge, not your brief or a current legal review.

- **Reporting:** NZ international wire transfers of NZD 1,000 or more generally require a prescribed transaction report. These go to the Police Financial Intelligence Unit, not RBNZ as the brief implies.
- **Supervisor:** NZ AML/CFT supervision was due to move to the Department of Internal Affairs in 2026. Confirm who should be engaged.
- **Australia:** check AUSTRAC international transfer reporting and the effect of the recent AML/CTF reforms.
- **Prudential:** check RBNZ outsourcing and connected-exposure requirements.
- **Customer protection and data:** check conduct obligations, scam-prevention duties and cross-border privacy requirements.

## Attribution

**Contributors**
- [redacted-email] — Role not stated — 2026-12-31

**Reviewers**
- None yet

**Approved By**
- Pending

## /clarify recommendation

This discovery contains 11 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] Existing AML/CFT processes cover the new channel, including screening, monitoring, originator and beneficiary information, and reporting on each customer payment rather than the net settlement — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The Australian counterpart can meet its own AML/CTF, sanctions and reporting obligations for these payments — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Only regulatory notifications are needed, with no approval, non-objection or licensing step — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The reciprocal routing agreement and shared infrastructure can legally and operationally carry retail customer payments — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] End-of-day net settlement is acceptable under related-party exposure, outsourcing and resilience requirements — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The counterpart can credit accounts at any Australian bank, not only its own, within 2 hours — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The 2-hour experience can be met across cut-offs, weekends, holidays, time differences and screening holds — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The fee and exchange rate together will be competitive with Wise and still commercially viable — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The NZD $4.2M estimate is sound and a material share is recoverable through this feature — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Customers left mainly because of price and speed, and will return if both improve — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Build, assessment and pilot readiness fit within 6 months — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Next steps and run notes

**Next:** run `/clarify`, starting with the AML/CFT flow assessment and the revenue breakdown (fees versus FX margin). Approval should wait for those answers. Add contributor roles and a named approver before Definition of Ready. The `/estimate` step is skipped for now.

**Not done in this run:** I have no tools to read or write files or run commands.
- The artefact is not saved. Its intended path is `artefacts/2026-12-31-trans-tasman-payments/discovery.md`.
- Product context, reference materials, `context.yml` and the EA registry were not checked, and the discovery template was not used.
- Pipeline state (including `e1: null` and compliance fields), the timing record and deferred-item registration were **not** updated.

After saving the file, run:

```
node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-trans-tasman-payments/discovery.md --feature 2026-12-31-trans-tasman-payments
```