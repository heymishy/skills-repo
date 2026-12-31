# /definition: Customer Data Rights and Retention Platform

I can't write files in this run, so the epics, stories, and artefacts below are written out in full for you to save to the paths shown. Where the skill asks for a choice, I've taken the recommended option and noted it.

## Entry condition check

- Discovery artefact: Approved (J. Nguyen, S. Chen, 2026-04-28). ✅
- Benefit-metric artefact: assumed present and passed, per run instructions. Its metric names weren't in the input, so the stories use provisional metric IDs (M1–M5). **Replace these with the exact names from `benefit-metric.md` before /definition-of-ready.**
- `architecture-guardrails.md`: could not be read in this run. Proceeding without the guardrail check. ⚠️ Run `/bootstrap` or create it from `templates/architecture-guardrails.md`.
- Reference materials: none provided.

## Step 1: Feature scope

> **Discovery loaded:** Customer Data Rights and Retention Platform
> **MVP scope items found:** 5
> **Benefit metrics found:** 5 provisional (M1–M5), targets to be confirmed against benefit-metric.md
> **Personas identified:** Privacy Officer, Customer, AML Compliance Manager

## Step 2: Slicing strategy

**Recommended and selected: 4. Risk-first.**

Two risks dominate this feature. The C1/C2 conflict is a legal determination, not a product one, and the "personal data within transaction records" assumption is rated HIGH. Building intake and deletion before the retention classification is settled would produce work that may have to be reversed. So the retention-classification and hold work goes first, followed by intake, deletion, and notification.

## Step 1.5 / Pre-decomposition blocker

> ⚠️ **BLOCKER FOR E1 (not for the other epics)**
> The discovery assumption that personal data in transaction records is in GDPR scope is unresolved and rated HIGH risk. Stories S1.1, S1.2, and S1.3 cannot have their ACs finalised until legal counsel records the determination. **Decision taken:** I wrote them with ACs parameterised on the determination, and marked them `[BLOCKED: legal determination]`. Epics E2–E4 proceed.

## Step 3: Epic structure

| Epic | Title | Stories | Rationale |
|---|---|---|---|
| E1 | Retention classification and AML hold | 3 | Highest risk and legal dependency. Done first so later work rests on settled rules. |
| E2 | Erasure intake and case management | 4 | Replaces the email process and the spreadsheet queue. |
| E3 | Deletion execution across four databases | 2 | Depends on E1 hold and E2 approval. |
| E4 | Customer notification and audit log | 2 | Cross-cutting. Covers C4 and MVP item 5. |

Total: 4 epics, 11 stories.

---

## Epic E1: Retention classification and AML hold

**Slicing strategy:** Risk-first
**Goal:** Ensure no record within the AML/CFT s.26 five-year window is erased, and make the C1/C2 split explicit and auditable.

### S1.1 Record legal retention classification rules

**Persona:** AML Compliance Manager
**Story:** As an AML Compliance Manager, I want the legal determination of which personal data categories are erasure-eligible and which are retention-mandatory recorded as configuration, so that the platform applies counsel's decision and not an engineer's interpretation.
**So that** M5 (zero erroneous erasures of retention-mandatory records) can be measured.
**Dependencies:** External: legal counsel determination on C1/C2 split and sort-code/account-number classification. `[External: legal determination — pending]`
**Architecture Constraints:** C1, C2
**Status:** `[BLOCKED: legal determination]`

**Acceptance criteria**
- **AC1.** Given counsel's determination is recorded, when the classification rules are loaded, then each personal-data category shows exactly one of: erasure-eligible, retention-mandatory (AML s.26), or retention-mandatory (AML KYC 7-year).
- **AC2.** Given a category has no classification, when the platform evaluates a request touching it, then the request is routed to manual review and not auto-classified.
- **AC3.** Given a classification changes, when it is saved, then the previous version, the change author, and a timestamp are retained.

**Out of scope:** KYC 7-year classification rules (C3, deferred). Making the legal determination itself.

### S1.2 Detect records within the five-year AML window

