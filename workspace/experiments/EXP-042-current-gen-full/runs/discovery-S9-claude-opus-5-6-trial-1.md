# Discovery: KiwiSaver online fund switching

The brief is specific enough to draft from, so I did not stop for clarifying questions. **The draft is not ready to approve.** Three points in the brief need decisions first:

1. **31 March is the last useful day, not a safe launch date.** Members must submit before 3pm that day, so the feature has to be live and noticed to members earlier.
2. **The FMA and member notices may set the timeline.** Nobody has yet stated the lead times, so "standard documentation step" is unproven.
3. **The $15 fee could delay the launch.** I moved it out of the MVP because it raises separate disclosure and reasonableness questions.

---

**Status:** Draft, awaiting /clarify
**Feature slug:** `2026-12-31-kiwisaver-online-fund-switching`
**Date:** 2026-12-31
**Intended path:** `artefacts/2026-12-31-kiwisaver-online-fund-switching/discovery.md`
**Sources:** Operator brief only. I had no file access, so product context, reference materials, the EA registry flag and any reference corpus are unchecked.

## Problem Statement

Members who want to change funds must submit a paper form, which operations takes 10–15 business days to process. During that time they stay in a fund they have decided to leave, exposed to market movement they were trying to avoid or capture. The scheme has about 52,000 members across four funds: conservative, balanced, growth and aggressive growth.

The brief says Fisher Funds, Simplicity and Booster offer online switching with same-day or next-business-day processing, and that the scheme is losing members to them.

**What is not yet established:** that slow switching is causing those losses. The brief also says the loss rate is hard to explain. Fees, returns, advice and bank relationships are all plausible alternatives.

## Who It Affects

| Persona | When they encounter the problem | Cost or impact |
|---|---|---|
| **Time-sensitive switcher**: a member moving from growth to conservative | Before 31 March, or during market volatility | Waits 10–15 business days with no control over the price received; may complain or leave |
| **Routine switcher**: a member whose goals or risk appetite have changed | Any time of year | Paper effort and delay compared with competitors |
| **Exception member**: recently joined, on a savings suspension (formerly "contributions holiday"), or with an active hardship application | When trying to switch | Stays on the slow route; hardship applicants may be least able to absorb the delay |
| **Operations processor** | Every paper switch, with a likely March peak | Manual workload and error risk, continuing for exceptions |
| **Compliance lead** | Before launch and at any fee change | Accountable for notices and disclosure on a fixed date |

## Why Now

- **Competitors:** the named schemes reportedly already offer this.
- **Board concern:** member losses are being questioned without a clear explanation.
- **Board date:** 31 March 2027, a Wednesday.

### What the date means in practice

- There are 90 calendar days from today, or about 59 business days from 5 January after national public holidays. Regional anniversary days and summer leave reduce that further.
- Good Friday is 26 March and Easter Monday is 29 March. Only **two business days, 30 and 31 March**, fall between Easter and the cut-off.
- If a 30-day member notice applied (illustrative, not a confirmed requirement), it would have to be issued by **1 March** for a launch on 31 March itself, and earlier for any useful launch date.
- At 15 business days, a paper form would need to arrive by about **8 March** to be processed by 31 March. Exception members therefore face a much earlier deadline than online members.

**The reason for the date also needs testing.** A member normally receives the unit price set under the scheme's pricing rules, which may not be known when they submit. Telling members they can "lock in" this year's price could be misleading if the scheme uses forward pricing.

## MVP Scope

The smallest useful release lets an eligible member switch their existing balance online, with the instruction committed to the unit registry the same business day.

**Included**

- An authenticated member can request a switch of their full balance from their current fund to one of the other three.
- Before confirming, the member sees the cut-off, which unit price will apply, when the switch is expected to complete, and that the price may not yet be known.
- The member receives confirmation with a submission time and estimated processing date.
- Instructions received before the daily cut-off are committed to the registry that business day. Later ones are treated as next business day, and the member is told so.
- Exception members are identified **before** they confirm, then told about the paper route and its realistic timing.
- Each instruction leaves an auditable record, and failed registry commitments are visible to operations.

**"Instant" is not an MVP promise.** Submitting, committing to the registry, pricing and completing a switch are separate events. The MVP commits only to same-day registry commitment.

**Date fallback:** if the portal feature cannot be live in time, run a prioritised operations process for pre-31 March switches, with a published submission deadline. This protects the member outcome without launching before notices or controls are ready. It needs an operations capacity check.

## Out of Scope

- **$15 switching fee:** deferred because its disclosure, governing document and reasonableness questions could hold up the core feature. The brief also gives no revenue or cost case for it.
- **Online switching for exception members:** deferred because the rules are not defined. Detecting and routing them remains in scope.
- **Partial switches, multi-fund splits and separate direction of future contributions:** deferred to keep the first release to one instruction type.
- **Guaranteed instant completion or pricing:** excluded because it depends on registry and pricing rules not yet confirmed.
- **Personalised fund recommendations:** excluded because they may bring financial advice obligations.
- **Retiring the paper process:** excluded because exception members and members who do not use the portal still need it.

## Assumptions and Risks

### Assumptions

