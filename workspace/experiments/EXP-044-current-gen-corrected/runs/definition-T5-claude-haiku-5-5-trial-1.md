# /definition: Customer Data Rights and Retention Platform

Non-interactive run. Where the skill asks for a choice, I took the recommended option and note it below. I can't write files or update pipeline state in this environment, so the artefacts are shown inline with their intended save paths.

## Entry condition check

- **Discovery artefact:** Approved (James Nguyen, Sarah Chen, 2026-04-28). Passed.
- **Benefit-metric artefact:** Not included. Per the run instructions I'm assuming it exists and passed. I can't see its metric IDs or targets, so the "So that…" links below use metric labels taken from the discovery problem statement (`M-BACKLOG`, `M-RESPONSE-TIME`, `M-30DAY-COMPLIANCE`). **Verify these labels against the benefit-metric artefact before DoR.**
- **Reference materials:** None supplied.

**Discovery loaded:** Customer Data Rights and Retention Platform
**MVP scope items:** 5
**Benefit metrics:** assumed present, labels inferred (see above)
**Personas:** Privacy Officer, Customer, AML Compliance Manager

## Step 1.5: Architecture constraints

`.github/architecture-guardrails.md` was not supplied. Proceeding without a guardrail check. Recommend creating it from `templates/architecture-guardrails.md` before /review, because this feature touches four databases and a regulated audit trail. `guardrails: []` is recorded in state below.

## Step 2: Slicing strategy

**Chosen: 4. Risk-first** (recommended option, selected for this run)

The highest-uncertainty work is the legal split between erasure-eligible and AML-retained records. The discovery flags the PII-scope assumption as HIGH risk. Stories that resolve classification and AML hold go first, so later work doesn't build on an unresolved legal determination.

## Blocking flags (raised before decomposition)

1. **HIGH-risk assumption, PII scope in transaction records.** Whether sort code and account number are personal data is not determined. S1.1 and S3.1 carry this as an explicit pending-legal-determination AC. The stories are not finalised until legal confirms it. This is a blocker for DoR on those two stories, not for writing them.
2. **Legal counsel review of the C1/C2 conflict** is an assumption, not a completed gate. Recorded as a precondition on Epic 1.
3. **Four target databases are not named.** Story ACs refer to "the four target databases" generically. Their names, schemas, and migration files must be supplied before the data model diagram can be produced (see below).

## Step 3: Epic structure

- **Epic 1: AML retention classification and hold** (3 stories). Risk-first. Resolves C2, C3, and C4 before any deletion logic exists.
- **Epic 2: Erasure intake and case management** (3 stories). Covers MVP items 1 and 2.
- **Epic 3: Deletion execution and customer outcome** (2 stories). Covers MVP item 3 and the C4 written confirmation.
- **Epic 4: Audit and 30-day deadline** (2 stories). Covers MVP item 5 and C1 deadline tracking.

Saved to: `artefacts/customer-data-rights/epics/epic-1-aml-retention-classification.md` and so on for each epic.

---

## Epic 1: AML retention classification and hold

**Goal:** Determine, per record, whether it is erasure-eligible or AML-retention-mandatory, and hold the latter.
**Slicing strategy:** risk-first
**Preconditions:** Legal counsel review of C1/C2 (assumption, not yet a completed gate).

**Program design (csd-s3 marker, feature-level, saved here as the canonical location):**

```
---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    INTAKE[Erasure intake]\n    CASE[Case management]\n    CLASSIFY[Retention classifier]\n    HOLD[AML hold register]\n    EXEC[Deletion executor]\n    DB1[(DB 1)]\n    DB4[(DB 4)]\n    AUDIT[Audit log]\n    NOTICE[Customer notice]\n    INTAKE --> CASE\n    CASE --> CLASSIFY\n    CLASSIFY --> HOLD\n    CLASSIFY --> EXEC\n    EXEC --> DB1\n    EXEC --> DB4\n    HOLD --> NOTICE\n    EXEC --> NOTICE\n    CASE --> AUDIT\n    EXEC --> AUDIT\n    HOLD --> AUDIT\"}}---
```

*Module names are provisional. Replace with real module paths once the codebase is known.*

### Story 1.1: Classify records as erasure-eligible or retention-mandatory

