# Definition: AML Transaction Monitoring Module

**Nothing has been saved.** I have no file tools in this run, so the artefacts below are ready to save, and pipeline state and timing have not been written. I could not read the repo's templates, `architecture-guardrails.md`, standards index, reference folder or migration files.

**Result:** 3 epics and 12 stories, sliced risk-first. All 4 MVP items are covered.

## Resolve these first

1. **The assessor is not engaged, and nothing can go live without them.** Discovery estimates 3-5 months from contract to sign-off, against a target of 6 months from build completion. Discovery is also nearly nine months old, so confirm whether this has moved. Start contracting now, not after build.
2. **C1 rules out shadow running on live data.** It bars "any live transaction screening" before validation. Load and accuracy testing therefore use synthetic data, and the vendor batch process must continue until activation.
3. **M1 is looser than C3.** C3 requires *each* transaction within 60 seconds, while M1 allows 1% to exceed it (20 per second at peak). Stories use the stricter C3.
4. **Legal should check the citations and supervisor.** From memory, suspicious activity reporting is around s.40 and record keeping around s.49, not s.30 and s.24(1). I also don't recall the Act requiring geographic separation. The FMA may not be this bank's AML/CFT supervisor. I kept the discovery wording as binding.
5. **The metrics have gaps.** "Zero transactions missed" has no metric, and nothing measures analyst outcomes. M2 also omits discovery's 6-month deadline.

## Steps 1-3: Scope, strategy and epics

**Entry check:** ✅ Discovery is approved, and the active benefit-metric artefact has two metrics with targets.

**Slicing strategy: 4, risk-first.** Rule import, peak throughput and validation lead time are all unproven, and any one could invalidate the plan.

| Epic | Stories | Rationale |
|---|---|---|
| E1 Real-time screening engine | 5 | Retires throughput and rule-import risk |
| E2 Model governance and evidence | 4 | Everything required before lawful activation |
| E3 Alert handling and operational visibility | 3 | Makes decisions usable and measurable |

**Build order**
1. s1-1, s1-2
2. s1-3, s1-4, s2-1
3. s1-5, s2-2, s2-3, s2-4
4. s3-1, s3-2, s3-3

**Constraint key**
- **C1:** AML Compliance Officer sign-off and independent validation by an FMA-registered assessor before any live screening.
- **C2:** Transaction records and screening decisions retained at a geographically separate location for at least 5 years.
- **C3:** Each transaction processed within 60 seconds of event receipt at a sustained 2,000 TPS.

---

## Epic 1: Real-time screening engine
`epics/e1-screening-engine.md`

**Goal:** Every transaction event receives a screening decision within 60 seconds at peak load.
**Slicing strategy:** Risk-first
**Metrics:** M1, M2
**Guardrails:** Not available at definition
**Out of scope:** Payment origination changes, watchlist UI, historical re-screening

Module names below are illustrative because the repo was not visible.

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    SRC[Transaction event source] --> ING[event-ingest]\n    IMP[rule-import] --> REG[rule-registry]\n    GATE[activation-gate] --> REG\n    ING --> ENG[screening-engine]\n    REG --> ENG\n    ENG --> PAT[pattern-rules]\n    ENG --> WL[watchlist-matcher]\n    ENG --> AUD[decision-audit]\n    AUD --> RET[retention-replicator]\n    AUD --> Q[alert-queue]\n    Q --> SAR[sar-link]\n    AUD --> PACK[validation-pack]\n    ING --> MON[screening-monitor]\n    AUD --> MON"}}---

### s1-1: Ingest transaction events in real time
`stories/s1-1-event-stream-ingest.md`

**As a** Payments Operations Engineer, **I want** transaction events streamed to the screening engine as they occur, **so that** batch delay is removed and M1 (screening latency) can reach under 60 seconds.

**Acceptance criteria**
- **AC1:** Given a valid synthetic event, when it is published, then it is recorded once with its transaction ID and receipt timestamp and is available for screening.
- **AC2:** Given an event is delivered twice, when both copies arrive, then one transaction record exists and the duplicate is logged.
- **AC3:** Given a malformed event, when it is received, then it goes to an exception list with a reason and raises an operational alert.
- **AC4:** Given 2,000 synthetic TPS for 60 minutes, when the run ends, then published events equal recorded plus exception-listed events.
- **AC5:** Given the consumer restarts mid-stream, when it resumes, then no published event is missing.

