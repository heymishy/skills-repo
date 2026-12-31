# Discovery: Call-assisted customer detail updates

**Draft for `/clarify`: not ready for `/benefit-metric`.** The privacy assessment of the transcript is the main blocker.

**How I handled the skill's prompts:**
- **Slug:** `2026-12-31-call-assisted-detail-updates`
- **Next step:** option 1, run `/clarify` (recommended)
- **Estimate:** skipped, as there is no basis for a figure yet
- **Not checked:** I had no file access, so `product/`, reference materials, `context.yml` and the EA registry were not read. Everything below comes from your brief unless marked otherwise.

---

**Status:** Draft, awaiting clarification
**Date:** 2026-12-31
**Save to:** `artefacts/2026-12-31-call-assisted-detail-updates/discovery.md`

## Problem Statement

Contact centre agents update customer address, phone, email and employment status by typing what they hear while also running the call. This produces about **340 customer data quality incidents per month** attributed to manual transcription errors (about 4,080 a year, or 1.2 per agent per month across 280 agents).

The cost per incident, the split by field and the total number of updates are not known. Without the total, 340 cannot be expressed as an error rate.

**The cause needs testing.** "Transcription error" could cover several failures, and the proposed feature does not address them equally:

| Possible cause | Would speech-to-text and AI extraction help? |
|---|---|
| Agent heard correctly, mistyped | Yes, likely |
| Agent misheard | Uncertain: the speech model may mishear the same audio |
| Customer gave wrong or incomplete details | No |
| Right value, wrong field or record | Partly |

Names, email addresses and place names, including te reo Māori, are plausible weak spots for speech recognition. Address validation, a read-back script or customer self-service might fix part of the problem without creating a new data type. They should be compared before committing to this approach.

## Who It Affects

- **Contact centre agent (about 280):** Encounters the problem on live calls involving a detail change. They split attention between listening, typing and the customer, and may have to correct errors later.
- **Customer updating their details:** May miss correspondence or need to call again when details are saved incorrectly. They may not know the call is being transcribed.
- **Customer in hardship or otherwise vulnerable:** Has the same exposure, with potentially greater consequences. They may disclose sensitive circumstances while giving an update, and a change in employment status may itself signal hardship.
- **Data quality staff:** Find and correct the incidents. Team, effort and cost: `[UNKNOWN: requires clarification]`.
- **Privacy team:** Must assess a data type the organisation has not handled before.

## Why Now

`[UNKNOWN: requires clarification]` The brief gives the scale of the problem but no trigger. It does not say whether incidents are rising, or whether there is a deadline, audit finding or funding window. This affects how much time is available for the privacy work.

## MVP Scope

A **limited pilot** testing whether AI-suggested values reduce saved errors compared with manual typing.

**In scope:**
- One volunteer pilot group, using the feature inside Dynamics 365
- **Address, phone and email only**
- Transcription of only the part of the call where details are being updated
- Suggested values in a side panel, which the agent can edit, reject or confirm
- No save without explicit agent confirmation
- Manual entry always available, including when the feature fails
- A way to stop or avoid transcription on calls involving vulnerable customers

**Explicitly deferred: employment status.** It is in your original request, but I recommend holding it back. It is more open to interpretation than a phone number, is closely tied to hardship, and may feed downstream decisions.

**The pilot should not begin until** the privacy assessment is complete, retention is decided, and the vulnerable-customer approach is agreed.

## Out of Scope

- **Automatic saving of extracted values:** agent confirmation is a fixed requirement.
- **Detecting, scoring or flagging vulnerability or hardship:** this remains an agent judgement under existing policy.
- **Any automated decision or routing based on transcript content:** this would breach the stated intent for vulnerable customers.
- **Employment status extraction:** deferred until the pilot provides evidence and downstream uses are understood.
- **Full-call transcription, summaries, sentiment analysis or agent performance monitoring:** these are new purposes needing separate assessment.
- **Using transcripts to train or tune models:** this is a separate purpose from updating a customer's details.
- **Rollout to all 280 staff:** depends on pilot results.
- **Changes to the call recording policy:** transcripts need their own retention decision.

## Assumptions and Risks

### Assumptions

[ASSUMPTION] Most of the 340 monthly incidents are typing errors that AI extraction could prevent — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The transcript, extracted values and any AI prompts or logs will be treated as personal information under the Privacy Act 2020 — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Transcripts can be deleted once the update is confirmed or abandoned, with no obligation to retain them — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Existing call recording notices can be relied on, or amended, to cover transcription and AI processing — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Azure AI Speech and the chosen LLM can process this data in locations and on terms the organisation accepts — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The telephony platform can supply live call audio to Azure AI Speech — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Transcription can be limited to the relevant portion without first transcribing the whole call — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Transcription can be stopped, and captured text discarded, when an agent identifies vulnerability mid-call — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A phased pilot is acceptable instead of a big-bang release — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] No existing or already licensed Dynamics 365 capability meets this need — unconfirmed, requires /clarify before scope is locked.

### Risks