**Slug:** `s1-1-classify-erasure-records`
**Persona:** Privacy Officer
**So that:** the bank can action GDPR erasure without breaching AML retention (`M-30DAY-COMPLIANCE`).

**Acceptance criteria:**
- **AC1:** Given a customer erasure request, when the classifier runs, then every record linked to that customer is tagged `ERASABLE` or `AML_RETAINED` with the rule ID that produced the tag.
- **AC2:** Given a transaction record dated less than 5 years before the request, when it is classified, then it is tagged `AML_RETAINED` with reason `AML_S26`.
- **AC3:** Given a KYC identity-verification record, when it is classified, then it is tagged `EXCLUDED_KYC` and is never passed to the deletion executor (C3 guard, MVP exclusion).
- **AC4:** *[Pending legal determination]* Given a sort code and account number in a transaction record, when it is classified, then its tag follows the outcome of legal's personal-data ruling. The rule must be configurable, not hard-coded, until that ruling is recorded.

**Out of scope:** KYC deletion (C3, post-MVP). Marketing consent data.
**Architecture constraints:**
- C1 GDPR Art. 17 (regulated): classifier output must be auditable against the erasure request.
- C2 AML/CFT Act s.26 (regulated): 5-year window is computed from transaction date, not request date.
- C3 AML/CFT 7-year (regulated): KYC records must be excluded from any deletion path.
**Dependencies:** none.
**NFR:** Classifier decisions must be reproducible from stored inputs and rule version.

### Story 1.2: Detect and register AML-hold records

**Slug:** `s1-2-aml-hold-detection`
**Persona:** AML Compliance Manager
**So that:** every retention hold is recorded and visible for sign-off, with no record deleted in error (`M-30DAY-COMPLIANCE`).

**Acceptance criteria:**
- **AC1:** Given records tagged `AML_RETAINED` by Story 1.1, when the hold register is updated, then each record appears once with its hold reason, hold expiry date (transaction date + 5 years), and request ID.
- **AC2:** Given a held record, when the deletion executor is invoked for that customer, then the held record is skipped and not modified.
- **AC3:** Given a hold whose expiry date has passed, when the daily hold job runs, then the record is marked `ELIGIBLE_FOR_REVIEW` and an alert is raised to the Privacy Officer. No automatic deletion occurs.

**Out of scope:** Automatic deletion on hold expiry (requires a separate decision).
**Architecture constraints:**
- C2 AML/CFT Act s.26 (regulated): hold must block deletion at the executor, not only at the UI.
**Dependencies:** Story 1.1.
**NFR:** Hold register is append-only.

### Story 1.3: Notify customer of AML hold reason

**Slug:** `s1-3-aml-hold-customer-notice`
**Persona:** Customer
**So that:** I know which records cannot be erased and why, and I am not left waiting without an answer (`M-RESPONSE-TIME`).

**Acceptance criteria:**
- **AC1:** Given a request with at least one `AML_RETAINED` record, when the request is actioned, then a written notice is sent that names the reason (AML/CFT Act 2009 s.26), lists the held record categories, and states the hold expiry date.
- **AC2:** Given the same request, when the notice is generated, then it also lists which records were erased (cross-link to Story 3.2).
- **AC3:** Given a request with no held records, when it is actioned, then no AML notice is sent and the standard erasure confirmation is used instead.

**Out of scope:** Customer appeal workflow.
**Architecture constraints:**
- C4 ICO erasure/retention guidance (regulated): written notice content is mandated and must not be bypassed.
**Dependencies:** Story 1.2.

---

## Epic 2: Erasure intake and case management

**Goal:** Replace the email intake with a web form and give the Privacy Officer one case workflow.
**Slicing strategy:** risk-first (carried from parent feature)

### Story 2.1: Web form erasure request intake

**Slug:** `s2-1-erasure-web-intake`
**Persona:** Customer
**So that:** I can submit a deletion request in minutes and get a timestamped reference, starting the 30-day clock immediately (`M-RESPONSE-TIME`).

**Acceptance criteria:**
- **AC1:** Given an authenticated customer, when they submit the erasure form, then a request ID and receipt timestamp are displayed and emailed.
- **AC2:** Given a submitted request, when it is stored, then the receipt timestamp is the start of the 30-day window and cannot be edited.
- **AC3:** Given an unauthenticated visitor, when they open the form, then they are directed to log in. Identity verification for the request is handled by the existing bank authentication, not by this form.

