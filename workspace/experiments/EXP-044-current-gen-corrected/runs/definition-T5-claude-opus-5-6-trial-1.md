# Definition: Customer Data Rights and Retention Platform

**Result:** 3 epics and 11 stories, sliced risk-first. Four intake and queue stories can go to /review now. **The seven retention and deletion stories must not be built until Legal rules on the erasure/retention split.**

I have no file access in this run, so nothing has been saved and `pipeline-state.json` has not been updated. The content below is ready to save under `artefacts/customer-data-rights-retention/`.

## Resolve these first

| # | Issue | Why it matters | Owner |
|---|---|---|---|
| 1 | **The legal determination is outstanding.** Discovery rates the scope of "personal data" in transaction records as HIGH risk. | It decides what gets irreversibly deleted. Blocks S1.1, S1.2, S2.5 and S3.1–S3.4. | Legal, James Nguyen |
| 2 | **The legal citations appear to mix jurisdictions.** The ICO is the UK regulator, but the AML/CFT Act 2009 is New Zealand legislation. I also don't believe s.26 is that Act's record-keeping provision. | C4 puts this citation in customer letters. The governing law could also change the retention periods and their start dates. | Legal |
| 3 | **30 days may be too long in some months.** GDPR's limit is one month, which can be 28 days. | A 30-day timer could itself cause late responses. S2.4 uses whichever date is earlier. | Legal |
| 4 | **Transaction retention covers names and account details (C2).** These may be stored only in a customer profile table. | Deleting the profile could breach AML retention even if every transaction row survives. S1.2 covers this. | AML Compliance Manager |
| 5 | **Two scope additions need approval** (S2.2 and S2.3). | They change an approved discovery. | James Nguyen, Sarah Chen |

Discovery assumes legal review happens before *any* implementation. Starting S2.1–S2.4 early therefore needs James Nguyen's agreement.

## Choices made

| Step | Choice |
|---|---|
| Feature scope | Yes, all 5 MVP items |
| Slicing | **4, risk-first**: wrongful deletion is irreversible, so classification comes before execution |
| Epic structure | Three epics, as below |
| Architecture guardrails | `architecture-guardrails.md` was not supplied, so **not checked** |
| Benefit metrics | Artefact assumed to exist and pass. Names below are **working names inferred from discovery** and need mapping to the real ones |
| Domain tags | Omitted because the standards index was not available |

**Working metrics**
- **M1:** on-time response rate
- **M2:** overdue backlog (baseline 140 requests)
- **M3:** request-to-completion time (baseline 4–6 weeks)
- **M4:** retention-mandated records wrongly deleted (target zero)

---

# Epic 1: Determine what can be erased
`epics/e1-retention-classification.md`

**Goal:** Every record is classified as erasable or held, with a legal reason, before any deletion capability exists.
**Slicing strategy:** Risk-first
**Guardrails:** Not available at definition
**Stories:** S1.1, S1.2
**Out of scope:** Deleting any data

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    FORM[Web request form] --> CASE[Case service]\n    STAFF[Staff request entry] --> CASE\n    CASE --> CLASS[Classification service]\n    RULES[Retention rules] --> CLASS\n    CLASS --> ADAPT[Four database adapters]\n    CASE --> EXEC[Erasure executor]\n    EXEC --> CLASS\n    EXEC --> ADAPT\n    CASE --> NOTICE[Outcome notice service]\n    CASE --> AUDIT[Audit log]\n    EXEC --> AUDIT\n    NOTICE --> AUDIT"}}---

Module names are proposals, not existing code.

## S1.1: Maintain approved retention rules
`stories/s1-1-retention-rules.md` | Complexity 2 | **Blocked: legal determination**

**As an** AML Compliance Manager, **I want** legally approved retention rules held in one versioned place, **so that** mandated records are never wrongly deleted (M4).

