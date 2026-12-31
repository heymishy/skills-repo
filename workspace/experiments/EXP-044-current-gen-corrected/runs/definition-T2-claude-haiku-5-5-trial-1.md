# /definition: AML Transaction Monitoring Module

**Run mode:** non-interactive, single turn. I took the recommended option at each decision point and noted each choice.

**Tooling limit:** I can't read or write files in this environment. Everything below is the content that would be saved to the listed paths, not files on disk. The pipeline state update, timing record, and file saves are **not done** and need to be run separately.

---

## Entry condition check

| Check | Result |
|---|---|
| Discovery artefact, status Approved | ✅ Approved 2026-04-05 (Sarah Chen, Raj Patel) |
| Benefit-metric artefact present | ✅ Active |
| At least one metric with a target | ✅ M1 (p99 < 60s), M2 (FMA sign-off, binary) |
| `architecture-guardrails.md` | ⚠️ Not in the context provided. Guardrail check skipped; flagged below. |
| `reference/` materials | Not provided. Assumed none. |

**Discovery loaded:** AML Transaction Monitoring Module
**MVP scope items:** 4
**Benefit metrics:** 2 (M1, M2)
**Personas:** AML Compliance Analyst, Chief Compliance Officer, Payments Operations Engineer

---

## Slicing strategy: Risk-first (recommended option 4)

Three assumptions are untested: 2,000 TPS sustained load, vendor rule-library import, and FMA validation timing. There is also a regulated sign-off gate (Constraint 1) that blocks go-live. Risk-first puts the spikes and gate work ahead of feature build, so failures show up early.

---

## Epic structure

| Epic | Title | Stories | MVP item |
|---|---|---|---|
| E1 | Real-time screening ingestion | 3 | MVP 1 |
| E2 | Rule set and pattern detection | 5 | MVP 2 |
| E3 | Alert queue and SAR linkage | 2 | MVP 3 |
| E4 | Audit trail and retention | 2 | MVP 4, Constraint 2 |
| E5 | Model risk validation gate | 2 | Constraint 1 (not an MVP item) |

Total: 14 stories. Ordering within each epic is risk-first.

---

## Epic E1: Real-time screening ingestion
*File: `artefacts/aml-transaction-monitoring/epics/e1-realtime-ingestion.md`*

### S1.1: Load-test screening at 2,000 TPS (risk spike, first in sequence)
- **Persona:** Payments Operations Engineer
- **Story:** As a Payments Operations Engineer, I want the screening path proven at sustained 2,000 TPS before build completes, so that the latency target is known to be achievable.
- **So that:** M1 (p99 < 60s) can be evidenced before go-live, not discovered after it.
- **ACs:**
  1. **Given** a production-representative environment, **when** 2,000 TPS is sustained for a defined duration, **then** the p99 end-to-end latency is recorded.
  2. **Given** the load test completes, **when** results are reviewed, **then** the p99 is compared against the 60s threshold and the result is written to the decision log.
  3. **Given** the p99 exceeds 60s or alert backlog grows without bound, **when** the test ends, **then** the story is marked failed and blocks E1.2 sign-off.
- **Out of scope:** Tuning or re-architecture (follow-on work if the test fails). Historical re-screening.
- **Architecture constraints:** Constraint 3 (60s at 2,000 TPS).
- **Dependencies:** None.
- **Platform gate (D2-platform):** The load-test environment has not been confirmed in the delivery context. Written against a production-representative environment. If that environment is unavailable, defer this story and log a SCOPE decision with the revisit trigger "reinstate when the environment is available."

### S1.2: Consume transaction events and produce screening decisions
- **Persona:** Payments Operations Engineer
- **Story:** As a Payments Operations Engineer, I want each transaction event to be screened on receipt, so that screening no longer waits for the daily batch.
- **So that:** M1 (p99 < 60s from event receipt).
- **ACs:**
  1. **Given** a transaction event is received, **when** the engine processes it, **then** a screening decision is produced within 60 seconds of receipt at sustained peak load.
  2. **Given** an event fails processing, **when** the failure occurs, **then** the event is retried and, if still failing, routed to a dead-letter queue that raises an operational alert. It is never silently dropped.
  3. **Given** the origination system, **when** this story is deployed, **then** no origination-path code is modified (read-only consumption).
