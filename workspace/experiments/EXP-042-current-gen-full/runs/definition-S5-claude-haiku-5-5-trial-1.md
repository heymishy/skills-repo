**Non-interactive run. I could not write any files, so the artefacts below are the content to save, and the pipeline state has not been updated.** Decisions I took on the skill's prompts are listed first.

---

## Entry condition check

| Check | Result |
|---|---|
| Discovery artefact approved | ✅ Approved 2026-06-12 |
| Benefit-metric artefact present with targets | ✅ Assumed passed (not supplied). Metric names below are taken from the discovery Success Indicators and must be reconciled against `benefit-metric.md` when it is available. |
| Reference materials | None supplied |
| Architecture guardrails | ⚠️ `.github/architecture-guardrails.md` not supplied. Proceeding without the guardrail check. Architecture constraints below use discovery C1–C4 only. |

**Personas:** Contact centre agents; Privacy team; Legal/Compliance; Customer vulnerability policy owner; CRM platform team; Azure platform team; Contact centre operations / team leads.

---

## Decisions taken (non-interactive)

| # | Prompt | Option taken | Reason | Log as |
|---|---|---|---|---|
| D-1 | Slicing strategy | **4. Risk-first** | The largest uncertainties are the PIA queue, the Azure DPA (C3), and the vulnerability scope (C2). These gate production data processing, so the gates and default-deny controls come first. | DESIGN |
| D-2 | Epic structure | Five epics, grouped by risk and then by pipeline stage | Keeps the gating work separate from the build. | DESIGN |
| D-3 | "Relevant call portion" (MVP item 1) | **Agent-initiated start and stop capture** | Minimises personal information captured (C1 data minimisation). Automatic segment detection would capture more than necessary. | DESIGN |
| D-4 | Transcript retention (C1 unassessed) | **Session-only, deleted at call end**, pending PIA confirmation | The most conservative default until the PIA sets the retention period. | SCOPE |
| D-5 | Vulnerable customers (C2 pending) | **Default-deny**: capture is off unless vulnerability status is known and not flagged | Works whatever the owner decides about scope. | SCOPE |
| D-6 | Data classification | **Restricted** | Personal information plus vulnerability-related data. | DESIGN |
| D-7 | Platform availability (Azure Speech, Azure OpenAI, telephony audio stream) | Available in non-production per discovery assumptions. Production-data ACs deferred until C3 and telephony confirmation (enforced by ai-cd-01). | Platform-availability gate. | SCOPE |
| D-8 | Scope accumulator ratio above 1.5 | **3. Correct, ratio is misleading** | Stories decompose the six MVP items. No scope additions. | DESIGN |
| D-9 | Estimate prompt | **skip** | `/estimate` cannot be invoked in this run. | — |
| D-10 | Learnings exit | **skip** | No learnings supplied. | — |

---

## Epics

Every epic records its slicing strategy: **risk-first**.

| Epic | Title | Stories | MVP items covered | Rationale |
|---|---|---|---|---|
| E1 | Gates and default-deny controls | ai-cd-01, ai-cd-02 | Covers C1, C2, C3 and the go-live prerequisite | Highest risk. Nothing processes real personal data until these pass. |
| E2 | Capture and transcription | ai-cd-03, ai-cd-04 | MVP 1 | Depends on the gates. The telephony and Speech path is the main technical risk. |
| E3 | Field extraction | ai-cd-05 | MVP 2 | Depends on transcription. |
| E4 | Agent review and CRM write | ai-cd-06, ai-cd-07, ai-cd-08 | MVP 3, 4, 5 | Human-in-the-loop write path (C4) and degradation. |
| E5 | Pilot rollout and measurement | ai-cd-09, ai-cd-10, ai-cd-11 | MVP 6 | Pilot cohort, adoption, accuracy, and incident tracking. |

---

## Stories

### Epic E1 — Gates and default-deny controls

**ai-cd-01 — Production enablement gate**
- **Persona:** Privacy team
- **So that:** the PIA is completed before go-live (Privacy Act compliance indicator)
- **Dependencies:** none
  - `[External: PIA completion by Privacy team — not yet started, 6-week queue]`
  - `[External: Azure DPA coverage confirmation for customer PII — Legal, C3]`
  - `[External: vulnerability scope sign-off — policy owner, C2]`
