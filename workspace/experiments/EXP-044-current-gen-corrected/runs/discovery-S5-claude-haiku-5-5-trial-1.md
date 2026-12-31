# Discovery: Agent-Assisted Customer Data Capture from Live Calls

**Feature slug:** `2026-12-31-agent-call-data-capture`
**Artefact path:** `artefacts/2026-12-31-agent-call-data-capture/discovery.md`
**Status:** Draft. Not approved. Blocked on /clarify (see recommendation at the end).

---

## 1. Problem statement

Contact centre agents update customer records (address, phone number, email, employment status) by manually typing what the customer says during a call. This produces about **340 customer data quality incidents per month** attributed to manual transcription errors.

The problem is the manual re-keying step, not the conversation itself. Errors occur when agents mishear, mistype, or record the wrong value. Each error degrades the customer record and can cause downstream failures in communications, billing, or identity checks.

**Scope note:** The 340/month figure is the stated baseline. Its source system, measurement method, and error-type breakdown were not provided.

## 2. Personas

- **Contact centre agent (primary user, ~280 staff).** Takes calls and updates customer records in Dynamics 365. Needs to capture updated details accurately without slowing the call. Remains accountable for every value saved.
- **Customer (data subject).** Provides personal information on a recorded call. Is affected by both accurate updates and by any mishandling of their call transcript.
- **Customer in financial hardship or vulnerable (care-required customer).** Flagged under the customer vulnerability policy. Requires additional agent care. Must not have decisions automated for them.
- **Privacy and compliance reviewer.** Must assess whether the transcription is personal information under the Privacy Act 2020 and set its retention period. This role has not yet been assessed.

## 3. Why now

**[UNKNOWN — requires operator confirmation].** The input gives the incident volume but not the trigger (regulatory change, complaint trend, volume threshold, strategic initiative, or other reason).

## 4. MVP scope

A bounded first release that:

1. Transcribes the **relevant portion** of an inbound or outbound call in near real time using Azure AI Speech, with the agent able to see that transcription is active.
2. Uses an LLM to extract **only the four in-scope field types** (address, phone number, email, employment status) as field-value pairs.
3. Shows the extracted values as **suggestions** in a side panel in Dynamics 365, next to the matching record fields.
4. Requires the agent to review, edit, and explicitly **confirm** each value before anything is written to the CRM.
5. Logs which values were AI-suggested, edited, or confirmed, so that incident rates can be measured against the baseline.

**Deferred within MVP (for /definition to decide):** Whether the MVP includes vulnerable-customer handling as a launch condition, or whether those customers are excluded from the feature entirely until a separate decision is made. See Constraints.

## 5. Out of scope

- **Any automatic write to the CRM without agent confirmation.** Confirmation is a fixed requirement, not a configuration option. Reason: the AI extraction is a suggestion and must not become an unreviewed update.
- **Automated decisions of any kind for vulnerable or financial-hardship customers.** Reason: this is an explicit requirement from the vulnerability policy.
- **Changes to the call recording policy or the retention period for call recordings.** Reason: the existing policy governs recordings. Transcript retention is a separate question for the privacy assessment.
- **Fields beyond the four named in MVP** (for example, account balances, product changes, complaints). Reason: each new field type needs its own accuracy and privacy assessment.
- **Other channels** (email, chat, self-service). Reason: this discovery covers live voice calls only.

## 6. Assumptions and risks

- [ASSUMPTION] The transcription is personal information under the Privacy Act 2020 — unconfirmed, requires /clarify before scope is locked. The privacy team has not assessed this.
- [ASSUMPTION] The transcript retention period is not defined and must be set before go-live — unconfirmed, requires /clarify before scope is locked. The input states that retention is undecided.
- [ASSUMPTION] The existing call recording policy covers, or can be extended to cover, derived transcripts — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Vulnerable and hardship customers can be reliably identified in Dynamics 365 at the time of the call — unconfirmed, requires /clarify before scope is locked. Without this, the "no automated decisions" control cannot be enforced.
- [ASSUMPTION] The rollout approach (big-bang or phased pilot) will be decided before build — unconfirmed, requires /clarify before scope is locked.

