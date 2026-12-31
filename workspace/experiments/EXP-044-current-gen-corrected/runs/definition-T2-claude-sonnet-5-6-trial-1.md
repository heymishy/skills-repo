# Definition: AML Transaction Monitoring Module

This was a single-turn run with no file access, so **nothing has been saved**. All artefacts are inline, and where the skill asks for a choice I took my recommended option. Those choices are proposals, not approvals.

## Resolve these before build

1. **The go-live path depends on an unscheduled assessor.** No live screening can occur before independent validation, which takes an estimated 3–5 months from contract. If the contract is only signed at build completion, the 6-month target has as little as 1 month of margin. Story 1.1 should start now.
2. **The latency requirements differ.** Constraint 3 requires *each* transaction within 60 seconds, while M1 and the success indicator measure p99. The ACs apply the stricter rule and report p99 for M1.
3. **The regulatory references need checking by Compliance.** These points come from my background knowledge and I haven't verified them here:
   - The AML/CFT supervisor for NZ banks has been the Reserve Bank, not the FMA. A move to DIA as single supervisor was also announced.
   - Record-keeping obligations sit around ss.49–51 of the Act, not s.24(1).
   - Suspicious activity reporting is s.40, not s.30.
   - I don't know of a geographic-separation requirement in the Act. It may come from another policy.
4. **"Zero transactions missed" has no benefit metric.** I recommend adding M3, screening completeness, with a target of 0 unscreened per 24 hours.
5. **Sign-off roles are unclear.** Constraint 1 names the AML Compliance Officer, while the personas name the Chief Compliance Officer. Confirm who signs.

## Entry, constraints and strategy

- **Discovery:** approved, with 4 MVP items.
- **Benefit metrics:** M1 and M2, both with targets. No personas appear in the metric artefact as supplied, so I used the discovery personas.
- **Reference materials and `architecture-guardrails.md`:** not readable, so **no guardrail check was done**.
- **Slicing strategy: 4, risk-first.** Validation lead time, rule import and 2,000 TPS throughput are the main unknowns.
- **Domain tags:** omitted, because `.github/standards/index.yml` was not readable.

**Constraint labels used below**
- **C1 (validation gate):** Compliance sign-off and independent validation by an FMA-registered assessor are required before any live transaction is screened. This also rules out shadow-mode screening of live traffic.
- **C2 (retention):** transaction records and screening decisions are retained at a geographically separate location for at least 5 years.
- **C3 (latency):** each transaction is screened within 60 seconds of event receipt at 2,000 TPS sustained peak.

---

## Epic 1: Validation and rule assurance
**File:** `epics/validation-and-rules.md` · **Slicing:** risk-first · **Stories:** 4 · **Guardrails:** absent

**Goal:** Produce a rule engine that can be independently validated and cannot be activated without that validation.

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    FEED[Payment event stream, read only] --> INGEST[ingestion consumer]\n    INGEST --> ENGINE[screening engine]\n    INGEST --> RECON[completeness reconciliation]\n    RULES[rule and watchlist loader] --> ENGINE\n    GATE[activation gate] --> ENGINE\n    ENGINE --> AUDIT[audit writer]\n    AUDIT --> REPLICA[separate site retention]\n    ENGINE --> QUEUE[alert queue]\n    QUEUE --> SAR[SAR workflow link]\n    QUEUE --> AUDIT"}}---

### Story 1.1: Engage the assessor and agree the validation plan
**As a** Chief Compliance Officer, **I want** a contracted assessor and an agreed evidence list, **so that** M2 (sign-off) is achievable within the target window.

- **AC1:** Given no assessor is engaged, when this story is complete, then a signed contract exists with an assessor whose FMA registration is recorded.
- **AC2:** Given the signed contract, when the plan is issued, then it lists each evidence item, its owner and its due date.
- **AC3:** Given the plan, when the CCO reviews it, then it states the test data to be used, the pass criteria, and whether a later rule change requires revalidation.

**Out of scope:** performing the validation; building evidence tooling.
**Architecture Constraints:** none. This is procurement only.
**NFRs:** none. **Dependencies:** none. **Complexity:** 2

### Story 1.2: Prove the vendor rule library can be imported
**As an** AML Compliance Analyst, **I want** every vendor rule accounted for in the new format, **so that** M2 is not undermined by lost detection coverage.

