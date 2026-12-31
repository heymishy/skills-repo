# Definition: AML Transaction Monitoring Module

**13 stories in 3 epics, sliced risk-first.** Five stories go beyond the approved MVP list and need approval from Sarah Chen and Raj Patel.

I have no file access in this run, so **nothing has been saved**. The artefacts below are ready to file, and `pipeline-state.json` and the timing log have not been updated.

## Resolve before /definition-of-ready

1. **Live screening before sign-off is prohibited.** Constraint 1 bars any live transaction screening before validation, which I read as including shadow or parallel runs. Pre-sign-off testing therefore uses synthetic data. Confirm this with the assessor.
2. **The assessor is the critical path.** Validation is estimated at 3–5 months from contract, against a 6-month sign-off target, and was unscheduled at approval in April 2026. Check the current status.
3. **The statutory references need legal checking.** My understanding is that suspicious activity reporting sits around s.40 of the AML/CFT Act and transaction record keeping around s.49, not s.30 and s.24(1). Also confirm the source of the geographic separation rule and the bank's correct AML/CFT supervisor.
4. **The latency targets differ.** Constraint 3 covers *each* transaction, while M1 uses p99. The stories use the stricter reading.
5. **The metrics have gaps.** "Zero transactions missed" has no metric, nothing measures alert handling, and M2 omits discovery's 6-month deadline.

## Entry check and choices made

| Check | Result |
|---|---|
| Discovery approved | ✅ 4 MVP items, 3 personas |
| Benefit metrics active with targets | ✅ M1, M2 |
| Reference materials | None supplied |
| `architecture-guardrails.md` | ⚠️ Not supplied; guardrail check not performed |
| Domain tags | Not set; standards index not supplied |

| Prompt | Option taken |
|---|---|
| Slicing | **4, risk-first**: peak load, rule export and validation lead time are all unproven |
| Epic grouping | Looks good |
| Scope notes (5 stories) | **1, add to MVP**, provisional until the discovery approvers agree |
| Migration format | **1, yes** for S3.5; S1.3 stays in standard format because it tests a capability |
| Regulated trigger table | Yes, pending human confirmation |

---

# Epic 1: Prove the riskiest assumptions
`epics/e1-prove-risks.md` | **Slicing strategy: Risk-first** | Guardrails: absent

**Goal:** Establish that peak load, rule extraction and the validation route are workable, with live screening technically blocked until sign-off.

Proposed module names, to be checked against the target repository:

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    STREAM[Transaction event stream] --> INGEST[ingest/event-consumer]\n    INGEST --> GATE[activation/activation-gate]\n    GATE --> ENGINE[screening/engine]\n    IMPORT[rules/vendor-import] --> RULES[rules/rule-store]\n    RULES --> ENGINE\n    WATCH[watchlist/loader] --> ENGINE\n    ENGINE --> AUDIT[audit/decision-store]\n    AUDIT --> REPL[audit/site-replicator]\n    ENGINE --> QUEUE[alerts/review-queue]\n    QUEUE --> AUDIT\n    QUEUE --> SAR[alerts/sar-referral]\n    INGEST --> MON[monitoring/latency-completeness]\n    AUDIT --> MON"}}---

## S1.1: Engage the independent assessor
`s1.1-engage-independent-assessor` | Complexity 1 | ⚠️ Scope addition: Constraint 1 cannot be met without it

**As the** Chief Compliance Officer, **I want** an FMA-registered assessor contracted with agreed evidence requirements, **so that** regulatory sign-off (M2) is not delayed by a late start.

**Acceptance criteria**
1. **Given** a proposed assessor, **when** their registration is checked, **then** dated evidence of it is on file.
2. **Given** the engagement is agreed, **when** the contract is inspected, **then** it states the validation scope, start date and target sign-off date.
3. **Given** the contracted assessor, **when** evidence requirements are agreed, **then** a written checklist names each item, its format and its owner.
4. **Given** the proposed test approach, **when** the assessor reviews it, **then** their written position on synthetic data and shadow running is recorded.

**Out of scope:** Performing the validation; building the evidence pack (S3.4).
**Dependencies:** None
**Architecture constraints:** None triggered (vendor engagement only). Supports C1.
**NFRs:** Contract documents restricted to authorised staff.

