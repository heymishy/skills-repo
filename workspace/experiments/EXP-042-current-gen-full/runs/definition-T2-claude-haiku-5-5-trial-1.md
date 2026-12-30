# /definition: AML Transaction Monitoring Module

**Run mode:** non-interactive. Where the skill asked for a choice, I took the recommended option and noted it under Decisions.

**Entry conditions:** met. Discovery is Approved (Sarah Chen, Raj Patel, 2026-04-05). The benefit-metric artefact is Active with two metrics that have targets (M1, M2).

**Not supplied:** `.github/architecture-guardrails.md` and `artefacts/[feature]/reference/`. I proceeded without them. Architecture Constraint fields cite only the discovery constraints C1–C3, and ADR references are pending.

---

## Step 1: Context

> **Discovery loaded:** AML Transaction Monitoring Module
> **MVP scope items found:** 4
> **Benefit metrics found:** 2 (M1 screening latency, M2 FMA sign-off)
> **Personas identified:** AML Compliance Analyst, Chief Compliance Officer, Payments Operations Engineer

---

## Decisions taken

| ID | Decision | Basis |
|----|----------|-------|
| D-1 | **Slicing strategy: walking skeleton** | The engine is new, 2,000 TPS is untested, and the vendor rule export is untested. Proving the event-to-decision-to-audit path first de-risks M1 before rules are layered on. |
| D-2 | Guardrails file not supplied; proceeded without the Step 1.5 check | Logged for follow-up. Run `/bootstrap` or add the guardrails file before `/review`. |
| D-3 | **Platform-availability gate applied to three ACs** | See the Deferrals section. |
| D-4 | S1.4 (vendor rule import) uses the migration-story format | It is a data import with reconciliation and rollback needs. |
| D-5 | Data Model reuse check: no existing schema was supplied, so the new entities proceed as genuinely new | Confirm against existing migrations before DoR. |
| D-6 | Scope drift: took option 1 (intentional growth) | The additions are constraint-driven. See Step 6. |
| D-7 | Learnings exit: skipped | Nothing new beyond D-1 to D-6. |
| D-8 | Estimate prompt: skipped in this run | Run `/estimate` separately once the story set is accepted. |

---

## Epics

**Epic 1: `epics/epic-1-realtime-screening-core.md`**
Slicing strategy: **walking skeleton**. Real-time event-to-decision path, rule set, activation gate, vendor import, latency verification. 5 stories.

**Epic 2: `epics/epic-2-analyst-review-evidence.md`**
Slicing strategy: **walking skeleton** (continues the skeleton into analyst workflow and evidence). Alert queue, audit trail, retention, validation evidence. 4 stories.

---

## Stories

### Epic 1

**S1.1: Screening walking skeleton** (`stories/s1-1-screening-walking-skeleton.md`)
- **Persona:** Payments Operations Engineer
- **Metric:** M1
- **So that:** a transaction event reaches a stored screening decision end to end, with latency measured, before any rules are added.
- **Out of scope:** configurable rules (S1.2); analyst alert queue (S2.1); any live effect on payments (S1.3); 2,000 TPS load (S1.5).
- **ACs:**
  1. Given a transaction event on the stream, when the engine receives it, then a decision record is persisted with transaction reference, outcome, and timestamp.
  2. Given a transaction whose counterparty is on the static watchlist, when screened, then the decision is recorded as a match and labelled shadow.
  3. Given any decision in the skeleton, when it is produced, then it does not alter payment status.
  4. Given a synthetic event in staging, when processed, then elapsed time from receipt to decision is recorded for the latency dashboard.
- **Architecture Constraints:** C1 (no live effect before activation gate); C2 (decisions persisted to retained store); C3 (latency measurement).
- **Dependencies:** none.

**S1.2: AML/CFT rule set** (`stories/s1-2-aml-rule-set.md`)
- **Persona:** AML Compliance Analyst
- **Metric:** M1, M2
- **So that:** velocity, structuring, and watchlist patterns are detected by versioned rules, so alerts are reliable and the rule set can be validated.
- **Out of scope:** watchlist management UI (post-MVP); vendor rule import (S1.4); historical re-screening.
- **ACs:**
  1. Given a rule for velocity, structuring, or watchlist matching is saved, then it receives an immutable version identifier.
  2. Given a transaction matches an active rule version, when screened, then the decision stores that version identifier.
  3. Given a rule is edited, when saved, then a new version is created and prior versions remain unchanged and retrievable.
  4. Given a rule version is in shadow mode, when screening runs, then outputs are recorded but not routed to live alerting.