**Architecture constraints**
- C1: rules identify personal data eligible for erasure.
- C2: 5-year hold from each transaction date, including party name and account details.
- C3: KYC documents are always held in MVP.
- C4: each hold rule carries the customer-facing reason.

**Dependencies:** Written legal determination [External: Legal, confirmation pending]

**Acceptance criteria**
1. **Given** a draft rule set, **when** the AML Compliance Manager approves it, **then** it becomes active with a version number, approver and approval time.
2. **Given** a draft rule set without approval, **when** a classification runs, **then** the last approved version is used and shown.
3. **Given** a hold rule without a retention period, start event, legal citation or customer-facing reason, **when** it is submitted for approval, **then** it is rejected and the missing field is named.
4. **Given** a user without the AML Compliance Manager role, **when** they attempt approval, **then** it is refused and the active version is unchanged.

**Out of scope:** Making the legal determination; marketing consent rules.
**NFRs:** Role-based access; approved versions are immutable.

---CANVAS-JSON: {"type":"data-model","title":"Proposed: retention rules","content":{"mermaid":"erDiagram\n    RETENTION_RULE_SETS {\n        uuid id PK\n        integer version\n        text approved_by\n        timestamptz approved_at\n    }\n    RETENTION_RULES {\n        uuid id PK\n        uuid rule_set_id FK\n        text record_category\n        text outcome\n        text retention_period\n        text start_event\n        text legal_citation\n        text customer_reason\n    }\n    RETENTION_RULE_SETS ||--o{ RETENTION_RULES : contains"}}---

## S1.2: Find and classify a customer's records
`stories/s1-2-classify-records.md` | Complexity 3 | **Blocked: legal determination**

**As a** Privacy Officer, **I want** a read-only classification of a customer's records across all four databases, **so that** I avoid manual searches and wrongful deletion (M3, M4).

**Architecture constraints**
- C1: search covers personal data in all four databases.
- C2: the transaction hold is evaluated per transaction, not per customer.
- C3: KYC documents are held.
- C4: every held item carries its reason.

**Dependencies:** S1.1; read access and representative test data for the four databases [External: Platform Engineering, confirmation pending]

**Acceptance criteria**
1. **Given** a customer with records in all four databases, **when** classification runs, **then** each record appears once as "erasable" or "held", with its source and the rule version.
2. **Given** a transaction whose fifth anniversary is today or later, **when** classification runs, **then** it is held with its reason and hold end date.
3. **Given** a transaction whose fifth anniversary was yesterday and no other hold applies, **when** classification runs, **then** it is erasable.
4. **Given** a profile field that is the only source of the name or account details for a held transaction, **when** classification runs, **then** that field is held.
5. **Given** a KYC document or a record matching no rule, **when** classification runs, **then** it is held, and unmatched records are flagged for review.
6. **Given** one database is unavailable, **when** classification runs, **then** the result is "incomplete", names that database and cannot be approved.

**Out of scope:** Deletion; backups and archives (open question below).
**NFRs:** Read-only credentials; encryption in transit; no personal data in application logs.

---CANVAS-JSON: {"type":"data-model","title":"Proposed: classification","content":{"mermaid":"erDiagram\n    RETENTION_RULE_SETS {\n        uuid id PK\n        integer version\n    }\n    CLASSIFICATION_RUNS {\n        uuid id PK\n        text customer_ref\n        uuid rule_set_id FK\n        text status\n        timestamptz completed_at\n    }\n    CLASSIFICATION_ITEMS {\n        uuid id PK\n        uuid run_id FK\n        text source_database\n        text record_ref\n        text outcome\n        text hold_reason\n        date hold_until\n    }\n    RETENTION_RULE_SETS ||--o{ CLASSIFICATION_RUNS : governs\n    CLASSIFICATION_RUNS ||--o{ CLASSIFICATION_ITEMS : contains"}}---

---

# Epic 2: Receive and manage requests
`epics/e2-intake-case-management.md`