## S1.2: Screen transaction events at peak load
`s1.2-screen-events-at-peak-load` | Complexity 3 | MVP 1

**As a** Payments Operations Engineer, **I want** transaction events streamed into the engine and screened at peak volume, **so that** the screening latency target (M1) is proven achievable before further build.

**Acceptance criteria**
1. **Given** a synthetic event and one test rule, **when** the event is received, **then** one decision with receipt and decision timestamps is produced within 60 seconds.
2. **Given** a synthetic load of 2,000 TPS for 2 hours (14.4 million events), **when** the run ends, **then** every event has a decision within 60 seconds of receipt.
3. **Given** that same load profile, **when** queue depth is compared at 10 minutes and at the end, **then** the final depth is no higher.
4. **Given** an event delivered twice, **when** both deliveries are processed, **then** one screening decision exists for that transaction.
5. **Given** a malformed event, **when** it is received, **then** it appears in an exception list with a reason and later events continue processing.

**Out of scope:** Changes to payment origination; production rules; use of live transactions.
**Dependencies:** None. Needs a load environment representative of production.
**Architecture constraints**
- C1: synthetic data only; no live screening before validation and sign-off.
- C2: transaction records fall under 5-year, separate-site retention.
- C3: 60 seconds per transaction at 2,000 TPS.
- Read-only access to transaction events.

**NFRs:** Encryption in transit and at rest. The 2-hour duration is my assumption; confirm it against real peak length.

---CANVAS-JSON: {"type":"data-model","title":"Data model: events","content":{"mermaid":"erDiagram\n    TRANSACTION_EVENT {\n        uuid id PK\n        text transaction_ref UK\n        timestamptz received_at\n    }\n    SCREENING_DECISION {\n        uuid id PK\n        uuid event_id FK\n        text outcome\n        timestamptz decided_at\n    }\n    TRANSACTION_EVENT ||--o| SCREENING_DECISION : produces"}}---

## S1.3: Import the vendor rule library
`s1.3-import-vendor-rules` | Complexity 2 | MVP 2

**As an** AML Compliance Analyst, **I want** the vendor's full rule library imported with every exception listed, **so that** the rules submitted for sign-off (M2) preserve existing detection coverage.

**Acceptance criteria**
1. **Given** the full vendor export, **when** it is imported, **then** imported plus rejected rules equals the number in the export.
2. **Given** a rule the engine cannot represent, **when** import runs, **then** the report shows its vendor ID and rejection reason.
3. **Given** an imported rule and its agreed test cases, **when** they are run, **then** each outcome matches the documented vendor outcome.
4. **Given** a completed import, **when** rule status is viewed, **then** every imported rule is inactive.

**Out of scope:** Tuning vendor rules; ongoing vendor synchronisation.
**Dependencies:** None internal. `[External: full vendor rule export and expected outcomes; not yet confirmed]`
**Architecture constraints**
- C1: imported rules stay inactive until validated and signed off.
- C2: retain rule versions needed to interpret retained decisions.
- C3: the full rule set must fit the 60-second limit.

**NFRs:** Export file integrity-checked; import restricted to authorised administrators.

---CANVAS-JSON: {"type":"data-model","title":"Data model: rules","content":{"mermaid":"erDiagram\n    RULE {\n        uuid id PK\n        text vendor_rule_ref\n        text name\n    }\n    RULE_VERSION {\n        uuid id PK\n        uuid rule_id FK\n        integer version\n        text definition\n        text status\n    }\n    RULE ||--|{ RULE_VERSION : has"}}---

## S1.4: Block live screening until sign-off
`s1.4-activation-gate` | Complexity 2 | ⚠️ Scope addition: enforces Constraint 1

**As the** Chief Compliance Officer, **I want** live screening technically blocked until validation and sign-off are recorded, **so that** the route to regulatory sign-off (M2) is not compromised by premature activation.

**Acceptance criteria**
1. **Given** no recorded validation, **when** live activation is attempted, **then** it is refused, the missing item is shown and no live event is screened.
2. **Given** validation but no AML Compliance Officer sign-off, **when** activation is attempted, **then** it is refused.
3. **Given** both approvals for a specific rule-set version, **when** an authorised user activates it, **then** that version becomes active.
4. **Given** an approved rule set, **when** a different, unapproved version is submitted for activation, **then** it is refused.
5. **Given** any activation attempt, **when** the log is viewed, **then** it shows the user, time, version, result and approval references.

