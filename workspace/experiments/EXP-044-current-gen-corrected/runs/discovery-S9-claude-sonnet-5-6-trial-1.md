**Choices made for this single-turn run:** slug `2026-12-31-kiwisaver-online-fund-switching`; at the approval gate, option 1 (run `/clarify` before approving).

## Read before approving

1. **The regulatory step may set your go-live date.** There are 90 days to Wednesday 31 March 2027. Until compliance confirms the notice period and any approvals needed, treating this as "documentation" is an unverified risk to the date.
2. **I recommend taking the $15 fee out of this release.** It works against retention, may carry its own approval and notice requirements, and I doubt that most competitors charge one. Please verify that before it goes to the board.
3. **The paper fallback can miss 31 March.** At 15 business days, allowing for Easter (26 and 29 March), a form would need to arrive by about **9 March** to be processed by 31 March.
4. **Check what "this year's unit prices" means.** Confirm which unit price a switch submitted before 3pm on 31 March actually receives. Same-day registry commitment does not necessarily mean same-day pricing.

---

# Discovery: KiwiSaver Online Fund Switching

**Status:** Draft, not approved
**Date:** 2026-12-31
**Feature slug:** `2026-12-31-kiwisaver-online-fund-switching`

## Problem statement

Members of the scheme (about 52,000, across conservative, balanced, growth and aggressive growth funds) can only switch funds by paper form, which takes operations 10–15 business days to process. Members cannot act promptly on a decision about their own investment, and do not get the same-day or next-business-day processing that Fisher Funds, Simplicity and Booster offer (as reported by the requester). The scheme is losing members to these providers at a rate that is hard to explain to the board. The size of that loss, and how much of it is due to switching speed, have not been quantified.

## Who it affects

| Persona | When they hit the problem | Cost or impact |
|---|---|---|
| **Defensive switcher**: member moving from growth to conservative ahead of expected volatility | Around market events and before 31 March | Exposed to market movement while the form is processed; may complain or leave |
| **Routine switcher**: member changing risk level after a life change, such as approaching a first home withdrawal or retirement | At any time of year | Delay and paperwork; compares poorly with other providers |
| **Manual-path member**: recently joined, on a savings suspension (contributions holiday), or with an active hardship application | When trying to switch | Stays on the 10–15 day process and may miss 31 March |
| **Operations processor** | On every paper form, with likely peaks in March | Manual workload, backlog and error risk |
| **Compliance officer** | Before launch | Accountable for notifications and member disclosure |

## Why now

- Member losses to competitors with online switching are under board scrutiny.
- Members are expected to want to switch before the 3pm cut-off on 31 March 2027.
- The board has set 31 March as the delivery date. The requester expects complaints and account closures if it is missed.

## MVP scope

An eligible, authenticated member can:

1. See their current fund and select one of the other funds.
2. See plain information about risk level, pricing date, cut-off time and estimated processing date before confirming.
3. Confirm the switch and receive a written confirmation.

Behind this:

- The instruction is committed to the unit registry on the same business day if submitted before the cut-off. Later submissions are clearly dated to the next business day.
- Each instruction has a timestamped audit record.
- Ineligible members are told why and directed to the manual path.
- Operations can see failed or unacknowledged instructions and resolve them the same day.

**Go-live target (recommended):** early March, not 31 March, so that the first peak of use is not also the first day of operation.

**Contingency (recommended):** agree by a set date in February whether online switching will be live. If not, run an expedited manual process for March with extra operations capacity.

**Explicitly deferred:** the switching fee, and online handling of the three edge-case groups.

## Out of scope

- **$15 fee for more than two switches per calendar year:** recommended deferral, pending legal, supervisor and commercial review. This changes the request as stated and needs your decision.
- **Online switching for recent joiners, members on a savings suspension and members with active hardship applications:** rules are not yet scoped, so they stay manual.
- **Personalised financial advice or fund recommendations:** this feature carries out a member's decision. Advice raises separate regulatory obligations.
- **Instant unit pricing or changes to the pricing cycle:** the goal is same-day commitment of the instruction.
- **Other portal changes,** such as contribution rate changes or withdrawal applications: not needed to solve switching, and they put the date at risk.

## Assumptions and risks

### Assumptions

