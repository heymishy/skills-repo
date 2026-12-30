# Definition: AI-Assisted Customer Data Update, Dynamics 365 CRM

**Nothing has been saved.** I have no file access in this run, so the artefacts are inline below with their intended paths. Pipeline state and timing are also unwritten.

## Items needing a decision

1. **The incident target can't be met within the MVP as worded.** 340 → ≤85/month is a figure for all ~280 agents, but the MVP stops at a pilot. I recommend judging the pilot on a per-agent rate: about 1.21 → ≤0.30 incidents per agent per month.
2. **"<5% agent-corrected" doesn't measure accuracy on its own.** An agent who confirms a wrong suggestion counts as a success. Story 3.1 adds an independent sample check.
3. **Four gates are unresolved:** the PIA (C1), vulnerable customer policy (C2), Azure OpenAI DPA (C3) and telephony audio access. Until they clear, build and test use synthetic data only.
4. **Scope is 2.17x the MVP list.** Six of the 13 stories are additions, mostly compliance gates. The discovery needs an amendment, re-approved by the Contact Centre Product Lead.

## Entry check and defaults taken

| Item | Result |
|---|---|
| Discovery | Approved 2026-06-12. This is over six months old, so reconfirm the 340/month baseline |
| Benefit-metric artefact | Not included; assumed present and passed. Metrics M1–M4 come from the discovery's success indicators |
| Architecture guardrails, reference files, standards index, templates | Not supplied. No guardrail check was run, and no domain tags were set |
| Slicing strategy | **4, risk-first**: any of the four gates could stop or reshape the build |
| Epic grouping | Accepted as proposed: 3 epics, 13 stories |
| Scope notes | Option 1 for each: add to MVP scope |

**Metrics**
- **M1:** Transcription-error incidents, 340 → ≤85/month
- **M2:** PIA completed before go-live
- **M3:** ≥80% of pilot agents using the panel within 4 weeks of launch
- **M4:** <5% agent-corrected extractions on pilot calls

---

# Epics

## Epic 1: Clear the gates
`epics/e1-clear-the-gates.md`

- **Goal:** Resolve the legal, policy and telephony unknowns before customer data is processed.
- **Slicing strategy:** Risk-first
- **Stories:** 1.1–1.5
- **Out of scope:** Agent-facing functionality
- **Guardrails:** Not available to this run

Component names below are illustrative, because no codebase was supplied.

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    TEL[Telephony audio stream] --> CAP[Capture service]\n    PANEL[Dynamics 365 side panel] -->|start or stop| GATE[Eligibility gate]\n    GATE -->|pilot member and not vulnerable| CAP\n    CAP --> STT[Azure AI Speech]\n    STT --> EXT[Extraction service]\n    EXT --> LLM[Azure OpenAI in tenant]\n    EXT -->|suggestions| PANEL\n    PANEL -->|agent confirms| WRITE[CRM write handler]\n    WRITE --> CONTACT[Contact record]\n    WRITE --> OUT[Suggestion outcome]\n    OUT --> RPT[Pilot report]\n    HEALTH[Health and timeout handling] --> PANEL"}}---

## Epic 2: Assisted update during a call
`epics/e2-assisted-update.md`

- **Goal:** Agents review and confirm suggested values instead of transcribing them, with manual entry always available.
- **Slicing strategy:** Risk-first
- **Stories:** 2.1–2.6
- **Out of scope:** Automatic saves, fields beyond the four named, use with vulnerable customers

## Epic 3: Controlled pilot
`epics/e3-controlled-pilot.md`

- **Goal:** Release to a defined group and gather evidence for a full deployment decision.
- **Slicing strategy:** Risk-first
- **Stories:** 3.1–3.2
- **Out of scope:** Deployment to all agents

---

# Stories

Complexity runs from 1 (low) to 3 (high). All dependencies resolve to stories in this set.

## 1.1 Complete the PIA for call transcription
`stories/s1.1-complete-pia.md` | Complexity 2 | **Scope addition**

**As a** Privacy team member, **I want** transcription and extraction assessed as new processing of personal information, **so that** the PIA is complete before go-live (M2).

