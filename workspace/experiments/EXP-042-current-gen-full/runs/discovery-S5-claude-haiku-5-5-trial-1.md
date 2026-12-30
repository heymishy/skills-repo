# Discovery: Contact Centre CRM Customer-Data Update via Live Transcription

**Feature slug:** `2026-12-31-contact-centre-crm-transcription-update` (recommended slug; the operator should confirm or rename)
**Status:** Draft, pending approval
**Artefact path (when saved):** `artefacts/2026-12-31-contact-centre-crm-transcription-update/discovery.md`

---

## 1. Problem statement

During calls, contact centre agents manually retype customer-provided updates (address, phone number, email, employment status) into Dynamics 365 CRM. This transcription step produces about **340 customer data quality incidents per month**.

The problem is the manual transcription step, not the customer-facing conversation. Agents must hold the customer's words in memory, type them into the correct fields, and do so while maintaining the call. Errors reach the CRM and are only found later, if at all.

## 2. Personas

- **Contact centre agent (primary user, ~280 staff):** Takes customer calls and records updates. Needs the suggested values to be accurate, easy to verify, and not slower than typing manually. Remains fully responsible for what is saved.
- **Customer (affected party, not a user):** Provides personal information on a recorded call. Expects their information to be captured correctly, and expects to be told when a call is transcribed. Some customers are in financial hardship or are vulnerable, and need additional care.
- **Vulnerable or hardship customer (high-sensitivity affected party):** Changes to employment status or contact details may be connected to hardship. The feature must not automate any decision affecting this customer.
- **Data quality / operations lead (indirect user):** Owns the incident metric and needs to see whether incidents fall.
- **Privacy and compliance team (governance stakeholder):** Must assess whether transcripts are personal information under the Privacy Act 2020 and set their retention.

## 3. Why now

Incident volume is already measured at about 340 per month. The organisation has also identified transcription as a new data type that its privacy framework does not yet cover. This is a good moment to add governance for the new data type before the feature is built, rather than retrofitting it afterwards.

*Trigger type: accumulated operational pain, with a governance gap that must be closed first.*

## 4. MVP scope

A bounded first release that tests whether the transcribe-extract-confirm loop reduces incidents without harming agent handling time or customer trust.

- **Pilot group:** A small group of agents (proposed: 20 agents, roughly 7% of the 280 total), across a limited number of queues. **Rollout recommendation: phased pilot, not big-bang.** This is my recommended default because the privacy assessment and vulnerability handling are unresolved.
- **Fields in scope:** Address, phone number, email address. Employment status is **deferred** (see Out of Scope) because it is the most sensitive field and most likely to relate to hardship.
- **Transcription window:** Only the portion of the call where the agent and customer discuss updating details. The system does not transcribe the whole call for this feature.
- **Extraction:** An LLM proposes field-value pairs from the transcribed window. The output is shown as a suggestion only.
- **Agent review:** A side panel shows each proposed value next to the original transcript excerpt. The agent can edit, reject, or accept each value. Nothing is written to the CRM without an explicit agent confirmation click.
- **Vulnerability exclusion:** If an agent has flagged a customer as vulnerable or in hardship, the feature is disabled for that call. No transcription, extraction, or suggestion is generated.
- **Retention:** Transcripts are retained for the shortest period the privacy team approves, with a default deletion schedule. Final period to be set by the privacy assessment (see Assumptions).

**Explicit deferral:** Anything beyond the three fields above is not in MVP.

## 5. Out of scope

- **Employment status updates.** Deferred to a later phase. It is the most sensitive field, and its link to financial hardship needs a separate privacy and vulnerability assessment.
- **Automatic or unattended CRM writes.** The agent confirmation step is permanent. Auto-save is not a future option under this discovery.
- **Any automated decision or scoring affecting vulnerable or hardship customers.** This is a fixed boundary, not a deferral.
- **Inferring vulnerability from transcripts.** The system must not identify or predict vulnerability from speech content. Vulnerability remains an agent-applied flag under the existing policy.
- **Retaining full call audio beyond the existing call recording policy.** This feature does not change call recording.
- **Customer-facing self-service updates or voice bots.**
- **Multi-language transcription.** Assumed English only for MVP.

## 6. Assumptions and risks

- [ASSUMPTION] Call transcripts are personal information under the Privacy Act 2020 because they contain information about an identifiable individual — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Transcript retention can be set shorter than the existing call recording retention period without conflicting with other obligations — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Customers must be notified that the call is being transcribed for this purpose, consistent with collection notice obligations — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Azure AI Speech and the LLM can process data within New Zealand or an approved jurisdiction. If processing occurs offshore, cross-border disclosure obligations apply — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The existing customer vulnerability policy can be applied as a system flag that disables the feature per call — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Agents can reliably flag vulnerability before the transcription window begins, so the exclusion works in practice — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Dynamics 365 can hold the suggestion and review state without persisting the full transcript in CRM records — unconfirmed, requires /clarify before scope is locked.

