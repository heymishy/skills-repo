# Definition: AI-Assisted Customer Data Update (Dynamics 365 CRM)

**Result:** 3 epics, 12 stories, sliced risk-first. The stories are drafted, but the feature is **not clear to build against real customer data**.

I can't read or write files here, so nothing has been saved and pipeline state is **not** updated. All content is below, under its target path. I didn't have the repository templates, so the layout follows the skill's rules.

## Needs a human decision

| # | Issue | Why it matters | Owner |
|---|---|---|---|
| 1 | No MVP item **excludes vulnerable customers**. It is listed as out of scope, but excluding them takes a mechanism. | Without it, C2 can be breached on the first pilot call. | Product Lead, vulnerability policy owner |
| 2 | No MVP item covers the **consent notice**, or a customer who declines. | C1 obligation. | Legal, Product Lead |
| 3 | The PIA has a 6-week queue, and the Privacy team was unengaged when discovery was approved (2026-06-12, over six months ago). | Likely critical path. Check its status now. | Product Lead |
| 4 | Azure OpenAI DPA coverage (C3) and the telephony audio stream are unconfirmed. | Either could stop the design. | Legal, platform teams |
| 5 | The "< 5% agent-corrected" measure can look good when agents accept wrong values without checking them. | It is not a true accuracy measure. S3.1 adds a sampled audit. | Product Lead |

## Entry, scope and strategy

- **Entry condition:** met. Discovery is Approved. The benefit-metric artefact was not included, so I assume it passed and use the four success indicators as its metrics:
  - **M1:** transcription-error incidents, 340/month to ≤ 85
  - **M2:** PIA completed before go-live
  - **M3:** pilot adoption ≥ 80% within 4 weeks
  - **M4:** agent-corrected extractions < 5%
- **Loaded:** 6 MVP items, 4 metrics, 7 persona groups.
- **Architecture guardrails:** `.github/architecture-guardrails.md` was not available, so no guardrail check was run and `guardrails` is `[]`.
- **Domain tags:** omitted because `.github/standards/index.yml` could not be read.
- **Slicing strategy:** **4, risk-first** (my recommendation). The biggest unknowns are approvals, the audio stream and extraction accuracy.
- **Epic grouping:** accepted as proposed below.

---

## Epics

### `epics/e1-gates-and-feasibility.md`
**Title:** Clear the gates and prove feasibility
**Slicing strategy:** Risk-first
**Goal:** Resolve the legal, policy and technical unknowns that could stop or reshape the feature.

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    PANEL[D365 side panel] --> GATE[Eligibility and consent gate]\n    GATE --> AUDIO[Telephony audio adapter]\n    AUDIO --> STT[Azure AI Speech transcription]\n    STT --> EXTRACT[Field extraction service]\n    EXTRACT --> LLM[Azure OpenAI in tenant]\n    EXTRACT --> PANEL\n    PANEL --> CONFIRM[Agent confirm handler]\n    CONFIRM --> CRM[Dynamics 365 contact]\n    CONFIRM --> EVENTS[Assist outcome log]"}}---

*Module names are proposed, not existing files.*

**Out of scope:** production use with real customers.
**Stories:** S1.1 to S1.4

### `epics/e2-assisted-update.md`
**Title:** Agent-confirmed assisted update
**Slicing strategy:** Risk-first
**Goal:** An eligible call produces suggestions that are saved only when the agent confirms them.
**Out of scope:** automated saves, fields beyond the four, vulnerable-customer calls.
**Stories:** S2.1 to S2.5

### `epics/e3-pilot.md`
**Title:** Measured pilot
**Slicing strategy:** Risk-first
**Goal:** Run a controlled pilot that can show whether M1, M3 and M4 are met.
**Out of scope:** rollout to all 280 agents.
**Stories:** S3.1 to S3.3

---

## Constraint key

Each story's Architecture Constraints field refers to these:

- **C1 (Privacy Act 2020):** no real customer data is processed before PIA approval. Collect only what is needed. Retention, notice and security follow the PIA outcome. Audio and transcripts are not persisted or logged unless the PIA explicitly allows it (proposed design default).
- **C2 (vulnerability policy):** no transcription or suggestions on vulnerable-customer calls. The policy owner signs off the scope interpretation before build.
- **C3 (Azure DPA):** no customer PII goes to Azure OpenAI until Legal confirms DPA coverage. In-tenant only, no external LLM API.
- **C4 (agent confirmation):** no CRM write without explicit agent confirmation. No auto-save.