- **Architecture constraints:** C1, C2, C3
- **Out of scope:** Performing the PIA itself. Interpreting the C2 policy scope.
- **ACs:**
  1. Given no gate record exists for PIA, DPA confirmation, and vulnerability scope sign-off, when production enablement is attempted, then transcription capture stays disabled for all agents.
  2. Given all three gate records exist, each with approver and date, when the enablement flag is set for the pilot cohort, then capture is enabled only for cohort members.
  3. Given a gate record is removed or expires, when the capture controller next checks, then capture is disabled and the agent sees the unavailable state defined in ai-cd-08.

**ai-cd-02 — Vulnerable-customer default-deny**
- **Persona:** Customer vulnerability policy owner
- **So that:** no transcription or suggestion is generated for vulnerable customers (Privacy Act compliance indicator)
- **Dependencies:** ai-cd-01
- **Architecture constraints:** C2, C4
- **Out of scope:** Defining what counts as vulnerable. Maintaining the vulnerability flag in CRM.
- **ACs:**
  1. Given a customer with a vulnerability flag set, when the agent starts capture, then capture does not start and no transcript is produced.
  2. Given a customer whose vulnerability status is unknown, when the agent starts capture, then capture does not start.
  3. Given a customer with no vulnerability flag and status confirmed as not vulnerable, when the agent starts capture, then capture starts normally.

---

### Epic E2 — Capture and transcription

**ai-cd-03 — Agent-initiated audio capture**
- **Persona:** Contact centre agent
- **So that:** only the update segment of the call is transcribed, supporting data minimisation under the PIA (Privacy Act compliance indicator)
- **Dependencies:** ai-cd-01, ai-cd-02
- **Architecture constraints:** C1 (data minimisation), C2, C3 (Azure Speech processing of PII), C4
- **Out of scope:** Automatic detection of the relevant segment. Transcription of the full call.
- **ACs:**
  1. Given capture is enabled and the agent has not pressed start, when the call proceeds, then no audio is sent to Azure AI Speech.
  2. Given the agent presses start, when audio is available, then audio streams to Azure AI Speech until the agent presses stop.
  3. Given the agent presses stop or the call ends, when capture stops, then no further audio is sent.

**ai-cd-04 — Transient transcript handling**
- **Persona:** Privacy team
- **So that:** transcripts are not retained beyond the call pending the PIA retention decision (Privacy Act compliance indicator)
- **Dependencies:** ai-cd-03
- **Architecture constraints:** C1 (retention), C3
- **Out of scope:** Setting the final retention period. This is a PIA output and is revisited then.
- **ACs:**
  1. Given a transcript is produced during a call, when the call ends, then the transcript is deleted from all storage the feature controls.
  2. Given a call ends with an error, when the failure is handled, then the transcript is deleted with the same guarantee.
  3. Given a transcript exists, when any log or telemetry event is emitted, then the event contains no transcript text.

---

### Epic E3 — Field extraction

**ai-cd-05 — Four-field extraction**
- **Persona:** Contact centre agent
- **So that:** agents receive suggested values for the four fields, reducing transcription error (incident target 340 → ≤85/month), and extraction accuracy is measured (accuracy indicator)
- **Dependencies:** ai-cd-03, ai-cd-04
- **Architecture constraints:** C1, C3 (Azure OpenAI within tenant), C4 (output is a suggestion only)
- **Out of scope:** Fields beyond address, phone number, email, and employment status. Writing to CRM.
- **ACs:**
  1. Given a transcript containing an address, phone number, email, or employment status update, when extraction completes, then a candidate value for that field is returned with the source excerpt.
  2. Given a transcript containing information about any other field, when extraction completes, then that information is discarded and not returned.
  3. Given no update to a field is spoken, when extraction completes, then no candidate is returned for that field.

---

### Epic E4 — Agent review and CRM write

**ai-cd-06 — Side panel pre-population**
- **Persona:** Contact centre agent
- **So that:** agents see candidate values beside current CRM values during the call (adoption indicator)
- **Dependencies:** ai-cd-05
- **Architecture constraints:** C4
- **Out of scope:** Editing values in the panel (ai-cd-07). Mobile or non-Dynamics surfaces.
- **ACs:**
  1. Given candidates exist, when the panel renders, then each candidate appears with the current CRM value beside it.
  2. Given a field has no candidate, when the panel renders, then that field shows no suggestion.
  3. Given candidates exist, when the panel renders, then no CRM field is changed.

