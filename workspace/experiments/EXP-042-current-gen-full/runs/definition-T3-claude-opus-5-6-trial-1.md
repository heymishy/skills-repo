# Definition: Cross-Border Payment Corridor Expansion (NZD/PHP via FastPay)

**Result:** 3 epics and 11 stories, sliced risk-first.

**Not saved:** I have no file access in this run, so no artefacts, `decisions.md` entries, pipeline state or timing records were written. Everything to save is below.

**Needs a human decision**

1. **FastPay certification is a hard go-live gate, but it appears only in Background.** Clause 7.3 bars live volume until FastPay certifies the integration, about 4–8 weeks from application. It is missing from Constraints and MVP Scope. I treat it as constraint C3 and apply it to every story it governs.
2. **Two stories go beyond the written MVP:** certification (fp-1) and settlement reconciliation (fp-4). Both are needed to pass certification. Mike Thompson and Anna Lee need to ratify them.
3. **Fallback conflicts with the settlement target.** Fallback payments take 3 business days, so if more than 5% of NZD/PHP payments fall back in a measurement window, M1 misses its p95 target.
4. **Idempotency is unconfirmed.** Without it, a retry or fallback could pay a supplier twice. fp-2, fp-3 and fp-5 depend on the answer.

---

## Entry check and scope (Steps 1–1.5)

| Check | Result |
|---|---|
| Discovery approved | ✅ |
| Benefit-metric active, with targets | ✅ M1, M2 |
| Reference materials, `architecture-guardrails.md` | ⚠️ Not provided; no guardrail check was possible |

There are 4 MVP items, 2 metrics and 3 personas.

**Constraints used**
- **C1:** NZD/PHP settles within 4 business hours at p95.
- **C2:** Fallback activates automatically within 30 seconds of a FastPay availability failure.
- **C3 (raised from Background):** FastPay must certify the routing integration before live volume is routed through its gateway (clause 7.3). Certification covers API integration correctness, settlement reconciliation and exception handling.

## Slicing strategy (Step 2)

**Selected: 4, risk-first.** Certification, idempotency and DMZ connectivity can each stop go-live regardless of how well the rest is built.

## Epic structure (Step 3)

| Epic | Stories | Rationale |
|---|---|---|
| **E1: FastPay NZD/PHP settlement** (`fastpay-settlement`) | fp-1 to fp-6 | Everything certification examines, plus go-live |
| **E2: Corridor routing engine** (`routing-engine`) | re-1 to re-3 | Replaces static files for 12 corridors |
| **E3: In-flight visibility** (`payment-visibility`) | pv-1, pv-2 | Status data and analyst view |

**Slicing strategy, all epics:** Risk-first. **Guardrails, all epics:** Absent at definition.

**Build order**
1. fp-1 preparation and re-1
2. fp-2, re-2 and pv-1
3. fp-3, fp-4, fp-5, re-3 and pv-2
4. fp-6, once certification is granted

### E1 Goal: Program Design diagram

Module names are illustrative because the codebase was not available.

```
---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    ORCH[Payment orchestration layer]\n    ENGINE[Routing engine]\n    RULES[Rule store and change control]\n    GATE[Certification gate]\n    HEALTH[FastPay health monitor]\n    FP[FastPay adapter]\n    CORR[Existing correspondent adapter]\n    EXC[Exception handler]\n    RECON[Settlement reconciliation]\n    STATUS[Status event store]\n    VIEW[Analyst corridor view]\n    ORCH --> ENGINE\n    ENGINE --> RULES\n    ENGINE --> GATE\n    ENGINE --> HEALTH\n    ENGINE --> FP\n    ENGINE --> CORR\n    FP --> EXC\n    FP --> RECON\n    FP --> STATUS\n    CORR --> STATUS\n    STATUS --> VIEW"}}---
```

---

## Epic 1: FastPay NZD/PHP settlement

### fp-1: Obtain FastPay scheme certification

⚠️ **Scope note:** Not in the MVP list, but go-live is contractually impossible without it. **Selected: 1, add to MVP** (pending ratification).

**As an** International Payments Engineer, **I want** our integration submitted to and certified by FastPay, **so that** live NZD/PHP volume can use FastPay and move **M1**.