---

## Stories

### `stories/s1.1-privacy-approvals.md`: Obtain privacy and legal approvals
**Epic:** E1 | **Complexity:** 2 | **Dependencies:** none
**Story:** As the **Privacy team**, I want the transcription data flow assessed and approved, so that **M2** (PIA before go-live) is met.

- **AC1:** Given the proposed data flow, when the PIA is submitted, then it covers collection, notice, use, security, accuracy, retention, data location and data minimisation for audio, transcripts and extracted values.
- **AC2:** Given the submitted PIA, when the Privacy team completes its review, then a dated outcome is recorded with any conditions and a named owner for each.
- **AC3:** Given the DPA question (C3), when Legal responds, then a written yes or no on coverage for customer PII is recorded.
- **AC4:** Given the current consent notice, when Legal reviews it, then approved wording and the handling for a customer who declines are recorded.

**Architecture Constraints:** none (assessment and documentation only)
**NFRs:** Outcomes are stored where auditors can retrieve them.
**Out of scope:** building the consent step (S2.1); vulnerability policy (S1.2).
**Scope note:** consent wording is an addition (see accumulator).

### `stories/s1.2-vulnerability-scope-decision.md`: Decide vulnerable-customer handling
**Epic:** E1 | **Complexity:** 1 | **Dependencies:** none
**Story:** As the **customer vulnerability policy owner**, I want the exclusion rule defined and signed off, so that pilot agents can use the panel on eligible calls, supporting **M3**.

- **AC1:** Given the C2 policy, when the owner reviews the feature, then a signed decision states whether it covers transcription, suggestions or both.
- **AC2:** Given that decision, when it is recorded, then it names the data source that marks a customer as vulnerable.
- **AC3:** Given vulnerability first becomes apparent during a call, when the decision is recorded, then it states what the agent must do and what happens to data already captured.

**Architecture Constraints:** none (decision only)
**NFRs:** none
**Out of scope:** changing the policy; enabling the feature for vulnerable customers.
**Scope note:** addition (see accumulator).

### `stories/s1.3-telephony-audio-spike.md`: Prove the telephony audio stream
**Epic:** E1 | **Complexity:** 3 | **Dependencies:** `[External: Azure and telephony platform access, not yet confirmed]`
**Story:** As the **Azure platform team**, I want to confirm that telephony audio can reach Azure AI Speech, so that the capture path behind **M1** is proven before it is built.

- **AC1:** Given a staff test call using a script of synthetic details, when audio is streamed, then Azure AI Speech returns transcript text while the call is still in progress.
- **AC2:** Given the same test call, when the results are recorded, then they state the measured delay and whether customer and agent audio can be told apart.
- **AC3:** Given the spike is complete, when the team reports, then a dated go or no-go records the integration method, processing region and any blockers.

**Architecture Constraints:** C1
**NFRs:** Test audio contains no real customer data.
**Out of scope:** production integration; extraction; any UI.

### `stories/s1.4-extraction-accuracy-baseline.md`: Measure extraction accuracy on synthetic calls
**Epic:** E1 | **Complexity:** 3 | **Dependencies:** `[External: in-tenant Azure OpenAI and Speech access, not yet confirmed]`
**Story:** As a **contact centre operations team lead**, I want extraction accuracy measured before the pilot, so that we know whether **M4** is achievable.

- **AC1:** Given a labelled set of synthetic call audio covering all four fields, New Zealand accents and place names, and spelled-out emails, when it is processed, then precision, recall and error rate are reported for each field.
- **AC2:** Given calls where a value is mentioned but no change is requested, when processed, then false suggestions are counted and reported.
- **AC3:** Given the report, when operations and product review it, then a dated proceed, rework or stop decision is recorded against the 5% target.

**Architecture Constraints:** C1, C3
**NFRs:** Synthetic data only. The test set can be rerun after prompt or model changes.
**Out of scope:** live audio; CRM integration; model fine-tuning.

### `stories/s2.1-call-eligibility-and-consent.md`: Gate transcription on eligibility and consent
**Epic:** E2 | **Complexity:** 3 | **Dependencies:** s1.1-privacy-approvals, s1.2-vulnerability-scope-decision
**Story:** As a **contact centre agent**, I want transcription to start only on eligible calls where notice has been given, so that I can use the panel without breaching policy (**M3**).