**Out of scope:** Portability requests (Art. 20). Email intake retirement timetable.
**Architecture constraints:**
- C1 GDPR Art. 17 (regulated): receipt timestamp is the legal clock start.
**Dependencies:** none.

### Story 2.2: Case queue and review workflow for the Privacy Officer

**Slug:** `s2-2-privacy-case-queue`
**Persona:** Privacy Officer
**So that:** I review requests from one queue, not a spreadsheet, and clear the 140-request backlog (`M-BACKLOG`).

**Acceptance criteria:**
- **AC1:** Given open requests, when the Privacy Officer opens the queue, then requests are sorted by days remaining in the 30-day window, earliest deadline first.
- **AC2:** Given a request, when the officer approves or declines it, then a reason is required and the decision is recorded with officer ID and time.
- **AC3:** Given an approved request, when it is submitted for execution, then it is passed to Epic 3 and its status shows as `IN_EXECUTION`.

**Out of scope:** Bulk approval. Reassignment between officers.
**Architecture constraints:**
- C1 GDPR Art. 17 (regulated): decision and reason must be retained for audit.
**Dependencies:** Story 2.1.

### Story 2.3: AML Compliance sign-off for requests touching transaction records

**Slug:** `s2-3-aml-signoff`
**Persona:** AML Compliance Manager
**So that:** no erasure touching transaction records proceeds without AML review (`M-30DAY-COMPLIANCE`).

**Acceptance criteria:**
- **AC1:** Given a request with any `AML_RETAINED` or transaction-linked record, when the Privacy Officer approves it, then status moves to `AWAITING_AML_SIGNOFF` and execution is blocked.
- **AC2:** Given a request awaiting sign-off, when the AML Compliance Manager signs off, then the sign-off is recorded with ID and time, and execution is unblocked.
- **AC3:** Given a request awaiting sign-off, when the sign-off is not given within 5 business days, then an escalation alert is sent to the Privacy Officer.

**Out of scope:** Changes to AML retention rules.
**Architecture constraints:**
- C2 AML/CFT Act s.26 (regulated): sign-off gate must be enforced server-side.
**Dependencies:** Stories 1.2, 2.2.

---

## Epic 3: Deletion execution and customer outcome

**Goal:** Delete erasure-eligible records across four databases and confirm the outcome to the customer.
**Slicing strategy:** risk-first (carried from parent feature)

### Story 3.1: Execute deletion across four databases

**Slug:** `s3-1-multi-db-erasure-execution`
**Persona:** Privacy Officer
**So that:** erasures no longer require manual SQL across four systems, which is the root cause of the 4–6 week cycle (`M-RESPONSE-TIME`).

**Acceptance criteria:**
- **AC1:** Given an approved, signed-off request, when execution runs, then only records tagged `ERASABLE` are deleted, and each database reports its own delete count and status.
- **AC2:** Given a database failure mid-run, when execution is retried, then already-deleted records are not re-processed and the run completes without duplicate effects.
- **AC3:** *[Pending legal determination on PII scope]* Given a transaction record tagged by the S1.1 AC4 rule, when execution runs, then its treatment follows the configured rule, and the executor never deletes an `AML_RETAINED` record.

**Out of scope:** Deletion from marketing consent systems. KYC records.
**Architecture constraints:**
- C1 GDPR Art. 17 (regulated): deletion must be complete for erasable records, with per-database evidence.
- C2 AML/CFT Act s.26 (regulated): executor must refuse `AML_RETAINED` records even if called directly.
**Dependencies:** Stories 1.1, 1.2, 2.3.
**NFR:** Each delete is logged with database, record count, and timestamp.

### Story 3.2: Customer written confirmation of erased and held records

**Slug:** `s3-2-customer-erasure-confirmation`
**Persona:** Customer
**So that:** I know exactly what was deleted and what was kept, in writing, and can close my request with confidence (`M-RESPONSE-TIME`).

**Acceptance criteria:**
- **AC1:** Given a completed execution, when the outcome is finalised, then a written confirmation lists the erased record categories and the completion date.
- **AC2:** Given a request with held records, when the confirmation is sent, then it lists held record categories separately from erased ones, per C4.
- **AC3:** Given a confirmation sent, when the request is closed, then the close event is written to the audit log (Story 4.1).

