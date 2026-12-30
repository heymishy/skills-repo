# Discovery: Online Fund Switching (KiwiSaver Member Portal)

**Feature slug:** `2026-12-31-online-fund-switching`
**Status:** Draft, pending approval
**Mode note:** This run is non-interactive. Where the skill offers a choice, I took the recommended option and noted it below. The artefact is complete, but several sections depend on assumptions that must be confirmed before scope is locked.

---

## Problem statement

Members who want to change funds (conservative, balanced, growth, aggressive growth) must submit a paper form. Operations processes it in 10–15 business days. Competitors (Fisher Funds, Simplicity, Booster) process switches same-day or next-business-day online. The scheme is losing members to these providers at a rate the board finds hard to explain.

The problem is processing latency and channel friction in the switching process. It is not a fund-performance problem.

A time-sensitive dimension applies. Members moving to a more conservative fund ahead of expected volatility want their switch priced at the 31 March unit price. They must submit before the 3pm cut-off on 31 March 2027 to get same-period processing. If the feature is not live by then, the scheme expects complaints and an increase in account closures.

## Who it affects

- **Switching member (primary):** An active KiwiSaver member with a balance in one fund who wants to move to another, often growth to conservative, to reduce exposure before expected market volatility. They want to know the switch is committed and when it will be priced.
- **Operations team:** Currently processes all paper switches within 10–15 business days. Will carry the paper fallback for ineligible or edge-case members and will absorb any volume surge before the 31 March cut-off.
- **Compliance team:** Owns the FMA notification and member advance notice. Their timeline is a dependency for go-live.
- **Board:** Has set 31 March as the delivery date and is tracking member retention against competitors.

## Why now

- Competitor online switching is established and visible to members.
- The scheme is losing members, and the board considers the trend hard to explain.
- The 31 March 2027 unit price date creates a concrete, time-bound demand window. Roughly 90 days remain from today.

## MVP scope

An online fund switch for **standard-eligible members only**, meaning members who are not recently joined, not in a contributions holiday, and not subject to an active hardship application. The MVP includes:

1. Member selects a target fund from the four available funds in the member portal.
2. Member reviews and confirms the switch.
3. The switch instruction is committed to the unit registry on the same business day it is submitted.
4. Member receives a confirmation showing the instruction timestamp and the estimated processing or unit price date.
5. Submissions received before 3pm on 31 March 2027 are handled under the same-period processing rule, subject to confirmation of the registry's cut-off logic.
6. Ineligible members are directed to the existing paper process, with a clear on-screen explanation.

**Deferred from MVP:** the switching fee (see Out of Scope).

## Out of scope

1. **Switching fee ($15 for more than two switches per calendar year).** Deferred until compliance confirms that the fee is permitted under KiwiSaver scheme fee rules and does not create a conduct risk. Introducing a fee for the same action the feature is meant to make easier may also work against the retention goal.
2. **Recently joined members, members in a contributions holiday, and members with active hardship applications.** Excluded from online switching in the MVP and routed to paper. Each group has its own regulatory and eligibility rules that have not been scoped. Bringing them online is a separate initiative.
3. **Changes to fund structure, fund count, or unit pricing methodology.** The feature routes switches; it does not change the products.
4. **Replacing or re-engineering the operations paper process.** The paper process remains the fallback and is not redesigned here.
5. **Automated processing of paper forms.** Out of scope for this initiative.

## Assumptions and risks