- **AC1:** Given the full vendor export, when it is imported in a non-production environment, then a report lists every rule as imported, converted or rejected, with no rule unaccounted for.
- **AC2:** Given a rejected rule, when the report is produced, then it shows the rule identifier and the rejection reason.
- **AC3:** Given an agreed synthetic test set, when both the vendor's expected results and imported rules are compared, then every mismatch is listed.

**Out of scope:** writing new detection typologies; tuning thresholds.
**Architecture Constraints:** C1: non-production only, with no live transactions.
**NFRs:** the vendor export is access-controlled. **Dependencies:** vendor export. **Complexity:** 3

### Story 1.3: Configurable, versioned rule set
**As an** AML Compliance Analyst, **I want** velocity, structuring and watchlist rules that are configurable and versioned, **so that** M2 can be assessed against an identifiable rule version.

- **AC1:** Given a test rule version, when synthetic transactions cross a velocity or structuring threshold, then the decision is "alert" and names the rule.
- **AC2:** Given a watchlist loaded by the admin process, when a test counterparty matches an entry, then an alert records the watchlist version.
- **AC3:** Given a changed threshold, when it is saved, then a new version is created and the previous version remains retrievable and unchanged.
- **AC4:** Given an invalid rule or watchlist file, when it is loaded, then it is rejected and the current version stays in force.

**Out of scope:** watchlist management UI; automated threshold tuning.
**Architecture Constraints:** C1: new versions load as inactive. C3: rule evaluation fits within the 60-second budget.
**NFRs:** rule changes are restricted to authorised users and logged. **Dependencies:** 1.2. **Complexity:** 3

---CANVAS-JSON: {"type":"data-model","title":"Data model","content":{"mermaid":"erDiagram\n    RULE_SET_VERSION ||--|{ RULE : contains\n    WATCHLIST_VERSION ||--|{ WATCHLIST_ENTRY : contains"}}---

### Story 1.4: Validation evidence pack and activation gate
**As a** Chief Compliance Officer, **I want** activation blocked until sign-off is recorded, **so that** M2 is met before any live screening.

- **AC1:** Given a rule version without both the assessor report and the compliance sign-off, when activation against live traffic is attempted, then it is refused and the attempt is logged.
- **AC2:** Given both records, when an authorised user activates that version, then the activation records the approver, time and document references.
- **AC3:** Given a candidate version, when the evidence pack is generated, then it contains the rules, watchlist version, test inputs and test outputs listed in the agreed plan.

**Out of scope:** the assessor's own review; regulator submissions.
**Architecture Constraints:** C1: the gate is enforced by the system, not by procedure alone.
**NFRs:** activation permission is separate from rule editing. **Dependencies:** 1.1, 1.3. **Complexity:** 2

---CANVAS-JSON: {"type":"data-model","title":"Data model","content":{"mermaid":"erDiagram\n    RULE_SET_VERSION ||--o| RULE_ACTIVATION : activated_by"}}---

---

## Epic 2: Real-time screening pipeline
**File:** `epics/screening-pipeline.md` · **Slicing:** risk-first · **Stories:** 3 · **Guardrails:** absent

**Goal:** Screen every transaction within 60 seconds without touching payment origination.

### Story 2.1: Screen a transaction event end to end
**As a** Payments Operations Engineer, **I want** transaction events streamed to the engine, **so that** M1 (latency) replaces batch delay.

- **AC1:** Given a test event on the stream, when it is received, then a decision is produced within 60 seconds, with receipt and decision timestamps recorded.
- **AC2:** Given the integration, when its permissions are inspected, then it has read-only access to transaction events.
- **AC3:** Given screened test events, when the monitoring dashboard is opened, then it shows p99 and maximum latency and the count over 60 seconds.

**Out of scope:** origination changes; blocking or holding payments.
**Architecture Constraints:** C1: non-production data until activation. C2: events and decisions are retained. C3: 60-second limit.
**NFRs:** encryption in transit. **Dependencies:** 1.3. **Complexity:** 3

### Story 2.2: No transaction goes unscreened
**As a** Payments Operations Engineer, **I want** gaps detected and recovered, **so that** M1 covers every transaction.

- **AC1:** Given a source count and a decision count for a period, when they differ, then each missing transaction ID is listed and an operational alarm is raised.
- **AC2:** Given an engine outage in test, when the engine recovers, then every event received or published during the outage gets a decision, and any over 60 seconds is recorded as a breach.
- **AC3:** Given a malformed event, when processing fails, then it is held for investigation, counted as unscreened and alarmed.
- **AC4:** Given a redelivered event, when it is processed, then no duplicate alert is created.

