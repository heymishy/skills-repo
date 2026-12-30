# Discovery: Call transcription to pre-populate customer updates in Dynamics 365

**Status:** Draft, not approved
**Feature slug:** `2026-12-31-contact-centre-call-transcription-autofill`
**Date:** 2026-12-31

## Problem statement

Contact centre agents manually type customer details (address, phone number, email, employment status) into the CRM while the customer says them on a call. This is error-prone, causing about **340 customer data quality incidents per month** attributed to manual transcription errors.

The downstream cost of these incidents (rework, misdirected correspondence, complaints, privacy breaches) is `[UNKNOWN]`, as is their split by field.

## Who it affects

| Persona | When they hit the problem | Cost or impact |
|---|---|---|
| **Contact centre agent** (about 280 staff will use the feature) | Capturing changed details while holding a live conversation | Divided attention, typing errors and likely rework |
| **Customer updating their details** | After an incorrect value is saved | Records about them are wrong; they may miss contact or need to call again |
| **Customer in financial hardship or vulnerable** | During calls where agents must flag them and take additional care | Errors or inappropriate processing could cause greater harm. Agent attention must not shift from the customer to the screen |

**Other stakeholders:** the privacy team (assessment outstanding) and the owner of the customer vulnerability policy. Owners for data quality and contact centre operations are `[UNKNOWN]`.

## Why now

`[UNKNOWN]`: no trigger was given. The incident volume shows the size of the problem, but not why it should be addressed now rather than later.

## MVP scope

This is a proposed boundary for confirmation.

**Hypothesis to validate:** AI-suggested values, reviewed by an agent, produce fewer data quality incidents than manual typing without adding unacceptable handling effort.

**In scope:**
- A pilot group of agents in Dynamics 365
- Four fields: address, phone number, email and employment status
- Agent-initiated start and stop of transcription for the relevant part of the call
- Real-time transcription using Azure AI Speech, with LLM extraction of field-value pairs
- A side panel where the agent reviews, edits or rejects suggestions, then confirms before saving
- Manual entry remaining available at all times

**Explicitly deferred:** rollout to all 280 staff (until pilot results are reviewed) and any further fields.

The pilot can be designed now, but it should not process real customer calls until the privacy assessment is complete.

## Out of scope

1. **Saving without agent confirmation:** the AI output is a suggestion only.
2. **Automated vulnerability or hardship detection, flagging or decisions:** agents keep this responsibility under the customer vulnerability policy.
3. **Full-call transcription and analytics** (sentiment, quality scoring, coaching): the purpose is capturing updated details.
4. **Fields beyond the four named:** accuracy and value need to be shown on these first.
5. **Changes to call recording or its retention policy:** audio recording continues under the existing policy.

## Assumptions and risks

### Assumptions

[ASSUMPTION] The transcript and extracted values are personal information under the Privacy Act 2020, and must be handled as such until the privacy team determines otherwise — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Transcripts can be discarded once the agent confirms or cancels, with no need to retain them for audit or dispute handling — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The existing call recording notice and policy do not automatically cover transcription and LLM processing — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Azure AI Speech and the LLM can be configured to meet data location, vendor retention and model training requirements — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The telephony platform can supply live call audio to Azure AI Speech and link it to the correct Dynamics 365 customer record — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Speech recognition and extraction are accurate enough for New Zealand accents, te reo Māori names and addresses, and spelled-out email addresses — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Saving an employment status change does not trigger automated credit, collections or hardship decisions downstream — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Vulnerable customers' calls may be transcribed, provided no decision about them is automated — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A phased rollout starting with a pilot group is acceptable — unconfirmed, requires /clarify before scope is locked.

### Risks (what could make this not worth building)

- **Rubber-stamping:** agents may confirm plausible but wrong suggestions, replacing typing errors with AI errors that are harder to spot.
- **Wrong root cause:** some of the 340 incidents may come from mishearing or from not reading details back, which transcription may not fix.
- **Handling time:** reviewing and editing could take longer than typing.
- **Incidental sensitive information:** even a short capture may include hardship, health or family disclosures.
- **Privacy outcome:** the assessment could restrict or rule out the design.
- **Simpler alternatives:** address lookup, email and phone validation, or customer self-service may remove much of the problem at lower risk. Compare these before committing.

