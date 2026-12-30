# Discovery draft: online KiwiSaver fund switching

**Act on these before committing to 31 March.** I have taken it to mean Wednesday 31 March 2027.

1. **Notice and FMA notification could decide the date.** "Standard documentation step" is unverified. Ask compliance this week for the legal basis, the minimum notice period, and whether any approval or supervisor consent is needed.
2. **The window is short.** There are 90 days left and about 59 NZ business days. Good Friday and Easter Monday fall on 26 and 29 March, leaving only 30 and 31 March as business days after 25 March.
3. **Paper is not a safe fallback near the deadline.** At 15 business days, a form received after about 9 March may not be processed by 31 March.
4. **Take the $15 fee out of this release.** It adds regulatory and member-relations risk, and works against retention.

---

# Discovery: Online fund switching

**Slug:** `2026-12-31-kiwisaver-online-fund-switching`
**Status:** Draft, not approved

## Problem

Members can only switch funds by paper form, which takes 10–15 business days to process. Members cannot act promptly on their investment decisions, and their exposure to the old fund continues while they wait. Fisher Funds, Simplicity and Booster are reported to offer online switching with same-day or next-business-day processing. The scheme is losing members to them, and the board is concerned.

How much of that loss is caused by slow switching has not been established.

## Who it affects

| Persona | When they hit the problem | Cost or impact |
|---|---|---|
| **De-risking member** (for example, moving growth to conservative) | Ahead of expected volatility or the 31 March price date | Stays exposed while waiting; may miss the intended unit price; may complain or leave |
| **Routine switching member** | Changing risk appetite or life stage | Slow paper process compared with competitors |
| **Manual-path member** (recently joined, on a savings suspension, formerly "contributions holiday", or with an active hardship application) | Wants to switch but is excluded from the online route | Slower service, possibly at a time of financial stress |
| **Operations processor** | Every paper form, especially in a March surge | Manual workload and deadline errors |
| **Compliance officer** | Before launch | Accountable for notices, disclosure and fair treatment |

## Why now

The board requires delivery by 31 March. The operator expects some members to want to switch before the 3pm cut-off that day, and expects complaints and account closures if the online route is not live. Member losses to competitors are a continuing pressure.

## MVP scope

An authenticated member can, through the member portal:

- Select one of the four funds as the target.
- See a confirmation step covering the effect of the switch, the applicable cut-off and how the unit price is determined.
- Submit, and receive a timestamped acknowledgement with an estimated processing date.
- Have the instruction committed to the unit registry the same business day if submitted before the cut-off.

The MVP also needs:

- A defined rule for instructions submitted after 3pm or on non-business days.
- An audit trail for every instruction.
- Clear routing for members who must use the manual path, with a dated, expedited operations procedure for March.

**Recommended fallback if registry integration is not ready:** capture timestamped instructions online and have operations enter them in the registry the same day. This may still need the same notices.

**Explicit deferrals:** instant end-to-end switching and the switching fee.

## Out of scope

- **$15 switching fee** (my recommendation, needs your confirmation): it needs its own disclosure, legal and fairness assessment, and should not put the launch at risk.
- **Instant unit reallocation:** same-day commitment meets the stated minimum, and pricing rules may prevent instant switching.
- **Online switching for the three edge-case groups:** eligibility rules are not yet scoped, so they use the manual path.
- **Personalised financial advice or fund recommendations:** this feature carries out a member's decision and does not advise on it.
- **Withdrawals, hardship processing and transfers between providers:** these are separate processes.

## Assumptions and risks

### Assumptions

- [ASSUMPTION] FMA notification and member advance notice are documentation steps that can be completed in time for 31 March — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] No FMA approval, supervisor consent, trust deed change or disclosure update blocks the launch — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The unit registry can accept portal instructions the same business day, and any integration can be built and tested in time — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] An instruction submitted before 3pm on 31 March receives the 31 March unit price under the scheme's pricing rules — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The member portal's authentication is strong enough for members to give switch instructions — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A switch moves the whole balance and future contributions into one fund, with no split allocations — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The edge-case groups can lawfully and fairly be directed to a slower manual process — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Operations can handle manual-path volumes during a March surge — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Slow switching is a material cause of members leaving — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A $15 fee after two switches a year is permissible, not unreasonable and in line with competitors — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Date:** a long notice period or a late registry dependency could make 31 March unachievable. The board should hear this possibility now.
- **Member expectations:** "lock in this year's prices" could mislead if pricing is forward-based or delayed. Member communications need compliance review.
- **Conduct:** promoting a launch around expected volatility could be read as encouraging market timing.
- **Fee:** members de-risking or in hardship could be charged for protective moves. I have not verified that competitors charge switching fees, so check their current disclosure documents.
- **Peak load:** demand may concentrate on 30–31 March, with little time to fix faults. Aim to be live by early March.
- **Worth building?** If members leave mainly because of fees or returns, this will not fix retention. The 31 March commitment would still need its own justification.

## Directional success indicators

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Time from submission to registry commitment | 10–15 business days (paper processing) | Same business day for all online instructions received before cut-off | Portal and registry timestamps |
| Live date | No online switching | Live by 31 March 2027; proposed internal target 1 March | Release record |
| Share of switches made online | 0% | At least 80% of eligible switches (proposed) | Registry records by channel |
| Switching complaints | `[UNKNOWN BASELINE]` | No increase in March–April over the baseline once established | Complaints register |
| Transfers out to other providers | `[UNKNOWN BASELINE]` | Lower than the comparable prior period | Registry transfer data and exit reasons |

## Constraints

- **Date:** 31 March, set by the board, with a 3pm cut-off for same-period processing.
- **Regulatory:** FMA notification and member advance notice are required before the new process goes live. The timing and content are not yet confirmed.
- **Processing:** at minimum, same-business-day commitment to the unit registry.
- **Channel:** the existing member portal.
- **Operations:** edge cases are expected to use the paper process.

Budget, team capacity and registry vendor arrangements were not stated. No product context files or EA registry data were available to me.

## Attribution

**Contributors:**
- Hamish — role not stated — 2026-12-31

**Reviewers:**
- Pending

**Approved By:**
- Pending (a named approver is required before Definition of Ready)

---

## /clarify recommendation

This discovery contains 10 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] FMA notification and member advance notice are documentation steps that can be completed in time for 31 March — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] No FMA approval, supervisor consent, trust deed change or disclosure update blocks the launch — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The unit registry can accept portal instructions the same business day, and any integration can be built and tested in time — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] An instruction submitted before 3pm on 31 March receives the 31 March unit price under the scheme's pricing rules — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The member portal's authentication is strong enough for members to give switch instructions — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A switch moves the whole balance and future contributions into one fund, with no split allocations — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The edge-case groups can lawfully and fairly be directed to a slower manual process — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Operations can handle manual-path volumes during a March surge — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Slow switching is a material cause of members leaving — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A $15 fee after two switches a year is permissible, not unreasonable and in line with competitors — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision.

---

**Next step:** I recommend option 1, running `/clarify` now, starting with the notice period and registry integration. Then run `/estimate`.

**Not done:** I can't write files or run commands here. The artefact is not saved, and the pipeline state, timing record and deferred-item registration are not updated. Once it is saved to `artefacts/2026-12-31-kiwisaver-online-fund-switching/discovery.md`, run:

`node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-kiwisaver-online-fund-switching/discovery.md --feature 2026-12-31-kiwisaver-online-fund-switching`