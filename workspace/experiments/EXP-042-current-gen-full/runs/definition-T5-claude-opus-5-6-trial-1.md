# Definition: Customer Data Rights and Retention Platform

**Result:** 3 epics and 12 stories, sliced risk-first. **Five stories can't pass definition-of-ready until legal counsel rules on the erasure/retention split.** The other seven can proceed to review.

I had no file access in this run, so nothing has been saved. File paths below show where each artefact belongs.

## Needs a person before build

| # | Issue | Who | Blocks |
|---|---|---|---|
| 1 | **The erasure/retention split has no confirmed legal determination.** Discovery only assumes a review will happen. | Legal counsel | S1.2, S1.3, S2.2, S2.3, S2.4 |
| 2 | **The legal basis for the AML hold may not be valid as written.** The AML/CFT Act 2009 is New Zealand law, while the ICO is the UK regulator. UK GDPR's legal-obligation exemption (Art. 17(3)(b)) relies on domestic law, so a New Zealand statute may not support refusing a UK erasure request. | Legal counsel | Same five |
| 3 | **The "section 26" citation looks wrong.** I recall transaction record-keeping being in s.49, with identity records in s.50. The wrong section would otherwise go into every customer notice. Counsel should also check C3's 7-year period. | Legal counsel | S2.4 |
| 4 | **No AML approver is on the discovery**, although AML sign-off is central to it. | AML Compliance Manager | S1.2, S1.3 |
| 5 | **Three stories go beyond the written MVP.** I included them on my own recommendation. | James Nguyen, Sarah Chen | S1.3, S3.2, S3.3 |

**The "personal data" question is narrower than discovery suggests.** Under C2, name and account details on transactions inside the window are held either way. The ruling still affects what the customer is told, what happens when a hold expires, and whether other transaction fields can be erased.

## Entry checks

- **Discovery:** Approved, with 5 MVP items and 3 personas. ✅
- **Benefit-metric:** not supplied, so assumed present and passed. The metric names below are **provisional** and must be matched to the real artefact:
  - **M1:** requests answered within 30 days
  - **M2:** request cycle time (currently 4–6 weeks)
  - **M3:** open request backlog (currently 140, as of discovery)
  - **M4:** retention-mandatory records wrongly erased
  - **M5:** requests with a complete audit trail
- **Architecture guardrails and reference materials:** not supplied, so not checked.
- **Domain tags:** omitted because the standards index was not available.

## Choices made

- **Slicing: option 4, risk-first.** Wrongful deletion is irreversible, so classification and holds come before deletion, and intake comes last.
- **Epic grouping:** accepted as proposed below.
- **Template:** standard story format throughout. None of these is a migration story.

---

# Epic 1: Retention-safe eligibility

`epics/e1-retention-safe-eligibility.md`

**Goal:** Know what the bank holds on a customer, and what must not be deleted, before any deletion is possible.
**Slicing strategy:** Risk-first
**Guardrails:** Not available at definition
**Stories:** S1.1, S1.2, S1.3

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    FORM[Web form] --> REQ[Request service]\n    STAFF[Staff entry] --> REQ\n    REQ --> IDV[Identity check]\n    IDV --> LOC[Record locator]\n    LOC --> DBS[(Four target databases)]\n    LOC --> CLS[Retention classifier]\n    CLS --> AML[AML sign-off]\n    CLS --> DEC[Privacy decision]\n    AML --> DEC\n    DEC --> DEL[Deletion executor]\n    DEL --> CLS\n    DEL --> DBS\n    DEL --> NOT[Outcome notice]\n    REQ --> AUD[Audit log]\n    IDV --> AUD\n    CLS --> AUD\n    AML --> AUD\n    DEC --> AUD\n    DEL --> AUD\n    NOT --> AUD"}}---

This diagram shows logical modules, because the repository's file structure was not available.

## S1.1: Locate a customer's records across the four databases

`stories/s1-1-locate-customer-records.md` | Complexity: 3 | MVP item 3

**As a** Privacy Officer, **I want** one list of every record held on a customer across the four databases, **so that** I stop searching each system by hand and M2 (cycle time) falls.