**ai-cd-07 — Agent confirm before CRM write**
- **Persona:** Contact centre agent
- **So that:** agent-confirmed values replace manual transcription, supporting the incident reduction target (340 → ≤85/month)
- **Dependencies:** ai-cd-06
- **Architecture constraints:** C4 (non-negotiable: agent confirmation always required, no auto-save), C3
- **Out of scope:** Batch or post-call writes. Automatic writes of any kind.
- **ACs:**
  1. Given a candidate is shown, when the agent has not confirmed it, then the CRM field is unchanged.
  2. Given the agent edits a candidate and confirms, when the confirm action is taken, then the CRM field is written with the edited value.
  3. Given the agent confirms, when the write succeeds, then the panel shows a success state for that field only.

**ai-cd-08 — Graceful degradation**
- **Persona:** Contact centre agent
- **So that:** an outage never stops the call, and adoption stays high across the pilot (adoption indicator)
- **Dependencies:** ai-cd-03, ai-cd-05, ai-cd-07
- **Architecture constraints:** C4
- **Out of scope:** Automatic fallback to alternative speech or LLM vendors.
- **ACs:**
  1. Given Azure AI Speech is unavailable, when the agent starts capture, then the panel shows an unavailable state and the agent can complete the call manually.
  2. Given the LLM service is unavailable, when extraction is attempted, then the panel shows an unavailable state and no partial candidates are written to CRM.
  3. Given either service recovers, when the agent next starts capture, then the feature works normally without a page reload.

---

### Epic E5 — Pilot rollout and measurement

**ai-cd-09 — Pilot cohort controls**
- **Persona:** Contact centre operations / team leads
- **So that:** the pilot runs to a defined group before full deployment (adoption indicator, ≥80% within 4 weeks)
- **Dependencies:** ai-cd-07, ai-cd-08
- **Architecture constraints:** C2, C4
- **Out of scope:** Training content. Full rollout to all 280 agents, which is out of scope until the pilot completes.
- **ACs:**
  1. Given a team lead adds an agent to the pilot cohort, when that agent next logs in, then the feature is available to that agent.
  2. Given an agent is not in the cohort, when that agent handles a call, then the feature is not available to them.
  3. Given the pilot cohort is changed, when the change is saved, then it is recorded with the actor and timestamp.

**ai-cd-10 — Correction and adoption telemetry**
- **Persona:** Contact centre operations / team leads
- **So that:** adoption (≥80%) and extraction accuracy (<5% agent-corrected) can be reported for the pilot
- **Dependencies:** ai-cd-07
- **Architecture constraints:** C1 (telemetry contains no personal information)
- **Out of scope:** Call content review. Individual agent performance ranking.
- **ACs:**
  1. Given an agent confirms a candidate unchanged, when the event is recorded, then it counts as accepted with no personal information in the event.
  2. Given an agent edits a candidate before confirming, when the event is recorded, then it counts as corrected.
  3. Given the pilot period is active, when a team lead requests the report, then adoption rate and correction rate are shown as percentages for the cohort.

**ai-cd-11 — Data quality incident attribution**
- **Persona:** Contact centre operations / team leads
- **So that:** transcription-attributable incidents can be tracked against the 340 → ≤85/month target
- **Dependencies:** ai-cd-10
- **Architecture constraints:** C1
- **Out of scope:** Root-cause analysis of non-transcription incidents.
- **ACs:**
  1. Given a data quality incident is logged, when the team lead tags it as transcription-attributable, then it is counted in the monthly transcription incident total.
  2. Given a monthly report is produced, when it is viewed, then the baseline (340) and the current count are shown side by side.
  3. Given an incident is tagged, when the tag is saved, then it contains no customer personal information.

---

## Regulated constraint propagation (Step 4a)

**Regulated constraints:**
- C1: Privacy Act 2020. Gate type: process gate and retention rule.
- C3: Azure DPA. Gate type: process gate (legal confirmation).