**Out of scope:** Deciding which changes need revalidation, which is a Model Risk Policy decision.
**Dependencies:** `s1.3-import-vendor-rules`
**Architecture constraints**
- C1: this story is the technical enforcement point. No bypass, including by configuration.

**NFRs:** Activator and approver must be different people; activation log is tamper-evident.

---CANVAS-JSON: {"type":"data-model","title":"Data model: activation","content":{"mermaid":"erDiagram\n    RULE_SET_VERSION {\n        uuid id PK\n        text status\n    }\n    RULE_VERSION {\n        uuid id PK\n        uuid rule_set_version_id FK\n    }\n    ACTIVATION_APPROVAL {\n        uuid id PK\n        uuid rule_set_version_id FK\n        text approval_type\n        text approver\n        text evidence_ref\n        timestamptz approved_at\n    }\n    ACTIVATION_ATTEMPT {\n        uuid id PK\n        uuid rule_set_version_id FK\n        text actor\n        text result\n        timestamptz attempted_at\n    }\n    RULE_SET_VERSION ||--|{ RULE_VERSION : contains\n    RULE_SET_VERSION ||--o{ ACTIVATION_APPROVAL : needs\n    RULE_SET_VERSION ||--o{ ACTIVATION_ATTEMPT : records"}}---

---

# Epic 2: Detect patterns and retain the evidence
`epics/e2-detection-evidence.md` | **Slicing strategy: Risk-first** | Guardrails: absent

**Goal:** Deliver the MVP detection rules, with every decision explainable and retained.

## S2.1: Record every screening decision
`s2.1-decision-audit-record` | Complexity 2 | MVP 4

**As the** Chief Compliance Officer, **I want** a complete, unalterable record of each screening decision, **so that** the assessor can verify how decisions were made (M2).

**Acceptance criteria**
1. **Given** a screened transaction, **when** its record is opened, **then** it shows inputs, rule versions applied, output and timestamp.
2. **Given** a decision that raised no alert, **when** the audit trail is searched, **then** its full record is present.
3. **Given** an existing record, **when** any user attempts to edit or delete it, **then** the attempt is refused and logged.
4. **Given** a recorded decision, **when** its inputs are rerun against the recorded versions, **then** the same output is returned.
5. **Given** the audit store is unavailable, **when** an event is screened, **then** the decision is not reported complete until its record is stored.

**Out of scope:** Analyst actions (S3.1); separate-site copies (S2.2); historical transactions.
**Dependencies:** `s1.2-screen-events-at-peak-load`, `s1.3-import-vendor-rules`
**Architecture constraints**
- C1: audit capture is part of the validated screening path.
- C2: records are retained for at least 5 years at a separate location.
- C3: audit writes count towards the 60-second limit.

**NFRs:** Role-based read access; all access logged.

---CANVAS-JSON: {"type":"data-model","title":"Data model: decision audit","content":{"mermaid":"erDiagram\n    SCREENING_DECISION {\n        uuid id PK\n        uuid event_id FK\n        text input_snapshot\n        text outcome\n        timestamptz decided_at\n    }\n    DECISION_RULE_RESULT {\n        uuid decision_id FK\n        uuid rule_version_id FK\n        text result\n    }\n    RULE_VERSION {\n        uuid id PK\n        integer version\n    }\n    SCREENING_DECISION ||--|{ DECISION_RULE_RESULT : contains\n    RULE_VERSION ||--o{ DECISION_RULE_RESULT : applied_in"}}---

## S2.2: Retain records at a separate site
`s2.2-separate-site-retention` | Complexity 3 | MVP 4, Constraint 2

**As the** Chief Compliance Officer, **I want** transaction and decision records retained at a geographically separate site, **so that** retention evidence is available to support regulatory sign-off (M2).

**Acceptance criteria**
1. **Given** a day's transaction and decision records, **when** the two sites are reconciled, **then** counts and checksums match.
2. **Given** a record less than 5 years old, **when** deletion is attempted at the separate site, **then** it is refused and logged.
3. **Given** the primary site is unavailable, **when** an authorised user requests a replicated record, **then** it is retrieved complete from the separate site.
4. **Given** replication is interrupted, **when** it resumes, **then** all outstanding records are copied and the interruption is reported.