**Goal:** Every request is captured, verified, tracked to its deadline and properly approved.
**Slicing strategy:** Risk-first
**Guardrails:** Not available at definition
**Stories:** S2.1–S2.5
**Out of scope:** Executing deletion

## S2.1: Submit an erasure request online
`stories/s2-1-web-request-form.md` | Complexity 1

**As a** Customer, **I want** to submit an erasure request online, **so that** the bank starts it immediately and responds on time (M1, M3).

**Architecture constraints:** C1: receipt time is recorded because it starts the response period.
**Dependencies:** None

**Acceptance criteria**
1. **Given** a completed form, **when** the customer submits it, **then** a case is created and a reference number and receipt date are displayed.
2. **Given** a missing or invalid required field, **when** the customer submits, **then** no case is created and the field is identified with a correction message.
3. **Given** a submitted request, **when** the case is created, **then** an acknowledgement with the reference and response due date is sent to the supplied contact address.
4. **Given** any submission, **when** the confirmation appears, **then** it does not reveal whether the person is a bank customer.

**Out of scope:** Customer status tracking; data portability requests.
**NFRs:** WCAG 2.2 AA (proposed); server-side validation; abuse protection.

---CANVAS-JSON: {"type":"data-model","title":"Proposed: erasure requests","content":{"mermaid":"erDiagram\n    ERASURE_REQUESTS {\n        uuid id PK\n        text reference\n        text requester_name\n        text contact_address\n        timestamptz received_at\n        date due_at\n        text status\n    }"}}---

## S2.2: Log requests received through other channels
`stories/s2-2-staff-logged-requests.md` | Complexity 1

> ⚠️ **SCOPE NOTE:** Not explicit in MVP scope. The web form cannot be the only route because customers can validly make requests by other channels, and the 140 existing requests need a way in. **Option 1 taken: add to MVP, subject to approver sign-off.** Manual entry avoids a separate migration story.

**As a** Privacy Officer, **I want** to log emailed and existing requests with their original receipt date, **so that** the backlog is visible and cleared (M1, M2).

**Architecture constraints:** C1: the response period runs from original receipt, not data entry.
**Dependencies:** S2.1

**Acceptance criteria**
1. **Given** an emailed request, **when** the Privacy Officer logs it, **then** a case is created with its channel, original receipt date and the officer's identity.
2. **Given** a receipt date that makes the request overdue, **when** it is saved, **then** the case immediately shows as overdue.
3. **Given** a receipt date in the future, **when** the officer saves, **then** the entry is rejected with a reason.
4. **Given** an open case with the same contact address, **when** the officer saves, **then** the possible duplicate is shown before a second case can be created.

**Out of scope:** Automated mailbox or spreadsheet import.
**NFRs:** Authenticated Privacy Officer access.

---CANVAS-JSON: {"type":"data-model","title":"Proposed: request channel","content":{"mermaid":"erDiagram\n    ERASURE_REQUESTS {\n        uuid id PK\n        timestamptz received_at\n        text channel\n        text logged_by\n    }"}}---

## S2.3: Confirm the requester's identity
`stories/s2-3-verify-requester.md` | Complexity 2

> ⚠️ **SCOPE NOTE:** Not in MVP scope. Without it, an impostor could trigger irreversible deletion of someone else's data. **Option 1 taken: add to MVP, subject to approver sign-off.**

**As a** Privacy Officer, **I want** to record identity verification and link the case to the right customer, **so that** only the correct person's data is processed, without late rework (M1).

**Architecture constraints:** C1: identity checks are proportionate and do not silently extend the due date.
**Dependencies:** S2.1; approved verification method [External: Privacy/Security, confirmation pending]