**Out of scope:** re-screening historical transactions; repairing source data.
**Architecture Constraints:** C1: non-production until activation. C2: held events are retained. C3: breaches are recorded.
**NFRs:** reconciliation covers each 24-hour window. **Dependencies:** 2.1. **Complexity:** 3

---CANVAS-JSON: {"type":"data-model","title":"Data model","content":{"mermaid":"erDiagram\n    RECONCILIATION_RUN ||--o{ SCREENING_EXCEPTION : records"}}---

### Story 2.3: Prove 2,000 TPS sustained
**As a** Payments Operations Engineer, **I want** load-test evidence at peak, **so that** M1 holds in production.

- **AC1:** Given synthetic load at 2,000 TPS for an agreed duration, when the test ends, then every event has a decision within 60 seconds.
- **AC2:** Given the same run, when queue depth is plotted, then it shows no sustained growth.
- **AC3:** Given the run with full rules, watchlist and audit writing enabled, when results are published, then they include p99, maximum, throughput and the environment's sizing.

**Out of scope:** capacity beyond 2,000 TPS; load testing the source payment systems.
**Architecture Constraints:** C1: synthetic data only. C3: pass condition.
**NFRs:** the test environment's difference from production is documented. **Dependencies:** 2.1, 2.2, 3.1. Run a first throughput spike as soon as 2.1 exists. **Complexity:** 3

---

## Epic 3: Evidence, analyst workflow and go-live
**File:** `epics/evidence-workflow-golive.md` · **Slicing:** risk-first · **Stories:** 5 · **Guardrails:** absent

**Goal:** Make each decision evidenced and actionable, then replace the batch process safely.

### Story 3.1: Full audit trail
**As a** Chief Compliance Officer, **I want** every decision reconstructable, **so that** M2 has the evidence the assessor needs.

- **AC1:** Given any decision, when it is retrieved, then it shows rule version, watchlist version, inputs, output and timestamp.
- **AC2:** Given an analyst action on an alert, when the trail is retrieved, then it shows the analyst, action and time.
- **AC3:** Given an existing audit record, when a user or service attempts to change or delete it, then the attempt is refused and logged.
- **AC4:** Given the audit store is unavailable, when a transaction is screened, then it is not marked complete until its record is written.

**Out of scope:** reporting dashboards; regulator-facing exports.
**Architecture Constraints:** C2: records are retained for at least 5 years. C3: audit writing fits within the budget.
**NFRs:** encryption at rest; access logging. **Dependencies:** 2.1. **Complexity:** 3

---CANVAS-JSON: {"type":"data-model","title":"Data model","content":{"mermaid":"erDiagram\n    RULE_SET_VERSION ||--o{ SCREENING_DECISION : applied_to\n    WATCHLIST_VERSION ||--o{ SCREENING_DECISION : applied_to\n    SCREENING_DECISION ||--o{ AUDIT_EVENT : evidenced_by"}}---

### Story 3.2: Retention at a separate location
**As a** Chief Compliance Officer, **I want** records replicated and protected off-site, **so that** M2 is not blocked by a retention gap.

- **AC1:** Given a new transaction record or decision in test, when replication completes, then a matching copy exists at the secondary location.
- **AC2:** Given a record less than 5 years old, when deletion is attempted at either location, then it is refused.
- **AC3:** Given loss of the primary store in a test, when records are restored from the secondary, then counts and checksums match.
- **AC4:** Given replication falls behind an agreed threshold, when the threshold is crossed, then an alarm is raised.

**Out of scope:** disaster recovery of the screening engine; migrating legacy vendor records.
**Architecture Constraints:** C2: applies in full.
**NFRs:** data residency to be confirmed. **Dependencies:** 3.1. **Complexity:** 2

### Story 3.3: Analyst alert queue
**As an** AML Compliance Analyst, **I want** to review alerts as they arise, **so that** M2 includes a demonstrable human review control. *(This metric link is indirect.)*

- **AC1:** Given an "alert" decision, when the analyst opens the queue, then the alert shows the transaction, matched rule and age.
- **AC2:** Given an open alert, when the analyst escalates or dismisses it with a reason, then its status changes and the action appears in the audit trail.
- **AC3:** Given a dismissal without a reason, when it is submitted, then it is rejected.
- **AC4:** Given a user without the analyst role, when they request the queue, then access is refused.