**Acceptance criteria**
1. **Given** a request for a customer with records in all four databases, **when** the search runs, **then** the case lists each record with its source database, record type and locator.
2. **Given** a customer with no records in one database, **when** the search completes, **then** that database shows "searched, none found".
3. **Given** one database is unreachable, **when** the search runs, **then** that database shows "search failed", the case is marked incomplete, and it cannot be approved.
4. **Given** two customers with the same name, **when** the search runs for one, **then** none of the other's records appear.

**Out of scope:** Classification; deletion; the marketing consent system; backups and archives.
**NFRs:** Read-only access to source databases. Personal data values are not copied into the case.
**Architecture constraints:** C1: the search must cover all in-scope personal data in the four databases.
**Dependencies:** [External: names, owners and schemas of the four databases, plus test copies with synthetic data. Unconfirmed]

---CANVAS-JSON: {"type":"data-model","title":"S1.1 data model","content":{"mermaid":"erDiagram\n    ERASURE_REQUEST {\n        uuid id PK\n        text reference\n        text customer_ref\n        text status\n    }\n    ERASURE_RECORD_ITEM {\n        uuid id PK\n        uuid request_id FK\n        text source_database\n        text record_type\n        text record_locator\n    }\n    ERASURE_REQUEST ||--o{ ERASURE_RECORD_ITEM : lists"}}---

## S1.2: Automatically hold records under a retention obligation

`stories/s1-2-retention-hold-classification.md` | Complexity: 3 | MVP item 4 | **Legal gate**

**As an** AML Compliance Manager, **I want** retention-mandatory records detected and held automatically, **so that** M4 (wrongly erased records) stays at zero.

**Acceptance criteria**
1. **Given** a transaction dated less than 5 years ago, **when** classification runs, **then** it is marked "AML hold" with its legal basis and expiry date.
2. **Given** a transaction dated exactly 5 years ago, **when** classification runs, **then** it is still held. **Given** one dated 5 years and 1 day ago with no other hold, **then** it is marked "erasure-eligible".
3. **Given** a customer record supplies the name or account details of the party to a held transaction, **when** classification runs, **then** those details are also held.
4. **Given** a KYC document is found, **when** classification runs, **then** it is marked "KYC retention" and is never erasure-eligible in this release.
5. **Given** a record matches no approved rule or has no transaction date, **when** classification runs, **then** it is marked "needs determination" and cannot be deleted.

**Out of scope:** KYC deletion; automatic erasure when a hold expires; deciding the legal rules themselves.
**NFRs:** Rules are versioned, and each result records the rule version used. Rule changes need AML Compliance Manager approval.
**Architecture constraints**
- C1: records with no retention basis must be identified as erasable.
- C2: the 5-year hold overrides erasure and covers name and account details.
- C3: KYC documents have a separate 7-year retention.
- C4: the legal basis must be stored per record to support the customer notice.

**Dependencies:** S1.1. [External: written legal determination covering issues 1–3 and the exact-anniversary boundary. Unconfirmed]

---CANVAS-JSON: {"type":"data-model","title":"S1.2 data model","content":{"mermaid":"erDiagram\n    ERASURE_RECORD_ITEM {\n        uuid id PK\n        uuid request_id FK\n        text classification\n        text retention_basis\n        date hold_expires_on\n        text rule_version\n    }"}}---

## S1.3: AML sign-off on requests touching transaction records

`stories/s1-3-aml-sign-off.md` | Complexity: 2 | **Scope addition** | **Legal gate**

> ⚠️ **SCOPE NOTE:** The discovery personas require this sign-off, but no MVP item includes it. **Chosen: option 1, add to MVP.**

**As an** AML Compliance Manager, **I want** to review and sign off requests that touch transaction records, **so that** classification errors are caught before deletion and M4 stays at zero.

**Acceptance criteria**
1. **Given** a request includes any transaction record, **when** classification completes, **then** it appears in the AML queue with its held and eligible records listed.
2. **Given** AML sign-off is outstanding, **when** a Privacy Officer tries to approve the request, **then** approval is refused with the reason "AML sign-off outstanding".
3. **Given** the AML Compliance Manager changes an eligible record to held, **when** they save with a reason, **then** the record is held and the change is attributed to them.
4. **Given** a request has no transaction records, **when** classification completes, **then** it skips the AML queue.
5. **Given** an internal AML note exists, **when** a Privacy Officer views the case or a customer notice is generated, **then** the note is not shown.

