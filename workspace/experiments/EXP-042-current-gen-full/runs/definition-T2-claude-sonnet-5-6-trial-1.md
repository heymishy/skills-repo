# Definition: AML Transaction Monitoring Module

## Resolve these before build starts

1. **Go-live depends on validation that isn't booked.** Constraint 1 bars any live screening until independent validation passes. That takes an estimated 3–5 months from contract, and M1 can only be measured after go-live. To meet "sign-off within 6 months of build completion", the contract must be signed no later than 1–3 months after build completion. Start S3.1 now.
2. **Shadow running on live transactions is treated as prohibited.** I read "before any live transaction screening" to include it. Testing therefore uses synthetic data, and the current vendor process stays in place until activation.
3. **The regulatory citations need checking by Compliance.** This is from my background knowledge, not verified here:
   - Record keeping appears to sit around ss.49–51 of the AML/CFT Act, not s.24(1).
   - s.30 does not look like the reporting obligation.
   - The FMA may not be the relevant AML/CFT supervisor. Banks were supervised by the Reserve Bank, with a planned move to the DIA from July 2026.
   - I have kept your wording below. Please confirm the regulator, sections, assessor registration requirement and geographic separation rule.
4. **The latency targets differ.** Constraint 3 says *each* transaction within 60 seconds, while M1 says p99. The stories treat the constraint as a 100% requirement and M1 as the reported metric.
5. **The benefit metrics have gaps.** Nothing measures "zero transactions missed" or analyst alert handling.

## Choices made (nobody could confirm them)

| Decision | Choice |
|---|---|
| Scope | All four MVP items |
| Slicing strategy | **4, risk-first** (throughput, rule portability and validation are the main unknowns) |
| Epics | 3 epics, 13 stories |
| Architecture guardrails | ⚠️ `architecture-guardrails.md` was not available to this run, so no guardrail check was done |
| Domain tags | Omitted, because `standards/index.yml` could not be read |

**Constraint definitions** (referenced by ID in each story):
- **C1, validation gate:** independent validation by an FMA-registered assessor and AML Compliance Officer sign-off before any automated rule screens a live transaction.
- **C2, retention:** transaction records and screening decisions retained at a geographically separate location for at least 5 years.
- **C3, latency:** each transaction is screened within 60 seconds of event receipt at a sustained 2,000 TPS.

---

## Epic 1: Screening pipeline and throughput
**Slicing strategy:** risk-first. **Goal:** every transaction event gets a timely, correct screening decision.

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    STREAM[event ingest] --> ENGINE[screening engine]\n    RULES[rule store and watchlist] --> ENGINE\n    GATE[activation gate] --> ENGINE\n    ENGINE --> AUDIT[audit trail]\n    AUDIT --> REPLICA[separate-location replica]\n    ENGINE --> QUEUE[alert queue]\n    QUEUE --> AUDIT\n    QUEUE --> SAR[SAR workflow link]\n    STREAM --> RECON[reconciliation and monitoring]\n    AUDIT --> RECON"}}---

Suggested build order: S3.1 (starts immediately), S1.1, S1.2, S2.1, S1.3, S1.4, S1.6, then the rest.

### S1.1 Transaction event ingest (complexity 2)
**As a** Payments Operations Engineer, **I want** transaction events streamed to the screening engine as they occur, **so that** screening latency (M1) is no longer bound by batch timing.
- **AC1:** Given a published transaction event, when the engine receives it, then its transaction ID and receipt timestamp are recorded.
- **AC2:** Given the engine is unavailable, when events are published and it recovers, then every event is delivered and none is lost.
- **AC3:** Given the same event is delivered twice, when it is processed, then exactly one screening record exists.
- **AC4:** Given a malformed event, when it is received, then it is held in an exception store with a reason and raises an operational alert.

**Out of scope:** changes to payment origination; historical transactions.
**Architecture constraints:** C1 (no live stream is connected to active rules before activation), C2, C3. The stream is read-only.
**NFRs:** 2,000 TPS; encryption in transit. **Dependencies:** none.