[ASSUMPTION] The FMA notification and member advance notice can be completed in time for go-live, with no minimum period or approval that pushes past 31 March — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The scheme supervisor's consent and changes to the trust deed, product disclosure statement or SIPO are either not required or achievable in time — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The unit registry can accept switch instructions electronically on the same business day, and any vendor can deliver the integration in time — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The existing member portal's authentication is strong enough to authorise a fund switch — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A switch submitted before 3pm on 31 March receives the 31 March unit price — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Slow switching is a material cause of member losses, compared with fees, returns or service — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Operations can absorb manual-path and failed switches during the March peak — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The three named edge-case groups can be reliably identified and blocked from the online path — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A $15 switching fee is permitted, meets the KiwiSaver requirement that fees not be unreasonable, and is in line with competitors — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Date:** regulatory lead time or registry integration could each prevent delivery.
- **Member outcomes and conduct:** faster switching can encourage reactive moves to conservative funds that lock in losses. Communications about the launch should not encourage market timing. Compliance should decide what warnings appear before confirmation.
- **Volume:** a surge near the cut-off could cause failures when they matter most.
- **Fairness:** manual-path members get a materially slower service. They need clear notice of an earlier effective deadline.
- **Unscoped groups:** there may be others, such as members under 18, accounts under a power of attorney, or holdings split across funds.
- **Fraud:** account takeover could lead to unauthorised switches.

## Directional success indicators

| Indicator | Baseline | Proposed target | Measured by |
|---|---|---|---|
| Time from submission to registry commitment | 10–15 business days (paper processing time) | Same business day for all online instructions received before cut-off | Portal and registry timestamps |
| Share of switches made online | 0% | At least 80% within three months of launch | Switch records by channel |
| Members transferring out to other providers | [UNKNOWN BASELINE] | Below the same period last year | Registry transfer-out data, with exit reasons |
| Switching-related complaints | [UNKNOWN BASELINE] | Below March 2026 level | Complaints register |
| Failed or late online instructions | No online channel yet | None unresolved at end of business day | Daily reconciliation |

## Constraints

Stated by the requester:

- Live before the 3pm cut-off on 31 March 2027 (board mandate).
- FMA notification and advance member notice are required before the new process goes live.
- Delivered through the existing member portal.
- Instructions committed to the unit registry on the same business day, at minimum.
- Edge-case members use the paper process.

Unconfirmed regulatory, integration and fee constraints are listed under Assumptions.

## Attribution

**Contributors:**
- Hamish — Role not provided — 2026-12-31

**Reviewers:**
- None yet

**Approved By:**
- Pending

## /clarify recommendation

This discovery contains 9 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The FMA notification and member advance notice can be completed in time for go-live, with no minimum period or approval that pushes past 31 March — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The scheme supervisor's consent and changes to the trust deed, product disclosure statement or SIPO are either not required or achievable in time — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The unit registry can accept switch instructions electronically on the same business day, and any vendor can deliver the integration in time — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The existing member portal's authentication is strong enough to authorise a fund switch — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A switch submitted before 3pm on 31 March receives the 31 March unit price — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Slow switching is a material cause of member losses, compared with fees, returns or service — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Operations can absorb manual-path and failed switches during the March peak — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The three named edge-case groups can be reliably identified and blocked from the online path — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A $15 switching fee is permitted, meets the KiwiSaver requirement that fees not be unreasonable, and is in line with competitors — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Next steps and pipeline status

**Start with the first three assumptions**, with compliance, the supervisor and the registry operator. Any of them could make 31 March unachievable.

**Before approval:** add contributor roles, reviewers and a named approver. An empty Approved By field will block Definition of Ready.

**Not done, because I can't read or write files or run commands here:**
- **Context:** I did not check product files, reference materials, `context.yml` or the EA registry.
- **Artefact:** save it to `artefacts/2026-12-31-kiwisaver-online-fund-switching/discovery.md`.
- **Pipeline state:** **not updated.** Set `stage: "discovery"` and `health: "green"`. I expect `regulated: true` and `complianceProfile: "regulated"`, but confirm against `context.yml`, which also supplies the frameworks, data categories and governance gates.
- **Timing and estimate:** no timing record was added. The E1 estimate is skipped (`"e1": null`).
- **Deferred items:** after saving, run:

```
node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-kiwisaver-online-fund-switching/discovery.md --feature 2026-12-31-kiwisaver-online-fund-switching
```