- [ASSUMPTION] The FMA notification and member advance notice are required before go-live, and their lead time is compatible with a go-live before 31 March 2027. Unconfirmed; compliance has not stated the notice period or the approval timeline, and it is currently described as a "standard documentation step." This is the highest-risk dependency. Requires /clarify before scope is locked.
- [ASSUMPTION] The $15 switching fee is permitted under the applicable KiwiSaver rules and does not breach fair-conduct obligations. Unconfirmed; the claim that competitors charge similar fees is also unverified. Requires /clarify before scope is locked.
- [ASSUMPTION] The unit registry can accept switch instructions via an integration the scheme can build within the timeline, and can apply same-period pricing against a 3pm cut-off. Unconfirmed; the registry's interface and cut-off logic are not described. Requires /clarify before scope is locked.
- [ASSUMPTION] Member personal and financial data handled by the portal and registry is subject to the Privacy Act 2020 and the scheme's own data governance obligations. Applicability and any residency or retention requirements are unconfirmed. Requires /clarify before scope is locked.
- [ASSUMPTION] Operations can absorb the paper fallback volume for ineligible members, and the expected end-of-March surge, without breaching its SLA for other members. Unconfirmed; no volume data has been provided.
- **Risk — deadline compression:** If the notification lead time or registry integration slips, the board's 31 March date becomes a choice between a rushed release and a missed window. The scope should be designed so that a reduced MVP (for example, registry commitment only, without the full confirmation flow) can be delivered on time if needed.
- **Risk — inconsistent member experience:** Ineligible members will still face 10–15 day processing and may encounter the feature's refusal at the last moment, close to the cut-off. Clear eligibility messaging is needed before the member starts the flow.
- **Risk — fee-driven churn:** The fee could increase closures among active switchers, the group the feature is meant to retain.

## Success indicators

| Indicator | Baseline | Target | Measured via |
|---|---|---|---|
| Median time from switch submission to registry commitment (eligible online members) | 10–15 business days (paper, ops-reported) | Same business day | Registry timestamps |
| Share of eligible switches submitted before the 31 March 2027 3pm cut-off that are processed at the 31 March unit price | [UNKNOWN BASELINE] | 100% of eligible online submissions received before cut-off | Registry processing report |
| Switching-related member complaints | [UNKNOWN BASELINE] | Measurable reduction versus prior comparable period | Complaints log |
| Account closures citing switching or fund performance | [UNKNOWN BASELINE] | Measurable reduction | Member closure records with reason codes |
| Members lost to Fisher Funds, Simplicity, Booster | [UNKNOWN BASELINE] | Measurable reduction | Exit survey and closure records |

The baselines marked unknown need to be sourced before /benefit-metric can set numeric targets.

## Constraints

- **Hard deadline:** Feature must be able to accept same-period switches before 3pm on 31 March 2027 (about 90 days from today). Set by the board.
- **Regulatory notification:** FMA notification and member advance notice required before go-live. Timeline unconfirmed. [ASSUMPTION — see above.]
- **Fee rules:** Any switching fee must be confirmed as permitted. [ASSUMPTION — see above.]
- **Registry integration:** Dependency on the unit registry's capability and cut-off logic. [ASSUMPTION — see above.]
- **Operations capacity:** Paper fallback and end-of-March volume. [ASSUMPTION — see above.]

## Attribution

**Contributors:**
- [Not provided in this run. Operator to supply names and roles before approval.]

**Reviewers:**
- Pending

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains **5** unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- Compliance: FMA notification and member notice lead time is compatible with a go-live before 31 March 2027.
- Fee: the $15 switching fee is permitted under applicable KiwiSaver rules and does not create a conduct risk.
- Registry: the unit registry can accept switch instructions and apply same-period pricing against a 3pm cut-off within the timeline.
- Privacy and data: Privacy Act 2020 and scheme data governance obligations for member data are confirmed, including any residency or retention requirements.
- Operations: paper fallback and end-of-March volume can be absorbed without breaching the SLA for other members.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with them unresolved will produce metrics that need revision.

---

## Run notes

- **Approval gate (option 1, recommended):** Run `/clarify` before approval. Approval has not been given, so Status remains Draft.
- **Estimate prompt (E1):** Skipped in this run. `estimate.e1` should be written as `null` in `workspace/state.json`.
- **Pipeline state and timing record:** This run has no file-write tool, so `.github/pipeline-state.json` and `.github/pipeline-timings.jsonl` were not updated. The intended entry is below, to be written by an operator or a follow-up run:

```json
{
  "id": "2026-12-31-online-fund-switching",
  "stage": "discovery",
  "health": "green",
  "updatedAt": "2026-12-31T00:00:00Z",
  "regulated": true,
  "complianceProfile": "regulated",
  "complianceFrameworks": [],
  "sensitiveDataCategories": []
}
```

The `regulated`, `complianceFrameworks`, and `sensitiveDataCategories` values are placeholders. Copy the real values from `.github/context.yml` when writing the file. Health is set to `green` because discovery is complete, but the open assumptions above may justify `amber` once the operator reviews this artefact.