**Persona:** AML Compliance Manager
**Story:** As an AML Compliance Manager, I want the platform to identify every transaction record for a data subject that falls within five years of its transaction date, so that none are erased in error.
**So that** M5 (zero erroneous erasures) is met.
**Dependencies:** S1.1
**Architecture Constraints:** C2 (AML/CFT Act s.26, five years from transaction date)
**Status:** `[BLOCKED: legal determination]`

**Acceptance criteria**
- **AC1.** Given a data subject with transactions dated within five years, when detection runs, then every such transaction across the four target databases is listed.
- **AC2.** Given a transaction dated exactly five years ago, when detection runs, then the boundary is applied per the legal determination recorded in S1.1 and the rule is documented.
- **AC3.** Given a data subject with no transactions in the window, when detection runs, then the result is an empty hold list, not an error.

**Out of scope:** Deletion. Notification (E4). Records outside the window (eligible under C1 and handled by E3).

### S1.3 Apply AML retention hold

**Persona:** AML Compliance Manager
**Story:** As an AML Compliance Manager, I want records found by S1.2 to be placed on an AML retention hold that excludes them from erasure, so that s.26 retention is enforced automatically.
**So that** M5 is met and the hold reason is available for C4 notification.
**Dependencies:** S1.2
**Architecture Constraints:** C2, C4 (hold reason must be retrievable for customer notice)
**Status:** `[BLOCKED: legal determination]`

**Acceptance criteria**
- **AC1.** Given a record is on hold, when any erasure executes, then the record is excluded and not modified.
- **AC2.** Given a hold is applied, when it is queried, then it shows the record ID, the AML s.26 reason, and the expiry date (transaction date plus five years).
- **AC3.** Given a hold expires, when the expiry date passes, then the record becomes erasure-eligible and re-enters the queue for review. It is not erased automatically.

**Out of scope:** Manual hold override. KYC holds (C3).

---

## Epic E2: Erasure intake and case management

**Slicing strategy:** Risk-first (within epic: user journey)
**Goal:** Replace the email intake and spreadsheet queue with a web form and a case workflow that shows the 30-day deadline.

### S2.1 Customer submits erasure request via web form

**Persona:** Customer
**Story:** As a Customer, I want to submit a data erasure request through a web form, so that I receive a reference number and a clear timeline instead of waiting on email.
**So that** M4 (time to customer acknowledgement) and M1 (30-day response rate) can be measured from the moment of request.
**Dependencies:** None
**Architecture Constraints:** C1 (30-day clock starts on receipt)

**Acceptance criteria**
- **AC1.** Given I am logged in, when I submit the erasure form, then I receive a reference number and the response deadline (receipt date plus 30 days) on screen.
- **AC2.** Given I submit the form, when it is saved, then a confirmation email with the reference number is sent.
- **AC3.** Given I am not logged in, when I try to access the form, then I am directed to authenticate first.

**Out of scope:** New identity verification beyond existing authentication (see scope note SN-1). Requests on behalf of another person. Marketing consent withdrawal (separate system).

### S2.2 Privacy Officer case queue with deadline view

**Persona:** Privacy Officer
**Story:** As a Privacy Officer, I want a queue of open erasure cases sorted by deadline, so that I can see which requests risk missing the 30-day window.
**So that** M1 (30-day response rate) and M2 (backlog size) improve.
**Dependencies:** S2.1
**Architecture Constraints:** C1

**Acceptance criteria**
- **AC1.** Given cases are open, when I open the queue, then they are sorted by earliest deadline first.
- **AC2.** Given a case is within 5 days of its deadline, when the queue loads, then it is visually flagged.
- **AC3.** Given a case is overdue, when the queue loads, then it appears at the top with an overdue indicator.

**Out of scope:** Automatic reassignment. Reporting dashboards (post-MVP).

### S2.3 Review, approve, or decline a case

**Persona:** Privacy Officer
**Story:** As a Privacy Officer, I want to review a case, see the proposed erasure scope and any AML holds, then approve or decline it with a recorded reason, so that every decision is accountable.
**So that** M1 is met and decisions are auditable under C1.
**Dependencies:** S2.2, S1.3
**Architecture Constraints:** C1, C2

