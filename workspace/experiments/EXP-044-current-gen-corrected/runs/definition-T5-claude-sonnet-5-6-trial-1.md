# Definition: Customer Data Rights and Retention Platform

**The stories are drafted, but implementation should not start yet.** Nothing here has been written to disk.

## Resolve these first

1. **Legal review is not evidenced.** The discovery assumes counsel reviews the C1/C2 conflict before implementation. Story 1.1 captures this and blocks the deletion stories.
2. **The C2 citation looks wrong.** "AML/CFT Act 2009" is the title of a New Zealand Act, but this is an ICO-regulated bank. The UK instrument I would expect is the Money Laundering Regulations 2017 (reg. 40). C3's separate 7-year KYC period also needs checking. C4 would put the citation into customer letters, so counsel must confirm the law, the periods and when each period starts.
3. **The HIGH-risk assumption is framed in a way counsel should test.** An account number linked to a customer is very likely personal data. GDPR Art. 17(3)(b) already excepts data needed to meet a legal obligation, so such records can be personal data and still not be erasable.
4. **Two necessary items are missing from the MVP:** verifying the requester's identity, and handling the 140 backlog requests. I have included both, pending approval.
5. **Metric names are provisional.** The benefit-metric artefact was not included, so M1–M4 below are placeholders to reconcile with it.

## Choices made