---CANVAS-JSON: {"type":"data-model","title":"Data model: ingest","content":{"mermaid":"erDiagram\n    TRANSACTION_EVENT {\n        text transaction_id PK\n        timestamptz received_at\n        json payload\n    }"}}---

### S1.2 Rule library import and versioning (complexity 3)
**As a** Chief Compliance Officer, **I want** the vendor's rules imported as versioned rule sets, **so that** the assessor can validate a known, fixed rule set (M2).
- **AC1:** Given a vendor export, when it is imported, then a report lists every source rule as imported or rejected with a reason, and the totals match the export.
- **AC2:** Given an imported rule set, when any rule changes, then a new version is created and earlier versions remain retrievable.
- **AC3:** Given synthetic test cases with expected outcomes, when run against imported rules, then every mismatch is listed by rule ID.
- **AC4:** Given a failed import, when it ends, then the previous rule set version is unchanged.

**Out of scope:** writing new detection rules; a rule editing UI.
**Architecture constraints:** C1, C2, C3.
**NFRs:** restricted access to rule content. **Dependencies:** none. Needs a vendor export, which is untested. Try it first.
**Note:** this is a migration-type story. The `migration-story.md` template is recommended but was not available, so the standard format is used.

---CANVAS-JSON: {"type":"data-model","title":"Data model: rules","content":{"mermaid":"erDiagram\n    RULE_SET_VERSION ||--o{ RULE : contains\n    RULE_SET_VERSION {\n        text version_id PK\n        timestamptz created_at\n    }\n    RULE {\n        text rule_id PK\n        text version_id FK\n        json definition\n    }"}}---

### S1.3 Velocity and structuring detection (complexity 3)
**As an** AML Compliance Analyst, **I want** velocity and structuring patterns detected as transactions arrive, **so that** suspicious activity is surfaced within the M1 target.
- **AC1:** Given a velocity rule with a configured count and window, when an account exceeds it, then the decision is "alert" and names the rule.
- **AC2:** Given a structuring rule, when a series of sub-threshold transactions meets its configured pattern, then the decision is "alert".
- **AC3:** Given activity exactly at a configured boundary, when evaluated, then the outcome matches the rule's stated inclusive or exclusive definition.
- **AC4:** Given a rule fails to evaluate, when the transaction is processed, then it is marked "screening failed" and never "clear".

**Out of scope:** machine-learned detection; threshold tuning.
**Architecture constraints:** C1, C2, C3.
**NFRs:** correct under concurrent events for one account. **Dependencies:** s1.1, s1.2.

### S1.4 Counterparty watchlist matching (complexity 2)
**As an** AML Compliance Analyst, **I want** counterparties matched against the watchlist as transactions arrive, **so that** matches are surfaced within the M1 target.
- **AC1:** Given a listed counterparty, when its transaction is screened, then the decision is "alert" and records the matched entry and watchlist version.
- **AC2:** Given a new watchlist is loaded through the admin process, when the load succeeds, then later decisions record the new version.
- **AC3:** Given an invalid watchlist file, when loaded, then it is rejected and the previous version stays active.

**Out of scope:** watchlist management UI; new fuzzy-matching methods beyond those in the validated rules.
**Architecture constraints:** C1, C2, C3.
**NFRs:** admin-only loading, with each load logged. **Dependencies:** s1.1, s1.2.

---CANVAS-JSON: {"type":"data-model","title":"Data model: watchlist","content":{"mermaid":"erDiagram\n    WATCHLIST_VERSION ||--o{ WATCHLIST_ENTRY : contains\n    WATCHLIST_VERSION {\n        text version_id PK\n        timestamptz loaded_at\n        text loaded_by\n    }\n    WATCHLIST_ENTRY {\n        text entry_id PK\n        text version_id FK\n        text name\n    }"}}---

### S1.5 Completeness reconciliation and monitoring (complexity 2) ⚠️ Scope note
**As a** Payments Operations Engineer, **I want** to see latency, backlog and unscreened transactions, **so that** M1 is measurable and missed transactions are caught (proposed M3).
- **AC1:** Given a 24-hour window, when reconciliation runs against the source transaction record, then every transaction without a decision is listed.
- **AC2:** Given any transaction without a decision 60 seconds after receipt, when detected, then an operational alert is raised.
- **AC3:** Given processing is under way, when the dashboard is viewed, then it shows p99 latency, maximum latency and queue depth.