- **Architecture Constraints:** C1 (rules shadow-only until activation); C2 (versions retained).
- **Dependencies:** `s1-1-screening-walking-skeleton`.

**S1.3: Rule activation gate** (`stories/s1-3-rule-activation-gate.md`)
- **Persona:** Chief Compliance Officer
- **Metric:** M2
- **So that:** no automated rule takes live effect until FMA model risk sign-off is recorded for that exact version (constraint C1).
- **Out of scope:** obtaining the sign-off (external, see S2.4 deferred AC); the sign-off document.
- **ACs:**
  1. Given no sign-off record exists for a rule version, when activation is requested, then activation is refused and the refusal is audited.
  2. Given a sign-off record exists for version X with approver identity, when X is activated, then activation is permitted.
  3. Given a sign-off record exists for version X, when version Y is activated, then activation is refused.
  4. Given any active rule version, when deactivation is requested, then it is permitted without sign-off.
- **Note:** this story tests the gate only. It does not depend on FMA assessor availability.
- **Architecture Constraints:** C1 (FMA Model Risk Policy).
- **Dependencies:** `s1-2-aml-rule-set`.

**S1.4: Vendor rule library import** (migration-story format) (`stories/s1-4-vendor-rule-import.md`)
- **Persona:** AML Compliance Analyst
- **Metric:** M1 (screening coverage holds through cutover)
- **Migration type:** rule library import from third-party vendor export.
- **Source:** vendor rule export. **Target:** rule versions from S1.2. **Reconciliation:** count and per-parameter match. **Rollback:** discard imported versions; vendor batch screening continues until cutover.
- **So that:** existing vendor rules carry into the new engine without manual re-keying, so coverage does not drop.
- **Out of scope:** changing the vendor contract; semantic equivalence beyond stated parameters (flagged as a risk, see below).
- **ACs:**
  1. Given the full vendor export, when imported, then imported rule count equals export count, and any rejects are listed individually.
  2. Given an imported rule, when compared with its source, then all pattern parameters match.
  3. Given an import fails partway, when re-run, then no duplicate rule versions are created.
  4. Given an import completes, when inspected, then all imported rules are in shadow mode and inactive (C1).
- **Risk:** the vendor export has not been tested against the full rule set. The first task is a sample-rule spike, and the story's outcome is conditional on it.
- **Architecture Constraints:** C1.
- **Dependencies:** `s1-2-aml-rule-set`.

**S1.5: Latency dashboard and peak-load verification** (`stories/s1-5-latency-dashboard-peak-load.md`)
- **Persona:** Payments Operations Engineer
- **Metric:** M1 (measurement source)
- **So that:** p99 latency at 2,000 TPS is measured and visible, supporting weekly M1 sampling.
- **Out of scope:** production alerting thresholds policy; historical re-screening.
- **ACs:**
  1. Given decisions are produced, when viewed on the dashboard, then p99 latency from event receipt to decision is displayed.
  2. **[DEFERRED: platform gate]** Given sustained synthetic load of 2,000 TPS in staging, when run for the defined window, then p99 < 60 seconds and no event goes unscreened.
  3. **[DEFERRED: platform gate]** Given the load test completes, when alert backlog is checked, then backlog does not grow across the window.
  4. Given a day's events and decisions, when compared, then any gap is surfaced as a missed-transaction alert.
- **Deferral rationale:** the artefacts do not confirm a staging environment capable of 2,000 TPS. ACs 2 and 3 are deferred. Revisit trigger: staging load environment confirmed at 2,000 TPS.
- **Architecture Constraints:** C3.
- **Dependencies:** `s1-1-screening-walking-skeleton`.

### Epic 2

**S2.1: Alert queue and SAR-filing linkage** (`stories/s2-1-alert-queue-sar-linkage.md`)
- **Persona:** AML Compliance Analyst
- **Metric:** M1 (alerts reach analysts inside the window)
- **So that:** each alert reaches an analyst promptly and can carry a SAR case reference owned by the compliance team.
- **Out of scope:** automated SAR filing (discovery out-of-scope); SAR case management.
- **ACs:**
  1. Given a decision raises an alert, when created, then it appears in the analyst queue within 60 seconds of the decision, with rule version and transaction reference.
  2. Given an analyst dispositions an alert, when recorded, then status, analyst identity, and timestamp are stored.
  3. Given an alert is dispositioned as reportable, when the analyst enters a SAR case reference, then the link is stored and displayed. Nothing is submitted externally.