**Architecture constraints**
- C1: no live events are passed to screening before activation.
- C2: transaction records are in retention scope.
- C3: receipt timestamp starts the 60-second clock.
- Access to transaction events is read-only.

**Dependencies:** Upstream: none. An event source and a non-production stream are needed.
**Out of scope:** Changing origination systems; backfilling past transactions.
**NFRs:** Encrypted in transit and at rest; no account data in application logs.
**Complexity:** 3 | **Scope stability:** Unstable (volume untested)

---CANVAS-JSON: {"type":"data-model","title":"Data model: s1-1","content":{"mermaid":"erDiagram\n    TRANSACTION_EVENTS {\n        uuid id PK\n        text transaction_id UK\n        timestamptz received_at\n        jsonb payload\n    }\n    INGEST_EXCEPTIONS {\n        uuid id PK\n        text reason\n        timestamptz received_at\n    }"}}---

### s1-2: Import the vendor rule library as a versioned rule set
`stories/s1-2-rule-library-import.md`

**As a** Chief Compliance Officer, **I want** the vendor's rules imported into a versioned rule set with every gap reported, **so that** the assessor validates a known, complete model and M2 (regulatory sign-off) is achievable.

**Acceptance criteria**
- **AC1:** Given a vendor export file, when it is imported, then a draft rule set is created with a unique version and content hash.
- **AC2:** Given an export containing unsupported rules, when it is imported, then each is listed with its ID and reason, and imported plus unsupported rules equals total rules.
- **AC3:** Given an existing version, when a threshold or parameter changes, then a new draft version is created and the earlier version is unchanged.
- **AC4:** Given a user without the rule administrator role, when they attempt an import or edit, then it is refused and logged.

**Architecture constraints**
- C1: imported rules are draft and cannot screen live transactions.
- C2: rule versions referenced by retained decisions stay retrievable for the same period.
- C3: imported rules must fit within the 60-second limit.

**Dependencies:** Upstream: none. Needs the full vendor export.
**Out of scope:** Rule-authoring UI; rewriting unsupported rules, which needs a compliance decision.
**NFRs:** Role-based access; all changes attributable.
**Complexity:** 3 | **Scope stability:** Unstable (full export untested)

---CANVAS-JSON: {"type":"data-model","title":"Data model: s1-2","content":{"mermaid":"erDiagram\n    RULE_SET_VERSIONS {\n        uuid id PK\n        text version UK\n        text content_hash\n        text status\n        timestamptz created_at\n    }\n    RULES {\n        uuid id PK\n        uuid rule_set_version_id FK\n        text rule_type\n        jsonb parameters\n    }\n    RULE_SET_VERSIONS ||--o{ RULES : contains"}}---

### s1-3: Detect velocity and structuring patterns
`stories/s1-3-pattern-detection.md`

**As an** AML Compliance Analyst, **I want** velocity and structuring patterns detected as transactions arrive, **so that** suspicious patterns are identified within the M1 (screening latency) target.

**Acceptance criteria**
- **AC1:** Given a velocity rule of N transactions in a time window, when an account's count meets the configured trigger, then the decision is "alert" and names the rule and contributing transactions.
- **AC2:** Given a structuring rule, when transactions individually below the threshold together meet its aggregate condition, then the decision is "alert" and lists them.
- **AC3:** Given activity just below each trigger, when it is screened, then that rule does not match.
- **AC4:** Given two rule versions with different parameters, when the same synthetic data is screened with each, then each result reflects its own version's parameters.
- **AC5:** Given a rule fails to evaluate, when screening completes, then the transaction is marked "screening error" and raised for attention, never "clear".

**Architecture constraints**
- C1: detection logic is part of the validated model.
- C2: every decision produced is in retention scope.
- C3: evaluation counts towards the 60 seconds.

**Dependencies:** Upstream: s1-1, s1-2.
**Out of scope:** Machine-learning detection; patterns beyond velocity and structuring.
**NFRs:** The same input, history and rule version always give the same result.
**Complexity:** 3 | **Scope stability:** Unstable (depends on import results)

---CANVAS-JSON: {"type":"data-model","title":"Data model: s1-3","content":{"mermaid":"erDiagram\n    TRANSACTION_EVENTS {\n        uuid id PK\n        text transaction_id UK\n        timestamptz received_at\n        jsonb payload\n    }\n    RULE_SET_VERSIONS {\n        uuid id PK\n        text version UK\n    }\n    RULES {\n        uuid id PK\n        uuid rule_set_version_id FK\n        text rule_type\n        jsonb parameters\n    }\n    RULE_SET_VERSIONS ||--o{ RULES : contains"}}---