**Out of scope:** giving operations staff access to alert content.
**Architecture constraints:** C2.
**NFRs:** no customer data on the dashboard. **Dependencies:** s1.1, s2.1.

**Scope note:** this is not one of the four MVP items. It is needed to measure M1 and the "zero missed" indicator. I recommend adding it to the MVP, pending approver agreement.

---CANVAS-JSON: {"type":"data-model","title":"Data model: reconciliation","content":{"mermaid":"erDiagram\n    TRANSACTION_EVENT ||--o| RECONCILIATION_EXCEPTION : raises\n    RECONCILIATION_EXCEPTION {\n        text exception_id PK\n        text transaction_id FK\n        timestamptz detected_at\n    }"}}---

### S1.6 Sustained peak load proof (complexity 3)
**As a** Chief Compliance Officer, **I want** evidence that screening holds at 2,000 TPS, **so that** M1 is proven before activation.
- **AC1:** Given synthetic load at 2,000 TPS for 60 minutes (proposed duration), when the run ends, then p99 and maximum latency are both under 60 seconds.
- **AC2:** Given the same run, when reconciled, then the number of decisions equals the number of unique events sent.
- **AC3:** Given the same run, when queue depth is plotted, then it shows no sustained growth.

**Out of scope:** tests with live transactions; capacity beyond 2,000 TPS.
**Architecture constraints:** C1 (synthetic data only), C3.
**NFRs:** production-equivalent environment. Its availability is **unconfirmed**. If there is none, defer these ACs and log a SCOPE decision.
**Dependencies:** s1.1, s1.3, s1.4, s2.1, s2.2. Run an early partial test after S1.3 so problems surface sooner.

---

## Epic 2: Records and analyst workflow
**Slicing strategy:** risk-first. **Goal:** every decision is evidenced, retained and actionable.

### S2.1 Screening decision audit trail (complexity 2)
**As a** Chief Compliance Officer, **I want** every decision recorded with its basis, **so that** the assessor and regulator can verify it (M2).
- **AC1:** Given any screening decision, when it is made, then the record holds the rule version, watchlist version, inputs, output and timestamp.
- **AC2:** Given an existing record, when any user or service tries to change or delete it, then the attempt is refused and logged.
- **AC3:** Given a transaction ID, when an authorised user queries it, then all its decisions and analyst actions are returned in time order.
- **AC4:** Given the audit write fails, when screening runs, then the transaction stays pending, is retried and raises an operational alert.

**Out of scope:** reporting dashboards.
**Architecture constraints:** C2, C3.
**NFRs:** encryption at rest; role-based read access. **Dependencies:** s1.1.

---CANVAS-JSON: {"type":"data-model","title":"Data model: audit","content":{"mermaid":"erDiagram\n    TRANSACTION_EVENT ||--o{ SCREENING_DECISION : has\n    SCREENING_DECISION {\n        text decision_id PK\n        text transaction_id FK\n        text rule_version_id FK\n        text watchlist_version_id FK\n        json inputs\n        text outcome\n        timestamptz decided_at\n    }"}}---

### S2.2 Separate-location retention (complexity 3)
**As a** Chief Compliance Officer, **I want** records and decisions held at a separate location for at least 5 years, **so that** the validation and compliance evidence behind M2 is complete.
- **AC1:** Given a new record, when written, then a copy appears at the separate location within 15 minutes (proposed target).
- **AC2:** Given a record younger than 5 years, when deletion is attempted at either location, then it is refused.
- **AC3:** Given the primary is unavailable, when a sample is retrieved from the separate location, then the records are complete and match by checksum.
- **AC4:** Given replication falls behind its target, when detected, then an operational alert is raised.

**Out of scope:** disaster recovery of the screening engine; archiving historical transactions.
**Architecture constraints:** C2, C3 (replication must not block screening).
**NFRs:** encrypted in transit and at rest. The second site's availability is unconfirmed.
**Dependencies:** s1.1, s2.1.
**Open question:** when does the 5-year period start for each record type?