| Question | Choice |
|---|---|
| Proceed with full scope? | Yes |
| Architecture guardrails | Not available to read, so no guardrail check was done |
| Slicing strategy | **4, risk-first**: deletion is irreversible, and retention classification is the biggest unknown |
| Epic structure | Two epics (5 and 6 stories) |
| Scope additions | Option 1, add to MVP (needs James Nguyen's approval) |
| Backlog story format | Option 1, `migration-story.md` |

**Provisional metrics**
- **M1:** requests answered within 30 days
- **M2:** elapsed time and manual effort per request
- **M3:** zero retention-mandatory records deleted
- **M4:** requests with a complete audit trail

**Constraint labels used in every story**
- **C1:** GDPR Art. 17 erasure; respond within 30 days
- **C2:** transaction records are retained for 5 years, overriding erasure
- **C3:** KYC records are retained for 7 years; no KYC deletion in the MVP
- **C4:** written notice of what is held, why, and what is erased

---

## Epic 1: Retention-safe deletion
`epics/retention-safe-deletion.md`

**Goal:** Eligible records are deleted across four databases, retained records are never touched, and every action is evidenced.
**Slicing strategy:** Risk-first.
**Guardrails:** Not available.

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    FORM[intake form] --> VERIFY[identity verification]\n    VERIFY --> CASE[case service]\n    BACKLOG[backlog import] --> CASE\n    CASE --> RET[retention classifier]\n    CASE --> EXEC[erasure executor]\n    EXEC --> RET\n    EXEC --> ADAPT[four database adapters]\n    CASE --> NOTIFY[outcome notifier]\n    CASE --> AUDIT[audit log]\n    EXEC --> AUDIT\n    NOTIFY --> AUDIT"}}---

### 1.1 `record-classification-determination`
**As an** AML Compliance Manager, **I want** a legally approved classification of every record type in the four databases, **so that** deletion rules protect M3.

**Acceptance criteria**
- **AC1:** Given the four target databases, when the inventory is complete, then every table holding customer data is listed with one classification: erasure-eligible, retention-mandatory or out of scope.
- **AC2:** Given a retention-mandatory entry, when it is reviewed, then it states the legal provision, the period and the event that starts the period.
- **AC3:** Given the completed classification, when counsel signs it off, then the signature and date are recorded, including decisions on the C2 citation, the C3 period and account identifiers in transaction records.

**Out of scope:** writing deletion code; marketing consent data.
**Architecture Constraints:** None triggered (documentation and legal determination only). This story settles C1–C4.
**NFRs:** The classification is version-controlled.
**Dependencies:** [External: legal counsel determination; not yet confirmed]
**Complexity:** 3

### 1.2 `aml-retention-hold-detection`
**As an** AML Compliance Manager, **I want** each of a customer's records classified as eligible or held, **so that** no retention-mandatory record is deleted (M3).

**Acceptance criteria**
- **AC1:** Given a transaction record dated less than 5 years ago, when the case is classified, then the record is marked held, with the legal reason and the hold expiry date.
- **AC2:** Given a transaction record older than the approved period with no other hold, when the case is classified, then it is marked erasure-eligible.
- **AC3:** Given a record dated exactly on the fifth anniversary, when classified, then it is marked held.
- **AC4:** Given a record with a missing date or an unclassified record type, when classified, then it is marked held and flagged for manual review.
- **AC5:** Given a KYC document, when classified, then it is marked held under C3.

**Out of scope:** deleting records; automatically deleting held records when their hold expires.
**Architecture Constraints:**
- C1: eligible records must be identified in time to meet the response deadline.
- C2: in-window transaction records are always held.
- C3: KYC records are always held.
- C4: every held record carries a reason usable in the customer notice.
- Retention periods and reason text are configuration approved under 1.1.

**NFRs:** Classification is repeatable for the same data and evaluation date.
**Dependencies:** `record-classification-determination`
**Complexity:** 3

### 1.3 `erasure-audit-log`
**As a** Privacy Officer, **I want** a tamper-evident history of each request, **so that** I can evidence its handling to the ICO (M4).

**Acceptance criteria**
- **AC1:** Given a request is received, reviewed, approved, actioned or declined, when the event occurs, then an entry records the actor, timestamp, case reference and event type.
- **AC2:** Given a case with held records, when its history is viewed, then each held record is listed by reference and hold reason.
- **AC3:** Given an existing entry, when any application role attempts to edit or delete it, then the attempt is rejected.
- **AC4:** Given an audit write fails, when a deletion is about to run, then the deletion does not run.

**Out of scope:** regulatory reporting dashboards; audit of non-erasure privacy requests.
**Architecture Constraints:**
- C1: receipt and response timestamps evidence the 30-day window.
- C2 and C3: held records are listed, and the log supports no deletion of them.
- C4: the log records what was held, why, and what was erased.
- Entries store record references, not erased personal values.

**NFRs:** Append-only and access-controlled. The log's own retention period needs a legal decision.
**Dependencies:** `record-classification-determination`
**Complexity:** 2

---CANVAS-JSON: {"type":"data-model","title":"Data model (proposed): audit log","content":{"mermaid":"erDiagram\n    AUDIT_EVENT {\n        uuid id PK\n        uuid request_id FK\n        text actor\n        text event_type\n        timestamptz occurred_at\n    }"}}---

### 1.4 `erasure-execution`
**As a** Privacy Officer, **I want** approved eligible records deleted across all four databases, **so that** engineers no longer run manual SQL (M2, M1).

**Acceptance criteria**
- **AC1:** Given an approved case, when execution runs, then every approved eligible record in all four databases is deleted and each result is recorded.
- **AC2:** Given a case containing held records, when execution runs, then those records are unchanged.
- **AC3:** Given a record that has become held since approval, when execution runs, then it is not deleted and the case is flagged.
- **AC4:** Given an unapproved case, or one that needs AML sign-off and lacks it, when execution is requested, then it is refused.

**Out of scope:** backups and downstream copies (see open items); KYC and marketing consent data.
**Architecture Constraints:**
- C1: execution supports completion within 30 days.
- C2: retention is re-checked immediately before deletion.
- C3: no deletion path reaches KYC documents.
- C4: per-record results are the source for the customer notice.

**NFRs:** Least-privilege deletion credentials. ACs are verified in non-production copies of the four databases, whose availability is unconfirmed.
**Dependencies:** `record-classification-determination`, `aml-retention-hold-detection`, `erasure-audit-log`. It can be tested with a fixture approval before 2.4 exists.
**Complexity:** 3

### 1.5 `erasure-failure-recovery`
**As a** Privacy Officer, **I want** partial failures shown and safely retried, **so that** no case is reported complete while data remains (M1, M4).

**Acceptance criteria**
- **AC1:** Given one database is unavailable, when execution runs, then the case shows "partially executed" and names the outstanding database.
- **AC2:** Given a partially executed case, when it is retried, then only outstanding eligible records are processed, after a fresh retention check.
- **AC3:** Given a partially executed case, when completion or notification is attempted, then it is blocked.

**Out of scope:** restoring deleted records; monitoring of database health.
**Architecture Constraints:**
- C1: outstanding cases keep their original deadline.
- C2: every retry repeats the retention check.
- C3: retries never reach KYC documents.

**NFRs:** Retries are idempotent.
**Dependencies:** `erasure-execution`
**Complexity:** 2

---

## Epic 2: Request handling and customer outcome
`epics/request-handling-and-outcome.md`

**Goal:** Requests move from verified intake to a written outcome within the deadline.
**Slicing strategy:** Risk-first. These stories follow the deletion core.

### 2.1 `erasure-request-web-form`
**As a** Customer, **I want** to submit an erasure request online, **so that** it is logged and its deadline starts being tracked at once (M1).

**Acceptance criteria**
- **AC1:** Given all required fields are complete, when the customer submits, then a case is created and a reference and response due date are shown.
- **AC2:** Given a required field is missing, when the customer submits, then no case is created and the field is identified.
- **AC3:** Given an open request for the same verified customer, when another is submitted, then it is linked and flagged as a possible duplicate.

**Out of scope:** data portability requests; status tracking portal.
**Architecture Constraints:** C1: the due date is calculated from receipt. Requests arriving by email or other channels remain valid and must be enterable by staff.
**NFRs:** Server-side validation, rate limiting, encryption in transit, WCAG 2.2 AA.
**Dependencies:** `erasure-audit-log`
**Complexity:** 2

---CANVAS-JSON: {"type":"data-model","title":"Data model (proposed): erasure request","content":{"mermaid":"erDiagram\n    ERASURE_REQUEST {\n        uuid id PK\n        text customer_ref\n        text status\n        timestamptz received_at\n        date due_date\n    }\n    ERASURE_REQUEST ||--o{ AUDIT_EVENT : records"}}---

### 2.2 `requester-identity-verification`
> **Scope note:** not in the discovery MVP. Without it, an impostor could trigger irreversible deletion. Added pending approval.

**As a** Customer, **I want** my identity verified before my request is actioned, **so that** nobody else can erase my data (M3).

**Acceptance criteria**
- **AC1:** Given an unverified request, when approval is attempted, then it is refused.
- **AC2:** Given a customer passes verification, when the case is opened, then it shows the method and time of verification.
- **AC3:** Given verification fails, when the case is opened, then it shows "verification failed" and no customer records are disclosed to the requester.

**Out of scope:** building a new identity provider; re-doing KYC.
**Architecture Constraints:**
- C1: verification is prompt and the due date stays visible.
- C3: verification may read KYC data but never alters or deletes it.

**NFRs:** Reuse the bank's existing authentication where possible.
**Dependencies:** `erasure-request-web-form`
**Complexity:** 2

### 2.3 `privacy-case-queue`
**As a** Privacy Officer, **I want** one queue ordered by deadline, **so that** I can act before requests become overdue (M1).

**Acceptance criteria**
- **AC1:** Given open cases, when the queue is opened, then they are ordered by due date and show status and days remaining.
- **AC2:** Given a case has 7 or fewer days remaining, when the queue is shown, then it is marked at risk.
- **AC3:** Given a case is past its due date, when the queue is shown, then it is marked overdue.
- **AC4:** Given a user without a privacy role, when they request the queue, then access is refused.

**Out of scope:** workload allocation; custom reports.
**Architecture Constraints:** C1: days remaining are calculated from the original receipt date.
**NFRs:** Role-based access.
**Dependencies:** `erasure-request-web-form`
**Complexity:** 1

### 2.4 `case-review-and-aml-signoff`
**As an** AML Compliance Manager, **I want** to sign off cases that touch transaction records, **so that** retention is checked by a person before anything irreversible happens (M3).

**Acceptance criteria**
- **AC1:** Given a verified case, when the Privacy Officer opens it, then eligible and held records are listed separately with reasons.
- **AC2:** Given a case touching transaction records, when the Privacy Officer approves it, then it waits for AML sign-off and cannot execute.
- **AC3:** Given a case awaiting sign-off, when the AML Compliance Manager rejects it with a reason, then it returns to the Privacy Officer and nothing is deleted.
- **AC4:** Given a case with no transaction records, when the Privacy Officer approves it, then it is ready to execute.

**Out of scope:** bulk approval; manual override that releases a held record.
**Architecture Constraints:**
- C1: waiting for sign-off does not pause the deadline.
- C2: held records cannot be moved to the eligible list.
- C3: KYC records appear only as held.
- C4: a case cannot be declined, wholly or partly, without a recorded reason.

**NFRs:** Separate privacy and AML roles; one person cannot give both approvals on a case.
**Dependencies:** `aml-retention-hold-detection`, `privacy-case-queue`, `requester-identity-verification`, `erasure-audit-log`
**Complexity:** 2

---CANVAS-JSON: {"type":"data-model","title":"Data model (proposed): case records and approvals","content":{"mermaid":"erDiagram\n    ERASURE_REQUEST ||--o{ CASE_RECORD : covers\n    ERASURE_REQUEST ||--o{ APPROVAL : requires\n    CASE_RECORD {\n        uuid id PK\n        uuid request_id FK\n        text source_database\n        text record_ref\n        text classification\n        date hold_expires_on\n    }\n    APPROVAL {\n        uuid id PK\n        uuid request_id FK\n        text role\n        text decision\n        timestamptz decided_at\n    }"}}---

### 2.5 `erasure-outcome-notification`
**As a** Customer, **I want** a written outcome saying what was erased and what was kept, **so that** I get a clear answer on time (M1).

**Acceptance criteria**
- **AC1:** Given a fully executed case with held records, when the notice is generated, then it lists what was erased, what was not, and the approved legal reason for each held category.
- **AC2:** Given KYC records are held, when the notice is generated, then they are listed as retained with their approved reason.
- **AC3:** Given any refusal in whole or part, when the notice is generated, then it states the customer's right to complain to the ICO and to seek a judicial remedy.
- **AC4:** Given marketing consent data is outside this platform, when the notice is generated, then it does not claim that data was erased and states how that part is being handled.
- **AC5:** Given the notice is sent, when the case is viewed, then the send time and content version are recorded; a failed send leaves the case open.

**Out of scope:** SMS notifications; translation.
**Architecture Constraints:**
- C1: the notice is sent within 30 days of receipt, including when records are still being worked on (holding reply or lawful extension notice).
- C2: transaction holds are explained.
- C3: KYC holds are explained.
- C4: all three required elements are present; wording is approved by counsel.

**NFRs:** No sensitive record values in the email body. Availability of a test mail service is unconfirmed.
**Dependencies:** `erasure-execution`, `erasure-failure-recovery`, `case-review-and-aml-signoff`; [External: approved notice wording and manual marketing-consent process]
**Complexity:** 2

### 2.6 `erasure-backlog-migration` (migration story)
> **Scope note:** not in the discovery MVP. The 140 requests are already at or near breach. Added pending approval. **Do not hold them until this ships; keep working them manually now.**

**As a** Privacy Officer, **I want** still-open backlog requests moved into the platform, **so that** none is lost at cutover (M1, M4).

- **Source and target:** email and spreadsheet, into platform cases.
- **Data rules:** keep the original receipt date; record any manual actions already taken; unverified requests stay unverified.

**Acceptance criteria**
- **AC1:** Given the open backlog at cutover, when migration completes, then the source count equals the imported count plus a listed, explained set of exceptions.
- **AC2:** Given a request already over 30 days old, when imported, then it shows as overdue from its original date.
- **AC3:** Given a partly actioned request, when imported, then completed deletions are recorded and it needs review and approval before any further deletion.

**Cutover and rollback:** manual intake stays the system of record until reconciliation passes. Imported cases can be discarded before any execution.
**Out of scope:** closed historical requests; automatic execution of imported cases.
**Architecture Constraints:**
- C1: original receipt dates are preserved.
- C2: imported cases go through hold detection.
- C3: imported cases never reach KYC deletion.

**NFRs:** The import file is access-controlled and destroyed after reconciliation.
**Dependencies:** `privacy-case-queue`, `case-review-and-aml-signoff`, `erasure-audit-log`
**Complexity:** 2

---

## Checks

**Regulated constraint propagation (checked per story)**

| Constraint | Triggering stories | Result |
|---|---|---|
| C1 | 1.2–1.5, 2.1–2.6 | Present in all |
| C2 | 1.2–1.5, 2.4–2.6 | Present in all |
| C3 | 1.2–1.5, 2.2, 2.4–2.6 | Present in all |
| C4 | 1.2–1.4, 2.4, 2.5 | Present in all |

Story 1.1 is excluded as determination work only.

**Metric coverage** (to be copied into the benefit-metric matrix and `contributingStories`)

| Metric | Stories |
|---|---|
| M1 | 1.4, 1.5, 2.1, 2.3, 2.5, 2.6 |
| M2 | 1.4 |
| M3 | 1.1, 1.2, 2.2, 2.4 |
| M4 | 1.3, 1.5, 2.6 |

No metric or story is unlinked under these provisional names.

**Scope accumulator: ⚠️ review needed**
- All 5 MVP items are covered: intake (2.1), workflow (2.3, 2.4), deletion (1.4, 1.5), AML hold and notice (1.2, 2.5), audit (1.3).
- 11 stories against 5 items is a ratio of 2.2. Much of that is several stories per item (option 3).
- Real additions needing approval are 2.2 and 2.6. Story 1.1 delivers a stated assumption.
- No stories are deferred.

**Testability:** no ACs flagged. Environment availability for 1.4 and 2.5 still needs confirming.

## NFR profile
`nfr-profile.md`, draft pending human sign-off

| Area | Position |
|---|---|
| Performance | 30-day response. No system latency targets defined |
| Security | Role separation, least privilege, encryption in transit, server-side validation, append-only audit |
| Data classification | Restricted (proposed) |
| Data residency | Not defined; confirm |
| Availability SLA | Not defined |
| Compliance | GDPR Art. 12 and 17, AML retention law (to be confirmed), ICO guidance |

## Open items (for `decisions.md`)
- **Hold expiry:** nothing deletes held records once their period ends. I deferred this from the MVP; counsel should confirm that is acceptable and what customers are told.
- **Backups and copies:** the discovery does not say how erasure applies to backups, replicas or other systems beyond the four databases.
- **Four databases:** they are not named. Data model diagrams therefore show only proposed new tables, not existing ones.
- **Deadline:** GDPR says one month, extendable in some cases. The stories use the discovery's stricter 30 days.

## Status
**Definition drafted:** 2 epics, 11 stories.

Pipeline state, timing record, capture log and artefact files were **not** written, as I have no file tools here. The intended state is `stage: "definition"` and `slicingStrategy: "risk-first"`. I would set health to amber rather than green until legal review and the two scope additions are settled. Domain tags are omitted because the standards index was not available.

The learnings and `/estimate` steps are skipped. The next step is `/review`, alongside getting counsel and James Nguyen onto the items above.