**Out of scope:** Customer feedback survey.
**Architecture constraints:**
- C4 ICO guidance (regulated): erased and held lists must both appear in the written outcome.
**Dependencies:** Stories 3.1, 1.3.

---

## Epic 4: Audit and 30-day deadline

**Goal:** Log every request end to end and make the 30-day deadline visible and enforced.
**Slicing strategy:** risk-first (carried from parent feature)

### Story 4.1: Audit log of every erasure request

**Slug:** `s4-1-erasure-audit-log`
**Persona:** Privacy Officer
**So that:** the bank can evidence each request's full lifecycle to the ICO on demand (`M-30DAY-COMPLIANCE`).

**Acceptance criteria:**
- **AC1:** Given any request state change, when it occurs, then an audit entry is written with actor, time, prior state, new state, and reason.
- **AC2:** Given a closed request, when the audit trail is exported, then it lists every held record with its AML hold reason.
- **AC3:** Given an audit entry, when anyone attempts to edit or delete it, then the attempt is refused.

**Out of scope:** Audit reporting dashboards.
**Architecture constraints:**
- C1 and C2 (regulated): audit trail must be immutable and must record AML-held records.
**Dependencies:** Story 2.1 (events). Can be built in parallel with Epic 2 once the event schema is agreed.

### Story 4.2: 30-day deadline tracking and breach alerting

**Slug:** `s4-2-30day-deadline-tracking`
**Persona:** Privacy Officer
**So that:** requests are actioned before the 30-day window closes, avoiding further ICO notices (`M-30DAY-COMPLIANCE`).

**Acceptance criteria:**
- **AC1:** Given an open request, when it reaches day 20 of the 30-day window, then an amber alert is sent to the Privacy Officer.
- **AC2:** Given an open request at day 28, when the daily check runs, then a red alert is sent to the Privacy Officer and the Head of Platform Engineering.
- **AC3:** Given a request closed after day 30, when closed, then the breach is flagged in the audit log with the number of days late.

**Out of scope:** Automated ICO notification.
**Architecture constraints:**
- C1 GDPR Art. 17 (regulated): 30-day window is measured from the receipt timestamp in Story 2.1.
**Dependencies:** Stories 2.1, 4.1.

**Scope note:** This story was not explicitly listed in the discovery MVP. It traces to C1 and is a necessary part of MVP item 2 (case management). **Recommended option taken: add to MVP scope** by updating the discovery artefact. Not done here, as I'm not editing the discovery.

---

## Step 5: Benefit coverage matrix (provisional)

| Metric label | Stories that move it |
|---|---|
| M-BACKLOG | 2.2 |
| M-RESPONSE-TIME | 2.1, 3.1, 3.2 |
| M-30DAY-COMPLIANCE | 1.1, 1.2, 2.3, 3.1, 4.1, 4.2 |

No orphaned metrics or unlinked stories under the assumed labels. Re-check against the real benefit-metric artefact.

## Step 4a: Regulated constraint propagation

| Constraint | Triggering stories | Rationale |
|---|---|---|
| C1 GDPR Art. 17 | 2.1, 2.2, 3.1, 4.1, 4.2 | Intake, decisions, deletion, audit, and deadline all implement the erasure obligation |
| C2 AML s.26 | 1.1, 1.2, 2.3, 3.1, 4.1 | Classification, hold, sign-off, and executor refusal |
| C3 AML 7-year KYC | 1.1 | Classifier must tag KYC records excluded. Deletion of KYC is out of MVP |
| C4 ICO written notice | 1.3, 3.2 | Customer outcome content |

Architecture Constraints fields in every triggering story are populated as shown above. Gaps: none. Trigger exclusions logged: none. Checked: 4 constraints, 12 story-constraint pairs.

## Step 6: Scope accumulator

- MVP scope items (discovery): 5
- Stories written: 10 across 4 epics
- Coverage: 5 of 5 MVP items covered
- Scope additions: 1 (Story 4.2, deadline tracking, traces to C1)
- Scope ratio: 2.0 (10 stories / 5 items). The ratio reflects story granularity, not scope growth. Only one story is an addition.

⚠️ Ratio above 1.5, but the single addition is recorded with a scope note.