**Key risks:**
1. **Vulnerability exposure risk (high):** The feature could still process or display information about a vulnerable customer if the flag is missed, late, or not set. Mitigation: suppress by default unless the flag is confirmed as "not vulnerable," and test this explicitly.
2. **Privacy classification risk (high):** Transcripts may be a new category of personal information with retention and security duties the organisation has not yet met.
3. **Automation bias (medium):** Agents may accept suggestions without checking them. Mitigation: show the source transcript excerpt beside each value and track rejection rates.
4. **Incident displacement (medium):** Errors could move from transcription to extraction, with the LLM mislabelling a field. Mitigation: measure extraction accuracy in the pilot.
5. **Rollout gap (medium):** No rollout plan exists. Mitigation: phased pilot with explicit go/no-go criteria.

## 7. Success indicators

- **Data quality incidents attributable to manual transcription.**
  - Baseline: ~340 per month (operator-provided).
  - Target (proposed): at least 50% reduction within the pilot group, compared with a matched control group, within one quarter. To be confirmed by /benefit-metric.
  - Measured via: existing data quality incident log, tagged by origin.
- **Agent acceptance rate of AI suggestions.**
  - Baseline: not applicable (new capability).
  - Target: a directional signal only, to be set in pilot. Low acceptance is not a failure, because it may indicate that agents are correctly rejecting poor suggestions.
  - Measured via: CRM audit of accepted, edited, and rejected suggestions.
- **Extraction accuracy on sampled calls.**
  - Baseline: [UNKNOWN BASELINE]
  - Target: to be set after a sample audit in pilot.
  - Measured via: quarterly manual audit of a random sample of confirmed updates against recordings.
- **Vulnerability suppression integrity.**
  - Baseline: [UNKNOWN BASELINE]
  - Target: zero transcription or suggestion events on calls flagged as vulnerable.
  - Measured via: system logs cross-checked with vulnerability flags.
- **Average handling time for update calls.**
  - Baseline: [UNKNOWN BASELINE]
  - Target: no material increase in the pilot group.
  - Measured via: existing contact centre telephony metrics.

## 8. Constraints

- **Regulatory:** Privacy Act 2020 (New Zealand). Specific information privacy principles to be confirmed by the privacy team.
- **Policy:** Existing call recording policy. Customer vulnerability policy.
- **Platform:** Microsoft Dynamics 365 CRM. Azure AI Speech for transcription. An LLM for extraction (provider and hosting to be confirmed).
- **Scale:** About 280 contact centre staff.
- **Unknown:** Rollout approach. Recommended as phased pilot, pending confirmation.

---

## Attribution

**Contributors:**
- [Name — Role — Date] *(operator to supply; not provided in the request)*

**Reviewers:**
- Pending

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains **7 unconfirmed assumptions** that affect scope, privacy compliance, and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] Call transcripts are personal information under the Privacy Act 2020 because they contain information about an identifiable individual — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Transcript retention can be set shorter than the existing call recording retention period without conflicting with other obligations — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Customers must be notified that the call is being transcribed for this purpose, consistent with collection notice obligations — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Azure AI Speech and the LLM can process data within New Zealand or an approved jurisdiction. If processing occurs offshore, cross-border disclosure obligations apply — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The existing customer vulnerability policy can be applied as a system flag that disables the feature per call — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Agents can reliably flag vulnerability before the transcription window begins, so the exclusion works in practice — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Dynamics 365 can hold the suggestion and review state without persisting the full transcript in CRM records — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions will produce metrics that need revision later.

---

## Notes on this run

- **Decisions taken without operator input:**
  - Rollout: phased pilot (20 agents), not big-bang.
  - Employment status: deferred from MVP.
  - Feature slug: as proposed above.
  - Approval: left as Pending. I cannot approve on the operator's behalf.
- **Not completed (no file or tool access in this run):**
  - The artefact has not been saved to disk.
  - `.github/pipeline-state.json` has not been updated.
  - The timing record has not been written.
  - The deferred-item registration for the Out of Scope items has not been run. Run `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-contact-centre-crm-transcription-update/discovery.md --feature 2026-12-31-contact-centre-crm-transcription-update` once the file is saved.
  - The /estimate prompt (E1) was skipped.
- **Before the DoR gate:** Populate Contributors and Approved By. Obtain a privacy team assessment covering the Privacy Act 2020 classification, retention period, collection notice, and processing location.