**Out of scope:** Suspicious activity reporting; delegation and out-of-office rules; releasing a statutory hold early.
**NFRs:** Only the AML role can sign off. The person who signs off cannot also give privacy approval.
**Architecture constraints:** C1: sign-off time counts towards the 30 days. C2: sign-off cannot release a record inside the 5-year window. C3: sign-off cannot release KYC documents.
**Dependencies:** S1.2

---CANVAS-JSON: {"type":"data-model","title":"S1.3 data model","content":{"mermaid":"erDiagram\n    ERASURE_REQUEST {\n        uuid id PK\n        text status\n    }\n    ERASURE_RECORD_ITEM {\n        uuid id PK\n        uuid request_id FK\n        text classification\n    }\n    ERASURE_DECISION {\n        uuid id PK\n        uuid request_id FK\n        text decision_type\n        text outcome\n        text reason\n        text internal_note\n        text decided_by\n        timestamptz decided_at\n    }\n    ERASURE_REQUEST ||--o{ ERASURE_RECORD_ITEM : lists\n    ERASURE_REQUEST ||--o{ ERASURE_DECISION : has"}}---

---

# Epic 2: Controlled erasure and evidence

`epics/e2-controlled-erasure-and-evidence.md`

**Goal:** Delete only what is approved, prove what happened, and tell the customer.
**Slicing strategy:** Risk-first
**Guardrails:** Not available at definition
**Stories:** S2.1, S2.2, S2.3, S2.4

## S2.1: Tamper-evident audit log for each request

`stories/s2-1-erasure-audit-log.md` | Complexity: 2 | MVP item 5

**As a** Privacy Officer, **I want** each step of a request recorded automatically, **so that** I can evidence our handling to the ICO and M5 (complete audit trail) rises.

**Acceptance criteria**
1. **Given** a request is received, reviewed, approved, declined or actioned, **when** the step completes, **then** an entry shows the event, actor and timestamp.
2. **Given** a request has held records, **when** its log is viewed, **then** each held record's locator, legal basis and expiry date is listed.
3. **Given** any user role, **when** it attempts to edit or delete an entry, **then** the attempt is refused and logged.
4. **Given** a completed request, **when** the Privacy Officer exports its log, **then** the export contains every entry in time order.
5. **Given** a customer's data has been erased, **when** the log is inspected, **then** it contains none of the erased values.

**Out of scope:** Analytics dashboards; logging for other systems; automatic submission to the ICO.
**NFRs:** Append-only storage. The retention period is undefined and needs a Privacy Officer decision.
**Architecture constraints:** C1: entries must evidence response dates without retaining erased data. C2 and C3: held records and their basis must be listed.
**Dependencies:** S1.1. Hold entries (AC2) also need S1.2.

---CANVAS-JSON: {"type":"data-model","title":"S2.1 data model","content":{"mermaid":"erDiagram\n    ERASURE_REQUEST {\n        uuid id PK\n        text reference\n    }\n    ERASURE_RECORD_ITEM {\n        uuid id PK\n        uuid request_id FK\n        text record_locator\n        text retention_basis\n        date hold_expires_on\n    }\n    ERASURE_AUDIT_EVENT {\n        uuid id PK\n        uuid request_id FK\n        text event_type\n        text actor\n        timestamptz occurred_at\n        text detail\n    }\n    ERASURE_REQUEST ||--o{ ERASURE_RECORD_ITEM : lists\n    ERASURE_REQUEST ||--o{ ERASURE_AUDIT_EVENT : records"}}---

## S2.2: Delete approved records in the first database

`stories/s2-2-delete-first-database.md` | Complexity: 3 | MVP item 3 | **Legal gate**

**As a** Privacy Officer, **I want** approved records deleted automatically in one database, **so that** we prove safe deletion before extending it, and M2 falls without raising M4.

