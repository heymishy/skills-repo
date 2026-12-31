**Run notes:** The input names the problem, system, users and main constraints, so I drafted without stopping for clarification. I had no file access, so no product context, reference materials, `context.yml` or EA registry data is reflected. Suggested slug: `2026-12-31-call-transcription-crm-prefill`.

---

# Discovery: AI-assisted capture of customer detail updates during calls

**Status:** Draft (not approved)
**Slug:** `2026-12-31-call-transcription-crm-prefill`
**Date:** 2026-12-31

## Problem

Contact centre agents update customer address, phone number, email and employment status by typing what the customer says during a call. This manual transcription is error-prone, causing about **340 customer data quality incidents per month**.

The cost per incident, the split by field, and the downstream effects (such as misdirected mail or failed contact) have not been stated.

## Who it affects

| Persona | When they encounter the problem | Impact |
|---|---|---|
| **Contact centre agent** (about 280 staff) | Capturing details while also holding the conversation | Typing errors, and attention split between the customer and the screen |
| **Customer updating their details** | During the call, and later when wrong data is used | Records about them are wrong; they may miss communications or need to call again |
| **Customer in hardship or vulnerable** | Same, on calls needing additional care | Errors or missed contact may cause greater harm; agent attention matters more |
| **Data quality remediation owner** (role to be named) | When an incident is raised | Rework across about 340 incidents a month |

The privacy team and the owner of the customer vulnerability policy are key stakeholders.

## Why now

`[UNKNOWN — requires clarification]` The incident volume shows an ongoing cost, but no trigger (such as a regulatory, strategic or volume change) was given.

## MVP scope

*Recommended scope, not yet confirmed.*

**Included:**
- A pilot group of agents. I suggest 20–30 as a starting point, with a comparison group.
- Three fields: **address, phone number and email**.
- Agent starts and stops transcription for the update portion of the call.
- A side panel showing current and suggested values, with edit, accept or reject for each field.
- Nothing is saved without agent confirmation. Manual entry remains available.
- Transcript used only to produce suggestions and not retained afterwards, unless the privacy assessment requires or permits otherwise.

**Deferred:** employment status. A change in it can signal financial hardship, so it needs review against the vulnerability policy first. Revisit this if it accounts for a large share of incidents.

**Validation question:** Do reviewed suggestions produce fewer incorrect records than manual typing, without making calls harder to handle?

## Out of scope

| Item | Reason |
|---|---|
| Automatic saving of extracted values | The agent must always confirm |
| Detecting, scoring, inferring or flagging vulnerability or hardship | The feature must not automate decisions about vulnerable customers; flagging stays with the agent |
| Any eligibility, credit, collections or account decision based on transcripts or extracted values | Outside the purpose of data capture |
| Full-call transcription, analytics, summaries, quality scoring or agent monitoring | New uses of a data type that has not been assessed |
| Employment status (MVP) | Needs vulnerability policy review |
| Full rollout to all 280 staff (MVP) | Depends on pilot results |

## Assumptions and risks

### Assumptions

[ASSUMPTION] The call transcript is personal information under the Privacy Act 2020 and must be handled as such — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The transcript can be discarded after the agent confirms or rejects the suggestions, with no conflicting record-keeping obligation — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Existing call recording notices and policy do not by themselves cover transcription and AI processing — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Azure AI Speech and the LLM can process this data in an approved location and on approved terms, including no provider use for training — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The telephony platform can supply live audio to Azure AI Speech and link it to the correct Dynamics 365 record — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Most of the 340 monthly incidents involve the three MVP fields — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Speech recognition and extraction are accurate enough on real calls, including New Zealand accents, te reo Māori place names, spelled-out emails and background noise — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The feature may be used on calls with vulnerable customers, provided it only suggests field values — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A phased pilot is acceptable in place of a big-bang release — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Rubber-stamping:** agents may confirm suggestions without checking them, replacing typing errors with AI errors.
- **Incidental sensitive information:** customers may mention health, hardship or other people's details while transcription is on.
- **Wrong root cause:** some errors may come from mishearing or missing validation. Address lookup and format checks could be a cheaper fix for part of the problem and should be compared.
- **Added handling burden:** slow or poor suggestions could lengthen calls and take attention from the customer.