**Out of scope:** Failover of the screening service; disposal after the retention period.
**Dependencies:** `s2.1-decision-audit-record`. `[External: approved separate site; not yet confirmed]`
**Architecture constraints**
- C2: directly implemented here. The retention start date needs a compliance ruling.
- C3: replication must not delay screening decisions.

**NFRs:** Encryption in transit and at rest; site must satisfy residency policy; maximum replication lag to be agreed.

Data model: no new entities are proposed. This story replicates the S1.2, S2.1 and S3.1 records.

---CANVAS-JSON: {"type":"data-model","title":"Data model: replicated records","content":{"mermaid":"erDiagram\n    TRANSACTION_EVENT {\n        uuid id PK\n        timestamptz received_at\n    }\n    SCREENING_DECISION {\n        uuid id PK\n        uuid event_id FK\n        timestamptz decided_at\n    }\n    ANALYST_ACTION {\n        uuid id PK\n        timestamptz acted_at\n    }\n    TRANSACTION_EVENT ||--o| SCREENING_DECISION : produces"}}---

## S2.3: Configure velocity and structuring rules
`s2.3-configurable-pattern-rules` | Complexity 3 | MVP 2

**As an** AML Compliance Analyst, **I want** velocity and structuring rules with configurable thresholds, **so that** suspicious patterns are identified within the screening latency target (M1).

**Acceptance criteria**
1. **Given** a velocity rule of N transactions in a period, **when** an account reaches N within it, **then** an alert decision names the rule and contributing transactions.
2. **Given** a structuring rule with an amount threshold and period, **when** individually lower transactions together reach the threshold, **then** an alert decision is produced.
3. **Given** activity just below a configured limit, **when** it is screened, **then** that rule raises no alert.
4. **Given** a changed threshold, **when** it is saved, **then** a new inactive version is created and the previous version is unchanged.
5. **Given** an invalid threshold, **when** it is submitted, **then** it is rejected with a reason.

**Out of scope:** Machine-learning detection; choosing production thresholds; other pattern types.
**Dependencies:** `s1.2-screen-events-at-peak-load`, `s1.3-import-vendor-rules`, `s1.4-activation-gate`
**Architecture constraints**
- C1: new or changed rules cannot screen live transactions without validation and sign-off.
- C2: retain rule versions with the decisions that depend on them.
- C3: rules using account history must meet the limit at 2,000 TPS.

**NFRs:** Rule changes restricted by role, validated server-side and logged.

---CANVAS-JSON: {"type":"data-model","title":"Data model: pattern rules","content":{"mermaid":"erDiagram\n    RULE {\n        uuid id PK\n        text name\n        text pattern_type\n    }\n    RULE_VERSION {\n        uuid id PK\n        uuid rule_id FK\n        integer version\n        text parameters\n        text status\n    }\n    RULE ||--|{ RULE_VERSION : has"}}---

## S2.4: Match counterparties to the watchlist
`s2.4-watchlist-matching` | Complexity 2 | MVP 2

**As an** AML Compliance Analyst, **I want** counterparties checked against the loaded watchlist, **so that** listed parties are identified within the screening latency target (M1).

**Acceptance criteria**
1. **Given** a counterparty that exactly matches an entry, **when** the transaction is screened, **then** an alert decision identifies the entry and watchlist version.
2. **Given** a counterparty matching a listed alias, **when** the transaction is screened, **then** an alert decision is produced.
3. **Given** a counterparty with no matching name or alias, **when** the transaction is screened, **then** no watchlist alert is produced.
4. **Given** a watchlist file with invalid entries, **when** an administrator loads it, **then** the whole load is rejected, errors are listed and the current version stays in use.

**Out of scope:** Watchlist management UI; automatic feeds; fuzzy matching, unless compliance confirms it is needed for MVP.
**Dependencies:** `s1.2-screen-events-at-peak-load`, `s1.4-activation-gate`
**Architecture constraints**
- C1: matching logic is part of the validated model. Confirm whether list updates need revalidation.
- C2: retain watchlist versions with dependent decisions.
- C3: matching counts towards the 60-second limit.

**NFRs:** Watchlist access and loading restricted and logged.