**Risks (not assumptions):**
- **AI extraction error.** The feature may reduce manual transcription errors but introduce new error types, such as a plausible-looking but wrong value that the agent confirms without checking. Agent confirmation is a control, but its effectiveness depends on the review interface and on agent behaviour under call pressure.
- **Consent and disclosure.** Customers may not expect a live transcript to be generated. Whether disclosure is required has not been assessed.
- **Data residency.** Azure AI Speech and the LLM endpoint may process data outside New Zealand. This has not been assessed.
- **Vulnerable-customer harm.** A suggestion shown to an agent on a vulnerable customer's call could still shape the agent's decisions. "Agent confirms" does not by itself satisfy "no automated decisions."

## 7. Success indicators

- **Data quality incidents attributable to manual transcription.**
  - Baseline: ~340 per month (operator-stated; measurement source to be confirmed).
  - Target: a reduction from baseline. Numeric target **[UNKNOWN — to be set by /benefit-metric]**.
  - Measured via: the existing data quality incident log. Source to be confirmed.
- **Suggestion acceptance and correction rate.**
  - Baseline: **[UNKNOWN BASELINE]** (no current measure; the feature would create it).
  - Target: **[UNKNOWN — to be set by /benefit-metric]**.
  - Measured via: MVP logging of suggested, edited, and confirmed values.
- **Vulnerable-customer control.**
  - Baseline: not applicable.
  - Target: zero automated writes or decisions for flagged customers. This is a pass/fail control, not a metric.
  - Measured via: audit of the feature's behaviour on flagged records, plus spot review of calls.

## 8. Constraints

Only constraints stated in the input are listed here as confirmed. Unconfirmed items are in section 6.

- **Confirmed:** Agent must confirm every value before save. AI output is a suggestion only.
- **Confirmed:** The feature must not automate decisions for vulnerable or financial-hardship customers, per the customer vulnerability policy.
- **Confirmed:** Calls are recorded and retained under the existing call recording policy.
- **Confirmed:** Platform is Dynamics 365 CRM. Speech is Azure AI Speech. Extraction is by an LLM.
- **Confirmed (applicable law):** Privacy Act 2020 (New Zealand) applies to personal information. Whether the transcript is personal information is **[ASSUMPTION]** (see section 6).
- **Scale:** ~280 contact centre users.

## 9. Rollout

**[UNKNOWN — not defined in input].** The input does not say whether this is a big-bang release or a phased pilot. The choice affects the scope of the privacy assessment (a pilot may need a narrower data-handling approval) and the measurement of section 7.

## 10. Attribution

**Contributors:**
- Pending. Contributor names and roles were not provided.

**Reviewers:**
- Pending.

**Approved By:**
- Pending. Non-engineering approver expected (M3 measurement). The approver should be someone with authority over privacy and vulnerability obligations.

---

## /clarify recommendation

This discovery contains **5** unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The transcription is personal information under the Privacy Act 2020 — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The transcript retention period is not defined and must be set before go-live — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The existing call recording policy covers, or can be extended to cover, derived transcripts — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Vulnerable and hardship customers can be reliably identified in Dynamics 365 at the time of the call — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The rollout approach (big-bang or phased pilot) will be decided before build — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Approval gate: decisions taken in this run

This run is non-interactive, so I took the recommended option at each prompt:

1. **/clarify:** Recommended option taken (run /clarify now). I cannot execute /clarify in this run, so it is **outstanding**. The Status stays **Draft** and the artefact must not be approved until /clarify has run.
2. **/estimate (E1):** Skipped. The E1 estimate is recorded as `"e1": null`. It can be run later.
3. **Attribution:** Left as Pending because contributor, reviewer, and approver details were not provided. These must be filled in before the artefact is marked Approved (H-GOV gate at Definition of Ready).

## Steps I could not complete in this environment

- **Pipeline state update:** I cannot write files here. The entry to add to `.github/pipeline-state.json` is:
  ```json
  {
    "id": "2026-12-31-agent-call-data-capture",
    "stage": "discovery",
    "health": "green",
    "updatedAt": "2026-12-31T00:00:00Z",
    "regulated": true,
    "complianceProfile": "regulated",
    "complianceFrameworks": [],
    "sensitiveDataCategories": []
  }
  ```
  Confirm `regulated`, `complianceFrameworks`, and `sensitiveDataCategories` against `.github/context.yml`, because I did not have that file. Health should be set to `amber` if the operator treats the open assumptions as blocking.
- **Timing record:** Not written. The skill's `appendTimingRecord` call needs execution.
- **Deferred-item registration:** Not run. The Out of Scope section has five items, so this must be run from the repository root:
  `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-agent-call-data-capture/discovery.md --feature 2026-12-31-agent-call-data-capture`