- **AC1:** Given a customer marked as vulnerable, when the agent opens the panel, then the start control is unavailable and no audio is sent for transcription.
- **AC2:** Given an eligible call, when the agent has not recorded that the approved notice was given, or the customer declines, then no audio is sent and manual update remains available.
- **AC3:** Given active transcription, when the agent selects stop, then audio capture ends and no further transcript text is produced.
- **AC4:** Given active transcription, when the agent marks the customer as vulnerable, then capture stops and all unsaved suggestions are removed.
- **AC5:** Given vulnerability status cannot be retrieved, when the panel loads, then transcription stays unavailable.

**Architecture Constraints:** C1, C2
**NFRs:** Transcription is off by default. Start and stop events are auditable without transcript content.
**Out of scope:** automatic detection of vulnerability from speech; changes to identity verification.
**Scope note:** addition (see accumulator). AC1, AC4 and AC5 are provisional until S1.2 is decided.

### `stories/s2.2-live-transcription.md`: Transcribe the relevant call portion
**Epic:** E2 | **Complexity:** 2 | **Dependencies:** s1.3-telephony-audio-spike, s2.1-call-eligibility-and-consent
**Story:** As a **contact centre agent**, I want the update portion of the call transcribed, so that I don't have to type values by ear (**M1**).

- **AC1:** Given replayed synthetic call audio and a started session, when speech is played, then transcript text is produced during playback.
- **AC2:** Given audio played before start or after stop, when the session output is inspected, then none of that speech appears in it.
- **AC3:** Given a session has ended, when application storage and logs are inspected, then they contain no audio or transcript text, unless the PIA has approved a retention rule, in which case that rule is applied.

**Architecture Constraints:** C1, C2
**NFRs:** Processing region as approved in S1.1. Encrypted in transit.
**Out of scope:** whole-call recording; transcript search or playback; languages other than English.
**Deferred:** AC on live telephony audio (see decisions).

### `stories/s2.3-field-extraction.md`: Extract the four field values
**Epic:** E2 | **Complexity:** 3 | **Dependencies:** s1.4-extraction-accuracy-baseline, s2.2-live-transcription
**Story:** As a **contact centre agent**, I want requested changes picked out as field-value pairs, so that fewer transcription errors reach the CRM (**M1**, **M4**).

- **AC1:** Given a synthetic transcript requesting changes, when extraction runs, then suggestions are returned only for address, phone number, email and employment status.
- **AC2:** Given no requested change for a field, when extraction runs, then no suggestion is returned for that field.
- **AC3:** Given a value that fails format checks or does not match an allowed employment status, when extraction runs, then it is flagged for agent attention and not silently altered.
- **AC4:** Given a customer corrects a value during the call, when extraction runs, then the suggestion shows the corrected value.
- **AC5:** Given extraction completes, when the CRM record is inspected, then it is unchanged.

**Architecture Constraints:** C1, C2, C3, C4
**NFRs:** Only the text needed for extraction is sent to the model. Latency target to be set from S1.3 and S1.4 results.
**Out of scope:** other fields; address verification against a postal database; summarising calls.

### `stories/s2.4-review-and-confirm.md`: Review, edit and confirm in the side panel
**Epic:** E2 | **Complexity:** 2 | **Dependencies:** s2.3-field-extraction
**Story:** As a **contact centre agent**, I want to compare, edit and confirm suggestions before saving, so that only checked values are written (**M1**).

- **AC1:** Given a suggestion, when the panel displays it, then the current CRM value and the suggested value are shown together and labelled as a suggestion.
- **AC2:** Given displayed suggestions, when the agent takes no confirm action (including closing the panel or ending the call), then the CRM record is unchanged.
- **AC3:** Given an edited or unedited suggestion, when the agent confirms it, then exactly the displayed value is written to that field and no other field changes.
- **AC4:** Given a rejected suggestion, when other suggestions are confirmed, then the rejected field is unchanged.
- **AC5:** Given the record changed after the panel loaded, when the agent confirms, then nothing is overwritten and the new current value is shown for review.

**Architecture Constraints:** C1, C2, C4
**NFRs:** Keyboard operable. Writes use the agent's own CRM permissions and are auditable.
**Out of scope:** bulk auto-accept; updating linked or household records.