### s1-4: Match counterparties against the watchlist
`stories/s1-4-watchlist-matching.md`

**As an** AML Compliance Analyst, **I want** counterparties checked against the loaded watchlist, **so that** listed parties are identified within the M1 (screening latency) target.

**Acceptance criteria**
- **AC1:** Given a counterparty matching a watchlist entry under the configured match rule, when it is screened, then the decision is "alert" and names the entry and watchlist version.
- **AC2:** Given a counterparty matching no entry, when it is screened, then no watchlist match is recorded.
- **AC3:** Given an administrator loads a valid file, when the load completes, then a new watchlist version exists with its entry count and loader identity.
- **AC4:** Given an invalid file, when it is loaded, then the whole load is rejected and the previous version stays in use.

**Architecture constraints**
- C1: matching logic and its configuration are part of the validated model.
- C2: match decisions and referenced watchlist versions are retained.
- C3: matching counts towards the 60 seconds.

**Dependencies:** Upstream: s1-1, s1-2.
**Out of scope:** Watchlist management UI; automated list feeds.
**NFRs:** Watchlist data restricted to authorised roles.
**Complexity:** 2 | **Scope stability:** Unstable (match tolerance undefined)

---CANVAS-JSON: {"type":"data-model","title":"Data model: s1-4","content":{"mermaid":"erDiagram\n    WATCHLIST_VERSIONS {\n        uuid id PK\n        text version UK\n        integer entry_count\n        text loaded_by\n    }\n    WATCHLIST_ENTRIES {\n        uuid id PK\n        uuid watchlist_version_id FK\n        text party_name\n    }\n    TRANSACTION_EVENTS {\n        uuid id PK\n        text transaction_id UK\n        jsonb payload\n    }\n    WATCHLIST_VERSIONS ||--o{ WATCHLIST_ENTRIES : contains"}}---

### s1-5: Prove screening latency at sustained peak load
`stories/s1-5-peak-load-proof.md`

**As a** Payments Operations Engineer, **I want** the full screening path tested at sustained peak load, **so that** we know M1 (screening latency) is achievable before go-live.

**Acceptance criteria**
- **AC1:** Given the full candidate rule set and watchlist, when 2,000 synthetic TPS run for 60 minutes, then every transaction has a recorded decision within 60 seconds of receipt.
- **AC2:** Given the same run, when results are reported, then p50, p95, p99 and maximum latency are shown.
- **AC3:** Given the same run, when it ends, then the unscreened backlog shows no sustained growth and all 7.2 million transactions have a decision.
- **AC4:** Given one processing instance is stopped during a peak run, when processing recovers, then no transaction is missing and any over 60 seconds are listed.

**Architecture constraints**
- C1: synthetic data only; results go into the validation pack.
- C3: this story verifies the constraint, including audit writes.

**Dependencies:** Upstream: s1-1, s1-2, s1-3, s1-4, s2-1. Needs a production-like environment.
**Out of scope:** Load above 2,000 TPS; production latency, which M1 measures after go-live.
**NFRs:** Repeatable from a recorded configuration.
**Complexity:** 3 | **Scope stability:** Unstable (60-minute duration is my assumption)

---

## Epic 2: Model governance and evidence
`epics/e2-model-governance.md`

**Goal:** Every decision is evidenced and retained, and no unapproved model can screen live transactions.
**Slicing strategy:** Risk-first
**Metrics:** M1, M2
**Guardrails:** Not available at definition
**Out of scope:** Performing the independent validation itself

### s2-1: Record a full audit trail for every decision
`stories/s2-1-decision-audit-trail.md`

**As a** Chief Compliance Officer, **I want** every screening decision recorded with its complete basis, **so that** the assessor can trace any result, supporting M2 (regulatory sign-off).

**Acceptance criteria**
- **AC1:** Given a transaction is screened, when the decision is made, then the record holds rule set version, watchlist version, inputs, output and timestamp, whether the result is alert, clear or error.
- **AC2:** Given an audit record exists, when any user or service account tries to alter or delete it within the retention period, then it is refused and logged.
- **AC3:** Given the audit store is unavailable, when a transaction is screened, then no decision is released, and the transaction stays pending and is alerted on.
- **AC4:** Given a past decision, when it is replayed in a non-production environment with its recorded inputs and versions, then the output is identical.
- **AC5:** Given an analyst action event, when it is received, then it is appended with user, action and time, leaving the original record unchanged.