**Acceptance criteria**
1. **Given** an unverified case, **when** an officer attempts to submit it for approval, **then** the action is refused with "identity not verified".
2. **Given** a successful check, **when** the officer records it, **then** the case shows the method, officer, time and linked customer reference.
3. **Given** a failed check, **when** the officer records it, **then** the case cannot proceed to deletion and shows the failure reason.
4. **Given** more information is needed, **when** the officer requests it, **then** the customer is sent the request and the due date remains visible and unchanged.

**Out of scope:** New identity verification technology; storing copies of identity documents.
**NFRs:** Record the check result only, not the evidence.

---CANVAS-JSON: {"type":"data-model","title":"Proposed: identity checks","content":{"mermaid":"erDiagram\n    ERASURE_REQUESTS {\n        uuid id PK\n        text customer_ref\n    }\n    IDENTITY_CHECKS {\n        uuid id PK\n        uuid request_id FK\n        text method\n        text result\n        text failure_reason\n        text checked_by\n        timestamptz checked_at\n    }\n    ERASURE_REQUESTS ||--o{ IDENTITY_CHECKS : verified_by"}}---

## S2.4: Manage the queue by deadline
`stories/s2-4-deadline-queue.md` | Complexity 1

**As a** Privacy Officer, **I want** open cases ordered by statutory due date, **so that** I act before deadlines are missed (M1, M2).

**Architecture constraints:** C1: 30-day response limit, using one calendar month where that is earlier.
**Dependencies:** S2.1

**Acceptance criteria**
1. **Given** open cases, **when** the officer opens the queue, **then** the earliest due date is first and each case shows status, owner and days remaining.
2. **Given** a request received on 31 January 2027, **when** its due date is calculated, **then** it is 28 February 2027.
3. **Given** a request received on 1 March 2027, **when** its due date is calculated, **then** it is 31 March 2027.
4. **Given** an open case seven days from its due date, **when** the daily check runs, **then** its owner is alerted once, or the whole privacy team if it has no owner.
5. **Given** an open case past its due date, **when** the queue is viewed, **then** it is marked overdue and included in the overdue count.

**Out of scope:** Deadline extensions; executive reporting.
**NFRs:** Queue loads within 2 seconds for 1,000 open cases (proposed).

*Reads `ERASURE_REQUESTS` from S2.1.*

---CANVAS-JSON: {"type":"data-model","title":"Proposed: deadline queue","content":{"mermaid":"erDiagram\n    ERASURE_REQUESTS {\n        uuid id PK\n        date due_at\n        text status\n        text owner\n        timestamptz deadline_alert_sent_at\n    }"}}---

## S2.5: Review and approve a case
`stories/s2-5-review-approve.md` | Complexity 2 | **Blocked: legal determination**

**As a** Privacy Officer, **I want** to approve or decline a classified request, with AML sign-off where transactions are involved, **so that** decisions are quick and mandated records are protected (M3, M4).

**Architecture constraints**
- C1: declined requests also receive a timely response.
- C2: transaction-related cases need AML Compliance Manager sign-off.
- C3: approval cannot override a KYC hold.
- C4: hold reasons are visible at decision time.

**Dependencies:** S1.2, S2.3

**Acceptance criteria**
1. **Given** a verified case with complete classification, **when** the officer opens it, **then** erasable and held records are listed separately with hold reasons.
2. **Given** a case containing transaction records, **when** only the Privacy Officer has approved, **then** it shows "awaiting AML sign-off" and cannot be executed.
3. **Given** a case with no transaction records, **when** the Privacy Officer approves, **then** it becomes ready for execution without AML sign-off.
4. **Given** either reviewer declines, **when** they submit, **then** a reason is required and the case cannot be executed.
5. **Given** a held record, **when** any reviewer views the case, **then** no action is available to change it to erasable.

**Out of scope:** Delegation rules; bulk approval.
**NFRs:** Role separation; one person cannot give both approvals.