[ASSUMPTION] FMA notification and any required supervisor engagement can be completed before launch without an approval or waiting period that threatens the date — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The required member notice period can be met before a useful pre-31 March launch date — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Online switching without a fee needs no trust deed, product disclosure statement or other disclosure change that would delay launch — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A switch submitted before 3pm on 31 March receives the 31 March unit price under the scheme's pricing rules — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The unit registry can accept and acknowledge portal instructions on the same business day at peak volume — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Slow fund switching is a material cause of member losses — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Exception members can be reliably identified before they confirm an online switch — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Operations can absorb exception cases through the paper process during the March peak without unfair delay — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Existing portal authentication is strong enough for a transaction that moves a member's full balance — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Most competitors charge a comparable switching fee — unconfirmed, requires /clarify before scope is locked.

The last assumption affects only the deferred fee. **I would check it before repeating it to the board:** my general understanding is that switching fees are uncommon among major KiwiSaver schemes, though I have not checked current disclosure documents. A KiwiSaver scheme's fees must also not be unreasonable, so matching competitors would not settle the question by itself.

### Risks

| Risk | Consequence | Response |
|---|---|---|
| Notice periods exceed the time available | Launch misses the date or goes ahead non-compliantly | Get written lead times from compliance before committing to a date |
| Launch lands on or just before 31 March | First real use coincides with peak demand, with little time to recover | Set a go/no-go date well before Easter and prepare the fallback |
| Members act on "lock in" or volatility messaging | Misleading statements, or losses crystallised by a poorly timed switch | Compliance review of all wording; neutral risk information before confirmation |
| Hardship applicants switch during assessment or are left in the slow queue | Disrupted application or unfair treatment | Agree the rule with operations and the supervisor |
| Account takeover or an incorrect instruction | Member loss and remediation cost | Confirm authentication, notification and correction rules |
| Switching is not the main cause of losses | Feature works but attrition does not improve | Analyse exit data before promising the board an attrition benefit |

**What could make this not worth building in this form:** exit data showing switching is rarely a reason for leaving, or a registry that cannot support same-day commitment.

## Directional Success Indicators

Targets are proposals for /benefit-metric to test, except where the brief states them.

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Time from submission to registry commitment | 10–15 business days to process on paper (exact registry commitment time not recorded in the brief) | Same business day for eligible instructions before cut-off | Portal and registry timestamps |
| Eligible switches submitted online | 0% | At least 70% within 90 days of launch | Portal and paper instruction counts |
| Eligible online instructions submitted before 3pm on 31 March that receive the correct pricing treatment | [UNKNOWN BASELINE] | 100% | Reconciliation of submissions, registry records and applied prices |
| Exception members' processing time | 10–15 business days | No worse than baseline, including in March | Operations work log |
| Members leaving who cite switching | [UNKNOWN BASELINE] | Downward trend; size to be set once measured | Transfer-out data and exit survey |
| Switching complaints | [UNKNOWN BASELINE] | Below the same period last year | Complaints register |

## Constraints

**Stated in the brief**

- The board's delivery date is 31 March, with a 3pm cut-off for same-period processing.
- The FMA must be notified and members given advance notice before launch. Compliance is drafting both.
- The feature must be available through the existing member portal.
- Switch instructions must reach the unit registry.
- The paper process remains the fallback for exceptions.

**Not supplied**

- Budget, team capacity, and registry provider or change lead time.
- Notice lead times and the supervisor's position.
- Privacy, record retention and accessibility requirements.

**If they conflict, regulatory and member notice requirements take precedence over the board date.** The board should be told this now, while the fallback is still possible.

## Architecture / Technical Context

The member portal and unit registry are the two systems named. No dependency or blast-radius data was available. Check the EA registry if it is authoritative for your organisation.

## Attribution

**Contributors**
- Hamish — Role not supplied — 2026-12-31

**Reviewers**
- None recorded

**Approved By**
- Pending

An empty or pending approver will block Definition of Ready.

---

## /clarify recommendation

This discovery contains 10 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] FMA notification and any required supervisor engagement can be completed before launch without an approval or waiting period that threatens the date — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The required member notice period can be met before a useful pre-31 March launch date — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Online switching without a fee needs no trust deed, product disclosure statement or other disclosure change that would delay launch — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A switch submitted before 3pm on 31 March receives the 31 March unit price under the scheme's pricing rules — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The unit registry can accept and acknowledge portal instructions on the same business day at peak volume — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Slow fund switching is a material cause of member losses — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Exception members can be reliably identified before they confirm an online switch — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Operations can absorb exception cases through the paper process during the March peak without unfair delay — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Existing portal authentication is strong enough for a transaction that moves a member's full balance — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Most competitors charge a comparable switching fee — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Decisions taken and next step

- **Slug:** I used `2026-12-31-kiwisaver-online-fund-switching`.
- **Approval gate:** I chose option 1, run /clarify. Start with the notice lead times, pricing rule and registry capability, because those decide whether the date is achievable.
- **Estimate:** I chose `/estimate`, to be run after /clarify settles the scope.

**Nothing has been written to disk.** The artefact is not saved, and the timing record, pipeline state, compliance fields and deferred-item registration are all outstanding. Once the artefact is saved, run this from the project root:

`node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-kiwisaver-online-fund-switching/discovery.md --feature 2026-12-31-kiwisaver-online-fund-switching`