**Option taken: 3. Correct, ratio misleading.** Recommend updating the discovery to list the deadline-tracking addition explicitly.

## Step 7: NFR profile

- **Performance:** None defined in discovery. Flag for the benefit-metric artefact.
- **Security:** Server-side enforcement of the AML sign-off gate and executor refusal (Stories 1.2, 2.3, 3.1).
- **Data classification:** Restricted (personal and transaction data).
- **Data residency:** Not defined. Requires confirmation.
- **Availability SLA:** Not defined.
- **Compliance frameworks:** GDPR Art. 17, AML/CFT Act 2009 s.26, AML/CFT 7-year provision, ICO erasure guidance.

⚠️ Named regulatory clauses require human sign-off before DoR. Option taken: **confirm**, with data residency and SLA flagged as open.

Saved to: `artefacts/customer-data-rights/nfr-profile.md`

---

## Data Model diagram (csd-s4): not emitted

Stories touch persisted data (four databases, audit log, hold register), but no schema or migration files were supplied. Under the rule that entity and column names must match real migration files, I did not invent names. **Emit this marker once `scripts/migrate-schema-*.js` or equivalent files are available.** A reuse-check prompt will be needed for the new hold register and audit entities (ADR-026).

## Learnings exit step: skipped

Non-interactive run, no operator to supply learnings.

## State update: not written

I can't write `.github/pipeline-state.json` or call `appendTimingRecord` here. The intended update is:

```json
{
  "feature": "customer-data-rights",
  "stage": "definition",
  "health": "green",
  "updatedAt": "<now>",
  "slicingStrategy": "risk-first",
  "guardrails": [],
  "epics": [
    { "slug": "epic-1-aml-retention-classification", "name": "AML retention classification and hold", "status": "not-started",
      "stories": [
        { "slug": "s1-1-classify-erasure-records", "name": "Classify records", "stage": "definition", "health": "amber" },
        { "slug": "s1-2-aml-hold-detection", "name": "AML hold detection", "stage": "definition", "health": "green" },
        { "slug": "s1-3-aml-hold-customer-notice", "name": "AML hold customer notice", "stage": "definition", "health": "green" }
      ] },
    { "slug": "epic-2-erasure-intake-case-management", "name": "Erasure intake and case management", "status": "not-started",
      "stories": [
        { "slug": "s2-1-erasure-web-intake", "name": "Web intake", "stage": "definition", "health": "green" },
        { "slug": "s2-2-privacy-case-queue", "name": "Case queue", "stage": "definition", "health": "green" },
        { "slug": "s2-3-aml-signoff", "name": "AML sign-off", "stage": "definition", "health": "green" }
      ] },
    { "slug": "epic-3-deletion-execution-customer-outcome", "name": "Deletion execution and customer outcome", "status": "not-started",
      "stories": [
        { "slug": "s3-1-multi-db-erasure-execution", "name": "Multi-DB execution", "stage": "definition", "health": "amber" },
        { "slug": "s3-2-customer-erasure-confirmation", "name": "Customer confirmation", "stage": "definition", "health": "green" }
      ] },
    { "slug": "epic-4-audit-30day-deadline", "name": "Audit and 30-day deadline", "status": "not-started",
      "stories": [
        { "slug": "s4-1-erasure-audit-log", "name": "Audit log", "stage": "definition", "health": "green" },
        { "slug": "s4-2-30day-deadline-tracking", "name": "30-day deadline tracking", "stage": "definition", "health": "green" }
      ] }
  ]
}
```

Stories marked `amber` have pending legal determination (S1.1, S3.1).

## Summary and open items

**Definition complete (provisional). Epics: 4. Stories: 10. Slicing: risk-first. Scope check: ⚠️ 1 addition, recommended for discovery update. NFR profile: ⚠️ residency and SLA open.**

Before DoR:
1. Legal determination on PII scope in transaction records (blocks S1.1 AC4 and S3.1 AC3).
2. Legal counsel review of the C1/C2 conflict.
3. Names of the four target databases and their schemas, which enable the data model diagram.
4. Benefit-metric artefact: confirm the metric labels and targets used above.
5. Architecture guardrails file: create it, or record its absence.
6. Discovery update: add deadline tracking to the MVP scope.

Not ready to run /review yet. Stories are ready for /review once items 1 and 4 are resolved.