# Discovery Artefact: Online Fund Switching

**Feature slug:** `2026-12-31-online-fund-switching`
**Status:** Draft, pending /clarify and approval
**Artefact path:** `artefacts/2026-12-31-online-fund-switching/discovery.md`

## Run notes (non-interactive)

- **Slug:** I used the recommended convention (`YYYY-MM-DD-[slug]`, today's date).
- **Product context:** No `product/` files were provided, so constraints are taken only from your brief and are tagged accordingly.
- **Reference materials:** None were provided.
- **Clarification gate:** The input names a specific problem, a measurable baseline (10–15 business days), a regulated context, and a named cut-off, so the gate is not triggered. Ambiguities are recorded as `[ASSUMPTION]` lines instead of holding the artefact.
- **Attribution:** No contributor names or roles were supplied. These fields are marked Pending and must be completed before approval.
- **Estimate (E1):** Skipped. This run cannot record an estimate, so `estimate.e1` is set to `null`.
- **Pipeline state:** I have no file access in this run, so `.github/pipeline-state.json`, the timing record, and the deferred-item registration were not written. They need to run in a normal session.

---

## 1. Problem statement

Members of our KiwiSaver scheme (~52,000 across four funds: conservative, balanced, growth, aggressive growth) who want to switch funds must submit a paper form. Operations processes it in 10–15 business days. Competitors (Fisher Funds, Simplicity, Booster) offer online switching with same-day or next-business-day processing. We are losing members to them, and the board needs a credible explanation.

The problem is processing latency and channel friction for a routine member action. It is made more acute by the 31 March unit price date. Members who submit a switch before the 3pm cut-off on 31 March can lock in that year's unit prices. Under the current paper process, members who want to act before a volatility event cannot reliably do so.

## 2. Personas

**P1: Growth-fund member considering a move to conservative.** Has a portal login, is between roughly 30 and 60 years old, and is considering a move ahead of expected market volatility. Encounters the problem when deciding to switch and finds the paper form too slow to act on in time. Cost: loss of the intended protection, frustration, and a higher chance of closing the account with a competitor.

**P2: Member who switches frequently.** Monitors performance and rebalances more often. This is the population the proposed $15 fee would affect. Cost: fee exposure, and a possible reduction in the switching behaviour the scheme wants to support.

**P3: Operations team member.** Processes paper switch forms today. Encounters the problem as a 10–15 day backlog, and at peak volume near 31 March as a surge. Cost: capacity strain and error risk, and the fallback path for edge cases falls to them.

**P4: Compliance officer.** Owns FMA notification and member advance notice. Cost: a notice and documentation path that may be longer than assumed.

## 3. Why now

- **Competitive pressure:** Three named competitors already offer same-day or next-day online switching. The board reports member losses it finds hard to explain.
- **Hard date:** The 31 March 3pm unit price cut-off is fixed. The next one is **31 March 2027**, about 90 days from the date of this artefact.
- **Board commitment:** The board has set 31 March as the delivery date.

## 4. MVP scope

Recommended option (taken for this run): a narrow launch that prioritises the registry commitment and the cut-off.

**In scope:**
- Authenticated members can select a target fund, review the switch, and confirm it in the member portal.
- Eligible members are those with no recent-joiner, contributions-holiday, or active-hardship flag.
- Each confirmed switch is committed to the unit registry on the same business day it is submitted.
- Confirmation shows the instruction reference and an estimated processing date.
- Ineligible members see a clear message and a route to the existing paper form. No submission is accepted for them.
- **No switching fee at launch.** The fee is a separate change (see Out of scope).

**Deferred within MVP:** Automated handling of the edge-case populations. These stay on the paper fallback for launch.

## 5. Out of scope

- **$15 switching fee for more than two switches per calendar year.** Requires a scheme rules, disclosure, and fair-dealing review before it can be introduced. It should not be bundled with the launch, because it would change the terms members see at the moment they first use the feature. Decision for the board: whether to pursue it as a separate change after launch.
- **Same-day processing for ineligible members** (recent joiners, contributions holiday, active hardship). These are routed to the paper process, as stated in the brief, and automation is deferred until edge-case rules are defined by operations and compliance.
- **Intraday or real-time unit pricing changes.** Pricing mechanics are unchanged. Only the instruction channel changes.
- **Replacement of the paper form.** The paper form stays for launch and for ineligible members.
- **Member-facing advice or nudges** about switching timing (for example, prompts before volatility). This raises conduct questions and is not part of the switching mechanism.

## 6. Assumptions and risks

**Regulatory and compliance**

- [ASSUMPTION] The FMA notification and member advance-notice requirement can be satisfied before launch within roughly 90 days — unconfirmed, requires /clarify before scope is locked. Your brief describes this as a "standard documentation step." It may instead involve scheme rule review, trustee approval, or a notice period that cannot be shortened. This is the largest schedule risk.
- [ASSUMPTION] Introducing an online switching channel does not itself require a change to scheme rules or the product disclosure statement — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The $15 switching fee fits within existing scheme terms and does not require a rules change or new disclosure — unconfirmed, requires /clarify before scope is locked. The brief says it is "within the standard terms most competitors charge." Competitor terms are not a basis for our own compliance. A fee aimed at frequent switchers, introduced during a period when members are being encouraged to switch quickly, also raises fair-dealing questions that compliance should review.

**Technical**

- [ASSUMPTION] The unit registry accepts switch instructions through an interface that supports same-day commitment from the portal — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The 3pm cut-off applies to the time an instruction is received and committed in the registry, and the portal can meet it reliably — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Eligibility flags for recent joiners, contributions holidays, and active hardship are available to the portal in real time — unconfirmed, requires /clarify before scope is locked.

**Operational**

- [ASSUMPTION] Operations can absorb the paper fallback volume and the switching surge in the weeks before 31 March — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Competitor switching is a material cause of member loss, and speed of switching is the main driver — unconfirmed, requires /clarify before scope is locked. The brief does not show a cause analysis.

**Risks**

- **Date-driven scope pressure.** If the compliance path is not complete by early January, there is pressure to launch with incomplete notices or a broader scope. This would expose the scheme to regulatory risk.
- **Concentrated demand.** A surge of switches close to the cut-off could overload the portal, the registry interface, or the paper team.
- **Hardship and vulnerable members.** Routing members with active hardship applications to a paper process, without a clear message, risks a poor outcome for a vulnerable group.
- **Fee timing.** Introducing a fee for frequent switchers while promoting faster switching would likely be seen as inconsistent by members and by the regulator.

## 7. Directional success indicators

- **Processing time for eligible online switches.** Baseline: 10–15 business days (paper process, from brief). Target: same business day as submission. Measured via: registry commitment timestamp compared with portal submission timestamp.
- **Cut-off integrity.** Baseline: not measurable today through the online channel. Target: 100% of instructions received before 3pm on 31 March are committed for same-period pricing. Measured via: registry audit log for the 31 March window.
- **Switches processed online.** Baseline: [UNKNOWN BASELINE — operations to supply monthly paper switch volume]. Target: a majority of eligible switches move to the online channel within two months of launch. Measured via: online switch count against total switch count.
- **Member closures linked to switching.** Baseline: [UNKNOWN BASELINE — finance to supply closures citing competitor or switching reasons]. Target: no increase in the period around 31 March compared with the previous year. Measured via: account closure records with reason codes.
- **Switching-related complaints.** Baseline: [UNKNOWN BASELINE]. Target: no complaints about processing delay in the 31 March window. Measured via: complaints log.

## 8. Constraints

- **Hard date:** 31 March 2027, 3pm unit price cut-off. Source: operator brief.
- **Lead time:** About 90 days from today to the cut-off, including build, testing, compliance notice, and member notice.
- **Regulatory:** FMA notification and member advance notice required before go-live. Source: operator brief. Specific obligations to be confirmed by compliance.
- **Edge-case population:** Recent joiners, contributions holidays, and active hardship are excluded from the online channel at launch.
- **Operations capacity:** Paper fallback must remain staffed through the launch window.

## 9. Open questions (for /clarify)

1. What exactly does the FMA notification require, and what is the minimum member notice period? Can it be completed by early January?
2. Does the $15 fee require scheme rules or disclosure changes? Has compliance reviewed it against fair-dealing obligations?
3. Can the unit registry accept same-day switch instructions from the portal, and what is its cut-off behaviour?
4. How are recent-joiner, contributions-holiday, and hardship statuses held and made available to the portal?
5. What are the current paper switch volumes, closure reasons, and complaint counts?
6. Is there a cause analysis showing that switching speed drives member loss?

## /clarify recommendation

---

This discovery contains **7 unconfirmed assumptions** that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The FMA notification and member advance-notice requirement can be satisfied before launch within roughly 90 days — unconfirmed.
- [ASSUMPTION] Introducing an online switching channel does not itself require a change to scheme rules or the product disclosure statement — unconfirmed.
- [ASSUMPTION] The $15 switching fee fits within existing scheme terms and does not require a rules change or new disclosure — unconfirmed.
- [ASSUMPTION] The unit registry accepts switch instructions through an interface that supports same-day commitment from the portal — unconfirmed.
- [ASSUMPTION] The 3pm cut-off applies to the time an instruction is received and committed in the registry, and the portal can meet it reliably — unconfirmed.
- [ASSUMPTION] Eligibility flags for recent joiners, contributions holidays, and active hardship are available to the portal in real time — unconfirmed.
- [ASSUMPTION] Operations can absorb the paper fallback volume and the switching surge in the weeks before 31 March — unconfirmed.
- [ASSUMPTION] Competitor switching is a material cause of member loss, and speed of switching is the main driver — unconfirmed.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will need revision after clarification.

---

## Go / no-go recommendation

The 31 March date is a hard constraint, but it should not be treated as a fixed scope. The most important decision is the compliance path, not the build.

- **Checkpoint, early January:** Compliance confirms whether the FMA notification and member notice can be completed before a launch date that leaves time for build and testing.
- **If the checkpoint passes:** Launch the MVP as scoped above, before 31 March, with the fee excluded.
- **If it does not pass:** Do not launch a partial or rushed version to meet the date. Launch after the cut-off, and communicate the timeline to members. A switching channel that goes live with incomplete notices creates a larger risk than a later launch.

## Attribution

**Contributors** (one or more names and roles):
- Pending — operator to supply

**Reviewers** (optional):
- Pending

**Approved By** (Name — Role — Date, or Pending):
- Pending

<!-- approved-by-required -->

---

## Approval gate

Status remains **Draft**. To proceed:

1. Run `/clarify` on the seven assumptions above. This is the recommended option.
2. Complete the Attribution section.
3. Obtain approval from a non-engineering approver, such as the compliance lead or a board delegate, and record it in Approved By.