**Architecture constraints**
- C1: provides the traceability evidence for validation.
- C2: decision records are in retention scope.
- C3: audit writes are inside the 60-second path.

**Dependencies:** Upstream: s1-1, s1-2, s1-3, s1-4.
**Out of scope:** Audit reporting UI; off-site copies (s2-2).
**NFRs:** Append-only; reads restricted and logged.
**Complexity:** 3 | **Scope stability:** Stable

---CANVAS-JSON: {"type":"data-model","title":"Data model: s2-1","content":{"mermaid":"erDiagram\n    TRANSACTION_EVENTS {\n        uuid id PK\n        text transaction_id UK\n    }\n    RULE_SET_VERSIONS {\n        uuid id PK\n        text version UK\n    }\n    WATCHLIST_VERSIONS {\n        uuid id PK\n        text version UK\n    }\n    SCREENING_DECISIONS {\n        uuid id PK\n        uuid transaction_event_id FK\n        uuid rule_set_version_id FK\n        uuid watchlist_version_id FK\n        jsonb inputs\n        jsonb output\n        timestamptz decided_at\n    }\n    ANALYST_ACTIONS {\n        uuid id PK\n        uuid screening_decision_id FK\n        text user_id\n        text action\n        timestamptz acted_at\n    }\n    TRANSACTION_EVENTS ||--o{ SCREENING_DECISIONS : screened_by\n    RULE_SET_VERSIONS ||--o{ SCREENING_DECISIONS : applied_in\n    WATCHLIST_VERSIONS ||--o{ SCREENING_DECISIONS : used_in\n    SCREENING_DECISIONS ||--o{ ANALYST_ACTIONS : has"}}---

### s2-2: Retain records at a separate location for five years
`stories/s2-2-offsite-retention.md`

**As a** Chief Compliance Officer, **I want** transaction and decision records kept at a geographically separate location for at least five years, **so that** record-keeping gaps do not undermine M2 (regulatory sign-off).

**Acceptance criteria**
- **AC1:** Given a new transaction, decision or analyst action record, when replication runs, then a checksum-matched copy exists at the separate location.
- **AC2:** Given a record under five years old, when deletion is attempted at either location, then it is refused and logged.
- **AC3:** Given the separate location is unreachable, when records are created, then they queue without loss, raise an alert and replicate on recovery.
- **AC4:** Given the primary store is unavailable, when a sample of records is requested from the separate location, then each is returned with its rule set and watchlist versions.

**Architecture constraints**
- C2: this story implements the constraint, and must be complete before activation.
- Replication is asynchronous, outside the C3 path.

**Dependencies:** Upstream: s1-1, s1-2, s1-4, s2-1. Needs an approved secondary location.
**Out of scope:** Disposal after five years; records from the existing vendor process.
**NFRs:** Encrypted at both sites; residency approved before provisioning.
**Complexity:** 2 | **Scope stability:** Unstable (location, replication lag limit and retention start date undefined)

---CANVAS-JSON: {"type":"data-model","title":"Data model: s2-2","content":{"mermaid":"erDiagram\n    TRANSACTION_EVENTS {\n        uuid id PK\n    }\n    SCREENING_DECISIONS {\n        uuid id PK\n    }\n    ANALYST_ACTIONS {\n        uuid id PK\n    }\n    RETENTION_COPIES {\n        uuid id PK\n        text record_type\n        uuid record_id\n        text checksum\n        timestamptz replicated_at\n        timestamptz retain_until\n    }\n    TRANSACTION_EVENTS ||--o{ RETENTION_COPIES : copied_as\n    SCREENING_DECISIONS ||--o{ RETENTION_COPIES : copied_as\n    ANALYST_ACTIONS ||--o{ RETENTION_COPIES : copied_as"}}---

### s2-3: Block live screening until sign-off is recorded
`stories/s2-3-rule-activation-gate.md`

> ⚠️ **SCOPE NOTE:** Not a listed MVP item, but C1 cannot be enforced without it. **Option 1 taken:** add to MVP scope.

**As a** Chief Compliance Officer, **I want** live screening blocked until the exact rule set has both required approvals, **so that** an unvalidated model cannot run and jeopardise M2 (regulatory sign-off).