---CANVAS-JSON: {"type":"data-model","title":"Proposed: case decisions","content":{"mermaid":"erDiagram\n    ERASURE_REQUESTS {\n        uuid id PK\n        text status\n    }\n    CLASSIFICATION_RUNS {\n        uuid id PK\n        uuid request_id FK\n    }\n    CASE_DECISIONS {\n        uuid id PK\n        uuid request_id FK\n        uuid classification_run_id FK\n        text reviewer_role\n        text reviewer\n        text decision\n        text reason\n        timestamptz decided_at\n    }\n    ERASURE_REQUESTS ||--o{ CLASSIFICATION_RUNS : classified_by\n    ERASURE_REQUESTS ||--o{ CASE_DECISIONS : receives\n    CLASSIFICATION_RUNS ||--o{ CASE_DECISIONS : informs"}}---

---

# Epic 3: Erase, notify and evidence
`epics/e3-erase-notify-evidence.md`

**Goal:** Approved records are erased safely, customers receive an accurate outcome, and the bank can prove what happened.
**Slicing strategy:** Risk-first. The audit log precedes deletion, and one database precedes the other three.
**Guardrails:** Not available at definition
**Stories:** S3.1–S3.4
**Out of scope:** KYC deletion; automatic erasure when holds expire

## S3.1: Keep an audit trail for every request
`stories/s3-1-audit-log.md` | Complexity 2 | **Blocked: legal determination**

**As an** AML Compliance Manager, **I want** a tamper-evident history of every request, **so that** late responses and wrongful deletions can be detected and evidenced (M1, M4).

**Architecture constraints**
- C1: evidences response times without recreating erased personal data.
- C2: lists AML-held records.
- C3: lists KYC holds.
- C4: records what the customer was told.

**Dependencies:** S1.2, S2.5

**Acceptance criteria**
1. **Given** a case is received, verified, classified, reviewed, actioned, declined or notified, **when** the event completes, **then** an entry records the actor, time, event and case reference.
2. **Given** a case with held records, **when** its history is viewed, **then** each held record's reference, reason and rule version is listed.
3. **Given** any user, **when** they attempt to edit or delete an entry through the application, **then** the attempt is refused and logged.
4. **Given** an entry altered directly in storage, **when** the integrity check runs, **then** the affected entry is reported.
5. **Given** a completed erasure, **when** its audit entries are inspected, **then** they contain record references but none of the erased field values.

**Out of scope:** Regulator-facing dashboards; auditing unrelated systems.
**NFRs:** Append-only; restricted read access; retention period to be set by Legal.

---CANVAS-JSON: {"type":"data-model","title":"Proposed: audit log","content":{"mermaid":"erDiagram\n    ERASURE_REQUESTS {\n        uuid id PK\n    }\n    ERASURE_AUDIT_EVENTS {\n        uuid id PK\n        uuid request_id FK\n        text event_type\n        text actor\n        text record_ref\n        text reason\n        integer rule_version\n        text integrity_hash\n        timestamptz occurred_at\n    }\n    ERASURE_REQUESTS ||--o{ ERASURE_AUDIT_EVENTS : evidenced_by"}}---

## S3.2: Erase approved records from the first database
`stories/s3-2-erase-first-database.md` | Complexity 3 | **Blocked: legal determination**

**As a** Privacy Officer, **I want** approved records erased automatically from one database, **so that** safe deletion is proven before expansion and manual SQL is reduced (M3, M4).

**Architecture constraints**
- C1: erases approved personal data.
- C2: holds are rechecked immediately before deletion.
- C3: KYC records are excluded.
- C4: actual outcomes are recorded for the customer notice.

**Dependencies:** S2.5, S3.1; choice of first database and non-production copy [External: Platform Engineering, confirmation pending]

**Acceptance criteria**
1. **Given** an approved case, **when** execution completes, **then** its erasable records cannot be retrieved from the database and its held records are unchanged.
2. **Given** a case without all required approvals, **when** execution is attempted, **then** nothing is deleted and the refusal is audited.
3. **Given** a record that became held after approval, **when** execution runs, **then** it is not deleted and the case returns for review.
4. **Given** a deletion error, **when** execution stops, **then** that database's changes are rolled back and the case shows "failed" with a reason.
5. **Given** the audit log is unavailable, **when** execution is attempted, **then** no deletion starts.