- **Architecture Constraints:** C2 (dispositions retained).
- **Dependencies:** `s1-1-screening-walking-skeleton`.

**S2.2: Screening decision audit trail** (`stories/s2-2-decision-audit-trail.md`)
- **Persona:** Chief Compliance Officer
- **Metric:** M2 (evidence for assessor)
- **So that:** every decision can be evidenced with rule version, inputs, output, timestamp, and analyst action.
- **Out of scope:** regulator export format; audit reporting dashboard.
- **ACs:**
  1. Given any decision is stored, then the record includes rule version, input fields, output, and timestamp.
  2. Given an analyst acts on an alert, when recorded, then it is appended to the audit trail and no prior entry is overwritten.
  3. Given an attempt to modify or delete an audit record, when made, then the change is refused and the attempt is logged.
  4. Given a decision made under version X, when queried after later edits, then X is returned.
- **Architecture Constraints:** C1 (version traceability); C2 (retention).
- **Dependencies:** `s1-1-screening-walking-skeleton`, `s1-2-aml-rule-set`.

**S2.3: 5-year retention at geographically separate location** (`stories/s2-3-retention-separate-location.md`)
- **Persona:** Chief Compliance Officer
- **Metric:** M2 (retention evidence under AML/CFT Act s.24(1))
- **So that:** transaction records and screening decisions are retained for at least 5 years at a geographically separate location (C2).
- **Out of scope:** data residency jurisdiction decision (flagged below); archive tiering and cost optimisation.
- **ACs:**
  1. Given a transaction record or decision is committed, then a copy is replicated to the separate-location store within a defined lag.
  2. Given retained records, when deletion is attempted before 5 years from creation, then deletion is refused.
  3. Given a restore test from the separate location, when run, then restored records match originals by checksum.
  4. Given the primary store is unavailable, when a historical decision is queried, then the retained copy is accessible.
- **Open item (not deferred):** a geographically separate production location is not confirmed in the artefacts. Confirm before DoR. ACs are testable against a non-production second location in the meantime.
- **Architecture Constraints:** C2.
- **Dependencies:** `s2-2-decision-audit-trail`.

**S2.4: FMA validation evidence pack** (`stories/s2-4-validation-evidence-pack.md`)
- **Persona:** Chief Compliance Officer
- **Metric:** M2
- **So that:** the documentation an FMA-registered assessor needs is assembled per rule version, supporting sign-off within 6 months of build completion.
- **Out of scope:** selecting or contracting the assessor; performing validation; writing the sign-off.
- **ACs:**
  1. Given a rule version, when the pack is generated, then it includes rule definitions, version, change history, and test outcomes for that version.
  2. Given the same version, when the pack is regenerated, then content is identical.
  3. Given the pack, when inspected, then it contains no record-level transaction or customer data.
  4. **[DEFERRED: platform gate]** Given an assessor sign-off document references a rule version, when recorded, then the sign-off is linked to that version and S1.3 permits its activation.
- **Deferral rationale:** no independent validation vendor is scheduled, with an estimated 3–5 months from contract to sign-off. Revisit trigger: assessor contracted and engagement start date recorded.
- **Architecture Constraints:** C1 (FMA Model Risk Policy); C2.
- **Dependencies:** `s1-2-aml-rule-set`, `s2-2-decision-audit-trail`. AC4 also depends on `s1-3-rule-activation-gate` once deferral lifts.

---

## Dependency chain validation (D1)

All named upstream slugs resolve to stories in this set. No external dependencies. No gaps.

| Story | Depends on |
|-------|-----------|
| s1-1 | none |
| s1-2 | s1-1 |
| s1-3 | s1-2 |
| s1-4 | s1-2 |
| s1-5 | s1-1 |
| s2-1 | s1-1 |
| s2-2 | s1-1, s1-2 |
| s2-3 | s2-2 |
| s2-4 | s1-2, s2-2 (s1-3 for deferred AC4) |

---

## Step 4a: Regulated constraint propagation

Regulated constraints in discovery:
- **C1:** FMA Model Risk Policy (process gate)
- **C2:** AML/CFT Act 2009 s.24(1) (retention rule)

C3 (60-second latency) is a technical requirement without an external framework, so it is not regulated under Step 4a.