**Acceptance criteria**
1. **Given** FastPay's published certification requirements, **when** the evidence pack is reviewed, **then** each requirement for API integration, reconciliation and exception handling maps to a named evidence item and owner.
2. **Given** a complete evidence pack, **when** the application is submitted, **then** the submission date, FastPay reference and expected 4–8 week decision window are recorded.
3. **Given** FastPay returns findings, **when** they are logged, **then** each has an owner, a linked story and a resolution status.
4. **Given** FastPay issues its decision, **when** it is recorded, **then** the record holds the outcome, certificate reference, certified integration version and any conditions.

**Out of scope:** Building the integration (fp-2 to fp-5); certification for NZD/INR or NZD/VND.
**Architecture constraints:** Delivers C3. It is vendor engagement, so it does not itself trigger the gate.
**NFRs:** Evidence contains no live customer payment data.
**Dependencies:** Preparation: none. Submission: fp-2, fp-3, fp-4, fp-5, unless FastPay accepts earlier applications. `[External: FastPay technical assurance team — operator confirmation pending]`
**Complexity:** 2 | **Scope stability:** Unstable, as FastPay sets the requirements

### fp-2: Submit NZD/PHP payments through FastPay without duplicates

**As an** SME Business Owner, **I want** my PHP supplier payment sent through FastPay exactly once, **so that** it settles the same day (**M1**).

**Acceptance criteria**
1. **Given** a valid NZD/PHP payment routed to FastPay, **when** it is submitted to the FastPay simulator, **then** the request conforms to the API specification and the FastPay reference is stored against the payment.
2. **Given** a submission that times out, **when** it is retried, **then** the same idempotency key is sent and the simulator records one payment.
3. **Given** a payment already accepted by FastPay, **when** the orchestration layer resubmits it, **then** no second submission is sent and the original reference is returned.
4. **Given** FastPay reports a payment as settled, **when** the notification is processed, **then** the settlement timestamp is stored in UTC.

**Out of scope:** Business rejections (fp-3); fallback (fp-5); FX rate calculation; live traffic (fp-6).
**Architecture constraints**
- **C3: FastPay certification (clause 7.3). This story's implementation scope falls within this gate; no live volume before certification.**
- C1: 4 business hours at p95.
- If FastPay does not support idempotency, AC2 must be redesigned as query-before-retry.

**NFRs:** Encrypted transport; credentials held in the approved secrets store; no account details in logs.
**Dependencies:** re-1. `[External: FastPay API specification review — operator confirmation pending]` `[External: orchestration-layer extension spike — operator confirmation pending]`
**Complexity:** 3 | **Scope stability:** Unstable

```
---CANVAS-JSON: {"type":"data-model","title":"FastPay submission (proposed)","content":{"mermaid":"erDiagram\n    FASTPAY_SUBMISSION {\n        uuid id PK\n        text payment_id\n        text idempotency_key\n        text fastpay_reference\n        text state\n        timestamptz submitted_at\n        timestamptz settled_at\n    }"}}---
```

### fp-3: Handle FastPay rejections and unknown outcomes

**As an** FX Operations Analyst, **I want** failed or uncertain FastPay payments classified and queued, **so that** they are resolved quickly enough to protect **M1**.

**Acceptance criteria**
1. **Given** FastPay rejects a payment, **when** the response is processed, **then** the payment is marked rejected with FastPay's reason code and appears in the exception queue.
2. **Given** a submission with no definitive response, **when** retries are exhausted, **then** the payment is marked "outcome unknown" and is not sent by any other route.
3. **Given** an "outcome unknown" payment, **when** a status query returns a definitive result, **then** the payment moves to that state and the change is audited.
4. **Given** an unrecognised response code, **when** it is processed, **then** the payment is queued for manual review and is not marked settled.

**Out of scope:** Customer notifications; correspondent-route exceptions; automatic repair of payment details.
**Architecture constraints**
- **C3: FastPay certification (clause 7.3). Exception handling is explicitly within certification scope.**

**NFRs:** Every state change is audited with actor and time.
**Dependencies:** fp-2
**Complexity:** 3 | **Scope stability:** Unstable until response codes are confirmed