**Acceptance criteria**
- **AC1.** Given a case is open, when I view it, then the erasure-eligible records and the AML-held records are shown separately.
- **AC2.** Given I decline a case, when I submit, then a reason is mandatory and the customer is notified via S4.1.
- **AC3.** Given I approve a case, when I submit, then it moves to "approved" and the E3 deletion job is queued.

**Out of scope:** Multi-officer approval workflow (post-MVP unless legal requires four-eyes; see SN-2). Bulk approval.

### S2.4 AML Compliance Manager sign-off for transaction-touching cases

**Persona:** AML Compliance Manager
**Story:** As an AML Compliance Manager, I want to sign off any case that touches transaction records before approval, so that retention obligations are checked by the right person.
**So that** M5 is met.
**Dependencies:** S2.3, S1.2
**Architecture Constraints:** C2

**Acceptance criteria**
- **AC1.** Given a case has any AML-held records, when the Privacy Officer submits for approval, then it routes to AML sign-off before it can be approved.
- **AC2.** Given the AML manager rejects sign-off, when the rejection is saved, then the case returns to the Privacy Officer with the reason.
- **AC3.** Given a case has no AML-held records, when submitted, then no AML sign-off step is added.

**Out of scope:** Re-classifying records (S1.1 owns that).

---

## Epic E3: Deletion execution across four databases

**Slicing strategy:** Risk-first
**Goal:** Execute approved erasures automatically, excluding AML holds, across all four databases.

### S3.1 Execute approved erasure across four databases

**Persona:** Privacy Officer
**Story:** As a Privacy Officer, I want approved erasures executed automatically across all four target databases, excluding AML-held records, so that engineers no longer run manual SQL deletes.
**So that** M2 (backlog size) falls and M1 (30-day response rate) rises.
**Dependencies:** S2.3, S1.3, S2.4 (where applicable)
**Architecture Constraints:** C1, C2 (hold exclusion is a hard precondition, not a warning)

**Acceptance criteria**
- **AC1.** Given an approved case with eligible and held records, when execution runs, then only eligible records are deleted in all four databases.
- **AC2.** Given execution completes, when results are saved, then each database reports records deleted and records excluded.
- **AC3.** Given a record is on hold at execution time, when execution reaches it, then it is skipped and logged, even if the hold was applied after approval.

**Out of scope:** Deletion from backups (retention and technical-feasibility decision needed, see SN-3). KYC records (C3). Marketing consent data.

### S3.2 Handle partial failure and retry

**Persona:** Privacy Officer
**Story:** As a Privacy Officer, I want failed deletions in any database to be retried and surfaced if they keep failing, so that no erasure is silently incomplete.
**So that** M1 is met without introducing undetected non-compliance.
**Dependencies:** S3.1
**Architecture Constraints:** C1

**Acceptance criteria**
- **AC1.** Given a deletion fails in one database, when it fails, then it retries with a bounded number of attempts.
- **AC2.** Given retries are exhausted, when the failure is final, then the case is flagged "incomplete" and appears in the queue.
- **AC3.** Given a case is incomplete, when it is viewed, then it lists which database failed and the error.

**Out of scope:** Automatic remediation of data-store errors. Cross-database transaction guarantees.

---

## Epic E4: Customer notification and audit log

**Slicing strategy:** Risk-first
**Goal:** Meet C4 notification requirements and give a complete audit trail (MVP item 5).

### S4.1 Written customer notification with C4 content

**Persona:** Customer
**Story:** As a Customer, I want written confirmation of what was erased and, where records were kept, the legal reason, so that I know my request was handled correctly.
**So that** M4 (time to customer confirmation) is met and C4 is satisfied.
**Dependencies:** S2.3, S3.1
**Architecture Constraints:** C1, C2, C4 (must state that erasure cannot be actioned for specific records, the reason, AML s.26, and which records were erased)

