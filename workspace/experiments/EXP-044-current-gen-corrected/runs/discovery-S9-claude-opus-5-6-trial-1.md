# Discovery: Online fund switching for KiwiSaver members

**Status:** Draft, awaiting /clarify and approval
**Slug:** `2026-12-31-online-fund-switching` (my choice, following the naming convention)
**Intended path:** `artefacts/2026-12-31-online-fund-switching/discovery.md`

## Read this first

Online switching is worth pursuing, but four parts of the brief need resolving before scope is locked.

1. **The 31 March date may not do what the brief says.** Unitised funds are normally priced each valuation day, so a switch gets the price for the day it is processed. 31 March matters for tax and reporting, but that doesn't by itself give members a price to "lock in". Confirm what they would actually lose by switching on 1 April.
2. **Regulatory work may set the go-live date.** Any required notice must finish before launch, so notice periods come out of the time to 31 March. This is not just a documentation step until someone confirms the lead times.
3. **The $15 fee should be separated from this release.** It works against the retention goal, may trigger its own disclosure and notice requirements, and rests on an unverified competitor claim. My understanding is that many KiwiSaver schemes, possibly including those you name, don't charge for switching. Check their current product disclosure statements (PDSs).
4. **The edge cases can't be left entirely to operations.** The portal must recognise these members to divert them. Sending hardship applicants to a 10–15 business day paper process also puts the slowest service on potentially vulnerable members.

## Problem statement

Members of a KiwiSaver scheme with about 52,000 members and four funds can only switch funds by paper form. Processing takes 10–15 business days, during which members remain in a fund they have decided to leave and are exposed to its market movements.

The brief says Fisher Funds, Simplicity and Booster offer online switching with same-day or next-business-day processing. The scheme is losing members to them, and management is struggling to explain the rate to the board.

**Evidence gap:** slow switching is a plausible cause of these losses, not a demonstrated one. Fees, returns, advice and service could also contribute. No transfer-out rate or exit-reason data was supplied.

## Who it affects

| Persona | When they encounter the problem | Cost or impact |
|---|---|---|
| **De-risking member**, moving from growth to conservative | During volatility or near a planned withdrawal | Weeks of unwanted exposure, and uncertainty about the price they will get |
| **Long-horizon member**, moving to a higher-growth fund | After reviewing their settings or getting advice | Delay and paperwork; may transfer provider instead |
| **Member in a special circumstance**: recently joined, on a savings suspension (formerly "contributions holiday"), or applying for hardship | When a switch overlaps with another account process | Unclear eligibility and slower service |
| **Operations processor** | On every paper form, with likely peaks during volatility | Manual entry, error risk and backlog |
| **Compliance lead and scheme supervisor** | Before launch and when complaints arise | Need evidence of adequate disclosure, fair treatment and a reliable audit trail |

The brief doesn't mention the supervisor. They should be engaged now.

## Why now

- Members are leaving, and the board wants an explanation and a response.
- Named competitors reportedly offer a much faster service.
- The board has set 31 March 2027 as the delivery date.

**Calendar pressure:** 31 March 2027 is a Wednesday, 90 days from today. Good Friday is 26 March and Easter Monday is 29 March, leaving only two business days between Easter and the cut-off. Launching on 31 March itself would give members almost no time to use the feature.

## MVP scope

**Goal:** an eligible member can submit a valid switch online, know which cut-off applies, and have it committed to the unit registry the same business day.

**In scope**
- Authenticated switching of a member's **whole existing balance** to **one** of the four funds
- An explicit choice about whether future contributions also move
- Fund risk information, and a clear statement that the final unit price is not known at submission
- Review and confirm steps, with a timestamped receipt showing the reference, applicable cut-off and estimated processing date
- Same-business-day registry commitment for instructions received before the cut-off, and clear next-business-day treatment afterwards
- Eligibility checks that divert excluded members to a tracked assisted route
- Duplicate and pending-switch prevention, status tracking, failure alerts, reconciliation and an audit trail

**"Instant" needs a precise meaning.** Submission, registry commitment, pricing and completion are four separate events. The MVP promises immediate acknowledgement and same-day commitment, not instant pricing or completion.

### Recommended approach to 31 March

Treat 31 March as a target with a go/no-go decision, not a guaranteed launch date.

- **Go only if** required notices have run, any supervisor or regulator requirements are met, registry integration is proven end to end, and volume and failure testing has passed.
- **Prepare a fallback now:** a staffed, expedited switching process with a published submission deadline. At the current 15-business-day upper limit, a paper form would need to arrive by about **8 March** to be processed by 31 March.
- **Tell the board now** that the date depends on unconfirmed external lead times.

## Out of scope

- **$15 switching fee:** deferred pending legal review, competitor evidence and a retention impact assessment.
- **Split-fund allocations and partial switches:** they add rules and testing not needed to prove the core service.
- **Personalised fund recommendations:** they may bring financial advice obligations into scope.
- **Automated switching for members in special circumstances:** the MVP detects and diverts them, but doesn't automate their cases.
- **Scheme transfers and withdrawals:** these are separate processes.
- **Retiring the paper form:** it remains necessary for accessibility and contingency.