## Success indicators

*Targets are proposals for `/benefit-metric` to confirm.*

| Indicator | Baseline | Target | How measured |
|---|---|---|---|
| Transcription-error incidents on in-scope fields, per 1,000 updates | `[UNKNOWN BASELINE]` (overall volume is about 340 a month) | 50% lower than the comparison group | Data quality incident log and Dynamics audit history |
| Saved AI suggestions later found to be wrong | `[UNKNOWN BASELINE]` (new capability) | Below the manual entry error rate | Sampled checks of saved values against call recordings, as privacy policy permits |
| Average handle time for update calls | `[UNKNOWN BASELINE]` | No increase | Telephony reporting, pilot against comparison group |
| Saves without agent confirmation, or automated vulnerability decisions | Not applicable (new capability) | Zero | Design review, testing and audit logs |

## Constraints

**Stated in the request:**
- The agent always confirms before saving.
- Transcription uses Azure AI Speech, field extraction uses an LLM, and the feature sits in Dynamics 365 CRM.
- Calls are recorded and retained under the existing call recording policy.
- The customer vulnerability policy requires agents to flag vulnerable customers and take additional care. This feature must not automate decisions for them.
- The Privacy Act 2020 applies to the organisation's handling of personal information.

**Open dependency:** The privacy team has not assessed whether the transcript is personal information or how long it can be retained. My working view is that a transcript linked to an identifiable customer is very likely personal information. The privacy team needs to confirm this.

**Recommended gate:** complete a privacy impact assessment before any live customer audio is processed, including in the pilot. It should cover purpose, customer notification, retention, security, offshore processing and accuracy. Not retaining the transcript does not remove the need for it.

Budget, timeline and team capability were not stated.

## Attribution

**Contributors:**
- Hamish — role not stated — 2026-12-31

**Reviewers:**
- None yet

**Approved By:**
- Pending

## /clarify recommendation

This discovery contains 9 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The call transcript is personal information under the Privacy Act 2020 and must be handled as such — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The transcript can be discarded after the agent confirms or rejects the suggestions, with no conflicting record-keeping obligation — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Existing call recording notices and policy do not by themselves cover transcription and AI processing — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Azure AI Speech and the LLM can process this data in an approved location and on approved terms, including no provider use for training — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The telephony platform can supply live audio to Azure AI Speech and link it to the correct Dynamics 365 record — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Most of the 340 monthly incidents involve the three MVP fields — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Speech recognition and extraction are accurate enough on real calls, including New Zealand accents, te reo Māori place names, spelled-out emails and background noise — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The feature may be used on calls with vulnerable customers, provided it only suggests field values — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A phased pilot is acceptable in place of a big-bang release — unconfirmed, requires /clarify before scope is locked.

---

## Next steps

**Approval:** I recommend option 1, running `/clarify` before sign-off. Start with the privacy questions and the incident split by field. Also confirm your role, the other contributors and a named approver; a pending approver will block Definition of Ready.

**Estimate:** skipped for now (`e1: null`). You can run `/estimate` before `/benefit-metric`.

**Not done, because I can't write files or run commands:**
- **Artefact:** save it to `artefacts/2026-12-31-call-transcription-crm-prefill/discovery.md`.
- **Pipeline state:** **not updated.** In `.github/pipeline-state.json`, add the feature with `stage: "discovery"`, `health: "green"` and `updatedAt`. Copy the compliance fields, governance gates and any framework guardrails from `.github/context.yml`.
- **Timing:** no record was added to `.github/pipeline-timings.jsonl`, and I did not capture a start time.
- **Deferred items:** after saving, run this from the repository root:

```bash
node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-call-transcription-crm-prefill/discovery.md --feature 2026-12-31-call-transcription-crm-prefill
```