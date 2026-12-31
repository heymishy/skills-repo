# /discovery: CRM call transcription pre-fill

This is a complete draft, but it isn't ready to approve. The main blocker is the unassessed privacy status of transcripts, which should be settled before any real customer call is transcribed, including in a pilot.

**Choices I made, since nobody can reply**

| Prompt | Choice |
|---|---|
| Feature slug | `2026-12-31-crm-call-transcription-prefill` |
| Rollout approach | Phased, starting with one pilot team |
| First-release fields | Address, phone and email; employment status deferred |
| Customers flagged as vulnerable or in hardship | Feature not offered in the first release |
| Approval gate | Option 1: run `/clarify` first |

The middle three are my scope recommendations, not things you told me. Please check those first.

**Not done:** I have no file access in this session, so I haven't:
- checked `product/`, the reference folders, `context.yml` or the EA registry
- saved the artefact, or checked it against `templates/discovery.md`
- updated pipeline state, recorded timing or registered the deferred items

---

# Discovery: CRM call transcription pre-fill

**Status:** Draft, awaiting /clarify
**Feature slug:** `2026-12-31-crm-call-transcription-prefill`
**Created:** 2026-12-31
**Intended path:** `artefacts/2026-12-31-crm-call-transcription-prefill/discovery.md`

## Problem Statement

When customers phone to change their address, phone number, email or employment status, agents type what they hear into Dynamics 365 while still running the call. Approximately 340 customer data quality incidents per month are attributed to manual transcription errors. Across about 280 staff, that is roughly 1.2 incidents per person per month.

**What we don't yet know about the problem**
- **Error type:** Mistyping, mishearing and customer misstatement have different fixes. Speech recognition can also mishear, so it may replace some errors rather than remove them.
- **Distribution:** We don't have incidents by field, or the total number of updates, so the error rate is unknown.
- **Cost:** The effect on customers, rework effort and any privacy breaches from misdirected mail has not been stated.

## Who It Affects

| Persona | When they encounter the problem | Cost or impact |
|---|---|---|
| **Contact centre agent** (within the ~280 staff) | During a live call, while listening, talking and typing | Divided attention and corrections; time cost [UNKNOWN] |
| **Customer updating their details** | After the call, when a wrong detail is used | Missed or misdirected contact and repeat calls; volume [UNKNOWN] |
| **Customer who is vulnerable or in financial hardship** | While disclosing sensitive circumstances alongside a routine update | Greater harm from a wrong detail, and sensitive disclosures could be captured in text |
| **Staff who correct data quality incidents** (role to confirm) | When an incident is raised | Share of ~340 corrections per month; effort per incident [UNKNOWN] |

The privacy team is a key stakeholder because it must assess the new data type.

## Why Now

**[UNKNOWN: requires clarification.]** The incident volume explains why the problem matters, but not why it needs addressing now. Is there a rising trend, a complaint or breach, an audit finding, or a funded CRM programme?

## MVP Scope

**Hypothesis to validate:** Agents who review AI-suggested values save fewer incorrect details than agents who type them, without longer calls or careless confirmation.

**In scope**
- One pilot team, with size and duration to be agreed
- Three fields: address, phone number and email
- Transcription of only the part of the call where details are being updated
- Suggested values in a side panel, which the agent can edit, reject or confirm
- No save without explicit agent confirmation
- Manual entry always available, including when transcription fails or the customer objects
- Feature not offered for customers already flagged as vulnerable or in hardship, and stopped if a flag is raised mid-call
- Enough measurement to compare suggested values with confirmed values, subject to privacy approval

**Why employment status is deferred:** A change in employment can itself signal financial hardship. Including it would bring the feature close to the vulnerability policy boundary before the basics are proven.

**Pilot sizing:** At the average rate, a 30-person team would generate only about 32 incidents per month. The pilot therefore needs a per-update error rate, not just an incident count.

**Entry condition for live calls:** The privacy assessment is complete, and its retention and customer notification decisions are in place. Until then, use synthetic or role-played calls.

## Out of Scope

- **Saving without agent confirmation:** the agent's decision is a fixed boundary of this initiative.
- **Detecting, inferring or suggesting vulnerability or hardship:** this remains an agent judgement under the existing policy.
- **Any automated decision, routing or eligibility outcome based on a transcript:** the feature only suggests field values.
- **Employment status extraction:** deferred until the pilot is reviewed and its handling is agreed with the vulnerability policy owner.
- **Full-call transcription, summaries, sentiment analysis or agent performance monitoring:** these are different purposes and would widen the privacy impact.
- **Rollout to all ~280 staff:** deferred until the pilot results are reviewed.
- **Changes to the existing call recording policy:** transcripts need their own decision.

## Assumptions and Risks

### Assumptions

[ASSUMPTION] Transcripts will be treated as personal information under the Privacy Act 2020 — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A retention period and deletion rule for transcripts can be agreed separately from the call recording policy — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Customers can be adequately notified of transcription and AI processing, as the current recording notice may not cover either — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Azure AI Speech and the chosen LLM can process this data in an approved location, without provider retention or model training that breaches policy — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The telephony platform can supply live call audio for use with Dynamics 365 — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Transcription can be limited to the relevant portion of a call without processing the rest — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Speech recognition is accurate enough on phone audio for spelled-out emails, New Zealand accents, and te reo Māori names and addresses — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Most of the ~340 monthly incidents are errors this feature could prevent, and simpler measures such as address lookup, field validation or read-back would not be sufficient — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Vulnerability and hardship flags are available in Dynamics 365 early enough to control whether the feature is offered — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Existing identity checks for contact detail changes remain in place and are unaffected — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A phased rollout with a pilot group is acceptable — unconfirmed, requires /clarify before scope is locked.