- **Out of scope:** Upstream origination changes. Watchlist management UI.
- **Architecture constraints:** Constraint 3. Constraint 1 (this is the live screening path; cannot activate before E5.2 gate passes). Constraint 2 (persists transaction records; see S4.3).
- **Dependencies:** S1.1 (E1 sign-off).

### S1.3: Record and display screening latency
- **Persona:** Chief Compliance Officer
- **Story:** As the Chief Compliance Officer, I want each decision timestamped from receipt to output and displayed as a rolling p99, so that I can evidence real-time screening to the FMA.
- **So that:** M1 is measured weekly for the first 60 days post-go-live.
- **ACs:**
  1. **Given** a decision is produced, **when** it is persisted, **then** the receipt and decision timestamps are both stored.
  2. **Given** the dashboard is opened, **when** the rolling window is selected, **then** p99 latency is displayed for that window.
  3. **Given** no decisions exist in the window, **when** the dashboard loads, **then** it shows "no data" rather than zero.
- **Out of scope:** Alerting on latency breach (post-MVP).
- **Architecture constraints:** None beyond the standard observability pattern.
- **Dependencies:** S1.2.

---

## Epic E2: Rule set and pattern detection
*File: `artefacts/aml-transaction-monitoring/epics/e2-rule-detection.md`*

### S2.1: Import and validate vendor rule library (risk spike)
- **Persona:** AML Compliance Analyst
- **Story:** As an AML Compliance Analyst, I want the vendor's full rule library imported into the new engine with no loss, so that existing detection coverage carries over.
- **So that:** The rule set is in a state that can be validated under the FMA Model Risk Policy (M2).
- **ACs:**
  1. **Given** the vendor export, **when** it is imported, **then** the imported rule count reconciles exactly with the export count.
  2. **Given** a rule that cannot be represented in the new engine, **when** import runs, **then** that rule is listed in an exceptions report and not silently skipped.
  3. **Given** the import completes, **when** a sample of rules is evaluated against reference transactions, **then** the outputs match the vendor engine's outputs.
- **Out of scope:** Writing new rules. Rule tuning.
- **Dependencies:** Assumption (vendor extraction permitted, not yet tested against the full rule set).
- **D1-prereq check:** The rule library originates from a vendor system, not a repository. Assumed to be a delivery input to this codebase. Operator should confirm before S2.2–S2.5 start.

### S2.2: Detect velocity patterns
- **Persona:** AML Compliance Analyst
- **Story:** As an AML Compliance Analyst, I want velocity rules to flag accounts exceeding configured transaction frequency or value within a window.
- **So that:** Velocity-based suspicious activity is surfaced to the alert queue in near real time.
- **ACs:**
  1. **Given** a velocity threshold is configured, **when** an account exceeds it within the window, **then** an alert is raised referencing the rule version.
  2. **Given** an account is below threshold, **when** events arrive, **then** no alert is raised.
  3. **Given** window boundaries, **when** events fall on the edge, **then** the inclusion rule is deterministic and documented.
- **Out of scope:** Cross-institution velocity.
- **Architecture constraints:** Constraint 1 (detection rules are the model under FMA validation).
- **Dependencies:** S2.1, S2.5.

### S2.3: Detect structuring patterns
- **Persona:** AML Compliance Analyst
- **Story:** As an AML Compliance Analyst, I want structuring rules to flag repeated transactions just below reporting thresholds.
- **So that:** Structuring attempts are surfaced for review.
- **ACs:**
  1. **Given** a threshold and a band below it, **when** multiple transactions fall in the band within the window, **then** an alert is raised.
  2. **Given** a single transaction in the band, **when** evaluated, **then** no alert is raised.
  3. **Given** the threshold changes, **when** the rule is re-evaluated, **then** the prior version's decisions are unchanged.
- **Out of scope:** Automated SAR determination.
- **Architecture constraints:** Constraint 1.
- **Dependencies:** S2.1, S2.5.

### S2.4: Match counterparties against static watchlist
- **Persona:** AML Compliance Analyst
- **Story:** As an AML Compliance Analyst, I want counterparties matched against the loaded watchlist, so that listed parties generate alerts.
- **So that:** Watchlist hits reach the alert queue as soon as the transaction is screened.
- **ACs:**
  1. **Given** a counterparty on the watchlist, **when** a transaction involves it, **then** an alert is raised with the matched list entry ID.
  2. **Given** the static watchlist is loaded via the admin process, **when** it is replaced, **then** the active watchlist version is recorded on subsequent decisions.
  3. **Given** name-match ambiguity, **when** a near match occurs, **then** it is flagged with a match score rather than a binary result.