**Architecture constraints:** None triggered; this is assessment work that satisfies C1.
**Dependencies:** None. The Privacy team queue is about 6 weeks, so submit first.

**Acceptance criteria**
1. **Given** the data flow from audio to CRM, **when** the PIA is submitted, **then** it covers audio, transcripts, extracted values, vulnerability status and outcome records.
2. **Given** the PIA is assessed, **when** its outcome is issued, **then** it states a retention period for each data type, a finding on data minimisation and a finding on consent notice adequacy.
3. **Given** the PIA has conditions, **when** it is approved, **then** each condition has a named owner and a linked story.
4. **Given** the PIA is not approved, **when** pilot readiness is checked, **then** the pilot release is recorded as blocked.

**Out of scope:** PIA for additional fields, call recording or analytics.
**NFRs:** Signed PIA retained as compliance evidence.

## 1.2 Confirm Azure data processing terms
`stories/s1.2-confirm-azure-dpa.md` | Complexity 1 | **Scope addition**

**As a** Legal / Compliance adviser, **I want** written confirmation that the Azure terms cover customer PII, **so that** the PIA rests on confirmed processing terms (M2).

**Architecture constraints:** None triggered; this is legal review that satisfies C3.
**Dependencies:** None. Feeds 1.1.

**Acceptance criteria**
1. **Given** the intended Azure OpenAI service, **when** Legal completes its review, **then** a written decision states whether the DPA covers customer PII.
2. **Given** the intended Azure AI Speech service, **when** Legal completes its review, **then** the decision also covers call audio and transcripts.
3. **Given** the proposed configuration, **when** the Azure platform team documents it, **then** the record names the processing region, storage region and provider retention settings for both services.
4. **Given** coverage is refused or conditional, **when** the decision is issued, **then** 2.1 and 2.3 are marked blocked or updated with the conditions.

**Out of scope:** Assessing external LLM providers.
**NFRs:** Data residency requirement recorded in the NFR profile.

## 1.3 Agree the vulnerable customer rule
`stories/s1.3-agree-vulnerable-customer-rule.md` | Complexity 2 | **Scope addition**

**As a** customer vulnerability policy owner, **I want** to sign off how the policy applies to transcription and suggestions, **so that** the PIA and build use one approved exclusion rule (M2).

**Architecture constraints:** None triggered; this is a policy decision that satisfies C2.
**Dependencies:** None. Must complete before Epic 2 build starts.

**Acceptance criteria**
1. **Given** the current policy, **when** the owner signs off, **then** the decision states whether transcription, extraction and suggestions are each prohibited for vulnerable customers.
2. **Given** the signed decision, **when** the CRM platform team reviews it, **then** it names the CRM data that identifies a vulnerable customer.
3. **Given** vulnerability can emerge mid-call or be unrecorded, **when** the decision is issued, **then** it states what the agent does and what happens to data already captured.

**Out of scope:** Changing the policy; using AI to detect vulnerability.
**NFRs:** Signed decision retained as compliance evidence.

## 1.4 Prove live audio can reach Azure AI Speech
`stories/s1.4-prove-audio-stream.md` | Complexity 3 | MVP item 1

**As an** Azure platform team member, **I want** to prove the telephony platform can stream call audio to Azure AI Speech, **so that** the main technical dependency for reducing transcription errors is settled early (M1).

**Architecture constraints**
- C1: Privacy Act 2020. Creates a network path for call audio; synthetic calls only.
- C3: Azure DPA. No customer PII is sent to Azure before 1.2 completes.

**Dependencies:** None.

**Acceptance criteria**
1. **Given** a scripted test call with no customer data, **when** audio streaming is attempted, **then** the result is recorded as pass or fail with supporting evidence.
2. **Given** streaming succeeds, **when** the test call runs, **then** the record includes speech-to-text delay and whether agent and customer audio are separable.
3. **Given** streaming fails, **when** the finding is issued, **then** it names the limitation and gives a stop, change or alternative recommendation.

**Out of scope:** Production hardening, CRM integration, real calls.
**NFRs:** Encrypted audio transport. Measured delay informs the latency target.