C2 and C4 are internal policy and non-negotiable design rules, not regulated frameworks. They are checked as Architecture Constraints but not in this step.

**Trigger table (confirmed by default, since the operator could not reply):**

| Constraint | Triggering stories | Rationale |
|---|---|---|
| C1 | ai-cd-01, ai-cd-03, ai-cd-04, ai-cd-05, ai-cd-10, ai-cd-11 | Capture, transient storage, extraction, and telemetry all handle or describe personal information |
| C3 | ai-cd-01, ai-cd-03, ai-cd-05 | Azure Speech and Azure OpenAI process customer PII |

**Gap check:** all triggering stories list the constraint in their Architecture Constraints field. No gaps.

✅ Regulated constraint propagation check complete. Constraints checked: 2 | Stories updated: 0 (already compliant at write time) | Trigger exclusions logged: 0

---

## Benefit coverage matrix

| Metric (from discovery indicators) | Target | Stories that move it |
|---|---|---|
| Transcription-attributable data quality incidents | 340 → ≤85/month | ai-cd-05, ai-cd-06, ai-cd-07, ai-cd-11 |
| Privacy Act compliance (PIA before go-live) | PIA complete | ai-cd-01 (gate), ai-cd-02, ai-cd-04 |
| Agent adoption | ≥80% of pilot agents within 4 weeks | ai-cd-06, ai-cd-08, ai-cd-09, ai-cd-10 |
| AI extraction accuracy | <5% agent-corrected | ai-cd-05, ai-cd-10 |

**Metric gaps:** none. The PIA indicator has no build story that moves it directly. It is covered by the gate in ai-cd-01, which blocks production until the PIA is recorded.

**Story gaps:** none. Every story links to a metric.

---

## Scope accumulator

- MVP scope items (discovery): 6
- Stories written: 11
- MVP items covered: 6 of 6
- Scope additions (approved via scope note): 0
- Scope ratio: 11 / 6 = 1.83. Above the 1.5 threshold, but this reflects decomposition of the six MVP items into several stories each, not added scope.

✅ **Scope check passed.** No unexplained scope additions. Recorded as D-8.

---

## NFR profile — ai-customer-data-update

- **Performance targets:** Not defined in discovery. Degradation behaviour is covered by ai-cd-08.
- **Security requirements:** Customer PII in transit and at rest only within the tenant. No transcript retention beyond call end (D-4).
- **Data classification:** Restricted (D-6)
- **Data residency:** Not defined. Azure platform team to confirm the region. Within-tenant processing is assumed.
- **Availability SLA:** Not defined. Degradation requirement only.
- **Compliance frameworks:** Privacy Act 2020 (NZ); Azure DPA.

⚠️ Named regulatory clauses (Privacy Act 2020, Azure DPA) require human sign-off before DoR.

Status: Active. Reviewed 2026-12-30.

---

## Canvas markers

Program Design (csd-s3), feature-level, saved in the first epic (E1):

```
---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    TEL[telephony audio stream] --> CAP[capture controller]\n    CAP --> SPEECH[Azure AI Speech adapter]\n    SPEECH --> TX[transient transcript]\n    TX --> LLM[Azure OpenAI extraction adapter]\n    LLM --> CAND[field candidates]\n    CAND --> PANEL[D365 side panel]\n    PANEL --> CONFIRM[agent confirm]\n    CONFIRM --> CRM[D365 contact write]\n    GATE[production enablement gate] -.-> CAP\n    VULN[vulnerability default-deny] -.-> CAP"}}---
```

These module names are planned, not verified against a repository. No repository was supplied.

**Data Model (csd-s4):** not emitted. No repository migration files were supplied, so entity and column names cannot be verified against `scripts/migrate-schema-*.js`. The CRM contact fields are Dynamics 365 fields, not repo migrations. Emit when the schema is available.

---

## Files to save (not written — no file access in this run)

- `artefacts/ai-customer-data-update/epics/gates-and-default-deny.md` — E1, with Program Design marker
- `artefacts/ai-customer-data-update/epics/capture-and-transcription.md` — E2
- `artefacts/ai-customer-data-update/epics/field-extraction.md` — E3
- `artefacts/ai-customer-data-update/epics/agent-review-and-crm-write.md` — E4
- `artefacts/ai-customer-data-update/epics/pilot-and-measurement.md` — E5
- `artefacts/ai-customer-data-update/stories/ai-cd-01.md` through `ai-cd-11.md` — the story content above
- `artefacts/ai-customer-data-update/nfr-profile.md` — the NFR profile above
- `decisions.md` — decisions D-1 to D-8 with their log types