---CANVAS-JSON: {"type":"data-model","title":"Data model: watchlist","content":{"mermaid":"erDiagram\n    WATCHLIST_VERSION {\n        uuid id PK\n        text checksum\n        timestamptz loaded_at\n    }\n    WATCHLIST_ENTRY {\n        uuid id PK\n        uuid watchlist_version_id FK\n        text name\n        text aliases\n    }\n    SCREENING_DECISION {\n        uuid id PK\n        uuid watchlist_version_id FK\n    }\n    WATCHLIST_VERSION ||--|{ WATCHLIST_ENTRY : contains\n    WATCHLIST_VERSION ||--o{ SCREENING_DECISION : used_by"}}---

---

# Epic 3: Act on alerts and go live safely
`epics/e3-alerts-go-live.md` | **Slicing strategy: Risk-first** | Guardrails: absent

**Goal:** Let analysts act on alerts, give the assessor the required evidence, and replace batch screening without a coverage gap.

## S3.1: Review and resolve alerts
`s3.1-alert-review-queue` | Complexity 2 | MVP 3

**As an** AML Compliance Analyst, **I want** a queue of current alerts with their supporting evidence, **so that** faster screening (M1) leads to timely review.

**Acceptance criteria**
1. **Given** an alert decision, **when** the analyst opens the queue, **then** the alert shows its age, triggering rule and status.
2. **Given** a queued alert, **when** the analyst opens it, **then** the transaction details and reasons for the alert are shown.
3. **Given** an alert claimed by one analyst, **when** another attempts to claim it, **then** the attempt is refused and the owner is shown.
4. **Given** an open alert, **when** the analyst resolves it, **then** an outcome and reason are required and the action, user and time join the audit trail.

**Out of scope:** Automated resolution; workload allocation; bulk closure.
**Dependencies:** `s2.1-decision-audit-record`
**Architecture constraints**
- C1: no alerts from live transactions before activation is approved.
- C2: analyst actions are retained with the decision record.
- C3: alert creation must not cause a screening backlog at peak load.

**NFRs:** Compliance roles only; accessibility to WCAG 2.2 AA (proposed).

---CANVAS-JSON: {"type":"data-model","title":"Data model: alerts","content":{"mermaid":"erDiagram\n    SCREENING_DECISION {\n        uuid id PK\n    }\n    ALERT {\n        uuid id PK\n        uuid decision_id FK\n        text status\n        text assigned_to\n        timestamptz created_at\n    }\n    ANALYST_ACTION {\n        uuid id PK\n        uuid alert_id FK\n        text actor\n        text action\n        text reason\n        timestamptz acted_at\n    }\n    SCREENING_DECISION ||--o| ALERT : raises\n    ALERT ||--o{ ANALYST_ACTION : has"}}---

## S3.2: Link an alert to the SAR filing workflow
`s3.2-sar-referral-link` | Complexity 2 | MVP 3

**As an** AML Compliance Analyst, **I want** to refer an alert with its evidence into the existing SAR process, **so that** time gained from faster screening (M1) is not lost re-entering information.

**Acceptance criteria**
1. **Given** an alert under review, **when** the analyst refers it, **then** a referral package contains the alert reference, transaction details, rule results and analyst notes.
2. **Given** a referred alert, **when** the analyst enters the filing workflow's case reference, **then** it is shown on the alert.
3. **Given** an alert already referred, **when** a second referral is attempted, **then** it is refused and the existing referral is shown.
4. **Given** a user without SAR access, **when** they view permitted alert information, **then** no referral status or content is visible.

**Out of scope:** Completing, submitting or automating SARs; direct filing-system integration (deferred, see decisions).
**Dependencies:** `s3.1-alert-review-queue`
**Architecture constraints**
- C2: referrals form part of the retained analyst-action history.
- SAR filing remains a compliance-owned manual process.

**NFRs:** SAR confidentiality enforced server-side; exports encrypted and logged.

---CANVAS-JSON: {"type":"data-model","title":"Data model: SAR referral","content":{"mermaid":"erDiagram\n    ALERT {\n        uuid id PK\n    }\n    SAR_REFERRAL {\n        uuid id PK\n        uuid alert_id FK\n        text external_case_ref\n        text referred_by\n        timestamptz referred_at\n    }\n    ALERT ||--o| SAR_REFERRAL : referred_as"}}---