**Out of scope:** automated alert disposition; analyst productivity reporting.
**Architecture Constraints:** C2: alert records are retained.
**NFRs:** least-privilege access, since disclosing suspicion can amount to tipping off. **Dependencies:** 1.3, 3.1. **Complexity:** 2

---CANVAS-JSON: {"type":"data-model","title":"Data model","content":{"mermaid":"erDiagram\n    SCREENING_DECISION ||--o| ALERT : raises\n    ALERT ||--o{ AUDIT_EVENT : evidenced_by"}}---

### Story 3.4: SAR workflow linkage
**As an** AML Compliance Analyst, **I want** an escalated alert handed to the filing workflow, **so that** M2 can show alerts connect to the reporting process. *(This metric link is weak; see the coverage matrix.)*

- **AC1:** Given an escalated alert, when the analyst starts a SAR case against the workflow interface (a stub until confirmed), then the request carries the alert ID, transaction and rule.
- **AC2:** Given a case reference is returned, when the alert is viewed, then the reference and time appear on it and in the audit trail.
- **AC3:** Given the workflow is unavailable, when the handoff fails, then the alert stays escalated, the failure is shown and a retry is available.

**Out of scope:** automated SAR filing; changes to the compliance team's filing process.
**Architecture Constraints:** C2: the linkage records are retained.
**NFRs:** restricted access to SAR data. **Dependencies:** 3.3. **Complexity:** 2

---CANVAS-JSON: {"type":"data-model","title":"Data model","content":{"mermaid":"erDiagram\n    ALERT ||--o| SAR_CASE_LINK : escalated_to"}}---

### Story 3.5: Cut over from vendor batch screening (migration story)
**As a** Chief Compliance Officer, **I want** a controlled switch from batch to real-time screening, **so that** M1 is achieved with no screening gap.

This uses the `migration-story.md` type. The template wasn't readable, so the content below needs fitting to it.

- **AC1:** Given C1 is not satisfied, when cutover readiness is checked, then it fails and the vendor process stays in place.
- **AC2:** Given an agreed cutover point, when the switch occurs, then reconciliation shows every transaction on either side screened by the vendor or the new engine.
- **AC3:** Given a rollback trigger is met in rehearsal, when rollback runs, then vendor screening resumes and the affected transactions are all submitted to it.
- **AC4:** Given cutover is complete, when vendor alerts remain open, then each is closed or recorded in the new queue with its source.

**Out of scope:** terminating the vendor contract; historical re-screening.
**Architecture Constraints:** C1: blocking precondition. C2: vendor-period records remain retained. C3: applies from the cutover point.
**NFRs:** rehearsed rollback. **Dependencies:** 1.4, 2.3, 3.2, 3.3, 3.4. **Complexity:** 3

---

## Regulated constraint propagation (Step 4a)

| Constraint | Triggering stories | Result |
|---|---|---|
| C1 | 1.2, 1.3, 1.4, 2.1, 2.2, 2.3, 3.5 | Present in all |
| C2 | 2.1, 2.2, 3.1, 3.2, 3.3, 3.4, 3.5 | Present in all |
| C3 | 1.3, 2.1, 2.2, 2.3, 3.1, 3.5 | Present in all |

Story 1.1 is excluded as vendor engagement only. Other omissions are stories outside that constraint's implementation scope. These trigger assignments await operator confirmation.

## Benefit coverage matrix

| Metric | Stories that move it |
|---|---|
| M1: latency | 2.1, 2.2, 2.3, 3.5 |
| M2: sign-off | 1.1, 1.2, 1.3, 1.4, 3.1, 3.2, 3.3, 3.4 |

Both metrics are covered and every story is linked. However, 3.3 and 3.4 exist mainly to meet MVP item 3 and the analyst's SAR problem, which neither metric measures. Consider an M4 for time from alert to SAR decision.

## Scope accumulator

| MVP item | Stories |
|---|---|
| 1. Real-time stream | 2.1, 2.2, 2.3 |
| 2. Rule set | 1.2, 1.3, 1.4 |
| 3. Alert queue and SAR linkage | 3.3, 3.4 |
| 4. Audit trail | 3.1 |
| Constraints 1 and 2 | 1.1, 3.2 |
| Addition | 3.5 |