- **Out of scope:** Watchlist management UI (post-MVP).
- **Architecture constraints:** Constraint 1.
- **Dependencies:** S2.1, S2.5.

### S2.5: Version and configure rule parameters
- **Persona:** AML Compliance Analyst
- **Story:** As an AML Compliance Analyst, I want rule thresholds to be configurable and versioned, so that changes are controlled and traceable.
- **So that:** Each decision can record the exact rule version applied (MVP 4).
- **ACs:**
  1. **Given** a rule parameter is changed, **when** saved, **then** a new version is created and the prior version is retained.
  2. **Given** a decision is produced, **when** recorded, **then** the rule version identifier is attached.
  3. **Given** an unapproved version, **when** activation is attempted, **then** it is rejected (see S5.2).
- **Out of scope:** Rule authoring UI.
- **Architecture constraints:** Constraint 1.
- **Dependencies:** S2.1.

---

## Epic E3: Alert queue and SAR linkage
*File: `artefacts/aml-transaction-monitoring/epics/e3-alert-queue.md`*

### S3.1: Present alerts to analysts in near real time
- **Persona:** AML Compliance Analyst
- **Story:** As an AML Compliance Analyst, I want alerts to appear in a queue as they are raised, so that I am reviewing current data, not 18-hour-old batches.
- **So that:** M1 (p99 < 60s) is experienced end-to-end by the analyst.
- **ACs:**
  1. **Given** an alert is raised, **when** it is queued, **then** it appears in the analyst queue within the M1 latency budget.
  2. **Given** the queue is busy, **when** analysts load it, **then** alerts are ordered by severity then age.
  3. **Given** an alert is opened, **when** the analyst views it, **then** the triggering inputs and rule version are visible.
- **Out of scope:** Automated disposition.
- **Dependencies:** S1.2, S2.2–S2.4.

### S3.2: Refer an alert to SAR filing
- **Persona:** AML Compliance Analyst
- **Story:** As an AML Compliance Analyst, I want to refer an alert to the compliance team's SAR workflow with a link back to the alert, so that filing windows are met.
- **So that:** The bank can meet its reporting obligation under AML/CFT Act s.30.
- **ACs:**
  1. **Given** an alert, **when** the analyst selects "refer to SAR," **then** a referral record is created linked to the alert ID.
  2. **Given** a referral is created, **when** the SAR team views it, **then** it shows the alert, inputs, and timestamp.
  3. **Given** a referral is created, **when** the system processes it, **then** no SAR is filed automatically.
- **Out of scope:** SAR filing automation (separate workstream, separate regulatory engagement).
- **Architecture constraints:** Constraint 2 (referral records are retained; see S4.3).
- **Dependencies:** S3.1, S4.1.

---

## Epic E4: Audit trail and retention
*File: `artefacts/aml-transaction-monitoring/epics/e4-audit-retention.md`*

### S4.1: Record a complete audit trail per screening decision
- **Persona:** Chief Compliance Officer
- **Story:** As the Chief Compliance Officer, I want every decision recorded with rule version, inputs, output, timestamp, and analyst action, so that I can evidence screening to the FMA.
- **So that:** Evidence exists for M2 (model risk sign-off) and for regulator examination.
- **ACs:**
  1. **Given** a decision, **when** persisted, **then** the record contains rule version, inputs, output, and timestamp.
  2. **Given** an analyst acts on an alert, **when** the action is saved, **then** it is appended to the decision's record with actor and time.
  3. **Given** a stored record, **when** anyone attempts to modify it, **then** the modification is rejected and the attempt is logged.
- **Out of scope:** Retention period enforcement (S4.3).
- **Architecture constraints:** Constraint 2 (see S4.3). Constraint 1 (evidence for validation).
- **Dependencies:** S1.2, S2.5.