## 1.5 Update the customer consent notice
`stories/s1.5-update-consent-notice.md` | Complexity 2 | **Scope addition**

**As a** Legal / Compliance adviser, **I want** customers told about transcription before it starts, **so that** the consent finding in the PIA is closed before go-live (M2).

**Architecture constraints**
- C1: Privacy Act 2020. Publishes the notice customers receive about collection.

**Dependencies:** 1.1, 1.2

**Acceptance criteria**
1. **Given** the PIA's consent finding, **when** the wording is finalised, **then** Legal and the Privacy team have both approved it in writing.
2. **Given** a pilot call, **when** the customer reaches the point of capture, **then** the approved notice has already been given.
3. **Given** a customer declines transcription, **when** the agent continues the call, **then** the agent guidance directs manual entry with capture left off.

**Out of scope:** Rewriting unrelated privacy notices.
**NFRs:** Published wording is versioned and dated.

## 2.1 Transcribe the relevant part of a call
`stories/s2.1-transcribe-call-portion.md` | Complexity 3 | MVP item 1

**As a** contact centre agent, **I want** to start and stop transcription when a customer gives updated details, **so that** I don't have to type them from memory (M1).

**Architecture constraints**
- C1: Privacy Act 2020. Processes call audio and transcripts.
- C2: Vulnerability policy. Capture requires an eligible result from 2.2.
- C3: Azure DPA. Sends customer audio to Azure.

**Dependencies:** 1.1, 1.2, 1.3, 1.4, 2.2

**Acceptance criteria**
1. **Given** an eligible customer record is open, **when** the agent selects start, **then** transcription begins and the panel shows that capture is active.
2. **Given** capture is active, **when** the agent selects stop or the call ends, **then** no further audio is sent to Azure AI Speech.
3. **Given** the agent has not selected start, **when** a call is in progress, **then** no audio is sent to Azure AI Speech.
4. **Given** a transcript reaches the retention limit set by the PIA, **when** deletion runs, **then** the transcript is no longer retrievable.

**Out of scope:** Whole-call transcription, storing audio recordings, call analytics.
**NFRs:** Encryption in transit and at rest; transcript text excluded from application logs.
**Platform note:** Tested with a simulated stream. Live-stream criteria are deferred under D-03.

## 2.2 Exclude vulnerable customers
`stories/s2.2-exclude-vulnerable-customers.md` | Complexity 2 | **Scope addition**

**As a** customer vulnerability policy owner, **I want** the feature unavailable for vulnerable customers, **so that** the pilot operates within the scope approved in the PIA (M2).

**Architecture constraints**
- C1: Privacy Act 2020. Reads sensitive personal information.
- C2: Vulnerability policy. Enforces the rule signed off in 1.3.

**Dependencies:** 1.3

**Acceptance criteria**
1. **Given** a customer is identified as vulnerable under the approved rule, **when** the agent opens the record, **then** capture cannot be started and no suggestions are shown.
2. **Given** vulnerability status is missing or cannot be read, **when** the agent opens the record, **then** capture cannot be started.
3. **Given** capture is active, **when** the agent marks the feature as unsuitable for this customer, **then** capture stops, suggestions clear and captured data is handled as 1.3 specifies.
4. **Given** the feature is unavailable, **when** the agent updates customer details, **then** manual entry works as it does today.

**Out of scope:** Detecting vulnerability from speech; enabling the feature for vulnerable customers.
**NFRs:** Exclusion enforced server-side. The panel does not display the reason for unavailability.

## 2.3 Extract the four fields
`stories/s2.3-extract-four-fields.md` | Complexity 3 | MVP item 2

**As a** contact centre agent, **I want** the address, phone number, email and employment status picked out of the transcript, **so that** suggestions rarely need correcting (M4).

**Architecture constraints**
- C1: Privacy Act 2020. Processes personal information in transcripts.
- C2: Vulnerability policy. Generates suggestions, so runs only for eligible customers.
- C3: Azure DPA. Sends customer PII to in-tenant Azure OpenAI only.
- C4: Agent confirmation. The extraction service has no CRM write permission.