| Risk | Why it matters | What to resolve |
|---|---|---|
| **Agents confirm without checking** | Plausible but wrong values may be approved under time pressure. Confirmation alone does not prove accuracy. | Test with deliberate errors; consider customer read-back |
| **Vulnerability recognised too late** | Sensitive disclosures may be transcribed before the agent flags the customer | Agree default behaviour for flagged and mid-call cases |
| **Indirect automation** | A saved field could trigger a downstream process even though an agent confirmed it | Map what consumes each field, especially employment status |
| **Excess collection** | Transcripts may capture third parties, health details or payment information | Define the capture boundary and exclusions |
| **Uneven accuracy** | Errors may be concentrated among particular accents, languages or speech impairments | Test accuracy across representative customer groups |
| **Fraudulent detail changes** | Changing contact details can enable account takeover, and faster updates could help an attacker | Confirm identity checks happen before any update |

**What could make this not worth building:** most incidents have other causes, simpler validation achieves a similar reduction, review takes longer than typing, or privacy conditions prevent live transcription.

## Directional Success Indicators

Targets marked "proposed" are mine, for `/benefit-metric` to test.

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Monthly incidents from manual transcription | About 340 | Proposed: 50% reduction at full rollout | Existing data quality incident log |
| Incorrect saved fields per 100 updates | `[UNKNOWN BASELINE]` | Proposed: at least 50% below manual entry | Sampled comparison of CRM values with call recordings, if privacy permits |
| Wrong suggestions confirmed by agents | Not applicable today; establish in testing | Proposed: under 2% of confirmed fields | Seeded-error tests and sampled review |
| Time to complete a detail update | `[UNKNOWN BASELINE]` | No increase | CRM timestamps or timed observation |
| Values saved without agent confirmation | `[UNKNOWN BASELINE]`; feature does not exist yet | 0 | CRM audit log |
| Vulnerable-customer handling breaches linked to the feature | `[UNKNOWN BASELINE]`; feature does not exist yet | 0 | Quality assurance review and complaints log |

**Do not judge the pilot on incident counts alone.** At the current average, 20 agents would generate only about 24 incidents a month, so normal variation could hide or mimic an improvement. Errors per 100 updates is the better pilot measure.

## Constraints

**Confirmed in the brief:**
- The feature sits in Dynamics 365 and uses Azure AI Speech, with an LLM for extraction.
- The agent must review and confirm before anything is saved.
- The feature must not automate decisions for vulnerable customers, and the customer vulnerability policy applies.
- Call recordings follow the existing recording policy. That policy has not been shown to cover transcripts.
- The Privacy Act 2020 applies. Transcript status and retention have not been assessed.
- The eventual user base is about 280 staff.

**Questions for the privacy team:**

A transcript linked to an identifiable customer is very likely to be personal information, so I suggest planning on that basis while awaiting their formal view. The assessment should cover:

1. **Purpose and necessity:** is transcription necessary, and how little can be captured?
2. **Transparency:** what must customers be told, and what happens if they object?
3. **Retention:** what applies separately to the transcript, extracted values, prompts, logs and audit record?
4. **Access and correction:** how would requests covering transcripts be met?
5. **Accuracy:** what checks are reasonable before a value is used?
6. **Providers and location:** where is data processed, and can providers retain or reuse it?
7. **Voice data:** does any planned feature go beyond transcription into speaker identification or inference, potentially engaging the Biometric Processing Privacy Code?

**Not known:** budget, deadline, team capacity, telephony platform, LLM selection and sector-specific obligations.

## Architecture / Technical Context

No EA registry data was available. Telephony audio access and the downstream consumers of the four customer fields are the dependencies to confirm first.

## Attribution

**Contributors:**
- Hamish — Role to be confirmed — 2026-12-31

**Reviewers:**
- None recorded. Suggested: privacy, customer vulnerability policy owner, contact centre operations

**Approved By:**
- Pending

An empty or pending approver will cause a hard block at Definition of Ready.

---

## /clarify recommendation

This discovery contains 10 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] Most of the 340 monthly incidents are typing errors that AI extraction could prevent — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The transcript, extracted values and any AI prompts or logs will be treated as personal information under the Privacy Act 2020 — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Transcripts can be deleted once the update is confirmed or abandoned, with no obligation to retain them — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Existing call recording notices can be relied on, or amended, to cover transcription and AI processing — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Azure AI Speech and the chosen LLM can process this data in locations and on terms the organisation accepts — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The telephony platform can supply live call audio to Azure AI Speech — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Transcription can be limited to the relevant portion without first transcribing the whole call — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Transcription can be stopped, and captured text discarded, when an agent identifies vulnerability mid-call — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A phased pilot is acceptable instead of a big-bang release — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] No existing or already licensed Dynamics 365 capability meets this need — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Next actions

1. **Start the privacy assessment now.** It could change the scope or stop the feature.
2. **Review a sample of the 340 incidents** by cause and field to test whether this is the right solution.
3. **Run `/clarify`**, beginning with incident causes, vulnerable-customer handling and telephony access.

**Pipeline state was not updated, and no files were saved.** In a session with repository access:
- Save this artefact.
- Append the timing record. No start time was captured in this run.
- Register the out-of-scope items:
  `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-call-assisted-detail-updates/discovery.md --feature 2026-12-31-call-assisted-detail-updates`
- Set `estimate.e1` to `null` in `workspace/state.json`.
- After approval, update `.github/pipeline-state.json` with stage `discovery`, health `green`, and the compliance and governance fields from `.github/context.yml`.