| Constraint | Triggering stories | Rationale |
|-----------|-------------------|-----------|
| C1 | s1-1, s1-2, s1-3, s1-4, s2-4 | Engine, rule versions, activation control, imported model components, validation evidence |
| C2 | s1-1, s2-1, s2-2, s2-3 | Decisions, dispositions, audit records, and retention all touch retained data |

**Verification:** each triggering story's Architecture Constraints field cites the constraint as written above. No gaps. Trigger exclusions logged: none.

---

## Step 5: Benefit coverage matrix

| Metric | Stories that move it |
|--------|---------------------|
| M1 Screening latency | s1-1, s1-5, s2-1 |
| M2 FMA sign-off | s1-2, s1-3, s2-2, s2-3, s2-4 |

No metric gap. No story gap.

**Weak link:** S2.3 supports M2 through retention evidence, not directly through sign-off. It is retained because C2 is a regulatory obligation.

---

## Step 6: Scope accumulator

- **MVP scope items:** 4. **Stories:** 9.
- **Coverage:** 4 of 4 MVP items covered.
  - Item 1 (real-time stream): s1-1, s1-5
  - Item 2 (rule set): s1-2, s1-4
  - Item 3 (alert queue and SAR linkage): s2-1
  - Item 4 (audit trail): s2-2, s2-3, s2-4
- **Scope additions beyond MVP:**
  - **s1-3 (activation gate):** required by constraint C1. Scope note recorded.
  - **s2-4 (validation evidence pack):** supports M2. Scope note recorded.
  - **s1-4 (vendor rule import):** required to carry existing vendor rules forward. Scope note recorded.
- **Scope ratio:** 9 / 4 = 2.25, above 1.5.

> ⚠️ **SCOPE DRIFT DETECTED** (reviewed)
> The additions are driven by discovery constraint C1 and by the vendor-import assumption, not by feature growth.
> **Recommended action (taken, option 1: intentional growth):** add s1-3, s2-4, and s1-4 as constraint-driven additions in the discovery artefact's scope notes. The discovery artefact has not been edited in this run.

---

## Step 7: NFR profile (`nfr-profile.md`)

- **Performance:** p99 < 60 seconds from event receipt to decision, at 2,000 TPS sustained. Source: C3, M1.
- **Security requirements:** not defined in discovery. **Needs input.**
- **Data classification:** Restricted (inferred: transaction and AML screening data). **Confirm.**
- **Data residency:** retention at a geographically separate location is required. Jurisdiction not specified. **Needs input.**
- **Availability SLA:** not defined. **Needs input.**
- **Compliance frameworks:** AML/CFT Act 2009 s.24(1) and s.30; FMA Model Risk Policy.
- **Status:** Active. Named regulatory clauses require human sign-off before DoR.

---

## Canvas markers

Program Design (one per session, feature-level, saved in the first epic):

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    EVENTS[Transaction event stream] --> ENGINE[Screening engine]\n    GATE[Activation gate S1.3] --> RULES[Rule set S1.2]\n    RULES --> ENGINE\n    IMPORT[Vendor rule import S1.4] --> RULES\n    ENGINE --> DECISIONS[(Decision store)]\n    ENGINE --> QUEUE[Alert queue S2.1]\n    DECISIONS --> AUDIT[Audit trail S2.2]\n    DECISIONS --> REPLICA[(Separate-location replica S2.3)]\n    AUDIT --> PACK[Validation evidence pack S2.4]\n    ENGINE --> DASH[Latency dashboard S1.5]"}}---

Data Model (saved in the story that introduces the persisted shape, s1-1). Entity and column names are provisional until the migration files exist:

---CANVAS-JSON: {"type":"data-model","title":"As designed: Data model","content":{"mermaid":"erDiagram\n    TRANSACTION_EVENT ||--o{ SCREENING_DECISION : screened\n    RULE_VERSION ||--o{ SCREENING_DECISION : applied\n    SCREENING_DECISION ||--o| ALERT : raises\n    SCREENING_DECISION ||--o{ AUDIT_EVENT : recorded\n    ALERT ||--o{ AUDIT_EVENT : recorded\n    TRANSACTION_EVENT {\n        text transaction_ref PK\n        timestamptz received_at\n    }\n    RULE_VERSION {\n        uuid version_id PK\n        text rule_name\n        text status\n    }\n    SCREENING_DECISION {\n        uuid decision_id PK\n        text transaction_ref FK\n        uuid version_id FK\n        text outcome\n        timestamptz decided_at\n    }\n    ALERT {\n        uuid alert_id PK\n        uuid decision_id FK\n        text disposition\n        text sar_case_ref\n    }\n    AUDIT_EVENT {\n        uuid event_id PK\n        text subject_ref\n        text action\n        timestamptz occurred_at\n    }"}}---