## Assumptions and risks

### Assumptions

[ASSUMPTION] Slow paper switching is a material cause of member transfers to competitors — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Members receive a distinct pricing, tax or reporting benefit from switching by 31 March — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The 3pm cut-off applies to member submission rather than registry commitment — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The unit registry can accept, validate and acknowledge portal instructions on the same business day — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] All FMA, supervisor and member notice requirements can be completed before the target launch — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The trust deed, PDS and other scheme documents permit online switch instructions without amendment — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The portal can reliably identify members who need assisted handling — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Portal authentication is strong enough for financial instructions — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Fund liquidity and dealing processes can absorb a surge of same-day switches — unconfirmed, requires /clarify before scope is locked.

### Key risks

| Risk | Consequence | Response |
|---|---|---|
| Notice or document changes take longer than expected | Feature is built but cannot launch | Compliance confirms obligations, owners and lead times first |
| "Lock in this year's price" messaging is wrong | Members are misled; complaints and fair-dealing exposure | Don't publish the claim until legal and unit pricing verify it |
| Faster switching encourages reactive de-risking | Members may crystallise losses and miss a recovery | Balanced risk information and access to advice, without obstructing the switch |
| Launch coincides with peak demand | Missed cut-offs at the most sensitive time | Launch earlier or in stages; load test; staff the fallback |
| Portal and registry records disagree | Wrong fund, date or price, requiring remediation | Reconciliation, alerts and an agreed error-correction policy |
| Transfers are driven by fees or returns | Feature ships but losses continue | Analyse exit reasons before promising retention gains |

### Edge cases to decide

- **Recently joined:** is there a balance to switch, or are initial contributions still being held or allocated?
- **Savings suspension:** pausing contributions doesn't obviously prevent switching an existing balance. What is the reason to exclude these members?
- **Active hardship application:** how would a switch affect the withdrawal value and timing? Agree the treatment with the supervisor and set a priority service level.
- **Not mentioned in the brief:** pending first-home withdrawals, transfers out, existing pending switches, members under 18, and people acting under a power of attorney.

## Directional success indicators

Targets marked "proposed" are mine and need confirmation at /benefit-metric.

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Submission to registry commitment | 10–15 business days to process a paper form | Same business day for at least 95% of eligible pre-cut-off online switches (proposed) | Portal and registry timestamps |
| Online share of switches | 0%, as switching is paper-only | At least 70% within six months (proposed) | Switch records by channel |
| Monthly transfers to the three named competitors | [UNKNOWN BASELINE] | Downward trend; set the target after exit analysis | Transfer-out records and exit survey |
| Switch-related complaints | [UNKNOWN BASELINE] | Below baseline, with no missed-cut-off complaints caused by system failure (proposed) | Complaints register |
| Instructions needing manual correction | [UNKNOWN BASELINE] for paper | Below 1% of online switches (proposed) | Daily reconciliation report |

## Constraints

**Stated in the brief**
- The board's delivery date is 31 March, with a stated 3pm cut-off for same-period processing.
- The feature must be delivered through the existing member portal and commit instructions to the unit registry.
- The brief states that FMA notification and advance member notice are required. Compliance is drafting both.
- Paper remains available as a fallback.

**For compliance and legal to confirm**
- Which obligations arise from the online process, and which arise from the fee
- Whether each is a notification, consent or approval, and its minimum lead time
- Requirements under the Financial Markets Conduct Act 2013, KiwiSaver Act 2006 and scheme documents, including whether the fee is reasonable and disclosed
- Privacy, identity verification and record-keeping requirements

**Not supplied:** budget, team capacity, registry provider, integration method and portal architecture.

## Attribution

**Contributors**
- Hamish — Role not supplied — 2026-12-31

**Reviewers**
- None recorded

**Approved By**
- Pending

An approver's name, role and date are needed before Definition of Ready. Leaving this pending will cause a hard block there.

---

## /clarify recommendation

This discovery contains 9 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] Slow paper switching is a material cause of member transfers to competitors — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Members receive a distinct pricing, tax or reporting benefit from switching by 31 March — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The 3pm cut-off applies to member submission rather than registry commitment — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The unit registry can accept, validate and acknowledge portal instructions on the same business day — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] All FMA, supervisor and member notice requirements can be completed before the target launch — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The trust deed, PDS and other scheme documents permit online switch instructions without amendment — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The portal can reliably identify members who need assisted handling — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Portal authentication is strong enough for financial instructions — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Fund liquidity and dealing processes can absorb a surge of same-day switches — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Session outcome

**Decision taken:** option 1, run /clarify next. Discovery is **not approved**, so /benefit-metric remains locked.

**Resolve first, in this order:**
1. Compliance: what must be notified or approved, by whom, and with what lead time?
2. Unit pricing and tax: what changes for a member between 31 March and 1 April?
3. Registry provider: can it support same-day commitment, and when is a test environment available?

**Estimate:** skipped, as there is no team or capacity information to base one on.

**Not done:** I had no file or command access in this session. The artefact has not been saved, and product context, reference materials and the EA registry were not checked. The timing record and out-of-scope registration were not run. Pipeline state was **not updated**; that step also requires approval.