**Out of scope:** The other three databases; backups.
**NFRs:** Least-privilege deletion credentials; tested on non-production data before live use.

---CANVAS-JSON: {"type":"data-model","title":"Proposed: erasure execution","content":{"mermaid":"erDiagram\n    ERASURE_REQUESTS {\n        uuid id PK\n    }\n    CLASSIFICATION_ITEMS {\n        uuid id PK\n        text record_ref\n    }\n    ERASURE_EXECUTIONS {\n        uuid id PK\n        uuid request_id FK\n        text source_database\n        text status\n        text failure_reason\n        timestamptz completed_at\n    }\n    ERASURE_EXECUTION_ITEMS {\n        uuid id PK\n        uuid execution_id FK\n        uuid classification_item_id FK\n        text result\n    }\n    ERASURE_REQUESTS ||--o{ ERASURE_EXECUTIONS : executed_by\n    ERASURE_EXECUTIONS ||--o{ ERASURE_EXECUTION_ITEMS : records\n    CLASSIFICATION_ITEMS ||--o{ ERASURE_EXECUTION_ITEMS : targets"}}---

## S3.3: Extend erasure to all four databases
`stories/s3-3-erase-all-databases.md` | Complexity 3 | **Blocked: legal determination**

**As a** Privacy Officer, **I want** one approved case executed across all four databases, **so that** I no longer coordinate separate manual deletions (M2, M3, M4).

**Architecture constraints**
- C1: completion requires all four databases.
- C2: holds are rechecked in each database.
- C3: KYC records are excluded in each database.
- C4: results are combined for one accurate notice.

**Dependencies:** S3.2; non-production copies of the remaining databases [External: Platform Engineering, confirmation pending]

**Acceptance criteria**
1. **Given** an approved case spanning four databases, **when** all executions succeed, **then** the case shows "erasure complete" with a result per database.
2. **Given** one database fails, **when** execution ends, **then** the case shows "partially complete", names the failed database and does not show as complete.
3. **Given** a partially complete case, **when** it is retried, **then** only unfinished work runs and earlier results are preserved.
4. **Given** held records in any database, **when** execution completes, **then** those records are unchanged.

**Out of scope:** Third-party recipients; systems beyond the four databases.
**NFRs:** Safe to retry; failures alert the case owner.

*Reuses the S3.2 entities.*

---CANVAS-JSON: {"type":"data-model","title":"Proposed: four-database execution","content":{"mermaid":"erDiagram\n    ERASURE_REQUESTS {\n        uuid id PK\n    }\n    ERASURE_EXECUTIONS {\n        uuid id PK\n        uuid request_id FK\n        text source_database\n        text status\n    }\n    ERASURE_REQUESTS ||--o{ ERASURE_EXECUTIONS : one_per_database"}}---

## S3.4: Tell the customer the outcome
`stories/s3-4-outcome-notice.md` | Complexity 2 | **Blocked: legal determination**

**As a** Customer, **I want** a clear written outcome showing what was erased, what was kept and why, **so that** I receive a complete response on time (M1).

**Architecture constraints**
- C1: written response by the due date.
- C2: explains the transaction retention.
- C3: does not imply that retained KYC documents were erased.
- C4: states what cannot be erased, the reason, and what is being erased.

**Dependencies:** S2.5, S3.3; approved notice wording [External: Legal, confirmation pending]