**Acceptance criteria**
- **AC1:** Given a rule set lacks either the assessor's validation reference or the AML Compliance Officer's sign-off, when activation is attempted, then it is refused and the missing approval is named.
- **AC2:** Given both approvals match the rule set's content hash, when an authorised user activates it, then it becomes active and the user, time and approvals are recorded.
- **AC3:** Given an approved rule set is changed, when activation of the new version is attempted, then the earlier approvals do not apply and it is refused.
- **AC4:** Given no active rule set, when a live-source event reaches the engine, then it is not screened and is reported as "not screened: no active rule set".
- **AC5:** Given a user who edited a rule set, when they attempt to record its AML Compliance Officer sign-off, then it is refused.

**Architecture constraints**
- C1: this story enforces the gate. Tests use synthetic approval records in non-production only.
- No configuration flag or administrator role can bypass the gate.

**Dependencies:** Upstream: s1-1, s1-2.
**Out of scope:** Obtaining the approvals; electronic signature integration.
**NFRs:** Separation of duties; all attempts logged.
**Complexity:** 2 | **Scope stability:** Unstable (treatment of minor rule changes needs assessor agreement)

---CANVAS-JSON: {"type":"data-model","title":"Data model: s2-3","content":{"mermaid":"erDiagram\n    RULE_SET_VERSIONS {\n        uuid id PK\n        text version UK\n        text content_hash\n        text status\n    }\n    RULE_SET_APPROVALS {\n        uuid id PK\n        uuid rule_set_version_id FK\n        text approval_type\n        text content_hash\n        text approved_by\n        text evidence_reference\n        timestamptz approved_at\n    }\n    RULE_SET_VERSIONS ||--o{ RULE_SET_APPROVALS : requires"}}---

### s2-4: Produce the model validation evidence pack
`stories/s2-4-validation-evidence-pack.md`

> ⚠️ **SCOPE NOTE:** Not a listed MVP item, but the assessor needs evidence and M2 depends on it. **Option 1 taken:** add to MVP scope.

**As a** Chief Compliance Officer, **I want** a complete evidence pack for a specific rule set version, **so that** the assessor can begin work without delay and M2 (regulatory sign-off) is reached sooner.

**Acceptance criteria**
- **AC1:** Given a candidate rule set, when a pack is generated, then it contains the rule inventory, parameters, unsupported-rule list, test results, load results and sample decision traces, all tied to one content hash.
- **AC2:** Given a labelled synthetic dataset, when the pack is generated, then it reports detected, missed and falsely alerted cases for each rule.
- **AC3:** Given a required section has no evidence, when generation is attempted, then the pack is marked incomplete and names the section.
- **AC4:** Given the rule set changes after generation, when the pack is viewed, then it is marked superseded.

**Architecture constraints**
- C1: this pack is the input to independent validation; no live transactions are screened to create it.