⚠️ **Scope ratio is 3.0 (12 stories / 4 items).** I selected option 3: the ratio mostly reflects decomposition and mandatory constraints.

The one addition is **3.5, cutover**. I recommend adding it to MVP scope, but that **needs approval from Sarah Chen and Raj Patel**, and I have not changed the discovery artefact.

**Deferred:** a results and queue-status view for the Payments Operations Engineer. That persona's visibility problem is **only partly addressed**, through the monitoring in 2.1 and 2.2. Any later view needs tipping-off access controls.

## NFR profile (`nfr-profile.md`)

**Status:** Draft, pending confirmation and human sign-off of regulatory clauses.

| Area | Requirement |
|---|---|
| Performance | Each transaction within 60 s at 2,000 TPS; report p99 |
| Completeness | Zero unscreened transactions per 24 hours |
| Security | Least privilege, encryption in transit and at rest, immutable audit, separated activation rights (proposed) |
| Data classification | Restricted (proposed) |
| Data residency | Not defined; separate location required |
| Availability SLA | **Not defined**; needed, given zero-missed and 60 s |
| Compliance | AML/CFT Act 2009, FMA Model Risk Policy; also check Privacy Act 2020 |

## Decisions to log (`decisions.md`, proposed)

- **SCOPE:** 3.5 added, pending approval.
- **SCOPE:** live SAR workflow integration ACs deferred, as availability is unconfirmed. Revisit when the interface is available in test.
- **SCOPE:** production second-site verification deferred. Revisit when the site is provisioned. It remains a go-live condition.
- **SCOPE:** the Payments Operations results view is deferred to post-MVP.
- **ASSUMPTION:** a 2,000 TPS test environment and the vendor export will be available. Confirm both before definition of ready for 2.3 and 1.2.
- **DESIGN:** diagram entity names are proposed. No migration files were available to match or to check for reuse.

**Capture log (agent-auto):** the validation gate precludes live shadow running, so validation and load evidence must come from non-production data.

## State update: not written

Apply this to `.github/pipeline-state.json`, adding your feature slug and the current timestamp:

```json
{
  "stage": "definition",
  "health": "amber",
  "slicingStrategy": "risk-first",
  "guardrails": [],
  "epics": [
    {"slug":"validation-and-rules","name":"Validation and rule assurance","status":"not-started","stories":[
      {"slug":"engage-assessor","name":"Engage assessor","stage":"definition","health":"amber"},
      {"slug":"rule-library-import","name":"Rule library import","stage":"definition","health":"green"},
      {"slug":"versioned-rules","name":"Versioned rule set","stage":"definition","health":"green"},
      {"slug":"activation-gate","name":"Evidence pack and activation gate","stage":"definition","health":"green"}]},
    {"slug":"screening-pipeline","name":"Real-time screening pipeline","status":"not-started","stories":[
      {"slug":"screen-event","name":"Screen an event end to end","stage":"definition","health":"green"},
      {"slug":"screening-completeness","name":"No unscreened transactions","stage":"definition","health":"green"},
      {"slug":"peak-load-proof","name":"2,000 TPS proof","stage":"definition","health":"amber"}]},
    {"slug":"evidence-workflow-golive","name":"Evidence, analyst workflow and go-live","status":"not-started","stories":[
      {"slug":"audit-trail","name":"Audit trail","stage":"definition","health":"green"},
      {"slug":"separate-site-retention","name":"Separate-site retention","stage":"definition","health":"amber"},
      {"slug":"alert-queue","name":"Alert queue","stage":"definition","health":"green"},
      {"slug":"sar-linkage","name":"SAR workflow linkage","stage":"definition","health":"amber"},
      {"slug":"vendor-cutover","name":"Vendor cutover","stage":"definition","health":"amber"}]}
  ],
  "metrics": [
    {"id":"M1","contributingStories":["screen-event","screening-completeness","peak-load-proof","vendor-cutover"]},
    {"id":"M2","contributingStories":["engage-assessor","rule-library-import","versioned-rules","activation-gate","audit-trail","separate-site-retention","alert-queue","sar-linkage"]}
  ]
}
```

Merge the `metrics` entries into the existing records rather than replacing them. No timing record was appended.

## Definition drafted: 3 epics, 12 stories

The next steps are to resolve the five items at the top, then run `/review`. I skipped the learnings step and the `/estimate` refinement; run `/estimate` if you want a focus-time forecast first.