# Definition: Customer Data Rights and Retention Platform

**10 stories in 3 epics.** They are ready for `/review`, but deletion should not go live until items 1–3 are resolved.

## Resolve these first

1. **The AML citation looks wrong.** "AML/CFT Act 2009" is a New Zealand statute, while GDPR enforced by the ICO points to the UK, where the Money Laundering Regulations 2017 would be the expected source. From memory, record keeping in the NZ Act is at ss.49–51, not s.26. C4 requires quoting the provision to customers, so legal must confirm the statute, section, retention periods (including C3's 7 years) and the date each period starts.
2. **The legal determination is still only an assumption.** It should be a hard gate on production deletion. A sort code and account number linked to a customer are very likely personal data. GDPR Article 17(3)(b) already excepts data that must be kept to meet a legal obligation, so legal should confirm whether this resolves the C1/C2 overlap.
3. **KYC deletion is out of scope, but KYC protection cannot be.** The deletion engine must actively exclude KYC records, and customers must be told they are retained.
4. **I added two stories beyond the MVP, which need approval from James Nguyen and Sarah Chen:** requester identity verification (S2.2), because an unverified web form lets anyone request another person's erasure, and import of the 140-request backlog (S3.2), which the MVP does not address.

## Run assumptions

- **Metrics:** the benefit-metric artefact was not included. I assumed it passed, but the names and targets below are **my placeholders** and must be reconciled with it.

| ID | Assumed metric | Assumed target |
|---|---|---|
| M1 | Requests answered within 30 days | 100% |
| M2 | Retention-mandatory records deleted in error | 0 |
| M3 | Erasures needing manual engineer SQL | 0 |
| M4 | Requests with a complete audit trail | 100% |

- **Slicing strategy:** option 4, **risk-first**. Deletion is irreversible and the retention rules are uncertain, so classification and audit come before execution.
- **Epic grouping:** accepted as proposed below.
- **Unavailable files:** I could not read the templates, `architecture-guardrails.md`, `standards/index.yml`, reference materials or migration scripts. The structure follows the skill's rules, guardrails were **not checked**, and no `domain` tags are set.
- **Data model diagrams:** omitted. The skill requires real table and column names, and I have none. Add them once the four database schemas are available.
- **Test environment:** ACs assume non-production copies of the four databases and an email sandbox exist. If not, the affected ACs must be deferred and logged.

---

## Epics

### `epics/safe-erasure-execution.md`
**E1: Safe erasure decisioning and execution** (S1.1–S1.4)
**Slicing strategy:** Risk-first
**Goal:** Erase what may be erased, never erase what must be kept, and prove which was which.
**Guardrails:** Not available at definition.

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    FORM[intake form] --> VERIFY[identity verification]\n    VERIFY --> CASE[case service]\n    IMPORT[backlog import] --> CASE\n    CASE --> CLASSIFY[retention classifier]\n    CASE --> APPROVE[approval workflow]\n    APPROVE --> EXEC[deletion executor]\n    EXEC --> CLASSIFY\n    EXEC --> DB[four database adapters]\n    CASE --> AUDIT[audit log]\n    EXEC --> AUDIT\n    CASE --> NOTIFY[customer notifier]"}}---

*Module names are proposed, not taken from the codebase.*

### `epics/request-intake-and-case-management.md`
**E2: Request intake and case management** (S2.1–S2.4)
**Slicing strategy:** Risk-first
**Goal:** Replace email and the spreadsheet with a verified, deadline-tracked, approved workflow.

### `epics/customer-outcome-and-transition.md`
**E3: Customer outcome and transition** (S3.1–S3.2)
**Slicing strategy:** Risk-first
**Goal:** Tell customers what happened and bring the existing backlog under control.

---

## Constraint key

| ID | Constraint |
|---|---|
| C1 | GDPR Art. 17 erasure; response within 30 days |
| C2 | AML 5-year transaction record retention overrides erasure |
| C3 | AML 7-year KYC record retention |
| C4 | Written notice of what is held, why, and what is erased |
| LG | Legal determination of erasable vs. retained data before implementation (from Assumptions) |

---

## Stories

### `stories/s1-1-classify-records.md`
**S1.1: Classify a customer's records as erase or hold** (complexity 3)

**As a** AML Compliance Manager, **I want** every record for a customer classified before anything is deleted, **so that** M2 (wrongful deletions) stays at zero.

**Acceptance criteria**
1. **Given** a transaction dated less than 5 years ago, **when** classification runs, **then** the record is marked HOLD with reason code AML-TXN.
2. **Given** a transaction dated exactly 5 years ago, **when** classification runs, **then** it is marked HOLD.
3. **Given** a KYC record of any age, **when** classification runs, **then** it is marked HOLD with reason code KYC, and is never marked ERASE in this release.
4. **Given** a record that matches no approved rule, **when** classification runs, **then** it is marked REVIEW and excluded from deletion.
5. **Given** a customer with records in all four databases, **when** classification runs, **then** the result lists records from each, and no data is modified.
6. **Given** any database is unreachable, **when** classification runs, **then** it is reported as incomplete and the case cannot be approved.

**Out of scope:** Deleting data; KYC expiry calculation; marketing consent data.
**Architecture Constraints:** C1, C2, C3, C4, LG. Retention periods, start dates and rules are configuration, versioned and approved by legal. The date boundary in AC2 is a conservative default for legal to confirm.
**NFRs:** Every result records the rule version used.
**Dependencies:** Upstream: none. [External: legal determination; confirmation still required]

### `stories/s1-2-audit-log.md`
**S1.2: Record an audit trail for every request** (complexity 2)

**As a** Privacy Officer, **I want** every step of a request recorded, **so that** M4 (complete audit trail) reaches 100%.

**Acceptance criteria**
1. **Given** a request is submitted, reviewed, approved, declined or actioned, **when** the event occurs, **then** an entry records the case, actor, time and action.
2. **Given** classification holds records, **when** the result is saved, **then** the log lists each held record's reference and reason code.
3. **Given** any application user, **when** they attempt to edit or delete an entry, **then** the attempt is refused.
4. **Given** records have been erased, **when** the log is inspected, **then** it contains record references and none of the erased values.

**Out of scope:** Reporting dashboards; regulator export formats.
**Architecture Constraints:** C1, C2, C3, C4. The log is itself personal data and needs a legally agreed retention period.
**NFRs:** Append-only; role-restricted read access; encrypted at rest.
**Dependencies:** Upstream: s1-1-classify-records

### `stories/s1-3-execute-deletion.md`
**S1.3: Delete erasure-eligible records across four databases** (complexity 3)

**As a** Privacy Officer, **I want** approved erasures executed automatically, **so that** M3 (manual SQL) falls to zero.

**Acceptance criteria**
1. **Given** a case with all required approvals, **when** execution runs, **then** every ERASE record is deleted from all four databases.
2. **Given** records marked HOLD or REVIEW, **when** execution runs, **then** they remain unchanged.
3. **Given** a case missing a required approval, **when** execution is requested, **then** nothing is deleted and the refusal is logged.
4. **Given** a record's classification has changed since approval, **when** execution starts, **then** it stops and returns the case for re-approval.
5. **Given** legal sign-off is not recorded for the active rule version, **when** execution is requested in production, **then** it is refused.

**Out of scope:** KYC deletion; marketing consent data; purging backups.
**Architecture Constraints:** C1, C2, C3, LG.
**NFRs:** Least-privilege database credentials.
**Dependencies:** Upstream: s1-1-classify-records, s1-2-audit-log, s2-3-case-queue, s2-4-aml-signoff

### `stories/s1-4-recover-partial-failure.md`
**S1.4: Recover safely from a partly completed deletion** (complexity 3)

**As a** Privacy Officer, **I want** failed deletions visible and retryable, **so that** M3 (manual SQL) stays at zero when something breaks.

**Acceptance criteria**
1. **Given** deletion fails in one database, **when** execution ends, **then** the case shows "partially completed" with the status of each database.
2. **Given** a partially completed case, **when** it is retried, **then** only outstanding ERASE records are processed and the retry causes no errors for records already deleted.
3. **Given** a case is not fully completed, **when** notification is attempted, **then** no completion notice is sent.
4. **Given** a failure persists after the configured retries, **when** the last retry fails, **then** the Privacy Officer is alerted.

**Out of scope:** Restoring deleted data; backup restoration procedures.
**Architecture Constraints:** C1, C2, C3, LG. Deletion is idempotent; no cross-database transaction is assumed.
**NFRs:** No personal data in error logs or alerts.
**Dependencies:** Upstream: s1-3-execute-deletion

### `stories/s2-1-web-intake.md`
**S2.1: Submit an erasure request through a web form** (complexity 2)

**As a** Customer, **I want** to submit my request online and get a reference, **so that** it is tracked from day one towards M1 (answered within 30 days).

**Acceptance criteria**
1. **Given** a completed form, **when** the customer submits it, **then** a case is created with a unique reference, receipt time and due date 30 days later.
2. **Given** missing required fields, **when** the customer submits, **then** no case is created and each missing field is identified.
3. **Given** a case is created, **when** submission completes, **then** the customer receives an acknowledgement with the reference and due date.
4. **Given** an open case for the same verified customer, **when** another request is verified, **then** it is linked as a duplicate and the original due date stands.

**Out of scope:** Data portability; marketing consent; a status-tracking portal.
**Architecture Constraints:** C1.
**NFRs:** WCAG 2.2 AA; rate limiting; server-side validation; TLS.
**Dependencies:** Upstream: s1-2-audit-log

### `stories/s2-2-verify-requester.md`
**S2.2: Verify the requester's identity** (complexity 2) ⚠️ *Scope addition*

**As a** Customer, **I want** only me to be able to request erasure of my data, **so that** M2 (wrongful deletions) stays at zero.

**Acceptance criteria**
1. **Given** an unverified case, **when** anyone attempts to approve or execute it, **then** the action is refused.
2. **Given** a requester passes the bank's existing verification check, **when** the result is received, **then** the case moves to the review queue.
3. **Given** verification fails or expires, **when** the outcome is recorded, **then** no customer data is disclosed and the case is flagged for manual follow-up.

**Out of scope:** Building a new identity verification service; requests made by third parties.
**Architecture Constraints:** C1. The due date runs from receipt unless legal directs otherwise.
**NFRs:** Responses do not reveal whether an account exists.
**Dependencies:** Upstream: s2-1-web-intake. [External: existing verification service; availability unconfirmed]

### `stories/s2-3-case-queue.md`
**S2.3: Review and decide cases in a deadline-ordered queue** (complexity 2)

**As a** Privacy Officer, **I want** one queue ordered by due date, **so that** M1 (answered within 30 days) is met.

**Acceptance criteria**
1. **Given** open cases, **when** the officer opens the queue, **then** they are ordered by due date and show status and days remaining.
2. **Given** a case has 7 or fewer days remaining, **when** the queue is displayed, **then** it is flagged; overdue cases are flagged separately.
3. **Given** a classified case, **when** the officer opens it, **then** ERASE, HOLD and REVIEW records are shown with reasons.
4. **Given** a case with unresolved REVIEW records, **when** the officer attempts approval, **then** approval is refused.
5. **Given** the officer declines a case, **when** no reason is entered, **then** the decline is not saved.

**Out of scope:** Workload assignment; statutory deadline extensions.
**Architecture Constraints:** C1, C2. REVIEW records are resolved only by an approved rule change, followed by reclassification.
**NFRs:** Role-based access; single sign-on.
**Dependencies:** Upstream: s1-1-classify-records, s2-2-verify-requester

### `stories/s2-4-aml-signoff.md`
**S2.4: AML sign-off for cases touching transaction records** (complexity 2)

**As a** AML Compliance Manager, **I want** to approve or reject cases that touch transaction records, **so that** M2 (wrongful deletions) stays at zero.

**Acceptance criteria**
1. **Given** a case containing any transaction record, **when** the officer approves it, **then** it enters the AML sign-off queue and cannot be executed.
2. **Given** a case awaiting sign-off, **when** the manager approves it, **then** it becomes executable and the decision is logged.
3. **Given** the manager rejects it, **when** a reason is saved, **then** the case returns to the Privacy Officer.
4. **Given** the same user gave the privacy approval, **when** they attempt AML sign-off, **then** it is refused.

**Out of scope:** Delegation rules; bulk sign-off.
**Architecture Constraints:** C1, C2.
**NFRs:** Separation of duties enforced server-side.
**Dependencies:** Upstream: s2-3-case-queue

### `stories/s3-1-customer-outcome-notice.md`
**S3.1: Notify the customer of the outcome** (complexity 2)

**As a** Customer, **I want** a written explanation of what was erased and what was kept, **so that** I get a complete answer within M1 (30 days).

**Acceptance criteria**
1. **Given** a completed case with held records, **when** the notice is generated, **then** it states which record categories were erased, which were not, and the legally approved reason and provision for each.
2. **Given** KYC records exist, **when** the notice is generated, **then** it states they are retained.
3. **Given** all records are held, **when** the case is closed, **then** the notice states that none of those records were erased and why.
4. **Given** no approved wording exists for a reason code, **when** generation runs, **then** no notice is sent and the officer is alerted.
5. **Given** delivery fails, **when** the failure is received, **then** the case stays open and is flagged.

**Out of scope:** Postal delivery; translations; marketing consent erasure (the notice must not claim it).
**Architecture Constraints:** C1, C2, C3, C4, LG. If erasure removes the contact address, capture what delivery needs beforehand and discard it afterwards.
**NFRs:** No account numbers in full; secure delivery.
**Dependencies:** Upstream: s1-3-execute-deletion, s1-4-recover-partial-failure

### `stories/s3-2-backlog-migration.md`
**S3.2: Import the 140-request backlog** (migration story, complexity 2) ⚠️ *Scope addition*

**As a** Privacy Officer, **I want** existing requests moved into the queue, **so that** overdue cases count towards M1 and are handled first.

**Data rules and cutover:** Import from the spreadsheet, keeping original receipt dates. Email intake closes to new requests at cutover.

**Acceptance criteria**
1. **Given** the backlog extract, **when** import runs, **then** each row is either a case with its original receipt date or listed as rejected with a reason.
2. **Given** import completes, **when** reconciled, **then** imported plus rejected equals the source row count.
3. **Given** import is run twice, **when** the second run ends, **then** no duplicate cases exist.
4. **Given** an imported case, **when** it is created, **then** it is unverified unless evidence of prior verification is recorded, and nothing is executed automatically.
5. **Given** a case already partly actioned by hand, **when** imported, **then** it is flagged for review before classification.

**Rollback:** Remove the imported batch before any of its cases is executed; the spreadsheet remains the source.
**Out of scope:** Importing closed requests. Overdue cases should keep being handled manually until the platform is live.
**Architecture Constraints:** C1, C2.
**NFRs:** The extract is securely destroyed after reconciliation.
**Dependencies:** Upstream: s2-3-case-queue

---

## Checks

**Testability and dependencies:** ACs are written as observable behaviour. All upstream slugs resolve within this set. No prerequisite came from a RISK-ACCEPT.

**Regulated constraint propagation (Step 4a), verified per story**

| Constraint | Triggering stories | Why | Present |
|---|---|---|---|
| C1 | All 10 | Each handles the erasure request or its deadline | ✅ |
| C2 | S1.1–S1.4, S2.3, S2.4, S3.1, S3.2 | Classify, record, approve, delete, report or import affected requests | ✅ |
| C3 | S1.1–S1.4, S3.1 | Could delete, list or describe KYC records | ✅ |
| C4 | S1.1, S1.2, S3.1 | Produce or record hold reasons | ✅ |
| LG | S1.1, S1.3, S1.4, S3.1 | Depend directly on the legal split or wording | ✅ |

**Benefit coverage (Step 5)**

| Metric | Stories |
|---|---|
| M1 | S2.1, S2.3, S3.1, S3.2 |
| M2 | S1.1, S2.2, S2.4 |
| M3 | S1.3, S1.4 |
| M4 | S1.2 |

No metric or story is unlinked.

**Scope accumulator (Step 6)**

| MVP item | Stories |
|---|---|
| 1. Intake | S2.1 |
| 2. Case workflow | S2.3, S2.4 |
| 3. Deletion | S1.3, S1.4 |
| 4. AML hold and notice | S1.1, S3.1 |
| 5. Audit log | S1.2 |
| Additions | S2.2, S3.2 |

⚠️ **Scope drift check:** the ratio is 10 stories to 5 items (2.0). Without the two additions it is 1.6, which comes from splitting items by risk. The additions are **included pending approval**; the discovery artefact has not been changed.

**Gaps not covered by any story (need owners)**
- Backups, replicas and downstream copies of erased data, including re-applying erasure after a restore.
- What happens to held records when their retention period expires. They should not be kept indefinitely by default.
- Extending a deadline for complex requests (GDPR Article 12(3)).

## NFR profile: `nfr-profile.md`

**Status:** Active, pending human sign-off

| Area | Requirement |
|---|---|
| Performance | None defined; only the 30-day response window |
| Security | Least privilege, role-based access, separation of duties, encryption in transit and at rest, rate limiting, no personal data in logs |
| Accessibility | WCAG 2.2 AA for the form (proposed) |
| Data classification | Restricted (proposed) |
| Data residency | Not stated; confirm |
| Availability SLA | Not defined |
| Compliance | GDPR Arts. 12 and 17; AML legislation (**statute to be confirmed**); ICO guidance |

The named regulatory clauses require human sign-off before definition of ready.

## `decisions.md` entries to add
- **SCOPE:** S2.2 and S3.2 added; pending approval.
- **DESIGN:** Risk-first slicing; unmatched records are never deleted.
- **RISK:** AML citation, periods and start dates unverified; legal determination outstanding.
- **Step 4a:** the trigger table above (source: agent-auto).

## State update

**Nothing has been written to disk,** including the pipeline state, timing record, capture log and coverage matrix, because I have no file tools. Apply this to the feature entry in `.github/pipeline-state.json`, adding `updatedAt` when you do. The slugs below match the story headings.

```json
{
  "stage": "definition",
  "health": "amber",
  "slicingStrategy": "risk-first",
  "guardrails": [],
  "epics": [
    {"slug":"safe-erasure-execution","name":"Safe erasure decisioning and execution","status":"not-started","stories":[
      {"slug":"s1-1-classify-records","name":"Classify records as erase or hold","stage":"definition","health":"amber"},
      {"slug":"s1-2-audit-log","name":"Record an audit trail","stage":"definition","health":"green"},
      {"slug":"s1-3-execute-deletion","name":"Delete eligible records","stage":"definition","health":"amber"},
      {"slug":"s1-4-recover-partial-failure","name":"Recover from partial deletion","stage":"definition","health":"green"}]},
    {"slug":"request-intake-and-case-management","name":"Request intake and case management","status":"not-started","stories":[
      {"slug":"s2-1-web-intake","name":"Web form intake","stage":"definition","health":"green"},
      {"slug":"s2-2-verify-requester","name":"Verify requester identity","stage":"definition","health":"amber"},
      {"slug":"s2-3-case-queue","name":"Deadline-ordered case queue","stage":"definition","health":"green"},
      {"slug":"s2-4-aml-signoff","name":"AML sign-off","stage":"definition","health":"green"}]},
    {"slug":"customer-outcome-and-transition","name":"Customer outcome and transition","status":"not-started","stories":[
      {"slug":"s3-1-customer-outcome-notice","name":"Customer outcome notice","stage":"definition","health":"amber"},
      {"slug":"s3-2-backlog-migration","name":"Import request backlog","stage":"definition","health":"amber"}]}
  ]
}
```

I set health to amber rather than the skill's default green because of the open legal and scope items. For `metrics[].contributingStories`, use the coverage table once the metric IDs are reconciled.

**Next step:** get legal's answers on items 1 and 2 and approval for the two additions, then run `/review`. You can also run `/estimate` to forecast effort (complexity mix: none at 1, seven at 2, three at 3).