**Dependencies:** 1.1, 1.2, 1.3, 2.1, 2.2

**Acceptance criteria**
1. **Given** a transcript containing any of the four fields, **when** extraction runs, **then** each stated value is returned against the correct field.
2. **Given** a field is not stated, **when** extraction runs, **then** no value is returned for it.
3. **Given** a customer corrects themselves, **when** extraction runs, **then** only the corrected value is returned.
4. **Given** a transcript contains other personal details or instructions aimed at the model, **when** extraction runs, **then** the output contains only the four permitted fields.
5. **Given** the agreed synthetic test set, **when** extraction is evaluated, **then** fewer than 5% of returned values are incorrect, and missed values are reported separately.

**Out of scope:** Additional fields, sentiment, call summaries, model training on customer data.
**NFRs:** The test set covers varied accents, New Zealand place names, spelled-out emails and background noise.

## 2.4 Show suggestions in the side panel
`stories/s2.4-show-suggestions.md` | Complexity 2 | MVP item 3

**As a** contact centre agent, **I want** suggestions shown beside the current CRM values, **so that** I can check them easily and keep using the panel (M3).

**Architecture constraints**
- C1: Privacy Act 2020. Displays personal information.
- C2: Vulnerability policy. Displays suggestions for eligible customers only.
- C4: Agent confirmation. Displaying a suggestion never changes the record.

**Dependencies:** 2.2, 2.3

**Acceptance criteria**
1. **Given** a value has been extracted, **when** the panel updates, **then** the suggestion appears beside the current value and is labelled as an unconfirmed AI suggestion.
2. **Given** no value was extracted for a field, **when** the panel updates, **then** that field shows no suggestion.
3. **Given** suggestions are displayed, **when** the agent takes no action, **then** the CRM record is unchanged.
4. **Given** the agent opens a different customer record, **when** the panel loads, **then** no suggestions from the previous customer are visible.

**Out of scope:** Redesigning other Dynamics 365 forms.
**NFRs:** Keyboard operable; existing CRM role permissions apply. WCAG 2.2 AA proposed.

## 2.5 Review, edit and confirm before saving
`stories/s2.5-confirm-before-save.md` | Complexity 2 | MVP item 4

**As a** contact centre agent, **I want** to accept, edit or reject each suggestion before saving, **so that** wrong values don't become data quality incidents (M1).

**Architecture constraints**
- C1: Privacy Act 2020. Writes personal information to the CRM.
- C4: Agent confirmation. No write occurs without explicit confirmation.

**Dependencies:** 2.4

**Acceptance criteria**
1. **Given** suggestions are displayed, **when** the agent accepts selected fields and confirms, **then** only those fields are updated.
2. **Given** the agent edits a suggestion, **when** they confirm, **then** the edited value is saved.
3. **Given** the agent rejects a suggestion or closes the panel without confirming, **when** the record is reopened, **then** the original value remains.
4. **Given** a write request lacks agent confirmation, **when** it reaches the CRM write handler, **then** it is rejected.
5. **Given** a value fails existing CRM validation, **when** the agent confirms, **then** it is not saved and the agent sees which field failed.

**Out of scope:** Auto-save, bulk confirmation across customers, new validation rules.
**NFRs:** Server-side validation; each write is attributable to the confirming agent.

These are standard Dataverse names; check them against your schema. The employment status column is omitted because its name wasn't supplied.

---CANVAS-JSON: {"type":"data-model","title":"Data model: confirmed update","content":{"mermaid":"erDiagram\n    contact {\n        uniqueidentifier contactid PK\n        string address1_line1\n        string address1_city\n        string address1_postalcode\n        string telephone1\n        string emailaddress1\n    }"}}---

## 2.6 Fall back to manual entry when AI services fail
`stories/s2.6-degrade-gracefully.md` | Complexity 2 | MVP item 5

**As a** contact centre agent, **I want** to carry on manually when transcription or extraction fails, **so that** an outage doesn't put me off using the panel (M3).