## S3.3: Monitor latency and missed transactions
`s3.3-latency-completeness-monitoring` | Complexity 2 | ⚠️ Scope addition: M1 requires a dashboard, and discovery requires proof of zero missed transactions

**As a** Payments Operations Engineer, **I want** to see screening latency, queue status and unscreened transactions, **so that** latency (M1) is measured and failures are found promptly.

**Acceptance criteria**
1. **Given** a known test data set, **when** the dashboard is viewed, **then** its p99 and maximum latency match independently calculated values.
2. **Given** a 24-hour period, **when** reconciliation runs, **then** source transaction count, decision count and every unmatched transaction reference are reported.
3. **Given** an event with no decision after 60 seconds, **when** the limit passes, **then** an operational alert identifies it.
4. **Given** an operations user, **when** they view queue status, **then** they see counts and ages but no alert reasons, customer details or SAR information.

**Out of scope:** Analyst performance reporting; automated regulator reports.
**Dependencies:** `s1.2-screen-events-at-peak-load`, `s2.1-decision-audit-record`, `s3.1-alert-review-queue`
**Architecture constraints**
- C3: measure from event receipt to decision, for every transaction.
- Reconcile against the source payment record, not the engine's own intake count.

**NFRs:** Monitoring must not reduce screening throughput. No new persisted entities are proposed.

## S3.4: Assemble the validation evidence pack
`s3.4-validation-evidence-pack` | Complexity 2 | ⚠️ Scope addition: required for independent validation

**As the** Chief Compliance Officer, **I want** an evidence pack matching the assessor's checklist, **so that** regulatory sign-off (M2) can be decided without avoidable rework.

**Acceptance criteria**
1. **Given** the agreed checklist, **when** the pack is reviewed, **then** every item has evidence or a named gap with an owner.
2. **Given** the candidate rule set, **when** its documentation is reviewed, **then** each rule has a purpose, version, thresholds, test results and known limitations.
3. **Given** the load and detection test reports, **when** they are inspected, **then** each identifies the system version, rule-set version, data and results.
4. **Given** an assessor finding, **when** it is logged, **then** it has an owner, a response and a closure status.

**Out of scope:** The assessor's judgement; fixing findings, which become separate stories.
**Dependencies:** `s1.1-engage-independent-assessor`, `s1.2-screen-events-at-peak-load`, `s1.3-import-vendor-rules`, `s1.4-activation-gate`, `s2.1-decision-audit-record`, `s2.2-separate-site-retention`, `s2.3-configurable-pattern-rules`, `s2.4-watchlist-matching`
**Architecture constraints:** None triggered (documentation only). Supports C1.
**NFRs:** No live customer data; pack is version-controlled and access-restricted.

## S3.5: Cut over from batch to real-time screening
`s3.5-batch-to-realtime-cutover` | Complexity 3 | **Migration story** | ⚠️ Scope addition: without it, M1 cannot be realised in production

`templates/migration-story.md` was not supplied, so check these headings against it.

**As a** Payments Operations Engineer, **I want** a controlled, reversible move to real-time screening, **so that** production latency (M1) improves without any transaction going unscreened.

**From / to:** Daily vendor batch → approved real-time engine.
**Entry conditions:** Validation and sign-off recorded; load test passed; separate-site retention working; analysts trained.
**Parallel run:** Begins only after sign-off. Vendor batch continues until exit criteria are met. The proposed duration is 30 days, for compliance to confirm.

**Acceptance criteria**
1. **Given** any entry condition is unmet, **when** the go-live checklist is assessed, **then** the recorded decision is no-go and batch continues.
2. **Given** a parallel-run day, **when** the two services are reconciled, **then** each transaction is screened by both or listed as an exception, and outcome differences are listed.
3. **Given** a rollback trigger, **when** rollback is performed, **then** batch covers every transaction since the last confirmed real-time decision.
4. **Given** the parallel run ends, **when** batch retirement is requested, **then** it needs zero unexplained missed transactions, p99 below 60 seconds and Chief Compliance Officer approval.