**Acceptance criteria**
- **AC1.** Given a case is completed with holds, when the notice is generated, then it names the held record categories, states the AML s.26 reason, and lists erased categories.
- **AC2.** Given a case is completed with no holds, when the notice is generated, then it confirms full erasure of eligible records and omits the AML section.
- **AC3.** Given a notice is sent, when delivery is confirmed, then the send time is stored against the case.

**Out of scope:** Customer-facing dispute workflow. Translations (post-MVP).

### S4.2 Audit log of every erasure request lifecycle

**Persona:** Privacy Officer
**Story:** As a Privacy Officer, I want an immutable log of every request, review, decision, execution, and AML hold listed, so that the bank can evidence compliance to the ICO.
**So that** M3 (ICO notices received) can be tracked and regulatory evidence is available.
**Dependencies:** S2.1, S2.3, S3.1, S1.3
**Architecture Constraints:** C1, C2, C4

**Acceptance criteria**
- **AC1.** Given any lifecycle event occurs, when it happens, then a log entry records actor, timestamp, case reference, and event type.
- **AC2.** Given a case has AML holds, when the log is viewed, then every held record is listed with its hold reason.
- **AC3.** Given a log entry exists, when anyone attempts to edit or delete it, then the attempt is rejected and itself logged.

**Out of scope:** Log export to the ICO (process to be defined by legal). Retention policy for the audit log itself (see SN-4).

---

## Step 4a: Regulated constraint propagation check

**Regulated constraints found:**
- C1: GDPR Art. 17, erasure within 30 days. Gate type: legal obligation / process gate.
- C2: AML/CFT Act s.26, five-year retention. Gate type: retention rule.
- C3: AML/CFT 7-year KYC retention. Gate type: retention rule (out of MVP scope).
- C4: ICO notification requirement. Gate type: process gate.

**Trigger table:**

| Constraint | Triggering stories | Rationale |
|---|---|---|
| C1 | S2.1, S2.2, S2.3, S3.1, S3.2, S4.2 | Intake, deadline, and deletion implement the erasure obligation. |
| C2 | S1.1, S1.2, S1.3, S2.3, S2.4, S3.1, S4.2 | Hold detection and exclusion implement s.26. |
| C3 | None | KYC is out of MVP scope. **Exclusion logged** (see decisions below). |
| C4 | S1.3, S2.3, S4.1, S4.2 | Notification and hold-reason retrieval implement C4. |

**Architecture Constraints fields:** Each triggering story carries the constraint in its Architecture Constraints field (checked above). Gaps: none remaining after the fixes shown in the stories.

✅ **Regulated constraint propagation check complete.**
Constraints checked: 4 | Stories updated: 0 further (fields written in-line) | Trigger exclusions logged: 1 (C3)

---

## Step 5: Benefit coverage matrix

| Metric | Stories that move it |
|---|---|
| M1: 30-day response rate | S2.1, S2.2, S2.3, S3.1, S3.2 |
| M2: Backlog size | S2.2, S3.1 |
| M3: ICO notices received | S4.2 (tracking), S3.2 (prevents incomplete cases) |
| M4: Time to customer acknowledgement / confirmation | S2.1, S4.1 |
| M5: Zero erroneous erasures of retention-mandatory records | S1.1, S1.2, S1.3, S2.4, S3.1 |

No metric gaps. No story gaps: every story links to at least one metric.

---

## Step 6: Scope accumulator

- MVP scope items (discovery): 5
- Stories written: 11
- Coverage: 5 of 5 MVP items covered
  - MVP1 intake → S2.1
  - MVP2 case workflow → S2.2, S2.3, S2.4
  - MVP3 deletion → S3.1, S3.2
  - MVP4 AML hold → S1.1, S1.2, S1.3
  - MVP5 audit log → S4.2
- Scope additions beyond MVP: 0 formal (see SN-1 to SN-4 below; these are gaps, not added stories)
- Post-MVP deferrals: 0 stories deferred; KYC, marketing consent, and portability remain out of scope as stated in discovery
- Stories with no metric linkage: 0

Scope ratio: 11 stories / 5 MVP items = 2.2. This is normal for decomposition into testable stories and is not drift.

✅ **Scope check passed.** No unexplained additions.