## Directional success indicators

Targets below are proposals, not agreed commitments.

| Indicator | Baseline | Proposed target | How measured |
|---|---|---|---|
| Transcription-attributable data quality incidents | About 340 per month across the contact centre; pilot group `[UNKNOWN BASELINE]` | At least 50% lower rate per 1,000 updates in the pilot group | Incident log and CRM update counts, compared with the same group beforehand or a control group |
| Time to complete a detail update | `[UNKNOWN BASELINE]` | No increase | Telephony and CRM timestamps, sampled before and during the pilot |
| Suggestions saved unedited that are correct | `[UNKNOWN BASELINE]` (new capability) | At least 98% | Sampled QA of saved values against call recordings |
| Saves without agent confirmation | `[UNKNOWN BASELINE]` (new capability) | Zero | CRM audit log |

## Constraints

**Confirmed from your description:**
- The agent always reviews and confirms before saving.
- The feature must not automate decisions for vulnerable customers.
- The customer vulnerability policy continues to apply: agents flag these customers and handle them with additional care.
- Calls are recorded and retained under the existing call recording policy.
- The solution uses Dynamics 365, Azure AI Speech and an LLM.

**Unresolved:**
- The privacy team has not assessed whether transcripts are personal information or how long they can be retained.
- The rollout approach is not defined.
- Budget, timeline and team capability were not provided.

**Questions to put to the privacy team:** purpose and notice at collection, retention and deletion, security, offshore processing, customer access and correction, and whether a privacy impact assessment is needed.

## Architecture / technical context

The expected flow is call audio → Azure AI Speech → LLM extraction → Dynamics 365 side panel → agent confirmation → save. The telephony platform, LLM service and hosting region are not yet specified. No EA registry data was available.

## Attribution

**Contributors:**
- Hamish — role not provided — 2026-12-31

**Reviewers:**
- None yet

**Approved By:**
- Pending

## /clarify recommendation

This discovery contains 9 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The transcript and extracted values are personal information under the Privacy Act 2020, and must be handled as such until the privacy team determines otherwise — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Transcripts can be discarded once the agent confirms or cancels, with no need to retain them for audit or dispute handling — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The existing call recording notice and policy do not automatically cover transcription and LLM processing — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Azure AI Speech and the LLM can be configured to meet data location, vendor retention and model training requirements — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The telephony platform can supply live call audio to Azure AI Speech and link it to the correct Dynamics 365 customer record — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Speech recognition and extraction are accurate enough for New Zealand accents, te reo Māori names and addresses, and spelled-out email addresses — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Saving an employment status change does not trigger automated credit, collections or hardship decisions downstream — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Vulnerable customers' calls may be transcribed, provided no decision about them is automated — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A phased rollout starting with a pilot group is acceptable — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Session notes (not part of the artefact)

**Choices I made for you:**
- Used the slug above.
- Chose option 1 at the approval gate: run `/clarify` before approval. It has not been run.
- Recommend `/estimate` next. It has not been run, so no estimate is recorded.

**Check first:** whether an employment status change triggers anything automatically. If it does, a wrong value confirmed by an agent could feed an automated decision about a customer in hardship.

**Not done, because I can't read, write or run anything here:**
- **Saving:** save the artefact to `artefacts/2026-12-31-contact-centre-call-transcription-autofill/discovery.md`.
- **Context checks:** product files, reference materials, `.github/context.yml`, the EA registry and any reference corpus were not read. The template was not used; the structure follows the skill.
- **Deferred items:** after saving, run:
  ```
  node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-contact-centre-call-transcription-autofill/discovery.md --feature 2026-12-31-contact-centre-call-transcription-autofill
  ```
- **Pipeline state:** `.github/pipeline-state.json` is **not** updated. The skill calls for this once the artefact is saved and approved. The compliance fields must come from `context.yml`.
- **Timing:** no record was added to `.github/pipeline-timings.jsonl`, as I had no start time to record.

**Before approval:** add contributor roles, reviewers and a named approver. An empty Approved By field will block Definition of Ready.