---CANVAS-JSON: {"type":"data-model","title":"Data model: confirmed contact update","content":{"mermaid":"erDiagram\n    CONTACT {\n        guid contactid PK\n        string address1_line1\n        string address1_city\n        string address1_postalcode\n        string telephone1\n        string emailaddress1\n    }"}}---

*These are standard Dataverse names, not verified against your environment. The CRM platform team must confirm them, including which phone and address columns are used. The employment status column is omitted because its name is unknown.*

### `stories/s2.5-graceful-degradation.md`: Keep manual updates working during failures
**Epic:** E2 | **Complexity:** 2 | **Dependencies:** s2.4-review-and-confirm
**Story:** As a **contact centre agent**, I want a clear fallback when AI services fail, so that a failure doesn't disrupt my call or discourage me from using the panel (**M3**).

- **AC1:** Given the Speech service is unavailable, when the agent tries to start, then the panel says transcription is unavailable and manual update still works.
- **AC2:** Given the LLM service times out or errors, when extraction is requested, then the panel says suggestions are unavailable and writes nothing.
- **AC3:** Given the stream drops mid-session, when the panel detects it, then it warns that capture is incomplete and marks existing suggestions for checking.

**Architecture Constraints:** C1, C3, C4
**NFRs:** No fallback to an external AI service. Error logs contain no customer data. Timeout value to be set.
**Out of scope:** offline transcription; queuing audio for later processing.

### `stories/s3.1-pilot-measurement.md`: Measure pilot outcomes
**Epic:** E3 | **Complexity:** 2 | **Dependencies:** s2.4-review-and-confirm
**Story:** As a **contact centre operations team lead**, I want suggestion outcomes and incidents measured, so that I can report **M1**, **M3** and **M4**.

- **AC1:** Given an agent accepts, edits or rejects a suggestion, when the action completes, then the agent, time, field and outcome are recorded without the field value or transcript.
- **AC2:** Given recorded outcomes, when the report runs, then M4 is shown per field as (edited + rejected) ÷ all suggestions acted on, with ignored suggestions counted separately.
- **AC3:** Given the pilot cohort, when the report runs, then M3 is the share of pilot agents who acted on at least one suggestion in the week (proposed definition).
- **AC4:** Given pilot incidents attributed to transcription error, when reported, then the monthly rate per pilot agent is compared with 0.30 (85 ÷ 280; the baseline is about 1.21).
- **AC5:** Given an agreed sample of confirmed updates, when a team lead checks them against an approved verification source, then accepted-but-wrong values are reported alongside M4.

**Architecture Constraints:** C1
**NFRs:** Retention as set by the PIA. Access limited to named roles.
**Out of scope:** individual performance management; a general analytics platform.
**Scope note:** addition (see accumulator). The verification source for AC5 must be approved in the PIA, because audio is not retained by default.

---CANVAS-JSON: {"type":"data-model","title":"Data model: assist outcome","content":{"mermaid":"erDiagram\n    SYSTEMUSER {\n        guid systemuserid PK\n    }\n    ASSIST_OUTCOME {\n        guid id PK\n        guid agent_id FK\n        datetime occurred_at\n        string field_name\n        string outcome\n    }\n    SYSTEMUSER ||--o{ ASSIST_OUTCOME : records"}}---

*`ASSIST_OUTCOME` is a proposed new entity. **Reuse check:** Dataverse auditing may cover confirmed writes, but I don't expect it to capture rejected or ignored suggestions, so I recommend the new entity. The CRM platform team should confirm.*

### `stories/s3.2-pilot-access-and-training.md`: Limit access to trained pilot agents
**Epic:** E3 | **Complexity:** 1 | **Dependencies:** s2.4-review-and-confirm, s2.5-graceful-degradation
**Story:** As a **contact centre operations team lead**, I want only trained pilot agents to have the panel, so that adoption can be measured and supported (**M3**).

- **AC1:** Given an agent outside the pilot group, when they open a customer record, then the panel is not available.
- **AC2:** Given a pilot agent, when their access is enabled, then a training record exists covering confirmation, vulnerable customers, consent and fallback.
- **AC3:** Given the pilot is switched off, when any agent opens a record, then no audio is captured and manual update works.

**Architecture Constraints:** C1
**NFRs:** Access is role-based and auditable.
**Out of scope:** training all 280 agents; choosing full-rollout dates.