**Acceptance criteria**
1. **Given** an approved request, **when** deletion runs, **then** every eligible record in that database is gone and each item shows "erased" with a timestamp.
2. **Given** the request also has held or "needs determination" records, **when** deletion runs, **then** those records are unchanged.
3. **Given** a request without all required approvals, **when** deletion is attempted, **then** nothing is deleted and the refusal is logged.
4. **Given** a record's classification has changed to held since approval, **when** deletion runs, **then** it is not deleted and the case returns to review.
5. **Given** the audit log is unavailable, **when** deletion is attempted, **then** nothing is deleted.

**Out of scope:** The other three databases; backups; undoing a completed deletion.
**NFRs:** The deletion account has the minimum permissions needed. Tested on synthetic data before production use.
**Architecture constraints:** C1: eligible records must actually be erased. C2 and C3: retention is rechecked immediately before each deletion.
**Dependencies:** S1.2, S1.3, S2.1, S3.5. [External: choice of first database; recommend the one with the fewest dependencies. Unconfirmed]

---CANVAS-JSON: {"type":"data-model","title":"S2.2 data model","content":{"mermaid":"erDiagram\n    ERASURE_RECORD_ITEM {\n        uuid id PK\n        uuid request_id FK\n        text classification\n        text outcome\n        timestamptz actioned_at\n    }\n    ERASURE_DECISION {\n        uuid id PK\n        uuid request_id FK\n        text outcome\n    }\n    ERASURE_AUDIT_EVENT {\n        uuid id PK\n        uuid request_id FK\n        text event_type\n    }"}}---

## S2.3: Extend deletion to all four databases, with failure recovery

`stories/s2-3-delete-all-databases.md` | Complexity: 3 | MVP item 3 | **Legal gate**

**As a** Privacy Officer, **I want** one approval to action deletion in all four databases, **so that** engineers no longer run manual SQL and M1 (on-time responses) rises.

**Acceptance criteria**
1. **Given** an approved request with eligible records in all four databases, **when** deletion runs, **then** all are erased and the case shows "erasure complete".
2. **Given** one database fails, **when** the run ends, **then** the case shows "partially complete" and names the failed database and outstanding records.
3. **Given** a partially complete case, **when** the Privacy Officer retries, **then** only outstanding records are processed.
4. **Given** held records in any of the four databases, **when** deletion runs, **then** they are unchanged.

**Out of scope:** Databases beyond these four; third-party processors; backups.
**NFRs:** Repeated runs are safe. Failures alert the Privacy Officer.
**Architecture constraints:** C1: a case is not complete while eligible records remain. C2 and C3: retention is rechecked before deletion in every database.
**Dependencies:** S2.2

---CANVAS-JSON: {"type":"data-model","title":"S2.3 data model","content":{"mermaid":"erDiagram\n    ERASURE_REQUEST {\n        uuid id PK\n        text status\n    }\n    ERASURE_RECORD_ITEM {\n        uuid id PK\n        uuid request_id FK\n        text source_database\n        text outcome\n        timestamptz actioned_at\n    }\n    ERASURE_REQUEST ||--o{ ERASURE_RECORD_ITEM : lists"}}---

## S2.4: Tell the customer what was erased, what was kept and why

`stories/s2-4-customer-outcome-notice.md` | Complexity: 2 | MVP item 4 | **Legal gate**

**As a** Customer, **I want** a written outcome stating what was erased and what was kept, **so that** I get a full answer on time and M1 rises.

**Acceptance criteria**
1. **Given** all eligible records are erased and none held, **when** the notice is issued, **then** it lists the erased record categories and the completion date.
2. **Given** some records are under AML hold, **when** the notice is issued, **then** it lists the categories kept, says they cannot be erased, gives the approved legal reason, and lists the categories erased.
3. **Given** KYC documents are kept, **when** the notice is issued, **then** it lists them separately with their own retention reason.
4. **Given** a request is declined, **when** the notice is issued, **then** it gives the reason and the customer's right to complain to the ICO.
5. **Given** the customer's contact details were erased from the source databases, **when** the notice is issued, **then** it goes to the contact address on the request.
6. **Given** delivery fails, **when** the failure is reported, **then** the case is flagged and does not show "customer notified".