### fp-4: Reconcile FastPay settlements

⚠️ **Scope note:** Not in the MVP list, but certification covers reconciliation procedures. **Selected: 1, add to MVP** (pending ratification).

**As an** FX Operations Analyst, **I want** FastPay settlement records matched to our payments, **so that** the settlement times behind **M1** are verified and discrepancies are caught.

**Acceptance criteria**
1. **Given** a settlement report and matching internal records, **when** reconciliation runs, **then** each pair matching on reference, amount and currency is marked reconciled.
2. **Given** a settlement with no internal payment, **when** reconciliation runs, **then** an "unmatched external" exception is created.
3. **Given** an internal payment marked settled but absent from the report, **when** reconciliation runs, **then** a "missing settlement" exception is created.
4. **Given** a report that has already been processed, **when** it is run again, **then** no duplicate matches or exceptions are created.

**Out of scope:** Correspondent reconciliation; general ledger changes; automatic correction of breaks.
**Architecture constraints**
- **C3: FastPay certification (clause 7.3). Settlement reconciliation is explicitly within certification scope.**

**NFRs:** Results are auditable; the retention period needs confirming.
**Dependencies:** fp-2. `[External: FastPay settlement report format — operator confirmation pending]`
**Complexity:** 2 | **Scope stability:** Unstable

```
---CANVAS-JSON: {"type":"data-model","title":"Settlement reconciliation (proposed)","content":{"mermaid":"erDiagram\n    FASTPAY_SUBMISSION {\n        uuid id PK\n        text fastpay_reference\n    }\n    RECONCILIATION_RESULT {\n        uuid id PK\n        uuid submission_id FK\n        text report_reference\n        text external_reference\n        text result\n        timestamptz reconciled_at\n    }\n    FASTPAY_SUBMISSION o|--o{ RECONCILIATION_RESULT : has"}}---
```

### fp-5: Fall back automatically when FastPay is unavailable

**As an** SME Business Owner, **I want** my payment sent by the existing correspondent when FastPay is down, **so that** it still completes and I keep using the bank (**M2**).

**Acceptance criteria**
1. **Given** FastPay is the active NZD/PHP route, **when** the simulator becomes unavailable, **then** new payments route to the correspondent within 30 seconds, without manual action.
2. **Given** a payment queued but never transmitted to FastPay, **when** fallback activates, **then** it is sent once through the correspondent.
3. **Given** a payment transmitted with an unknown outcome, **when** fallback activates, **then** it is held and not sent to the correspondent until FastPay confirms non-acceptance.
4. **Given** fallback is active, **when** FastPay meets the configured recovery threshold, **then** new payments return to FastPay and payments already sent to the correspondent stay there.
5. **Given** any fallback activation or recovery, **when** it occurs, **then** an operations alert is raised with time, reason and affected payment count.

**Out of scope:** Same-day settlement for fallback payments; a second real-time provider; fallback for other corridors.
**Architecture constraints**
- **C3: FastPay certification (clause 7.3). This story changes the routing integration and its exception behaviour.**
- C2: 30-second activation. This applies to new and untransmitted payments; AC3 deliberately puts duplicate prevention first.

**NFRs:** Activation ≤ 30 seconds from failure; no duplicate payments.
**Dependencies:** re-1, fp-2, fp-3
**Complexity:** 3 | **Scope stability:** Unstable until "availability failure" is defined

### fp-6: Activate live NZD/PHP traffic on FastPay

**Template:** `migration-story.md` (**selected: 1**), because this is a traffic cutover.

**As an** SME Business Owner, **I want** my live NZD/PHP payments routed through FastPay, **so that** suppliers are paid the same day (**M1, M2**).

**Acceptance criteria**
1. **Given** no valid certification record, **when** anyone tries to activate the live FastPay route, **then** activation is refused, the reason is shown and the attempt is audited.
2. **Given** a valid certification record and approval from the named go-live owner, **when** the route is activated, **then** new NZD/PHP payments select FastPay.
3. **Given** FastPay is active, **when** an operator triggers rollback, **then** new payments use the correspondent and those accepted by FastPay continue to completion there.
4. **Given** the deployed integration version differs from the certified version, **when** activation is attempted, **then** it is refused pending a recorded recertification assessment.