**Rollback triggers:** Any unexplained missed transaction, a sustained latency breach, or audit records not being stored.
**Out of scope:** Historical re-screening; vendor contract termination.
**Dependencies:** `s1.4-activation-gate`, `s2.2-separate-site-retention`, `s2.3-configurable-pattern-rules`, `s2.4-watchlist-matching`, `s3.1-alert-review-queue`, `s3.2-sar-referral-link`, `s3.3-latency-completeness-monitoring`, `s3.4-validation-evidence-pack`. `[External: assessor validation and AML Compliance Officer sign-off]`
**Architecture constraints**
- C1: no live event enters the engine, including in parallel, before sign-off.
- C2: retain records from both services throughout and after cutover.
- C3: 60-second processing at sustained peak load.

**NFRs:** No screening gap during cutover or rollback; rollback rehearsed beforehand.

---

# Cross-checks

## Regulated constraint propagation (Step 4a)

C1 is a process gate and C2 a retention rule. C3 is a technical requirement without a cited regulation, but I propagated it because of the FMA's real-time expectation.

| Constraint | Triggering stories, all carrying it | Exclusions |
|---|---|---|
| **C1:** validation and sign-off | S1.2, S1.3, S1.4, S2.1, S2.3, S2.4, S3.1, S3.5 | S1.1, S3.4: engagement/documentation. S2.2, S3.2, S3.3: do not alter or activate the model |
| **C2:** 5-year separate-site retention | S1.2, S1.3, S2.1, S2.2, S2.3, S2.4, S3.1, S3.2, S3.5 | S1.1, S3.4: documentation. S1.4: approval records. S3.3: derived reporting |
| **C3:** 60 seconds at 2,000 TPS | S1.2, S1.3, S2.1, S2.2, S2.3, S2.4, S3.1, S3.3, S3.5 | S1.1, S1.4, S3.2, S3.4: outside the per-event processing path |

**Result:** 3 constraints checked, with no gaps in triggering stories. Exclusions need compliance confirmation.

## Benefit coverage

| Metric | Stories that move it |
|---|---|
| **M1:** Screening latency | S1.2, S2.3, S2.4, S3.3, S3.5; indirectly S3.1, S3.2 |
| **M2:** Regulatory sign-off | S1.1, S1.3, S1.4, S2.1, S2.2, S3.4 |

⚠️ **Weak links:** M1 stops at the screening decision, so it does not measure the value of S3.1 or S3.2. S2.2 is primarily a legal obligation. I kept all three because they deliver approved scope.

**Recommended metric changes, not applied:**
- **M2:** add "within 6 months of build completion".
- **M3, completeness:** zero missed transactions in any 24-hour production window (S1.2, S3.3, S3.5).
- **M4, alert handling:** time from alert to first analyst action, with baseline and target to be set (S3.1, S3.2).

## Scope accumulator

| Measure | Result |
|---|---|
| MVP items covered | 4 of 4 |
| Stories directly covering MVP items | 8 |
| Scope additions | 5: S1.1, S1.4, S3.3, S3.4, S3.5 |
| Total ratio | 13 / 4 = **3.25** |
| Stories deferred / without any metric link | 0 / 0 |

⚠️ **SCOPE DRIFT DETECTED.** I took option 1, intentional growth. Part of the ratio comes from splitting broad MVP items, but the five additions are real work.

**Proposed discovery amendment:** "5. Independent validation, controlled activation, operational monitoring and cutover from batch screening."

## Data entity reuse check

The migration files were not supplied, so all entity names are proposals. Before build, check whether existing transaction, case, approval or audit entities can be extended. I provisionally answered "genuinely new, proceed".

## NFR profile
`nfr-profile.md` | **Status: Draft, human sign-off required before DoR**

| Area | Requirement |
|---|---|
| Performance | Every transaction within 60 seconds at sustained 2,000 TPS; production p99 < 60 seconds |
| Completeness | Zero missed transactions in any 24-hour window |
| Security | Encryption, role-based access, separation of duties, tamper-evident audit, SAR confidentiality |
| Data classification | Restricted (proposed) |
| Retention | Minimum 5 years at a geographically separate site |
| Data residency | **Not defined**; needed before site selection |
| Availability and recovery | **Not defined**; needed before S2.2 and S3.5 |
| Compliance | AML/CFT Act 2009; FMA Model Risk Policy; clause references to be verified |

## Entries for `decisions.md`