### S4.2: Retain transaction records and decisions for five years at a geographically separate location
- **Persona:** Chief Compliance Officer
- **Story:** As the Chief Compliance Officer, I want transaction records and screening decisions retained for at least five years at a geographically separate location, so that the bank meets AML/CFT Act s.24(1).
- **So that:** The bank can produce records on request for the full statutory period.
- **ACs:**
  1. **Given** a transaction record or decision is written, **when** replication runs, **then** a copy exists in a geographically separate location within the replication SLA.
  2. **Given** a record younger than five years, **when** deletion is attempted, **then** it is blocked.
  3. **Given** a retention audit, **when** run, **then** it reports the replication status of every record.
- **Out of scope:** Archival tiering cost optimisation.
- **Architecture constraints:** Constraint 2 (AML/CFT Act s.24(1), regulated).
- **Dependencies:** S4.1.
- **Data residency:** Geographic separation requirement is stated; the specific location is not. Operator to confirm before DoR.

---

## Epic E5: Model risk validation gate
*File: `artefacts/aml-transaction-monitoring/epics/e5-model-validation.md`*

### S5.1: Assemble model documentation for FMA independent validation
- **Persona:** Chief Compliance Officer
- **Story:** As the Chief Compliance Officer, I want a complete model documentation package assembled, so that the independent validator can begin without delay.
- **So that:** M2 (FMA sign-off) is achievable within the 6-month target.
- **ACs:**
  1. **Given** the rule set and engine, **when** the package is assembled, **then** it includes rule definitions, versions, and parameter rationale.
  2. **Given** the audit trail, **when** the package is assembled, **then** it includes sample decision records with their evidence.
  3. **Given** the package is complete, **when** the CCO reviews it, **then** a signed review record is stored.
- **Out of scope:** The independent validation itself (external).
- **Architecture constraints:** Constraint 1.
- **Dependencies:** S2.1–S2.5, S4.1.
- **Platform gate (D2-platform):** The validator is not engaged. This story covers only the documentation package, which is producible now.

### S5.2: Block activation of screening rules without recorded sign-off
- **Persona:** Chief Compliance Officer
- **Story:** As the Chief Compliance Officer, I want the system to refuse live activation of screening rules until a sign-off record exists, so that Constraint 1 is enforced technically, not only by process.
- **So that:** No live transaction is screened by an unvalidated model.
- **ACs:**
  1. **Given** a rule version with no sign-off record, **when** production activation is attempted, **then** activation is rejected and the attempt is logged.
  2. **Given** a sign-off record exists, **when** activation is attempted by a user without approval authority, **then** activation is rejected.
  3. **Given** a sign-off record exists and the approver is authorised, **when** activation is attempted, **then** activation succeeds and the record is linked to the version.
- **Out of scope:** Recording the FMA's own sign-off (deferred; see scope notes).
- **Architecture constraints:** Constraint 1 (FMA Model Risk Policy, regulated process gate).
- **Dependencies:** S2.5.

**Deferred: Record FMA sign-off receipt.** Blocked until an FMA-registered assessor is engaged. Revisit trigger: "reinstate when the independent validator is contracted."

---

## Architecture constraints roll-up

| Constraint | Type | Stories |
|---|---|---|
| C1: FMA Model Risk sign-off before activation | Regulated process gate | S1.2, S2.2, S2.3, S2.4, S5.1, S5.2 |
| C2: 5-year retention, geographically separate (AML/CFT Act s.24(1)) | Regulated retention rule | S3.2, S4.1, S4.2 |
| C3: 60s at 2,000 TPS | Technical NFR | S1.1, S1.2 |

**Step 4a — regulated constraint propagation:** Run per story. Each triggering story above has its constraint in Architecture Constraints. Trigger table was assigned by agent (source: agent-auto), not confirmed by the operator. Operator to review.

**Architecture guardrails:** Not checked. `.github/architecture-guardrails.md` was not in the context provided, so the Step 1.5 check and guardrails seeding were skipped. Run `/definition` again with the file present.

---

## Benefit coverage matrix

| Metric | Stories that move it | Status |
|---|---|---|
| M1: Screening latency p99 < 60s | S1.1, S1.2, S1.3, S3.1 | ✅ Covered |
| M2: FMA model risk sign-off | S2.1, S4.1, S5.1, S5.2 | ⚠️ Partial (see below) |

**METRIC GAP — M2 (partial coverage, external dependency):** M2 is a binary milestone that depends on an external assessor. Build stories can only prepare the evidence. Vendor engagement is not scheduled, and the stated validation lead time is 3–5 months against a 6-month target. **Recommended option:** keep the stories, mark M2 as externally dependent, and flag timeline risk to the CCO.