### `stories/s3.3-pilot-go-live-and-evaluation.md`: Gate and evaluate the pilot
**Epic:** E3 | **Complexity:** 1 | **Dependencies:** s1.1-privacy-approvals, s1.2-vulnerability-scope-decision, s2.1-call-eligibility-and-consent, s3.1-pilot-measurement, s3.2-pilot-access-and-training
**Story:** As a **contact centre operations team lead**, I want a go-live checklist and an exit decision, so that the pilot meets **M2** and rollout rests on **M1**, **M3** and **M4**.

- **AC1:** Given any of PIA approval and its conditions, DPA confirmation, consent wording or vulnerability sign-off is missing, when go-live is reviewed, then the pilot is not enabled.
- **AC2:** Given the pilot has run for at least 4 weeks, when it is reviewed, then M1, M3 and M4 are reported against target.
- **AC3:** Given that report, when the review closes, then a dated expand, extend or stop decision is recorded.

**Architecture Constraints:** none (sign-off and validation only)
**NFRs:** Sign-off evidence is retained.
**Out of scope:** carrying out the full rollout.

**Testability filter:** no ACs flagged. Several depend on the external decisions noted in their stories.

---

## Regulated constraint propagation (Step 4a)

C4 is a product rule rather than a regulated gate, but it is carried in S2.3 to S2.5.

| Constraint | Triggering stories | Present in each? |
|---|---|---|
| C1, Privacy Act (technical, retention and process gate) | S1.3, S1.4, S2.1–S2.5, S3.1, S3.2 | ✅ |
| C2, vulnerability policy (process gate) | S2.1–S2.4 | ✅ |
| C3, Azure DPA (legal gate) | S1.4, S2.3, S2.5 | ✅ |

**Exclusions (proposed, for operator confirmation):**
- S1.1, S1.2 and S3.3 are assessment or sign-off only.
- S1.3 and S1.4 use no real customers, so C2 does not apply.
- C3 does not apply where a story sends nothing to Azure OpenAI and does not change how it is called.

## Coverage matrix

| Metric | Stories that move or evidence it |
|---|---|
| M1 | S1.3, S2.2, S2.3, S2.4, S3.1, S3.3 |
| M2 | S1.1, S3.3 |
| M3 | S1.2, S2.1, S2.5, S3.1, S3.2, S3.3 |
| M4 | S1.4, S2.3, S3.1, S3.3 |

No metric gaps and no unlinked stories.

## Scope accumulator

| MVP item | Stories |
|---|---|
| 1. Transcription | S1.3, S2.2 |
| 2. Extraction | S1.4, S2.3 |
| 3. Side panel pre-population | S2.4 |
| 4. Review and confirm | S2.4 |
| 5. Degradation | S2.5 |
| 6. Pilot | S3.2, S3.3 |

- **Coverage:** 6 of 6 items. 12 stories, ratio 2.0.
- **Outside the six items:** S1.1, S1.2, S2.1 and S3.1. Deferred: none. Unlinked to a metric: none.

⚠️ **Scope drift check triggered** (ratio above 1.5). **Recommended option 1, intentional growth:** these four stories come from constraints and measurement needs. They are **not yet approved**, and I have not changed the approved discovery. Proposed additions to its MVP scope:

> 7. Privacy, legal and vulnerability-policy approvals, including consent notice wording.
> 8. Call eligibility gate: vulnerable-customer exclusion, notice and decline handling, agent start and stop.
> 9. Pilot measurement of suggestion outcomes, incidents and sampled accuracy.

## `nfr-profile.md`

**Status:** Draft, awaiting human sign-off (required before DoR because the Privacy Act 2020 applies)

| Area | Position |
|---|---|
| Performance | No targets in discovery. Transcription and extraction latency to be set after S1.3 and S1.4. |
| Security | Encryption in transit, role-based access, auditable writes, no customer content in logs (proposed) |
| Data classification | Confidential (proposed) |
| Data residency | Not defined. Confirm Speech and OpenAI regions; Legal to assess offshore processing. |
| Availability SLA | Not defined. Manual update must survive AI service failure. |
| Retention | Not defined. Default is not to persist audio or transcripts. |
| Accessibility | Keyboard-operable panel (proposed) |
| Compliance | Privacy Act 2020; internal vulnerability policy |

## `decisions.md` entries (agent-auto)