| Type | Decision | Revisit when |
|---|---|---|
| DESIGN | Risk-first slicing; one feature-level program design | Major risk assumptions change |
| SCOPE | Five additions provisionally included | Discovery approvers respond |
| SCOPE | Direct SAR-system integration deferred because no testable interface is identified; referral package used instead | Interface and test environment are available |
| SCOPE | No live or shadow screening before sign-off | Assessor gives a written position |
| DEPENDENCY | S1.3 needs the vendor export, S2.2 a separate site, and S1.2 a representative load environment. Availability is assumed; if one is absent, defer the affected ACs | Each is confirmed |
| COMPLIANCE | Constraint triggers and exclusions as tabled | Compliance reviews them |

## Pipeline state to merge

Guardrails are left empty because the registry was not supplied. `feature-slug` is a placeholder for the existing slug.

```json
{
  "slug": "feature-slug",
  "stage": "definition",
  "health": "green",
  "updatedAt": "[set at write time]",
  "slicingStrategy": "risk-first",
  "guardrails": [],
  "metrics": [
    {"id": "M1", "contributingStories": ["s1.2-screen-events-at-peak-load", "s2.3-configurable-pattern-rules", "s2.4-watchlist-matching", "s3.1-alert-review-queue", "s3.2-sar-referral-link", "s3.3-latency-completeness-monitoring", "s3.5-batch-to-realtime-cutover"]},
    {"id": "M2", "contributingStories": ["s1.1-engage-independent-assessor", "s1.3-import-vendor-rules", "s1.4-activation-gate", "s2.1-decision-audit-record", "s2.2-separate-site-retention", "s3.4-validation-evidence-pack"]}
  ],
  "epics": [
    {"slug": "e1-prove-risks", "name": "Prove the riskiest assumptions", "status": "not-started", "stories": [
      {"slug": "s1.1-engage-independent-assessor", "name": "Engage the independent assessor", "stage": "definition", "health": "green"},
      {"slug": "s1.2-screen-events-at-peak-load", "name": "Screen transaction events at peak load", "stage": "definition", "health": "green"},
      {"slug": "s1.3-import-vendor-rules", "name": "Import the vendor rule library", "stage": "definition", "health": "green"},
      {"slug": "s1.4-activation-gate", "name": "Block live screening until sign-off", "stage": "definition", "health": "green"}
    ]},
    {"slug": "e2-detection-evidence", "name": "Detect patterns and retain the evidence", "status": "not-started", "stories": [
      {"slug": "s2.1-decision-audit-record", "name": "Record every screening decision", "stage": "definition", "health": "green"},
      {"slug": "s2.2-separate-site-retention", "name": "Retain records at a separate site", "stage": "definition", "health": "green"},
      {"slug": "s2.3-configurable-pattern-rules", "name": "Configure velocity and structuring rules", "stage": "definition", "health": "green"},
      {"slug": "s2.4-watchlist-matching", "name": "Match counterparties to the watchlist", "stage": "definition", "health": "green"}
    ]},
    {"slug": "e3-alerts-go-live", "name": "Act on alerts and go live safely", "status": "not-started", "stories": [
      {"slug": "s3.1-alert-review-queue", "name": "Review and resolve alerts", "stage": "definition", "health": "green"},
      {"slug": "s3.2-sar-referral-link", "name": "Link an alert to the SAR filing workflow", "stage": "definition", "health": "green"},
      {"slug": "s3.3-latency-completeness-monitoring", "name": "Monitor latency and missed transactions", "stage": "definition", "health": "green"},
      {"slug": "s3.4-validation-evidence-pack", "name": "Assemble the validation evidence pack", "stage": "definition", "health": "green"},
      {"slug": "s3.5-batch-to-realtime-cutover", "name": "Cut over from batch to real-time screening", "stage": "definition", "health": "green"}
    ]}
  ]
}
```

---

## Completion

**Decomposition complete; filing and approvals outstanding.**

- **Complexity mix:** one at 1, eight at 2, four at 3.
- **Suggested learning for `workspace/learnings.md`:** "When a validation gate precedes live use, define early whether shadow running counts as live use."
- **Estimate prompt:** skipped in this run. `/estimate` can now use the story count and complexity mix.
- **Next step:** file the artefacts, get a decision on the five scope additions, then run `/review`, starting with S1.2 and S1.4. S1.1 can go ahead in parallel because it drives the sign-off date.