**Dependencies:** Upstream: s1-2, s1-3, s1-4, s1-5, s2-1. `[External: assessor engagement, owner to be assigned; not yet operator-confirmed]`
**Out of scope:** The assessor's work and decision; vendor contracting; re-screening historical transactions.
**NFRs:** Contains no real customer data; access restricted.
**Complexity:** 2 | **Scope stability:** Unstable (assessor's evidence requirements unknown)

---

## Epic 3: Alert handling and operational visibility
`epics/e3-alerts-and-visibility.md`

**Goal:** Analysts can act on alerts promptly, and operations can prove every transaction was screened on time.
**Slicing strategy:** Risk-first
**Metrics:** M1
**Guardrails:** Not available at definition
**Out of scope:** Automated SAR filing

### s3-1: Review alerts in a live queue
`stories/s3-1-alert-queue.md`

**As an** AML Compliance Analyst, **I want** alerts in a live queue with the reasons behind them, **so that** the faster decisions measured by M1 (screening latency) reach me instead of waiting for a daily report.

**Acceptance criteria**
- **AC1:** Given an "alert" or "screening error" decision, when it is recorded, then one queue item appears showing transaction, reason, rule version and age.
- **AC2:** Given open alerts, when an analyst opens the queue, then they are ordered oldest first and can be filtered by rule type and status.
- **AC3:** Given two analysts claim the same alert, when both submit, then one succeeds and the other sees who holds it.
- **AC4:** Given an analyst dismisses an alert, when no reason is entered, then it is refused; with a reason, the action is added to the audit trail.
- **AC5:** Given a user without the analyst role, when they open the queue, then access is refused.

**Architecture constraints**
- C2: analyst actions are part of the retained decision record.

**Dependencies:** Upstream: s2-1.
**Out of scope:** Risk scoring; automatic assignment; bulk dismissal.
**NFRs:** Keyboard operable, WCAG 2.1 AA (proposed); access logged.
**Complexity:** 2 | **Scope stability:** Stable

---CANVAS-JSON: {"type":"data-model","title":"Data model: s3-1","content":{"mermaid":"erDiagram\n    SCREENING_DECISIONS {\n        uuid id PK\n        jsonb output\n    }\n    ALERTS {\n        uuid id PK\n        uuid screening_decision_id FK\n        text status\n        text claimed_by\n        timestamptz created_at\n    }\n    ANALYST_ACTIONS {\n        uuid id PK\n        uuid screening_decision_id FK\n        text user_id\n        text action\n        timestamptz acted_at\n    }\n    SCREENING_DECISIONS ||--o| ALERTS : raises\n    SCREENING_DECISIONS ||--o{ ANALYST_ACTIONS : has"}}---

### s3-2: Link an alert to the SAR-filing workflow
`stories/s3-2-sar-workflow-link.md`

**As an** AML Compliance Analyst, **I want** to refer an alert into the SAR-filing workflow with its evidence attached, **so that** time saved through M1 (screening latency) is not lost to re-keying.

**Acceptance criteria**
- **AC1:** Given a claimed alert, when the analyst refers it, then a referral matching the agreed interface contract is sent with the alert, transaction and decision references.
- **AC2:** Given the workflow returns a case reference, when it is received, then it appears on the alert and in the audit trail.
- **AC3:** Given the workflow is unavailable, when a referral is made, then the alert shows "referral pending", is retried and creates no duplicate case.
- **AC4:** Given a user outside the authorised compliance roles, when they view any screen or log available to them, then no referral or SAR status is visible.

**Architecture constraints**
- C2: referral actions and case references are retained with the decision.
- Referral never submits a SAR.

**Dependencies:** Upstream: s2-1, s3-1. `[External: SAR-filing workflow interface; not yet operator-confirmed]`
**Out of scope:** Filing, drafting or approving SARs. Confirmation against the real workflow is deferred (D-05).
**NFRs:** SAR-related information is confidential; Legal to confirm disclosure limits.
**Complexity:** 2 | **Scope stability:** Unstable (interface unknown)

---CANVAS-JSON: {"type":"data-model","title":"Data model: s3-2","content":{"mermaid":"erDiagram\n    ALERTS {\n        uuid id PK\n        uuid screening_decision_id FK\n        text status\n    }\n    SAR_REFERRALS {\n        uuid id PK\n        uuid alert_id FK\n        text case_reference\n        text status\n        timestamptz referred_at\n    }\n    ALERTS ||--o| SAR_REFERRALS : referred_as"}}---

### s3-3: Monitor screening latency and completeness
`stories/s3-3-latency-completeness-monitoring.md`

> ⚠️ **SCOPE NOTE:** Not a listed MVP item, but M1 requires a dashboard and "zero missed" needs reconciliation. **Option 1 taken:** add to MVP scope.

**As a** Payments Operations Engineer, **I want** to see screening latency, backlog and missed transactions, **so that** M1 (screening latency) can be measured and breaches fixed quickly.

**Acceptance criteria**
- **AC1:** Given transactions are being screened, when the dashboard is opened, then it shows p50, p95, p99 and maximum latency, backlog, and alert queue count and oldest age.
- **AC2:** Given a transaction has no decision 60 seconds after receipt, when the limit passes, then an operational alert identifies it.
- **AC3:** Given a 24-hour window, when reconciliation runs against the source system's count and IDs, then every missing transaction is listed, or a zero-missed result is recorded.
- **AC4:** Given a Payments Operations Engineer is signed in, when they use the dashboard, then no alert reasons, customer details or SAR information are shown.

**Architecture constraints**
- C3: measures compliance per transaction, not just at p99.

**Dependencies:** Upstream: s1-1, s2-1, s3-1. Needs independent source-system counts.
**Out of scope:** Analyst performance reporting; monitoring the existing vendor process.
**NFRs:** Monitoring must not materially slow screening; weekly M1 results can be exported.
**Complexity:** 2 | **Scope stability:** Stable

---CANVAS-JSON: {"type":"data-model","title":"Data model: s3-3","content":{"mermaid":"erDiagram\n    TRANSACTION_EVENTS {\n        uuid id PK\n        text transaction_id UK\n        timestamptz received_at\n    }\n    SCREENING_DECISIONS {\n        uuid id PK\n        uuid transaction_event_id FK\n        timestamptz decided_at\n    }\n    ALERTS {\n        uuid id PK\n        text status\n        timestamptz created_at\n    }\n    RECONCILIATION_RUNS {\n        uuid id PK\n        timestamptz window_start\n        timestamptz window_end\n        bigint source_count\n        bigint screened_count\n        jsonb missing_transaction_ids\n    }\n    TRANSACTION_EVENTS ||--o{ SCREENING_DECISIONS : screened_by\n    SCREENING_DECISIONS ||--o| ALERTS : raises"}}---

---

## Checks and gates

**Testability:** No ACs flagged.

**Dependencies:** All upstream story slugs resolve within this set, with no cycles. Two external dependencies need confirmation: the assessor and the SAR workflow.

**Migration:** No story needs the migration template. Discovery does not cover retiring the vendor batch process, so that cutover needs an owner.

**Domain tags:** Omitted because the standards index was not visible.

**Data model reuse (ADR-026):** All entities are provisionally new. Check names and possible reuse against the real migration files before saving.

### Step 4a: Regulated constraint propagation

C3 is a technical requirement, but is checked here because it implements the regulator's real-time expectation.

| Constraint | Triggering stories | Rationale |
|---|---|---|
| C1 (process gate) | s1-1, s1-2, s1-3, s1-4, s1-5, s2-1, s2-3, s2-4 | Build, feed, test, evidence or activate the model |
| C2 (retention rule) | s1-1, s1-2, s1-3, s1-4, s2-1, s2-2, s3-1, s3-2 | Create or retain transaction or decision records, or versions needed to interpret them |
| C3 (technical requirement) | s1-1, s1-2, s1-3, s1-4, s1-5, s2-1, s3-3 | On the timed path, or verify it |

**Exclusions, pending operator confirmation**
- **C1:** s2-2, s3-1, s3-2 and s3-3 do not affect screening logic or activation.
- **C2:** s1-5 and s2-4 use synthetic data. s2-3 and s3-3 create neither transaction nor decision records.
- **C3:** s2-2, s2-3, s2-4, s3-1 and s3-2 are outside the timed path.

✅ Every triggering story carries its constraint. Constraints checked: 3. Stories needing a fix: 0.

### Step 5: Benefit coverage matrix

| Metric | Stories that move it | Status |
|---|---|---|
| M1 Screening latency | s1-1, s1-3, s1-4, s1-5, s3-3; indirectly s3-1, s3-2 | Covered |
| M2 Regulatory sign-off | s1-2, s2-1, s2-3, s2-4; indirectly s2-2 | Covered, but depends on an external decision |

⚠️ **Story gap: s3-1 and s3-2 do not directly move M1**, which stops at the screening decision. Both are approved MVP scope, so I kept them with a provisional link. I recommend adding these through `/benefit-metric`:
- **M3:** time from alert creation to first analyst review
- **M4:** transactions missed per 24 hours (target: zero)

### Step 6: Scope accumulator

| MVP item | Stories |
|---|---|
| 1. Real-time stream | s1-1, s1-5, s3-3 |
| 2. Configurable rules | s1-2, s1-3, s1-4, s2-3, s2-4 |
| 3. Alert queue and SAR link | s3-1, s3-2 |
| 4. Audit trail | s2-1, s2-2 |

- **Coverage:** 4 of 4
- **Stories:** 12, a ratio of 3.0
- **Scope additions:** 3 (s2-3, s2-4, s3-3)
- **Stories deferred:** 0
- **Stories with no metric link:** 0, though 3 links are indirect

⚠️ The ratio exceeds 1.5. **Option 3 taken:** it is misleading because the MVP items are broad. The three additions come from a constraint or a metric, but still need discovery approver endorsement.

### Step 7: NFR profile
`nfr-profile.md` | **Status:** Draft, awaiting human sign-off

| Area | Requirement |
|---|---|
| Performance | Each transaction within 60 seconds at a sustained 2,000 TPS; p99 also reported |
| Security | Encryption, role-based access, separation of duties, append-only audit |
| Data classification | Restricted (proposed) |
| Data residency | Geographically separate copy required; permitted jurisdictions undefined |
| Retention | At least 5 years; start date to be confirmed by Legal |
| Availability SLA | **Not defined**; needed because an outage can breach the 60-second limit |
| Compliance | AML/CFT Act 2009, FMA Model Risk Policy; privacy obligations to be confirmed |

⚠️ Named regulatory clauses require human sign-off before definition-of-ready.

---

## Entries for `decisions.md`

| ID | Type | Decision (2026-12-31, agent-auto) |
|---|---|---|
| D-01 | DESIGN | Risk-first slicing |
| D-02 | SCOPE | Add s2-3, s2-4 and s3-3 to MVP, pending approver endorsement |
| D-03 | DESIGN | Apply the 60-second limit to every transaction, not only p99 |
| D-04 | SCOPE | Actual assessor sign-off is not a story AC, as no assessor is engaged. **Reinstate when** the assessor is contracted |
| D-05 | SCOPE | Defer the real SAR workflow integration AC, as availability is unverified. **Reinstate when** a test environment is available in the delivery context |
| D-06 | DESIGN | Any rule set change needs fresh approval until the assessor agrees otherwise |
| D-07 | DESIGN | AML Compliance Officer sign-off and assessor validation are separate approvals |
| D-08 | SCOPE | Trigger table and exclusions as listed in Step 4a |

**For `workspace/capture-log.md` (agent-auto):** A pre-activation validation gate can prohibit shadow running, so check this before planning test data or cutover.

## Pipeline state to merge

The feature slug is assumed. `guardrails` is empty because the registry was not visible; seed it if one exists. Merge into existing metric entries without overwriting them.

```json
{
  "slug": "aml-transaction-monitoring",
  "stage": "definition",
  "health": "green",
  "updatedAt": "2026-12-31",
  "slicingStrategy": "risk-first",
  "guardrails": [],
  "metrics": [
    { "id": "M1", "contributingStories": ["s1-1-event-stream-ingest", "s1-3-pattern-detection", "s1-4-watchlist-matching", "s1-5-peak-load-proof", "s3-1-alert-queue", "s3-2-sar-workflow-link", "s3-3-latency-completeness-monitoring"] },
    { "id": "M2", "contributingStories": ["s1-2-rule-library-import", "s2-1-decision-audit-trail", "s2-2-offsite-retention", "s2-3-rule-activation-gate", "s2-4-validation-evidence-pack"] }
  ],
  "epics": [
    {
      "slug": "e1-screening-engine",
      "name": "Real-time screening engine",
      "status": "not-started",
      "stories": [
        { "slug": "s1-1-event-stream-ingest", "name": "Ingest transaction events in real time", "stage": "definition", "health": "green" },
        { "slug": "s1-2-rule-library-import", "name": "Import the vendor rule library as a versioned rule set", "stage": "definition", "health": "green" },
        { "slug": "s1-3-pattern-detection", "name": "Detect velocity and structuring patterns", "stage": "definition", "health": "green" },
        { "slug": "s1-4-watchlist-matching", "name": "Match counterparties against the watchlist", "stage": "definition", "health": "green" },
        { "slug": "s1-5-peak-load-proof", "name": "Prove screening latency at sustained peak load", "stage": "definition", "health": "green" }
      ]
    },
    {
      "slug": "e2-model-governance",
      "name": "Model governance and evidence",
      "status": "not-started",
      "stories": [
        { "slug": "s2-1-decision-audit-trail", "name": "Record a full audit trail for every decision", "stage": "definition", "health": "green" },
        { "slug": "s2-2-offsite-retention", "name": "Retain records at a separate location for five years", "stage": "definition", "health": "green" },
        { "slug": "s2-3-rule-activation-gate", "name": "Block live screening until sign-off is recorded", "stage": "definition", "health": "green" },
        { "slug": "s2-4-validation-evidence-pack", "name": "Produce the model validation evidence pack", "stage": "definition", "health": "green" }
      ]
    },
    {
      "slug": "e3-alerts-and-visibility",
      "name": "Alert handling and operational visibility",
      "status": "not-started",
      "stories": [
        { "slug": "s3-1-alert-queue", "name": "Review alerts in a live queue", "stage": "definition", "health": "green" },
        { "slug": "s3-2-sar-workflow-link", "name": "Link an alert to the SAR-filing workflow", "stage": "definition", "health": "green" },
        { "slug": "s3-3-latency-completeness-monitoring", "name": "Monitor screening latency and completeness", "stage": "definition", "health": "green" }
      ]
    }
  ]
}
```

## Completion

**Definition is drafted, but not complete until the files and pipeline state are saved.**

- **Complexity mix:** 1: 0, 2: 7, 3: 5
- **Learnings step:** skipped, with one capture-log entry supplied above
- **`/estimate`:** skipped in this run; run it before `/review`

**Next step:** save the artefacts, run `/benefit-metric` to add M3 and M4, then run `/review` starting with **s2-3**, because it controls whether anything can go live.