**Cutover:** Source is the correspondent; target is FastPay. In-flight correspondent payments stay on their original route.
**Rollback triggers:** Any duplicate payment, unexplained reconciliation breaks, or sustained fallback.
**Out of scope:** NZD/INR and NZD/VND; decommissioning the correspondent, which remains the fallback.
**Architecture constraints**
- **C3: FastPay certification (clause 7.3). Hard go-live gate: technical readiness does not override it.**
- C1 and C2 apply.

**NFRs:** Activation needs dual approval (proposed) and a full audit trail.
**Dependencies:** fp-1 (certification granted), fp-2, fp-3, fp-4, fp-5, re-2, re-3, pv-1. `[External: DMZ-to-FastPay production connectivity — operator confirmation pending]`
**Complexity:** 2 | **Scope stability:** Stable

---

## Epic 2: Corridor routing engine

**Goal:** Replace static routing files with a programmatic engine across all 12 corridors.

### re-1: Select a payment route from programmatic rules

**As an** International Payments Engineer, **I want** routes selected by a rules engine, **so that** NZD/PHP can be directed to FastPay (**M1**).

**Acceptance criteria**
1. **Given** an active corridor rule, **when** a payment for that corridor is evaluated, **then** the engine returns the configured primary and fallback routes.
2. **Given** no active rule, **when** a payment is evaluated, **then** it is held with a "no route" reason and is not sent.
3. **Given** any routing decision, **when** it completes, **then** the payment, rule version, selected route and time are recorded.
4. **Given** two active rules for one corridor with equal priority, **when** the rule set is validated, **then** it is rejected and both rules are identified.

**Out of scope:** Migrating existing corridors (re-2); rule editing (re-3); cost- or rate-based routing.
**Architecture constraints**
- **C3: FastPay certification (clause 7.3). This component will route live volume to FastPay. The gate does not block its release for non-FastPay routes.**
- Must extend the existing orchestration layer, subject to the spike.

**NFRs:** A decision latency target needs setting.
**Dependencies:** `[External: orchestration-layer extension spike — operator confirmation pending]`
**Complexity:** 3 | **Scope stability:** Unstable until the spike completes

```
---CANVAS-JSON: {"type":"data-model","title":"Routing rules (proposed)","content":{"mermaid":"erDiagram\n    CORRIDOR_RULE {\n        uuid id PK\n        text corridor\n        integer version\n        integer priority\n        text primary_route\n        text fallback_route\n        text status\n    }\n    ROUTING_DECISION {\n        uuid id PK\n        text payment_id\n        uuid rule_id FK\n        text selected_route\n        timestamptz decided_at\n    }\n    CORRIDOR_RULE ||--o{ ROUTING_DECISION : produces"}}---
```

### re-2: Migrate all 12 corridors from static files

**Template:** `migration-story.md` (**selected: 1**).

**As an** International Payments Engineer, **I want** all 12 corridors moved to the engine with unchanged routing, **so that** NZD/PHP can later switch to FastPay (**M1**) without disrupting others.

**Acceptance criteria**
1. **Given** the static files, **when** migration runs, **then** all 12 corridors have an engine rule and any unconverted entry is reported.
2. **Given** an agreed payment sample for every corridor, **when** both methods evaluate it, **then** routes match for 100% of payments.
3. **Given** a corridor with a route mismatch, **when** its cutover is attempted, **then** cutover is blocked and the mismatch is reported.
4. **Given** a corridor has been cut over, **when** rollback is triggered, **then** new payments use the static configuration again.

**Parallel run:** The engine evaluates in shadow mode while static files remain authoritative. Cut over one corridor at a time.
**Out of scope:** Changing any corridor's provider. NZD/PHP stays on the correspondent until fp-6, and NZD/INR and NZD/VND keep their current routing.
**Architecture constraints:** Like-for-like routing only. C3 is not triggered; see the exclusions below.
**NFRs:** No payment interruption during cutover.
**Dependencies:** re-1
**Complexity:** 2 | **Scope stability:** Stable