**Reuse check (ADR-026):** no existing schema was supplied, so all five entities are treated as genuinely new. If any already exist, reply to this run's output or re-run `/definition` with the schema.

---

## Deferrals and open items

| Item | Status | Revisit trigger |
|------|--------|-----------------|
| S2.4 AC4: FMA sign-off linkage | Deferred (platform gate) | Assessor contracted and engagement start recorded |
| S1.5 AC2–3: 2,000 TPS load verification | Deferred (platform gate) | Staging load environment confirmed at 2,000 TPS |
| S2.3: separate-location production target | Open, not deferred | Production location confirmed before DoR |
| S1.4: vendor export completeness | Open risk | Sample-rule spike result |
| NFR: security, availability SLA, residency jurisdiction | Needs input | Operator input before DoR |
| Architecture guardrails file | Not supplied | Add before `/review` |

Each deferral needs a SCOPE entry in `decisions.md` (not written; see below).

---

## Completion output

> **Definition complete (with deferrals)**
>
> **Epics:** 2
> **Stories:** 9
> **Slicing strategy:** walking skeleton
> **Scope check:** ⚠️ 3 additions, drift reviewed (intentional, constraint-driven)
> **NFR profile:** ⚠️ drafted; security, availability, and residency need input
> **Regulated constraint propagation:** ✅ complete

**⚠️ State and file writes not performed.** I have no file or tool access in this run. The artefacts above are drafts for you to save:

- `artefacts/aml-transaction-monitoring/epics/*.md` and `stories/*.md`
- `artefacts/aml-transaction-monitoring/nfr-profile.md`
- `decisions.md` entries for D-1 to D-8 and the three deferrals
- `workspace/capture-log.md` signal: "walking skeleton chosen for new engine; activation gate constraint-driven; vendor import untested"

**Pipeline state, to write to `.github/pipeline-state.json`:**

```json
{
  "stage": "definition",
  "health": "green",
  "slicingStrategy": "walking-skeleton",
  "epics": [
    {
      "slug": "epic-1-realtime-screening-core",
      "name": "Real-time screening core",
      "status": "not-started",
      "stories": [
        { "slug": "s1-1-screening-walking-skeleton", "name": "Screening walking skeleton", "stage": "definition", "health": "green" },
        { "slug": "s1-2-aml-rule-set", "name": "AML/CFT rule set", "stage": "definition", "health": "green" },
        { "slug": "s1-3-rule-activation-gate", "name": "Rule activation gate", "stage": "definition", "health": "green" },
        { "slug": "s1-4-vendor-rule-import", "name": "Vendor rule library import", "stage": "definition", "health": "amber" },
        { "slug": "s1-5-latency-dashboard-peak-load", "name": "Latency dashboard and peak-load verification", "stage": "definition", "health": "amber" }
      ]
    },
    {
      "slug": "epic-2-analyst-review-evidence",
      "name": "Analyst review and regulatory evidence",
      "status": "not-started",
      "stories": [
        { "slug": "s2-1-alert-queue-sar-linkage", "name": "Alert queue and SAR linkage", "stage": "definition", "health": "green" },
        { "slug": "s2-2-decision-audit-trail", "name": "Screening decision audit trail", "stage": "definition", "health": "green" },
        { "slug": "s2-3-retention-separate-location", "name": "5-year retention at separate location", "stage": "definition", "health": "amber" },
        { "slug": "s2-4-validation-evidence-pack", "name": "FMA validation evidence pack", "stage": "definition", "health": "amber" }
      ]
    }
  ],
  "guardrails": []
}
```

- **Guardrails:** empty, because no guardrails registry was supplied.
- **Metric backfill:** `contributingStories` for M1 is `s1-1`, `s1-5`, `s2-1`. For M2 it is `s1-2`, `s1-3`, `s2-2`, `s2-3`, `s2-4`. Apply to `benefit-metric` state once the state file is saved.
- **Timing record:** not appended. I cannot run `appendTimingRecord`.

**Pipeline state updated: not confirmed.** The state write above must be applied by hand or by a run with file access.

**Next:** resolve the open items, then run `/estimate`, `/review`, and `/definition-of-ready`.