**Scope notes raised (not added to stories; need operator decision before DoR):**
- **SN-1: Identity verification for erasure requests.** Discovery does not specify how a requester is verified beyond login. I have assumed existing authentication is sufficient for MVP. This is a fraud risk. **Recommended option:** keep existing authentication for MVP and add a decision record. Confirm with the Privacy Officer.
- **SN-2: Four-eyes approval.** Single-officer approval assumed. **Recommended option:** confirm with legal whether dual approval is required.
- **SN-3: Backup deletion.** Not addressed in discovery. **Recommended option:** document as out of scope and record a retention position.
- **SN-4: Audit log retention.** **Recommended option:** set to at least the longest applicable retention (seven years) pending legal review.

---

## Step 7: NFR profile

Saved as: `artefacts/customer-data-rights/nfr-profile.md`

- **Performance targets:** None defined. The binding target is the 30-day response window (C1), not a latency target.
- **Security requirements:** Authenticated access for customers. Role-based access for Privacy Officer and AML Compliance Manager. Audit log immutability (S4.2).
- **Data classification:** Restricted (personal and transaction financial data).
- **Data residency:** Not stated in discovery. ⚠️ Must be confirmed. Cannot be assumed for a New Zealand bank.
- **Availability SLA:** Not defined. Recommended: confirm before DoR.
- **Compliance frameworks:** GDPR Art. 17 (C1); AML/CFT Act 2009 s.26 (C2); AML/CFT 7-year KYC provision (C3, out of MVP); ICO guidance (C4).

⚠️ **Regulatory clauses named. Human sign-off required before DoR.**

Status: Active. Reviewed at 2026-12-30.

---

## Open items before /definition-of-ready

1. **BLOCKER:** Legal determination on the C1/C2 split and whether sort code and account number are personal data (S1.1–S1.3).
2. Replace provisional metric IDs M1–M5 with exact names from `benefit-metric.md`.
3. Confirm the names of the four target databases. Needed for S3.1 ACs.
4. Resolve SN-1 to SN-4.
5. Confirm data residency and availability SLA.
6. Run `/bootstrap` to create `architecture-guardrails.md`.

---

## Canvas markers

**Program Design (feature granularity, saved in first epic, E1):**

```
---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    FORM[Erasure request form] --> CASE[Case workflow]\n    CASE --> AML[AML sign-off]\n    CASE --> EXEC[Deletion executor]\n    HOLD[AML hold service] --> EXEC\n    EXEC --> DB1[(Database 1)]\n    EXEC --> DB2[(Database 2)]\n    EXEC --> DB3[(Database 3)]\n    EXEC --> DB4[(Database 4)]\n    EXEC --> NOTIFY[Customer notice]\n    EXEC --> AUDIT[Audit log]"}}---
```

Note: component names are provisional. Replace with real module paths once the implementation design exists.

**Data Model:** Not emitted. Entity and column names must match real migration files, and none were provided. Emit once schema is known.

---

## Pipeline state

I can't write `.github/pipeline-state.json` in this run. Apply this update:

- `stage: "definition"`, `health: "green"`, `slicingStrategy: "risk-first"`
- Epics E1–E4 with stories nested in `epic.stories[]` as listed above
- Guardrails: `[]` (`architecture-guardrails.md` not read)
- Metric `contributingStories` backfill from the matrix above

Timing record: not written (no tool access). Please append one record for `definition` / `definition`.

**Learnings exit:** Skipped (non-interactive). Worth recording: the personal-data-in-transaction-records question is the critical path, and it should be settled by counsel before any hold logic is built.

**Estimate:** Skipped. Story count is 11 across 4 epics, with complexity concentrated in E1 and E3.

**Capture signal (for `workspace/capture-log.md`):**
- Legal classification gating E1 was the main design decision.
- Risk-first slicing chosen because of the C1/C2 legal dependency.
- C3 excluded from triggering because KYC is out of MVP.
- Identity verification and backup deletion surfaced as unaddressed gaps.

**Next step:** Resolve the blocker and the open items above, then run `/review` on E2–E4 first, since they are not blocked.