### re-3: Change routing rules without a deployment

**As an** International Payments Engineer, **I want** to publish approved rule changes without a deployment window, **so that** NZD/PHP routing can be corrected quickly enough to protect **M1**.

**Acceptance criteria**
1. **Given** a valid change approved by a second authorised person, **when** it is published, **then** new payments use it without a deployment.
2. **Given** a change approved only by its author, **when** publication is attempted, **then** it is refused.
3. **Given** a published version, **when** an engineer reverts it, **then** the previous version becomes active and the reversal is audited.
4. **Given** a change that enables live FastPay routing without a valid certification record, **when** publication is attempted, **then** it is refused.

**Out of scope:** Rule editing by analysts; a graphical rule builder; scheduled changes.
**Architecture constraints**
- **C3: FastPay certification (clause 7.3). Rule publication could otherwise bypass the go-live gate.**

**NFRs:** Role-based access; audit records cannot be edited by users.
**Dependencies:** re-1
**Complexity:** 2 | **Scope stability:** Stable

```
---CANVAS-JSON: {"type":"data-model","title":"Rule change control (proposed)","content":{"mermaid":"erDiagram\n    CORRIDOR_RULE {\n        uuid id PK\n        text corridor\n        integer version\n        text status\n    }\n    RULE_CHANGE {\n        uuid id PK\n        uuid rule_id FK\n        text author\n        text approver\n        text action\n        timestamptz changed_at\n    }\n    CORRIDOR_RULE ||--o{ RULE_CHANGE : records"}}---
```

---

## Epic 3: In-flight visibility

**Goal:** Show the current state of in-flight payments and supply trustworthy timestamps for M1.

### pv-1: Record payment status changes by corridor

**As an** FX Operations Analyst, **I want** every payment status change recorded with its corridor and time, **so that** settlement latency (**M1**) can be measured.

**Acceptance criteria**
1. **Given** a payment changes state, **when** the event is processed, **then** the payment, corridor, route, state and source timestamp are recorded.
2. **Given** a duplicate event, **when** it is processed, **then** the history is unchanged.
3. **Given** events arriving out of order, **when** they are processed, **then** current status reflects the latest source timestamp.
4. **Given** a test set of settled payments, **when** latency is calculated, **then** p95 in business hours matches the independently calculated value, split by FastPay and fallback route.

**Out of scope:** Analyst screen (pv-2); customer-facing status; backfilling history.
**Architecture constraints:** Consumes internal events only. The correspondent may provide less detailed status than FastPay.
**NFRs:** No account details in events.
**Dependencies:** re-1. `[External: agreed business-hours calendar for NZ and the Philippines — operator confirmation pending]`
**Complexity:** 2 | **Scope stability:** Stable

```
---CANVAS-JSON: {"type":"data-model","title":"Payment status events (proposed)","content":{"mermaid":"erDiagram\n    PAYMENT_STATUS_EVENT {\n        uuid id PK\n        text payment_id\n        text corridor\n        text route\n        text state\n        timestamptz source_timestamp\n        timestamptz recorded_at\n    }"}}---
```

### pv-2: View in-flight payments by corridor

**As an** FX Operations Analyst, **I want** to see in-flight payments per corridor, **so that** I can act on delays before they breach the **M1** target.

**Acceptance criteria**
1. **Given** in-flight payments across several corridors, **when** the analyst opens the view, **then** each corridor shows its count by status and its oldest payment's age.
2. **Given** a selected corridor, **when** the analyst opens it, **then** each in-flight payment shows its route, status and last update time.
3. **Given** an NZD/PHP FastPay payment past the configured warning age, **when** the view refreshes, **then** it is flagged as at risk.
4. **Given** the status feed has stopped, **when** the view is open, **then** it shows the last update time and a stale-data warning.

**Out of scope:** Merchant portal visibility, owned by the portal team; re-routing payments from this view; trend analytics.
**Architecture constraints:** Internal, read-only view. Accessibility standard to be confirmed.
**NFRs:** Status visible within 60 seconds of an event (proposed); role-based access.
**Dependencies:** pv-1
**Complexity:** 2 | **Scope stability:** Stable