**Acceptance criteria**
1. **Given** a completed case with AML-held records, **when** the notice is sent, **then** it lists the erased categories, the held categories, and the approved reason and citation for each hold.
2. **Given** a completed case with no held records, **when** the notice is sent, **then** it confirms erasure and contains no retention section.
3. **Given** KYC documents are retained, **when** the notice is sent, **then** it states that they are retained and why.
4. **Given** a declined case, **when** the notice is sent, **then** it states the reason and the customer's complaint and legal remedy options.
5. **Given** a partially complete case, **when** notice generation is attempted, **then** no completion notice is sent and the owner is alerted.
6. **Given** delivery fails, **when** the failure is received, **then** the case shows "notice not delivered" and stays in the queue.

**Out of scope:** Translation; a customer portal.
**NFRs:** Plain language; no full account numbers; contact details kept only until delivery is confirmed, unless Legal requires longer. Wording must not disclose any suspicious-activity report or investigation.

---CANVAS-JSON: {"type":"data-model","title":"Proposed: outcome notices","content":{"mermaid":"erDiagram\n    ERASURE_REQUESTS {\n        uuid id PK\n    }\n    OUTCOME_NOTICES {\n        uuid id PK\n        uuid request_id FK\n        text template_version\n        text delivery_status\n        timestamptz sent_at\n    }\n    ERASURE_REQUESTS ||--o{ OUTCOME_NOTICES : answered_by"}}---

**Data model reuse check:** I could not inspect the migrations or the four databases. All entities above are proposed. Before finalising, check whether existing case, audit or notification tables can be extended.

---

# Checks

## Regulated constraint propagation (Step 4a)

| Constraint | Triggering stories | Rationale |
|---|---|---|
| C1: GDPR Article 17 | All 11 | Each implements part of the erasure process |
| C2: AML transaction retention | S1.1, S1.2, S2.5, S3.1–S3.4 | Each decides, executes, records or explains a hold |
| C3: KYC retention | Same seven | KYC deletion is out of scope, but protecting KYC records is not |
| C4: Customer explanation | Same seven | Each supplies or uses hold reasons or actual outcomes |

✅ Constraints checked: 4. Each appears in every triggering story. S2.1–S2.4 are excluded from C2–C4 because they do not classify, delete or explain held records.

## Benefit coverage

| Metric (working name) | Stories |
|---|---|
| M1 On-time response | S2.1, S2.2, S2.3, S2.4, S3.1, S3.4 |
| M2 Overdue backlog | S2.2, S2.4, S3.3 |
| M3 Completion time | S1.2, S2.1, S2.5, S3.2, S3.3 |
| M4 Wrongful deletion | S1.1, S1.2, S2.5, S3.1, S3.2, S3.3 |

No metric or story gaps against the working names.

## Scope accumulator

| MVP item | Stories |
|---|---|
| 1. Intake | S2.1, S2.2*, S2.3* |
| 2. Case management | S2.4, S2.5 |
| 3. Automated deletion | S3.2, S3.3 |
| 4. AML hold and notification | S1.1, S1.2, S3.4 |
| 5. Audit log | S3.1 |

*Scope addition awaiting approval.*

**Coverage:** 5 of 5. **Ratio:** 11 / 5 = 2.2. ⚠️ This exceeds 1.5. **Option 3 taken: the ratio is misleading**, because nine stories split broad MVP items. The other two are genuine additions.

**Deferred to post-MVP:** erasing records when their hold expires. S1.2 records hold end dates, but until this is built, Legal and Privacy need an interim process for expired holds.

## NFR profile
`nfr-profile.md` | **Status: Draft, human sign-off required before DoR**

| Area | Requirement |
|---|---|
| Performance | Queue within 2 seconds at 1,000 cases (proposed) |
| Security | Role separation, least privilege, encryption in transit and at rest, no personal data in logs |
| Data classification | Restricted (proposed) |
| Data residency | Not defined; Legal to confirm |
| Availability | Not defined; Platform Engineering to set |
| Integrity | Unknown records held by default; safe retries; tamper-evident audit |
| Accessibility | WCAG 2.2 AA (proposed) |
| Compliance | GDPR Articles 12 and 17; AML legislation to be confirmed; ICO guidance |