**STORY GAPS — rule stories S2.2–S2.5 have no direct metric:** They serve MVP item 2 and the model under validation, but do not move M1 or M2 directly. **Recommended option:** link them to M2, since they are the model being validated, and flag that the benefit-metric artefact should add a detection-coverage metric.

**Discovery success indicator not in benefit-metric artefact:** "Zero transactions missed by screening engine in any 24-hour production window." Not tracked as a metric. Flag to the benefit-metric owner.

---

## Scope accumulator

| Item | Count |
|---|---|
| Discovery MVP scope items | 4 |
| Stories written | 14 |
| Stories with scope additions | 4 |
| Stories deferred to post-MVP | 1 (FMA sign-off recording) |
| Stories with no direct metric | 4 (S2.2–S2.5) |

**Coverage:** All 4 MVP items covered.

**Scope additions not in MVP list:**
- S1.1: load-test spike (driven by assumption, 2,000 TPS)
- S2.1: rule-library import spike (driven by assumption)
- S5.1 and S5.2: model documentation and activation gate (driven by Constraint 1, not an MVP item)
- S4.2: retention (driven by Constraint 2; arguably part of MVP 4)

**Ratio:** 14 stories / 4 MVP items = 3.5. Above 1.5, but the ratio is misleading: MVP items are broad and the additions come from the discovery's own constraints and assumptions, not new features.

**Recommended option: 3 (Correct).** The additions are constraint- and assumption-driven, not scope creep. The discovery artefact should be updated to list them explicitly. I have not edited it, since file writes aren't available here.

**Persona need not in MVP:** Payments Operations Engineer's visibility of screening results and alert queue status is named in the discovery personas but not in MVP scope. No story written. **Recommended option: defer to post-MVP** and record a SCOPE decision.

---

## NFR profile — AML Transaction Monitoring
*File: `artefacts/aml-transaction-monitoring/nfr-profile.md`*

| Field | Value |
|---|---|
| Performance | p99 < 60s from receipt at 2,000 TPS sustained |
| Security | ⚠️ Not defined in discovery. Operator to specify. |
| Data classification | Restricted (recommended: AML transaction data) |
| Data residency | Geographically separate retention location required; location not specified |
| Availability SLA | ⚠️ Not defined. Operator to specify. |
| Compliance frameworks | AML/CFT Act 2009 s.24(1), s.30; FMA Model Risk Policy |

**Named regulatory clauses require human sign-off before DoR.** This profile needs sign-off from the CCO before any story reaches /definition-of-ready.

---

## Decisions logged (to `decisions.md`, not yet written)

- **SCOPE:** S1.1 platform gate. Load-test environment not confirmed. Revisit when available.
- **SCOPE:** S5.3 deferred. FMA sign-off recording. Revisit when validator is contracted.
- **SCOPE:** Payments Ops visibility deferred to post-MVP.
- **DESIGN:** Risk-first slicing selected.
- **D1-prereq:** S2.1 rule-library origin needs operator confirmation before S2.2–S2.5 start.

---

## Skipped steps (non-interactive)

- **Learnings exit (D3):** Skipped. No session learnings to record.
- **Estimate prompt (E2):** Skipped. Recommend running `/estimate` once the files are saved and the operator has confirmed the open items.
- **Pipeline state update:** **Not done.** Requires writing `.github/pipeline-state.json` (feature stage: definition, slicing strategy: risk-first, 5 epics with nested stories, guardrails seeded from the registry if present, metric `contributingStories` backfilled for M1 and M2).
- **Timing record:** **Not written.** Requires `appendTimingRecord` in `scripts/lib/pipeline-timings.js`.
- **Canvas markers:** Not emitted. The `data-model` and `program-design` markers belong in the saved artefacts once they are written.

---

## Open items for the operator

1. Confirm the D1-prereq origin of the vendor rule library (S2.1).
2. Specify security requirements, availability SLA, and the geographic retention location (NFR profile).
3. Confirm the Step 4a trigger table for C1 and C2.
4. Decide whether M2's external timeline risk is escalated to the CCO.
5. Add a detection-coverage metric to the benefit-metric artefact.
6. Provide `architecture-guardrails.md` and re-run the guardrail check.
7. Save the files above and run the state update.