### Risks

| Risk | Why it matters | Scope response |
|---|---|---|
| **Agents confirm without checking** | Human confirmation is the main safeguard, and plausible but wrong values are easy to accept | Measure errors that survive confirmation; test the review step with agents |
| **Sensitive disclosures are captured** | Customers may mention health, family safety or money problems in the same sentence as an address | Limit capture; exclude flagged customers; include in the privacy assessment |
| **Vulnerability emerges mid-call** | A flag check at the start will miss it | Agent can stop capture immediately; agree what happens to text already captured |
| **Confirmed data triggers automation elsewhere** | A downstream process could act on a changed field, indirectly breaching the vulnerability boundary | Map downstream uses before adding employment status |
| **Uneven accuracy across customers** | Some accents, languages or speech patterns may be served worse | Test across representative speech, not just on average |
| **Review takes longer than typing** | The feature could lengthen calls and be ignored | Track handling time and usage |

**What could make this not worth building:** most incidents come from customer misstatement, simpler validation fixes most of them, or the privacy conditions prevent live transcription.

## Directional Success Indicators

Targets are proposals for `/benefit-metric` to confirm.

| Indicator | Baseline | Proposed target | Measurement |
|---|---|---|---|
| **Transcription-related data quality incidents** | ~340 per month across the contact centre | At least 50% lower, or ≤170 per month at full rollout | Existing incident log, using the same attribution method |
| **Incorrect values per 100 field updates** | [UNKNOWN BASELINE] | At least 50% below the pilot team's baseline | Sampled quality check of saved values against call recordings, if policy permits |
| **Wrong suggestions confirmed by agents** | [UNKNOWN BASELINE]; does not exist today | Threshold to be set before the pilot | Suggested and confirmed values compared with sampled calls |
| **Handling time for detail-update calls** | [UNKNOWN BASELINE] | No increase | Telephony or CRM call data |
| **Saves without agent confirmation** | 0 expected; confirm from current process | 0 | CRM audit records |
| **Use on calls with an active vulnerability or hardship flag** | 0; feature does not exist | 0 | Feature usage matched to flag records |

## Constraints

**Stated in the request**
- **Human control:** The agent must review and confirm before anything is saved.
- **Vulnerable customers:** Agents must flag these customers and take additional care. The feature must not automate decisions about them.
- **Privacy:** The privacy team has not assessed transcripts under the Privacy Act 2020 or set a retention period.
- **Call recordings:** Recordings remain subject to the existing policy. That policy should not be assumed to cover transcripts.
- **Technology:** Dynamics 365 is the CRM, Azure AI Speech is the transcription service, and an LLM will extract the values. The LLM and its hosting are not specified.
- **Scale:** Approximately 280 contact centre staff will use the feature.

**Not stated:** budget, timeline, delivery team capability, and any sector-specific regulation.

**For the privacy assessment:** Information about an identifiable individual is personal information under the Act, so a transcript linked to a customer very likely qualifies. The harder questions are purpose, notification, minimisation, security, retention, customer access and correction, and any overseas processing. The assessment should also cover the LLM's inputs and outputs, temporary copies and logs. The privacy team should make the formal determination.

## Architecture / Technical Context

No EA registry data was available, so downstream consumers of the affected customer fields are unknown. This needs checking for both impact and indirect automation.

## Attribution

**Contributors:**
- Hamish — [Role to confirm] — 2026-12-31

**Reviewers:**
- None recorded. Recommended: privacy team, customer vulnerability policy owner, contact centre operations lead

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains 11 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] Transcripts will be treated as personal information under the Privacy Act 2020 — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A retention period and deletion rule for transcripts can be agreed separately from the call recording policy — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Customers can be adequately notified of transcription and AI processing, as the current recording notice may not cover either — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Azure AI Speech and the chosen LLM can process this data in an approved location, without provider retention or model training that breaches policy — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The telephony platform can supply live call audio for use with Dynamics 365 — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Transcription can be limited to the relevant portion of a call without processing the rest — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Speech recognition is accurate enough on phone audio for spelled-out emails, New Zealand accents, and te reo Māori names and addresses — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Most of the ~340 monthly incidents are errors this feature could prevent, and simpler measures such as address lookup, field validation or read-back would not be sufficient — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Vulnerability and hardship flags are available in Dynamics 365 early enough to control whether the feature is offered — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Existing identity checks for contact detail changes remain in place and are unaffected — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A phased rollout with a pilot group is acceptable — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Next steps

1. **Engage the privacy team now.** Their answer could change what is captured, stored and measured.
2. **Break down a recent sample of incidents** by field and cause. This is the quickest test of whether the feature addresses the real problem.
3. **Run `/clarify`**, starting with privacy, live audio access and incident causes.
4. **Approve the discovery.** Name an approver, preferably from outside engineering, and record their role and the date. An empty or pending approver is a hard block at Definition of Ready.
5. **Run `/estimate`** to record the early forecast, then move to `/benefit-metric`.

**When saving this in the repository:** add the feature to `.github/pipeline-state.json` with its compliance settings from `context.yml`, then register the out-of-scope items:

`node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-crm-call-transcription-prefill/discovery.md --feature 2026-12-31-crm-call-transcription-prefill`