**Architecture constraints**
- C1: Privacy Act 2020. Failure handling can expose personal information in logs.
- C2: Vulnerability policy. Recovery must recheck eligibility.
- C4: Agent confirmation. Recovery never triggers a save.

**Dependencies:** 2.1, 2.2, 2.3, 2.4, 2.5

**Acceptance criteria**
1. **Given** Azure AI Speech is unavailable, **when** the agent starts capture, **then** the panel says assistance is unavailable and manual entry still works.
2. **Given** the LLM fails or exceeds the configured timeout, **when** extraction is pending, **then** the panel stops waiting and directs the agent to manual entry.
3. **Given** a failure occurs after the agent has edited values, **when** the panel shows the failure, **then** those edits remain and are unsaved.
4. **Given** service returns mid-call, **when** the agent restarts capture, **then** eligibility is checked again before audio is sent.

**Out of scope:** A backup AI provider; queuing audio for later processing.
**NFRs:** Error logs contain no transcript text or field values; failures alert the support team.

## 3.1 Measure pilot outcomes
`stories/s3.1-measure-pilot-outcomes.md` | Complexity 2 | **Scope addition**

**As a** contact centre team lead, **I want** suggestion outcomes and incident rates reported, **so that** I can tell whether extraction meets the <5% correction target (M4) and incidents are falling (M1).

**Architecture constraints**
- C1: Privacy Act 2020. Stores records linked to customers and agents.

**Dependencies:** 1.1, 2.5

**Acceptance criteria**
1. **Given** an agent accepts, edits or rejects a suggestion, **when** the action completes, **then** the field name, outcome, agent and time are recorded without the customer's value.
2. **Given** pilot data exists, **when** the report runs, **then** it shows correction rate by field, with rejections listed separately.
3. **Given** pilot data exists, **when** the report runs, **then** it shows the percentage of pilot agents using the panel and incidents per agent per month against the baseline.
4. **Given** a sample of confirmed updates, **when** a reviewer checks them against a PIA-approved source, **then** the report shows the rate of incorrect values that agents confirmed.

**Out of scope:** Individual performance management; long-term analytics.
**NFRs:** Report access limited to authorised roles; retention follows the PIA.

**Reuse check:** Standard CRM auditing records changed values but not rejected suggestions, so I took "genuinely new, proceed". The CRM platform team needs to confirm.

---CANVAS-JSON: {"type":"data-model","title":"Data model: suggestion outcomes","content":{"mermaid":"erDiagram\n    contact {\n        uniqueidentifier contactid PK\n    }\n    systemuser {\n        uniqueidentifier systemuserid PK\n    }\n    suggestion_outcome {\n        uniqueidentifier suggestion_outcomeid PK\n        uniqueidentifier contactid FK\n        uniqueidentifier systemuserid FK\n        string field_name\n        string outcome\n        datetime recorded_at\n    }\n    contact ||--o{ suggestion_outcome : has\n    systemuser ||--o{ suggestion_outcome : records"}}---

## 3.2 Release to a defined pilot group
`stories/s3.2-release-to-pilot.md` | Complexity 2 | MVP item 6

**As a** contact centre team lead, **I want** the feature released only to trained pilot agents, **so that** at least 80% use it within 4 weeks (M3).

**Architecture constraints**
- C1: Privacy Act 2020. Starts live processing; the PIA must be approved.
- C2: Vulnerability policy. Pilot access never overrides the exclusion.
- C3: Azure DPA. Starts live processing of customer PII in Azure.

**Dependencies:** 1.1–1.5, 2.1–2.6, 3.1

**Acceptance criteria**
1. **Given** an agent is outside the pilot group, **when** they open a customer record, **then** the feature is unavailable.
2. **Given** the PIA, DPA confirmation, vulnerability sign-off or consent notice is incomplete, **when** release is requested, **then** the release checklist records a no-go.
3. **Given** an agent is due to join the pilot, **when** access is granted, **then** their training is recorded as complete, including checking suggestions critically and handling vulnerable customers.
4. **Given** the pilot is live, **when** an authorised lead disables the feature, **then** pilot agents can no longer start capture and manual entry still works.