---

## Regulated constraint propagation (Step 4a)

This step normally reads only the Constraints section. I ran it because C3 is a third-party assessment gate, wherever it is written.

| Story | Triggers C3? | In Architecture Constraints? | Rationale |
|---|---|---|---|
| fp-2 | Yes | ✅ | API integration |
| fp-3 | Yes | ✅ | Exception handling |
| fp-4 | Yes | ✅ | Settlement reconciliation |
| fp-5 | Yes | ✅ | Changes routing integration |
| fp-6 | Yes | ✅ | Starts live volume |
| re-1 | Yes | ✅ | Selects the FastPay route |
| re-3 | Yes | ✅ | Can enable the FastPay route |
| fp-1 | No | n/a | Vendor engagement; delivers the certification |
| re-2 | No | n/a | Existing routes only |
| pv-1, pv-2 | No | n/a | Internal observation; no FastPay interface |

**One constraint checked, 7 stories covered, 4 exclusions to log.** FastPay should confirm the exclusions in fp-1.

## Platform-availability gate

No FastPay test environment is confirmed, so FastPay criteria run against a simulator built from the API specification. These checks are deferred:

| Deferred check | Reinstate when |
|---|---|
| Conformance against FastPay's own test environment | FastPay grants access; needed before certification submission if FastPay requires it |
| Production connectivity | The DMZ route is available |
| Production p95 below 4 business hours | Live traffic starts; measured through M1 over 60 days |
| Fallback verified in production | The route is live and a controlled test is approved |

---

## Benefit coverage (Step 5)

| Metric | Stories that move it |
|---|---|
| **M1:** Settlement latency | fp-1, fp-2, fp-3, fp-4, fp-6, re-1, re-2, re-3, pv-1, pv-2 |
| **M2:** SME payment volume | fp-5, fp-6 |

No metric or story is unlinked, but the benefit-metric artefact has three weaknesses:
- **Missing metric:** "Zero NZD/PHP payment failures due to FastPay outage" is a success indicator with no metric. I recommend adding it as M3, moved by fp-3 and fp-5.
- **Fallback treatment:** M1 should report overall and FastPay-only p95, so outages are neither hidden nor mistaken for slow FastPay settlement.
- **Attribution:** M2 compares two 90-day windows, so seasonality could distort it. Add a year-on-year or other-corridor comparison.

## Scope accumulator (Step 6)

| MVP item | Stories |
|---|---|
| 1. Routing rules engine | re-1, re-2, re-3 |
| 2. In-flight tracking | pv-1, pv-2 |
| 3. NZD/PHP via FastPay | fp-2, fp-3, fp-6 |
| 4. Automatic fallback | fp-5 |
| Additions | fp-1, fp-4 |

- **Coverage:** 4 of 4 items
- **Ratio:** 11 ÷ 4 = **2.75**, above the 1.5 threshold
- ⚠️ **Scope drift check triggered. Selected: 1, intentional growth.** Nine stories break down the four broad MVP items. The other two are real additions required by certification.

**Proposed discovery amendments, for approver sign-off**
- **Constraint 3:** "FastPay must certify the routing integration under clause 7.3 before any live transaction volume is routed through its gateway. Allow approximately 4–8 weeks from application submission."
- **MVP item 5:** "FastPay scheme certification, including the settlement reconciliation it requires."

## NFR profile (Step 7)

Save to `artefacts/nzd-php-fastpay/nfr-profile.md`.

| Area | Requirement |
|---|---|
| Performance | Settlement p95 < 4 business hours; fallback ≤ 30 seconds; status visible ≤ 60 seconds (proposed) |
| Integrity | No duplicate payments; unknown outcomes held |
| Security | Encrypted transport, managed secrets, role-based access, dual approval, audit trail |
| Data classification | Confidential (proposed) |
| Data residency | Not defined; confirm for data sent to FastPay |
| Availability SLA | Not defined; needed for both the engine and FastPay |
| Compliance | FastPay scheme rules, clause 7.3; **human sign-off required before DoR** |

Discovery does not mention AML/CFT, sanctions screening or transaction reporting. Compliance should confirm that existing controls still apply on the new route, including during fallback.