- **SCOPE:** Live telephony AC deferred from S2.2 because the stream is unconfirmed. *Revisit when S1.3 returns a go and a test telephony environment is available.*
- **SCOPE:** ACs using real customer data are deferred to the pilot. *Revisit when the PIA and DPA confirmation are recorded.*
- **DESIGN:** Stories assume a Dynamics 365 sandbox is available. Speech and OpenAI access must be confirmed before S1.4, S2.2 and S2.3 can be tested.
- **SCOPE:** S1.1, S1.2, S2.1 and S3.1 are proposed additions awaiting Product Lead approval.
- **DESIGN:** Trigger table and exclusions as above, awaiting confirmation.

**`capture-log.md`:** An exclusion listed as "out of scope" may still need an in-scope mechanism to enforce it.

## `pipeline-state.json` (to apply; not written)

Merge into this feature's entry. I don't know the feature slug.

```json
{
  "stage": "definition",
  "health": "amber",
  "updatedAt": "2026-12-30",
  "slicingStrategy": "risk-first",
  "guardrails": [],
  "epics": [
    {"slug":"e1-gates-and-feasibility","name":"Clear the gates and prove feasibility","status":"not-started","stories":[
      {"slug":"s1.1-privacy-approvals","name":"Obtain privacy and legal approvals","stage":"definition","health":"amber"},
      {"slug":"s1.2-vulnerability-scope-decision","name":"Decide vulnerable-customer handling","stage":"definition","health":"amber"},
      {"slug":"s1.3-telephony-audio-spike","name":"Prove the telephony audio stream","stage":"definition","health":"amber"},
      {"slug":"s1.4-extraction-accuracy-baseline","name":"Measure extraction accuracy on synthetic calls","stage":"definition","health":"amber"}]},
    {"slug":"e2-assisted-update","name":"Agent-confirmed assisted update","status":"not-started","stories":[
      {"slug":"s2.1-call-eligibility-and-consent","name":"Gate transcription on eligibility and consent","stage":"definition","health":"amber"},
      {"slug":"s2.2-live-transcription","name":"Transcribe the relevant call portion","stage":"definition","health":"amber"},
      {"slug":"s2.3-field-extraction","name":"Extract the four field values","stage":"definition","health":"amber"},
      {"slug":"s2.4-review-and-confirm","name":"Review, edit and confirm","stage":"definition","health":"green"},
      {"slug":"s2.5-graceful-degradation","name":"Keep manual updates working during failures","stage":"definition","health":"green"}]},
    {"slug":"e3-pilot","name":"Measured pilot","status":"not-started","stories":[
      {"slug":"s3.1-pilot-measurement","name":"Measure pilot outcomes","stage":"definition","health":"amber"},
      {"slug":"s3.2-pilot-access-and-training","name":"Limit access to trained pilot agents","stage":"definition","health":"green"},
      {"slug":"s3.3-pilot-go-live-and-evaluation","name":"Gate and evaluate the pilot","stage":"definition","health":"green"}]}
  ],
  "metrics_contributingStories": {
    "M1": ["s1.3-telephony-audio-spike","s2.2-live-transcription","s2.3-field-extraction","s2.4-review-and-confirm","s3.1-pilot-measurement","s3.3-pilot-go-live-and-evaluation"],
    "M2": ["s1.1-privacy-approvals","s3.3-pilot-go-live-and-evaluation"],
    "M3": ["s1.2-vulnerability-scope-decision","s2.1-call-eligibility-and-consent","s2.5-graceful-degradation","s3.1-pilot-measurement","s3.2-pilot-access-and-training","s3.3-pilot-go-live-and-evaluation"],
    "M4": ["s1.4-extraction-accuracy-baseline","s2.3-field-extraction","s3.1-pilot-measurement","s3.3-pilot-go-live-and-evaluation"]
  }
}
```

`metrics_contributingStories` is a placeholder key: copy each list into the matching `metrics[].contributingStories`. I set health to amber on the feature and on stories waiting on an open decision or access, instead of the default green. The timing record was also not written.

---

**Definition drafted:** 3 epics, 12 stories (complexity 1: 3, 2: 5, 3: 4). Four scope additions and the NFR profile await approval.

**Next:** start S1.1 and S1.2 now, then run `/review`. I've skipped the `/estimate` refinement; run it once S1.3 has reported.