**Out of scope:** Deployment to all ~280 agents.
**NFRs:** Pilot membership changes are auditable.

---

# Regulated constraint propagation (Step 4a)

| Constraint | Triggering stories | Rationale |
|---|---|---|
| C1 Privacy Act 2020 | 1.4, 1.5, 2.1–2.6, 3.1, 3.2 | Build, change or activate components handling personal information, or publish the collection notice |
| C2 Vulnerability policy | 2.1, 2.2, 2.3, 2.4, 2.6, 3.2 | Capture audio, produce or show suggestions, or control when that happens |
| C3 Azure DPA | 1.4, 2.1, 2.3, 3.2 | Create or activate a path sending data to Azure AI services |

C4 is an internal rule, not a regulated gate, but it is carried in 2.3, 2.4, 2.5 and 2.6.

**Exclusions**
- **1.1, 1.2 and 1.3:** assessment and sign-off only.
- **2.5 from C2:** it acts only on suggestions already filtered upstream, and manual updates must stay available for vulnerable customers.
- **3.1 from C2:** it produces no suggestions.

✅ Three constraints checked, with no gaps in the drafted stories. The trigger table still needs human confirmation.

# Benefit coverage matrix

| Metric | Stories that move it |
|---|---|
| M1 Incidents | 1.4, 2.1, 2.5, 3.1 |
| M2 PIA before go-live | 1.1, 1.2, 1.3, 1.5, 2.2 |
| M3 Adoption | 2.4, 2.6, 3.2 |
| M4 Extraction accuracy | 2.3, 3.1 |

There are no metric or story gaps. M3 still needs a definition of "using the panel". I suggest at least one confirmed or rejected suggestion set per week.

# Scope accumulator

| Measure | Result |
|---|---|
| MVP items covered | 6 of 6 |
| Stories written | 13 |
| Additions | 6 (1.1, 1.2, 1.3, 1.5, 2.2, 3.1) |
| Stories deferred / without a metric | 0 / 0 |
| Ratio | 2.17 (1.17 without additions) |

⚠️ **SCOPE DRIFT DETECTED.** I took option 1, intentional growth. Five additions satisfy constraints the discovery already states, and 3.1 is needed to measure its success indicators.

**Proposed discovery amendment, pending re-approval:**
> 7. Complete the PIA, Azure DPA confirmation, vulnerability policy sign-off and consent notice update before the pilot.
> 8. Prevent use of the feature for vulnerable customers.
> 9. Measure pilot outcomes against the success indicators.

# NFR profile
`artefacts/[feature]/nfr-profile.md` | Status: Draft, awaiting human sign-off

| Area | Requirement |
|---|---|
| Performance | No target defined. Set suggestion latency and timeout after 1.4 |
| Security | Encryption in transit and at rest, server-side enforcement, role-based access, no PII in logs, no CRM write access for the AI service |
| Data classification | Restricted (proposed; Privacy team to confirm) |
| Data residency | In-tenant Azure OpenAI; permitted regions to be set in 1.2 |
| Retention | To be set by the PIA |
| Availability | No SLA defined; manual entry stays available during AI outages |
| Accessibility | Keyboard operable; WCAG 2.2 AA proposed |
| Compliance | Privacy Act 2020, which **requires human sign-off before DoR** |

# Entries for `decisions.md`

| ID | Type | Decision |
|---|---|---|
| D-01 | DESIGN | Risk-first slicing |
| D-02 | SCOPE | Six additions accepted by default, pending Product Lead approval |
| D-03 | SCOPE | Live telephony criteria deferred from 2.1. Reinstate when 1.4 confirms the stream is available in the delivery context |
| D-04 | SCOPE | Synthetic data only until 1.1 and 1.2 complete |
| D-05 | DESIGN | "Relevant call portion" means agent-controlled start and stop |
| D-06 | DESIGN | The feature stays off when vulnerability status is unknown |
| D-07 | DESIGN | Outcome records exclude customer values |
| D-08 | SCOPE | Regulated trigger table and exclusions as shown above (source: agent-auto) |

# Pipeline state to apply