---

## Decisions to log

| Type | Decision |
|---|---|
| DESIGN | Risk-first slicing; one feature-level program design diagram |
| SCOPE | Add fp-1 and fp-4 to MVP, pending ratification |
| SCOPE | Defer the four checks in the platform-availability table |
| DESIGN | Hold unknown-outcome payments instead of rerouting them within 30 seconds |
| CONSTRAINT | Treat clause 7.3 as C3; record the trigger table and exclusions |

## Open questions

| Question | Suggested owner | Needed before |
|---|---|---|
| Does FastPay support idempotent submission and status queries? | International Payments Engineering | fp-2 build |
| Can certification start before the full build or production connectivity is ready? | FastPay relationship owner | Go-live date is set |
| Which later changes require recertification? | FastPay relationship owner | fp-6 |
| What counts as a FastPay availability failure? | Payments Engineering and Operations | fp-5 build |
| Can the DMZ route be ready within the assumed 3 months? | Network team | Go-live date is set |

**Schedule risk:** Even with all code complete, go-live must wait for certification, roughly 4–8 weeks after submission. If certification also needs production connectivity, the two waits run one after the other.

## Pipeline state to apply

Merge this into the feature entry, and set `updatedAt` when saving. `guardrails` is empty because no registry was provided. No timing record is supplied because I had no clock to capture `startedAt`.

```json
{
  "slug": "nzd-php-fastpay",
  "stage": "definition",
  "health": "green",
  "slicingStrategy": "risk-first",
  "guardrails": [],
  "metrics": [
    { "id": "M1", "contributingStories": ["fp-1", "fp-2", "fp-3", "fp-4", "fp-6", "re-1", "re-2", "re-3", "pv-1", "pv-2"] },
    { "id": "M2", "contributingStories": ["fp-5", "fp-6"] }
  ],
  "epics": [
    {
      "slug": "fastpay-settlement", "name": "FastPay NZD/PHP settlement", "status": "not-started",
      "stories": [
        { "slug": "fp-1", "name": "Obtain FastPay scheme certification", "stage": "definition", "health": "green" },
        { "slug": "fp-2", "name": "Submit NZD/PHP payments through FastPay without duplicates", "stage": "definition", "health": "green" },
        { "slug": "fp-3", "name": "Handle FastPay rejections and unknown outcomes", "stage": "definition", "health": "green" },
        { "slug": "fp-4", "name": "Reconcile FastPay settlements", "stage": "definition", "health": "green" },
        { "slug": "fp-5", "name": "Fall back automatically when FastPay is unavailable", "stage": "definition", "health": "green" },
        { "slug": "fp-6", "name": "Activate live NZD/PHP traffic on FastPay", "stage": "definition", "health": "green" }
      ]
    },
    {
      "slug": "routing-engine", "name": "Corridor routing engine", "status": "not-started",
      "stories": [
        { "slug": "re-1", "name": "Select a payment route from programmatic rules", "stage": "definition", "health": "green" },
        { "slug": "re-2", "name": "Migrate all 12 corridors from static files", "stage": "definition", "health": "green" },
        { "slug": "re-3", "name": "Change routing rules without a deployment", "stage": "definition", "health": "green" }
      ]
    },
    {
      "slug": "payment-visibility", "name": "In-flight visibility", "status": "not-started",
      "stories": [
        { "slug": "pv-1", "name": "Record payment status changes by corridor", "stage": "definition", "health": "green" },
        { "slug": "pv-2", "name": "View in-flight payments by corridor", "stage": "definition", "health": "green" }
      ]
    }
  ]
}
```

## Completion

**Decomposition complete; saving and ratification outstanding.**

- **Check against the repository when saving:** domain tags, template fields, and the data model diagrams. The diagrams show proposed new entities only, so check whether existing payment tables already cover them.
- **Learning to capture:** Contractual go-live gates can sit in Background; discovery review should move them into Constraints.
- **Next:** Ratify the two scope additions, run `/estimate` (complexity mix: seven stories at 2, four at 3), then run `/review` starting with fp-2 and fp-5, which carry the duplicate-payment risk.