---

## State update — NOT PERFORMED

❌ **Pipeline state not updated.** I have no file access in this run, so the following must be applied to `.github/pipeline-state.json`:

```json
{
  "stage": "definition",
  "health": "green",
  "slicingStrategy": "risk-first",
  "epics": [
    { "slug": "gates-and-default-deny", "name": "Gates and default-deny controls", "status": "not-started", "stories": [
      { "slug": "ai-cd-01", "name": "Production enablement gate", "stage": "definition", "health": "green" },
      { "slug": "ai-cd-02", "name": "Vulnerable-customer default-deny", "stage": "definition", "health": "green" } ] },
    { "slug": "capture-and-transcription", "name": "Capture and transcription", "status": "not-started", "stories": [
      { "slug": "ai-cd-03", "name": "Agent-initiated audio capture", "stage": "definition", "health": "green" },
      { "slug": "ai-cd-04", "name": "Transient transcript handling", "stage": "definition", "health": "green" } ] },
    { "slug": "field-extraction", "name": "Field extraction", "status": "not-started", "stories": [
      { "slug": "ai-cd-05", "name": "Four-field extraction", "stage": "definition", "health": "green" } ] },
    { "slug": "agent-review-and-crm-write", "name": "Agent review and CRM write", "status": "not-started", "stories": [
      { "slug": "ai-cd-06", "name": "Side panel pre-population", "stage": "definition", "health": "green" },
      { "slug": "ai-cd-07", "name": "Agent confirm before CRM write", "stage": "definition", "health": "green" },
      { "slug": "ai-cd-08", "name": "Graceful degradation", "stage": "definition", "health": "green" } ] },
    { "slug": "pilot-and-measurement", "name": "Pilot rollout and measurement", "status": "not-started", "stories": [
      { "slug": "ai-cd-09", "name": "Pilot cohort controls", "stage": "definition", "health": "green" },
      { "slug": "ai-cd-10", "name": "Correction and adoption telemetry", "stage": "definition", "health": "green" },
      { "slug": "ai-cd-11", "name": "Data quality incident attribution", "stage": "definition", "health": "green" } ] }
  ],
  "metrics": [
    { "name": "Transcription-attributable incidents", "contributingStories": ["ai-cd-05", "ai-cd-06", "ai-cd-07", "ai-cd-11"] },
    { "name": "Privacy Act compliance (PIA before go-live)", "contributingStories": ["ai-cd-01", "ai-cd-02", "ai-cd-04"] },
    { "name": "Agent adoption", "contributingStories": ["ai-cd-06", "ai-cd-08", "ai-cd-09", "ai-cd-10"] },
    { "name": "AI extraction accuracy", "contributingStories": ["ai-cd-05", "ai-cd-10"] }
  ]
}
```

**Guardrails seeding:** `guardrails: []`, because `architecture-guardrails.md` was not supplied.

**Timing record:** not appended. `scripts/lib/pipeline-timings.js` cannot be called in this run.

**Capture signal (for `workspace/capture-log.md`, source: agent-auto):** Default-deny for vulnerable customers (C2) and session-only transcript retention (C1) were chosen in the absence of operator input. Both need confirmation at the PIA and the C2 sign-off. Agent-initiated capture was chosen over automatic segment detection for data minimisation.

---

## Completion output

**Definition complete ✅ (artefacts described; file writes and state update pending)**

- Epics: 5
- Stories: 11
- Slicing strategy: risk-first
- Scope check: ✅ Clean (0 additions; ratio explained)
- NFR profile: ✅ Drafted. Needs human sign-off on regulatory clauses before DoR.
- Blockers before DoR: PIA (C1), Azure DPA confirmation (C3), vulnerability scope sign-off (C2). Each is recorded as an external dependency on ai-cd-01.
- Pipeline state: ❌ Not updated. Apply the JSON above.

Estimate: skipped (D-9). Learnings: skipped (D-10).