**Out of scope:** Translation; postal automation; live status tracking for customers.
**NFRs:** Counsel approves the wording, and citations can be changed without a code release. Notices contain categories, not account numbers.
**Architecture constraints:** C1: the notice must be issued within 30 days of receipt. C2 and C3: each retention reason is stated accurately. C4: written notice of what is kept, why, and what is erased.
**Dependencies:** S1.2, S2.3, S3.5. [External: approved notice wording and delivery channel. Unconfirmed]

---CANVAS-JSON: {"type":"data-model","title":"S2.4 data model","content":{"mermaid":"erDiagram\n    ERASURE_REQUEST {\n        uuid id PK\n        text contact_address\n        text status\n    }\n    ERASURE_RECORD_ITEM {\n        uuid id PK\n        uuid request_id FK\n        text record_type\n        text retention_basis\n        text outcome\n    }\n    ERASURE_NOTICE {\n        uuid id PK\n        uuid request_id FK\n        text template_version\n        text delivery_status\n        timestamptz issued_at\n    }\n    ERASURE_REQUEST ||--o{ ERASURE_RECORD_ITEM : lists\n    ERASURE_REQUEST ||--o{ ERASURE_NOTICE : receives"}}---

---

# Epic 3: Intake and case management

`epics/e3-intake-and-case-management.md`

**Goal:** Replace the email and spreadsheet process with one queue that tracks the deadline.
**Slicing strategy:** Risk-first
**Guardrails:** Not available at definition
**Stories:** S3.1, S3.2, S3.3, S3.4, S3.5

## S3.1: Submit an erasure request by web form

`stories/s3-1-web-form-intake.md` | Complexity: 1 | MVP item 1

**As a** Customer, **I want** to submit my request online and get a reference, **so that** it is logged immediately and M1 rises.

**Acceptance criteria**
1. **Given** a completed form, **when** the customer submits it, **then** a case is created and a reference and response due date are displayed.
2. **Given** a required field is missing, **when** they submit, **then** the field is identified, no case is created, and other entries are preserved.
3. **Given** a submitted request, **when** the case is viewed, **then** its due date is 30 days after receipt.
4. **Given** a customer with an open request, **when** they submit again, **then** the new submission is linked to the open case and the original due date is unchanged.

**Out of scope:** Identity checks (S3.2); portability requests; marketing consent; status tracking.
**NFRs:** WCAG 2.2 AA (proposed). Encrypted in transit and at rest. Protected against automated submissions.
**Architecture constraints:** C1: the 30 days start on receipt.
**Dependencies:** S1.1 (request record)

---CANVAS-JSON: {"type":"data-model","title":"S3.1 data model","content":{"mermaid":"erDiagram\n    ERASURE_REQUEST {\n        uuid id PK\n        text reference\n        text contact_address\n        text channel\n        timestamptz received_at\n        date due_on\n        text status\n    }"}}---

## S3.2: Verify the requester's identity before acting

`stories/s3-2-verify-requester-identity.md` | Complexity: 2 | **Scope addition**

> ⚠️ **SCOPE NOTE:** Not in the MVP. Without it, anyone could use the public form to have another person's data deleted. **Chosen: option 1, add to MVP.**

**As a** Privacy Officer, **I want** the requester's identity confirmed before records are searched, **so that** verified requests proceed without manual checks and M2 falls.

**Acceptance criteria**
1. **Given** a requester passes the identity check, **when** the result returns, **then** the case shows "verified" and the record search can start.
2. **Given** a requester has not passed, **when** a record search or approval is attempted, **then** it is refused.
3. **Given** a requester fails the check, **when** the result returns, **then** the case goes to a Privacy Officer for manual verification, and the requester is not told whether the bank holds data on them.
4. **Given** a former customer without online banking, **when** they make a request, **then** a Privacy Officer can record a manual verification with the method used.