### S2.3 Alert queue and analyst review (complexity 2)
**As an** AML Compliance Analyst, **I want** a queue of current alerts with their evidence, **so that** I can act promptly (proposed M4).
- **AC1:** Given an "alert" decision, when it is recorded, then it appears in the queue with the transaction, triggering rule and age.
- **AC2:** Given an open alert, when an analyst dismisses or escalates it, then a reason is required and the action, user and time are audited.
- **AC3:** Given two analysts open one alert, when one has claimed it, then the other cannot action it.
- **AC4:** Given a user without the analyst role, when they request the queue, then access is refused.

**Out of scope:** automated dispositions; bulk closure.
**Architecture constraints:** C2.
**NFRs:** alert data is Restricted. **Dependencies:** s1.3, s1.4, s2.1.

---CANVAS-JSON: {"type":"data-model","title":"Data model: alerts","content":{"mermaid":"erDiagram\n    SCREENING_DECISION ||--o| ALERT : raises\n    ALERT ||--o{ ANALYST_ACTION : receives\n    ALERT {\n        text alert_id PK\n        text decision_id FK\n        text status\n        text claimed_by\n    }\n    ANALYST_ACTION {\n        text action_id PK\n        text alert_id FK\n        text user_id\n        text action\n        text reason\n        timestamptz acted_at\n    }"}}---

### S2.4 SAR workflow linkage (complexity 2)
**As an** AML Compliance Analyst, **I want** escalated alerts linked to their SAR case, **so that** I can file within the required window (proposed M4).
- **AC1:** Given an escalated alert, when the analyst starts a SAR, then an evidence summary containing transaction, rule and decision history is produced.
- **AC2:** Given a SAR case reference, when the analyst records it, then it is stored against the alert and audited.
- **AC3:** Given an escalated alert with no case reference, when the queue is viewed, then it is shown as "SAR pending" with its age.

**Out of scope:** automated filing; direct integration with the case or filing system.
**Architecture constraints:** C2.
**NFRs:** SAR information is visible only to authorised compliance roles. **Dependencies:** s2.3.

Direct integration is deferred because no target system is identified. Revisit once one is confirmed and testable.

---CANVAS-JSON: {"type":"data-model","title":"Data model: SAR link","content":{"mermaid":"erDiagram\n    ALERT ||--o| SAR_LINK : has\n    SAR_LINK {\n        text alert_id FK\n        text case_reference\n        timestamptz linked_at\n    }"}}---

---

## Epic 3: Validation and controlled activation
**Slicing strategy:** risk-first. **Goal:** reach a lawful go-live.

### S3.1 Engage the independent assessor (complexity 1) ⚠️ Scope note
**As a** Chief Compliance Officer, **I want** an assessor contracted with an agreed plan, **so that** sign-off (M2) is not left to the end.
- **AC1:** Given assessor selection, when the contract is signed, then the assessor's required registration is evidenced on file.
- **AC2:** Given the contract, when planning completes, then a dated plan lists required evidence, entry criteria and target sign-off date.
- **AC3:** Given the shadow-running question, when it is put to Compliance and the assessor, then a written ruling is recorded.

**Out of scope:** performing the validation. **Architecture constraints:** none (no system change). **NFRs:** none. **Dependencies:** none. Start immediately.

### S3.2 Validation evidence pack (complexity 2) ⚠️ Scope note
**As a** Chief Compliance Officer, **I want** a traceable evidence pack, **so that** the assessor can reach a sign-off decision (M2).
- **AC1:** Given a frozen rule set version, when the pack is produced, then every rule has test cases, expected results and actual results.
- **AC2:** Given the pack, when a sampled result is traced, then it matches an audit record with the same rule version.
- **AC3:** Given assessor findings, when they are logged, then each has an owner, a status and a retest result where the rules changed.

**Out of scope:** the assessor's own work. **Architecture constraints:** none (documentation and evidence only). **NFRs:** synthetic data only.
**Dependencies:** s1.2, s1.3, s1.4, s1.6, s2.1, s3.1.