Merge this into the feature's entry, and set `updatedAt` when you write it. `guardrails` is empty only because the guardrails file wasn't supplied; seed it if that file exists. Match the metric IDs to those already in state.

```json
{
  "stage": "definition",
  "health": "green",
  "slicingStrategy": "risk-first",
  "guardrails": [],
  "epics": [
    {
      "slug": "e1-clear-the-gates",
      "name": "Clear the gates",
      "status": "not-started",
      "stories": [
        { "slug": "s1.1-complete-pia", "name": "Complete the PIA for call transcription", "stage": "definition", "health": "green" },
        { "slug": "s1.2-confirm-azure-dpa", "name": "Confirm Azure data processing terms", "stage": "definition", "health": "green" },
        { "slug": "s1.3-agree-vulnerable-customer-rule", "name": "Agree the vulnerable customer rule", "stage": "definition", "health": "green" },
        { "slug": "s1.4-prove-audio-stream", "name": "Prove live audio can reach Azure AI Speech", "stage": "definition", "health": "green" },
        { "slug": "s1.5-update-consent-notice", "name": "Update the customer consent notice", "stage": "definition", "health": "green" }
      ]
    },
    {
      "slug": "e2-assisted-update",
      "name": "Assisted update during a call",
      "status": "not-started",
      "stories": [
        { "slug": "s2.1-transcribe-call-portion", "name": "Transcribe the relevant part of a call", "stage": "definition", "health": "green" },
        { "slug": "s2.2-exclude-vulnerable-customers", "name": "Exclude vulnerable customers", "stage": "definition", "health": "green" },
        { "slug": "s2.3-extract-four-fields", "name": "Extract the four fields", "stage": "definition", "health": "green" },
        { "slug": "s2.4-show-suggestions", "name": "Show suggestions in the side panel", "stage": "definition", "health": "green" },
        { "slug": "s2.5-confirm-before-save", "name": "Review, edit and confirm before saving", "stage": "definition", "health": "green" },
        { "slug": "s2.6-degrade-gracefully", "name": "Fall back to manual entry when AI services fail", "stage": "definition", "health": "green" }
      ]
    },
    {
      "slug": "e3-controlled-pilot",
      "name": "Controlled pilot",
      "status": "not-started",
      "stories": [
        { "slug": "s3.1-measure-pilot-outcomes", "name": "Measure pilot outcomes", "stage": "definition", "health": "green" },
        { "slug": "s3.2-release-to-pilot", "name": "Release to a defined pilot group", "stage": "definition", "health": "green" }
      ]
    }
  ],
  "metrics": [
    { "id": "M1", "contributingStories": ["s1.4-prove-audio-stream", "s2.1-transcribe-call-portion", "s2.5-confirm-before-save", "s3.1-measure-pilot-outcomes"] },
    { "id": "M2", "contributingStories": ["s1.1-complete-pia", "s1.2-confirm-azure-dpa", "s1.3-agree-vulnerable-customer-rule", "s1.5-update-consent-notice", "s2.2-exclude-vulnerable-customers"] },
    { "id": "M3", "contributingStories": ["s2.4-show-suggestions", "s2.6-degrade-gracefully", "s3.2-release-to-pilot"] },
    { "id": "M4", "contributingStories": ["s2.3-extract-four-fields", "s3.1-measure-pilot-outcomes"] }
  ]
}
```

---

# Definition drafted, not yet saved

- **Contents:** 3 epics and 13 stories (complexity 1: 1, 2: 9, 3: 3)
- **Scope check:** ⚠️ 6 additions need Product Lead approval
- **NFR profile:** ⚠️ Privacy Act sign-off, latency, residency and retention are open
- **Learning for `workspace/learnings.md`:** Check that success targets can be met within MVP scope. Here, a target for all agents was paired with a pilot-only release.

**Next steps**
1. Submit the PIA, and start 1.2, 1.3 and 1.4 in parallel.
2. Get the discovery amendment and pilot measure for M1 approved.
3. Save these artefacts and apply the state update.
4. Run `/estimate`, then `/review`, starting with 2.2 and 2.3.