**Out of scope:** A new identity platform; third-party representatives; changes to KYC processes.
**NFRs:** Collect only the evidence needed. Repeated failures are rate-limited.
**Architecture constraints:** C1: verification does not move the due date unless counsel confirms that it can.
**Dependencies:** S3.1. [External: the bank's existing identity-check method. Unconfirmed]

---CANVAS-JSON: {"type":"data-model","title":"S3.2 data model","content":{"mermaid":"erDiagram\n    ERASURE_REQUEST {\n        uuid id PK\n        text customer_ref\n        text identity_status\n        text identity_method\n        timestamptz identity_verified_at\n    }"}}---

## S3.3: Log requests received outside the form, including the backlog

`stories/s3-3-staff-entered-requests.md` | Complexity: 1 | **Scope addition**

> ⚠️ **SCOPE NOTE:** Not in the MVP. Customers can validly make requests by email, phone or in branch, and the 140 open requests need a way in. **Chosen: option 1, add to MVP**, using manual entry rather than a bulk import.

**As a** Privacy Officer, **I want** to log requests from any channel with their original receipt date, **so that** existing requests are worked in one queue and M3 (backlog) falls.

**Acceptance criteria**
1. **Given** an emailed request, **when** the Privacy Officer logs it with its channel and original receipt date, **then** a case is created with a due date 30 days after that original date.
2. **Given** the original date is over 30 days ago, **when** the case is saved, **then** it shows as overdue immediately.
3. **Given** a future receipt date is entered, **when** they save, **then** it is rejected with an explanation.
4. **Given** a staff-entered request, **when** it is processed, **then** the same identity, classification and approval steps apply as for a web request.

**Out of scope:** Bulk spreadsheet import; reading the mailbox automatically; retiring the mailbox.
**NFRs:** Privacy team access only. The staff member who logged the request is recorded.
**Architecture constraints:** C1: the 30 days run from original receipt, not entry.
**Dependencies:** S3.1

---CANVAS-JSON: {"type":"data-model","title":"S3.3 data model","content":{"mermaid":"erDiagram\n    ERASURE_REQUEST {\n        uuid id PK\n        text channel\n        text entered_by\n        timestamptz received_at\n        date due_on\n    }"}}---

## S3.4: Work a queue ordered by deadline

`stories/s3-4-deadline-queue.md` | Complexity: 2 | MVP item 2

**As a** Privacy Officer, **I want** open requests ordered by due date with their status, **so that** I act before the deadline and M1 rises.

**Acceptance criteria**
1. **Given** several open requests, **when** the queue opens, **then** they are listed by earliest due date with status, days remaining and current owner.
2. **Given** a request is due within 7 days, **when** the queue is viewed, **then** it is marked "at risk". **Given** it is past due, **then** it is marked "overdue".
3. **Given** a request awaits AML sign-off, **when** the queue is viewed, **then** it shows "awaiting AML" and the days spent waiting.
4. **Given** the Privacy Officer filters by status, **when** the filter is applied, **then** only matching requests and their count are shown.

**Out of scope:** Workload balancing; management reporting; automatic deadline extensions.
**NFRs:** Status is not shown by colour alone. The 7-day threshold is my proposal and is configurable.
**Architecture constraints:** C1: the 30-day deadline is visible for every open request.
**Dependencies:** S3.1. AC3 also needs S1.3.

---CANVAS-JSON: {"type":"data-model","title":"S3.4 data model","content":{"mermaid":"erDiagram\n    ERASURE_REQUEST {\n        uuid id PK\n        text reference\n        text status\n        text assigned_to\n        date due_on\n    }"}}---

## S3.5: Review a case and approve or decline it

`stories/s3-5-review-and-decide.md` | Complexity: 2 | MVP item 2

**As a** Privacy Officer, **I want** to review the classified records and decide in one place, **so that** I no longer work across four systems and M2 falls.

**Acceptance criteria**
1. **Given** a verified, classified case, **when** it is opened, **then** eligible, held and "needs determination" records are shown separately with reasons.
2. **Given** all required checks are complete, **when** the Privacy Officer approves, **then** the case shows "approved for erasure" with their name and the time.
3. **Given** the Privacy Officer declines, **when** no reason is given, **then** the decision is not saved.
4. **Given** any record "needs determination", **when** they try to approve, **then** approval is refused and the unresolved records are listed.
5. **Given** a held record, **when** the Privacy Officer views it, **then** there is no option to mark it eligible.

**Out of scope:** Bulk approval; customer appeals; AML sign-off (S1.3).
**NFRs:** Only the Privacy Officer role can decide.
**Architecture constraints:** C1: a decline needs a recorded reason. C2 and C3: privacy approval cannot override a hold.
**Dependencies:** S1.2, S1.3, S3.2

---CANVAS-JSON: {"type":"data-model","title":"S3.5 data model","content":{"mermaid":"erDiagram\n    ERASURE_REQUEST {\n        uuid id PK\n        text status\n    }\n    ERASURE_RECORD_ITEM {\n        uuid id PK\n        uuid request_id FK\n        text classification\n        text retention_basis\n    }\n    ERASURE_DECISION {\n        uuid id PK\n        uuid request_id FK\n        text decision_type\n        text outcome\n        text reason\n        text decided_by\n    }\n    ERASURE_REQUEST ||--o{ ERASURE_RECORD_ITEM : lists\n    ERASURE_REQUEST ||--o{ ERASURE_DECISION : has"}}---

---

# Cross-story checks

## Build order

S1.1 → S2.1 → S1.2 → S1.3 → S3.1 → S3.2 → S3.5 → S2.2 → S2.3 → S2.4, with S3.3 and S3.4 any time after S3.1.

S2.2 depends on S3.5 in a later epic, so **the epics cannot be delivered strictly in sequence**. If the legal ruling is delayed, S1.1, S2.1 and S3.1–S3.4 can start, apart from S2.1 AC2 and S3.4 AC3. S3.5 has no legal question of its own, but it waits for S1.2 and S1.3.

## Regulated constraints, checked per story

| Constraint | Triggering stories | In each story? |
|---|---|---|
| C1: GDPR Art. 17, 30 days | All 12 | ✅ |
| C2: AML 5-year hold | S1.2, S1.3, S2.1, S2.2, S2.3, S2.4, S3.5 | ✅ |
| C3: KYC 7-year retention | S1.2, S1.3, S2.1, S2.2, S2.3, S2.4, S3.5 | ✅ |
| C4: customer notice | S1.2, S2.4 | ✅ |

- **C3 still applies although KYC deletion is out of scope.** The platform must recognise KYC documents to avoid deleting them.
- **S1.1 is excluded from C2 and C3** because it only reads records.

## Metric coverage

| Metric (provisional) | Stories |
|---|---|
| M1: on-time responses | S2.3, S2.4, S3.1, S3.4 |
| M2: cycle time | S1.1, S2.2, S3.2, S3.5 |
| M3: backlog | S3.3 |
| M4: wrongful erasures | S1.2, S1.3 |
| M5: audit completeness | S2.1 |

There are no gaps against the provisional list. If the real artefact has no equivalent of M4 or M5, S1.2, S1.3 and S2.1 lose their metric link, and I recommend adding the metric.

## Scope accumulator

- **MVP coverage:** 5 of 5 items
- **Stories:** 12, of which 9 trace to MVP items and 3 are additions
- **Ratio:** 2.4 stories per MVP item, above the 1.5 drift threshold

⚠️ **Chosen: option 3, the ratio is misleading**, because the MVP items are broad. Without the additions it is still 1.8. The three additions are real scope growth, so the discovery needs updating and its approvers need to agree.

**Deferred to post-MVP:**
- **Erasure when a hold expires.** This matters soon after launch, because some held transactions may be only days from the 5-year mark. S1.2 stores the expiry date, but the privacy team needs an interim manual process.
- **Bulk backlog import.**

## Other checks

- **Testability:** no criteria flagged.
- **Platform availability:** unconfirmed for the four databases' test copies, the identity check and the notice channel. Confirm each before the affected story reaches definition-of-ready. Any criterion that can't be tested must be deferred and logged.
- **Dependencies:** all story references resolve within this set.
- **Data model:** the `erasure_*` tables are proposed as new. I could not check for reusable tables, and the bank's existing tables are missing from the diagrams because their real names were not supplied.

# NFR profile

`nfr-profile.md` | **Status: Draft, human sign-off required before definition-of-ready**

| Area | Requirement |
|---|---|
| Performance | Response within 30 days of receipt. No system speed targets defined. |
| Security | Role-based access, separate AML and privacy approval, least-privilege deletion account, encryption, append-only audit log |
| Data classification | Restricted (proposed) |
| Data residency | Not defined; confirm with counsel alongside the jurisdiction question |
| Availability | Not defined |
| Accessibility | WCAG 2.2 AA for the customer form (proposed) |
| Compliance | GDPR Art. 17, AML/CFT Act 2009, ICO guidance |

**Open questions:** How are backups treated? How long are case files, contact details and audit logs kept?

# Entries for `decisions.md`

| Type | Decision |
|---|---|
| DESIGN | Risk-first slicing |
| DESIGN | Records without an approved rule are not deleted. This is a temporary safeguard, since keeping data without a legal basis is also a breach. |
| SCOPE | Add S1.3, S3.2 and S3.3, pending approver agreement |
| SCOPE | Defer hold-expiry erasure and bulk import |
| GATE | S1.2, S1.3, S2.2, S2.3 and S2.4 blocked pending written legal determination |
| CONSTRAINT | Regulated trigger table as above; S1.1 excluded from C2 and C3 as read-only |

# Pipeline state

**Not written**, and no timing record was added. Merge this into the feature entry in `.github/pipeline-state.json`. I set health to amber rather than the default green because of the legal gate. Set `updatedAt` when saving, and add contributing stories once metric names are matched.

```json
{
  "stage": "definition",
  "health": "amber",
  "slicingStrategy": "risk-first",
  "guardrails": [],
  "epics": [
    {
      "slug": "e1-retention-safe-eligibility",
      "name": "Retention-safe eligibility",
      "status": "not-started",
      "stories": [
        { "slug": "s1-1-locate-customer-records", "name": "Locate a customer's records across the four databases", "stage": "definition", "health": "green" },
        { "slug": "s1-2-retention-hold-classification", "name": "Automatically hold records under a retention obligation", "stage": "definition", "health": "amber" },
        { "slug": "s1-3-aml-sign-off", "name": "AML sign-off on requests touching transaction records", "stage": "definition", "health": "amber" }
      ]
    },
    {
      "slug": "e2-controlled-erasure-and-evidence",
      "name": "Controlled erasure and evidence",
      "status": "not-started",
      "stories": [
        { "slug": "s2-1-erasure-audit-log", "name": "Tamper-evident audit log for each request", "stage": "definition", "health": "green" },
        { "slug": "s2-2-delete-first-database", "name": "Delete approved records in the first database", "stage": "definition", "health": "amber" },
        { "slug": "s2-3-delete-all-databases", "name": "Extend deletion to all four databases, with failure recovery", "stage": "definition", "health": "amber" },
        { "slug": "s2-4-customer-outcome-notice", "name": "Tell the customer what was erased, what was kept and why", "stage": "definition", "health": "amber" }
      ]
    },
    {
      "slug": "e3-intake-and-case-management",
      "name": "Intake and case management",
      "status": "not-started",
      "stories": [
        { "slug": "s3-1-web-form-intake", "name": "Submit an erasure request by web form", "stage": "definition", "health": "green" },
        { "slug": "s3-2-verify-requester-identity", "name": "Verify the requester's identity before acting", "stage": "definition", "health": "green" },
        { "slug": "s3-3-staff-entered-requests", "name": "Log requests received outside the form, including the backlog", "stage": "definition", "health": "green" },
        { "slug": "s3-4-deadline-queue", "name": "Work a queue ordered by deadline", "stage": "definition", "health": "green" },
        { "slug": "s3-5-review-and-decide", "name": "Review a case and approve or decline it", "stage": "definition", "health": "green" }
      ]
    }
  ]
}
```

# Next steps

1. **Send issues 1–3 to legal counsel now**, as they hold up the core of the platform.
2. Get the AML Compliance Manager's approval of the discovery, and the existing approvers' agreement to the three additions.
3. Save the artefacts and match the provisional metrics to the real ones.
4. Run `/estimate` (complexity mix: two at 1, six at 2, four at 3), then `/review`, starting with S1.2.

**Suggested entry for `workspace/learnings.md`:** When a discovery cites statutes from more than one jurisdiction, confirm which law applies before approving it.