### S3.3 Activation gate (complexity 2) ⚠️ Scope note
**As a** Chief Compliance Officer, **I want** live screening blocked until sign-offs are recorded, **so that** activation happens only after M2 is met.
- **AC1:** Given a rule set version without both sign-offs, when activation on live transactions is attempted, then it is refused and logged.
- **AC2:** Given both sign-offs for a version, when an authorised user activates it, then the user, time, version and sign-off references are audited.
- **AC3:** Given an active version, when a changed version is loaded, then it stays inactive until its own approval is recorded.

**Out of scope:** decommissioning the vendor batch process.
**Architecture constraints:** C1, C3.
**NFRs:** separation of loader and activator roles. **Dependencies:** s1.2, s2.1.
**Open question:** which rule or watchlist changes require full revalidation?

---CANVAS-JSON: {"type":"data-model","title":"Data model: activation","content":{"mermaid":"erDiagram\n    RULE_SET_VERSION ||--o| ACTIVATION : approved_by\n    ACTIVATION {\n        text version_id FK\n        text assessor_signoff_ref\n        text officer_signoff_ref\n        text activated_by\n        timestamptz activated_at\n    }"}}---

All data entities are proposed and new. No migration files were available to check names or reuse against (ADR-026).

---

## Regulated constraint propagation (Step 4a)

| Constraint | Triggering stories | Result |
|---|---|---|
| C1 validation gate | 1.1, 1.2, 1.3, 1.4, 1.6, 3.3 | ✅ Present in each |
| C2 retention | 1.1–1.5, 2.1–2.4 | ✅ Present in each |
| C3 latency | 1.1–1.4, 1.6, 2.1, 2.2, 3.3 | ✅ Present in each |

## Benefit coverage matrix

| Metric | Stories that move it |
|---|---|
| M1 Screening latency | 1.1, 1.3, 1.4, 1.5, 1.6 |
| M2 Regulatory sign-off | 1.2, 2.1, 2.2, 3.1, 3.2, 3.3 |
| *Proposed M3:* zero missed transactions in 24 hours | 1.5 (supported by 1.1) |
| *Proposed M4:* alert-to-SAR timeliness, target to be set | 2.3, 2.4 |

⚠️ **STORY GAP:** S2.3 and S2.4 move neither approved metric. They deliver MVP item 3, so I recommend keeping them and approving M4. M3 and M4 are **not approved**.

## Scope accumulator

| MVP item | Stories |
|---|---|
| 1. Real-time stream | 1.1, 1.6 |
| 2. Configurable rules | 1.2, 1.3, 1.4 |
| 3. Alert queue and SAR link | 2.3, 2.4 |
| 4. Audit trail | 2.1, 2.2 |

- **Coverage:** 4 of 4 MVP items.
- **Ratio:** 13 stories to 4 items (3.25). The nine stories mapped above reflect normal splitting.
- ⚠️ **Additions pending approval:** 1.5, 3.1, 3.2 and 3.3. They come from the success indicators and Constraint 1, not the MVP list. I recommend adding them to the discovery MVP.
- **Deferred:** direct SAR system integration.

## NFR profile

| Area | Requirement |
|---|---|
| Performance | 2,000 TPS sustained; each transaction within 60 seconds |
| Security | Role-based access, encryption in transit and at rest, immutable audit |
| Data classification | Restricted (proposed) |
| Data residency | Geographically separate copy; permitted countries **not defined** |
| Availability SLA | **Not defined**, and needed because screening is real-time |
| Compliance | AML/CFT Act 2009; FMA Model Risk Policy (both subject to item 3 above) |

Named regulatory clauses need human sign-off before Definition of Ready.

## Decisions to log
- **SCOPE:** four additions proposed; SAR integration deferred.
- **DESIGN:** risk-first slicing; no shadow running unless ruled permissible.
- **ASSUMPTION:** load-test and second-site environments exist (unconfirmed).

## Status
These artefacts exist only in this reply. I had no file tools, so **pipeline state, timing records, epic and story files, the NFR profile and the coverage matrix were not written**.

**Next:** book the assessor (S3.1), get approval for the scope additions and M3/M4, then run `/review`. `/estimate` and the learnings step are skipped for now.