## Open questions
1. **Legal:** Which jurisdiction applies, and what are the correct citations, periods and start events, including for KYC?
2. **Legal:** Which transaction fields are personal data, and do other retention grounds apply, such as open accounts or litigation?
3. **Platform:** Which four databases are in scope, do test copies exist, and which goes first?
4. **Legal and Platform:** How are backups, replicas and third-party recipients handled?

## Entries for `decisions.md`

| Type | Decision |
|---|---|
| DESIGN | Risk-first slicing; one feature-level Program Design diagram |
| DESIGN | Unclassified records are held by default |
| DESIGN | Due date is the earlier of 30 days or one calendar month |
| SCOPE | Add S2.2 and S2.3, pending discovery approvers |
| SCOPE | Defer erasure at hold expiry |
| CONSTRAINT | Step 4a trigger table and exclusions, pending human confirmation |

## Pipeline state
**Not written.** Apply this feature fragment when saving:

```json
{
  "slug": "customer-data-rights-retention",
  "stage": "definition",
  "health": "green",
  "updatedAt": "[set at write time]",
  "slicingStrategy": "risk-first",
  "epics": [
    {
      "slug": "e1-retention-classification",
      "name": "Determine what can be erased",
      "status": "not-started",
      "stories": [
        { "slug": "s1-1-retention-rules", "name": "Maintain approved retention rules", "stage": "definition", "health": "green" },
        { "slug": "s1-2-classify-records", "name": "Find and classify a customer's records", "stage": "definition", "health": "green" }
      ]
    },
    {
      "slug": "e2-intake-case-management",
      "name": "Receive and manage requests",
      "status": "not-started",
      "stories": [
        { "slug": "s2-1-web-request-form", "name": "Submit an erasure request online", "stage": "definition", "health": "green" },
        { "slug": "s2-2-staff-logged-requests", "name": "Log requests received through other channels", "stage": "definition", "health": "green" },
        { "slug": "s2-3-verify-requester", "name": "Confirm the requester's identity", "stage": "definition", "health": "green" },
        { "slug": "s2-4-deadline-queue", "name": "Manage the queue by deadline", "stage": "definition", "health": "green" },
        { "slug": "s2-5-review-approve", "name": "Review and approve a case", "stage": "definition", "health": "green" }
      ]
    },
    {
      "slug": "e3-erase-notify-evidence",
      "name": "Erase, notify and evidence",
      "status": "not-started",
      "stories": [
        { "slug": "s3-1-audit-log", "name": "Keep an audit trail for every request", "stage": "definition", "health": "green" },
        { "slug": "s3-2-erase-first-database", "name": "Erase approved records from the first database", "stage": "definition", "health": "green" },
        { "slug": "s3-3-erase-all-databases", "name": "Extend erasure to all four databases", "stage": "definition", "health": "green" },
        { "slug": "s3-4-outcome-notice", "name": "Tell the customer the outcome", "stage": "definition", "health": "green" }
      ]
    }
  ]
}
```

`green` is the skill's prescribed value for this stage; it does not mean the seven blocked stories are ready to build. When writing, also seed `guardrails[]`, fill `metrics[].contributingStories` from the coverage table using the real metric names, and append the timing record.

**Suggested learning for `workspace/learnings.md`:** Check that a discovery's regulator, legislation and section references belong to the same jurisdiction before approving it.

---

## Definition drafted: not yet saved

- **Complexity mix:** three stories at 1, five at 2, three at 3
- **Scope check:** ⚠️ two additions awaiting approval
- **NFR profile:** ⚠️ drafted, needs sign-off
- **Next:** send the legal questions now, run `/estimate` (my recommended option), then `/review` starting with S1.1 and S1.2, where a mistake would be costliest. The seven blocked stories should not pass `/definition-of-ready` without the written legal determination.